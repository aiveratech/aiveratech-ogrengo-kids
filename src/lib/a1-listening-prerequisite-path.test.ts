import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const cataloguePath = fileURLToPath(new URL('../../docs/curriculum/a1-listening-catalog-v1.json', import.meta.url));
const prerequisitePath = fileURLToPath(new URL('../../docs/curriculum/a1-listening-prerequisite-path-v1.json', import.meta.url));
const catalogue = JSON.parse(readFileSync(cataloguePath, 'utf8')) as {
  activities: Array<{ activity_id: string }>;
};
const path = JSON.parse(readFileSync(prerequisitePath, 'utf8')) as {
  status: string;
  age_band: string;
  pedagogy_standard_file: string;
  design_rules: string[];
  lessons: Array<{
    sequence: number;
    lesson_id: string;
    status: string;
    target_words: Array<{ en: string; tr: string }>;
    guided_practice: string;
    activities_unlocked: string[];
    detailed_lesson_file?: string;
  }>;
  existing_curriculum_reuse: Array<{ activity_id: string; action: string; exercise_id?: string }>;
  release_gates: string[];
};

test('A1 listening prerequisite path contains eight ordered teaching units', () => {
  assert.equal(path.status, 'proposed_not_added_to_runtime');
  assert.equal(path.lessons.length, 8);
  assert.deepEqual(path.lessons.map((lesson) => lesson.sequence), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(new Set(path.lessons.map((lesson) => lesson.lesson_id)).size, 8);
});

test('every prerequisite lesson has bilingual targets and guided practice', () => {
  for (const lesson of path.lessons) {
    assert.ok(lesson.target_words.length > 0, lesson.lesson_id);
    assert.ok(lesson.guided_practice.trim().length > 0, lesson.lesson_id);
    for (const word of lesson.target_words) {
      assert.ok(word.en.trim().length > 0, lesson.lesson_id);
      assert.ok(word.tr.trim().length > 0, lesson.lesson_id);
    }
  }
});

test('all prerequisite and reuse references point to known catalogue activities', () => {
  const activityIds = new Set(catalogue.activities.map((activity) => activity.activity_id));
  for (const lesson of path.lessons) {
    for (const activityId of lesson.activities_unlocked) {
      assert.ok(activityIds.has(activityId), activityId);
    }
  }
  for (const reuse of path.existing_curriculum_reuse) {
    assert.ok(activityIds.has(reuse.activity_id), reuse.activity_id);
    assert.ok(reuse.action.trim().length > 0, reuse.activity_id);
  }
});

test('existing Sound and chair listening exercises are reused, not duplicated', () => {
  const sound = path.existing_curriculum_reuse.find((item) => item.activity_id === 'a1-listen-004');
  const chair = path.existing_curriculum_reuse.find((item) => item.activity_id === 'a1-listen-010');
  assert.equal(sound?.exercise_id, 'ex_a1_1_3');
  assert.equal(chair?.exercise_id, 'ex_a1_8_3');
  assert.equal(sound?.action, 'reuse_existing_canonical_exercise_after_distractor_decoding_review');
  assert.equal(chair?.action, 'reuse_existing_canonical_exercise_after_by_and_desk_prerequisite_review');
});

test('path defines explicit publication gates and remains a proposal', () => {
  assert.ok(path.release_gates.length >= 5);
  for (const lesson of path.lessons) {
    assert.equal(lesson.status, 'editorial_draft_not_in_runtime');
    assert.ok(lesson.detailed_lesson_file, `${lesson.lesson_id} must link to its detailed editorial draft`);
  }
});

test('prerequisite path includes vocabulary used in correct answers and distractors', () => {
  const allWords = new Set(path.lessons.flatMap((lesson) => lesson.target_words.map((word) => word.en.toLowerCase())));
  for (const word of ['red', 'blue', 'yellow', 'ball', 'cat', 'elephant', 'lion', 'giraffe', 'boy', 'sleep', 'run', 'eat', 'read', 'hungry', 'sleepy', 'happy', 'pencil', 'table', 'bag', 'open', 'close', 'pick up', 'nose', 'ears', 'head', 'touch', 'banana', 'orange']) {
    assert.ok(allWords.has(word), word);
  }
  const food = path.lessons.find((lesson) => lesson.lesson_id === 'a1-prelisten-preferences-01');
  assert.deepEqual(food?.activities_unlocked, ['a1-listen-016']);
});


test('prerequisite path is explicitly scoped to ages 5-7 and short non-reader micro-sessions', () => {
  assert.equal(path.age_band, '5-7');
  assert.equal(path.pedagogy_standard_file, 'age-5-7-pedagogy-standard-v1.json');
  assert.ok(path.design_rules.some((rule) => rule.includes('4–6 minute')));
  assert.ok(path.design_rules.some((rule) => rule.includes('independent reading')));
  assert.ok(path.release_gates.some((gate) => gate.includes('5–7 child-pedagogy review')));
});
