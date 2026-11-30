import { SUBTITLE_CUES, type SubtitleCue } from '../simulation/timeline';
import {
  CHARACTER_VOICE_LIST,
  VOICE_PERSONAS,
  getCharacterVoiceSpec,
  resolveProviderOrder,
  type GeminiVoiceName,
  type ProviderAvailability,
  type ResolvedTtsProvider,
  type SpeakerRoleId,
  type TtsProvider,
  type VoiceAudioFx,
} from './ttsConfig';

export type {
  GeminiVoiceName,
  ProviderAvailability,
  ResolvedTtsProvider,
  SpeakerRoleId,
  TtsProvider,
  VoiceAudioFx,
};

export const GEMINI_VOICE_OPTIONS = VOICE_PERSONAS;
export const CHARACTER_VOICE_OPTIONS = CHARACTER_VOICE_LIST;

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export interface VoiceState {
  enabled: boolean;
  isSpeaking: boolean;
  loadingCueId: string | null;
  errorMessage: string | null;
  voiceName: GeminiVoiceName;
  useCharacterCast: boolean;
  provider: TtsProvider;
  activeProvider: ResolvedTtsProvider | null;
  availability: ProviderAvailability;
  rate: number;
}

export interface CustomVoiceResult {
  audioUrl?: string;
  mimeType?: string;
  voiceName: GeminiVoiceName;
  speakerRole?: SpeakerRoleId;
  provider?: ResolvedTtsProvider;
  error?: string;
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

interface TtsJsonResponse {
  audioBase64?: string;
  mimeType?: string;
  provider?: ResolvedTtsProvider;
  error?: string;
}

async function parseTtsResponse(res: Response): Promise<TtsJsonResponse> {
  const raw = await res.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as TtsJsonResponse;
  } catch {
    return {
      error: `Respons server tidak valid (HTTP ${res.status}).`,
    };
  }
}

export class VoiceFramework {
  private enabled = true;
  private rate = 1.0;
  private voiceName: GeminiVoiceName = 'Charon';
  private useCharacterCast = true;
  private provider: TtsProvider = 'auto';
  private activeProvider: ResolvedTtsProvider | null = null;
  private availability: ProviderAvailability = { elevenlabs: false, gemini: false };
  private currentCueId: string | null = null;
  private loadingCueId: string | null = null;
  private speaking = false;
  private errorMessage: string | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private fxCtx: AudioContext | null = null;
  private fxSource: MediaElementAudioSourceNode | null = null;
  private fxFilter: BiquadFilterNode | null = null;
  private fxGain: GainNode | null = null;
  private fxNoiseBuffer: AudioBuffer | null = null;

  private audioUnlocked = false;
  private blobUrlCache = new Map<string, string>();
  private providerCache = new Map<string, ResolvedTtsProvider>();
  private pendingFetches = new Map<string, Promise<string | null>>();
  private statusPromise: Promise<void> | null = null;
  private statusLoaded = false;
  private playToken = 0;

  private onSpeakingChange: (speaking: boolean) => void;
  private onStateChange?: (state: VoiceState) => void;

  constructor(
    onSpeakingChange: (speaking: boolean) => void,
    onStateChange?: (state: VoiceState) => void
  ) {
    this.onSpeakingChange = onSpeakingChange;
    this.onStateChange = onStateChange;

    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      this.audioEl = new Audio();
      this.audioEl.preload = 'auto';
      this.audioEl.addEventListener('playing', () => {
        if (this.audioEl?.src === SILENT_WAV_DATA_URI) return;
        this.setSpeakingState(true);
      });
      this.audioEl.addEventListener('ended', () => {
        this.setSpeakingState(false);
      });
      this.audioEl.addEventListener('pause', () => {
        this.setSpeakingState(false);
      });
      this.audioEl.addEventListener('error', () => {
        this.setSpeakingState(false);
      });
    }

    this.statusPromise = this.refreshStatus();
  }

  private ensureFxPipeline(): void {
    if (this.fxCtx || !this.audioEl || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(this.audioEl);
      const filter = ctx.createBiquadFilter();
      filter.type = 'allpass';
      const gain = ctx.createGain();
      gain.gain.value = 1.0;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      // 0.8s white noise buffer for radio static bursts
      const len = Math.floor(ctx.sampleRate * 0.8);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.45;
      }

      this.fxCtx = ctx;
      this.fxSource = source;
      this.fxFilter = filter;
      this.fxGain = gain;
      this.fxNoiseBuffer = buf;
    } catch {
      this.fxCtx = null;
      this.fxSource = null;
      this.fxFilter = null;
      this.fxGain = null;
    }
  }

  private applyAudioFx(fx: VoiceAudioFx): void {
    this.ensureFxPipeline();
    if (!this.fxCtx || !this.fxFilter || !this.fxGain) return;
    if (this.fxCtx.state === 'suspended') {
      void this.fxCtx.resume().catch(() => {});
    }

    const now = this.fxCtx.currentTime;
    if (fx === 'megaphone') {
      this.fxFilter.type = 'bandpass';
      this.fxFilter.frequency.setValueAtTime(1180, now);
      this.fxFilter.Q.setValueAtTime(1.8, now);
      this.fxGain.gain.setValueAtTime(1.22, now);
    } else if (fx === 'radio') {
      this.fxFilter.type = 'bandpass';
      this.fxFilter.frequency.setValueAtTime(1380, now);
      this.fxFilter.Q.setValueAtTime(2.3, now);
      this.fxGain.gain.setValueAtTime(1.18, now);
      this.playRadioStaticBurst(0.28);
    } else {
      this.fxFilter.type = 'allpass';
      this.fxGain.gain.setValueAtTime(1.0, now);
    }
  }

  private playRadioStaticBurst(durSec: number): void {
    if (!this.fxCtx || !this.fxNoiseBuffer) return;
    try {
      const now = this.fxCtx.currentTime;
      const src = this.fxCtx.createBufferSource();
      src.buffer = this.fxNoiseBuffer;
      const bp = this.fxCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 1.4;
      const g = this.fxCtx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + durSec);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.fxCtx.destination);
      src.start(now, 0, durSec + 0.02);
    } catch {
      // Ignore Web Audio burst failure
    }
  }

  /**
   * Unlocks the HTMLAudioElement synchronously on user gesture so async
   * ElevenLabs/Gemini audio playback after fetch is never blocked by browser autoplay policy.
   */
  public unlockAudio(): void {
    if (this.audioUnlocked || !this.audioEl) return;
    this.audioUnlocked = true;
    this.ensureFxPipeline();
    if (this.fxCtx && this.fxCtx.state === 'suspended') {
      void this.fxCtx.resume().catch(() => {});
    }
    try {
      const prevSrc = this.audioEl.src;
      if (!prevSrc) {
        this.audioEl.src = SILENT_WAV_DATA_URI;
        this.audioEl.muted = true;
        const p = this.audioEl.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (this.audioEl && this.audioEl.src === SILENT_WAV_DATA_URI) {
              this.audioEl.pause();
              this.audioEl.currentTime = 0;
              this.audioEl.muted = false;
            }
          }).catch(() => {
            if (this.audioEl) {
              this.audioEl.muted = false;
            }
          });
        } else {
          this.audioEl.muted = false;
        }
      }
    } catch {
      if (this.audioEl) {
        this.audioEl.muted = false;
      }
    }
  }

  public async refreshStatus(): Promise<void> {
    if (typeof fetch === 'undefined') return;
    try {
      const res = await fetch('/api/tts/status');
      if (!res.ok) return;
      const data = (await res.json()) as {
        elevenlabs?: boolean;
        gemini?: boolean;
        defaultProvider?: ResolvedTtsProvider | null;
      };
      this.availability = {
        elevenlabs: Boolean(data.elevenlabs),
        gemini: Boolean(data.gemini),
      };
      this.statusLoaded = true;
      if (!this.activeProvider && data.defaultProvider) {
        this.activeProvider = data.defaultProvider;
      }
      this.emitState();
    } catch {
      // Non-fatal; playback requests will report status
    }
  }

  public getStatus(): VoiceState {
    return {
      enabled: this.enabled,
      isSpeaking: this.speaking,
      loadingCueId: this.loadingCueId,
      errorMessage: this.errorMessage,
      voiceName: this.voiceName,
      useCharacterCast: this.useCharacterCast,
      provider: this.provider,
      activeProvider: this.activeProvider,
      availability: this.availability,
      rate: this.rate,
    };
  }

  public setVoiceName(voiceName: GeminiVoiceName): void {
    if (this.voiceName === voiceName && !this.useCharacterCast) return;
    this.voiceName = voiceName;
    this.stop(true);
    this.emitState();
  }

  public setUseCharacterCast(useCast: boolean): void {
    if (this.useCharacterCast === useCast) return;
    this.useCharacterCast = useCast;
    this.stop(true);
    this.emitState();
  }

  public setProvider(provider: TtsProvider): void {
    if (this.provider === provider) return;
    this.provider = provider;
    this.errorMessage = null;
    this.stop(true);
    this.emitState();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stop(true);
    }
    this.emitState();
  }

  public setRate(rate: number): void {
    this.rate = Math.max(0.75, Math.min(1.5, rate));
    if (this.audioEl) {
      this.audioEl.playbackRate = this.rate;
    }
    this.emitState();
  }

  private resolveCueVoiceParams(cue: SubtitleCue): {
    voiceName: GeminiVoiceName;
    speakerRole?: SpeakerRoleId;
    style: string;
    audioFx: VoiceAudioFx;
  } {
    if (this.useCharacterCast) {
      const spec = getCharacterVoiceSpec(cue.speakerId);
      return {
        voiceName: spec.voiceName,
        speakerRole: spec.role,
        style: cue.voiceStyle || spec.stylePrompt,
        audioFx: cue.audioFx ?? spec.audioFx,
      };
    }
    return {
      voiceName: this.voiceName,
      speakerRole: undefined,
      style:
        cue.voiceStyle ||
        'Authoritative Indonesian emergency broadcast announcer, clear, steady, and urgent Bahasa Indonesia',
      audioFx: cue.audioFx ?? 'none',
    };
  }

  /**
   * On-demand AI Studio / ElevenLabs voice generator used by the interactive Voice Generator modal.
   */
  public async generateCustomVoice(params: {
    text: string;
    style: string;
    voiceName: GeminiVoiceName;
    speakerRole?: SpeakerRoleId;
    provider?: TtsProvider;
  }): Promise<CustomVoiceResult> {
    const cleanText = params.text.trim();
    const targetProvider = params.provider ?? this.provider;
    if (!cleanText) {
      return {
        voiceName: params.voiceName,
        speakerRole: params.speakerRole,
        error: 'Masukkan teks bahasa Indonesia terlebih dahulu.',
      };
    }

    const roleKey = params.speakerRole ?? 'custom';
    const cacheKey = `custom::${targetProvider}::${roleKey}::${params.voiceName}::${params.style}::${cleanText}`;
    const existing = this.blobUrlCache.get(cacheKey);
    if (existing) {
      const cachedProvider = this.providerCache.get(cacheKey);
      this.errorMessage = null;
      if (cachedProvider) {
        this.activeProvider = cachedProvider;
      }
      this.emitState();
      return {
        audioUrl: existing,
        voiceName: params.voiceName,
        speakerRole: params.speakerRole,
        provider: cachedProvider,
        mimeType: cachedProvider === 'elevenlabs' ? 'audio/mpeg' : 'audio/wav',
      };
    }

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cueId: `custom-studio-${roleKey}`,
          text: cleanText,
          style: params.style,
          voiceName: params.voiceName,
          speakerRole: params.speakerRole,
          provider: targetProvider,
        }),
      });

      const data = await parseTtsResponse(res);

      if (!res.ok || !data.audioBase64) {
        const msg = data.error || `Gagal menghasilkan suara AI (HTTP ${res.status}).`;
        this.errorMessage = msg;
        this.emitState();
        return { voiceName: params.voiceName, speakerRole: params.speakerRole, error: msg };
      }

      this.errorMessage = null;
      if (data.provider) {
        this.activeProvider = data.provider;
      }
      this.emitState();
      const mimeType = data.mimeType || 'audio/wav';
      const url = base64ToBlobUrl(data.audioBase64, mimeType);
      this.blobUrlCache.set(cacheKey, url);
      if (data.provider) {
        this.providerCache.set(cacheKey, data.provider);
      }
      return {
        audioUrl: url,
        mimeType,
        voiceName: params.voiceName,
        speakerRole: params.speakerRole,
        provider: data.provider,
      };
    } catch {
      const msg = 'Tidak dapat terhubung ke server aplikasi (/api/tts).';
      this.errorMessage = msg;
      this.emitState();
      return { voiceName: params.voiceName, speakerRole: params.speakerRole, error: msg };
    }
  }

  public prefetchCue(cue: SubtitleCue | undefined): void {
    if (!cue || !this.enabled || typeof fetch === 'undefined') return;
    const resolved = this.resolveCueVoiceParams(cue);
    const cacheKey = `${cue.id}::${this.provider}::${resolved.speakerRole ?? 'single'}::${resolved.voiceName}`;
    if (this.blobUrlCache.has(cacheKey) || this.pendingFetches.has(cacheKey)) return;
    void this.fetchCueAudioUrl(cue, resolved, this.provider, false);
  }

  public syncCue(cue: SubtitleCue | null, isPlaying: boolean): void {
    if (!isPlaying || !this.enabled || !cue) {
      if (!isPlaying || !this.enabled) {
        this.stop(!isPlaying && !cue);
      }
      return;
    }

    const modeKey = this.useCharacterCast ? cue.speakerId : this.voiceName;
    const activeKey = `${cue.id}::${this.provider}::${modeKey}`;
    if (activeKey === this.currentCueId) {
      return;
    }

    this.currentCueId = activeKey;
    const token = ++this.playToken;

    const idx = SUBTITLE_CUES.findIndex((c) => c.id === cue.id);
    if (idx >= 0 && idx + 1 < SUBTITLE_CUES.length) {
      this.prefetchCue(SUBTITLE_CUES[idx + 1]);
    }

    void this.playCue(cue, token);
  }

  private async fetchCueAudioUrl(
    cue: SubtitleCue,
    resolved: {
      voiceName: GeminiVoiceName;
      speakerRole?: SpeakerRoleId;
      style: string;
    },
    provider: TtsProvider,
    reportLoading: boolean
  ): Promise<string | null> {
    if (this.statusPromise) {
      await this.statusPromise;
    }

    if (
      this.statusLoaded &&
      resolveProviderOrder(provider, this.availability).length === 0
    ) {
      this.errorMessage = 'Kunci API suara (ElevenLabs/Gemini) belum dikonfigurasi di Secrets server.';
      this.emitState();
      return null;
    }

    const cacheKey = `${cue.id}::${provider}::${resolved.speakerRole ?? 'single'}::${resolved.voiceName}`;
    const cached = this.blobUrlCache.get(cacheKey);
    if (cached) return cached;

    let pending = this.pendingFetches.get(cacheKey);
    if (!pending) {
      if (reportLoading) {
        this.loadingCueId = cue.id;
        this.emitState();
      }

      pending = (async () => {
        try {
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              cueId: cue.id,
              text: cue.voiceText,
              voiceName: resolved.voiceName,
              speakerRole: resolved.speakerRole,
              provider,
              style: resolved.style,
            }),
          });

          const data = await parseTtsResponse(res);

          if (!res.ok || !data.audioBase64) {
            this.errorMessage = data.error || `Gagal memuat suara narasi AI (HTTP ${res.status}).`;
            this.emitState();
            return null;
          }

          this.errorMessage = null;
          if (data.provider) {
            this.activeProvider = data.provider;
            this.providerCache.set(cacheKey, data.provider);
          }
          const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
          this.blobUrlCache.set(cacheKey, url);
          return url;
        } catch {
          this.errorMessage = 'Koneksi suara AI terganggu; menggunakan subtitle tersinkron.';
          this.emitState();
          return null;
        } finally {
          this.pendingFetches.delete(cacheKey);
          if (this.loadingCueId === cue.id) {
            this.loadingCueId = null;
            this.emitState();
          }
        }
      })();

      this.pendingFetches.set(cacheKey, pending);
    }

    return pending;
  }

  private speakBrowserFallback(cue: SubtitleCue): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      const voices = synth.getVoices();
      if (!voices || voices.length === 0) return;

      synth.cancel();
      const spec = getCharacterVoiceSpec(cue.speakerId);
      const utterance = new SpeechSynthesisUtterance(cue.voiceText);
      const idVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('id')) || voices[0];
      if (idVoice) {
        utterance.voice = idVoice;
      }
      utterance.lang = 'id-ID';
      utterance.pitch = this.useCharacterCast ? spec.fallbackPitch : 1.0;
      utterance.rate = Math.max(
        0.7,
        Math.min(1.4, this.rate * (this.useCharacterCast ? spec.fallbackRate : 1.0))
      );
      utterance.onstart = () => this.setSpeakingState(true);
      utterance.onend = () => this.setSpeakingState(false);
      utterance.onerror = () => this.setSpeakingState(false);
      synth.speak(utterance);
    } catch {
      // Ignore browser speech synthesis failures
    }
  }

  private async playCue(cue: SubtitleCue, token: number): Promise<void> {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    const resolved = this.resolveCueVoiceParams(cue);
    const url = await this.fetchCueAudioUrl(cue, resolved, this.provider, true);
    if (token !== this.playToken || !this.enabled) {
      return;
    }

    if (!url || !this.audioEl) {
      this.speakBrowserFallback(cue);
      return;
    }

    try {
      this.applyAudioFx(resolved.audioFx);
      this.audioEl.muted = false;
      this.audioEl.src = url;
      this.audioEl.playbackRate = this.rate;
      await this.audioEl.play();
    } catch {
      this.setSpeakingState(false);
    }
  }

  private setSpeakingState(speaking: boolean): void {
    if (this.speaking === speaking) return;
    this.speaking = speaking;
    this.onSpeakingChange(speaking);
    this.emitState();
  }

  private emitState(): void {
    this.onStateChange?.(this.getStatus());
  }

  public stop(resetCue = true): void {
    this.playToken++;
    if (resetCue) {
      this.currentCueId = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      try {
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.setSpeakingState(false);
  }

  public dispose(): void {
    this.stop(true);
    this.blobUrlCache.forEach((url) => URL.revokeObjectURL(url));
    this.blobUrlCache.clear();
    this.providerCache.clear();
    this.pendingFetches.clear();
    if (this.fxCtx) {
      void this.fxCtx.close().catch(() => {});
      this.fxCtx = null;
    }
    this.audioEl = null;
  }
}
