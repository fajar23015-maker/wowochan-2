import React from 'react';
import {
  AlertTriangle,
  AudioLines,
  Backpack,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  MessageSquare,
} from 'lucide-react';
import {
  CHAPTERS,
  TOTAL_DURATION,
  type ChapterId,
  type SimulationPhase,
  type SimulationSnapshot,
} from '../simulation/timeline';

import type {
  CustomVoiceResult,
  GeminiVoiceName,
  VoiceState,
} from '../audio/VoiceFramework';
import { AiVoiceStudioModal } from './AiVoiceStudioModal';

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
  onOpenVoiceStudio: () => void;
  onCloseVoiceStudio: () => void;
  onSelectVoice: (voice: GeminiVoiceName) => void;
  onGenerateCustomVoice: (params: {
    text: string;
    style: string;
    voiceName: GeminiVoiceName;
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
  onOpenVoiceStudio,
  onCloseVoiceStudio,
  onSelectVoice,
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
              'linear-gradient(90deg, rgba(8,15,24,0.88) 0%, rgba(8,15,24,0.62) 42%, rgba(8,15,24,0.08) 100%)',
          }}
        />

        <div className="relative z-10 max-w-xl mt-auto mb-auto">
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
              Edukasi Keselamatan Pesisir Indonesia
            </span>
          </div>

          <h1
            className="font-display text-4xl md:text-5xl font-bold tracking-tight text-white leading-tight mb-4"
            style={{ textWrap: 'balance' }}
          >
            Siaga Tsunami: Simulasi Evakuasi 3D
          </h1>

          <p className="text-base md:text-lg text-slate-200 leading-relaxed mb-8 max-w-lg">
            Ikuti pengalaman sudut pandang orang pertama (POV) lengkap dengan narasi suara bahasa
            Indonesia dan tata suara realistis untuk mempelajari langkah menyelamatkan diri saat
            gempa dan tsunami melanda pesisir.
          </p>

          <div className="flex flex-wrap items-center gap-4 pointer-events-auto">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Play className="w-5 h-5 fill-current" />
              Mulai Simulasi
            </button>

            <button
              type="button"
              onClick={onToggleVoice}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#101c2a] hover:bg-[#17283b] border border-white/15 text-slate-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 text-sky-400" />
              {voiceEnabled ? 'Narasi Suara: Aktif' : 'Narasi Suara: Nonaktif'}
            </button>

            <button
              type="button"
              data-testid="open-voice-studio-btn"
              onClick={onOpenVoiceStudio}
              className="inline-flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#101c2a] hover:bg-[#17283b] border border-sky-400/35 text-sky-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <AudioLines className="w-4 h-4 text-sky-300" />
              Buat Suara AI
            </button>
          </div>
        </div>

        {/* Clean borderless bottom control hint line */}
        <div className="relative z-10 flex flex-wrap items-center gap-3 text-xs md:text-sm text-slate-300">
          <span>Seret layar untuk menoleh</span>
          <span aria-hidden="true">·</span>
          <span>Spasi untuk mulai / jeda</span>
          <span aria-hidden="true">·</span>
          <span>Angka 1–5 pilih babak</span>
          <span aria-hidden="true">·</span>
          <span>H sembunyikan panel</span>
        </div>

        <AiVoiceStudioModal
          open={voiceStudioOpen}
          activeVoice={voiceState.voiceName}
          currentChapterText={snapshot.subtitle?.voiceText}
          onClose={onCloseVoiceStudio}
          onSelectVoice={onSelectVoice}
          onGenerateVoice={onGenerateCustomVoice}
        />
      </div>
    );
  }

  const dangerColorClass =
    snapshot.chapter.dangerLevel === 'Aman'
      ? 'text-emerald-300'
      : snapshot.chapter.dangerLevel === 'Waspada'
        ? 'text-amber-300'
        : 'text-orange-300';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-6">
      {/* Top Perimeter Row: Minimal Situational Readout (Top-Left) & Compact Utility Controls (Top-Right) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Compact Situational Cluster */}
        <div
          className="pointer-events-auto rounded-lg px-4 py-3 border border-white/15 max-w-md"
          style={{ backgroundColor: 'rgba(10, 17, 26, 0.86)' }}
        >
          <div className="flex items-center gap-2.5 text-xs text-slate-300 mb-1">
            <span className="font-semibold text-sky-300">Babak {snapshot.chapter.id} dari 5</span>
            <span aria-hidden="true">·</span>
            <span className={`inline-flex items-center gap-1 font-semibold ${dangerColorClass}`}>
              {snapshot.chapter.dangerLevel === 'Aman' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              Status: {snapshot.chapter.dangerLevel}
            </span>
          </div>

          <h2 className="font-display text-lg md:text-xl font-bold text-white leading-snug">
            {snapshot.chapter.title}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-200">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular">
              <Mountain className="w-3.5 h-3.5 text-amber-400" />
              Elevasi: +{snapshot.elevationMeters.toFixed(1)} m mdpl
            </span>
            {snapshot.goBagCollected && (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                <Backpack className="w-3.5 h-3.5" />
                Tas Siaga Terbawa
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
            title="Generator Suara AI Studio"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-sky-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <AudioLines className="w-4 h-4 text-sky-300" />
            <span className="hidden sm:inline">Buat Suara</span>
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

      {/* Lower Area: Survival Decision Prompt + Indonesian Voice Subtitle + Collapsible Bottom Dock */}
      <div className="flex flex-col items-center gap-3 w-full">
        {/* Interactive Survival Decision Card (Chapters 2 & 3) */}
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

        {/* Indonesian Voice Subtitle Bar */}
        {snapshot.subtitle && (
          <div
            className="w-full max-w-2xl rounded-lg px-4 py-2.5 border border-white/15 text-center"
            style={{ backgroundColor: 'rgba(9, 15, 24, 0.88)' }}
          >
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-sky-300 mb-0.5">
              <span>Narasi AI · {voiceState.voiceName} (id-ID)</span>
              {voiceEnabled && voiceState.loadingCueId === snapshot.subtitle.id && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-300">Memuat suara...</span>
                </>
              )}
              {voiceEnabled && voiceState.isSpeaking && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">Sedang Berbicara</span>
                </>
              )}
              {voiceEnabled && voiceState.errorMessage && !voiceState.isSpeaking && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300/90" title={voiceState.errorMessage}>
                    Mode Subtitle (Suara AI belum aktif)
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
              {/* Chapter Navigation Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {CHAPTERS.map((ch) => {
                  const active = snapshot.chapter.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSelectChapter(ch.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

      {/* Completion / Safe Zone Summary Modal */}
      {phase === 'gameover' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simulasi Selesai"
          className="fixed inset-0 z-20 pointer-events-auto flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 11, 18, 0.78)' }}
        >
          <div
            className="w-full max-w-lg rounded-xl p-6 md:p-7 border border-emerald-400/35"
            style={{ backgroundColor: '#0d1722' }}
          >
            <div className="flex items-center gap-2.5 text-emerald-300 text-sm font-semibold mb-2">
              <ShieldCheck className="w-5 h-5" />
              <span>Berhasil Mencapai Zona Aman</span>
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-bold text-white mb-2">
              Anda Selamat dari Tsunami
            </h2>
            <p className="text-sm text-slate-300 mb-5">
              Simulasi evakuasi pesisir selesai. Ingat tiga langkah utama penyelamatan diri:
            </p>

            {/* 3 Metrics Strip */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="rounded-lg p-3 bg-[#132233] border border-white/10">
                <div className="text-[11px] text-slate-400">Elevasi Akhir</div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-300">+18.0 m</div>
              </div>
              <div className="rounded-lg p-3 bg-[#132233] border border-white/10">
                <div className="text-[11px] text-slate-400">Keputusan Tepat</div>
                <div className="font-mono-tabular text-lg font-bold text-amber-300">
                  {correctCount} / 2
                </div>
              </div>
              <div className="rounded-lg p-3 bg-[#132233] border border-white/10">
                <div className="text-[11px] text-slate-400">Tas Siaga</div>
                <div className="text-sm font-bold text-sky-300 mt-0.5">Terbawa</div>
              </div>
            </div>

            <ol className="space-y-2 text-sm text-slate-200 mb-6 list-decimal list-inside">
              <li>
                <strong className="text-white">Gempa Kuat:</strong> Lindungi kepala, lalu segera
                bersiap evakuasi jika guncangan di pantai berlangsung lama.
              </li>
              <li>
                <strong className="text-white">Kenali Tanda Alam:</strong> Air laut surut mendadak
                atau sirine berbunyi berarti lari menjauh dari pantai seketika.
              </li>
              <li>
                <strong className="text-white">Menuju Ketinggian:</strong> Berlari kaki ke dataran
                tinggi minimal +15–20 meter dan waspadai gelombang susulan.
              </li>
            </ol>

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
        currentChapterText={snapshot.subtitle?.voiceText}
        onClose={onCloseVoiceStudio}
        onSelectVoice={onSelectVoice}
        onGenerateVoice={onGenerateCustomVoice}
      />
    </div>
  );
};
