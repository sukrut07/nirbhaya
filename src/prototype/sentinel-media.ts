import { createHash } from 'node:crypto';
import {
  EvidenceReference,
  MAX_SENTINEL_AUDIO_BYTES,
  MAX_SENTINEL_IMAGE_BYTES,
  SentinelAnalyzeRequest,
} from './sentinel-schemas';
import { PrototypeError } from './workspace';

const imageFormats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' } as const;

export interface SanitizedSentinelMedia {
  image?: {
    mimeType: 'image/jpeg';
    data: string;
    evidence: EvidenceReference;
    sha256Prefix: string;
  };
  audio?: {
    mimeType: NonNullable<SentinelAnalyzeRequest['audio']>['mimeType'];
    data: string;
    durationSeconds: number;
    evidence: EvidenceReference;
    sha256Prefix: string;
  };
}

function shaPrefix(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex').slice(0, 12);
}

function isAudioMagicValid(mimeType: NonNullable<SentinelAnalyzeRequest['audio']>['mimeType'], bytes: Buffer): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === 'audio/webm') {
    return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  }
  if (mimeType === 'audio/ogg') {
    return bytes.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (mimeType === 'audio/wav') {
    return bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WAVE';
  }
  if (mimeType === 'audio/mp4') {
    return bytes.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mimeType === 'audio/mpeg') {
    const id3 = bytes.subarray(0, 3).toString('ascii') === 'ID3';
    const mpegSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
    return id3 || mpegSync;
  }
  return false;
}

export async function sanitizeImagePayload(image: NonNullable<SentinelAnalyzeRequest['image']>) {
  const bytes = Buffer.from(image.data, 'base64');
  if (!bytes.length || bytes.length > MAX_SENTINEL_IMAGE_BYTES || bytes.toString('base64') !== image.data) {
    throw new PrototypeError(400, 'Use a valid JPEG, PNG, or WebP image up to 2 MB.');
  }
  try {
    // Lazy import avoids crashing serverless cold-starts on unrelated routes if native image codecs fail.
    const { default: sharp } = await import('sharp');
    const source = sharp(bytes, { failOn: 'warning', limitInputPixels: 16_000_000 });
    const metadata = await source.metadata();
    if (metadata.format !== imageFormats[image.mimeType] || (metadata.pages ?? 1) !== 1) {
      throw new Error('Invalid image format');
    }
    const clean = await source
      .rotate()
      .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    const digest = shaPrefix(clean);
    const provenance: EvidenceReference['provenance'] =
      image.sourceHint === 'message_screenshot' ? 'message_screenshot_unverified' : 'camera_or_uploaded_image';
    return {
      mimeType: 'image/jpeg' as const,
      data: clean.toString('base64'),
      sha256Prefix: digest,
      evidence: {
        id: `img-${digest}`,
        modality: 'image' as const,
        provenance,
        integrityVerified: true,
        format: 'image/jpeg',
        byteLength: clean.length,
        sha256Prefix: digest,
        exifStripped: true,
        timestampAvailable: Boolean(image.capturedAt),
        details: `Re-encoded JPEG (${clean.length} bytes), EXIF/GPS metadata stripped, hash ${digest}.`,
      },
    };
  } catch {
    throw new PrototypeError(400, 'The image could not be decoded safely. Try a JPEG, PNG, or WebP up to 2 MB.');
  }
}

export function validateAudioPayload(audio: NonNullable<SentinelAnalyzeRequest['audio']>) {
  const bytes = Buffer.from(audio.data, 'base64');
  if (!bytes.length || bytes.length > MAX_SENTINEL_AUDIO_BYTES || bytes.toString('base64') !== audio.data) {
    throw new PrototypeError(400, 'Use a valid audio clip up to 4 MB.');
  }
  if (!isAudioMagicValid(audio.mimeType, bytes)) {
    throw new PrototypeError(400, 'Audio bytes do not match the declared audio container format.');
  }
  const digest = shaPrefix(bytes);
  return {
    mimeType: audio.mimeType,
    data: audio.data,
    durationSeconds: audio.durationSeconds,
    sha256Prefix: digest,
    evidence: {
      id: `aud-${digest}`,
      modality: 'audio' as const,
      provenance: 'live_audio_recording' as const,
      integrityVerified: true,
      format: audio.mimeType,
      byteLength: bytes.length,
      sha256Prefix: digest,
      exifStripped: false,
      timestampAvailable: Boolean(audio.capturedAt),
      details: `Validated ${audio.mimeType} (${audio.durationSeconds.toFixed(1)}s, ${bytes.length} bytes, hash ${digest}); raw audio is not persisted.`,
    },
  };
}

export async function sanitizeSentinelMedia(input: SentinelAnalyzeRequest): Promise<SanitizedSentinelMedia> {
  const [image, audio] = await Promise.all([
    input.image ? sanitizeImagePayload(input.image) : Promise.resolve(undefined),
    Promise.resolve(input.audio ? validateAudioPayload(input.audio) : undefined),
  ]);
  return { image, audio };
}
