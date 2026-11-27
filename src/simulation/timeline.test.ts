import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTERS,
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

test('chapters resolve accurately across the full 82s timeline', () => {
  assert.equal(CHAPTERS.length, 5);
  assert.equal(getChapterAtTime(0).id, 1);
  assert.equal(getChapterAtTime(13.9).id, 1);
  assert.equal(getChapterAtTime(14.0).id, 2);
  assert.equal(getChapterAtTime(28.0).id, 3);
  assert.equal(getChapterAtTime(48.0).id, 4);
  assert.equal(getChapterAtTime(68.0).id, 5);
  assert.equal(getChapterAtTime(TOTAL_DURATION + 10).id, 5);
});

test('groundHeightAt rises safely from coastal village (+2m) to evacuation shelter (+18m)', () => {
  assert.ok(groundHeightAt(0, -30) < 0, 'seabed should be below zero');
  assert.equal(Math.round(groundHeightAt(0, 15)), 2, 'coastal road should be +2m');
  assert.equal(Math.round(groundHeightAt(0, 74)), 18, 'shelter plateau should be +18m');
});

test('POV evacuation climbs to safe +18m elevation before tsunami hits in chapter 4', () => {
  const ch1 = getSimulationSnapshot(5);
  const ch3End = getSimulationSnapshot(47.9);
  const ch4 = getSimulationSnapshot(54);
  const ch5 = getSimulationSnapshot(75);

  assert.equal(ch1.elevationMeters <= 3, true);
  assert.equal(ch3End.elevationMeters >= 17.5, true);
  assert.equal(ch4.elevationMeters >= 17.5, true);
  assert.equal(ch5.chapter.dangerLevel, 'Aman');
  assert.equal(ch5.goBagCollected, true);
});

test('ocean recedes in chapter 2 and surges inland in chapter 4', () => {
  const calm = computeOceanState(4);
  const receding = computeOceanState(23);
  const surging = computeOceanState(54);

  assert.equal(calm.recedeFactor, 0);
  assert.ok(receding.recedeFactor > 0.7, 'sea must draw back in chapter 2');
  assert.ok(receding.baseSeaLevel < -1.2, 'sea level must drop during drawdown');
  assert.ok(surging.waveFrontZ > 0, 'tsunami wave front must reach coastal zone');
  assert.ok(surging.waveWallHeight > 8, 'tsunami wall must tower during impact');
});

test('earthquake intensity peaks in chapter 1 and stops before chapter 2', () => {
  assert.equal(computeQuakeIntensity(0), 0);
  assert.ok(computeQuakeIntensity(6) > 0.4);
  assert.equal(computeQuakeIntensity(15), 0);
});

test('Indonesian subtitles and survival decisions appear at expected times', () => {
  const sub1 = getSubtitleAtTime(2.0);
  assert.ok(sub1 && sub1.text.includes('Gempa bumi'));
  const sub4 = getSubtitleAtTime(52.0);
  assert.ok(sub4 && sub4.text.includes('Gelombang'));

  const d2 = getActiveDecisionAtTime(20.0);
  assert.ok(d2);
  assert.equal(d2.options.some((o) => o.isCorrect), true);
  assert.equal(d2.options.some((o) => !o.isCorrect), true);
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

test('computeHandRigPose transitions across survival phases with finite coordinates', () => {
  assert.equal(computeHandRigPose(5.5, 5.5).mode, 'crouchShield');
  assert.equal(computeHandRigPose(20.0, 20.0).mode, 'alertIdle');
  assert.equal(computeHandRigPose(31.0, 31.0).mode, 'sprintPump');
  assert.equal(computeHandRigPose(35.8, 35.8).mode, 'goBagReach');
  assert.equal(computeHandRigPose(55.0, 55.0).mode, 'railBrace');

  for (let t = 0; t <= TOTAL_DURATION; t += 1.5) {
    const rig = computeHandRigPose(t, t);
    for (const v of [...rig.leftPos, ...rig.leftRot, ...rig.rightPos, ...rig.rightRot]) {
      assert.ok(Number.isFinite(v));
    }
  }
});
