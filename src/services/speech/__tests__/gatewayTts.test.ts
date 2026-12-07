import * as Speech from 'expo-speech';

import { setTranslationService } from '@/services/api/translationService';
import type { TranslationService } from '@/services/api/types';
import { defaultSettings, useSettings } from '@/store/settings';
import { logWarn } from '@/utils/log';

import { MAX_AUDIO_BYTES, MAX_CACHED_FILES } from '../gatewayTts';
import { clearSpeechCache, speak, stopSpeaking, toggleSpeak, usePlayback } from '../tts';

jest.mock('@/config/env', () => ({
  appConfig: { apiMode: 'auto', apiBaseUrl: 'https://gateway.test', configError: null },
}));
jest.mock('@/services/gatewaySession', () => ({
  ensureSessionToken: jest.fn(async () => 'token-1'),
  invalidateSession: jest.fn(async () => undefined),
}));
jest.mock('@/utils/log', () => ({ logWarn: jest.fn() }));

/** An in-memory file system: uri → { bytes, mtime }; directories are uri prefixes. */
jest.mock('expo-file-system', () => {
  const files = new Map<string, { bytes: Uint8Array; mtime: number }>();
  const dirs = new Set<string>();
  let clock = 0;
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists() {
      return files.has(this.uri);
    }
    get modificationTime() {
      return files.get(this.uri)?.mtime ?? null;
    }
    async write(bytes: Uint8Array) {
      clock += 1;
      files.set(this.uri, { bytes, mtime: clock });
    }
    delete() {
      files.delete(this.uri);
    }
  }
  class Directory {
    uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}${name}/`;
    }
    get exists() {
      return dirs.has(this.uri);
    }
    create() {
      dirs.add(this.uri);
    }
    delete() {
      dirs.delete(this.uri);
      for (const uri of [...files.keys()]) if (uri.startsWith(this.uri)) files.delete(uri);
    }
    list() {
      return [...files.keys()]
        .filter((uri) => uri.startsWith(this.uri))
        .map((uri) => new File(this, uri.slice(this.uri.length)));
    }
  }
  return { File, Directory, Paths: { cache: { uri: 'file:///cache/' } }, __files: files, __dirs: dirs };
});

interface FakePlayer {
  uri: string;
  play: jest.Mock;
  pause: jest.Mock;
  remove: jest.Mock;
  setPlaybackRate: jest.Mock;
  finish: () => void;
}

jest.mock('expo-audio', () => {
  const players: unknown[] = [];
  return {
    __players: players,
    createAudioPlayer: jest.fn((source: { uri: string }) => {
      let listener: ((status: { didJustFinish: boolean }) => void) | null = null;
      const player = {
        uri: source.uri,
        play: jest.fn(),
        pause: jest.fn(),
        remove: jest.fn(),
        setPlaybackRate: jest.fn(),
        addListener: jest.fn((_event: string, callback: typeof listener) => {
          listener = callback;
          return { remove: () => (listener = null) };
        }),
        finish: () => listener?.({ didJustFinish: true }),
      };
      players.push(player);
      return player;
    }),
  };
});

const audio = jest.requireMock<{ __players: FakePlayer[] }>('expo-audio');
const fileSystem = jest.requireMock<{
  __files: Map<string, { bytes: Uint8Array; mtime: number }>;
  __dirs: Set<string>;
}>('expo-file-system');
const session = jest.requireMock<{ invalidateSession: jest.Mock }>('@/services/gatewaySession');

const httpService = { mode: 'http' } as TranslationService;
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]);

function audioResponse(bytes: Uint8Array = MP3, headers: Record<string, string> = {}): Response {
  return {
    ok: true,
    status: 200,
    headers: { get: (name: string) => headers[name] ?? null },
    arrayBuffer: async () => bytes.buffer,
  } as unknown as Response;
}

function errorResponse(status: number, code: string): Response {
  return { ok: false, status, text: async () => JSON.stringify({ error: { code, message: code } }) } as unknown as Response;
}

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
/** Lets the fetch → file → lazy import → play chain run (a few macrotasks). */
async function flush() {
  for (let tick = 0; tick < 10; tick += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('gateway text-to-speech', () => {
  beforeAll(() => {
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock.mockReset();
    audio.__players.length = 0;
    fileSystem.__files.clear();
    fileSystem.__dirs.clear();
    setTranslationService(httpService);
    useSettings.setState({ ...defaultSettings('en'), speechRate: 1 });
    usePlayback.setState({ playingId: null });
  });

  afterAll(() => setTranslationService(null));

  it('fetches the audio, caches it as a file and plays it', async () => {
    fetchMock.mockResolvedValueOnce(audioResponse());
    speak({ id: 'a', text: 'Bom dia', language: 'pt-PT' });
    await flush();

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://gateway.test/v1/tts');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer token-1' });
    expect(JSON.parse(String(init?.body))).toMatchObject({ text: 'Bom dia', language: 'pt-PT', format: 'mp3' });
    expect([...fileSystem.__files.values()].map((file) => file.bytes)).toEqual([MP3]);
    const player = audio.__players[0];
    expect(player?.uri).toMatch(/^file:\/\/\/cache\/tts\/[a-z0-9]+\.mp3$/);
    expect(player?.play).toHaveBeenCalled();
    expect(Speech.speak).not.toHaveBeenCalled();
    expect(usePlayback.getState().playingId).toBe('a');

    player?.finish();
    expect(usePlayback.getState().playingId).toBeNull();
    expect(player?.remove).toHaveBeenCalled();
  });

  it('replays a cached sentence without fetching it again', async () => {
    fetchMock.mockResolvedValueOnce(audioResponse());
    speak({ id: 'a', text: 'Hola', language: 'es' });
    await flush();
    speak({ id: 'a', text: 'Hola', language: 'es' });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(audio.__players).toHaveLength(2);
    expect(audio.__players[0]?.remove).toHaveBeenCalled();
    expect(audio.__players[1]?.uri).toBe(audio.__players[0]?.uri);
  });

  it('applies the speech rate to playback', async () => {
    useSettings.setState({ speechRate: 0.75 });
    fetchMock.mockResolvedValueOnce(audioResponse());
    speak({ id: 'a', text: 'Slowly', language: 'en' });
    await flush();
    expect(audio.__players[0]?.setPlaybackRate).toHaveBeenCalledWith(0.75);
  });

  it('refreshes an expired session once', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse(401, 'token_expired')).mockResolvedValueOnce(audioResponse());
    speak({ id: 'a', text: 'Again', language: 'en' });
    await flush();
    expect(session.invalidateSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(audio.__players[0]?.play).toHaveBeenCalled();
  });

  it('falls back to the device voice when the gateway fails, and says so', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse(503, 'upstream_unavailable'));
    speak({ id: 'a', text: 'Bonjour', language: 'fr' });
    await flush();
    expect(audio.__players).toHaveLength(0);
    expect(Speech.speak).toHaveBeenCalledWith('Bonjour', expect.objectContaining({ language: 'fr-FR' }));
    expect(logWarn).toHaveBeenCalledWith(expect.stringContaining('using the device voice'), expect.anything());
  });

  it('falls back on a network error too', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    speak({ id: 'a', text: 'Hallo', language: 'de' });
    await flush();
    expect(Speech.speak).toHaveBeenCalled();
  });

  it('drops audio that arrives after the person stopped', async () => {
    let resolve: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise((done) => (resolve = done)));
    speak({ id: 'a', text: 'Late', language: 'en' });
    stopSpeaking();
    resolve(audioResponse());
    await flush();
    expect(audio.__players).toHaveLength(0);
    expect(Speech.speak).not.toHaveBeenCalled();
    expect(usePlayback.getState().playingId).toBeNull();
  });

  it('stops the playing audio when tapped again', async () => {
    fetchMock.mockResolvedValueOnce(audioResponse());
    toggleSpeak({ id: 'a', text: 'Stop me', language: 'en' });
    await flush();
    toggleSpeak({ id: 'a', text: 'Stop me', language: 'en' });
    expect(audio.__players[0]?.pause).toHaveBeenCalled();
    expect(audio.__players[0]?.remove).toHaveBeenCalled();
    expect(usePlayback.getState().playingId).toBeNull();
  });

  it('also refreshes the session after a plain 401', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse(401, 'unauthorized')).mockResolvedValueOnce(audioResponse());
    speak({ id: 'a', text: 'Refused', language: 'en' });
    await flush();
    expect(session.invalidateSession).toHaveBeenCalledTimes(1);
    expect(audio.__players[0]?.play).toHaveBeenCalled();
  });

  it('keeps nothing when history is off: a one-off file, deleted after playback', async () => {
    useSettings.setState({ saveHistory: false });
    fetchMock.mockResolvedValue(audioResponse());
    speak({ id: 'a', text: 'Private', language: 'en' });
    await flush();
    const player = audio.__players[0];
    expect(player?.uri).toMatch(/\/tts\/once-/);
    expect(fileSystem.__files.size).toBe(1);
    player?.finish();
    expect(fileSystem.__files.size).toBe(0);

    speak({ id: 'a', text: 'Private', language: 'en' });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it(`keeps at most ${MAX_CACHED_FILES} files, dropping the oldest`, async () => {
    fetchMock.mockResolvedValue(audioResponse());
    for (let index = 0; index < MAX_CACHED_FILES; index += 1) {
      fileSystem.__files.set(`file:///cache/tts/old-${index}.mp3`, { bytes: MP3, mtime: -1000 + index });
    }
    speak({ id: 'a', text: 'Newest', language: 'en' });
    await flush();
    expect(fileSystem.__files.size).toBe(MAX_CACHED_FILES);
    expect(fileSystem.__files.has('file:///cache/tts/old-0.mp3')).toBe(false);
    expect(fileSystem.__files.has('file:///cache/tts/old-1.mp3')).toBe(true);
  });

  it('clears the speech cache on request', async () => {
    fetchMock.mockResolvedValueOnce(audioResponse());
    speak({ id: 'a', text: 'Forget me', language: 'en' });
    await flush();
    clearSpeechCache();
    expect(fileSystem.__files.size).toBe(0);
    expect(audio.__players[0]?.remove).toHaveBeenCalled();
    expect(usePlayback.getState().playingId).toBeNull();
  });

  it('writes nothing when the cache is cleared while the audio is still arriving', async () => {
    let resolve: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise((done) => (resolve = done)));
    speak({ id: 'a', text: 'Clear me mid-air', language: 'en' });
    await flush();
    clearSpeechCache();
    resolve(audioResponse());
    await flush();
    expect(fileSystem.__files.size).toBe(0);
    expect(audio.__players).toHaveLength(0);
    expect(Speech.speak).not.toHaveBeenCalled();
  });

  it('refuses oversized audio and uses the device voice', async () => {
    fetchMock.mockResolvedValueOnce(audioResponse(MP3, { 'Content-Length': String(MAX_AUDIO_BYTES + 1) }));
    speak({ id: 'a', text: 'Huge', language: 'en' });
    await flush();
    expect(audio.__players).toHaveLength(0);
    expect(fileSystem.__files.size).toBe(0);
    expect(Speech.speak).toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(audioResponse(new Uint8Array(MAX_AUDIO_BYTES + 2)));
    speak({ id: 'b', text: 'Huge again', language: 'en' });
    await flush();
    expect(audio.__players).toHaveLength(0);
    expect(Speech.speak).toHaveBeenCalledTimes(2);
  });
});
