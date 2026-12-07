import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { setTranslationService } from '@/services/api/translationService';
import type { TranslationService } from '@/services/api/types';
import { useSettings } from '@/store/settings';

import { useGatewaySpeechRecognizer } from '../useGatewaySpeechRecognizer';
import { useRecognizer } from '../useRecognizer';

jest.mock('@/config/env', () => ({
  appConfig: { apiMode: 'auto', apiBaseUrl: 'https://gateway.test', configError: null },
}));
jest.mock('@/services/gatewaySession', () => ({
  ensureSessionToken: jest.fn(async () => 'token-1'),
  invalidateSession: jest.fn(async () => undefined),
}));
jest.mock('@/utils/log', () => ({ logWarn: jest.fn() }));

interface FakeStream {
  options: { sampleRate: number; channels: number; encoding: string };
  start: jest.Mock;
  stop: jest.Mock;
  release: jest.Mock;
  emit: (samples: Int16Array) => void;
}

jest.mock('expo-audio', () => {
  const streams: unknown[] = [];
  class AudioStream {
    listener: ((buffer: unknown) => void) | null = null;
    start = jest.fn(async () => undefined);
    stop = jest.fn();
    release = jest.fn();
    options: unknown;
    constructor(init: unknown) {
      this.options = init;
      streams.push(this);
    }
    addListener(_name: string, listener: (buffer: unknown) => void) {
      this.listener = listener;
      return { remove: () => (this.listener = null) };
    }
    emit(samples: Int16Array) {
      this.listener?.({ data: samples.buffer, sampleRate: 16_000, channels: 1, timestamp: 0 });
    }
  }
  return {
    __streams: streams,
    AudioModule: { AudioStream },
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
    setAudioModeAsync: jest.fn(async () => undefined),
  };
});

const audio = jest.requireMock<{ __streams: FakeStream[]; requestRecordingPermissionsAsync: jest.Mock }>('expo-audio');
const session = jest.requireMock<{ invalidateSession: jest.Mock }>('@/services/gatewaySession');

/** Stands in for React Native's WebSocket: records what the app sends, lets the test play the server. */
class FakeSocket {
  static instances: FakeSocket[] = [];
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readyState = 0;
  binaryType = 'blob';
  sent: (string | ArrayBuffer)[] = [];
  closedWith: number | null = null;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;

  constructor(
    public url: string,
    public protocols: string[],
  ) {
    FakeSocket.instances.push(this);
  }
  send(data: string | ArrayBuffer) {
    this.sent.push(data);
  }
  close(code: number) {
    this.closedWith = code;
    this.readyState = 3;
    this.onclose?.({ code });
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  message(payload: object) {
    this.onmessage?.({ data: JSON.stringify(payload) });
  }
  serverClose(code: number) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  get json(): unknown[] {
    return this.sent.filter((item): item is string => typeof item === 'string').map((item) => JSON.parse(item));
  }
  get binary(): ArrayBuffer[] {
    return this.sent.filter((item): item is ArrayBuffer => typeof item !== 'string');
  }
}

const socket = () => FakeSocket.instances.at(-1) as FakeSocket;
const stream = () => audio.__streams.at(-1) as FakeStream;

async function startListening(onFinal?: (text: string) => void) {
  const hook = await renderHook(() => useGatewaySpeechRecognizer({ language: 'pt-BR', onFinal }));
  await act(async () => {
    await hook.result.current.start();
  });
  await act(async () => socket().open());
  await waitFor(() => expect(hook.result.current.status).toBe('listening'));
  return hook;
}

describe('useGatewaySpeechRecognizer', () => {
  const realWebSocket = globalThis.WebSocket;

  beforeAll(() => {
    globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  });
  afterAll(() => {
    globalThis.WebSocket = realWebSocket;
  });
  beforeEach(() => {
    jest.clearAllMocks();
    FakeSocket.instances = [];
    audio.__streams.length = 0;
  });

  it('reports a refused microphone and opens nothing', async () => {
    audio.requestRecordingPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    const hook = await renderHook(() => useGatewaySpeechRecognizer({ language: 'en' }));
    await act(async () => {
      await hook.result.current.start();
    });
    expect(hook.result.current.status).toBe('denied');
    expect(hook.result.current.canAskAgain).toBe(false);
    expect(FakeSocket.instances).toHaveLength(0);
  });

  it('streams 16 kHz PCM frames with the session token and pinned language', async () => {
    const hook = await startListening();
    expect(socket().url).toBe('wss://gateway.test/v1/asr/realtime?language=pt-BR');
    expect(socket().protocols).toEqual(['verba.v1', 'bearer.token-1']);
    expect(socket().binaryType).toBe('arraybuffer');
    expect(stream().options).toEqual({ sampleRate: 16_000, channels: 1, encoding: 'int16' });

    await act(async () => stream().emit(new Int16Array(3200).fill(1000)));
    expect(socket().binary.map((frame) => frame.byteLength)).toEqual([3200, 3200]);
    expect(hook.result.current.level).toBeGreaterThan(0.4);
  });

  it('shows partial words live and hands each final phrase over', async () => {
    const onFinal = jest.fn();
    const hook = await startListening(onFinal);

    await act(async () => {
      socket().message({ type: 'ready', sample_rate: 16000, format: 'pcm16', language: 'pt-BR' });
      socket().message({ type: 'partial', utterance_id: 1, text: 'Onde fica' });
    });
    expect(hook.result.current.interim).toBe('Onde fica');
    expect(hook.result.current.transcript).toBe('');

    await act(async () => socket().message({ type: 'final', utterance_id: 1, text: 'Onde fica a estação?' }));
    expect(onFinal).toHaveBeenCalledWith('Onde fica a estação?');
    expect(hook.result.current.transcript).toBe('Onde fica a estação?');
    expect(hook.result.current.interim).toBe('');
    expect(hook.result.current.status).toBe('idle');
    expect(socket().closedWith).toBe(1000);
    expect(stream().stop).toHaveBeenCalled();
    expect(stream().release).toHaveBeenCalled();
  });

  it('commits on stop and waits for the last final before closing', async () => {
    const onFinal = jest.fn();
    const hook = await startListening(onFinal);
    await act(async () => {
      stream().emit(new Int16Array(1000));
      socket().message({ type: 'partial', utterance_id: 1, text: 'hello' });
    });

    await act(async () => hook.result.current.stop());
    expect(stream().stop).toHaveBeenCalled();
    expect(socket().binary.at(-1)?.byteLength).toBe(2000);
    expect(socket().json).toEqual([{ type: 'commit' }]);

    await act(async () => socket().message({ type: 'committed' }));
    expect(socket().closedWith).toBeNull();

    await act(async () => socket().message({ type: 'final', utterance_id: 1, text: 'hello there' }));
    expect(socket().closedWith).toBe(1000);
    expect(onFinal).toHaveBeenCalledWith('hello there');
    expect(hook.result.current.status).toBe('idle');
  });

  it('says nothing was heard when stopped in silence', async () => {
    const hook = await startListening();
    await act(async () => hook.result.current.stop());
    await act(async () => socket().message({ type: 'committed' }));
    expect(socket().closedWith).toBe(1000);
    expect(hook.result.current.status).toBe('no-speech');
  });

  it('explains a busy recognizer (close 1013)', async () => {
    const hook = await startListening();
    await act(async () => {
      socket().message({ type: 'error', code: 'busy', message: 'Speech recognition is at capacity.' });
      socket().serverClose(1013);
    });
    expect(hook.result.current.status).toBe('error');
    expect(hook.result.current.errorMessage).toMatch(/busy/i);
    expect(stream().stop).toHaveBeenCalled();
  });

  it('treats a bare 1013 close as busy too', async () => {
    const hook = await startListening();
    await act(async () => socket().serverClose(1013));
    expect(hook.result.current.errorMessage).toMatch(/busy/i);
  });

  it('starts a new gateway session once when the socket is refused before opening', async () => {
    const hook = await renderHook(() => useGatewaySpeechRecognizer({ language: 'en' }));
    await act(async () => {
      await hook.result.current.start();
    });
    await act(async () => socket().serverClose(1006));
    expect(session.invalidateSession).toHaveBeenCalledTimes(1);
    expect(FakeSocket.instances).toHaveLength(2);

    await act(async () => socket().serverClose(1006));
    expect(FakeSocket.instances).toHaveLength(2);
    expect(hook.result.current.status).toBe('error');
    expect(hook.result.current.errorMessage).toMatch(/connect/i);
  });

  it('releases the microphone and the socket on unmount', async () => {
    const hook = await startListening();
    await hook.unmount();
    expect(stream().stop).toHaveBeenCalled();
    expect(stream().release).toHaveBeenCalled();
    expect(socket().closedWith).toBe(1000);
  });

  it('releases the microphone and the socket when the app goes to the background', async () => {
    const hook = await startListening();
    await act(async () => socket().message({ type: 'final', utterance_id: 1, text: 'kept' }));
    await act(async () => {
      await hook.result.current.start();
    });
    await act(async () => socket().open());
    await waitFor(() => expect(hook.result.current.status).toBe('listening'));

    const listeners = (AppState.addEventListener as jest.Mock).mock.calls.map(([, listener]) => listener);
    await act(async () => listeners.forEach((listener) => listener('background')));
    expect(stream().stop).toHaveBeenCalled();
    expect(socket().closedWith).toBe(1000);
    expect(hook.result.current.status).toBe('idle');
    expect(hook.result.current.transcript).toBe('kept');
  });
});

describe('useRecognizer', () => {
  const recognition = jest.requireMock<{ ExpoSpeechRecognitionModule: { start: jest.Mock } }>('expo-speech-recognition');
  const realWebSocket = globalThis.WebSocket;

  beforeAll(() => {
    globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  });
  afterAll(() => {
    globalThis.WebSocket = realWebSocket;
    setTranslationService(null);
  });
  beforeEach(() => {
    jest.clearAllMocks();
    FakeSocket.instances = [];
    audio.__streams.length = 0;
    setTranslationService({ mode: 'http' } as TranslationService);
  });

  async function startWith(onDeviceSpeech: boolean) {
    useSettings.setState({ onDeviceSpeech });
    const hook = await renderHook(() => useRecognizer({ language: 'en' }));
    await act(async () => {
      await hook.result.current.start();
    });
    return hook;
  }

  it('streams to the gateway by default when the gateway is configured', async () => {
    await startWith(false);
    expect(FakeSocket.instances).toHaveLength(1);
    expect(recognition.ExpoSpeechRecognitionModule.start).not.toHaveBeenCalled();
  });

  it('keeps speech on the phone when the person asked for it: no socket opens', async () => {
    await startWith(true);
    expect(FakeSocket.instances).toHaveLength(0);
    expect(audio.__streams).toHaveLength(0);
    expect(recognition.ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'en-US' }));
  });

  it('uses the device recognizer in demo mode', async () => {
    setTranslationService({ mode: 'mock' } as TranslationService);
    await startWith(false);
    expect(FakeSocket.instances).toHaveLength(0);
    expect(recognition.ExpoSpeechRecognitionModule.start).toHaveBeenCalled();
  });
});
