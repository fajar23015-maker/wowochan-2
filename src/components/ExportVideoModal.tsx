import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Monitor,
  RotateCcw,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import { CHAPTERS, TOTAL_DURATION } from '../simulation/timeline';
import {
  EXPORT_FRAMERATE_OPTIONS,
  EXPORT_RESOLUTION_PRESETS,
  getExportPreset,
  getExportTimeRange,
  type ExportFramerate,
  type ExportResolutionId,
  type ExportScope,
} from '../export/exportConfig';
import type { ExportProgress, ExportVideoParams } from '../export/videoExporter';
import type { GeminiVoiceName, TtsProvider } from '../audio/ttsConfig';

export type StartExportVideoFn = (
  params: Omit<ExportVideoParams, 'stage' | 'voiceName' | 'provider' | 'useCharacterCast'>
) => Promise<{
  videoUrl: string;
  fileName: string;
  fileSizeBytes: number;
}>;

interface ExportVideoModalProps {
  open: boolean;
  voiceName: GeminiVoiceName;
  useCharacterCast: boolean;
  provider: TtsProvider;
  onClose: () => void;
  onExportVideo: StartExportVideoFn;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ExportVideoModal: React.FC<ExportVideoModalProps> = ({
  open,
  voiceName,
  useCharacterCast,
  provider,
  onClose,
  onExportVideo,
}) => {
  const [scope, setScope] = useState<ExportScope>('full');
  const [resolutionId, setResolutionId] = useState<ExportResolutionId>('vertical-1080x1920');
  const [fps, setFps] = useState<ExportFramerate>(24);
  const [includeHud, setIncludeHud] = useState<boolean>(true);
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);
  const [progress, setProgress] = useState<ExportProgress>({
    phase: 'idle',
    percent: 0,
    currentFrame: 0,
    totalFrames: 0,
    statusLabel: '',
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const lastVideoUrlRef = useRef<string | null>(null);

  const isExporting =
    progress.phase === 'audio' ||
    progress.phase === 'frames' ||
    progress.phase === 'muxing';

  const revokeLastUrl = () => {
    if (lastVideoUrlRef.current) {
      URL.revokeObjectURL(lastVideoUrlRef.current);
      lastVideoUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      revokeLastUrl();
    };
  }, []);

  if (!open) return null;

  const selectedRange = getExportTimeRange(scope);
  const selectedPreset = getExportPreset(resolutionId);
  const isVerticalPreview = selectedPreset.height > selectedPreset.width;
  const providerDisplay =
    provider === 'elevenlabs'
      ? 'ElevenLabs'
      : provider === 'gemini'
        ? 'Gemini TTS'
        : 'Otomatis';

  const handleClose = () => {
    if (isExporting) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setProgress({
        phase: 'cancelled',
        percent: 0,
        currentFrame: 0,
        totalFrames: 0,
        statusLabel: 'Ekspor dibatalkan.',
      });
    }
    onClose();
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const handleStartExport = async () => {
    revokeLastUrl();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setProgress({
      phase: 'audio',
      percent: 2,
      currentFrame: 0,
      totalFrames: Math.round(selectedRange.duration * fps),
      statusLabel: 'Memulai proses ekspor MP4...',
    });

    try {
      const result = await onExportVideo({
        scope,
        resolutionId,
        fps,
        includeHud,
        includeAudio,
        signal: controller.signal,
        onProgress: (next) => {
          if (next.videoUrl && next.videoUrl !== lastVideoUrlRef.current) {
            revokeLastUrl();
            lastVideoUrlRef.current = next.videoUrl;
          }
          setProgress(next);
        },
      });
      if (result.videoUrl && result.videoUrl !== lastVideoUrlRef.current) {
        revokeLastUrl();
        lastVideoUrlRef.current = result.videoUrl;
      }
    } catch (err) {
      const aborted =
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === 'AbortError');
      if (aborted) {
        setProgress({
          phase: 'cancelled',
          percent: 0,
          currentFrame: 0,
          totalFrames: 0,
          statusLabel: 'Ekspor dibatalkan oleh pengguna.',
        });
      } else {
        setProgress({
          phase: 'error',
          percent: 0,
          currentFrame: 0,
          totalFrames: 0,
          statusLabel: 'Gagal mengekspor video MP4.',
          errorMessage:
            err instanceof Error ? err.message : 'Terjadi kesalahan saat merender video.',
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleResetToConfig = () => {
    revokeLastUrl();
    setProgress({
      phase: 'idle',
      percent: 0,
      currentFrame: 0,
      totalFrames: 0,
      statusLabel: '',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor Video MP4"
      className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 11, 18, 0.82)' }}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-white/15 p-5 md:p-6 text-slate-100 max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: '#0d1722' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 mb-1">
              <Film className="w-4 h-4" />
              <span>Format Animasi 3D · H.264 + AAC MP4</span>
            </div>
            <h2 className="font-display text-xl md:text-2xl font-bold text-white">
              Ekspor Video MP4
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup Ekspor Video MP4"
            className="p-2 rounded-lg bg-[#162638] hover:bg-[#1f354d] text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {progress.phase !== 'done' && (
          <>
            {/* Scope Selection (Full 5 Menit + Babak 1..8) */}
            <div className="mb-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-300">
              Bagian Simulasi yang Diekspor
            </span>
            <span className="font-mono-tabular text-[11px] text-sky-300">
              Durasi: {Math.round(selectedRange.duration)} detik
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isExporting}
              data-testid="export-scope-full"
              aria-pressed={scope === 'full'}
              onClick={() => setScope('full')}
              className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                scope === 'full'
                  ? 'bg-amber-500/20 border-amber-400 text-white'
                  : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
              }`}
            >
              <div className="text-xs font-bold">Simulasi Penuh</div>
              <div className="font-mono-tabular text-[11px] text-slate-400">
                Babak 1–8 ({TOTAL_DURATION} dtk)
              </div>
            </button>

            {CHAPTERS.map((ch) => {
              const active = scope === ch.id;
              const dur = ch.endTime - ch.startTime;
              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={isExporting}
                  data-testid={`export-scope-chapter-${ch.id}`}
                  aria-pressed={active}
                  onClick={() => setScope(ch.id)}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{ch.shortLabel}</div>
                  <div className="font-mono-tabular text-[11px] text-slate-400">
                    {dur} detik
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Resolution Selection */}
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Resolusi &amp; Rasio Video
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {EXPORT_RESOLUTION_PRESETS.map((preset) => {
              const active = resolutionId === preset.id;
              const isVert = preset.height > preset.width;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isExporting}
                  data-testid={`export-resolution-${preset.id}`}
                  aria-pressed={active}
                  onClick={() => setResolutionId(preset.id)}
                  className={`flex items-center gap-2.5 text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-white'
                      : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
                  }`}
                >
                  {isVert ? (
                    <Smartphone className="w-4 h-4 text-sky-300 shrink-0" />
                  ) : (
                    <Monitor className="w-4 h-4 text-sky-300 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{preset.label}</div>
                    <div className="text-[11px] text-slate-400 truncate">{preset.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Framerate Formatting Option */}
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Laju Frame Animasi (Framerate)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {EXPORT_FRAMERATE_OPTIONS.map((opt) => {
              const active = fps === opt.fps;
              return (
                <button
                  key={opt.fps}
                  type="button"
                  disabled={isExporting}
                  aria-pressed={active}
                  onClick={() => setFps(opt.fps)}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-white'
                      : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[11px] text-slate-400">{opt.note}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Toggles */}
        <div className="mb-5 space-y-2">
          <label className="flex items-start gap-3 rounded-lg bg-[#132132] border border-white/10 px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              disabled={isExporting}
              checked={includeHud}
              onChange={(e) => setIncludeHud(e.target.checked)}
              className="mt-0.5 accent-amber-400 cursor-pointer"
            />
            <div>
              <div className="text-xs font-semibold text-white">
                Sertakan Overlay HUD, Nama Karakter &amp; Penutup Tas Siaga
              </div>
              <div className="text-[11px] text-slate-400">
                Menampilkan babak 1–8, status sinyal NO SERVICE, nama pembicara, dan daftar Tas Siaga di akhir video.
              </div>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-lg bg-[#132132] border border-white/10 px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              disabled={isExporting}
              checked={includeAudio}
              onChange={(e) => setIncludeAudio(e.target.checked)}
              className="mt-0.5 accent-amber-400 cursor-pointer"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Volume2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>Sertakan Audio Lengkap (7 Suara Karakter &amp; Efek Suara)</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Mode: {providerDisplay} · {useCharacterCast ? 'Pemeran Suara Multi-Karakter' : voiceName} (termasuk efek megafon, radio krrsshh, peluit, helikopter &amp; perahu SAR).
              </div>
            </div>
          </label>
        </div>
          </>
        )}

        {/* Progress Bar */}
        {isExporting && (
          <div
            data-testid="export-progress-panel"
            className="mb-4 rounded-lg border border-sky-400/30 bg-[#101e2e] p-3.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs mb-2">
              <span className="inline-flex items-center gap-2 font-medium text-sky-200">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                {progress.statusLabel}
              </span>
              <span className="font-mono-tabular font-semibold text-amber-300 shrink-0">
                {progress.percent}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#09111a] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${Math.max(2, Math.min(100, progress.percent))}%` }}
              />
            </div>
          </div>
        )}

        {/* Cancelled / Error Banner */}
        {(progress.phase === 'error' || progress.phase === 'cancelled') && (
          <div
            role="alert"
            className={`mb-4 rounded-lg border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              progress.phase === 'error'
                ? 'border-rose-400/40 bg-rose-950/50 text-rose-200'
                : 'border-amber-400/40 bg-amber-950/40 text-amber-200'
            }`}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{progress.errorMessage || progress.statusLabel}</span>
          </div>
        )}

        {/* Action Row */}
        {progress.phase !== 'done' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!isExporting ? (
              <button
                type="button"
                data-testid="start-export-mp4-btn"
                onClick={handleStartExport}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Film className="w-4 h-4" />
                Mulai Ekspor MP4
              </button>
            ) : (
              <button
                type="button"
                data-testid="cancel-export-mp4-btn"
                onClick={handleCancelExport}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Batalkan Ekspor
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-lg bg-[#162638] hover:bg-[#1f354d] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Completed Preview & Download */}
        {progress.phase === 'done' && progress.videoUrl && (
          <div data-testid="export-done-panel" className="pt-4 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-emerald-300 mb-3">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {progress.statusLabel}
              </span>
              <span className="font-mono-tabular text-slate-300">
                {progress.fileName} · {formatFileSize(progress.fileSizeBytes)}
              </span>
            </div>

            <div className="rounded-lg bg-[#09111a] border border-white/10 p-2.5 mb-4 flex justify-center">
              <video
                data-testid="exported-mp4-video"
                controls
                playsInline
                src={progress.videoUrl}
                className={
                  isVerticalPreview
                    ? 'max-h-[40vh] w-auto rounded'
                    : 'w-full max-h-[40vh] rounded'
                }
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  data-testid="download-mp4-link"
                  href={progress.videoUrl}
                  download={progress.fileName || 'siaga-tsunami.mp4'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  Unduh .MP4
                </a>
                <button
                  type="button"
                  onClick={handleResetToConfig}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#162638] hover:bg-[#1f354d] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ekspor Ulang
                </button>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-lg bg-[#162638] hover:bg-[#1f354d] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
