import { z } from 'zod';

import { joinUrl } from '@/services/api/httpClient';
import { logWarn } from '@/utils/log';
import { ownValue } from '@/utils/ownValue';

/**
 * Client for the gateway's realtime speech recognition (contract v1, NVIDIA Nemotron behind the gateway):
 *   WS /v1/asr/realtime?language=<app code>, subprotocols ["verba.v1", "bearer.<token>"]
 *   client → binary PCM16 LE mono 16 kHz frames, {type:"commit"}
 *   server → ready | partial{utterance_id,text} | final{utterance_id,text} | committed | error{code,message}
 *   close codes 1000 normal/idle/max, 1008 auth or policy, 1011 upstream, 1013 busy.
 */

export const ASR_CLOSE = { normal: 1000, policy: 1008, upstream: 1011, busy: 1013 } as const;
/** After {type:"commit"}, how long to wait for the last final before closing anyway. */
export const FINISH_TIMEOUT_MS = 4_000;
/** A socket that has not opened by then is treated as unreachable. */
export const CONNECT_TIMEOUT_MS = 10_000;

const serverMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready'), language: z.string().nullable().optional() }),
  z.object({ type: z.literal('partial'), utterance_id: z.number(), text: z.string() }),
  z.object({ type: z.literal('final'), utterance_id: z.number(), text: z.string() }),
  z.object({ type: z.literal('committed') }),
  z.object({ type: z.literal('error'), code: z.string(), message: z.string().optional() }),
]);

export type AsrFailure =
  | 'busy'
  | 'rate_limited'
  | 'unauthorized'
  | 'idle_timeout'
  | 'max_duration'
  | 'upstream'
  /** The socket never opened (network down, or the token was refused at the upgrade). */
  | 'connect_failed'
  /** The socket did not open within CONNECT_TIMEOUT_MS. */
  | 'connect_timeout'
  | 'network';

/** `failure` is null when the session ended normally (closed by the app, or by the server without an error). */
export interface AsrEnd {
  failure: AsrFailure | null;
}

export interface AsrHandlers {
  onOpen: () => void;
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  /** Called exactly once. */
  onEnd: (end: AsrEnd) => void;
}

export interface AsrConnection {
  sendAudio: (frame: Int16Array<ArrayBuffer>) => void;
  /** Commit the audio sent so far, wait for its final (bounded), then close. */
  finish: () => void;
  close: () => void;
}

/** The slice of the WebSocket constructor this client needs (React Native's accepts a protocols array). */
export type WebSocketFactory = new (url: string, protocols: string[]) => WebSocket;

export function asrSocketUrl(baseUrl: string, language: string): string {
  const url = joinUrl(baseUrl, '/v1/asr/realtime').replace(/^http/, 'ws');
  return `${url}?language=${encodeURIComponent(language)}`;
}

const SERVER_FAILURES: Readonly<Record<string, AsrFailure>> = {
  busy: 'busy',
  rate_limited: 'rate_limited',
  unauthorized: 'unauthorized',
  token_expired: 'unauthorized',
  idle_timeout: 'idle_timeout',
  max_duration: 'max_duration',
  upstream_unavailable: 'upstream',
  upstream_timeout: 'upstream',
  internal_error: 'upstream',
};

function failureFor(code: number, serverError: string | null, opened: boolean): AsrFailure | null {
  const fromServer = serverError ? ownValue(SERVER_FAILURES, serverError) : undefined;
  if (fromServer) return fromServer;
  if (code === ASR_CLOSE.busy) return 'busy';
  if (code === ASR_CLOSE.policy) return 'unauthorized';
  if (code === ASR_CLOSE.upstream) return 'upstream';
  if (!opened) return 'connect_failed';
  return code === ASR_CLOSE.normal ? null : 'network';
}

export interface ConnectAsrOptions {
  url: string;
  token: string;
  handlers: AsrHandlers;
  WebSocketImpl?: WebSocketFactory;
  finishTimeoutMs?: number;
  connectTimeoutMs?: number;
}

export function connectAsr({
  url,
  token,
  handlers,
  WebSocketImpl = WebSocket,
  finishTimeoutMs = FINISH_TIMEOUT_MS,
  connectTimeoutMs = CONNECT_TIMEOUT_MS,
}: ConnectAsrOptions): AsrConnection {
  const socket = new WebSocketImpl(url, ['verba.v1', `bearer.${token}`]);
  socket.binaryType = 'arraybuffer';
  let opened = false;
  let ended = false;
  let finishing = false;
  let committed = false;
  let partialPending = false;
  let serverError: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const end = (result: AsrEnd) => {
    if (ended) return;
    ended = true;
    if (timer) clearTimeout(timer);
    clearTimeout(connectTimer);
    handlers.onEnd(result);
  };

  const connectTimer = setTimeout(() => {
    if (opened || ended) return;
    end({ failure: 'connect_timeout' });
    socket.close(ASR_CLOSE.normal);
  }, connectTimeoutMs);

  const close = () => {
    end({ failure: null });
    if (socket.readyState === socket.CONNECTING || socket.readyState === socket.OPEN) socket.close(ASR_CLOSE.normal);
  };

  const maybeClose = () => {
    if (finishing && committed && !partialPending) close();
  };

  const onMessage = (data: unknown) => {
    if (typeof data !== 'string') return;
    let parsed: z.infer<typeof serverMessageSchema>;
    try {
      parsed = serverMessageSchema.parse(JSON.parse(data));
    } catch {
      logWarn('Ignoring an unreadable speech-recognition message');
      return;
    }
    switch (parsed.type) {
      case 'partial':
        partialPending = parsed.text.length > 0;
        if (partialPending) handlers.onPartial(parsed.text);
        return;
      case 'final':
        partialPending = false;
        handlers.onFinal(parsed.text);
        maybeClose();
        return;
      case 'committed':
        committed = true;
        maybeClose();
        return;
      case 'error':
        // Non-fatal: an unpinnable language falls back to auto-detect; a bad frame is dropped.
        if (parsed.code === 'unsupported_language' || parsed.code === 'bad_request') {
          logWarn(`Speech recognition: ${parsed.code}`, parsed.message);
          return;
        }
        serverError = parsed.code;
        return;
      default:
    }
  };

  socket.onopen = () => {
    opened = true;
    clearTimeout(connectTimer);
    if (!ended) handlers.onOpen();
  };
  socket.onmessage = (event) => {
    if (!ended) onMessage(event.data);
  };
  socket.onerror = () => {
    logWarn('Speech recognition socket error');
  };
  socket.onclose = (event) => {
    end({ failure: failureFor(event.code, serverError, opened) });
  };

  return {
    sendAudio(frame) {
      if (ended || finishing || socket.readyState !== socket.OPEN || frame.length === 0) return;
      socket.send(frame.buffer);
    },
    finish() {
      if (ended || finishing) return;
      finishing = true;
      if (socket.readyState !== socket.OPEN) {
        close();
        return;
      }
      socket.send(JSON.stringify({ type: 'commit' }));
      timer = setTimeout(close, finishTimeoutMs);
    },
    close,
  };
}
