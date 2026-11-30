import React, { useEffect, useState } from 'react';
import { AudioLines, Download, Loader2, Play, Sparkles, Users, X } from 'lucide-react';
import {
  CHARACTER_VOICE_OPTIONS,
  GEMINI_VOICE_OPTIONS,
  type CustomVoiceResult,
  type GeminiVoiceName,
  type ProviderAvailability,
  type SpeakerRoleId,
  type TtsProvider,
} from '../audio/VoiceFramework';
import { getAudioFileExtension } from '../audio/ttsConfig';

interface AiVoiceStudioModalProps {
  open: boolean;
  activeVoice: GeminiVoiceName;
  useCharacterCast: boolean;
  activeProvider: TtsProvider;
  availability: ProviderAvailability;
  currentChapterText?: string;
  onClose: () => void;
  onSelectVoice: (voice: GeminiVoiceName) => void;
  onToggleCharacterCast: () => void;
  onSelectProvider: (provider: TtsProvider) => void;
  onGenerateVoice: (params: {
    text: string;
    style: string;
    voiceName: GeminiVoiceName;
    speakerRole?: SpeakerRoleId;
    provider: TtsProvider;
  }) => Promise<CustomVoiceResult>;
}

const PROVIDER_OPTIONS: {
  id: TtsProvider;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'auto',
    label: 'Otomatis',
    subtitle: 'ElevenLabs lalu Gemini',
  },
  {
    id: 'elevenlabs',
    label: 'ElevenLabs',
    subtitle: 'eleven_multilingual_v2',
  },
  {
    id: 'gemini',
    label: 'Gemini TTS',
    subtitle: 'gemini-3.8-flash-lite-tts',
  },
];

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

const CHARACTER_SAMPLE_LINES: Record<SpeakerRoleId, string> = {
  narrator:
    'Kesiapsiagaan menyelamatkan nyawa. Kenali ancamannya, siapkan strateginya, selamatkan nyawanya.',
  pak_darma:
    'PERINGATAN DINI TSUNAMI! Warga pesisir segera menjauh dari pantai dan lari ke tempat tinggi sekarang juga!',
  raka: 'Jangan turun! Air laut surut itu tanda tsunami! Ayo Nek, pegangan ke saya menuju atas gedung!',
  bu_sari: 'Tolong, Nak! Ibu saya sudah tidak kuat berlari!',
  bima: 'Terima kasih... airnya datang cepat sekali...',
  nenek_tini: 'Kamu sendiri makan sedikit saja, Nak? Kamu sudah banyak membantu kami...',
  kapten_bagas: 'Kalian semua sudah aman sekarang! Tim medis sudah menunggu di posko utama.',
};

const QUICK_SCRIPTS = [
  {
    label: 'Peringatan Gempa',
    text: 'Gempa bumi dahsyat mengguncang pesisir. Lindungi kepala Anda dan segera jauhi tiang listrik.',
  },
  {
    label: 'Sirine Tsunami',
    text: 'Air laut surut drastis adalah tanda tsunami segera tiba. Lari menuju ketinggian minimal delapan belas meter!',
  },
  {
    label: 'Radio Darurat',
    text: 'Kepada seluruh penyintas di sektor pesisir, status peringatan tsunami telah dicabut dan Tim SAR sedang bergerak.',
  },
];

export const AiVoiceStudioModal: React.FC<AiVoiceStudioModalProps> = ({
  open,
  activeVoice,
  useCharacterCast,
  activeProvider,
  availability,
  currentChapterText,
  onClose,
  onSelectVoice,
  onToggleCharacterCast,
  onSelectProvider,
  onGenerateVoice,
}) => {
  const [selectedRole, setSelectedRole] = useState<SpeakerRoleId>('narrator');
  const [selectedVoice, setSelectedVoice] = useState<GeminiVoiceName>(activeVoice);
  const [selectedProvider, setSelectedProvider] = useState<TtsProvider>(activeProvider);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('broadcaster');
  const [scriptText, setScriptText] = useState<string>(
    currentChapterText || QUICK_SCRIPTS[0].text
  );
  const [generating, setGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generatedMimeType, setGeneratedMimeType] = useState<string>('audio/wav');
  const [generatedVoiceLabel, setGeneratedVoiceLabel] = useState<string | null>(null);
  const [generatedProviderLabel, setGeneratedProviderLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSelectedVoice(activeVoice);
  }, [activeVoice]);

  useEffect(() => {
    setSelectedProvider(activeProvider);
  }, [activeProvider]);

  useEffect(() => {
    if (open && currentChapterText) {
      setScriptText(currentChapterText);
    }
  }, [open, currentChapterText]);

  if (!open) return null;

  const selectedCharacterSpec =
    CHARACTER_VOICE_OPTIONS.find((c) => c.role === selectedRole) ?? CHARACTER_VOICE_OPTIONS[0];
  const currentStyle =
    STYLE_PRESETS.find((s) => s.id === selectedStyleId)?.prompt ??
    selectedCharacterSpec.stylePrompt;

  const handleCharacterPick = (role: SpeakerRoleId) => {
    const spec = CHARACTER_VOICE_OPTIONS.find((c) => c.role === role);
    if (!spec) return;
    setSelectedRole(role);
    setSelectedVoice(spec.voiceName);
    setScriptText(CHARACTER_SAMPLE_LINES[role]);
    if (spec.audioFx === 'megaphone' || role === 'raka' || role === 'bu_sari') {
      setSelectedStyleId('urgent');
    } else if (role === 'nenek_tini' || role === 'narrator') {
      setSelectedStyleId('calm');
    } else {
      setSelectedStyleId('broadcaster');
    }
    setErrorMsg(null);
  };

  const handleVoicePick = (voice: GeminiVoiceName) => {
    setSelectedVoice(voice);
    onSelectVoice(voice);
  };

  const handleProviderPick = (provider: TtsProvider) => {
    setSelectedProvider(provider);
    onSelectProvider(provider);
    setErrorMsg(null);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setErrorMsg(null);
    const result = await onGenerateVoice({
      text: scriptText,
      style: useCharacterCast ? selectedCharacterSpec.stylePrompt : currentStyle,
      voiceName: useCharacterCast ? selectedCharacterSpec.voiceName : selectedVoice,
      speakerRole: useCharacterCast ? selectedRole : undefined,
      provider: selectedProvider,
    });
    setGenerating(false);

    if (result.error || !result.audioUrl) {
      setErrorMsg(result.error || 'Gagal menghasilkan suara AI.');
      return;
    }

    setGeneratedUrl(result.audioUrl);
    setGeneratedMimeType(result.mimeType || 'audio/wav');
    setGeneratedVoiceLabel(
      useCharacterCast ? selectedCharacterSpec.displayName : result.voiceName
    );
    setGeneratedProviderLabel(result.provider === 'elevenlabs' ? 'ElevenLabs' : 'Gemini TTS');
  };

  const getAvailabilityText = (providerId: TtsProvider): string => {
    if (providerId === 'elevenlabs') {
      return availability.elevenlabs ? 'Aktif' : 'Perlu Key';
    }
    if (providerId === 'gemini') {
      return availability.gemini ? 'Aktif' : 'Perlu Key';
    }
    return availability.elevenlabs || availability.gemini ? 'Siap' : 'Perlu Key';
  };

  const downloadExt = getAudioFileExtension(generatedMimeType);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Generator Suara AI Studio"
      className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 11, 18, 0.8)' }}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-white/15 p-5 md:p-6 text-slate-100 max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: '#0d1722' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300 mb-1">
              <AudioLines className="w-4 h-4" />
              <span>Pemeran 7 Suara Karakter · ElevenLabs &amp; Gemini TTS</span>
            </div>
            <h2 className="font-display text-xl md:text-2xl font-bold text-white">
              Studio Suara Multi-Karakter (id-ID)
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

        {/* Multi-Character Mode Toggle */}
        <div className="mb-4 rounded-lg border border-sky-400/25 bg-[#112030] p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Users className="w-4 h-4 text-sky-300 shrink-0" />
              <span>Mode Suara Multi-Karakter (7 Peran Aktif)</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {useCharacterCast
                ? 'Setiap tokoh (Narator, Pak Darma, Raka, Bu Sari, Bima, Nenek Tini, Kapten Bagas) berbicara dengan suara berbeda + efek megafon & radio.'
                : 'Mode suara tunggal aktif: seluruh dialog dan narasi menggunakan satu suara pilihan di bawah.'}
            </p>
          </div>
          <button
            type="button"
            data-testid="toggle-character-cast-btn"
            aria-pressed={useCharacterCast}
            onClick={onToggleCharacterCast}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              useCharacterCast
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#162638] text-slate-200 border-white/15 hover:bg-[#1f344c]'
            }`}
          >
            {useCharacterCast ? 'Multi-Karakter: Aktif' : 'Suara Tunggal: Aktif'}
          </button>
        </div>

        {/* TTS Provider Selection */}
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-300 mb-2">
            Mesin Suara Otomatis (Narasi Simulasi &amp; Studio)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {PROVIDER_OPTIONS.map((p) => {
              const active = selectedProvider === p.id;
              const statusText = getAvailabilityText(p.id);
              const ready =
                p.id === 'elevenlabs'
                  ? availability.elevenlabs
                  : p.id === 'gemini'
                    ? availability.gemini
                    : availability.elevenlabs || availability.gemini;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`provider-option-${p.id}`}
                  aria-pressed={active}
                  onClick={() => handleProviderPick(p.id)}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-white'
                      : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold">{p.label}</span>
                    <span
                      className={`text-[10px] font-semibold ${
                        ready ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{p.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 7-Character Cast Selector OR Single Voice Persona Selector */}
        {useCharacterCast ? (
          <div className="mb-4">
            <div className="text-xs font-semibold text-slate-300 mb-2">
              Pemeran Suara Multi-Karakter (klik tokoh untuk uji dialog &amp; karakter suara)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CHARACTER_VOICE_OPTIONS.map((char) => {
                const active = selectedRole === char.role;
                return (
                  <button
                    key={char.role}
                    type="button"
                    data-testid={`character-cast-${char.role}`}
                    aria-pressed={active}
                    onClick={() => handleCharacterPick(char.role)}
                    className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{char.displayName}</span>
                      <span className="text-[10px] text-sky-300 shrink-0">
                        {char.elevenLabsLabel} · {char.voiceName}
                        {char.audioFx !== 'none' ? ` · ${char.audioFx}` : ''}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 line-clamp-1">
                      {char.roleDescription}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mb-4">
            <div className="text-xs font-semibold text-slate-300 mb-2">
              Pilih Suara Tunggal (diterapkan ke seluruh babak)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {GEMINI_VOICE_OPTIONS.map((v) => {
                const active = selectedVoice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleVoicePick(v.id)}
                    className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-[#132132] border-white/10 text-slate-300 hover:bg-[#192b40]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{v.label}</span>
                      <span className="text-[10px] text-sky-300/90">
                        ElevenLabs: {v.elevenLabsLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{v.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Style Selection */}
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-300 mb-2">Gaya Penyampaian</div>
          <div className="flex flex-wrap gap-2">
            {STYLE_PRESETS.map((st) => {
              const active = selectedStyleId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  aria-pressed={active}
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
            Teks Dialog / Narasi Bahasa Indonesia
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
          placeholder="Tulis kalimat peringatan atau dialog karakter..."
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
                Audio AI Siap ({generatedProviderLabel} · {generatedVoiceLabel})
              </span>
              <a
                href={generatedUrl}
                download={`suara-siaga-${(generatedVoiceLabel || 'charon').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${downloadExt}`}
                className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 underline"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh .{downloadExt.toUpperCase()}
              </a>
            </div>
            <audio controls autoPlay src={generatedUrl} className="w-full h-10" />
          </div>
        )}
      </div>
    </div>
  );
};
