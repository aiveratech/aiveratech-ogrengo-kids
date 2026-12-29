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

test('A1 sound recognition asset has the approved single-word transcript', () => {
  const asset = manifest.assets.find((item) => item.asset_id === 'listen-a1-spelling-sound-v1');
  assert.ok(asset);
  assert.equal(asset.status, 'planned');
  assert.equal(asset.transcript, 'Sound.');
  assert.equal(asset.tts_fallback, true);
  assert.equal(asset.editorial_status, 'approved_for_recording_pending_audio_review');
});

test('manifest does not claim a Storage bucket has been provisioned', () => {
  assert.equal(manifest.storage.bucket_id, 'ogrengo-learning-audio');
  assert.equal(manifest.storage.bucket_status, 'not_created');
});
