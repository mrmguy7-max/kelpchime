// The shell may include up to 10 MiB of art, code, fonts and other non-audio
// data. Audio tracks have their own existing limits, verified separately.
export const nonAudioLimit=10*1024*1024;
export function verifyNonAudioSize(bytes) {
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>nonAudioLimit)
    throw new RangeError('Offline shell without audio exceeds the 10 MiB limit ('+nonAudioLimit+' bytes); got '+bytes);
  return bytes;
}

// Independent code/fonts/icons ceiling, including all non-WebP, non-MP3
// files in the sealed worker inventory. Keep the existing strict comparison
// and the separate full non-audio cap.
export const coreLimit=620*1024;
export const isCoreAsset=path=>!/\.(webp|mp3)$/.test(path);
export function verifyCoreSize(bytes) {
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>=coreLimit)
    throw new RangeError('Offline core must be below 620 KiB ('+coreLimit+' bytes); got '+bytes);
  return bytes;
}
