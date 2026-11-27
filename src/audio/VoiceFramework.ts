import { SUBTITLE_CUES, type SubtitleCue } from '../simulation/timeline';

export type GeminiVoiceName = 'Charon' | 'Kore' | 'Puck' | 'Fenrir' | 'Zephyr';

export const GEMINI_VOICE_OPTIONS: {
  id: GeminiVoiceName;
  label: string;
  description: string;
}[] = [
  { id: 'Charon', label: 'Charon', description: 'Penyiar Darurat Pria (Tegas)' },
  { id: 'Kore', label: 'Kore', description: 'Pemandu Wanita Jelas' },
  { id: 'Fenrir', label: 'Fenrir', description: 'Komandan Evakuasi Berwibawa' },
  { id: 'Puck', label: 'Puck', description: 'Peringatan Cepat & Dinamis' },
  { id: 'Zephyr', label: 'Zephyr', description: 'Pemandu Tenang & Edukatif' },
];

export interface VoiceState {
  enabled: boolean;
  isSpeaking: boolean;
  loadingCueId: string | null;
  errorMessage: string | null;
  voiceName: GeminiVoiceName;
  rate: number;
}

export interface CustomVoiceResult {
  audioUrl?: string;
  voiceName: GeminiVoiceName;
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

export class VoiceFramework {
  private enabled = true;
  private rate = 1.0;
  private voiceName: GeminiVoiceName = 'Charon';
  private currentCueId: string | null = null;
  private loadingCueId: string | null = null;
  private speaking = false;
  private errorMessage: string | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private blobUrlCache = new Map<string, string>();
  private pendingFetches = new Map<string, Promise<string | null>>();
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
  }

  public getStatus(): VoiceState {
    return {
      enabled: this.enabled,
      isSpeaking: this.speaking,
      loadingCueId: this.loadingCueId,
      errorMessage: this.errorMessage,
      voiceName: this.voiceName,
      rate: this.rate,
    };
  }

  public setVoiceName(voiceName: GeminiVoiceName): void {
    if (this.voiceName === voiceName) return;
    this.voiceName = voiceName;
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

  /**
   * On-demand AI Studio voice generator used by the interactive Voice Generator button/modal.
   */
  public async generateCustomVoice(params: {
    text: string;
    style: string;
    voiceName: GeminiVoiceName;
  }): Promise<CustomVoiceResult> {
    const cleanText = params.text.trim();
    if (!cleanText) {
      return { voiceName: params.voiceName, error: 'Masukkan teks bahasa Indonesia terlebih dahulu.' };
    }

    const cacheKey = `custom::${params.voiceName}::${params.style}::${cleanText}`;
    const existing = this.blobUrlCache.get(cacheKey);
    if (existing) {
      this.errorMessage = null;
      this.emitState();
      return { audioUrl: existing, voiceName: params.voiceName };
    }

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cueId: 'custom-studio',
          text: cleanText,
          style: params.style,
          voiceName: params.voiceName,
        }),
      });

      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };

      if (!res.ok || !data.audioBase64) {
        const msg = data.error || 'Gagal menghasilkan suara AI Studio.';
        this.errorMessage = msg;
        this.emitState();
        return { voiceName: params.voiceName, error: msg };
      }

      this.errorMessage = null;
      this.emitState();
      const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
      this.blobUrlCache.set(cacheKey, url);
      return { audioUrl: url, voiceName: params.voiceName };
    } catch {
      const msg = 'Tidak dapat terhubung ke layanan suara AI Studio.';
      this.errorMessage = msg;
      this.emitState();
      return { voiceName: params.voiceName, error: msg };
    }
  }

  /**
   * Pre-warms the opening cue (or any cue) so playback starts without delay.
   */
  public prefetchCue(cue: SubtitleCue | undefined): void {
    if (!cue || !this.enabled || typeof fetch === 'undefined') return;
    const cacheKey = `${cue.id}::${this.voiceName}`;
    if (this.blobUrlCache.has(cacheKey) || this.pendingFetches.has(cacheKey)) return;
    void this.fetchCueAudioUrl(cue, this.voiceName, false);
  }

  public syncCue(cue: SubtitleCue | null, isPlaying: boolean): void {
    if (!isPlaying || !this.enabled || !cue) {
      if (!isPlaying || !this.enabled) {
        this.stop(!isPlaying && !cue);
      }
      return;
    }

    const activeKey = `${cue.id}::${this.voiceName}`;
    if (activeKey === this.currentCueId) {
      return;
    }

    this.currentCueId = activeKey;
    const token = ++this.playToken;

    // Pre-fetch the next cue in the timeline
    const idx = SUBTITLE_CUES.findIndex((c) => c.id === cue.id);
    if (idx >= 0 && idx + 1 < SUBTITLE_CUES.length) {
      this.prefetchCue(SUBTITLE_CUES[idx + 1]);
    }

    void this.playCue(cue, this.voiceName, token);
  }

  private async fetchCueAudioUrl(
    cue: SubtitleCue,
    voiceName: GeminiVoiceName,
    reportLoading: boolean
  ): Promise<string | null> {
    const cacheKey = `${cue.id}::${voiceName}`;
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
              voiceName,
              style:
                'Authoritative Indonesian emergency broadcast announcer, clear, steady, and urgent Bahasa Indonesia',
            }),
          });

          const data = (await res.json()) as {
            audioBase64?: string;
            mimeType?: string;
            error?: string;
          };

          if (!res.ok || !data.audioBase64) {
            this.errorMessage = data.error || 'Gagal memuat suara narasi AI.';
            this.emitState();
            return null;
          }

          this.errorMessage = null;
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

  private async playCue(
    cue: SubtitleCue,
    voiceName: GeminiVoiceName,
    token: number
  ): Promise<void> {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }

    const url = await this.fetchCueAudioUrl(cue, voiceName, true);
    if (token !== this.playToken || !this.enabled || !url || !this.audioEl) {
      return;
    }

    try {
      this.audioEl.src = url;
      this.audioEl.playbackRate = this.rate;
      await this.audioEl.play();
    } catch {
      // Browser autoplay restriction or aborted play when user scrubs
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
    this.setSpeakingState(false);
  }

  public dispose(): void {
    this.stop(true);
    this.blobUrlCache.forEach((url) => URL.revokeObjectURL(url));
    this.blobUrlCache.clear();
    this.pendingFetches.clear();
    this.audioEl = null;
  }
}
