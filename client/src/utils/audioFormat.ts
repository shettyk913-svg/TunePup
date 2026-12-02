const SUPPORTED_RECORDER_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg'
];

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const mime of SUPPORTED_RECORDER_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore browser quirks
    }
  }
  return '';
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

async function convertToWav(blob: Blob): Promise<Blob | null> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    // Downmix channels to mono
    const length = audioBuffer.length;
    const mono = new Float32Array(length);
    const channels = audioBuffer.numberOfChannels || 1;
    for (let ch = 0; ch < channels; ch += 1) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) {
        mono[i] += data[i] / channels;
      }
    }

    // Downsample if very high rate (> 22050Hz) to keep WAV well under 5MB
    const targetRate = audioBuffer.sampleRate > 24000 ? 16000 : audioBuffer.sampleRate;
    if (targetRate !== audioBuffer.sampleRate) {
      const ratio = audioBuffer.sampleRate / targetRate;
      const newLength = Math.floor(length / ratio);
      const downsampled = new Float32Array(newLength);
      for (let i = 0; i < newLength; i += 1) {
        downsampled[i] = mono[Math.floor(i * ratio)];
      }
      return encodeMonoWav(downsampled, targetRate);
    }

    return encodeMonoWav(mono, audioBuffer.sampleRate);
  } catch {
    return null;
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

function extensionForMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('mp4') || lower.includes('m4a')) return 'mp4';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('flac')) return 'flac';
  return 'webm';
}

/**
 * Prepares recorded audio blobs across browsers (Chrome webm/opus, Safari mp4, etc.)
 * into a format accepted by the backend `/api/recognize` endpoint.
 */
export async function prepareRecordedAudio(
  rawBlob: Blob,
  recorderMime: string
): Promise<{ blob: Blob; filename: string }> {
  const mime = (rawBlob.type || recorderMime || '').toLowerCase();

  // Chrome/Firefox webm or ogg works directly
  if (mime.includes('webm') || mime.includes('ogg')) {
    const ext = extensionForMime(mime);
    const audioMime = mime.startsWith('audio/') ? mime : `audio/${ext}`;
    return {
      blob: rawBlob.type === audioMime ? rawBlob : new Blob([rawBlob], { type: audioMime }),
      filename: `recording.${ext}`
    };
  }

  // Safari mp4 or unknown formats: convert to universal WAV first if possible
  const wav = await convertToWav(rawBlob);
  if (wav && wav.size > 44) {
    return { blob: wav, filename: 'recording.wav' };
  }

  // Fallback: ensure MIME starts with audio/ so multer accepts it
  const safeMime = mime.includes('mp4') ? 'audio/mp4' : 'audio/webm';
  const ext = extensionForMime(safeMime);
  return {
    blob: new Blob([rawBlob], { type: safeMime }),
    filename: `recording.${ext}`
  };
}

const AUDIO_EXT_TO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  aac: 'audio/aac',
  flac: 'audio/flac'
};

export function prepareUploadedAudio(file: File): { blob: Blob; filename: string } | null {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const rawType = (file.type || '').toLowerCase();

  if (rawType.startsWith('audio/')) {
    return { blob: file, filename: file.name || `upload.${ext || 'mp3'}` };
  }

  const mappedMime = AUDIO_EXT_TO_MIME[ext];
  if (mappedMime) {
    return {
      blob: new Blob([file], { type: mappedMime }),
      filename: file.name
    };
  }

  return null;
}
