import { CHAPTERS, TOTAL_DURATION, type ChapterId } from '../simulation/timeline';

export type ExportScope = 'full' | ChapterId;
export type ExportResolutionId =
  | 'vertical-1080x1920'
  | 'landscape-1920x1080'
  | 'landscape-1280x720';
export type ExportFramerate = 24 | 30;

export interface ExportResolutionPreset {
  id: ExportResolutionId;
  label: string;
  subtitle: string;
  width: number;
  height: number;
  fps: ExportFramerate;
  fov: number;
}

export const EXPORT_FRAMERATE_OPTIONS: { fps: ExportFramerate; label: string; note: string }[] = [
  { fps: 24, label: '24 fps (Animasi Sinematik)', note: 'Gerakan animasi standar film & lebih cepat dirender' },
  { fps: 30, label: '30 fps (Standar Sosial)', note: 'Halus untuk TikTok, Reels & YouTube' },
];

export const EXPORT_RESOLUTION_PRESETS: ExportResolutionPreset[] = [
  {
    id: 'vertical-1080x1920',
    label: '1080×1920 Vertikal',
    subtitle: '9:16 Reels / TikTok / Shorts',
    width: 1080,
    height: 1920,
    fps: 30,
    fov: 74,
  },
  {
    id: 'landscape-1920x1080',
    label: '1920×1080 Full HD',
    subtitle: '16:9 Sinematik / Layar Lebar',
    width: 1920,
    height: 1080,
    fps: 24,
    fov: 62,
  },
  {
    id: 'landscape-1280x720',
    label: '1280×720 Lanskap',
    subtitle: '16:9 HD Ringan',
    width: 1280,
    height: 720,
    fps: 30,
    fov: 62,
  },
];

export function getExportPreset(id: ExportResolutionId): ExportResolutionPreset {
  return (
    EXPORT_RESOLUTION_PRESETS.find((p) => p.id === id) ?? EXPORT_RESOLUTION_PRESETS[0]
  );
}

export interface ExportTimeRange {
  startTime: number;
  endTime: number;
  duration: number;
  label: string;
  slug: string;
}

export function getExportTimeRange(scope: ExportScope): ExportTimeRange {
  if (scope === 'full') {
    return {
      startTime: 0,
      endTime: TOTAL_DURATION,
      duration: TOTAL_DURATION,
      label: 'Simulasi Penuh (Babak 1–8 · 5 Menit)',
      slug: 'penuh',
    };
  }

  const chapter = CHAPTERS.find((c) => c.id === scope) ?? CHAPTERS[0];
  return {
    startTime: chapter.startTime,
    endTime: chapter.endTime,
    duration: Math.max(1, chapter.endTime - chapter.startTime),
    label: `Babak ${chapter.id}: ${chapter.title}`,
    slug: `babak-${chapter.id}`,
  };
}

export function buildExportFileName(
  scope: ExportScope,
  presetId: ExportResolutionId,
  fps?: ExportFramerate
): string {
  const range = getExportTimeRange(scope);
  const preset = getExportPreset(presetId);
  const fpsTag = fps ? `-${fps}fps` : '';
  return `siaga-tsunami-${range.slug}-${preset.width}x${preset.height}${fpsTag}.mp4`;
}

export interface OverlayLayoutRect {
  x: number;
  y: number;
  width: number;
  padding: number;
}

export interface ExportOverlayLayout {
  isVertical: boolean;
  topCard: OverlayLayoutRect;
  subtitleCard: OverlayLayoutRect;
  decisionCard: OverlayLayoutRect;
  progressY: number;
  titleFontSize: number;
  metaFontSize: number;
  subtitleFontSize: number;
  maxSubtitleChars: number;
  maxDecisionChars: number;
}

export function computeOverlayLayout(width: number, height: number): ExportOverlayLayout {
  const isVertical = height > width;
  if (isVertical) {
    const marginX = Math.round(width * 0.055);
    const cardW = width - marginX * 2;
    return {
      isVertical: true,
      topCard: {
        x: marginX,
        y: Math.round(height * 0.062),
        width: cardW,
        padding: 28,
      },
      decisionCard: {
        x: marginX,
        y: Math.round(height * 0.675),
        width: cardW,
        padding: 24,
      },
      subtitleCard: {
        x: marginX,
        y: Math.round(height * 0.78),
        width: cardW,
        padding: 28,
      },
      progressY: height - 18,
      titleFontSize: 38,
      metaFontSize: 25,
      subtitleFontSize: 32,
      maxSubtitleChars: 42,
      maxDecisionChars: 46,
    };
  }

  const scale = width >= 1800 ? 1.38 : 1;
  const marginX = Math.round(36 * scale);
  const topWidth = Math.min(Math.round(580 * scale), Math.round(width * 0.48));
  const subWidth = Math.min(Math.round(920 * scale), width - marginX * 2);
  const decWidth = Math.round(680 * scale);
  return {
    isVertical: false,
    topCard: {
      x: marginX,
      y: Math.round(28 * scale),
      width: topWidth,
      padding: Math.round(20 * scale),
    },
    decisionCard: {
      x: Math.round((width - decWidth) / 2),
      y: height - Math.round(265 * scale),
      width: decWidth,
      padding: Math.round(18 * scale),
    },
    subtitleCard: {
      x: Math.round((width - subWidth) / 2),
      y: height - Math.round(145 * scale),
      width: subWidth,
      padding: Math.round(20 * scale),
    },
    progressY: height - Math.round(8 * scale),
    titleFontSize: Math.round(26 * scale),
    metaFontSize: Math.round(17 * scale),
    subtitleFontSize: Math.round(22 * scale),
    maxSubtitleChars: 66,
    maxDecisionChars: 58,
  };
}

export function wrapTextLines(text: string, maxCharsPerLine: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const limit = Math.max(12, maxCharsPerLine);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= limit) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function encodeWavFromChannels(
  channels: Float32Array[],
  sampleRate: number
): ArrayBuffer {
  const numChannels = Math.max(1, Math.min(2, channels.length));
  const length = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const dataByteLength = length * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = channels[ch][i] ?? 0;
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      offset += 2;
    }
  }

  return buffer;
}

export function packFallbackExportPayload(
  videoBytes: Uint8Array,
  wavBytes: Uint8Array | null
): Uint8Array {
  const audioLen = wavBytes ? wavBytes.byteLength : 0;
  const out = new Uint8Array(8 + videoBytes.byteLength + audioLen);
  const headerView = new DataView(out.buffer);
  headerView.setUint32(0, videoBytes.byteLength, true);
  headerView.setUint32(4, audioLen, true);
  out.set(videoBytes, 8);
  if (wavBytes && audioLen > 0) {
    out.set(wavBytes, 8 + videoBytes.byteLength);
  }
  return out;
}

export function unpackFallbackExportPayload(raw: Uint8Array): {
  videoBytes: Uint8Array;
  wavBytes: Uint8Array | null;
} {
  if (raw.byteLength < 8) {
    throw new Error('INVALID_PAYLOAD_HEADER');
  }
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const videoLen = view.getUint32(0, true);
  const audioLen = view.getUint32(4, true);
  if (videoLen === 0 || 8 + videoLen + audioLen !== raw.byteLength) {
    throw new Error('INVALID_PAYLOAD_LENGTHS');
  }
  const videoBytes = raw.subarray(8, 8 + videoLen);
  const wavBytes = audioLen > 0 ? raw.subarray(8 + videoLen, 8 + videoLen + audioLen) : null;
  return { videoBytes, wavBytes };
}
