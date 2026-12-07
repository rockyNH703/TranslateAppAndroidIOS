import { createFramer, FRAME_SAMPLES, pcmLevel, toMono16k } from '../pcm';

describe('PCM helpers', () => {
  it('passes 16 kHz mono through unchanged', () => {
    const input = new Int16Array([1, -2, 3, -4]);
    expect([...toMono16k(input.buffer, 16_000, 1)]).toEqual([1, -2, 3, -4]);
  });

  it('keeps channel 0 and converts 48 kHz to 16 kHz', () => {
    // Stereo 48 kHz: left ramps 0..5, right is noise that must be dropped.
    const stereo = new Int16Array([0, 999, 1, 999, 2, 999, 3, 999, 4, 999, 5, 999]);
    expect([...toMono16k(stereo.buffer, 48_000, 2)]).toEqual([0, 3]);
  });

  it('interpolates when upsampling', () => {
    const input = new Int16Array([0, 100]);
    expect([...toMono16k(input.buffer, 8_000, 1)]).toEqual([0, 50, 100, 100]);
  });

  it('maps silence to 0 and full scale to 1', () => {
    expect(pcmLevel(new Int16Array(160))).toBe(0);
    expect(pcmLevel(new Int16Array(160).fill(32767))).toBeCloseTo(1, 2);
    const speech = pcmLevel(new Int16Array(160).fill(1000)); // about −30 dBFS
    expect(speech).toBeGreaterThan(0.4);
    expect(speech).toBeLessThan(0.6);
  });

  it('cuts any buffer sizes into fixed 100 ms frames', () => {
    const framer = createFramer();
    expect(framer.push(new Int16Array(1000))).toHaveLength(0);
    const frames = framer.push(new Int16Array(2500));
    expect(frames.map((frame) => frame.length)).toEqual([FRAME_SAMPLES, FRAME_SAMPLES]);
    expect(framer.flush()).toHaveLength(3500 - 2 * FRAME_SAMPLES);
    expect(framer.flush()).toHaveLength(0);
  });
});
