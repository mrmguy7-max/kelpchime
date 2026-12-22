// The shell may include up to 6.75 MiB of art, code, fonts and other non-audio
// data. Audio tracks have their own existing limits, verified separately.
export const nonAudioLimit=6.75*1024*1024;
export function verifyNonAudioSize(bytes) {
  if(!Number.isSafeInteger(bytes)||bytes<0||bytes>nonAudioLimit)
    throw new RangeError('Offline shell without audio exceeds the 6.75 MiB limit ('+nonAudioLimit+' bytes); got '+bytes);
  return bytes;
}
