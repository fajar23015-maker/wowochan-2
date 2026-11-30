import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIMATION_CREDITS,
  CHAPTERS,
  SUBTITLE_CUES,
  SURVIVAL_DECISIONS,
  TAS_SIAGA_CHECKLIST,
  TOTAL_DURATION,
  computeHandRigPose,
  computeOceanState,
  computePovPose,
  computeQuakeIntensity,
  computeSfxDuckGain,
  getActiveDecisionAtTime,
  getChapterAtTime,
  getSimulationSnapshot,
  getSubtitleAtTime,
  groundHeightAt,
} from './timeline';

test('chapters resolve accurately across the full 300s (8-chapter) timeline', () => {
  assert.equal(TOTAL_DURATION, 300);
  assert.equal(CHAPTERS.length, 8);
  assert.equal(getChapterAtTime(0).id, 1);
  assert.equal(getChapterAtTime(34.9).id, 1);
  assert.equal(getChapterAtTime(35.0).id, 2);
  assert.equal(getChapterAtTime(65.0).id, 3);
  assert.equal(getChapterAtTime(110.0).id, 4);
  assert.equal(getChapterAtTime(155.0).id, 5);
  assert.equal(getChapterAtTime(195.0).id, 6);
  assert.equal(getChapterAtTime(245.0).id, 7);
  assert.equal(getChapterAtTime(275.0).id, 8);
  assert.equal(getChapterAtTime(TOTAL_DURATION + 10).id, 8);
});

test('groundHeightAt rises safely from coastal village (+2m) to evacuation shelter (+18m)', () => {
  assert.ok(groundHeightAt(0, -30) < 0, 'seabed should be below zero');
  assert.equal(Math.round(groundHeightAt(0, 15)), 2, 'coastal road should be +2m');
  assert.equal(Math.round(groundHeightAt(0, 74)), 18, 'shelter plateau should be +18m');
});

test('POV evacuation climbs to safe +18m shelter and completes 8-chapter rescue arc', () => {
  const ch1 = getSimulationSnapshot(5);
  const ch1Cutscene = getSimulationSnapshot(16);
  const ch3End = getSimulationSnapshot(109.9);
  const ch4SlowMo = getSimulationSnapshot(132);
  const ch6Night = getSimulationSnapshot(210);
  const ch7Dawn = getSimulationSnapshot(265);
  const ch8Sar = getSimulationSnapshot(280);
  const ch8Fade = getSimulationSnapshot(298);

  assert.equal(ch1.elevationMeters <= 3, true);
  assert.equal(ch1Cutscene.cameraMode, 'cutscene_pos_pantau');
  assert.equal(ch1Cutscene.phoneSignal, 'NO SERVICE');
  assert.equal(ch3End.elevationMeters >= 17.5, true);
  assert.equal(ch3End.goBagCollected, true);
  assert.ok(ch4SlowMo.slowMotionFactor < 1, 'slow motion should trigger at Bima rescue moment');
  assert.equal(ch6Night.lightingMood, 'night');
  assert.equal(ch6Night.flashlightOn, true);
  assert.equal(ch7Dawn.lightingMood, 'dawn');
  assert.equal(ch7Dawn.radioCleared, true);
  assert.equal(ch7Dawn.whistleActive, true);
  assert.equal(ch8Sar.cameraMode, 'cutscene_sar');
  assert.equal(ch8Sar.lightingMood, 'morning');
  assert.equal(ch8Sar.chapter.dangerLevel, 'Aman');
  assert.ok(ch8Fade.closingFade > 0.2, 'closing fade should engage in final 4 seconds');
});

test('ocean recedes in chapter 2 and surges inland in chapter 4 with post-flood drain in chapters 7-8', () => {
  const calm = computeOceanState(4);
  const receding = computeOceanState(52);
  const surging = computeOceanState(137);
  const draining = computeOceanState(290);

  assert.equal(calm.recedeFactor, 0);
  assert.ok(receding.recedeFactor > 0.7, 'sea must draw back in chapter 2');
  assert.ok(receding.baseSeaLevel < -1.2, 'sea level must drop during drawdown');
  assert.ok(surging.waveFrontZ > 20, 'tsunami wave front must reach coastal zone');
  assert.ok(surging.waveWallHeight > 10, 'tsunami wall must tower during impact');
  assert.ok(draining.baseSeaLevel < surging.baseSeaLevel, 'flood level partially drains by morning');
});

test('earthquake intensity peaks in chapter 1 and stops before chapter 2', () => {
  assert.equal(computeQuakeIntensity(0), 0);
  assert.ok(computeQuakeIntensity(6) > 0.4);
  assert.equal(computeQuakeIntensity(35), 0);
});

test('subtitles cover all 7 character speaker roles, 3 survival decisions, and closing checklist', () => {
  const speakers = new Set(SUBTITLE_CUES.map((c) => c.speakerId));
  for (const role of [
    'narrator',
    'pak_darma',
    'raka',
    'bu_sari',
    'bima',
    'nenek_tini',
    'kapten_bagas',
  ] as const) {
    assert.ok(speakers.has(role), `speaker ${role} must appear in SUBTITLE_CUES`);
  }
  assert.equal(SUBTITLE_CUES.length, 20);
  assert.equal(SURVIVAL_DECISIONS.length, 3);
  assert.ok(TAS_SIAGA_CHECKLIST.length >= 6);
  assert.ok(ANIMATION_CREDITS.length >= 2);

  const sub1 = getSubtitleAtTime(2.0);
  assert.ok(sub1 && sub1.text.includes('Gempa bumi'));
  const subDarma = getSubtitleAtTime(15.0);
  assert.ok(subDarma && subDarma.speakerId === 'pak_darma' && subDarma.audioFx === 'megaphone');
  const subRadio = getSubtitleAtTime(250.0);
  assert.ok(subRadio && subRadio.audioFx === 'radio');

  const d2 = getActiveDecisionAtTime(52.0);
  const d3 = getActiveDecisionAtTime(98.0);
  const d6 = getActiveDecisionAtTime(235.0);
  assert.ok(d2 && d3 && d6);
  assert.equal(d6.id, 'decision-logistics');
});

test('SFX ducking lowers ambient sound when voice narration speaks', () => {
  const full = computeSfxDuckGain(false, 0.8);
  const ducked = computeSfxDuckGain(true, 0.8);
  assert.ok(ducked < full);
  assert.ok(Math.abs(full - 0.8) < 1e-6);
});

test('POV pose never produces NaN values', () => {
  for (let t = 0; t <= TOTAL_DURATION; t += 2) {
    const pose = computePovPose(t);
    assert.ok(Number.isFinite(pose.posX));
    assert.ok(Number.isFinite(pose.posY));
    assert.ok(Number.isFinite(pose.posZ));
    assert.ok(Number.isFinite(pose.lookX));
    assert.ok(Number.isFinite(pose.lookY));
    assert.ok(Number.isFinite(pose.lookZ));
  }
});

test('computeHandRigPose transitions across all 8-chapter survival modes with finite coordinates', () => {
  assert.equal(computeHandRigPose(5.5, 5.5).mode, 'crouchShield');
  assert.equal(computeHandRigPose(42.0, 42.0).mode, 'waveWarn');
  assert.equal(computeHandRigPose(70.0, 70.0).mode, 'sprintPump');
  assert.equal(computeHandRigPose(76.4, 76.4).mode, 'goBagReach');
  assert.equal(computeHandRigPose(95.0, 95.0).mode, 'helpHold');
  assert.equal(computeHandRigPose(132.0, 132.0).mode, 'rescuePull');
  assert.equal(computeHandRigPose(170.0, 170.0).mode, 'firstAid');
  assert.equal(computeHandRigPose(215.0, 215.0).mode, 'flashlightHold');
  assert.equal(computeHandRigPose(266.0, 266.0).mode, 'signalWave');

  for (let t = 0; t <= TOTAL_DURATION; t += 2) {
    const rig = computeHandRigPose(t, t);
    for (const v of [...rig.leftPos, ...rig.leftRot, ...rig.rightPos, ...rig.rightRot]) {
      assert.ok(Number.isFinite(v));
    }
  }
});
