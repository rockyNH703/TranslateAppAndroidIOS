import { describeRecognizerProblem } from '../RecognizerNotice';
import { BAR_COUNT, barHeight, pushLevel } from '../Waveform';

// Stand-ins for two shared Jest setup gaps (see test-stubs.ts).
jest.mock('@/components/icons', () => jest.requireActual<typeof import('../test-stubs')>('../test-stubs').iconsStub());
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('../test-stubs')>('../test-stubs').reanimatedStub(),
);

describe('waveform levels', () => {
  it('keeps a rolling window of the newest levels', () => {
    const full = Array.from({ length: BAR_COUNT }, (_, index) => index / BAR_COUNT);
    const next = pushLevel(full, 1);
    expect(next).toHaveLength(BAR_COUNT);
    expect(next[BAR_COUNT - 1]).toBe(1);
    expect(next[0]).toBe(full[1]);
    expect(full).toHaveLength(BAR_COUNT);
  });

  it('maps silence to the shortest bar and clamps loud input', () => {
    expect(barHeight(0)).toBe(4);
    expect(barHeight(1)).toBe(56);
    expect(barHeight(3)).toBe(56);
    expect(barHeight(0.25)).toBeGreaterThan(barHeight(0.1));
  });
});

describe('describeRecognizerProblem', () => {
  it('is silent while the recognizer works', () => {
    expect(describeRecognizerProblem('listening', true, null)).toBeNull();
    expect(describeRecognizerProblem('idle', true, null)).toBeNull();
  });

  it('asks again while the OS still allows it, otherwise points to Settings', () => {
    expect(describeRecognizerProblem('denied', true, null)).toMatchObject({ action: 'retry', actionLabel: 'Allow microphone' });
    expect(describeRecognizerProblem('denied', false, null)).toMatchObject({ action: 'settings', actionLabel: 'Open Settings' });
  });

  it('shows the recognizer’s own error message', () => {
    const message = 'The microphone is not available. Close other apps that use it and try again.';
    expect(describeRecognizerProblem('error', true, message)).toMatchObject({ message, actionLabel: 'Try again' });
  });
});
