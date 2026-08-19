// Pure JS WAV audio generator that requires 0 WebAudio dependencies for 100% reliability
export function generateReliableSynthWav(trackIndex: number): Blob {
  const sampleRate = 22050;
  const durationSec = 10;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  // RIFF Chunk
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM format size
  view.setUint16(20, 1, true); // PCM AudioFormat
  view.setUint16(22, 1, true); // 1 Mono channel
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const baseFreqs = [220, 261.63, 329.63, 392.0];
  const rootFreq = baseFreqs[trackIndex % baseFreqs.length];

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beat = t % 0.5;
    const env = Math.exp(-beat * 6);
    // Rich harmonic chord
    const s1 = Math.sin(2 * Math.PI * rootFreq * t);
    const s2 = Math.sin(2 * Math.PI * (rootFreq * 1.5) * t) * 0.5;
    const s3 = Math.sin(2 * Math.PI * (rootFreq * 0.5) * t) * 0.7;
    const sample = (s1 + s2 + s3) * 0.3 * (0.6 + 0.4 * env);

    const clamped = Math.max(-1, Math.min(1, sample));
    const intSample = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(offset, intSample, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
