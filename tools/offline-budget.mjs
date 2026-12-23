// The shell may include up to floor(10.12 MiB) of art, code, fonts and
// other non-audio data. Keep audio covered by its separate existing limits.
export const nonAudioLimit=10_611_589;
export function verifyNonAudioSize(bytes) {
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>nonAudioLimit)
    throw new RangeError('Offline shell without audio exceeds the 10.12 MiB limit ('+nonAudioLimit+' bytes); got '+bytes);
  return bytes;
}

// Independent code/fonts/icons ceiling, including all non-WebP, non-MP3
// files in the sealed worker inventory. Keep the existing strict comparison
// and the separate full non-audio cap.
export const coreLimit=733*1024;
export const isCoreAsset=path=>!/\.(webp|mp3)$/.test(path);
export function verifyCoreSize(bytes) {
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>=coreLimit)
    throw new RangeError('Offline core must be below 733 KiB ('+coreLimit+' bytes); got '+bytes);
  return bytes;
}

