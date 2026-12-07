/** PCM16 helpers for the realtime ASR stream (gateway wants little-endian PCM16, mono, 16 kHz). */

export const ASR_SAMPLE_RATE = 16_000;
/** 100 ms frames: inside the gateway's 20–1000 ms guidance and far below its 32000-byte cap. */
export const FRAME_SAMPLES = ASR_SAMPLE_RATE / 10;

/**
 * Microphone buffer (int16 LE, interleaved) → mono 16 kHz Int16Array. The OS may deliver another rate or more
 * channels than requested: channel 0 is kept and the rate is converted by linear interpolation.
 */
export function toMono16k(data: ArrayBuffer, sampleRate: number, channels: number): Int16Array<ArrayBuffer> {
  const input = new Int16Array(data, 0, Math.floor(data.byteLength / 2));
  const step = Math.max(1, channels);
  const frames = Math.floor(input.length / step);
  if (sampleRate === ASR_SAMPLE_RATE && step === 1) return input.slice();
  const ratio = sampleRate / ASR_SAMPLE_RATE;
  const length = Math.floor(frames / ratio);
  const output = new Int16Array(length);
  for (let index = 0; index < length; index += 1) {
    const position = index * ratio;
    const before = Math.floor(position);
    const after = Math.min(before + 1, frames - 1);
    const a = input[before * step] ?? 0;
    const b = input[after * step] ?? 0;
    output[index] = Math.round(a + (b - a) * (position - before));
  }
  return output;
}

/** RMS of a PCM16 buffer mapped from −60…0 dBFS to 0–1, the waveform's scale. */
export function pcmLevel(samples: Int16Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const rms = Math.sqrt(sum / samples.length) / 32768;
  if (rms <= 0) return 0;
  return Math.max(0, Math.min(1, (20 * Math.log10(rms) + 60) / 60));
}

/** Collects samples and hands out fixed-size frames; `flush` returns whatever is left (possibly empty). */
export function createFramer(frameSamples: number = FRAME_SAMPLES) {
  let pending = new Int16Array(0);
  return {
    push(samples: Int16Array): Int16Array<ArrayBuffer>[] {
      const joined = new Int16Array(pending.length + samples.length);
      joined.set(pending);
      joined.set(samples, pending.length);
      const frames: Int16Array<ArrayBuffer>[] = [];
      let offset = 0;
      for (; offset + frameSamples <= joined.length; offset += frameSamples) {
        frames.push(joined.slice(offset, offset + frameSamples));
      }
      pending = joined.slice(offset);
      return frames;
    },
    flush(): Int16Array<ArrayBuffer> {
      const rest = pending;
      pending = new Int16Array(0);
      return rest;
    },
  };
}
