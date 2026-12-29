import assert from 'node:assert/strict';
import test from 'node:test';
import { getListeningAudioPlan } from './listening-audio-plan';

test('legacy transcript-only activity uses an explicitly labeled TTS fallback', () => {
  assert.equal(getListeningAudioPlan(undefined, 'Hello there.'), 'tts_fallback');
});

test('activity without audio metadata or transcript is unavailable', () => {
  assert.equal(getListeningAudioPlan(undefined, '   '), 'unavailable');
});

test('verified asset requires URI and SHA-256 checksum', () => {
  assert.equal(
    getListeningAudioPlan(
      { status: 'verified', uri: 'https://cdn.example.test/hello.mp3', checksumSha256: 'a'.repeat(64) },
      'Hello.',
    ),
    'verified_asset',
  );
  assert.equal(
    getListeningAudioPlan({ status: 'verified', uri: 'https://cdn.example.test/hello.mp3' }, 'Hello.'),
    'unavailable',
  );
});

test('unverified assets never play as recordings and require explicit TTS fallback', () => {
  assert.equal(
    getListeningAudioPlan({ status: 'available', uri: 'https://cdn.example.test/hello.mp3' }, 'Hello.'),
    'unavailable',
  );
  assert.equal(
    getListeningAudioPlan({ status: 'available', ttsFallback: true }, 'Hello.'),
    'tts_fallback',
  );
});

test('blocked assets do not bypass the explicit fallback policy', () => {
  assert.equal(getListeningAudioPlan({ status: 'blocked', ttsFallback: false }, 'Hello.'), 'unavailable');
  assert.equal(getListeningAudioPlan({ status: 'blocked', ttsFallback: true }, 'Hello.'), 'tts_fallback');
});
