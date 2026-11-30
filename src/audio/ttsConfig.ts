export type GeminiVoiceName = 'Charon' | 'Kore' | 'Puck' | 'Fenrir' | 'Zephyr';
export type TtsProvider = 'auto' | 'elevenlabs' | 'gemini';
export type ResolvedTtsProvider = 'elevenlabs' | 'gemini';

export type SpeakerRoleId =
  | 'narrator'
  | 'pak_darma'
  | 'raka'
  | 'bu_sari'
  | 'bima'
  | 'nenek_tini'
  | 'kapten_bagas';

export type VoiceAudioFx = 'none' | 'megaphone' | 'radio';

export interface VoicePersonaOption {
  id: GeminiVoiceName;
  label: string;
  description: string;
  elevenLabsVoiceId: string;
  elevenLabsLabel: string;
}

export const VOICE_PERSONAS: VoicePersonaOption[] = [
  {
    id: 'Charon',
    label: 'Charon',
    description: 'Narator Edukatif & Berwibawa',
    elevenLabsVoiceId: 'JBFqnCBsd6RMkjVDRZzb',
    elevenLabsLabel: 'George',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir',
    description: 'Komandan / Pos Pantau Tegas',
    elevenLabsVoiceId: 'pNInz6obpgDQGcFmaJgB',
    elevenLabsLabel: 'Adam',
  },
  {
    id: 'Puck',
    label: 'Puck',
    description: 'Pemuda Sigap & Dinamis (Raka)',
    elevenLabsVoiceId: 'TX3LPaxmHKxFdv7VOQHJ',
    elevenLabsLabel: 'Liam',
  },
  {
    id: 'Kore',
    label: 'Kore',
    description: 'Suara Wanita Jelas (Bu Sari)',
    elevenLabsVoiceId: 'EXAVITQu4vr4xnSDxMaL',
    elevenLabsLabel: 'Sarah',
  },
  {
    id: 'Zephyr',
    label: 'Zephyr',
    description: 'Suara Lembut & Lirih (Nenek Tini)',
    elevenLabsVoiceId: 'Xb7hH8MSUJpSbSDYk0k2',
    elevenLabsLabel: 'Alice',
  },
];

export interface CharacterVoiceSpec {
  role: SpeakerRoleId;
  displayName: string;
  roleDescription: string;
  voiceName: GeminiVoiceName;
  elevenLabsVoiceId: string;
  elevenLabsLabel: string;
  stylePrompt: string;
  audioFx: VoiceAudioFx;
  fallbackPitch: number;
  fallbackRate: number;
}

export const CHARACTER_VOICE_CAST: Record<SpeakerRoleId, CharacterVoiceSpec> = {
  narrator: {
    role: 'narrator',
    displayName: 'Narator (Voice Over)',
    roleDescription: 'Pemandu mitigasi bencana yang jelas, tenang, dan berwibawa',
    voiceName: 'Charon',
    elevenLabsVoiceId: 'JBFqnCBsd6RMkjVDRZzb',
    elevenLabsLabel: 'George',
    stylePrompt:
      'Authoritative Indonesian educational documentary narrator, calm, steady, clear Bahasa Indonesia',
    audioFx: 'none',
    fallbackPitch: 0.96,
    fallbackRate: 1.0,
  },
  pak_darma: {
    role: 'pak_darma',
    displayName: 'Pak Darma (Pos Pantau)',
    roleDescription: 'Petugas pos pantau pesisir dengan suara tegas via megafon / radio',
    voiceName: 'Fenrir',
    elevenLabsVoiceId: 'pNInz6obpgDQGcFmaJgB',
    elevenLabsLabel: 'Adam',
    stylePrompt:
      'Urgent Indonesian coast guard emergency broadcaster shouting warning command over PA megaphone or radio',
    audioFx: 'megaphone',
    fallbackPitch: 0.85,
    fallbackRate: 1.06,
  },
  raka: {
    role: 'raka',
    displayName: 'Raka (Protagonis)',
    roleDescription: 'Pemuda pesisir yang sigap, berani, dan menenangkan warga',
    voiceName: 'Puck',
    elevenLabsVoiceId: 'TX3LPaxmHKxFdv7VOQHJ',
    elevenLabsLabel: 'Liam',
    stylePrompt:
      'Young Indonesian man speaking urgently yet encouragingly in natural Bahasa Indonesia',
    audioFx: 'none',
    fallbackPitch: 1.08,
    fallbackRate: 1.06,
  },
  bu_sari: {
    role: 'bu_sari',
    displayName: 'Bu Sari',
    roleDescription: 'Ibu menggendong balita dengan suara cemas dan terengah-engah',
    voiceName: 'Kore',
    elevenLabsVoiceId: 'EXAVITQu4vr4xnSDxMaL',
    elevenLabsLabel: 'Sarah',
    stylePrompt:
      'Panicked breathless Indonesian mother asking for help while running uphill',
    audioFx: 'none',
    fallbackPitch: 1.24,
    fallbackRate: 1.12,
  },
  bima: {
    role: 'bima',
    displayName: 'Bima',
    roleDescription: 'Pengendara mobil merah yang kelelahan, batuk, dan gemetar',
    voiceName: 'Charon',
    elevenLabsVoiceId: 'IKne3meq5aSn9XLyUdCD',
    elevenLabsLabel: 'Charlie',
    stylePrompt:
      'Exhausted trembling Indonesian man gasping with relief after surviving flood waters',
    audioFx: 'none',
    fallbackPitch: 0.92,
    fallbackRate: 0.9,
  },
  nenek_tini: {
    role: 'nenek_tini',
    displayName: 'Nenek Tini',
    roleDescription: 'Lansia rentan dengan suara lirih, lembut, dan penuh terima kasih',
    voiceName: 'Zephyr',
    elevenLabsVoiceId: 'Xb7hH8MSUJpSbSDYk0k2',
    elevenLabsLabel: 'Alice',
    stylePrompt:
      'Gentle, frail elderly Indonesian grandmother speaking softly and weakly with gratitude',
    audioFx: 'none',
    fallbackPitch: 1.12,
    fallbackRate: 0.84,
  },
  kapten_bagas: {
    role: 'kapten_bagas',
    displayName: 'Kapten Bagas (Tim SAR)',
    roleDescription: 'Komandan penyelamat Tim SAR yang lantang dan menenangkan',
    voiceName: 'Fenrir',
    elevenLabsVoiceId: 'nPczCjzI2devNBz1zQrb',
    elevenLabsLabel: 'Brian',
    stylePrompt:
      'Confident, reassuring Indonesian search and rescue commander speaking warmly and loudly',
    audioFx: 'none',
    fallbackPitch: 0.88,
    fallbackRate: 1.0,
  },
};

export const CHARACTER_VOICE_LIST: CharacterVoiceSpec[] = Object.values(CHARACTER_VOICE_CAST);

export const ALLOWED_VOICE_NAMES = new Set<GeminiVoiceName>(
  VOICE_PERSONAS.map((v) => v.id)
);

export const ALLOWED_PROVIDERS = new Set<TtsProvider>(['auto', 'elevenlabs', 'gemini']);

export const ALLOWED_SPEAKER_ROLES = new Set<SpeakerRoleId>(
  Object.keys(CHARACTER_VOICE_CAST) as SpeakerRoleId[]
);

export function normalizeVoiceName(voice: unknown): GeminiVoiceName {
  if (typeof voice === 'string' && ALLOWED_VOICE_NAMES.has(voice as GeminiVoiceName)) {
    return voice as GeminiVoiceName;
  }
  return 'Charon';
}

export function normalizeTtsProvider(provider: unknown): TtsProvider {
  if (typeof provider === 'string' && ALLOWED_PROVIDERS.has(provider as TtsProvider)) {
    return provider as TtsProvider;
  }
  return 'auto';
}

export function normalizeSpeakerRole(role: unknown): SpeakerRoleId | null {
  if (typeof role === 'string' && ALLOWED_SPEAKER_ROLES.has(role as SpeakerRoleId)) {
    return role as SpeakerRoleId;
  }
  return null;
}

export function getCharacterVoiceSpec(role?: SpeakerRoleId | null): CharacterVoiceSpec {
  if (role && CHARACTER_VOICE_CAST[role]) {
    return CHARACTER_VOICE_CAST[role];
  }
  return CHARACTER_VOICE_CAST.narrator;
}

export function getElevenLabsVoiceId(
  voiceName: GeminiVoiceName,
  envOverrideVoiceId?: string,
  speakerRole?: SpeakerRoleId | null
): string {
  if (speakerRole && CHARACTER_VOICE_CAST[speakerRole]) {
    const spec = CHARACTER_VOICE_CAST[speakerRole];
    if (speakerRole === 'narrator') {
      const trimmedOverride = envOverrideVoiceId?.trim();
      if (trimmedOverride && /^[a-zA-Z0-9]{10,40}$/.test(trimmedOverride)) {
        return trimmedOverride;
      }
    }
    return spec.elevenLabsVoiceId;
  }

  const trimmedOverride = envOverrideVoiceId?.trim();
  if (
    trimmedOverride &&
    voiceName === 'Charon' &&
    /^[a-zA-Z0-9]{10,40}$/.test(trimmedOverride)
  ) {
    return trimmedOverride;
  }
  const match = VOICE_PERSONAS.find((v) => v.id === voiceName);
  return match?.elevenLabsVoiceId ?? VOICE_PERSONAS[0].elevenLabsVoiceId;
}

export interface ElevenLabsVoiceSettings {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
}

export function computeElevenLabsVoiceSettings(stylePrompt: string): ElevenLabsVoiceSettings {
  const lower = stylePrompt.toLowerCase();
  if (
    lower.includes('urgent') ||
    lower.includes('mendesak') ||
    lower.includes('command') ||
    lower.includes('panicked') ||
    lower.includes('shouting')
  ) {
    return {
      stability: 0.38,
      similarity_boost: 0.82,
      style: 0.42,
      use_speaker_boost: true,
    };
  }
  if (
    lower.includes('calm') ||
    lower.includes('tenang') ||
    lower.includes('reassuring') ||
    lower.includes('gentle') ||
    lower.includes('softly')
  ) {
    return {
      stability: 0.72,
      similarity_boost: 0.76,
      style: 0.14,
      use_speaker_boost: true,
    };
  }
  return {
    stability: 0.54,
    similarity_boost: 0.78,
    style: 0.24,
    use_speaker_boost: true,
  };
}

export interface ProviderAvailability {
  elevenlabs: boolean;
  gemini: boolean;
}

export function resolveProviderOrder(
  requested: TtsProvider,
  availability: ProviderAvailability
): ResolvedTtsProvider[] {
  if (requested === 'elevenlabs') {
    return availability.elevenlabs ? ['elevenlabs'] : [];
  }
  if (requested === 'gemini') {
    return availability.gemini ? ['gemini'] : [];
  }
  const order: ResolvedTtsProvider[] = [];
  if (availability.elevenlabs) order.push('elevenlabs');
  if (availability.gemini) order.push('gemini');
  return order;
}

export function getAudioFileExtension(mimeType?: string): 'mp3' | 'wav' {
  if (!mimeType) return 'wav';
  const lower = mimeType.toLowerCase();
  if (lower.includes('mpeg') || lower.includes('mp3')) {
    return 'mp3';
  }
  return 'wav';
}
