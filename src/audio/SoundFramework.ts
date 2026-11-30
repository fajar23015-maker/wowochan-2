import { computeSfxDuckGain, type SimulationSnapshot } from '../simulation/timeline';

export class SoundFramework {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;

  // Continuous sound sources
  private noiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private quakeSource: AudioBufferSourceNode | null = null;
  private quakeFilter: BiquadFilterNode | null = null;
  private quakeGain: GainNode | null = null;
  private quakeSubOsc: OscillatorNode | null = null;
  private quakeSubGain: GainNode | null = null;

  private oceanSource: AudioBufferSourceNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private oceanGain: GainNode | null = null;

  private sirenOscA: OscillatorNode | null = null;
  private sirenOscB: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private rotorSource: AudioBufferSourceNode | null = null;
  private rotorGain: GainNode | null = null;

  private muted = false;
  private baseVolume = 0.72;
  private voiceSpeaking = false;
  private initialized = false;
  private lastStepTime = 0;
  private lastHeartTime = 0;
  private lastRattleTime = 0;
  private lastSparkTime = 0;
  private lastHornTime = 0;
  private lastWhistleTime = 0;

  public async init(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore autoplay restriction errors until next user gesture
      }
    }
    if (this.initialized) return;

    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 1;
    this.masterGain.connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = computeSfxDuckGain(this.voiceSpeaking, this.baseVolume);
    this.sfxBus.connect(this.masterGain);

    // Precompute 3-second brown/pinkish noise buffer + white noise buffer
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    const whiteBuf = ctx.createBuffer(1, sampleRate * 1.5, sampleRate);
    const whiteData = whiteBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (i < whiteData.length) whiteData[i] = white;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 3.2;
    }
    this.noiseBuffer = buffer;
    this.whiteNoiseBuffer = whiteBuf;

    // 1. Earthquake rumble layer
    this.quakeSource = ctx.createBufferSource();
    this.quakeSource.buffer = buffer;
    this.quakeSource.loop = true;
    this.quakeFilter = ctx.createBiquadFilter();
    this.quakeFilter.type = 'lowpass';
    this.quakeFilter.frequency.value = 110;
    this.quakeGain = ctx.createGain();
    this.quakeGain.gain.value = 0;
    this.quakeSource.connect(this.quakeFilter);
    this.quakeFilter.connect(this.quakeGain);
    this.quakeGain.connect(this.sfxBus);
    this.quakeSource.start();

    this.quakeSubOsc = ctx.createOscillator();
    this.quakeSubOsc.type = 'triangle';
    this.quakeSubOsc.frequency.value = 42;
    this.quakeSubGain = ctx.createGain();
    this.quakeSubGain.gain.value = 0;
    this.quakeSubOsc.connect(this.quakeSubGain);
    this.quakeSubGain.connect(this.sfxBus);
    this.quakeSubOsc.start();

    // 2. Ocean surf & tsunami wall roar layer
    this.oceanSource = ctx.createBufferSource();
    this.oceanSource.buffer = buffer;
    this.oceanSource.loop = true;
    this.oceanFilter = ctx.createBiquadFilter();
    this.oceanFilter.type = 'bandpass';
    this.oceanFilter.frequency.value = 320;
    this.oceanFilter.Q.value = 0.7;
    this.oceanGain = ctx.createGain();
    this.oceanGain.gain.value = 0.08;
    this.oceanSource.connect(this.oceanFilter);
    this.oceanFilter.connect(this.oceanGain);
    this.oceanGain.connect(this.sfxBus);
    this.oceanSource.start();

    // 3. Tsunami Early Warning Siren layer
    this.sirenOscA = ctx.createOscillator();
    this.sirenOscB = ctx.createOscillator();
    this.sirenOscA.type = 'sawtooth';
    this.sirenOscB.type = 'triangle';
    this.sirenOscA.frequency.value = 540;
    this.sirenOscB.frequency.value = 544;

    const sirenFilter = ctx.createBiquadFilter();
    sirenFilter.type = 'bandpass';
    sirenFilter.frequency.value = 780;
    sirenFilter.Q.value = 1.4;

    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0;

    this.sirenOscA.connect(sirenFilter);
    this.sirenOscB.connect(sirenFilter);
    sirenFilter.connect(this.sirenGain);
    this.sirenGain.connect(this.sfxBus);
    this.sirenOscA.start();
    this.sirenOscB.start();

    // 4. SAR Helicopter rotor pulse layer
    this.rotorSource = ctx.createBufferSource();
    this.rotorSource.buffer = buffer;
    this.rotorSource.loop = true;
    const rotorFilter = ctx.createBiquadFilter();
    rotorFilter.type = 'lowpass';
    rotorFilter.frequency.value = 165;
    this.rotorGain = ctx.createGain();
    this.rotorGain.gain.value = 0;
    this.rotorSource.connect(rotorFilter);
    rotorFilter.connect(this.rotorGain);
    this.rotorGain.connect(this.sfxBus);
    this.rotorSource.start();

    this.initialized = true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVoiceSpeaking(speaking: boolean): void {
    this.voiceSpeaking = speaking;
    if (this.ctx && this.sfxBus) {
      const target = computeSfxDuckGain(speaking, this.baseVolume);
      this.sfxBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
    }
  }

  public silenceLoops(): void {
    if (!this.ctx || !this.initialized) return;
    const now = this.ctx.currentTime;
    this.quakeGain?.gain.setTargetAtTime(0, now, 0.08);
    this.quakeSubGain?.gain.setTargetAtTime(0, now, 0.08);
    this.oceanGain?.gain.setTargetAtTime(0, now, 0.1);
    this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
    this.rotorGain?.gain.setTargetAtTime(0, now, 0.08);
  }

  public update(snapshot: SimulationSnapshot, isPlaying: boolean): void {
    if (!this.ctx || !this.initialized) return;
    if (!isPlaying || this.muted) {
      this.silenceLoops();
      return;
    }

    const now = this.ctx.currentTime;

    // 1. Earthquake audio
    const q = snapshot.quakeIntensity;
    if (this.quakeGain && this.quakeSubGain && this.quakeFilter) {
      this.quakeGain.gain.setTargetAtTime(q * 0.68, now, 0.06);
      this.quakeSubGain.gain.setTargetAtTime(q * 0.28, now, 0.06);
      this.quakeFilter.frequency.setTargetAtTime(85 + q * 160, now, 0.08);
    }
    if (q > 0.35 && now - this.lastRattleTime > 0.45 + Math.random() * 0.45) {
      this.lastRattleTime = now;
      this.playRattleTransient(q);
    }

    // Electric spark crackle in Babak 1
    if (snapshot.sparksActive && now - this.lastSparkTime > 0.7 + Math.random() * 0.5) {
      this.lastSparkTime = now;
      this.playSparkTransient();
    }

    // 2. Ocean surf / drawdown hiss / tsunami roar / post-flood lapping
    if (this.oceanGain && this.oceanFilter) {
      const postFloodCalm = snapshot.time > 160 ? 0.45 : 1.0;
      const surgeVol =
        0.07 +
        snapshot.ocean.recedeFactor * 0.15 +
        snapshot.ocean.surgeProgress *
          0.58 *
          Math.min(1.15, snapshot.ocean.waveWallHeight / 13.5) *
          postFloodCalm;
      const targetFreq =
        snapshot.ocean.recedeFactor > 0.4
          ? 880
          : snapshot.time > 160
            ? 210
            : 260 + snapshot.ocean.turbulence * 420;
      this.oceanGain.gain.setTargetAtTime(Math.min(0.75, surgeVol), now, 0.12);
      this.oceanFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
    }

    // 3. EWS Siren
    if (this.sirenGain && this.sirenOscA && this.sirenOscB) {
      if (snapshot.sirenActive) {
        const cycle = (snapshot.time % 2.8) / 2.8;
        const sweep = 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
        const freq = 430 + sweep * 390;
        const distanceFade =
          snapshot.chapter.id === 1 ? 0.15 : snapshot.chapter.id === 2 ? 0.12 : 0.07;
        this.sirenOscA.frequency.setTargetAtTime(freq, now, 0.04);
        this.sirenOscB.frequency.setTargetAtTime(freq * 1.008, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(distanceFade, now, 0.08);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.1);
      }
    }

    // Distant traffic horns in Babak 3 jam (73..90s)
    if (snapshot.time >= 73 && snapshot.time <= 90 && now - this.lastHornTime >= 3.2) {
      this.lastHornTime = now;
      this.playTrafficHorn();
    }

    // 4. Footsteps during evacuation sprint (Babak 2 & 3)
    if (snapshot.runSpeedFactor > 0 && now - this.lastStepTime >= 0.34) {
      this.lastStepTime = now;
      this.playFootstep(snapshot.time > 70 ? 'concrete' : 'road');
    }

    // 5. Tense heartbeat during urgent chapters
    if (snapshot.heartbeatBpm >= 100) {
      const beatInterval = 60 / snapshot.heartbeatBpm;
      if (now - this.lastHeartTime >= beatInterval) {
        this.lastHeartTime = now;
        this.playHeartbeatPulse();
      }
    }

    // 6. Emergency whistle blasts in Babak 7
    if (snapshot.whistleActive && now - this.lastWhistleTime >= 1.55) {
      this.lastWhistleTime = now;
      this.playRescueWhistle();
    }

    // 7. SAR Helicopter rotor chop in Babak 8
    if (this.rotorGain) {
      if (snapshot.chapter.id === 8 && snapshot.time < 298) {
        const approach = Math.sin(snapshot.sarProgress * Math.PI);
        const chop = 0.45 + 0.55 * Math.abs(Math.sin(snapshot.time * 21));
        this.rotorGain.gain.setTargetAtTime(0.05 + approach * 0.34 * chop, now, 0.04);
      } else {
        this.rotorGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  private playSparkTransient(): void {
    if (!this.ctx || !this.sfxBus || !this.whiteNoiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3200 + Math.random() * 1400;
    filter.Q.value = 3.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now, Math.random() * 0.8, 0.16);
  }

  private playTrafficHorn(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    [365, 458].forEach((freq) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.06, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  private playRescueWhistle(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    [2760, 2860].forEach((freq) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  private playRattleTransient(intensity: number): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600 + Math.random() * 900;
    filter.Q.value = 3.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14 * intensity, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now, Math.random() * 1.5, 0.22);
  }

  private playFootstep(surface: 'road' | 'concrete'): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      surface === 'concrete' ? 480 + Math.random() * 120 : 340 + Math.random() * 90;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now, Math.random() * 2.0, 0.13);
  }

  private playHeartbeatPulse(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(62, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playUiTone(kind: 'pickup' | 'correct' | 'wrong' | 'safe'): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs =
      kind === 'pickup'
        ? [523.25, 659.25]
        : kind === 'correct'
          ? [587.33, 880]
          : kind === 'safe'
            ? [523.25, 659.25, 783.99]
            : [240, 185];

    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      osc.type = kind === 'wrong' ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;

      const gain = this.ctx.createGain();
      const start = now + idx * 0.08;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(kind === 'wrong' ? 0.11 : 0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public dispose(): void {
    this.silenceLoops();
    try {
      this.quakeSource?.stop();
      this.quakeSubOsc?.stop();
      this.oceanSource?.stop();
      this.sirenOscA?.stop();
      this.sirenOscB?.stop();
      this.rotorSource?.stop();
      this.ctx?.close();
    } catch {
      // Ignore audio node cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
