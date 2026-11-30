import { ArrayBufferTarget as Mp4ArrayBufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmArrayBufferTarget, Muxer as WebmMuxer } from 'webm-muxer';
import { renderOfflineAudioMix } from '../audio/offlineAudioMixer';
import type { GeminiVoiceName, TtsProvider } from '../audio/ttsConfig';
import type { TsunamiStage } from '../scene/TsunamiStage';
import {
  buildExportFileName,
  encodeWavFromChannels,
  getExportPreset,
  getExportTimeRange,
  packFallbackExportPayload,
  type ExportFramerate,
  type ExportResolutionId,
  type ExportScope,
} from './exportConfig';
import { drawExportHudOverlay } from './videoHudOverlay';

export type ExportPhase =
  | 'idle'
  | 'audio'
  | 'frames'
  | 'muxing'
  | 'done'
  | 'cancelled'
  | 'error';

export interface ExportProgress {
  phase: ExportPhase;
  percent: number;
  currentFrame: number;
  totalFrames: number;
  statusLabel: string;
  videoUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  errorMessage?: string;
}

export interface ExportVideoParams {
  stage: TsunamiStage;
  scope: ExportScope;
  resolutionId: ExportResolutionId;
  fps?: ExportFramerate;
  includeHud: boolean;
  includeAudio: boolean;
  voiceName: GeminiVoiceName;
  useCharacterCast?: boolean;
  provider: TtsProvider;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}

const H264_CODEC_CANDIDATES = [
  'avc1.640028',
  'avc1.4d002a',
  'avc1.420028',
  'avc1.42001f',
];

async function findSupportedH264Config(
  width: number,
  height: number,
  fps: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of H264_CODEC_CANDIDATES) {
    const cfg: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate: width * height > 1280 * 720 ? 5_500_000 : 3_200_000,
      framerate: fps,
    };
    try {
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support.supported) {
        return cfg;
      }
    } catch {
      // Try next codec candidate
    }
  }
  return null;
}

async function findSupportedAacConfig(
  sampleRate: number,
  numberOfChannels: number
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const cfg: AudioEncoderConfig = {
    codec: 'mp4a.40.2',
    sampleRate,
    numberOfChannels,
    bitrate: 160_000,
  };
  try {
    const support = await AudioEncoder.isConfigSupported(cfg);
    return support.supported ? cfg : null;
  } catch {
    return null;
  }
}

async function findSupportedVp8Config(
  width: number,
  height: number,
  fps: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of ['vp8', 'vp09.00.10.08']) {
    const cfg: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate: width * height > 1280 * 720 ? 6_000_000 : 3_200_000,
      framerate: fps,
      latencyMode: 'realtime',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support.supported) {
        return cfg;
      }
    } catch {
      // Try next codec candidate
    }
  }
  return null;
}

function encodeAudioBufferWithEncoder(
  audioBuffer: AudioBuffer,
  audioEncoder: AudioEncoder
): void {
  const sampleRate = audioBuffer.sampleRate;
  const numberOfChannels = audioBuffer.numberOfChannels;
  const totalFrames = audioBuffer.length;
  const chunkSize = 4096;

  for (let offset = 0; offset < totalFrames; offset += chunkSize) {
    const frameCount = Math.min(chunkSize, totalFrames - offset);
    const planar = new Float32Array(frameCount * numberOfChannels);
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const chData = audioBuffer.getChannelData(ch);
      planar.set(chData.subarray(offset, offset + frameCount), ch * frameCount);
    }
    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frameCount,
      numberOfChannels,
      timestamp: Math.round((offset / sampleRate) * 1_000_000),
      data: planar,
    });
    audioEncoder.encode(audioData);
    audioData.close();
  }
}

async function captureWithMediaRecorderFallback(params: {
  stage: TsunamiStage;
  compositorCanvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  startTime: number;
  duration: number;
  width: number;
  height: number;
  fps: number;
  fov: number;
  includeHud: boolean;
  voiceLabel: string;
  signal: AbortSignal;
  onFrameProgress: (frame: number, total: number) => void;
}): Promise<Uint8Array> {
  const {
    stage,
    compositorCanvas,
    ctx,
    startTime,
    duration,
    width,
    height,
    fps,
    fov,
    includeHud,
    voiceLabel,
    signal,
    onFrameProgress,
  } = params;

  const stream = compositorCanvas.captureStream(fps);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
    ? 'video/webm;codecs=vp8'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const stopped = new Promise<Uint8Array>((resolve, reject) => {
    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunks, { type: mimeType });
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      } catch (err) {
        reject(err);
      }
    };
    recorder.onerror = () => reject(new Error('MediaRecorder gagal merekam kanvas.'));
  });

  stage.beginExport(width, height, fov, startTime);
  recorder.start(250);

  const totalFrames = Math.max(1, Math.round(duration * fps));
  const dt = 1 / fps;

  try {
    for (let f = 0; f < totalFrames; f++) {
      if (signal.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      const clipElapsed = f * dt;
      const simTime = startTime + clipElapsed;
      const { canvas: glCanvas, snapshot } = stage.renderExportFrame(simTime, dt);
      ctx.drawImage(glCanvas, 0, 0, width, height);
      if (includeHud) {
        drawExportHudOverlay(ctx, snapshot, {
          width,
          height,
          voiceLabel,
          clipElapsed,
          clipDuration: duration,
        });
      }
      onFrameProgress(f + 1, totalFrames);
      await new Promise((r) => setTimeout(r, Math.round(1000 / fps)));
    }
  } finally {
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    stage.endExport();
  }

  return stopped;
}

export async function exportSimulationToMp4(params: ExportVideoParams): Promise<{
  videoUrl: string;
  fileName: string;
  fileSizeBytes: number;
}> {
  const {
    stage,
    scope,
    resolutionId,
    includeHud,
    includeAudio,
    voiceName,
    useCharacterCast = true,
    provider,
    signal,
    onProgress,
  } = params;

  const preset = getExportPreset(resolutionId);
  const fps = params.fps ?? preset.fps;
  const range = getExportTimeRange(scope);
  const fileName = buildExportFileName(scope, resolutionId, fps);
  const { width, height, fov } = preset;
  const totalFrames = Math.max(1, Math.round(range.duration * fps));
  const dt = 1 / fps;

  const castLabel = useCharacterCast ? 'Multi-Karakter' : voiceName;
  const voiceLabel =
    provider === 'elevenlabs'
      ? `ElevenLabs · ${castLabel}`
      : provider === 'gemini'
        ? `Gemini · ${castLabel}`
        : `Suara AI · ${castLabel}`;

  // Step 1: Mix deterministic offline audio (Multi-character TTS + 8-chapter SFX)
  let audioBuffer: AudioBuffer | null = null;
  if (includeAudio) {
    onProgress({
      phase: 'audio',
      percent: 4,
      currentFrame: 0,
      totalFrames,
      statusLabel: 'Menyiapkan narasi multi-karakter & efek suara...',
    });

    audioBuffer = await renderOfflineAudioMix({
      startTime: range.startTime,
      endTime: range.endTime,
      includeVoice: true,
      includeSfx: true,
      voiceName,
      useCharacterCast,
      provider,
      signal,
      onStatus: (statusLabel) => {
        onProgress({
          phase: 'audio',
          percent: 8,
          currentFrame: 0,
          totalFrames,
          statusLabel,
        });
      },
    });
  }

  if (signal.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }

  const compositorCanvas = document.createElement('canvas');
  compositorCanvas.width = width;
  compositorCanvas.height = height;
  const ctx = compositorCanvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Tidak dapat membuat kanvas kompositor 2D.');
  }

  // Step 2: Detect whether browser supports native WebCodecs H.264 + AAC MP4 muxing
  const h264Config = await findSupportedH264Config(width, height, fps);
  const aacConfig = includeAudio
    ? await findSupportedAacConfig(
        audioBuffer?.sampleRate ?? 44100,
        audioBuffer?.numberOfChannels ?? 2
      )
    : null;

  const canUseDirectMp4 = Boolean(h264Config && (!includeAudio || aacConfig));

  if (canUseDirectMp4 && h264Config) {
    const target = new Mp4ArrayBufferTarget();
    const muxer = new Mp4Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
        frameRate: fps,
      },
      audio:
        includeAudio && audioBuffer && aacConfig
          ? {
              codec: 'aac',
              numberOfChannels: audioBuffer.numberOfChannels,
              sampleRate: audioBuffer.sampleRate,
            }
          : undefined,
      fastStart: 'in-memory',
    });

    let encoderError: Error | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure(h264Config);

    let audioEncoder: AudioEncoder | null = null;
    if (includeAudio && audioBuffer && aacConfig) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error(String(err));
        },
      });
      audioEncoder.configure(aacConfig);
      encodeAudioBufferWithEncoder(audioBuffer, audioEncoder);
    }

    stage.beginExport(width, height, fov, range.startTime);
    try {
      for (let f = 0; f < totalFrames; f++) {
        if (signal.aborted) {
          throw new DOMException('Export cancelled', 'AbortError');
        }
        if (encoderError) throw encoderError;

        const clipElapsed = f * dt;
        const simTime = range.startTime + clipElapsed;
        const { canvas: glCanvas, snapshot } = stage.renderExportFrame(simTime, dt);
        ctx.drawImage(glCanvas, 0, 0, width, height);

        if (includeHud) {
          drawExportHudOverlay(ctx, snapshot, {
            width,
            height,
            voiceLabel,
            clipElapsed,
            clipDuration: range.duration,
          });
        }

        const frame = new VideoFrame(compositorCanvas, {
          timestamp: Math.round(clipElapsed * 1_000_000),
          duration: Math.round(dt * 1_000_000),
        });
        videoEncoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
        frame.close();

        if (videoEncoder.encodeQueueSize > 16) {
          await videoEncoder.flush();
        }

        if (f % 8 === 0 || f === totalFrames - 1) {
          const pct = 12 + Math.round(((f + 1) / totalFrames) * 80);
          onProgress({
            phase: 'frames',
            percent: pct,
            currentFrame: f + 1,
            totalFrames,
            statusLabel: `Merender frame 3D (${f + 1}/${totalFrames})...`,
          });
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      onProgress({
        phase: 'muxing',
        percent: 95,
        currentFrame: totalFrames,
        totalFrames,
        statusLabel: 'Menyusun file MP4...',
      });

      await videoEncoder.flush();
      if (audioEncoder) {
        await audioEncoder.flush();
      }
      if (encoderError) throw encoderError;
      muxer.finalize();
    } finally {
      try {
        videoEncoder.close();
      } catch {
        // Ignore close after error
      }
      try {
        audioEncoder?.close();
      } catch {
        // Ignore close after error
      }
      stage.endExport();
    }

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    const videoUrl = URL.createObjectURL(blob);
    onProgress({
      phase: 'done',
      percent: 100,
      currentFrame: totalFrames,
      totalFrames,
      statusLabel: 'Video MP4 siap diunduh!',
      videoUrl,
      fileName,
      fileSizeBytes: blob.size,
    });
    return { videoUrl, fileName, fileSizeBytes: blob.size };
  }

  // Fallback path: Encode video via WebCodecs VP8/VP9 (or MediaRecorder) + WAV audio -> server ffmpeg MP4
  const useSoftwareScale = stage.isSoftwareWebGL();
  const encodeWidth = useSoftwareScale ? Math.max(320, Math.round((width * 0.5) / 2) * 2) : width;
  const encodeHeight = useSoftwareScale ? Math.max(320, Math.round((height * 0.5) / 2) * 2) : height;
  if (useSoftwareScale) {
    compositorCanvas.width = encodeWidth;
    compositorCanvas.height = encodeHeight;
  }

  const vp8Config = await findSupportedVp8Config(encodeWidth, encodeHeight, fps);
  let webmBytes: Uint8Array;

  if (vp8Config) {
    const target = new WebmArrayBufferTarget();
    const muxer = new WebmMuxer({
      target,
      video: {
        codec: vp8Config.codec.startsWith('vp09') ? 'V_VP9' : 'V_VP8',
        width: encodeWidth,
        height: encodeHeight,
        frameRate: fps,
      },
    });

    let encoderError: Error | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure(vp8Config);

    stage.beginExport(width, height, fov, range.startTime);
    try {
      for (let f = 0; f < totalFrames; f++) {
        if (signal.aborted) {
          throw new DOMException('Export cancelled', 'AbortError');
        }
        if (encoderError) throw encoderError;

        const clipElapsed = f * dt;
        const simTime = range.startTime + clipElapsed;
        const { canvas: glCanvas, snapshot } = stage.renderExportFrame(simTime, dt);
        ctx.drawImage(glCanvas, 0, 0, encodeWidth, encodeHeight);

        if (includeHud) {
          ctx.save();
          if (useSoftwareScale) {
            ctx.scale(encodeWidth / width, encodeHeight / height);
          }
          drawExportHudOverlay(ctx, snapshot, {
            width,
            height,
            voiceLabel,
            clipElapsed,
            clipDuration: range.duration,
          });
          ctx.restore();
        }

        const frame = new VideoFrame(compositorCanvas, {
          timestamp: Math.round(clipElapsed * 1_000_000),
          duration: Math.round(dt * 1_000_000),
        });
        videoEncoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
        frame.close();

        if (videoEncoder.encodeQueueSize > 48) {
          await videoEncoder.flush();
        }

        if (f % 8 === 0 || f === totalFrames - 1) {
          const pct = 12 + Math.round(((f + 1) / totalFrames) * 74);
          onProgress({
            phase: 'frames',
            percent: pct,
            currentFrame: f + 1,
            totalFrames,
            statusLabel: `Merender frame 3D (${f + 1}/${totalFrames})...`,
          });
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      await videoEncoder.flush();
      if (encoderError) throw encoderError;
      muxer.finalize();
    } finally {
      try {
        videoEncoder.close();
      } catch {
        // Ignore
      }
      stage.endExport();
    }
    webmBytes = new Uint8Array(target.buffer);
  } else {
    webmBytes = await captureWithMediaRecorderFallback({
      stage,
      compositorCanvas,
      ctx,
      startTime: range.startTime,
      duration: range.duration,
      width,
      height,
      fps,
      fov,
      includeHud,
      voiceLabel,
      signal,
      onFrameProgress: (currentFrame, total) => {
        const pct = 12 + Math.round((currentFrame / total) * 74);
        onProgress({
          phase: 'frames',
          percent: pct,
          currentFrame,
          totalFrames: total,
          statusLabel: `Merekam frame 3D (${currentFrame}/${total})...`,
        });
      },
    });
  }

  onProgress({
    phase: 'muxing',
    percent: 90,
    currentFrame: totalFrames,
    totalFrames,
    statusLabel: 'Mengonversi ke format MP4 (H.264 + AAC)...',
  });

  const wavBytes =
    includeAudio && audioBuffer
      ? new Uint8Array(
          encodeWavFromChannels(
            [
              audioBuffer.getChannelData(0),
              audioBuffer.numberOfChannels > 1
                ? audioBuffer.getChannelData(1)
                : audioBuffer.getChannelData(0),
            ],
            audioBuffer.sampleRate
          )
        )
      : null;

  const packedPayload = packFallbackExportPayload(webmBytes, wavBytes);
  const exportEndpoint = useSoftwareScale
    ? `/api/export-mp4?targetWidth=${width}&targetHeight=${height}`
    : '/api/export-mp4';
  const res = await fetch(exportEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: new Blob([packedPayload.buffer as ArrayBuffer], {
      type: 'application/octet-stream',
    }),
    signal,
  });

  if (!res.ok) {
    let errText = 'Gagal mengonversi video ke MP4.';
    try {
      const errJson = (await res.json()) as { error?: string };
      if (errJson.error) errText = errJson.error;
    } catch {
      // Ignore parse failure
    }
    throw new Error(errText);
  }

  const mp4Blob = await res.blob();
  const videoUrl = URL.createObjectURL(mp4Blob);
  onProgress({
    phase: 'done',
    percent: 100,
    currentFrame: totalFrames,
    totalFrames,
    statusLabel: 'Video MP4 siap diunduh!',
    videoUrl,
    fileName,
    fileSizeBytes: mp4Blob.size,
  });
  return { videoUrl, fileName, fileSizeBytes: mp4Blob.size };
}
