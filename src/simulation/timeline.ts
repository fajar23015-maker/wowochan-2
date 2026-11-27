export type SimulationPhase = 'title' | 'playing' | 'paused' | 'gameover';

export type ChapterId = 1 | 2 | 3 | 4 | 5;

export interface SubtitleCue {
  id: string;
  chapterId: ChapterId;
  startTime: number;
  endTime: number;
  text: string;
  voiceText: string;
}

export interface ChapterDefinition {
  id: ChapterId;
  shortLabel: string;
  title: string;
  startTime: number;
  endTime: number;
  dangerLevel: 'Waspada' | 'Bahaya' | 'Kritis' | 'Aman';
  actionHint: string;
}

export interface SurvivalDecision {
  id: string;
  chapterId: ChapterId;
  triggerTime: number;
  endTime: number;
  prompt: string;
  options: {
    id: string;
    label: string;
    isCorrect: boolean;
    feedback: string;
  }[];
}

export interface OceanState {
  baseSeaLevel: number;
  recedeFactor: number; // 0..1 how far water draws back
  surgeProgress: number; // 0..1 tsunami advance inland
  waveWallHeight: number; // meters
  waveFrontZ: number; // world Z coordinate of tsunami crest
  turbulence: number; // 0..1
}

export interface SimulationSnapshot {
  time: number;
  duration: number;
  progress: number;
  chapter: ChapterDefinition;
  subtitle: SubtitleCue | null;
  elevationMeters: number;
  quakeIntensity: number;
  sirenActive: boolean;
  heartbeatBpm: number;
  runSpeedFactor: number;
  ocean: OceanState;
  activeDecision: SurvivalDecision | null;
  goBagCollected: boolean;
}

export const TOTAL_DURATION = 82; // seconds

export const CHAPTERS: ChapterDefinition[] = [
  {
    id: 1,
    shortLabel: '01 Gempa',
    title: 'Gempa Bumi Kuat',
    startTime: 0,
    endTime: 14,
    dangerLevel: 'Waspada',
    actionHint: 'Lindungi kepala, jauhi bangunan rapuh dan tiang listrik.',
  },
  {
    id: 2,
    shortLabel: '02 Air Surut',
    title: 'Air Laut Surut & Sirine EWS',
    startTime: 14,
    endTime: 28,
    dangerLevel: 'Bahaya',
    actionHint: 'Air laut surut mendadak adalah tanda tsunami! Segera jauhi pantai.',
  },
  {
    id: 3,
    shortLabel: '03 Evakuasi',
    title: 'Evakuasi ke Dataran Tinggi',
    startTime: 28,
    endTime: 48,
    dangerLevel: 'Kritis',
    actionHint: 'Lari ikuti rambu jalur evakuasi, bawa Tas Siaga Bencana.',
  },
  {
    id: 4,
    shortLabel: '04 Gelombang',
    title: 'Gelombang Tsunami Menghantam',
    startTime: 48,
    endTime: 68,
    dangerLevel: 'Kritis',
    actionHint: 'Bertahan di ketinggian minimal 15-20 meter. Waspada gelombang susulan.',
  },
  {
    id: 5,
    shortLabel: '05 Zona Aman',
    title: 'Bertahan di Zona Aman',
    startTime: 68,
    endTime: 82,
    dangerLevel: 'Aman',
    actionHint: 'Tunggu pengumuman resmi BMKG/BPBD sebelum kembali ke pesisir.',
  },
];

export const SUBTITLE_CUES: SubtitleCue[] = [
  {
    id: 'c1-a',
    chapterId: 1,
    startTime: 0.4,
    endTime: 7.2,
    text: 'Gempa bumi kuat mengguncang wilayah pesisir! Jangan panik, lindungi kepala Anda dan jongkok.',
    voiceText:
      'Gempa bumi kuat mengguncang wilayah pesisir! Jangan panik, lindungi kepala Anda dan jauhi bangunan rapuh serta tiang listrik.',
  },
  {
    id: 'c1-b',
    chapterId: 1,
    startTime: 7.4,
    endTime: 13.8,
    text: 'Jika guncangan berlangsung lebih dari 20 detik di pantai, bersiaplah untuk evakuasi tsunami.',
    voiceText:
      'Jika guncangan berlangsung kuat di pesisir pantai, segera bersiap melakukan evakuasi mandiri menuju tempat tinggi.',
  },
  {
    id: 'c2-a',
    chapterId: 2,
    startTime: 14.2,
    endTime: 21.4,
    text: 'Waspada! Air laut surut drastis secara tiba-tiba dan sirine peringatan tsunami berbunyi.',
    voiceText:
      'Waspada! Air laut surut drastis secara tiba-tiba dan sirine peringatan dini berbunyi.',
  },
  {
    id: 'c2-b',
    chapterId: 2,
    startTime: 21.6,
    endTime: 27.8,
    text: 'Jangan pernah mendekat ke pantai untuk melihat ikan terdampar. Gelombang besar segera tiba!',
    voiceText:
      'Jangan mendekat ke pantai untuk melihat ikan terdampar. Gelombang besar akan segera datang dalam hitungan menit.',
  },
  {
    id: 'c3-a',
    chapterId: 3,
    startTime: 28.2,
    endTime: 37.5,
    text: 'Segera berlari menjauhi pantai mengikuti rambu hijau Jalur Evakuasi Tsunami!',
    voiceText:
      'Segera berlari menjauhi pantai mengikuti rambu jalur evakuasi tsunami. Ambil Tas Siaga Bencana jika berada di dekat Anda.',
  },
  {
    id: 'c3-b',
    chapterId: 3,
    startTime: 37.8,
    endTime: 47.6,
    text: 'Hindari menggunakan mobil agar tidak terjebak macet. Terus mendaki ke Gedung Evakuasi!',
    voiceText:
      'Hindari menggunakan kendaraan bermotor yang berisiko macet. Terus mendaki menuju gedung evakuasi sementara di dataran tinggi.',
  },
  {
    id: 'c4-a',
    chapterId: 4,
    startTime: 48.3,
    endTime: 58.0,
    text: 'Gelombang pertama menghantam pesisir! Anda aman di ketinggian +18 meter di atas permukaan laut.',
    voiceText:
      'Gelombang tsunami pertama menghantam pesisir! Tetaplah berada di ketinggian minimal delapan belas meter di atas permukaan laut.',
  },
  {
    id: 'c4-b',
    chapterId: 4,
    startTime: 58.3,
    endTime: 67.6,
    text: 'Ingat, tsunami bukan hanya satu gelombang. Gelombang susulan bisa datang lebih tinggi dan kuat.',
    voiceText:
      'Ingat, tsunami terdiri dari beberapa rangkaian gelombang, dan gelombang susulan sering kali lebih besar daripada gelombang pertama.',
  },
  {
    id: 'c5-a',
    chapterId: 5,
    startTime: 68.3,
    endTime: 75.5,
    text: 'Anda berada di Zona Aman. Bantu penyintas lain, periksa kondisi sekitar, dan tetap tenang.',
    voiceText:
      'Anda berada di zona aman. Tetap tenang, periksa kondisi diri serta bantu penyintas lain di tempat evakuasi.',
  },
  {
    id: 'c5-b',
    chapterId: 5,
    startTime: 75.7,
    endTime: 82.0,
    text: 'Pantau informasi resmi BMKG dan BPBD. Jangan turun sebelum status bahaya resmi dicabut.',
    voiceText:
      'Pantau terus informasi resmi dari BMKG dan BPBD. Jangan kembali ke area pesisir sebelum peringatan tsunami resmi dicabut.',
  },
];

export const SURVIVAL_DECISIONS: SurvivalDecision[] = [
  {
    id: 'decision-recede',
    chapterId: 2,
    triggerTime: 18.5,
    endTime: 27.5,
    prompt: 'Air laut surut mendadak dan sirine berbunyi. Apa tindakan terbaik Anda?',
    options: [
      {
        id: 'run-high',
        label: 'Segera lari ke dataran tinggi',
        isCorrect: true,
        feedback: 'Tepat! Air laut surut mendadak adalah tanda tsunami. Evakuasi mandiri tanpa menunggu!',
      },
      {
        id: 'watch-beach',
        label: 'Mendekat ke pantai merekam',
        isCorrect: false,
        feedback: 'Berbahaya! Gelombang tsunami bergerak secepat pesawat jet dan bisa menerjang seketika.',
      },
    ],
  },
  {
    id: 'decision-transport',
    chapterId: 3,
    triggerTime: 34.0,
    endTime: 44.5,
    prompt: 'Saat mengevakuasi diri menuju bukit penyelamatan, pilihan mana yang paling aman?',
    options: [
      {
        id: 'on-foot',
        label: 'Berlari kaki bawa Tas Siaga',
        isCorrect: true,
        feedback: 'Benar! Berlari kaki lebih gesit melewati jalan padat serta tangga menuju gedung evakuasi.',
      },
      {
        id: 'drive-car',
        label: 'Mengemudi mobil di jalan sempit',
        isCorrect: false,
        feedback: 'Risiko tinggi! Kemacetan evakuasi sering membuat kendaraan terjebak di zona bahaya.',
      },
    ],
  },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function getChapterAtTime(time: number): ChapterDefinition {
  const t = clamp(time, 0, TOTAL_DURATION);
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (t >= CHAPTERS[i].startTime) {
      return CHAPTERS[i];
    }
  }
  return CHAPTERS[0];
}

export function getSubtitleAtTime(time: number): SubtitleCue | null {
  for (const cue of SUBTITLE_CUES) {
    if (time >= cue.startTime && time <= cue.endTime) {
      return cue;
    }
  }
  return null;
}

export function getActiveDecisionAtTime(time: number): SurvivalDecision | null {
  for (const d of SURVIVAL_DECISIONS) {
    if (time >= d.triggerTime && time <= d.endTime) {
      return d;
    }
  }
  return null;
}

/**
 * Computes terrain height at world coordinates (x, z).
 * Ocean is at z < -18. Beach & pier at z in [-18, 6].
 * Coastal village/road at z in [6, 36].
 * Evacuation hill & shelter terrace ramps up from z = 36 to z = 78 (+18m).
 */
export function groundHeightAt(x: number, z: number): number {
  // Seabed slopes down into deep ocean (-Z)
  if (z < -16) {
    const seaDist = -16 - z;
    return -0.4 - Math.min(10, seaDist * 0.14);
  }
  // Sandy beach slope from z = -16 to z = 4
  if (z < 4) {
    const t = (z + 16) / 20;
    return lerp(-0.4, 2.0, t);
  }
  // Flat coastal village road plateau z = 4 to z = 36
  if (z < 36) {
    const microSlope = Math.sin(x * 0.08) * 0.06;
    // Keep road center near x=0 smooth
    const roadBlend = smoothstep(3.5, 8, Math.abs(x));
    return 2.0 + microSlope * roadBlend;
  }
  // Evacuation hill climb z = 36 to z = 72 -> rises from +2.0m to +18.0m
  if (z < 72) {
    const t = smoothstep(36, 72, z);
    return lerp(2.0, 18.0, t);
  }
  // Upper evacuation shelter plateau z >= 72
  return 18.0;
}

/**
 * Computes POV camera world position & look target for a given simulation time.
 */
export interface CameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  headBobAmp: number;
  headBobFreq: number;
}

export function computePovPose(time: number): CameraPose {
  const t = clamp(time, 0, TOTAL_DURATION);

  // Chapter 1 (0-14s): Standing on coastal boardwalk near warung & palm trees, looking slightly toward village & sea
  if (t < 14) {
    const p = t / 14;
    const crouchY = t > 2.2 && t < 11.5 ? -0.45 * Math.sin(smoothstep(2.2, 4, t) * Math.PI * (1 - smoothstep(9.5, 11.5, t) * 0.8)) : 0;
    return {
      posX: lerp(-2.5, -1.5, p),
      posY: 2.0 + 1.65 + crouchY,
      posZ: lerp(5.0, 6.5, p),
      lookX: lerp(2.0, -3.5, smoothstep(0.4, 0.95, p)),
      lookY: 2.2,
      lookZ: lerp(12.0, -40.0, smoothstep(0.55, 1.0, p)),
      headBobAmp: 0.015,
      headBobFreq: 1.8,
    };
  }

  // Chapter 2 (14-28s): Looking out to ocean as water recedes dramatically & siren tower flashes
  if (t < 28) {
    const p = (t - 14) / 14;
    const stepBack = smoothstep(0.5, 1.0, p);
    return {
      posX: lerp(-1.5, 0.0, p),
      posY: 2.0 + 1.68,
      posZ: lerp(6.5, 11.5, stepBack),
      lookX: lerp(-3.5, 6.0 * Math.sin(p * Math.PI), p),
      lookY: lerp(2.0, 4.5, Math.sin(p * Math.PI) * 0.4),
      lookZ: lerp(-45.0, -25.0, p * 0.3),
      headBobAmp: stepBack * 0.03,
      headBobFreq: 3.0,
    };
  }

  // Chapter 3 (28-48s): Sprinting inland along coastal road, grabbing Go-Bag near z=24, climbing evacuation ramp z=36..72
  if (t < 48) {
    const p = (t - 28) / 20;
    const posZ = lerp(11.5, 74.0, smoothstep(0.0, 1.0, p));
    // Slight curve around village obstacles & toward go-bag at (1.8, z=23)
    const goBagDetour = Math.sin(smoothstep(0.15, 0.45, p) * Math.PI) * 1.4;
    const posX = lerp(0.0, 0.2, p) + goBagDetour;
    const groundY = groundHeightAt(posX, posZ);

    // Glance briefly toward go-bag or evacuation signs, then look forward uphill
    const glanceBack = smoothstep(0.86, 1.0, p);
    return {
      posX,
      posY: groundY + 1.65,
      posZ,
      lookX: lerp(posX * 0.5, -2.0, glanceBack),
      lookY: groundY + lerp(2.4, 3.2, p),
      lookZ: lerp(posZ + 18.0, posZ - 24.0, glanceBack),
      headBobAmp: 0.095,
      headBobFreq: 9.2,
    };
  }

  // Chapter 4 (48-68s): Standing at the front edge of the upper shelter observation deck (+25.1m eye) watching the tsunami wall smash the coastal village below
  if (t < 68) {
    const p = (t - 48) / 20;
    const posX = lerp(0.2, -1.2, smoothstep(0.0, 0.35, p));
    const posZ = lerp(70.5, 69.9, smoothstep(0.0, 0.2, p));
    const deckEyeY = 18.0 + 5.18 + 1.92;
    return {
      posX,
      posY: lerp(groundHeightAt(posX, posZ) + 2.5, deckEyeY, smoothstep(0.0, 0.16, p)),
      posZ,
      lookX: lerp(-2.0, 2.5, Math.sin(p * Math.PI * 0.85)),
      lookY: lerp(4.8, 3.8, p),
      lookZ: lerp(-18.0, 12.0, p),
      headBobAmp: 0.008,
      headBobFreq: 1.5,
    };
  }

  // Chapter 5 (68-82s): Safe Zone upper deck overlook, calmer panorama across flooded plain & clearing sky
  const p = (t - 68) / 14;
  const posX = lerp(-1.2, 1.8, p);
  const posZ = 69.9;
  return {
    posX,
    posY: 18.0 + 5.18 + 1.92,
    posZ,
    lookX: lerp(2.5, -5.0, p),
    lookY: lerp(4.5, 8.5, p),
    lookZ: lerp(12.0, -32.0, p),
    headBobAmp: 0.006,
    headBobFreq: 1.2,
  };
}

export function computeOceanState(time: number): OceanState {
  const t = clamp(time, 0, TOTAL_DURATION);

  // Recede happens in Chapter 2 (14..28s) and peaks around 25-27s
  const recedeIn = smoothstep(14.0, 22.0, t);
  const recedeOut = 1 - smoothstep(27.5, 34.0, t);
  const recedeFactor = clamp(recedeIn * recedeOut, 0, 1);

  // Tsunami surge builds in Chapter 3 (30..48s) reaching shoreline at 48s, and crashes inland in Chapter 4 (48..60s)
  const surgeBuild = smoothstep(30.0, 48.0, t);
  const surgeImpact = smoothstep(48.0, 60.0, t);
  const surgeRecede = 1 - smoothstep(64.0, 80.0, t) * 0.55;

  const surgeProgress = clamp(surgeBuild * 0.68 + surgeImpact * 0.32, 0, 1);

  // Wave front moves from deep sea (z = -125) to shoreline (z = -9 at 48s) and coastal village (z = +45 by 60s)
  const waveFrontZ = lerp(-125, 45, surgeProgress);

  // Wave wall height grows to 14.5m at coast impact, then flattens into flood sheet
  const crestBuild = smoothstep(32.0, 49.0, t);
  const crestCollapse = 1 - smoothstep(55.0, 68.0, t) * 0.6;
  const waveWallHeight = 1.2 + 13.5 * crestBuild * crestCollapse;

  // Sea level drops -2.4m during drawdown, then rises +6.5m flood surge inland
  const baseSeaLevel =
    lerp(0.0, -2.4, recedeFactor) +
    lerp(0.0, 6.8, smoothstep(44.0, 58.0, t)) * surgeRecede;

  const turbulence = clamp(
    0.15 + smoothstep(14, 28, t) * 0.25 + smoothstep(34, 52, t) * 0.6 - smoothstep(68, 80, t) * 0.45,
    0.1,
    1.0
  );

  return {
    baseSeaLevel,
    recedeFactor,
    surgeProgress,
    waveWallHeight,
    waveFrontZ,
    turbulence,
  };
}

export function computeQuakeIntensity(time: number): number {
  if (time < 0.5 || time > 13.5) return 0;
  const rampUp = smoothstep(0.5, 2.2, time);
  const rampDown = 1 - smoothstep(10.0, 13.5, time);
  // Dual-wave P/S seismic pulse envelope
  const pulse = 0.72 + 0.28 * Math.sin(time * 2.4);
  return clamp(rampUp * rampDown * pulse, 0, 1);
}

/**
 * Computes SFX ducking multiplier (0.3..1.0) when Indonesian voice narration is active.
 */
export function computeSfxDuckGain(isVoiceSpeaking: boolean, baseSfxVolume: number): number {
  const vol = clamp(baseSfxVolume, 0, 1);
  return isVoiceSpeaking ? vol * 0.38 : vol;
}

export type HandRigMode =
  | 'crouchShield'
  | 'alertIdle'
  | 'sprintPump'
  | 'goBagReach'
  | 'railBrace';

export interface HandRigPose {
  mode: HandRigMode;
  leftPos: [number, number, number];
  leftRot: [number, number, number];
  rightPos: [number, number, number];
  rightRot: [number, number, number];
}

export function computeHandRigPose(time: number, elapsedReal: number): HandRigPose {
  const t = clamp(time, 0, TOTAL_DURATION);

  // Babak 1 (0-14s): Shield forehead/head when crouched during earthquake (2.2s..11.5s)
  if (t < 14) {
    const shieldIn = smoothstep(2.0, 3.3, t);
    const shieldOut = 1 - smoothstep(10.0, 12.2, t);
    const shield = clamp(shieldIn * shieldOut, 0, 1);
    const tremor = Math.sin(elapsedReal * 24) * 0.008 * shield;
    const breath = Math.sin(elapsedReal * 2.2) * 0.006;

    return {
      mode: shield > 0.2 ? 'crouchShield' : 'alertIdle',
      leftPos: [
        lerp(-0.24, -0.14, shield) + tremor,
        lerp(-0.26, -0.02, shield) + breath,
        lerp(-0.42, -0.32, shield),
      ],
      leftRot: [
        lerp(-0.25, 0.55, shield),
        lerp(0.18, -0.45, shield),
        lerp(0.12, -0.62, shield),
      ],
      rightPos: [
        lerp(0.24, 0.14, shield) - tremor,
        lerp(-0.26, -0.01, shield) + breath,
        lerp(-0.42, -0.31, shield),
      ],
      rightRot: [
        lerp(-0.25, 0.58, shield),
        lerp(-0.18, 0.45, shield),
        lerp(-0.12, 0.62, shield),
      ],
    };
  }

  // Babak 2 (14-28s): Alert stance watching receding ocean, bracing forward slightly near end
  if (t < 28) {
    const stepBack = smoothstep(21.0, 27.5, t);
    const sway = Math.sin(elapsedReal * 2.8) * 0.012;
    return {
      mode: 'alertIdle',
      leftPos: [-0.24, lerp(-0.25, -0.22, stepBack) + sway, lerp(-0.44, -0.41, stepBack)],
      leftRot: [lerp(-0.2, 0.08, stepBack), 0.16, 0.1],
      rightPos: [0.24, lerp(-0.25, -0.22, stepBack) - sway, lerp(-0.44, -0.41, stepBack)],
      rightRot: [lerp(-0.2, 0.08, stepBack), -0.16, -0.1],
    };
  }

  // Babak 3 (28-48s): Energetic sprint arm pump + right-hand reach for Tas Siaga Bencana (35.2..36.6s)
  if (t < 48) {
    const stride = elapsedReal * 9.2;
    const pumpL = Math.sin(stride);
    const pumpR = Math.sin(stride + Math.PI);

    const reachIn = smoothstep(35.0, 35.8, t);
    const reachOut = 1 - smoothstep(36.0, 36.8, t);
    const goBagReach = clamp(reachIn * reachOut, 0, 1);

    const baseLeftX = -0.22 - pumpL * 0.025;
    const baseLeftY = -0.19 + pumpL * 0.065;
    const baseLeftZ = -0.38 - pumpL * 0.085;

    return {
      mode: goBagReach > 0.15 ? 'goBagReach' : 'sprintPump',
      leftPos: [
        lerp(baseLeftX, -0.13, goBagReach),
        lerp(baseLeftY, -0.09, goBagReach),
        lerp(baseLeftZ, -0.56, goBagReach),
      ],
      leftRot: [
        lerp(0.38 + pumpL * 0.34, 0.72, goBagReach),
        lerp(0.14, -0.18, goBagReach),
        lerp(0.08, -0.12, goBagReach),
      ],
      rightPos: [0.22 + pumpR * 0.025, -0.19 + pumpR * 0.065, -0.38 - pumpR * 0.085],
      rightRot: [0.38 + pumpR * 0.34, -0.14, -0.08],
    };
  }

  // Babak 4 & 5 (48-82s): Steady hands bracing near safety railing on upper deck
  const settle = smoothstep(48.0, 50.5, t);
  const microBreath = Math.sin(elapsedReal * 1.5) * 0.005;
  return {
    mode: 'railBrace',
    leftPos: [-0.23, lerp(-0.22, -0.21, settle) + microBreath, -0.45],
    leftRot: [-0.18, 0.08, 0.04],
    rightPos: [0.23, lerp(-0.22, -0.21, settle) + microBreath, -0.45],
    rightRot: [-0.18, -0.08, -0.04],
  };
}

export function getSimulationSnapshot(time: number): SimulationSnapshot {
  const t = clamp(time, 0, TOTAL_DURATION);
  const chapter = getChapterAtTime(t);
  const subtitle = getSubtitleAtTime(t);
  const pose = computePovPose(t);
  const groundElev = groundHeightAt(pose.posX, pose.posZ);
  const elevationMeters = Math.round(Math.max(1.5, groundElev) * 10) / 10;
  const quakeIntensity = computeQuakeIntensity(t);
  const sirenActive = t >= 15.0 && t <= 47.0;
  const ocean = computeOceanState(t);
  const activeDecision = getActiveDecisionAtTime(t);
  const runSpeedFactor = t >= 28 && t < 48 ? 1 : 0;
  const heartbeatBpm = t >= 28 && t < 48 ? 132 : t >= 14 && t < 28 ? 104 : t >= 48 && t < 66 ? 112 : 76;
  const goBagCollected = t >= 36.2;

  return {
    time: t,
    duration: TOTAL_DURATION,
    progress: t / TOTAL_DURATION,
    chapter,
    subtitle,
    elevationMeters,
    quakeIntensity,
    sirenActive,
    heartbeatBpm,
    runSpeedFactor,
    ocean,
    activeDecision,
    goBagCollected,
  };
}
