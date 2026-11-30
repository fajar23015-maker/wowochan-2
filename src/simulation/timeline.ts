import type { SpeakerRoleId, VoiceAudioFx } from '../audio/ttsConfig';

export type SimulationPhase = 'title' | 'playing' | 'paused' | 'gameover';

export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type LightingMood = 'day' | 'storm' | 'dusk' | 'night' | 'dawn' | 'morning';

export type CameraMode = 'pov' | 'cutscene_pos_pantau' | 'cutscene_sar';

export type StatusTone = 'critical' | 'warning' | 'caution' | 'safe';

export interface SubtitleCue {
  id: string;
  chapterId: ChapterId;
  startTime: number;
  endTime: number;
  speakerId: SpeakerRoleId;
  speakerLabel: string;
  cueType: 'narration' | 'dialogue' | 'broadcast';
  voiceStyle: string;
  audioFx: VoiceAudioFx;
  text: string;
  voiceText: string;
}

export interface ChapterDefinition {
  id: ChapterId;
  shortLabel: string;
  title: string;
  startTime: number;
  endTime: number;
  dangerLevel: 'Waspada' | 'Bahaya' | 'Kritis' | 'Isolasi' | 'Bertahan' | 'Siaga' | 'Aman';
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
  statusText: string;
  statusTone: StatusTone;
  phoneSignal: '4G AKTIF' | 'NO SERVICE' | 'KOMUNIKASI LUMPUH' | 'RADIO DARURAT' | 'TIM SAR AKTIF';
  lightingMood: LightingMood;
  cameraMode: CameraMode;
  slowMotionFactor: number;
  quakeIntensity: number;
  sparksActive: boolean;
  sirenActive: boolean;
  flashlightOn: boolean;
  radioCleared: boolean;
  whistleActive: boolean;
  sarProgress: number; // 0..1 in Chapter 8
  closingFade: number; // 0..1 fade out at 296..300s
  heartbeatBpm: number;
  runSpeedFactor: number;
  ocean: OceanState;
  activeDecision: SurvivalDecision | null;
  goBagCollected: boolean;
}

export const TOTAL_DURATION = 300; // 5 minutes (05:00)

export const TAS_SIAGA_CHECKLIST: { item: string; detail: string }[] = [
  { item: 'Air Mineral & Biskuit Energi', detail: 'Stok minum dan pangan darurat minimal untuk 3 hari' },
  { item: 'Kotak P3K, Antiseptik & Perban', detail: 'Pertolongan pertama mencegah infeksi luka' },
  { item: 'Selimut Darurat (Foil Blanket)', detail: 'Mencegah hipotermia saat terisolasi di malam hari' },
  { item: 'Senter Darurat & Baterai Cadangan', detail: 'Penerangan saat listrik padam total' },
  { item: 'Radio Portabel Berantena', detail: 'Menerima siaran resmi BMKG/BPBD saat sinyal seluler mati' },
  { item: 'Peluit Darurat & Jaket Mencolok', detail: 'Memberi tanda posisi kepada Tim SAR & helikopter' },
  { item: 'Dokumen Penting & Masker', detail: 'Disimpan dalam kantong kedap air' },
];

export const ANIMATION_CREDITS: { role: string; name: string }[] = [
  { role: 'Judul Karya', name: 'Siaga Tsunami — Simulasi Mitigasi & Bertahan Hidup (5 Menit)' },
  { role: 'Pemeran Suara', name: 'Narator (Charon) · Pak Darma (Fenrir) · Raka (Puck) · Bu Sari (Kore) · Bima · Nenek Tini (Zephyr) · Kapten Bagas' },
  { role: 'Standar Edukasi', name: 'Mitigasi Bencana Pesisir & Tas Siaga Bencana' },
];

export const CHAPTERS: ChapterDefinition[] = [
  {
    id: 1,
    shortLabel: '01 Gempa & Pos',
    title: 'Guncangan Hebat & Sirine Pos Pantau',
    startTime: 0,
    endTime: 35,
    dangerLevel: 'Bahaya',
    actionHint: 'Lindungi kepala, jauhi tiang listrik, dan dengarkan peringatan EWS Pos Pantau.',
  },
  {
    id: 2,
    shortLabel: '02 Air Surut',
    title: 'Air Laut Surut & Tanda Alam',
    startTime: 35,
    endTime: 65,
    dangerLevel: 'Bahaya',
    actionHint: 'Air laut surut mendadak dan ikan terdampar adalah tanda tsunami! Peringatkan warga dan lari!',
  },
  {
    id: 3,
    shortLabel: '03 Evakuasi',
    title: 'Evakuasi & Drama Kemacetan',
    startTime: 65,
    endTime: 110,
    dangerLevel: 'Kritis',
    actionHint: 'Sambar Tas Siaga Bencana, hindari mobil macet, dan bantu lansia serta balita mendaki.',
  },
  {
    id: 4,
    shortLabel: '04 Gelombang',
    title: 'Hantaman Gelombang & Penyelamatan Terakhir',
    startTime: 110,
    endTime: 155,
    dangerLevel: 'Kritis',
    actionHint: 'Bertahan di lantai 3 (+18 m mdpl) dan tarik penyintas naik sebelum gelombang susulan.',
  },
  {
    id: 5,
    shortLabel: '05 Isolasi P3K',
    title: 'Isolasi & Pertolongan Pertama',
    startTime: 155,
    endTime: 195,
    dangerLevel: 'Isolasi',
    actionHint: 'Gunakan kotak P3K, antiseptik, perban, dan selimut darurat foil untuk mencegah hipotermia.',
  },
  {
    id: 6,
    shortLabel: '06 Malam Logistik',
    title: 'Malam Kelaparan & Manajemen Logistik',
    startTime: 195,
    endTime: 245,
    dangerLevel: 'Bertahan',
    actionHint: 'Gunakan senter darurat dan bagi air serta biskuit energi dengan memprioritaskan kelompok rentan.',
  },
  {
    id: 7,
    shortLabel: '07 Radio Darurat',
    title: 'Harapan dari Radio Darurat',
    startTime: 245,
    endTime: 275,
    dangerLevel: 'Siaga',
    actionHint: 'Pantau radio portabel resmi, tiup peluit darurat, dan lambaikan kain/jaket mencolok.',
  },
  {
    id: 8,
    shortLabel: '08 Tim SAR',
    title: 'Kedatangan Tim SAR & Evakuasi Akhir',
    startTime: 275,
    endTime: 300,
    dangerLevel: 'Aman',
    actionHint: 'Tim SAR tiba dengan helikopter dan perahu karet. Dahulukan kelompok rentan saat evakuasi.',
  },
];

export const SUBTITLE_CUES: SubtitleCue[] = [
  // BABAK 1 (00:00 - 00:35)
  {
    id: 'c1-vo-1',
    chapterId: 1,
    startTime: 1.2,
    endTime: 11.5,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational documentary narrator, calm yet firm',
    audioFx: 'none',
    text: 'Gempa bumi dahsyat mengguncang pesisir. Saat guncangan kuat terjadi, jangan panik. Lindungi kepala Anda dan segera jauhi bangunan serta tiang listrik.',
    voiceText:
      'Gempa bumi dahsyat mengguncang pesisir. Saat guncangan kuat terjadi, jangan panik. Lindungi kepala Anda dan segera jauhi bangunan serta tiang listrik.',
  },
  {
    id: 'c1-darma',
    chapterId: 1,
    startTime: 13.0,
    endTime: 24.4,
    speakerId: 'pak_darma',
    speakerLabel: 'Pak Darma · Megafon Pos Pantau',
    cueType: 'broadcast',
    voiceStyle: 'Urgent Indonesian coast guard emergency broadcaster shouting warning command over PA megaphone',
    audioFx: 'megaphone',
    text: 'PERINGATAN DINI TSUNAMI! GEMPA BUMI KUAT BERPOTENSI TSUNAMI! WARGA PESISIR SEGERA MENJAUH DARI PANTAI DAN LARI KE TEMPAT TINGGI SEKARANG JUGA!',
    voiceText:
      'PERINGATAN DINI TSUNAMI! GEMPA BUMI KUAT BERPOTENSI TSUNAMI! WARGA PESISIR SEGERA MENJAUH DARI PANTAI DAN LARI KE TEMPAT TINGGI SEKARANG JUGA!',
  },
  {
    id: 'c1-vo-2',
    chapterId: 1,
    startTime: 25.2,
    endTime: 34.4,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational narrator, clear and urgent',
    audioFx: 'none',
    text: 'Monitor Pos Pantau mencatat gempa 8,4 skala Richter berpotensi tsunami dan sinyal ponsel terputus. Segera bersiap evakuasi!',
    voiceText:
      'Monitor pos pantau mencatat gempa delapan koma empat skala richter berpotensi tsunami dan sinyal ponsel terputus. Segera bersiap evakuasi!',
  },

  // BABAK 2 (00:35 - 01:05)
  {
    id: 'c2-raka',
    chapterId: 2,
    startTime: 38.0,
    endTime: 46.8,
    speakerId: 'raka',
    speakerLabel: 'Raka',
    cueType: 'dialogue',
    voiceStyle: 'Young Indonesian man shouting urgently to warn villagers near the receding pier',
    audioFx: 'none',
    text: 'Jangan turun! Air laut surut itu tanda tsunami! Lari ke bukit sekarang!',
    voiceText: 'Jangan turun! Air laut surut itu tanda tsunami! Lari ke bukit sekarang!',
  },
  {
    id: 'c2-vo',
    chapterId: 2,
    startTime: 47.6,
    endTime: 61.5,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational documentary narrator, steady and clear',
    audioFx: 'none',
    text: 'Air laut yang tiba-tiba surut drastis setelah gempa adalah tanda nyata gelombang tsunami segera tiba. Jangan pernah mendekat ke pantai, segera lari menjauh.',
    voiceText:
      'Air laut yang tiba-tiba surut drastis setelah gempa adalah tanda nyata gelombang tsunami segera tiba. Jangan pernah mendekat ke pantai, segera lari menjauh.',
  },

  // BABAK 3 (01:05 - 01:50)
  {
    id: 'c3-bu-sari',
    chapterId: 3,
    startTime: 78.5,
    endTime: 85.2,
    speakerId: 'bu_sari',
    speakerLabel: 'Bu Sari (Terengah-engah)',
    cueType: 'dialogue',
    voiceStyle: 'Panicked breathless Indonesian mother asking for help while carrying a toddler',
    audioFx: 'none',
    text: 'Tolong, Nak! Ibu saya sudah tidak kuat berlari!',
    voiceText: 'Tolong, Nak! Ibu saya sudah tidak kuat berlari!',
  },
  {
    id: 'c3-raka',
    chapterId: 3,
    startTime: 85.8,
    endTime: 93.4,
    speakerId: 'raka',
    speakerLabel: 'Raka',
    cueType: 'dialogue',
    voiceStyle: 'Young Indonesian man speaking firmly and encouragingly while helping an elder climb uphill',
    audioFx: 'none',
    text: 'Ayo Nek, pegangan ke saya! Sedikit lagi kita sampai ke atas gedung!',
    voiceText: 'Ayo Nek, pegangan ke saya! Sedikit lagi kita sampai ke atas gedung!',
  },
  {
    id: 'c3-vo',
    chapterId: 3,
    startTime: 94.2,
    endTime: 108.5,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational documentary narrator, steady and clear',
    audioFx: 'none',
    text: 'Ikuti jalur evakuasi dengan berjalan kaki atau berlari. Hindari menggunakan kendaraan bermotor yang justru memicu kemacetan fatal, dan bantu warga rentan di sekitar Anda.',
    voiceText:
      'Ikuti jalur evakuasi dengan berjalan kaki atau berlari. Hindari menggunakan kendaraan bermotor yang justru memicu kemacetan fatal, dan bantu warga rentan di sekitar Anda.',
  },

  // BABAK 4 (01:50 - 02:35)
  {
    id: 'c4-bima',
    chapterId: 4,
    startTime: 134.2,
    endTime: 141.0,
    speakerId: 'bima',
    speakerLabel: 'Bima (Gemetar & Batuk)',
    cueType: 'dialogue',
    voiceStyle: 'Exhausted trembling Indonesian man gasping with relief after surviving flood waters',
    audioFx: 'none',
    text: 'Terima kasih... airnya datang cepat sekali...',
    voiceText: 'Terima kasih... airnya datang cepat sekali...',
  },
  {
    id: 'c4-vo',
    chapterId: 4,
    startTime: 141.8,
    endTime: 154.0,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational documentary narrator, urgent and serious',
    audioFx: 'none',
    text: 'Gelombang tsunami menghantam daratan dengan daya hancur luar biasa. Bertahanlah di ketinggian minimal 18 meter, dan waspadai gelombang susulan yang sering kali lebih besar dari gelombang pertama.',
    voiceText:
      'Gelombang tsunami menghantam daratan dengan daya hancur luar biasa. Bertahanlah di ketinggian minimal delapan belas meter, dan waspadai gelombang susulan yang sering kali lebih besar dari gelombang pertama.',
  },

  // BABAK 5 (02:35 - 03:15)
  {
    id: 'c5-raka',
    chapterId: 5,
    startTime: 162.5,
    endTime: 173.8,
    speakerId: 'raka',
    speakerLabel: 'Raka',
    cueType: 'dialogue',
    voiceStyle: 'Caring calm young Indonesian man tending to a wounded survivor at dusk',
    audioFx: 'none',
    text: 'Tahan sebentar, Mas. Saya bersihkan lukanya dulu supaya tidak infeksi. Pakai selimut ini biar badanmu hangat.',
    voiceText:
      'Tahan sebentar, Mas. Saya bersihkan lukanya dulu supaya tidak infeksi. Pakai selimut ini biar badanmu hangat.',
  },
  {
    id: 'c5-vo',
    chapterId: 5,
    startTime: 175.0,
    endTime: 193.5,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational narrator, calm and reflective',
    audioFx: 'none',
    text: 'Pasca-tsunami, akses jalan terputus dan komunikasi lumpuh. Di sinilah fungsi vital Tas Siaga Bencana: memberikan pertolongan pertama untuk mencegah infeksi dan hipotermia sambil menunggu bantuan.',
    voiceText:
      'Pasca tsunami, akses jalan terputus dan komunikasi lumpuh. Di sinilah fungsi vital Tas Siaga Bencana: memberikan pertolongan pertama untuk mencegah infeksi dan hipotermia sambil menunggu bantuan.',
  },

  // BABAK 6 (03:15 - 04:05)
  {
    id: 'c6-raka-1',
    chapterId: 6,
    startTime: 202.0,
    endTime: 213.0,
    speakerId: 'raka',
    speakerLabel: 'Raka',
    cueType: 'dialogue',
    voiceStyle: 'Calm compassionate young Indonesian man rationing water and biscuits at night',
    audioFx: 'none',
    text: 'Ini air dan biskuitnya, Bu. Dahulukan buat adik kecil sama Nenek. Kita harus hemat persediaan ini sampai besok pagi.',
    voiceText:
      'Ini air dan biskuitnya, Bu. Dahulukan buat adik kecil sama Nenek. Kita harus hemat persediaan ini sampai besok pagi.',
  },
  {
    id: 'c6-nenek',
    chapterId: 6,
    startTime: 213.8,
    endTime: 221.5,
    speakerId: 'nenek_tini',
    speakerLabel: 'Nenek Tini (Lirih)',
    cueType: 'dialogue',
    voiceStyle: 'Gentle frail elderly Indonesian grandmother speaking softly with gratitude',
    audioFx: 'none',
    text: 'Kamu sendiri makan sedikit saja, Nak? Kamu sudah banyak membantu kami...',
    voiceText: 'Kamu sendiri makan sedikit saja, Nak? Kamu sudah banyak membantu kami...',
  },
  {
    id: 'c6-raka-2',
    chapterId: 6,
    startTime: 222.3,
    endTime: 229.5,
    speakerId: 'raka',
    speakerLabel: 'Raka (Tersenyum Tipis)',
    cueType: 'dialogue',
    voiceStyle: 'Gentle reassuring young Indonesian man comforting an elderly survivor',
    audioFx: 'none',
    text: 'Saya masih kuat, Nek. Yang penting kita semua bertahan malam ini.',
    voiceText: 'Saya masih kuat, Nek. Yang penting kita semua bertahan malam ini.',
  },
  {
    id: 'c6-vo',
    chapterId: 6,
    startTime: 230.5,
    endTime: 244.0,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational narrator, calm and empathetic',
    audioFx: 'none',
    text: 'Dalam kondisi terisolasi dan kelaparan, pengelolaan logistik sangat menentukan keselamatan. Dahulukan kelompok rentan seperti anak-anak, lansia, dan korban luka, serta hemat air bersih untuk bertahan hidup.',
    voiceText:
      'Dalam kondisi terisolasi dan kelaparan, pengelolaan logistik sangat menentukan keselamatan. Dahulukan kelompok rentan seperti anak-anak, lansia, dan korban luka, serta hemat air bersih untuk bertahan hidup.',
  },

  // BABAK 7 (04:05 - 04:35)
  {
    id: 'c7-radio',
    chapterId: 7,
    startTime: 247.8,
    endTime: 261.2,
    speakerId: 'pak_darma',
    speakerLabel: 'Radio Posko Darurat · Pak Darma',
    cueType: 'broadcast',
    voiceStyle: 'Steady reassuring Indonesian coast guard dispatcher broadcasting over static walkie-talkie radio',
    audioFx: 'radio',
    text: 'Krrsshh... Kepada seluruh penyintas yang bertahan di gedung tinggi sektor pesisir... status peringatan tsunami telah dicabut. Tim SAR gabungan sedang bergerak menyisir lokasi dengan perahu karet dan helikopter... krrsshh...',
    voiceText:
      'Kepada seluruh penyintas yang bertahan di gedung tinggi sektor pesisir... status peringatan tsunami telah dicabut. Tim SAR gabungan sedang bergerak menyisir lokasi dengan perahu karet dan helikopter.',
  },
  {
    id: 'c7-vo',
    chapterId: 7,
    startTime: 262.0,
    endTime: 274.2,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational narrator, hopeful and clear',
    audioFx: 'none',
    text: 'Radio komunikasi darurat menjadi satu-satunya sumber informasi resmi saat jaringan seluler mati. Gunakan peluit atau kain berwarna mencolok untuk menarik perhatian tim penyelamat.',
    voiceText:
      'Radio komunikasi darurat menjadi satu-satunya sumber informasi resmi saat jaringan seluler mati. Gunakan peluit atau kain berwarna mencolok untuk menarik perhatian tim penyelamat.',
  },

  // BABAK 8 (04:35 - 05:00)
  {
    id: 'c8-bagas',
    chapterId: 8,
    startTime: 280.5,
    endTime: 287.5,
    speakerId: 'kapten_bagas',
    speakerLabel: 'Kapten Bagas (Tim SAR)',
    cueType: 'dialogue',
    voiceStyle: 'Confident reassuring Indonesian search and rescue commander speaking loudly and warmly',
    audioFx: 'none',
    text: 'Kalian semua sudah aman sekarang! Tim medis sudah menunggu di posko utama.',
    voiceText: 'Kalian semua sudah aman sekarang! Tim medis sudah menunggu di posko utama.',
  },
  {
    id: 'c8-vo',
    chapterId: 8,
    startTime: 288.2,
    endTime: 299.2,
    speakerId: 'narrator',
    speakerLabel: 'Narator (Voice Over)',
    cueType: 'narration',
    voiceStyle: 'Authoritative Indonesian educational documentary narrator, inspiring and uplifting conclusion',
    audioFx: 'none',
    text: 'Kesiapsiagaan menyelamatkan nyawa. Dari mengenali tanda alam, berlari ke tempat tinggi, hingga menyiapkan Tas Siaga Bencana—setiap langkah kecil Anda adalah kunci untuk bertahan hidup. Kenali ancamannya, siapkan strateginya, selamatkan nyawanya.',
    voiceText:
      'Kesiapsiagaan menyelamatkan nyawa. Dari mengenali tanda alam, berlari ke tempat tinggi, hingga menyiapkan Tas Siaga Bencana, setiap langkah kecil Anda adalah kunci untuk bertahan hidup. Kenali ancamannya, siapkan strateginya, selamatkan nyawanya.',
  },
];

export const SURVIVAL_DECISIONS: SurvivalDecision[] = [
  {
    id: 'decision-recede',
    chapterId: 2,
    triggerTime: 50.0,
    endTime: 63.5,
    prompt: 'Air laut surut drastis menyisakan ikan menggelepar di pasir. Apa tindakan terbaik Anda?',
    options: [
      {
        id: 'run-high',
        label: 'Peringatkan warga & lari ke bukit',
        isCorrect: true,
        feedback: 'Tepat! Air laut surut mendadak adalah tanda nyata tsunami. Segera menjauh dari pantai!',
      },
      {
        id: 'watch-beach',
        label: 'Turun ke pasir mengambil ikan',
        isCorrect: false,
        feedback: 'Berbahaya! Gelombang tsunami bergerak sangat cepat dan dapat menyapu pantai seketika.',
      },
    ],
  },
  {
    id: 'decision-transport',
    chapterId: 3,
    triggerTime: 95.0,
    endTime: 108.5,
    prompt: 'Jalan evakuasi macet total oleh kendaraan yang saling mengunci. Apa langkah paling aman?',
    options: [
      {
        id: 'on-foot',
        label: 'Berlari kaki & bantu warga rentan',
        isCorrect: true,
        feedback: 'Benar! Berlari kaki dengan Tas Siaga dan membantu lansia lebih cepat mencapai gedung evakuasi.',
      },
      {
        id: 'drive-car',
        label: 'Tetap menunggu di dalam mobil',
        isCorrect: false,
        feedback: 'Risiko fatal! Kemacetan evakuasi membuat kendaraan terjebak di zona terjangan tsunami.',
      },
    ],
  },
  {
    id: 'decision-logistics',
    chapterId: 6,
    triggerTime: 231.0,
    endTime: 244.0,
    prompt: 'Persediaan air & biskuit sangat terbatas di malam isolasi. Bagaimana membaginya?',
    options: [
      {
        id: 'prioritize-vulnerable',
        label: 'Prioritaskan balita, lansia & korban luka',
        isCorrect: true,
        feedback: 'Tepat! Manajemen logistik mengutamakan kelompok rentan dan menghemat air hingga pagi.',
      },
      {
        id: 'consume-all',
        label: 'Habiskan semua stok malam ini sekaligus',
        isCorrect: false,
        feedback: 'Kurang tepat! Persediaan harus dihemat sampai bantuan Tim SAR tiba keesokan harinya.',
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
 * Evacuation hill & shelter terrace ramps up from z = 36 to z = 72 (+18m).
 */
export function groundHeightAt(x: number, z: number): number {
  if (z < -16) {
    const seaDist = -16 - z;
    return -0.4 - Math.min(10, seaDist * 0.14);
  }
  if (z < 4) {
    const t = (z + 16) / 20;
    return lerp(-0.4, 2.0, t);
  }
  if (z < 36) {
    const microSlope = Math.sin(x * 0.08) * 0.06;
    const roadBlend = smoothstep(3.5, 8, Math.abs(x));
    return 2.0 + microSlope * roadBlend;
  }
  if (z < 72) {
    const t = smoothstep(36, 72, z);
    return lerp(2.0, 18.0, t);
  }
  return 18.0;
}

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

// Isolated interior stage for Pos Pantau cutscene (placed well away from coastal town)
export const POS_PANTAU_ORIGIN = { x: -180, y: 42, z: -140 };

export function computePovPose(time: number): CameraPose {
  const t = clamp(time, 0, TOTAL_DURATION);

  // Babak 1 (0..35s): POV Raka on pier (0..12.5s), Cutscene Pos Pantau (12.5..24.5s), back to POV Raka (24.5..35s)
  if (t < 12.5) {
    const p = t / 12.5;
    const crouchY =
      t > 2.2 && t < 11.2
        ? -0.52 *
          Math.sin(
            smoothstep(2.2, 4.0, t) * Math.PI * (1 - smoothstep(9.5, 11.5, t) * 0.6)
          )
        : 0;
    return {
      posX: -2.2,
      posY: 2.0 + 1.65 + crouchY,
      posZ: lerp(0.5, 1.5, p),
      lookX: lerp(3.5, -2.5, smoothstep(0.3, 0.9, p)),
      lookY: lerp(2.4, 5.2, smoothstep(0.35, 0.75, p)), // glance toward sparking utility poles
      lookZ: lerp(-12.0, 14.0, smoothstep(0.25, 0.9, p)),
      headBobAmp: 0.015,
      headBobFreq: 1.8,
    };
  }

  if (t < 24.5) {
    // Cutscene Pos Pantau: inside control room facing Pak Darma, seismograph monitor & EWS red button
    const p = (t - 12.5) / 12.0;
    return {
      posX: POS_PANTAU_ORIGIN.x + lerp(-0.9, 0.6, p),
      posY: POS_PANTAU_ORIGIN.y + lerp(1.85, 1.55, p),
      posZ: POS_PANTAU_ORIGIN.z + lerp(2.8, 2.1, p),
      lookX: POS_PANTAU_ORIGIN.x + lerp(0.15, -0.25, p),
      lookY: POS_PANTAU_ORIGIN.y + lerp(1.42, 1.18, p),
      lookZ: POS_PANTAU_ORIGIN.z - 1.5,
      headBobAmp: 0.008,
      headBobFreq: 2.0,
    };
  }

  if (t < 35) {
    const p = (t - 24.5) / 10.5;
    return {
      posX: lerp(-2.2, -1.6, p),
      posY: 2.0 + 1.66,
      posZ: lerp(1.5, 2.5, p),
      lookX: lerp(6.0, -1.0, p),
      lookY: lerp(4.5, 2.2, p),
      lookZ: lerp(7.0, -30.0, smoothstep(0.2, 0.9, p)),
      headBobAmp: 0.016,
      headBobFreq: 2.2,
    };
  }

  // Babak 2 (35..65s): Ocean recedes drastically, fish flopping, Raka runs to pier edge & warns villagers before turning inland
  if (t < 65) {
    const p = (t - 35) / 30;
    // Run forward toward pier tip (z=-7.5) during 37..44s, then turn back & step inland (z=11.5)
    const forwardBurst = smoothstep(0.06, 0.25, p);
    const turnBack = smoothstep(0.42, 0.95, p);
    const posZ = lerp(2.5, -6.8, forwardBurst) + turnBack * 18.0;
    const lookSeaToInland = smoothstep(0.45, 0.72, p);
    return {
      posX: lerp(-1.6, 0.0, turnBack),
      posY: 2.0 + 1.66,
      posZ,
      lookX: lerp(2.5, 0.0, turnBack),
      lookY: lerp(1.4, 2.3, lookSeaToInland),
      lookZ: lerp(-46.0, 26.0, lookSeaToInland),
      headBobAmp: forwardBurst > 0.1 && forwardBurst < 0.9 ? 0.06 : 0.025,
      headBobFreq: 7.5,
    };
  }

  // Babak 3 (65..110s): Sprint inland along coastal road, grab Go-Bag (z=23 at ~76.5s), pass jammed cars, help Nenek Tini uphill
  if (t < 110) {
    const p = (t - 65) / 45;
    const posZ = lerp(11.2, 73.5, smoothstep(0.0, 1.0, p));
    const goBagDetour = Math.sin(smoothstep(0.14, 0.34, p) * Math.PI) * 1.45;
    const posX = lerp(0.0, 0.5, p) + goBagDetour;
    const groundY = groundHeightAt(posX, posZ);
    const glanceBack = smoothstep(0.9, 1.0, p);

    return {
      posX,
      posY: groundY + 1.65,
      posZ,
      lookX: lerp(posX * 0.4, -1.6, glanceBack),
      lookY: groundY + lerp(2.1, 2.9, p),
      lookZ: lerp(posZ + 18.0, posZ - 22.0, glanceBack),
      headBobAmp: p > 0.45 && p < 0.85 ? 0.065 : 0.09,
      headBobFreq: p > 0.45 && p < 0.85 ? 6.8 : 9.0,
    };
  }

  // Babak 4 (110..155s): Floor 3 balcony (+25.1m eye) watching tsunami smash coastal town, then lean at right balcony corner toward exterior stairs (x=+8.8) to pull Bima up!
  if (t < 155) {
    const p = (t - 110) / 45;
    const deckEyeY = 18.0 + 5.18 + 1.85;
    // Rescue beat around 124..139s: step to front-right balcony edge looking diagonally down open exterior stairs
    const rescueIn = smoothstep(123.5, 127.5, t);
    const rescueOut = 1 - smoothstep(137.0, 142.0, t);
    const rescueFocus = clamp(rescueIn * rescueOut, 0, 1);

    const posX = lerp(-1.2, 6.2, rescueFocus);
    const posZ = lerp(70.0, 70.2, rescueFocus);

    return {
      posX,
      posY: lerp(groundHeightAt(posX, posZ) + 2.4, deckEyeY, smoothstep(0.0, 0.08, p)) - rescueFocus * 0.22,
      posZ,
      lookX: lerp(lerp(-2.5, 2.0, Math.sin(p * Math.PI)), 8.7, rescueFocus),
      lookY: lerp(4.2, 18.0 + 4.3, rescueFocus),
      lookZ: lerp(lerp(-22.0, 10.0, p), 68.5, rescueFocus),
      headBobAmp: 0.008,
      headBobFreq: 1.5,
    };
  }

  // Babak 5 (155..195s): Dusk isolation on floor 3 deck, kneeling near Bima for first aid & foil blanket
  if (t < 195) {
    const p = (t - 155) / 40;
    const deckFloorY = 18.0 + 5.18;
    const kneel = Math.sin(smoothstep(0.1, 0.85, p) * Math.PI);
    return {
      posX: lerp(2.0, 1.3, p),
      posY: deckFloorY + lerp(1.72, 1.18, kneel * 0.6),
      posZ: lerp(72.0, 72.3, p),
      lookX: lerp(2.6, 2.5, p),
      lookY: deckFloorY + 0.72,
      lookZ: 74.8,
      headBobAmp: 0.005,
      headBobFreq: 1.2,
    };
  }

  // Babak 6 (195..245s): Dark night seated in circle with survivors, flashlight shining on water bottles & biscuits
  if (t < 245) {
    const p = (t - 195) / 50;
    const deckFloorY = 18.0 + 5.18;
    return {
      posX: lerp(0.8, 0.2, p),
      posY: deckFloorY + 1.22,
      posZ: lerp(71.9, 72.2, p),
      lookX: lerp(0.9, -0.8, Math.sin(p * Math.PI * 0.85)),
      lookY: deckFloorY + 0.78,
      lookZ: 74.8,
      headBobAmp: 0.004,
      headBobFreq: 1.0,
    };
  }

  // Babak 7 (245..275s): Dawn fog on balcony railing, tuning portable radio, blowing whistle & waving signal cloth
  if (t < 275) {
    const p = (t - 245) / 30;
    const deckFloorY = 18.0 + 5.18;
    return {
      posX: lerp(-0.5, 0.8, p),
      posY: deckFloorY + lerp(1.42, 1.78, smoothstep(0.25, 0.55, p)),
      posZ: lerp(71.2, 70.1, smoothstep(0.2, 0.5, p)),
      lookX: lerp(0.5, -4.0, p),
      lookY: lerp(deckFloorY + 0.9, 10.5, smoothstep(0.45, 0.9, p)),
      lookZ: lerp(70.5, -18.0, smoothstep(0.3, 0.85, p)),
      headBobAmp: 0.008,
      headBobFreq: 1.6,
    };
  }

  // Babak 8 (275..300s): Morning SAR Helicopter & Rubber Boat arriving at Floor 2 balcony, boarding last
  const p = (t - 275) / 25;
  const deckFloorY = 18.0 + 5.18;
  const moveToBoat = smoothstep(0.48, 0.92, p);
  return {
    posX: lerp(0.8, -1.5, moveToBoat),
    posY: lerp(deckFloorY + 1.78, 18.0 + 3.4, moveToBoat),
    posZ: lerp(70.1, 66.2, moveToBoat),
    lookX: lerp(-4.0, -2.0, p),
    lookY: lerp(18.0 + 7.5, 18.0 + 3.2, smoothstep(0.15, 0.75, p)),
    lookZ: lerp(-12.0, 52.0, smoothstep(0.2, 0.8, p)),
    headBobAmp: moveToBoat > 0.1 && moveToBoat < 0.9 ? 0.03 : 0.006,
    headBobFreq: 4.5,
  };
}

export function computeOceanState(time: number): OceanState {
  const t = clamp(time, 0, TOTAL_DURATION);

  // Recede happens in Babak 2 (35..65s) and peaks around 52..62s
  const recedeIn = smoothstep(35.0, 46.0, t);
  const recedeOut = 1 - smoothstep(63.5, 74.0, t);
  const recedeFactor = clamp(recedeIn * recedeOut, 0, 1);

  // Tsunami surge builds during Babak 3 (70..110s), wave 1 hits at 112s, wave 2 hits at 136s
  const surgeBuild = smoothstep(70.0, 112.0, t);
  const surgeImpact = smoothstep(112.0, 138.0, t);
  // Flood stays high during Babak 5 (155..195s) & Babak 6 (195..245s), partially recedes in Babak 7-8 (245..300s)
  const postFloodDrain = 1 - smoothstep(245.0, 295.0, t) * 0.38;

  const surgeProgress = clamp(surgeBuild * 0.65 + surgeImpact * 0.35, 0, 1);

  // Wave front moves from deep sea (-125) to shoreline (-8 at ~112s) and coastal village (+56 by 142s)
  const waveFrontZ = lerp(-125, 56, surgeProgress);

  // Two-wave crest height envelope (first wave at 114s, higher second wave at 137s)
  const wave1 = smoothstep(82.0, 114.0, t) * (1 - smoothstep(120.0, 131.0, t) * 0.35);
  const wave2 = smoothstep(128.0, 138.0, t) * (1 - smoothstep(144.0, 158.0, t) * 0.72);
  const waveWallHeight = 1.2 + Math.max(wave1 * 12.2, wave2 * 14.8) * (1 - smoothstep(155.0, 175.0, t) * 0.65);

  // Sea level drops -2.6m during drawdown, rises up to +13.5m around lower town & ground/2nd floor of shelter (+18m + 1m = +19m near shelter? Wait: shelter is at +18m terrain! So flood level in town is +9.5m..+13.5m, and near Babak 8 rubber boat docks at 2nd floor around +20.2m water near shelter base or terrain!)
  // Wait: terrain at shelter z=76 is +18.0m; lower road is +2.0..+12.0m. Raising ocean plane to +19.2m in Babak 4-7 puts water cleanly lapping floor 1-2 of the +18m shelter while floor 3 (+23.2m) stays dry & safe!
  const floodRise =
    lerp(0.0, 11.5, smoothstep(106.0, 126.0, t)) +
    lerp(0.0, 8.2, smoothstep(130.0, 146.0, t));

  const baseSeaLevel = lerp(0.0, -2.6, recedeFactor) + floodRise * postFloodDrain;

  const turbulence = clamp(
    0.15 +
      smoothstep(35, 62, t) * 0.25 +
      smoothstep(80, 138, t) * 0.6 -
      smoothstep(160, 220, t) * 0.35 -
      smoothstep(245, 290, t) * 0.25,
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
  if (time < 0.8 || time > 33.0) return 0;
  const rampUp = smoothstep(0.8, 2.5, time);
  const rampDown = 1 - smoothstep(22.0, 33.0, time);
  const pulse = 0.72 + 0.28 * Math.sin(time * 2.5);
  return clamp(rampUp * rampDown * pulse, 0, 1);
}

export function computeSfxDuckGain(isVoiceSpeaking: boolean, baseSfxVolume: number): number {
  const vol = clamp(baseSfxVolume, 0, 1);
  return isVoiceSpeaking ? vol * 0.36 : vol;
}

export type HandRigMode =
  | 'crouchShield'
  | 'alertIdle'
  | 'waveWarn'
  | 'sprintPump'
  | 'goBagReach'
  | 'helpHold'
  | 'rescuePull'
  | 'firstAid'
  | 'flashlightHold'
  | 'signalWave'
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

  // Babak 1 (0..35s): Shield head during earthquake (2.2..12s), then alert idle
  if (t < 35) {
    const shieldIn = smoothstep(2.0, 3.2, t);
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

  // Babak 2 (35..65s): Wave warning arm gesture (38..47s) telling villagers not to descend
  if (t < 65) {
    const waveIn = smoothstep(37.5, 39.0, t);
    const waveOut = 1 - smoothstep(46.5, 48.5, t);
    const wave = clamp(waveIn * waveOut, 0, 1);
    const waveSwing = Math.sin(elapsedReal * 7.5) * 0.16 * wave;
    return {
      mode: wave > 0.2 ? 'waveWarn' : 'alertIdle',
      leftPos: [-0.24, -0.24, -0.43],
      leftRot: [-0.2, 0.16, 0.1],
      rightPos: [
        lerp(0.24, 0.18, wave) + waveSwing * 0.25,
        lerp(-0.24, -0.03, wave),
        lerp(-0.43, -0.46, wave),
      ],
      rightRot: [lerp(-0.2, 0.62, wave), lerp(-0.16, -0.2, wave), waveSwing],
    };
  }

  // Babak 3 (65..110s): Sprint arm pump + Go-Bag grab (~76.5s) + steadying Nenek Tini (86..106s)
  if (t < 110) {
    const stride = elapsedReal * 9.0;
    const pumpL = Math.sin(stride);
    const pumpR = Math.sin(stride + Math.PI);

    const reachIn = smoothstep(75.0, 76.2, t);
    const reachOut = 1 - smoothstep(76.6, 77.8, t);
    const goBagReach = clamp(reachIn * reachOut, 0, 1);

    const helpIn = smoothstep(85.5, 87.5, t);
    const helpOut = 1 - smoothstep(106.0, 109.0, t);
    const helpHold = clamp(helpIn * helpOut, 0, 1);

    const baseLeftX = -0.22 - pumpL * 0.025 * (1 - helpHold * 0.6);
    const baseLeftY = -0.19 + pumpL * 0.06 * (1 - helpHold * 0.6);
    const baseLeftZ = -0.38 - pumpL * 0.08 * (1 - helpHold * 0.6);

    return {
      mode: goBagReach > 0.15 ? 'goBagReach' : helpHold > 0.25 ? 'helpHold' : 'sprintPump',
      leftPos: [
        lerp(lerp(baseLeftX, -0.13, goBagReach), -0.16, helpHold),
        lerp(lerp(baseLeftY, -0.09, goBagReach), -0.14, helpHold),
        lerp(lerp(baseLeftZ, -0.56, goBagReach), -0.52, helpHold),
      ],
      leftRot: [
        lerp(0.38 + pumpL * 0.34, 0.72, Math.max(goBagReach, helpHold * 0.6)),
        0.14,
        0.08,
      ],
      rightPos: [0.22 + pumpR * 0.025, -0.19 + pumpR * 0.06, -0.38 - pumpR * 0.08],
      rightRot: [0.38 + pumpR * 0.34, -0.14, -0.08],
    };
  }

  // Babak 4 (110..155s): Rail brace + extending both hands forward to pull Bima up (126..136s)
  if (t < 155) {
    const pullIn = smoothstep(126.0, 129.0, t);
    const pullOut = 1 - smoothstep(135.5, 139.0, t);
    const pull = clamp(pullIn * pullOut, 0, 1);
    const heave = Math.sin(elapsedReal * 4.5) * 0.015 * pull;
    return {
      mode: pull > 0.2 ? 'rescuePull' : 'railBrace',
      leftPos: [lerp(-0.23, -0.17, pull), lerp(-0.21, -0.19, pull) + heave, lerp(-0.45, -0.58, pull)],
      leftRot: [lerp(-0.18, 0.18, pull), lerp(0.08, -0.12, pull), 0.04],
      rightPos: [lerp(0.23, 0.17, pull), lerp(-0.21, -0.19, pull) + heave, lerp(-0.45, -0.58, pull)],
      rightRot: [lerp(-0.18, 0.18, pull), lerp(-0.08, 0.12, pull), -0.04],
    };
  }

  // Babak 5 (155..195s): First-aid treatment hands reaching toward Bima
  if (t < 195) {
    const work = Math.sin(elapsedReal * 3.0) * 0.03;
    return {
      mode: 'firstAid',
      leftPos: [-0.18, -0.18 + work, -0.52],
      leftRot: [0.35, 0.15, 0.08],
      rightPos: [0.16, -0.16 - work, -0.54],
      rightRot: [0.42, -0.2, -0.1],
    };
  }

  // Babak 6 (195..245s): Holding emergency flashlight in right hand
  if (t < 245) {
    const sway = Math.sin(elapsedReal * 1.6) * 0.01;
    return {
      mode: 'flashlightHold',
      leftPos: [-0.22, -0.25, -0.43],
      leftRot: [-0.2, 0.12, 0.08],
      rightPos: [0.19, -0.15 + sway, -0.48],
      rightRot: [0.18, -0.12, -0.05],
    };
  }

  // Babak 7 (245..275s): Holding radio & waving signal cloth/jacket toward sky
  if (t < 275) {
    const wavePhase = smoothstep(258.0, 263.0, t);
    const waveMotion = Math.sin(elapsedReal * 6.0) * 0.18 * wavePhase;
    return {
      mode: wavePhase > 0.2 ? 'signalWave' : 'alertIdle',
      leftPos: [-0.2, -0.16, -0.45],
      leftRot: [0.35, 0.2, 0.05],
      rightPos: [0.22 + waveMotion * 0.3, lerp(-0.18, 0.02, wavePhase), -0.44],
      rightRot: [lerp(0.25, 0.78, wavePhase), -0.1, waveMotion],
    };
  }

  // Babak 8 (275..300s): Steady rail brace / SAR wave
  const breath = Math.sin(elapsedReal * 1.6) * 0.006;
  return {
    mode: 'railBrace',
    leftPos: [-0.23, -0.21 + breath, -0.45],
    leftRot: [-0.18, 0.08, 0.04],
    rightPos: [0.23, -0.21 + breath, -0.45],
    rightRot: [-0.18, -0.08, -0.04],
  };
}

export function getSimulationSnapshot(time: number): SimulationSnapshot {
  const t = clamp(time, 0, TOTAL_DURATION);
  const chapter = getChapterAtTime(t);
  const subtitle = getSubtitleAtTime(t);
  const pose = computePovPose(t);
  const groundElev = groundHeightAt(pose.posX, pose.posZ);
  const elevationMeters =
    t >= 110 && t < 292
      ? 18.0
      : t >= 292
        ? Math.round(lerp(18.0, 20.5, (t - 292) / 8) * 10) / 10
        : Math.round(Math.max(2.0, groundElev) * 10) / 10;

  const quakeIntensity = computeQuakeIntensity(t);
  const sparksActive = t >= 2.0 && t <= 12.8;
  const sirenActive = t >= 15.0 && t <= 108.0;
  const flashlightOn = t >= 195.0 && t < 245.0;
  const radioCleared = t >= 256.0;
  const whistleActive = t >= 261.5 && t <= 269.0;
  const sarProgress = t >= 275.0 ? clamp((t - 275.0) / 22.0, 0, 1) : 0;
  const closingFade = t >= 296.0 ? clamp((t - 296.0) / 4.0, 0, 1) : 0;

  const cameraMode: CameraMode =
    t >= 12.5 && t < 24.5
      ? 'cutscene_pos_pantau'
      : t >= 277.0 && t < 284.0
        ? 'cutscene_sar'
        : 'pov';

  const slowMotionFactor = t >= 130.0 && t <= 134.0 ? 0.45 : 1.0;

  const lightingMood: LightingMood =
    t < 35
      ? 'day'
      : t < 155
        ? 'storm'
        : t < 195
          ? 'dusk'
          : t < 245
            ? 'night'
            : t < 275
              ? 'dawn'
              : 'morning';

  const statusText =
    radioCleared
      ? 'STATUS BAHAYA DICABUT'
      : t >= 110
        ? 'ZONA EVAKUASI SEMENTARA'
        : t >= 65
          ? 'EVAKUASI KE KETINGGIAN'
          : 'BAHAYA TSUNAMI';

  const statusTone: StatusTone =
    radioCleared
      ? 'safe'
      : t >= 110
        ? 'warning'
        : 'critical';

  const phoneSignal: SimulationSnapshot['phoneSignal'] =
    t < 2.0
      ? '4G AKTIF'
      : t < 155
        ? 'NO SERVICE'
        : t < 245
          ? 'KOMUNIKASI LUMPUH'
          : t < 275
            ? 'RADIO DARURAT'
            : 'TIM SAR AKTIF';

  const ocean = computeOceanState(t);
  const activeDecision = getActiveDecisionAtTime(t);
  const runSpeedFactor =
    (t >= 37 && t < 44) || (t >= 65 && t < 110) ? 1 : 0;
  const heartbeatBpm =
    t >= 65 && t < 142
      ? 134
      : t >= 35 && t < 65
        ? 112
        : t >= 1 && t < 35
          ? 106
          : t >= 155 && t < 245
            ? 84
            : 74;
  const goBagCollected = t >= 76.5;

  return {
    time: t,
    duration: TOTAL_DURATION,
    progress: t / TOTAL_DURATION,
    chapter,
    subtitle,
    elevationMeters,
    statusText,
    statusTone,
    phoneSignal,
    lightingMood,
    cameraMode,
    slowMotionFactor,
    quakeIntensity,
    sparksActive,
    sirenActive,
    flashlightOn,
    radioCleared,
    whistleActive,
    sarProgress,
    closingFade,
    heartbeatBpm,
    runSpeedFactor,
    ocean,
    activeDecision,
    goBagCollected,
  };
}
