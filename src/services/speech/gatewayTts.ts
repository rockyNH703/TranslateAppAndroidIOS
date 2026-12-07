import type { AudioPlayer } from 'expo-audio';
import type { Directory, File } from 'expo-file-system';

import { appConfig } from '@/config/env';
import { ApiError } from '@/services/api/errors';
import { joinUrl } from '@/services/api/httpClient';
import type { LanguageCode } from '@/services/api/types';
import { ensureSessionToken, invalidateSession } from '@/services/gatewaySession';
import { logWarn } from '@/utils/log';

import { loadExpoAudio, loadFileSystem } from './nativeAudio';

/**
 * Gateway text-to-speech (contract v1): POST /v1/tts { text, language, voice?, format? } → complete MP3 body,
 * header X-Voice. The audio is written to <cache>/tts/ (one file per text, language and voice, at most
 * MAX_CACHED_FILES; a one-off file deleted after playback when caching is off), then played with expo-audio.
 * expo-audio and expo-file-system load on first use (nativeAudio.ts), so demo mode never touches them.
 */

/** The design voice can take ~35 s cold; past this the device voice answers instead of a long silence. */
export const TTS_TIMEOUT_MS = 20_000;
/** A sentence of speech is tens of KB; anything this large is not a reply to trust or keep. */
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
export const MAX_CACHED_FILES = 200;
const CACHE_DIR = 'tts';
/** Bumped by deleteSpeechCache, so audio still arriving from before a clear is never written to the phone. */
let cacheEpoch = 0;

export interface GatewaySpeechRequest {
  text: string;
  language: LanguageCode;
  /** A gateway voice id; omitted → the language's default voice. */
  voice?: string;
}

export interface GatewayTtsOptions {
  /** False (history off): nothing is kept; the file is one-off and removed after playback. */
  cache?: boolean;
  fetchImpl?: typeof fetch;
  getToken?: () => Promise<string>;
  /** Called with the refused token so a newer session started meanwhile is kept. */
  onTokenExpired?: (rejectedToken: string) => Promise<void>;
}

export interface SpeechFile {
  file: File;
  /** True when the file must be deleted once played (not part of the cache). */
  transient: boolean;
}

/** cyrb53: a fast 53-bit string hash. shortcut: not cryptographic, fine for a cache key; swap for SHA-256 if keys must be unguessable. */
export function hashKey(value: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function cacheFileName(request: GatewaySpeechRequest): string {
  return `${hashKey(`${request.language}\u0000${request.voice ?? ''}\u0000${request.text}`)}.mp3`;
}

function speechDirectory(): Directory {
  const { Directory: DirectoryRef, Paths } = loadFileSystem();
  const directory = new DirectoryRef(Paths.cache, CACHE_DIR);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

/** Keeps the newest MAX_CACHED_FILES files; a failed prune never blocks playback. */
function pruneCache(directory: Directory): void {
  try {
    const { File: FileRef } = loadFileSystem();
    const files = directory.list().filter((entry): entry is File => entry instanceof FileRef);
    if (files.length <= MAX_CACHED_FILES) return;
    const oldestFirst = [...files].sort((a, b) => (a.modificationTime ?? 0) - (b.modificationTime ?? 0));
    for (const file of oldestFirst.slice(0, files.length - MAX_CACHED_FILES)) file.delete();
  } catch (error) {
    logWarn('Could not trim the speech cache', error);
  }
}

/** Deletes every stored speech file (Erase all, Clear history, history turned off). */
export function deleteSpeechCache(): void {
  cacheEpoch += 1;
  stopGatewayAudio();
  try {
    const { Directory: DirectoryRef, Paths } = loadFileSystem();
    const directory = new DirectoryRef(Paths.cache, CACHE_DIR);
    if (directory.exists) directory.delete();
  } catch (error) {
    logWarn('Could not clear the speech cache', error);
  }
}

async function serverErrorCode(response: Response): Promise<string | undefined> {
  try {
    const body = JSON.parse(await response.text()) as { error?: { code?: unknown } };
    return typeof body.error?.code === 'string' ? body.error.code : undefined;
  } catch {
    return undefined;
  }
}

async function postTts(request: GatewaySpeechRequest, token: string, fetchImpl: typeof fetch): Promise<ArrayBuffer> {
  const baseUrl = appConfig.apiBaseUrl;
  if (!baseUrl) throw new ApiError('not_configured', 'EXPO_PUBLIC_API_BASE_URL (gateway URL) is not set');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);
  try {
    const response = await fetchImpl(joinUrl(baseUrl, '/v1/tts'), {
      method: 'POST',
      headers: { Accept: 'audio/mpeg', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text: request.text, language: request.language, voice: request.voice, format: 'mp3' }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const serverCode = await serverErrorCode(response);
      throw new ApiError(response.status === 401 ? 'unauthorized' : 'server', `TTS HTTP ${response.status}`, {
        status: response.status,
        serverCode,
      });
    }
    // shortcut: RN fetch has no streaming body, so the size is checked from Content-Length first and again after reading.
    if (Number(response.headers?.get('Content-Length') ?? 0) > MAX_AUDIO_BYTES) {
      controller.abort();
      throw new ApiError('bad_response', 'TTS audio is too large');
    }
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === 0) throw new ApiError('bad_response', 'TTS returned no audio');
    if (bytes.byteLength > MAX_AUDIO_BYTES) throw new ApiError('bad_response', 'TTS audio is too large');
    return bytes;
  } finally {
    clearTimeout(timer);
  }
}

const isAuthFailure = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.serverCode === 'token_expired');

/** Fetches the audio, refreshing the gateway session once after a 401 (expired or otherwise refused token). */
async function fetchSpeech(request: GatewaySpeechRequest, options: GatewayTtsOptions): Promise<ArrayBuffer> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const getToken = options.getToken ?? (() => ensureSessionToken(options.fetchImpl));
  const token = await getToken();
  try {
    return await postTts(request, token, fetchImpl);
  } catch (error) {
    if (!isAuthFailure(error)) throw error;
    await (options.onTokenExpired ?? invalidateSession)(token);
    return postTts(request, await getToken(), fetchImpl);
  }
}

/** The audio file for this request: from the cache when allowed, otherwise fetched (and cached when allowed). */
export async function gatewaySpeechFile(
  request: GatewaySpeechRequest,
  options: GatewayTtsOptions = {},
): Promise<SpeechFile> {
  const cache = options.cache ?? true;
  const { File: FileRef } = loadFileSystem();
  const directory = speechDirectory();
  const name = cache ? cacheFileName(request) : `once-${Date.now()}-${hashKey(request.text)}.mp3`;
  const file = new FileRef(directory, name);
  if (cache && file.exists) return { file, transient: false };
  const epoch = cacheEpoch;
  const bytes = await fetchSpeech(request, options);
  // Cleared while the audio was arriving (Clear history, Erase all): keep nothing on the phone.
  if (epoch !== cacheEpoch) throw new ApiError('cancelled', 'Speech audio was cleared before it arrived');
  await file.write(new Uint8Array(bytes));
  if (cache) pruneCache(directory);
  return { file, transient: !cache };
}

let current: { player: AudioPlayer; release: () => void } | null = null;

/** Stops and frees the gateway audio player (and deletes its one-off file), if one is playing. */
export function stopGatewayAudio(): void {
  if (!current) return;
  const { player, release } = current;
  current = null;
  try {
    player.pause();
    player.remove();
  } catch (error) {
    logWarn('Could not release the audio player', error);
  }
  release();
}

/** Plays an audio file; `onEnd` runs once when it finishes (not when stopGatewayAudio cuts it short). */
export function playSpeechFile({ file, transient }: SpeechFile, rate: number, onEnd: () => void): void {
  stopGatewayAudio();
  const player = loadExpoAudio().createAudioPlayer({ uri: file.uri });
  const subscription = player.addListener('playbackStatusUpdate', (status) => {
    if (!status.didJustFinish || current?.player !== player) return;
    stopGatewayAudio();
    onEnd();
  });
  current = {
    player,
    release: () => {
      subscription.remove();
      if (!transient) return;
      try {
        if (file.exists) file.delete();
      } catch (error) {
        logWarn('Could not delete a one-off speech file', error);
      }
    },
  };
  if (rate !== 1) player.setPlaybackRate(rate);
  player.play();
}
