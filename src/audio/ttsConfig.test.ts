import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_VOICE_CAST,
  CHARACTER_VOICE_LIST,
  computeElevenLabsVoiceSettings,
  getAudioFileExtension,
  getCharacterVoiceSpec,
  getElevenLabsVoiceId,
  normalizeSpeakerRole,
  normalizeTtsProvider,
  normalizeVoiceName,
  resolveProviderOrder,
} from './ttsConfig';

test('normalizeVoiceName, normalizeTtsProvider, and normalizeSpeakerRole safely fallback on invalid input', () => {
  assert.equal(normalizeVoiceName('Kore'), 'Kore');
  assert.equal(normalizeVoiceName('../etc/passwd'), 'Charon');
  assert.equal(normalizeTtsProvider('elevenlabs'), 'elevenlabs');
  assert.equal(normalizeTtsProvider('unknown'), 'auto');
  assert.equal(normalizeSpeakerRole('bu_sari'), 'bu_sari');
  assert.equal(normalizeSpeakerRole('kapten_bagas'), 'kapten_bagas');
  assert.equal(normalizeSpeakerRole('../invalid'), null);
});

test('CHARACTER_VOICE_CAST defines 7 distinct character voice roles', () => {
  assert.equal(CHARACTER_VOICE_LIST.length, 7);
  assert.equal(CHARACTER_VOICE_CAST.pak_darma.audioFx, 'megaphone');
  assert.equal(getCharacterVoiceSpec('nenek_tini').voiceName, 'Zephyr');
  assert.equal(getCharacterVoiceSpec(null).role, 'narrator');

  const elevenIds = new Set(CHARACTER_VOICE_LIST.map((c) => c.elevenLabsVoiceId));
  assert.equal(elevenIds.size, 7, 'every character role must map to a distinct ElevenLabs voice ID');
});

test('getElevenLabsVoiceId maps personas and speaker roles and honors valid env override only for narrator/Charon', () => {
  assert.equal(getElevenLabsVoiceId('Charon'), 'JBFqnCBsd6RMkjVDRZzb');
  assert.equal(getElevenLabsVoiceId('Kore'), 'EXAVITQu4vr4xnSDxMaL');
  assert.equal(getElevenLabsVoiceId('Charon', 'CustomVoiceId12345'), 'CustomVoiceId12345');
  assert.equal(getElevenLabsVoiceId('Kore', 'CustomVoiceId12345'), 'EXAVITQu4vr4xnSDxMaL');
  assert.equal(getElevenLabsVoiceId('Charon', 'bad/../../id'), 'JBFqnCBsd6RMkjVDRZzb');
  assert.equal(
    getElevenLabsVoiceId('Charon', 'CustomVoiceId12345', 'bu_sari'),
    'EXAVITQu4vr4xnSDxMaL'
  );
  assert.equal(
    getElevenLabsVoiceId('Charon', 'CustomVoiceId12345', 'narrator'),
    'CustomVoiceId12345'
  );
});

test('resolveProviderOrder prioritizes ElevenLabs in auto mode when available', () => {
  assert.deepEqual(
    resolveProviderOrder('auto', { elevenlabs: true, gemini: true }),
    ['elevenlabs', 'gemini']
  );
  assert.deepEqual(
    resolveProviderOrder('auto', { elevenlabs: false, gemini: true }),
    ['gemini']
  );
  assert.deepEqual(
    resolveProviderOrder('auto', { elevenlabs: true, gemini: false }),
    ['elevenlabs']
  );
  assert.deepEqual(
    resolveProviderOrder('elevenlabs', { elevenlabs: false, gemini: true }),
    []
  );
  assert.deepEqual(
    resolveProviderOrder('gemini', { elevenlabs: true, gemini: true }),
    ['gemini']
  );
});

test('computeElevenLabsVoiceSettings tunes stability for urgent vs calm styles', () => {
  const urgent = computeElevenLabsVoiceSettings('Urgent Indonesian disaster command');
  const calm = computeElevenLabsVoiceSettings('Calm reassuring instructor');
  assert.ok(urgent.stability < calm.stability);
  assert.ok(urgent.style > calm.style);
});

test('getAudioFileExtension returns mp3 for audio/mpeg and wav otherwise', () => {
  assert.equal(getAudioFileExtension('audio/mpeg'), 'mp3');
  assert.equal(getAudioFileExtension('audio/wav'), 'wav');
  assert.equal(getAudioFileExtension(undefined), 'wav');
});
