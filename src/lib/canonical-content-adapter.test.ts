import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createCanonicalContentValidator } from './canonical-content-validator';
import { adaptCanonicalActivity, type CanonicalActivityV1 } from './canonical-content-adapter';

const schemaPath = fileURLToPath(new URL('../../docs/content/schema/ogrengo-content-unit-v1.schema.json', import.meta.url));
const schema = JSON.parse(readFileSync(schemaPath, 'utf8')) as Record<string, unknown>;
const definitions = schema.$defs as Record<string, unknown>;
// Keep local #/$defs references resolvable when testing individual definitions.
const activitySchema = { ...(definitions.activity as Record<string, unknown>), $defs: definitions };
const validateActivity = createCanonicalContentValidator(activitySchema);

function base(type: CanonicalActivityV1['type']): CanonicalActivityV1 {
  return {
    id: `test-${type.replaceAll('_', '-')}`,
    type,
    prompt: { en: 'Choose.', tr: 'Seç.' },
    explanation: { en: 'Good work.', tr: 'Aferin.' },
    difficulty: 1,
  };
}

const validByType: CanonicalActivityV1[] = [
  { ...base('multiple_choice'), options: ['A', 'B'], answer_key: 'A' },
  { ...base('word_matching'), pairs: [{ left: 'A', right: 'Bir' }, { left: 'B', right: 'İki' }] },
  { ...base('sentence_ordering'), words_to_order: ['I', 'run'], answer_key: 'I run' },
  { ...base('fill_blank'), accepted_answers: ['cat', 'a cat'] },
  { ...base('listening'), audio: { asset_id: 'listen-one', status: 'required', locale: 'en-US', transcript: 'Hello.' }, options: ['Hello', 'Bye'], answer_key: 'Hello' },
  { ...base('image_vocab'), image: { asset_id: 'image-one', kind: 'illustration', status: 'required', alt_text: { en: 'A cat', tr: 'Bir kedi' } }, options: ['cat', 'dog'], answer_key: 'cat' },
  { ...base('translation'), accepted_answers: ['Good morning'] },
  { ...base('spelling'), accepted_answers: ['apple'] },
  { ...base('pronunciation'), display_text: 'Hello.', scoring_method: 'transcript_word_match' },
  { ...base('reading'), reading_passage: 'A cat is here.', options: ['cat', 'dog'], answer_key: 'cat' },
  { ...base('writing'), rubric: [{ criterion: 'clarity', weight: 1, description: { en: 'Clear.', tr: 'Açık.' } }], scoring_method: 'human_review' },
  { ...base('speaking'), rubric: [{ criterion: 'clarity', weight: 1, description: { en: 'Clear.', tr: 'Açık.' } }], scoring_method: 'ai_rubric' },
];

test('canonical activity schema accepts all 12 activity types', () => {
  for (const activity of validByType) {
    const result = validateActivity(activity);
    assert.equal(result.valid, true, `${activity.type}: ${JSON.stringify(result.errors)}`);
  }
});

test('word matching rejects tuple arrays and accepts left/right objects', () => {
  const invalid = { ...base('word_matching'), pairs: [['A', 'Bir'], ['B', 'İki']] };
  assert.equal(validateActivity(invalid).valid, false);
  assert.equal(validateActivity(validByType[1]).valid, true);
});

test('fill_blank accepts option-based or free-text answer configurations', () => {
  assert.equal(validateActivity(base('fill_blank')).valid, false);
  assert.equal(validateActivity({ ...base('fill_blank'), options: ['A', 'B'], answer_key: 'A' }).valid, true);
  assert.equal(validateActivity({ ...base('fill_blank'), accepted_answers: ['A'] }).valid, true);
  const adapted = adaptCanonicalActivity({ ...base('fill_blank'), accepted_answers: ['A'] });
  assert.ok(!adapted.issues.some((issue) => issue.code === 'fill_blank_requires_options'));
});

test('missing activity type does not activate unrelated conditional branches', () => {
  const invalid = { id: 'missing-type', prompt: { en: 'x', tr: 'x' }, explanation: { en: 'x', tr: 'x' }, difficulty: 1 };
  const result = validateActivity(invalid);
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors?.filter((error) => error.keyword === 'required').map((error) => error.params.missingProperty), ['type']);
});

test('adapter preserves canonical answers, media and rubric in source', () => {
  const source = validByType[3];
  const adapted = adaptCanonicalActivity(source);
  assert.deepEqual(adapted.source.accepted_answers, ['cat', 'a cat']);
  assert.equal(adapted.exercise.answerKey, 'cat');
  assert.deepEqual(adapted.exercise.acceptedAnswers, ['cat', 'a cat']);
  assert.ok(!adapted.issues.some((issue) => issue.code === 'accepted_answers_not_supported_by_renderer'));
});

test('adapter preserves pair object structure', () => {
  const adapted = adaptCanonicalActivity(validByType[1]);
  assert.deepEqual(adapted.exercise.pairs, [{ left: 'A', right: 'Bir' }, { left: 'B', right: 'İki' }]);
});

test('audio asset metadata is projected to the renderer without losing verification fields', () => {
  const activity = {
    ...validByType[4],
    audio: {
      asset_id: 'listen-one',
      status: 'verified' as const,
      locale: 'en-GB' as const,
      transcript: 'Hello there.',
      uri: 'https://cdn.example.test/audio/listen-one.mp3',
      tts_fallback: true,
      checksum_sha256: 'a'.repeat(64),
    },
  };
  const adapted = adaptCanonicalActivity(activity);
  assert.deepEqual(adapted.exercise.audioAsset, {
    assetId: 'listen-one',
    status: 'verified',
    locale: 'en-GB',
    transcript: 'Hello there.',
    uri: 'https://cdn.example.test/audio/listen-one.mp3',
    ttsFallback: true,
    checksumSha256: 'a'.repeat(64),
  });
});

test('verified audio assets require a URI and SHA-256 checksum', () => {
  const valid = {
    ...base('listening'),
    audio: {
      asset_id: 'listen-verified',
      status: 'verified' as const,
      locale: 'en-US' as const,
      transcript: 'Hello there.',
      uri: 'https://cdn.example.test/listening/hello.mp3',
      checksum_sha256: 'a'.repeat(64),
    },
    options: ['Hello', 'Goodbye'],
    answer_key: 'Hello',
  };
  assert.equal(validateActivity(valid).valid, true);
  assert.equal(
    validateActivity({
      ...valid,
      audio: { asset_id: 'listen-verified', status: 'verified', locale: 'en-US', transcript: 'Hello there.' },
    }).valid,
    false,
  );
});

test('media status is retained and non-verified media is reported', () => {
  const adapted = adaptCanonicalActivity(validByType[4]);
  assert.equal(adapted.source.audio?.status, 'required');
  assert.ok(adapted.issues.some((issue) => issue.code === 'audio_not_verified'));
});

test('age adaptation schema accepts the five canonical age bands', () => {
  const validateAge = createCanonicalContentValidator({ ...(definitions.ageAdaptation as Record<string, unknown>), $defs: definitions });
  const bands = ['age_3_5', 'age_6_8', 'age_9_12', 'age_13_17', 'age_18_plus'];
  for (const age_band of bands) {
    assert.equal(validateAge({ age_band, adaptation: { en: 'Adapt.', tr: 'Uyarla.' } }).valid, true);
  }
  assert.equal(validateAge({ age_band: 'child', adaptation: { en: 'Adapt.', tr: 'Uyarla.' } }).valid, false);
});
