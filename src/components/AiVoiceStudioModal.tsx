import React, { useEffect, useState } from 'react';
import { AudioLines, Download, Loader2, Play, Sparkles, X } from 'lucide-react';
import {
  GEMINI_VOICE_OPTIONS,
  type CustomVoiceResult,
  type GeminiVoiceName,
} from '../audio/VoiceFramework';

interface AiVoiceStudioModalProps {
  open: boolean;
  activeVoice: GeminiVoiceName;
  currentChapterText?: string;
  onClose: () => void;
  onSelectVoice: (voice: GeminiVoiceName) => void;
  onGenerateVoice: (params: {
    text: string;
    style: string;
    voiceName: GeminiVoiceName;
  }) => Promise<CustomVoiceResult>;
}

const STYLE_PRESETS = [
  {
    id: 'broadcaster',
    label: 'Penyiar Darurat Resmi',
    prompt:
      'Authoritative Indonesian male emergency broadcast announcer, clear, steady, and urgent Bahasa Indonesia',
  },
  {
    id: 'urgent',
    label: 'Tegas & Mendesak',
    prompt: 'Urgent, firm Indonesian disaster evacuation command, clear articulation',
  },
  {
    id: 'calm',
    label: 'Tenang & Edukatif',
    prompt: 'Calm, reassuring Indonesian safety instructor speaking clearly',
  },
];

const QUICK_SCRIPTS = [
  {
    label: 'Peringatan Gempa',
    text: 'Gempa bumi kuat mengguncang pesisir! Segera lindungi kepala Anda, jongkok, dan bersiap menuju dataran tinggi.',
  },
  {
    label: 'Sirine Tsunami',
    text: 'Waspada! Air laut surut mendadak dan sirine peringatan dini berbunyi. Segera lari ke gedung evakuasi!',
  },
  {
    label: 'Zona Aman',
    text: 'Anda telah mencapai ketinggian aman delapan belas meter. Tetap tenang dan pantau informasi resmi BMKG.',
  },
];

export const AiVoiceStudioModal: React.FC<AiVoiceStudioModalProps> = ({
  open,
  activeVoice,
  currentChapterText,
  onClose,
  onSelectVoice,
  onGenerateVoice,
}) => {
  const [selectedVoice, setSelectedVoice] = useState<GeminiVoiceName>(activeVoice);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('broadcaster');
  const [scriptText, setScriptText] = useState<string>(
    currentChapterText || QUICK_SCRIPTS[0].text
  );
  const [generating, setGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generatedVoiceLabel, setGeneratedVoiceLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSelectedVoice(activeVoice);
  }, [activeVoice]);

  useEffect(() => {
    if (open && currentChapterText) {
      setScriptText(currentChapterText);
    }
  }, [open, currentChapterText]);

  if (!open) return null;

  const currentStyle =
    STYLE_PRESETS.find((s) => s.id === selectedStyleId)?.prompt ?? STYLE_PRESETS[0].prompt;

  const handleVoicePick = (voice: GeminiVoiceName) => {
    setSelectedVoice(voice);
    onSelectVoice(voice);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setErrorMsg(null);
    const result = await onGenerateVoice({
      text: scriptText,
      style: currentStyle,
      voiceName: selectedVoice,
    });
    setGenerating(false);

    if (result.error || !result.audioUrl) {
      setErrorMsg(result.error || 'Gagal menghasilkan suara AI.');
      return;
    }

    setGeneratedUrl(result.audioUrl);
    setGeneratedVoiceLabel(result.voiceName);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Generator Suara AI Studio"
      className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 11, 18, 0.8)' }}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-white/15 p-5 md:p-6 text-slate-100 max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: '#0d1722' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300 mb-1">
              <AudioLines className="w-4 h-4" />
              <span>AI Studio Speech · Gemini 3.8 TTS</span>
            </div>
            <h2 className="font-display text-xl md:text-2xl font-bold text-white">
              Generator Suara AI Bahasa Indonesia
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Generator Suara"
            className="p-2 rounded-lg bg-[#162638] hover:bg-[#1f354d] text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Voice Persona Selection */}
        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-300 mb-2">
            Pilih Karakter Suara (juga diterapkan ke narasi simulasi)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {GEMINI_VOICE_OPTIONS.map((v) => {
              const active = selectedVoice === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleVoicePick(v.id)}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-white'
                      : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
                  }`}
                >
                  <div className="text-xs font-bold">{v.label}</div>
                  <div className="text-[11px] text-slate-400">{v.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Style Selection */}
        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-300 mb-2">
            Gaya Penyampaian
          </label>
          <div className="flex flex-wrap gap-2">
            {STYLE_PRESETS.map((st) => {
              const active = selectedStyleId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStyleId(st.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                      : 'bg-[#132132] text-slate-200 border-white/10 hover:bg-[#1b2e44]'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Indonesian Script Templates */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="ai-voice-script" className="text-xs font-semibold text-slate-300">
            Teks Narasi Bahasa Indonesia
          </label>
          <div className="flex flex-wrap gap-1.5">
            {currentChapterText && (
              <button
                type="button"
                onClick={() => setScriptText(currentChapterText)}
                className="px-2 py-1 rounded bg-[#162638] hover:bg-[#1f344c] text-[11px] text-sky-300 cursor-pointer"
              >
                Teks Babak Ini
              </button>
            )}
            {QUICK_SCRIPTS.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => setScriptText(q.text)}
                className="px-2 py-1 rounded bg-[#162638] hover:bg-[#1f344c] text-[11px] text-slate-300 cursor-pointer"
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id="ai-voice-script"
          rows={3}
          maxLength={600}
          value={scriptText}
          onChange={(e) => setScriptText(e.target.value)}
          placeholder="Tulis kalimat peringatan atau panduan evakuasi tsunami..."
          className="w-full rounded-lg bg-[#09111a] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 mb-3"
        />

        {/* Error Display */}
        {errorMsg && (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-rose-400/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="generate-ai-voice-btn"
            disabled={generating || !scriptText.trim()}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Menghasilkan Suara...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Hasilkan Suara AI
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg bg-[#162638] hover:bg-[#1f344c] border border-white/15 text-xs font-medium text-slate-200 cursor-pointer"
          >
            Selesai
          </button>
        </div>

        {/* Generated Audio Player & Download */}
        {generatedUrl && (
          <div className="mt-4 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between text-xs text-emerald-300 font-medium mb-2">
              <span className="inline-flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5 fill-current" />
                Audio AI Siap ({generatedVoiceLabel})
              </span>
              <a
                href={generatedUrl}
                download={`suara-siaga-${(generatedVoiceLabel || 'charon').toLowerCase()}.wav`}
                className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 underline"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh .WAV
              </a>
            </div>
            <audio
              controls
              autoPlay
              src={generatedUrl}
              className="w-full h-10"
            />
          </div>
        )}
      </div>
    </div>
  );
};
