import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const catalogPath = fileURLToPath(new URL('../../docs/curriculum/a1-listening-catalog-v1.json', import.meta.url));
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8')) as {
  schema_version: string;
  catalog_id: string;
  cefr_level: string;
  age_band: string;
  age_adaptation: { standard_file: string; status: string; independent_reading_required: boolean; response_mode: string; max_new_spoken_targets_per_micro_session: number };
  status: string;
  modules: Array<{ module_id: string; activity_ids: string[] }>;
  activities: Array<{
    activity_id: string;
    title: string;
    module_id: string;
    cefr_level: string;
    learning_objective: string;
    skill_type: string;
    instruction: { en: string; tr: string };
    audio: { locale: string; transcript: string; status: string; asset_id: string };
    options: Array<{ option_id: string; label: string; is_correct: boolean }>;
    answer_key: string;
    feedback: { en: string; tr: string };
    visual_requirement: string;
    integration_status: string;
    prerequisite_content: { status: string; evidence: string };
    publication_readiness: string;
    curriculum_alignment: { status: string; note: string; exercise_id?: string };
    age_review: { target_age_band: string; status: string; disposition: string; independent_reading_required: boolean; response_mode: string; review_requirements: string[] };
  }>;
};

test('A1 listening catalogue contains four modules and sixteen unique activities', () => {
  assert.equal(catalog.cefr_level, 'A1');
  assert.equal(catalog.modules.length, 4);
  assert.equal(catalog.activities.length, 16);
  assert.equal(new Set(catalog.activities.map((item) => item.activity_id)).size, 16);
  assert.deepEqual(catalog.modules.map((module) => module.activity_ids.length), [4, 4, 4, 4]);
  const moduleActivityIds = catalog.modules.flatMap((module) => module.activity_ids);
  assert.equal(new Set(moduleActivityIds).size, 16);
  assert.deepEqual(new Set(moduleActivityIds), new Set(catalog.activities.map((item) => item.activity_id)));
});

test('every activity has complete bilingual instructions, feedback, audio and visual requirements', () => {
  for (const activity of catalog.activities) {
    assert.equal(activity.cefr_level, 'A1');
    assert.ok(activity.learning_objective.trim().length > 0, activity.activity_id);
    assert.ok(activity.instruction.en.trim().length > 0, activity.activity_id);
    assert.ok(activity.instruction.tr.trim().length > 0, activity.activity_id);
    assert.ok(activity.audio.transcript.trim().length > 0, activity.activity_id);
    assert.equal(activity.audio.locale, 'en-US');
    assert.ok(activity.audio.asset_id.trim().length > 0, activity.activity_id);
    assert.ok(activity.feedback.en.trim().length > 0, activity.activity_id);
    assert.ok(activity.feedback.tr.trim().length > 0, activity.activity_id);
    assert.ok(activity.visual_requirement.trim().length > 0, activity.activity_id);
  }
});

test('every multiple-choice activity has three unique options and exactly one correct answer', () => {
  for (const activity of catalog.activities) {
    assert.equal(activity.options.length, 3, activity.activity_id);
    assert.equal(new Set(activity.options.map((option) => option.option_id)).size, 3, activity.activity_id);
    assert.equal(new Set(activity.options.map((option) => option.label.toLowerCase())).size, 3, activity.activity_id);
    assert.equal(activity.options.filter((option) => option.is_correct).length, 1, activity.activity_id);
    assert.equal(activity.options.find((option) => option.is_correct)?.label, activity.answer_key, activity.activity_id);
  }
});

test('all activities have actionable visual specifications rather than pending placeholders', () => {
  for (const activity of catalog.activities) {
    assert.ok(activity.visual_requirement.trim().length >= 80, activity.activity_id);
    assert.notEqual(activity.visual_requirement.toLowerCase(), 'pending', activity.activity_id);
  }
});

test('catalogue remains editorial-only and does not claim live integration or recorded audio', () => {
  assert.equal(catalog.status, 'editorial_review');
  for (const activity of catalog.activities) {
    assert.equal(activity.integration_status, 'proposed_not_integrated', activity.activity_id);
    assert.equal(activity.audio.status, 'planned', activity.activity_id);
  }
});

test('apple listening uses familiar A1 Unit 7 vocabulary as distractors', () => {
  const activity = catalog.activities.find((item) => item.activity_id === 'a1-listen-001');
  assert.ok(activity);
  assert.deepEqual(activity.options.map((option) => option.label), ['Apple', 'Bread', 'Tea']);
  assert.equal(activity.prerequisite_content.status, 'existing_content_aligned');
  assert.equal(activity.curriculum_alignment.status, 'existing_content_aligned');
  assert.equal(activity.curriculum_alignment.exercise_id, undefined);
  assert.equal(activity.publication_readiness, 'needs_audio_visual_and_pedagogy_review');
});

test('personal-introduction listening matches the exact canonical name example', () => {
  const activity = catalog.activities.find((item) => item.activity_id === 'a1-listen-006');
  assert.ok(activity);
  assert.equal(activity.title, 'My name is Deniz');
  assert.equal(activity.audio.transcript, 'My name is Deniz.');
  assert.equal(activity.answer_key, 'Deniz');
  assert.equal(activity.prerequisite_content.status, 'existing_content_aligned');
});

test('How are you listening uses the full response explicitly taught in A1 Unit 2', () => {
  const activity = catalog.activities.find((item) => item.activity_id === 'a1-listen-007');
  assert.ok(activity);
  assert.equal(activity.audio.transcript, 'How are you?');
  assert.equal(activity.answer_key, 'I am fine, thank you.');
  assert.ok(!activity.options.some((option) => option.label.includes("I'm")));
  assert.equal(activity.prerequisite_content.status, 'existing_content_aligned');
});

test('chair-by-desk canonical listening remains blocked until by and desk are explicitly taught', () => {
  const activity = catalog.activities.find((item) => item.activity_id === 'a1-listen-010');
  assert.ok(activity);
  assert.equal(activity.curriculum_alignment.exercise_id, 'ex_a1_8_3');
  assert.equal(activity.prerequisite_content.status, 'content_gap');
  assert.equal(activity.publication_readiness, 'blocked_until_by_and_desk_explicitly_taught');
});

test('A1 sound activity preserves the selected spoken-word recognition task', () => {
  const activity = catalog.activities.find((item) => item.activity_id === 'a1-listen-004');
  assert.ok(activity);
  assert.equal(activity.audio.transcript, 'Sound.');
  assert.equal(activity.instruction.en, 'Listen and choose the word you hear.');
  assert.equal(activity.instruction.tr, 'Dinle ve duyduğun kelimeyi seç.');
  assert.deepEqual(activity.options.map((option) => option.label), ['sound', 'round', 'sand']);
  assert.equal(activity.answer_key, 'sound');
  assert.equal(activity.skill_type, 'spoken_word_recognition');
});

test('activities declare prerequisite evidence, curriculum alignment and publication readiness', () => {
  for (const activity of catalog.activities) {
    assert.ok(activity.prerequisite_content, activity.activity_id);
    assert.ok(activity.prerequisite_content.status, activity.activity_id);
    assert.ok(activity.prerequisite_content.evidence.trim().length > 0, activity.activity_id);
    assert.ok(activity.publication_readiness.trim().length > 0, activity.activity_id);
    assert.ok(activity.curriculum_alignment.status.trim().length > 0, activity.activity_id);
    assert.ok(activity.curriculum_alignment.note.trim().length > 0, activity.activity_id);
  }
});

test('existing canonical listening exercises are referenced instead of duplicated', () => {
  const sound = catalog.activities.find((item) => item.activity_id === 'a1-listen-004');
  const chair = catalog.activities.find((item) => item.activity_id === 'a1-listen-010');
  assert.equal(sound?.curriculum_alignment.exercise_id, 'ex_a1_1_3');
  assert.equal(chair?.curriculum_alignment.exercise_id, 'ex_a1_8_3');
});

test('personal-introduction listening example aligns with the existing curriculum example', () => {
  const activity = catalog.activities.find((item) => item.activity_id === 'a1-listen-006');
  assert.ok(activity);
  assert.equal(activity.audio.transcript, 'My name is Deniz.');
  assert.deepEqual(activity.options.map((option) => option.label), ['Deniz', 'Maya', 'Ali']);
  assert.equal(activity.answer_key, 'Deniz');
});

test('greeting and question-response distractors use previously taught expressions', () => {
  const greeting = catalog.activities.find((item) => item.activity_id === 'a1-listen-005');
  const howAreYou = catalog.activities.find((item) => item.activity_id === 'a1-listen-007');
  assert.deepEqual(greeting?.options.map((option) => option.label), ['Good morning!', 'Hello!', 'Goodbye!']);
  assert.deepEqual(howAreYou?.options.map((option) => option.label), ['I am fine, thank you.', 'My name is Deniz.', 'Goodbye.']);
});

test('chair-by-desk activity is marked as a review of the existing canonical exercise', () => {
  const chair = catalog.activities.find((item) => item.activity_id === 'a1-listen-010');
  assert.equal(chair?.curriculum_alignment.exercise_id, 'ex_a1_8_3');
  assert.equal(chair?.curriculum_alignment.status, 'content_gap');
  assert.equal(chair?.publication_readiness, 'blocked_until_by_and_desk_explicitly_taught');
});


test('catalogue declares 5-7 age adaptation and does not mark activities age-approved prematurely', () => {
  assert.equal(catalog.age_band, '5-7');
  assert.equal(catalog.age_adaptation.standard_file, 'age-5-7-pedagogy-standard-v1.json');
  assert.equal(catalog.age_adaptation.independent_reading_required, false);
  assert.equal(catalog.age_adaptation.max_new_spoken_targets_per_micro_session, 3);
  for (const activity of catalog.activities) {
    assert.equal(activity.age_review.target_age_band, '5-7', activity.activity_id);
    assert.equal(activity.age_review.status, 'pending_age_specific_adaptation', activity.activity_id);
    assert.equal(activity.age_review.independent_reading_required, false, activity.activity_id);
    assert.ok(activity.age_review.review_requirements.length >= 4, activity.activity_id);
  }
  assert.equal(catalog.activities.find((item) => item.activity_id === 'a1-listen-004')?.age_review.disposition, 'defer_until_phonics_readiness_review');
  assert.equal(catalog.activities.find((item) => item.activity_id === 'a1-listen-010')?.age_review.disposition, 'blocked_pending_prerequisite_and_age_review');
});
