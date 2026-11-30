import React from 'react';
import {
  AlertTriangle,
  AudioLines,
  Backpack,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Film,
  Mountain,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  MessageSquare,
} from 'lucide-react';
import {
  ANIMATION_CREDITS,
  CHAPTERS,
  TAS_SIAGA_CHECKLIST,
  TOTAL_DURATION,
  type ChapterId,
  type SimulationPhase,
  type SimulationSnapshot,
} from '../simulation/timeline';

import type {
  CustomVoiceResult,
  GeminiVoiceName,
  SpeakerRoleId,
  TtsProvider,
  VoiceState,
} from '../audio/VoiceFramework';
import { AiVoiceStudioModal } from './AiVoiceStudioModal';
import { ExportVideoModal, type StartExportVideoFn } from './ExportVideoModal';

interface SurvivalHUDProps {
  phase: SimulationPhase;
  snapshot: SimulationSnapshot;
  soundMuted: boolean;
  voiceEnabled: boolean;
  voiceState: VoiceState;
  voiceStudioOpen: boolean;
  playbackSpeed: number;
  dockCollapsed: boolean;
  decisionAnswers: Record<string, string>;
  onStart: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
  onSeek: (timeSeconds: number) => void;
  onSelectChapter: (chapterId: ChapterId) => void;
  onChangeSpeed: (speed: number) => void;
  onToggleSound: () => void;
  onToggleVoice: () => void;
  onToggleCharacterCast: () => void;
  onOpenVoiceStudio: () => void;
  onCloseVoiceStudio: () => void;
  exportModalOpen: boolean;
  onOpenExportModal: () => void;
  onCloseExportModal: () => void;
  onExportVideo: StartExportVideoFn;
  onSelectVoice: (voice: GeminiVoiceName) => void;
  onSelectProvider: (provider: TtsProvider) => void;
  onGenerateCustomVoice: (params: {
    text: string;
    style: string;
    voiceName: GeminiVoiceName;
    speakerRole?: SpeakerRoleId;
    provider?: TtsProvider;
  }) => Promise<CustomVoiceResult>;
  onToggleDock: () => void;
  onAnswerDecision: (decisionId: string, optionId: string) => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const SurvivalHUD: React.FC<SurvivalHUDProps> = ({
  phase,
  snapshot,
  soundMuted,
  voiceEnabled,
  voiceState,
  voiceStudioOpen,
  playbackSpeed,
  dockCollapsed,
  decisionAnswers,
  onStart,
  onTogglePause,
  onRestart,
  onBackToTitle,
  onSeek,
  onSelectChapter,
  onChangeSpeed,
  onToggleSound,
  onToggleVoice,
  onToggleCharacterCast,
  onOpenVoiceStudio,
  onCloseVoiceStudio,
  exportModalOpen,
  onOpenExportModal,
  onCloseExportModal,
  onExportVideo,
  onSelectVoice,
  onSelectProvider,
  onGenerateCustomVoice,
  onToggleDock,
  onAnswerDecision,
}) => {
  const activeDecision = snapshot.activeDecision;
  const chosenOptionId = activeDecision ? decisionAnswers[activeDecision.id] : undefined;
  const chosenOption = activeDecision?.options.find((o) => o.id === chosenOptionId);

  const correctCount = Object.entries(decisionAnswers).filter(([dId, optId]) => {
    if (dId === 'decision-recede') return optId === 'run-high';
    if (dId === 'decision-transport') return optId === 'on-foot';
    if (dId === 'decision-logistics') return optId === 'prioritize-vulnerable';
    return false;
  }).length;

  // Title Screen
  if (phase === 'title') {
    return (
      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-6 md:p-10">
        {/* Scrim gradient on left edge for clean readability over live 3D coastal bay */}
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,15,24,0.88) 0%, rgba(8,15,24,0.62) 45%, rgba(8,15,24,0.08) 100%)',
          }}
        />

        <div className="relative z-10 max-w-3xl mt-auto mb-auto">
          {/* Custom inline SVG Tsunami Crest & Elevation Emblem */}
          <div className="mb-6 flex items-center gap-3.5">
            <svg
              width="48"
              height="48"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect width="48" height="48" rx="10" fill="#0F2942" stroke="#38BDF8" strokeWidth="1.5" />
              <path
                d="M8 33C13 24 19 20 26 23C22 25 22 29 27 31C32 33 36 28 40 24"
                stroke="#38BDF8"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M11 38H37"
                stroke="#F59E0B"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M27 12L35 20M35 20V14M35 20H29"
                stroke="#FDE047"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-sm font-medium tracking-wide text-sky-300">
              Edukasi Mitigasi &amp; Bertahan Hidup · 8 Babak (05:00)
            </span>
          </div>

          <h1
            className="font-display text-4xl md:text-5xl font-bold tracking-tight text-white leading-tight mb-4"
            style={{ textWrap: 'balance' }}
          >
            Siaga Tsunami: Simulasi Evakuasi 3D
          </h1>

          <p className="text-base md:text-lg text-slate-200 leading-relaxed mb-8 max-w-xl">
            Ikuti simulasi sudut pandang orang pertama (POV) 8 babak lengkap dengan 7 karakter suara
            bahasa Indonesia—mulai dari gempa pesisir, peringatan Pos Pantau, evakuasi ke ketinggian,
            pertolongan pertama, hingga penyelamatan Tim SAR.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pointer-events-auto max-w-3xl">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-sm md:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Play className="w-5 h-5 fill-current" />
              Mulai Simulasi
            </button>

            <button
              type="button"
              onClick={onToggleVoice}
              className="inline-flex items-center gap-2 px-3.5 py-3 rounded-lg bg-[#101c2a] hover:bg-[#17283b] border border-white/15 text-slate-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 text-sky-400" />
              {voiceEnabled ? 'Narasi Suara: Aktif' : 'Narasi Suara: Nonaktif'}
            </button>

            <button
              type="button"
              data-testid="open-voice-studio-btn"
              onClick={onOpenVoiceStudio}
              className="inline-flex items-center gap-2 px-3.5 py-3 rounded-lg bg-[#101c2a] hover:bg-[#17283b] border border-sky-400/35 text-sky-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <AudioLines className="w-4 h-4 text-sky-300" />
              Studio Suara (7 Peran)
            </button>

            <button
              type="button"
              data-testid="open-export-mp4-btn"
              onClick={onOpenExportModal}
              className="inline-flex items-center gap-2 px-3.5 py-3 rounded-lg bg-[#101c2a] hover:bg-[#17283b] border border-amber-400/40 text-amber-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Film className="w-4 h-4 text-amber-300" />
              Ekspor MP4
            </button>
          </div>
        </div>

        {/* Clean borderless bottom control hint line */}
        <div className="relative z-10 flex flex-wrap items-center gap-3 text-xs md:text-sm text-slate-300">
          <span>Seret layar untuk menoleh</span>
          <span aria-hidden="true">·</span>
          <span>Spasi untuk mulai / jeda</span>
          <span aria-hidden="true">·</span>
          <span>Angka 1–8 pilih babak</span>
          <span aria-hidden="true">·</span>
          <span>H sembunyikan panel</span>
        </div>

        <AiVoiceStudioModal
          open={voiceStudioOpen}
          activeVoice={voiceState.voiceName}
          useCharacterCast={voiceState.useCharacterCast}
          activeProvider={voiceState.provider}
          availability={voiceState.availability}
          currentChapterText={snapshot.subtitle?.voiceText}
          onClose={onCloseVoiceStudio}
          onSelectVoice={onSelectVoice}
          onToggleCharacterCast={onToggleCharacterCast}
          onSelectProvider={onSelectProvider}
          onGenerateVoice={onGenerateCustomVoice}
        />

        <ExportVideoModal
          open={exportModalOpen}
          voiceName={voiceState.voiceName}
          useCharacterCast={voiceState.useCharacterCast}
          provider={voiceState.provider}
          onClose={onCloseExportModal}
          onExportVideo={onExportVideo}
        />
      </div>
    );
  }

  const statusColorClass =
    snapshot.statusTone === 'safe'
      ? 'text-emerald-300'
      : snapshot.statusTone === 'warning'
        ? 'text-amber-300'
        : snapshot.statusTone === 'caution'
          ? 'text-sky-300'
          : 'text-rose-300';

  const signalColorClass =
    snapshot.phoneSignal === 'NO SERVICE' || snapshot.phoneSignal === 'KOMUNIKASI LUMPUH'
      ? 'text-rose-300'
      : snapshot.phoneSignal === 'TIM SAR AKTIF'
        ? 'text-emerald-300'
        : 'text-sky-300';

  const speakerAccentClass =
    snapshot.subtitle?.cueType === 'broadcast'
      ? 'text-amber-300'
      : snapshot.subtitle?.cueType === 'dialogue'
        ? 'text-emerald-300'
        : 'text-sky-300';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-6">
      {/* Black Closing Fade overlay at 296..300s */}
      {snapshot.closingFade > 0.01 && phase === 'playing' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-15 pointer-events-none bg-black transition-opacity"
          style={{ opacity: Math.min(0.85, snapshot.closingFade * 0.85) }}
        />
      )}

      {/* Top Perimeter Row: Minimal Situational Readout (Top-Left) & Compact Utility Controls (Top-Right) */}
      <div className="flex items-start justify-between gap-4 relative z-20">
        {/* Top-Left Compact Situational Cluster */}
        <div
          className="pointer-events-auto rounded-lg px-4 py-3 border border-white/15 max-w-lg"
          style={{ backgroundColor: 'rgba(10, 17, 26, 0.86)' }}
        >
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300 mb-1">
            <span className="font-semibold text-sky-300">
              Babak {snapshot.chapter.id} dari {CHAPTERS.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className={`inline-flex items-center gap-1 font-semibold ${statusColorClass}`}>
              {snapshot.statusTone === 'safe' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              {snapshot.statusText}
            </span>
          </div>

          <h2 className="font-display text-lg md:text-xl font-bold text-white leading-snug">
            {snapshot.chapter.title}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular">
              <Mountain className="w-3.5 h-3.5 text-amber-400" />
              +{snapshot.elevationMeters.toFixed(1)} m mdpl
            </span>
            <span className={`inline-flex items-center gap-1.5 font-mono-tabular font-semibold ${signalColorClass}`}>
              <Radio className="w-3.5 h-3.5" />
              {snapshot.phoneSignal}
            </span>
            {snapshot.goBagCollected && (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                <Backpack className="w-3.5 h-3.5" />
                Tas Siaga Terbawa
              </span>
            )}
            {snapshot.slowMotionFactor < 1 && (
              <span className="text-amber-300 font-semibold">
                · Momen Kritis (Slow Motion)
              </span>
            )}
          </div>
        </div>

        {/* Top-Right Utility Controls */}
        <div
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg p-1.5 border border-white/15"
          style={{ backgroundColor: 'rgba(10, 17, 26, 0.86)' }}
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSound();
            }}
            aria-label={soundMuted ? 'Nyalakan Efek Suara [M]' : 'Bisukan Efek Suara [M]'}
            title={soundMuted ? 'Efek Suara Mati (M)' : 'Efek Suara Aktif (M)'}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {soundMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-300" />
            )}
            <span className="hidden sm:inline">{soundMuted ? 'Suara Mati' : 'Suara'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleVoice();
            }}
            aria-label={voiceEnabled ? 'Matikan Narasi Indonesia [V]' : 'Aktifkan Narasi Indonesia [V]'}
            title={voiceEnabled ? 'Narasi Suara Aktif (V)' : 'Narasi Suara Mati (V)'}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquare
              className={`w-4 h-4 ${voiceEnabled ? 'text-amber-400' : 'text-slate-400'}`}
            />
            <span className="hidden sm:inline">{voiceEnabled ? 'Narasi' : 'Tanpa Narasi'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="open-voice-studio-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenVoiceStudio();
            }}
            aria-label="Buat Suara AI Studio"
            title="Studio Suara Multi-Karakter"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-sky-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <AudioLines className="w-4 h-4 text-sky-300" />
            <span className="hidden sm:inline">Studio Suara</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="open-export-mp4-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenExportModal();
            }}
            aria-label="Ekspor Video MP4"
            title="Ekspor Video MP4"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-amber-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Film className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">Ekspor MP4</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label={phase === 'paused' ? 'Lanjutkan Simulasi [P]' : 'Jeda Simulasi [P]'}
            title={phase === 'paused' ? 'Lanjutkan (P)' : 'Jeda (P)'}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {phase === 'paused' ? (
              <Play className="w-4 h-4 text-emerald-400 fill-current" />
            ) : (
              <Pause className="w-4 h-4 text-slate-200" />
            )}
            <span className="hidden sm:inline">{phase === 'paused' ? 'Lanjut' : 'Jeda'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Ulangi Simulasi [R]"
            title="Ulangi dari Awal (R)"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4 text-slate-200" />
          </button>
        </div>
      </div>

      {/* Lower Area: Survival Decision Prompt + Character Voice Subtitle + Collapsible Bottom Dock */}
      <div className="flex flex-col items-center gap-3 w-full relative z-20">
        {/* Interactive Survival Decision Card (Chapters 2, 3 & 6) */}
        {phase === 'playing' && activeDecision && (
          <div
            className="pointer-events-auto w-full max-w-xl rounded-lg px-4 py-3.5 border border-amber-400/40"
            style={{ backgroundColor: 'rgba(13, 22, 34, 0.94)' }}
          >
            <p className="text-sm font-semibold text-amber-300 mb-2.5">{activeDecision.prompt}</p>
            {!chosenOption ? (
              <div className="flex flex-wrap gap-2.5">
                {activeDecision.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onAnswerDecision(activeDecision.id, opt.id)}
                    className="px-3.5 py-2 rounded-md bg-[#18293d] hover:bg-[#223954] border border-white/15 text-xs md:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              <div
                className={`flex items-start gap-2 text-xs md:text-sm font-medium ${
                  chosenOption.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {chosenOption.isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                )}
                <span>{chosenOption.feedback}</span>
              </div>
            )}
          </div>
        )}

        {/* Indonesian Multi-Character Voice Subtitle Bar */}
        {snapshot.subtitle && (
          <div
            className="w-full max-w-2xl rounded-lg px-4 py-2.5 border border-white/15 text-center"
            style={{ backgroundColor: 'rgba(9, 15, 24, 0.9)' }}
          >
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold mb-0.5">
              <span className={speakerAccentClass}>{snapshot.subtitle.speakerLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-400 font-normal">
                {voiceState.activeProvider === 'elevenlabs'
                  ? 'ElevenLabs'
                  : voiceState.activeProvider === 'gemini'
                    ? 'Gemini TTS'
                    : voiceState.provider === 'elevenlabs'
                      ? 'ElevenLabs'
                      : voiceState.provider === 'gemini'
                        ? 'Gemini TTS'
                        : 'Otomatis'}
                {voiceState.useCharacterCast ? ' · 7 Karakter' : ` · ${voiceState.voiceName}`}
              </span>
              {voiceEnabled && voiceState.loadingCueId === snapshot.subtitle.id && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-slate-300 font-normal">Memuat suara...</span>
                </>
              )}
              {voiceEnabled && voiceState.isSpeaking && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-amber-300">Sedang Berbicara</span>
                </>
              )}
              {voiceEnabled && voiceState.errorMessage && !voiceState.isSpeaking && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-amber-300/90 font-normal" title={voiceState.errorMessage}>
                    Mode Subtitle
                  </span>
                </>
              )}
            </div>
            <p className="text-sm font-medium text-white leading-snug">
              {snapshot.subtitle.text}
            </p>
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        <div className="pointer-events-auto flex flex-col items-center w-full max-w-4xl">
          <button
            type="button"
            onClick={onToggleDock}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-md border border-b-0 border-white/15 text-xs font-medium text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(10, 17, 26, 0.9)' }}
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Tampilkan Panel (H)
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Sembunyikan Panel (H)
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div
              className="w-full rounded-lg px-4 py-3 border border-white/15 flex flex-col gap-3"
              style={{ backgroundColor: 'rgba(10, 17, 26, 0.9)' }}
            >
              {/* 8 Chapter Navigation Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {CHAPTERS.map((ch) => {
                  const active = snapshot.chapter.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSelectChapter(ch.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-[#142233] text-slate-200 hover:bg-[#1c3047]'
                      }`}
                    >
                      {ch.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Scrubber + Play/Pause + Speed */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-label={phase === 'paused' ? 'Putar' : 'Jeda'}
                  className="p-2 rounded-md bg-[#16273a] hover:bg-[#1f364f] text-white cursor-pointer shrink-0"
                >
                  {phase === 'paused' ? (
                    <Play className="w-4 h-4 fill-current" />
                  ) : (
                    <Pause className="w-4 h-4" />
                  )}
                </button>

                <label htmlFor="timeline-scrubber" className="sr-only">
                  Garis Waktu Simulasi
                </label>
                <input
                  id="timeline-scrubber"
                  type="range"
                  min={0}
                  max={TOTAL_DURATION}
                  step={0.1}
                  value={snapshot.time}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer h-1.5"
                />

                <span className="font-mono-tabular text-xs text-slate-200 whitespace-nowrap shrink-0">
                  {formatTime(snapshot.time)} / {formatTime(TOTAL_DURATION)}
                </span>

                <div className="hidden sm:flex items-center gap-1 bg-[#142233] p-0.5 rounded-md shrink-0">
                  {[0.75, 1, 1.5].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onChangeSpeed(spd)}
                      className={`px-2 py-1 rounded text-xs font-mono-tabular cursor-pointer whitespace-nowrap shrink-0 ${
                        playbackSpeed === spd
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Paused Modal */}
      {phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simulasi Dijeda"
          className="fixed inset-0 z-20 pointer-events-auto flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 11, 18, 0.72)' }}
        >
          <div
            className="w-full max-w-md rounded-xl p-6 border border-white/15 text-center"
            style={{ backgroundColor: '#0e1824' }}
          >
            <h2 className="font-display text-2xl font-bold text-white mb-2">Simulasi Dijeda</h2>
            <p className="text-sm text-slate-300 mb-6">
              Babak {snapshot.chapter.id}: {snapshot.chapter.title} · {formatTime(snapshot.time)}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onTogglePause}
                className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Lanjutkan
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="px-4 py-2.5 rounded-lg bg-[#172638] hover:bg-[#1f334b] border border-white/15 text-slate-100 text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                Ulangi
              </button>
              <button
                type="button"
                onClick={onBackToTitle}
                className="px-4 py-2.5 rounded-lg bg-[#172638] hover:bg-[#1f334b] border border-white/15 text-slate-100 text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                Beranda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Closing Screen: Evakuasi Tim SAR, Kredit & Checklist Wajib Tas Siaga Bencana */}
      {phase === 'gameover' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simulasi Selesai"
          className="fixed inset-0 z-20 pointer-events-auto flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 11, 18, 0.84)' }}
        >
          <div
            className="w-full max-w-2xl rounded-xl p-5 md:p-6 border border-emerald-400/35 max-h-[92vh] overflow-y-auto"
            style={{ backgroundColor: '#0d1722' }}
          >
            <div className="flex items-center gap-2.5 text-emerald-300 text-sm font-semibold mb-1.5">
              <ShieldCheck className="w-5 h-5" />
              <span>Berhasil Dievakuasi Tim SAR Gabungan</span>
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-bold text-white mb-1.5">
              Kesiapsiagaan Menyelamatkan Nyawa
            </h2>
            <p className="text-sm text-amber-300 font-medium mb-4">
              &ldquo;Kenali Ancamannya, Siapkan Strateginya, Selamatkan Nyawanya.&rdquo;
            </p>

            {/* 3 Metrics Strip */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="rounded-lg p-3 bg-[#132233] border border-white/10">
                <div className="text-[11px] text-slate-400">Elevasi Shelter</div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-300">+18.0 m</div>
              </div>
              <div className="rounded-lg p-3 bg-[#132233] border border-white/10">
                <div className="text-[11px] text-slate-400">Keputusan Tepat</div>
                <div className="font-mono-tabular text-lg font-bold text-amber-300">
                  {correctCount} / 3
                </div>
              </div>
              <div className="rounded-lg p-3 bg-[#132233] border border-white/10">
                <div className="text-[11px] text-slate-400">Tas Siaga</div>
                <div className="text-sm font-bold text-sky-300 mt-0.5">Terbawa Lengkap</div>
              </div>
            </div>

            {/* Checklist Wajib Tas Siaga Bencana */}
            <div className="rounded-lg border border-sky-400/25 bg-[#101e2e] p-3.5 mb-4">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-300 mb-2.5">
                <Backpack className="w-4 h-4" />
                <span>Checklist Wajib Tas Siaga Bencana</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TAS_SIAGA_CHECKLIST.map((entry) => (
                  <div
                    key={entry.item}
                    className="flex items-start gap-2 rounded-md bg-[#0b1521] border border-white/5 px-2.5 py-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-white leading-tight">
                        {entry.item}
                      </div>
                      <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        {entry.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Credits */}
            <div className="rounded-lg bg-[#09111a] border border-white/10 px-3.5 py-2.5 mb-5 space-y-1">
              {ANIMATION_CREDITS.map((c) => (
                <div key={c.role} className="text-[11px] text-slate-300">
                  <span className="font-semibold text-slate-400">{c.role}:</span>{' '}
                  <span className="text-slate-200">{c.name}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                Putar Ulang Simulasi
              </button>
              <button
                type="button"
                data-testid="open-export-mp4-gameover-btn"
                onClick={onOpenExportModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#172638] hover:bg-[#1f334b] border border-amber-400/40 text-amber-200 text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                <Film className="w-4 h-4 text-amber-300" />
                Ekspor Video MP4
              </button>
              <button
                type="button"
                onClick={onBackToTitle}
                className="px-4 py-2.5 rounded-lg bg-[#172638] hover:bg-[#1f334b] border border-white/15 text-slate-100 text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                Kembali ke Beranda
              </button>
            </div>
          </div>
        </div>
      )}

      <AiVoiceStudioModal
        open={voiceStudioOpen}
        activeVoice={voiceState.voiceName}
        useCharacterCast={voiceState.useCharacterCast}
        activeProvider={voiceState.provider}
        availability={voiceState.availability}
        currentChapterText={snapshot.subtitle?.voiceText}
        onClose={onCloseVoiceStudio}
        onSelectVoice={onSelectVoice}
        onToggleCharacterCast={onToggleCharacterCast}
        onSelectProvider={onSelectProvider}
        onGenerateVoice={onGenerateCustomVoice}
      />
      <ExportVideoModal
        open={exportModalOpen}
        voiceName={voiceState.voiceName}
        useCharacterCast={voiceState.useCharacterCast}
        provider={voiceState.provider}
        onClose={onCloseExportModal}
        onExportVideo={onExportVideo}
      />
    </div>
  );
};
