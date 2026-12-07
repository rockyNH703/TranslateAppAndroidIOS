import { asrSocketUrl, CONNECT_TIMEOUT_MS, connectAsr, type AsrHandlers, type WebSocketFactory } from '../asrSocket';

jest.mock('@/utils/log', () => ({ logWarn: jest.fn() }));

class StubSocket {
  static last: StubSocket | null = null;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readyState = 0;
  binaryType = 'blob';
  closedWith: number | null = null;
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onmessage: unknown = null;
  onerror: unknown = null;
  constructor() {
    StubSocket.last = this;
  }
  send() {}
  close(code: number) {
    this.closedWith = code;
    this.readyState = 3;
    this.onclose?.({ code: 1006 });
  }
}

function handlers(): AsrHandlers & { onEnd: jest.Mock } {
  return { onOpen: jest.fn(), onPartial: jest.fn(), onFinal: jest.fn(), onEnd: jest.fn() };
}

describe('connectAsr', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('builds the realtime URL with the pinned language', () => {
    expect(asrSocketUrl('http://localhost:8787/', 'zh-Hans')).toBe('ws://localhost:8787/v1/asr/realtime?language=zh-Hans');
    expect(asrSocketUrl('https://api.example.com', 'en')).toBe('wss://api.example.com/v1/asr/realtime?language=en');
  });

  it('gives up on a socket that does not open in time', () => {
    const events = handlers();
    connectAsr({ url: 'ws://x', token: 't', handlers: events, WebSocketImpl: StubSocket as unknown as WebSocketFactory });
    jest.advanceTimersByTime(CONNECT_TIMEOUT_MS - 1);
    expect(events.onEnd).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(events.onEnd).toHaveBeenCalledTimes(1);
    expect(events.onEnd).toHaveBeenCalledWith({ failure: 'connect_timeout' });
    expect(StubSocket.last?.closedWith).toBe(1000);
  });

  it('keeps an opened socket past the connect timeout', () => {
    const events = handlers();
    connectAsr({ url: 'ws://x', token: 't', handlers: events, WebSocketImpl: StubSocket as unknown as WebSocketFactory });
    const socket = StubSocket.last as StubSocket;
    socket.readyState = 1;
    socket.onopen?.();
    jest.advanceTimersByTime(CONNECT_TIMEOUT_MS * 2);
    expect(events.onOpen).toHaveBeenCalled();
    expect(events.onEnd).not.toHaveBeenCalled();
  });
});
