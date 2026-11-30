import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFileName,
  computeOverlayLayout,
  encodeWavFromChannels,
  getExportPreset,
  getExportTimeRange,
  packFallbackExportPayload,
  unpackFallbackExportPayload,
  wrapTextLines,
} from './exportConfig';

test('getExportTimeRange resolves full 300s simulation and individual chapters (1-8) accurately', () => {
  const full = getExportTimeRange('full');
  assert.equal(full.startTime, 0);
  assert.equal(full.endTime, 300);
  assert.equal(full.duration, 300);

  const ch3 = getExportTimeRange(3);
  assert.equal(ch3.startTime, 65);
  assert.equal(ch3.endTime, 110);
  assert.equal(ch3.duration, 45);

  const ch8 = getExportTimeRange(8);
  assert.equal(ch8.startTime, 275);
  assert.equal(ch8.endTime, 300);
  assert.equal(ch8.duration, 25);
});

test('buildExportFileName formats vertical 1080x1920, Full HD 1920x1080, and fps tags cleanly', () => {
  assert.equal(
    buildExportFileName('full', 'vertical-1080x1920'),
    'siaga-tsunami-penuh-1080x1920.mp4'
  );
  assert.equal(
    buildExportFileName(8, 'landscape-1920x1080', 24),
    'siaga-tsunami-babak-8-1920x1080-24fps.mp4'
  );
  assert.equal(
    buildExportFileName(2, 'landscape-1280x720', 30),
    'siaga-tsunami-babak-2-1280x720-30fps.mp4'
  );
  assert.equal(getExportPreset('vertical-1080x1920').width, 1080);
  assert.equal(getExportPreset('vertical-1080x1920').height, 1920);
  assert.equal(getExportPreset('landscape-1920x1080').width, 1920);
  assert.equal(getExportPreset('landscape-1920x1080').height, 1080);
});

test('computeOverlayLayout respects Reels/TikTok vertical safe zones without overlaps', () => {
  const layout = computeOverlayLayout(1080, 1920);
  assert.equal(layout.isVertical, true);
  assert.ok(layout.topCard.y >= 100, 'top card must sit below Reels/TikTok top safe zone');
  assert.ok(layout.decisionCard.y > layout.topCard.y + 200);
  assert.ok(layout.subtitleCard.y > layout.decisionCard.y);
  assert.ok(layout.subtitleCard.y < 1650, 'subtitle card must stay above bottom UI safe zone');
});

test('wrapTextLines wraps long Indonesian sentences within character bounds', () => {
  const lines = wrapTextLines(
    'Waspada! Air laut surut drastis secara tiba-tiba dan sirine peringatan tsunami berbunyi.',
    35
  );
  assert.ok(lines.length >= 2);
  for (const line of lines) {
    assert.ok(line.length <= 40);
  }
});

test('encodeWavFromChannels generates valid RIFF WAVE header and PCM samples', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1]);
  const right = new Float32Array([0, -0.5, 0.5, -1]);
  const wav = encodeWavFromChannels([left, right], 44100);
  const view = new DataView(wav);
  assert.equal(wav.byteLength, 44 + 4 * 2 * 2);
  assert.equal(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)), 'RIFF');
  assert.equal(String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11)), 'WAVE');
  assert.equal(view.getUint32(24, true), 44100);
});

test('packFallbackExportPayload and unpackFallbackExportPayload round-trip cleanly', () => {
  const video = new Uint8Array([1, 2, 3, 4, 5]);
  const wav = new Uint8Array([9, 8, 7]);
  const packed = packFallbackExportPayload(video, wav);
  const unpacked = unpackFallbackExportPayload(packed);
  assert.deepEqual(Array.from(unpacked.videoBytes), [1, 2, 3, 4, 5]);
  assert.deepEqual(Array.from(unpacked.wavBytes ?? []), [9, 8, 7]);
});
