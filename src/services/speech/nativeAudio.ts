/**
 * expo-audio and expo-file-system load on first use: demo mode never needs them, and their native modules are absent
 * under the shared Jest setup, where importing them at module load would break every screen that imports tts.
 */

export function loadExpoAudio(): typeof import('expo-audio') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberate lazy load (see above)
  return require('expo-audio');
}

export function loadFileSystem(): typeof import('expo-file-system') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberate lazy load (see above)
  return require('expo-file-system');
}
