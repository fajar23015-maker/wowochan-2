import {
  SUBTITLE_CUES,
  computeSfxDuckGain,
  getSimulationSnapshot,
  type SubtitleCue,
} from '../simulation/timeline';
import {
  getCharacterVoiceSpec,
  resolveProviderOrder,
  type GeminiVoiceName,
  type TtsProvider,
} from './ttsConfig';

export interface OfflineAudioMixParams {
  startTime: number;
  endTime: number;
  includeVoice: boolean;
  includeSfx: boolean;
  voiceName: GeminiVoiceName;
  useCharacterCast?: boolean;
  provider: TtsProvider;
  signal?: AbortSignal;
  onStatus?: (label: string) => void;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function scheduleTone(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  startAt: number,
  freqs: number[],
  gainPeak: number,
  type: OscillatorType = 'triangle',
  noteDur = 0.28
): void {
  freqs.forEach((freq, idx) => {
    const start = startAt + idx * 0.09;
    if (start < 0 || start >= ctx.length / ctx.sampleRate) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + noteDur);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + noteDur + 0.03);
  });
}

function scheduleBurstNoise(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  startAt: number,
  dur: number,
  freq: number,
  q: number,
  peakGain: number
): void {
  if (startAt < 0 || startAt >= ctx.length / ctx.sampleRate) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peakGain, startAt + Math.min(0.03, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(startAt, (startAt * 0.5) % 1.4, dur + 0.02);
}

export async function renderOfflineAudioMix(
  params: OfflineAudioMixParams
): Promise<AudioBuffer> {
  const sampleRate = 44100;
  const duration = Math.max(0.5, params.endTime - params.startTime);
  const totalSamples = Math.ceil(duration * sampleRate);
  const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

  const masterGain = offlineCtx.createGain();
  masterGain.gain.value = 0.92;
  masterGain.connect(offlineCtx.destination);

  const sfxBus = offlineCtx.createGain();
  const baseSfxVolume = 0.68;
  sfxBus.gain.setValueAtTime(baseSfxVolume, 0);
  sfxBus.connect(masterGain);

  const useCast = params.useCharacterCast ?? true;
  const voiceIntervals: { start: number; end: number }[] = [];

  // Precompute white/brown noise buffer for both radio static and environmental SFX
  const noiseLen = sampleRate * 3;
  const brownBuffer = offlineCtx.createBuffer(1, noiseLen, sampleRate);
  const brownData = brownBuffer.getChannelData(0);
  const whiteBuffer = offlineCtx.createBuffer(1, sampleRate * 1.5, sampleRate);
  const whiteData = whiteBuffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < noiseLen; i++) {
    const white = Math.sin(i * 12.9898) * 43758.5453;
    const frac = (white - Math.floor(white)) * 2 - 1;
    if (i < whiteData.length) {
      whiteData[i] = frac;
    }
    lastOut = (lastOut + 0.03 * frac) / 1.03;
    brownData[i] = lastOut * 3.2;
  }

  // 1. Fetch & schedule multi-character TTS voice narration cues
  if (params.includeVoice) {
    params.onStatus?.('Menyiapkan audio narasi multi-karakter...');
    let canFetchVoice = false;
    try {
      const statusRes = await fetch('/api/tts/status', { signal: params.signal });
      if (statusRes.ok) {
        const statusData = (await statusRes.json()) as {
          elevenlabs?: boolean;
          gemini?: boolean;
        };
        const order = resolveProviderOrder(params.provider, {
          elevenlabs: Boolean(statusData.elevenlabs),
          gemini: Boolean(statusData.gemini),
        });
        canFetchVoice = order.length > 0;
      }
    } catch {
      canFetchVoice = false;
    }

    if (canFetchVoice) {
      const overlappingCues = SUBTITLE_CUES.filter(
        (c) => c.endTime > params.startTime && c.startTime < params.endTime
      );

      const fetchAndDecodeCue = async (
        cue: SubtitleCue,
        idx: number
      ): Promise<{ cue: SubtitleCue; buffer: AudioBuffer } | null> => {
        if (params.signal?.aborted) {
          throw new DOMException('Export cancelled', 'AbortError');
        }
        params.onStatus?.(
          `Mengambil suara ${cue.speakerLabel.split('·')[0].trim()} (${idx + 1}/${overlappingCues.length})...`
        );
        try {
          const spec = getCharacterVoiceSpec(cue.speakerId);
          const ttsRes = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: params.signal,
            body: JSON.stringify({
              cueId: cue.id,
              text: cue.voiceText,
              voiceName: useCast ? spec.voiceName : params.voiceName,
              speakerRole: useCast ? cue.speakerId : undefined,
              provider: params.provider,
              style: cue.voiceStyle || spec.stylePrompt,
            }),
          });
          if (!ttsRes.ok) return null;
          const ttsJson = (await ttsRes.json()) as { audioBase64?: string };
          if (!ttsJson.audioBase64) return null;
          const decoded = await offlineCtx.decodeAudioData(
            base64ToArrayBuffer(ttsJson.audioBase64)
          );
          return { cue, buffer: decoded };
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            throw err;
          }
          return null;
        }
      };

      // Fetch in small parallel batches of 4 for faster full-film exports
      const decodedList: ({ cue: SubtitleCue; buffer: AudioBuffer } | null)[] = [];
      for (let i = 0; i < overlappingCues.length; i += 4) {
        const batch = overlappingCues.slice(i, i + 4);
        const batchResults = await Promise.all(
          batch.map((c, bIdx) => fetchAndDecodeCue(c, i + bIdx))
        );
        decodedList.push(...batchResults);
      }

      for (const item of decodedList) {
        if (!item) continue;
        const { cue, buffer: decoded } = item;
        const relStart = cue.startTime - params.startTime;
        const when = Math.max(0, relStart);
        const offset = relStart < 0 ? -relStart : 0;
        const maxAvail = duration - when;
        const playDur = Math.min(decoded.duration - offset, maxAvail);

        if (playDur > 0.05) {
          const src = offlineCtx.createBufferSource();
          src.buffer = decoded;
          const voiceGain = offlineCtx.createGain();

          if (cue.audioFx === 'megaphone' || cue.audioFx === 'radio') {
            const fxFilter = offlineCtx.createBiquadFilter();
            fxFilter.type = 'bandpass';
            fxFilter.frequency.value = cue.audioFx === 'radio' ? 1380 : 1180;
            fxFilter.Q.value = cue.audioFx === 'radio' ? 2.2 : 1.7;
            voiceGain.gain.value = 1.22;
            src.connect(fxFilter);
            fxFilter.connect(voiceGain);
            voiceGain.connect(masterGain);

            if (cue.audioFx === 'radio') {
              scheduleBurstNoise(offlineCtx, masterGain, whiteBuffer, Math.max(0, when - 0.18), 0.35, 1950, 1.4, 0.12);
              scheduleBurstNoise(offlineCtx, masterGain, whiteBuffer, Math.min(duration - 0.3, when + playDur - 0.05), 0.35, 1950, 1.4, 0.12);
            }
          } else {
            voiceGain.gain.value = 1.0;
            src.connect(voiceGain);
            voiceGain.connect(masterGain);
          }

          src.start(when, offset, playDur);
          voiceIntervals.push({ start: when, end: when + playDur });
        }
      }
    }
  }

  // Schedule smooth SFX ducking around voice narration intervals
  voiceIntervals.sort((a, b) => a.start - b.start);
  for (const iv of voiceIntervals) {
    const ducked = computeSfxDuckGain(true, baseSfxVolume);
    sfxBus.gain.setValueAtTime(baseSfxVolume, Math.max(0, iv.start - 0.12));
    sfxBus.gain.linearRampToValueAtTime(ducked, Math.max(0, iv.start));
    sfxBus.gain.setValueAtTime(ducked, Math.max(0, iv.end - 0.05));
    sfxBus.gain.linearRampToValueAtTime(baseSfxVolume, Math.min(duration, iv.end + 0.18));
  }

  // 2. Synthesize procedural environmental SFX aligned with all 8 chapters (300s)
  if (params.includeSfx) {
    params.onStatus?.('Meramu efek suara sinematik 8 babak...');

    // Earthquake rumble layer
    const quakeSrc = offlineCtx.createBufferSource();
    quakeSrc.buffer = brownBuffer;
    quakeSrc.loop = true;
    const quakeFilter = offlineCtx.createBiquadFilter();
    quakeFilter.type = 'lowpass';
    const quakeGain = offlineCtx.createGain();
    quakeGain.gain.setValueAtTime(0, 0);
    quakeSrc.connect(quakeFilter);
    quakeFilter.connect(quakeGain);
    quakeGain.connect(sfxBus);
    quakeSrc.start(0);
    quakeSrc.stop(duration);

    const quakeSub = offlineCtx.createOscillator();
    quakeSub.type = 'triangle';
    quakeSub.frequency.value = 42;
    const quakeSubGain = offlineCtx.createGain();
    quakeSubGain.gain.setValueAtTime(0, 0);
    quakeSub.connect(quakeSubGain);
    quakeSubGain.connect(sfxBus);
    quakeSub.start(0);
    quakeSub.stop(duration);

    // Ocean surge / tsunami roar layer
    const oceanSrc = offlineCtx.createBufferSource();
    oceanSrc.buffer = brownBuffer;
    oceanSrc.loop = true;
    const oceanFilter = offlineCtx.createBiquadFilter();
    oceanFilter.type = 'bandpass';
    oceanFilter.Q.value = 0.7;
    const oceanGain = offlineCtx.createGain();
    oceanGain.gain.setValueAtTime(0.08, 0);
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(sfxBus);
    oceanSrc.start(0);
    oceanSrc.stop(duration);

    // EWS Siren layer
    const sirenA = offlineCtx.createOscillator();
    const sirenB = offlineCtx.createOscillator();
    sirenA.type = 'sawtooth';
    sirenB.type = 'triangle';
    const sirenFilter = offlineCtx.createBiquadFilter();
    sirenFilter.type = 'bandpass';
    sirenFilter.frequency.value = 780;
    sirenFilter.Q.value = 1.4;
    const sirenGain = offlineCtx.createGain();
    sirenGain.gain.setValueAtTime(0, 0);
    sirenA.connect(sirenFilter);
    sirenB.connect(sirenFilter);
    sirenFilter.connect(sirenGain);
    sirenGain.connect(sfxBus);
    sirenA.start(0);
    sirenB.start(0);
    sirenA.stop(duration);
    sirenB.stop(duration);

    // SAR Helicopter rotor pulse layer (Chapter 8)
    const rotorSrc = offlineCtx.createBufferSource();
    rotorSrc.buffer = brownBuffer;
    rotorSrc.loop = true;
    const rotorFilter = offlineCtx.createBiquadFilter();
    rotorFilter.type = 'lowpass';
    rotorFilter.frequency.value = 165;
    const rotorGain = offlineCtx.createGain();
    rotorGain.gain.setValueAtTime(0, 0);
    rotorSrc.connect(rotorFilter);
    rotorFilter.connect(rotorGain);
    rotorGain.connect(sfxBus);
    rotorSrc.start(0);
    rotorSrc.stop(duration);

    const stepSec = 0.1;
    let lastStep = -1;
    let lastHeart = -1;
    let lastSpark = -1;
    let lastHorn = -1;
    let lastWhistle = -1;

    for (let relT = 0; relT <= duration; relT += stepSec) {
      const simT = params.startTime + relT;
      const snap = getSimulationSnapshot(simT);

      const q = snap.quakeIntensity;
      quakeGain.gain.setValueAtTime(q * 0.65, relT);
      quakeSubGain.gain.setValueAtTime(q * 0.25, relT);
      quakeFilter.frequency.setValueAtTime(85 + q * 160, relT);

      // Electric sparks crackle in Babak 1 (2..12.8s)
      if (snap.sparksActive && relT - lastSpark >= 0.65) {
        lastSpark = relT;
        scheduleBurstNoise(offlineCtx, sfxBus, whiteBuffer, relT, 0.14, 3400, 3.2, 0.16);
      }

      const surgeVol = Math.min(
        0.72,
        0.06 +
          snap.ocean.recedeFactor * 0.15 +
          snap.ocean.surgeProgress * 0.56 * Math.min(1.15, snap.ocean.waveWallHeight / 13.5) * (simT > 160 ? 0.45 : 1.0)
      );
      const oceanFreq =
        snap.ocean.recedeFactor > 0.4
          ? 880
          : simT > 160
            ? 210
            : 260 + snap.ocean.turbulence * 420;
      oceanGain.gain.setValueAtTime(surgeVol, relT);
      oceanFilter.frequency.setValueAtTime(oceanFreq, relT);

      if (snap.sirenActive) {
        const cycle = (simT % 2.8) / 2.8;
        const sweep = 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
        const freq = 430 + sweep * 390;
        const distanceFade = snap.chapter.id === 1 ? 0.15 : snap.chapter.id === 2 ? 0.12 : 0.07;
        sirenA.frequency.setValueAtTime(freq, relT);
        sirenB.frequency.setValueAtTime(freq * 1.008, relT);
        sirenGain.gain.setValueAtTime(distanceFade, relT);
      } else {
        sirenGain.gain.setValueAtTime(0, relT);
      }

      // Traffic horns during Babak 3 jam (73..90s)
      if (simT >= 73 && simT <= 90 && relT - lastHorn >= 3.2) {
        lastHorn = relT;
        scheduleTone(offlineCtx, sfxBus, relT, [365, 458], 0.08, 'sawtooth', 0.34);
      }

      // Footsteps during Chapter 2/3 run
      if (snap.runSpeedFactor > 0 && relT - lastStep >= 0.34) {
        lastStep = relT;
        scheduleBurstNoise(offlineCtx, sfxBus, brownBuffer, relT, 0.11, simT > 70 ? 480 : 350, 1.6, 0.15);
      }

      // Tense heartbeat in Chapters 2-4
      if (snap.heartbeatBpm >= 100 && relT - lastHeart >= 60 / snap.heartbeatBpm) {
        lastHeart = relT;
        const hOsc = offlineCtx.createOscillator();
        hOsc.type = 'sine';
        hOsc.frequency.setValueAtTime(62, relT);
        hOsc.frequency.exponentialRampToValueAtTime(34, relT + 0.14);
        const hGain = offlineCtx.createGain();
        hGain.gain.setValueAtTime(0.001, relT);
        hGain.gain.exponentialRampToValueAtTime(0.13, relT + 0.02);
        hGain.gain.exponentialRampToValueAtTime(0.001, relT + 0.16);
        hOsc.connect(hGain);
        hGain.connect(sfxBus);
        hOsc.start(relT);
        hOsc.stop(Math.min(duration, relT + 0.18));
      }

      // Emergency whistle blasts in Chapter 7 (261.5..269s)
      if (snap.whistleActive && relT - lastWhistle >= 1.6) {
        lastWhistle = relT;
        scheduleTone(offlineCtx, sfxBus, relT, [2780, 2860], 0.09, 'sine', 0.45);
      }

      // SAR Helicopter rotor blade modulation in Chapter 8 (275..298s)
      if (simT >= 275 && simT <= 298) {
        const approach = Math.sin(((simT - 275) / 23) * Math.PI);
        const chop = 0.45 + 0.55 * Math.abs(Math.sin(simT * 21));
        rotorGain.gain.setValueAtTime(0.04 + approach * 0.32 * chop, relT);
      } else {
        rotorGain.gain.setValueAtTime(0, relT);
      }
    }

    // Milestone chimes & uplifting finale chord
    if (params.startTime <= 76.5 && params.endTime >= 76.5) {
      scheduleTone(offlineCtx, sfxBus, 76.5 - params.startTime, [523.25, 659.25], 0.14);
    }
    if (params.startTime <= 112.0 && params.endTime >= 112.0) {
      scheduleTone(offlineCtx, sfxBus, 112.0 - params.startTime, [523.25, 659.25, 783.99], 0.14);
    }
    if (params.startTime <= 286.0 && params.endTime >= 292.0) {
      scheduleTone(
        offlineCtx,
        sfxBus,
        Math.max(0, 287.5 - params.startTime),
        [261.63, 329.63, 392.0, 523.25],
        0.1,
        'sine',
        1.6
      );
    }
  }

  return offlineCtx.startRendering();
}
