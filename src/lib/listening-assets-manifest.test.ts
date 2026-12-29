import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const manifestPath = fileURLToPath(new URL('../../docs/audio/listening-assets-v1.json', import.meta.url));
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
  storage: { bucket_id: string; bucket_status: string };
  assets: Array<{
    asset_id: string;
    exercise_id: string;
    status: string;
    transcript: string;
    tts_fallback: boolean;
    editorial_status: string;
  }>;
};

test('first listening batch maps four distinct existing exercises', () => {
  assert.equal(manifest.assets.length, 4);
  assert.equal(new Set(manifest.assets.map((asset) => asset.asset_id)).size, 4);
  assert.equal(new Set(manifest.assets.map((asset) => asset.exercise_id)).size, 4);
  assert.ok(manifest.assets.every((asset) => asset.transcript.trim().length > 0));
});

test('content mismatch remains blocked and cannot silently fall back to TTS', () => {
  const blocked = manifest.assets.find((asset) => asset.asset_id === 'listen-a1-spelling-sound-v1');
  assert.ok(blocked);
  assert.equal(blocked.status, 'blocked');
  assert.equal(blocked.tts_fallback, false);
  assert.equal(blocked.editorial_status, 'blocked_content_mismatch');
});

test('manifest does not claim a Storage bucket has been provisioned', () => {
  assert.equal(manifest.storage.bucket_id, 'ogrengo-learning-audio');
  assert.equal(manifest.storage.bucket_status, 'not_created');
});
