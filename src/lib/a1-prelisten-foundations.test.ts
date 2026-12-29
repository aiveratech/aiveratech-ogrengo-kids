import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = new URL('../../docs/curriculum/', import.meta.url);
const colors = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-colors-lesson-v1.json', root)), 'utf8')) as any;
const animals = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-animals-lesson-v1.json', root)), 'utf8')) as any;
const actions = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-actions-lesson-v1.json', root)), 'utf8')) as any;
const feelings = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-feelings-lesson-v1.json', root)), 'utf8')) as any;
const classroom = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-classroom-lesson-v1.json', root)), 'utf8')) as any;
const bodyParts = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-body-lesson-v1.json', root)), 'utf8')) as any;
const preferences = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-preferences-lesson-v1.json', root)), 'utf8')) as any;
const path = JSON.parse(readFileSync(fileURLToPath(new URL('a1-listening-prerequisite-path-v1.json', root)), 'utf8')) as any;
const catalog = JSON.parse(readFileSync(fileURLToPath(new URL('a1-listening-catalog-v1.json', root)), 'utf8')) as any;
const ageStandard = JSON.parse(readFileSync(fileURLToPath(new URL('age-5-7-pedagogy-standard-v1.json', root)), 'utf8')) as any;

function assertLessonShape(lesson: any, expectedId: string, expectedWords: string[]) {
  assert.equal(lesson.lesson_id, expectedId);
  assert.equal(lesson.status, 'editorial_draft_not_in_runtime');
  assert.equal(lesson.level.target, 'A1');
  assert.equal(lesson.level.cefr_claim, 'provisional_design_label');
  assert.equal(lesson.practice_items.length, 5);
  const words = lesson.target_vocabulary.map((item: any) => item.en.toLowerCase());
  assert.deepEqual(new Set(words), new Set(expectedWords));
  for (const item of lesson.practice_items) {
    assert.ok(item.prompt.en.trim());
    assert.ok(item.prompt.tr.trim());
    assert.ok(item.audio_text.trim());
    assert.equal(item.options.length, 3);
    assert.equal(item.options.filter((option: any) => option.correct).length, 1);
    assert.ok(item.feedback.en.trim());
    assert.ok(item.feedback.tr.trim());
    assert.ok(lesson.listening_recording_plan.scripts.includes(item.audio_text));
  }
  assert.equal(lesson.listening_recording_plan.asset_status, 'planned_no_audio_files_created');
  assert.equal(lesson.dependencies.not_runtime_integrated, true);
}

test('colors lesson teaches all listening targets before the color listening assessment', () => {
  assertLessonShape(colors, 'a1-prelisten-colors-01', ['red', 'blue', 'yellow', 'ball']);
  assert.ok(colors.dependencies.unlocks.includes('a1-listen-002'));
  assert.ok(colors.dependencies.also_supports.includes('a1-listen-011'));
  const colorPath = path.lessons.find((item: any) => item.lesson_id === colors.lesson_id);
  assert.ok(colorPath?.activities_unlocked.includes('a1-listen-011'));
  for (const activityId of ['a1-listen-002', 'a1-listen-011']) {
    const activity = catalog.activities.find((item: any) => item.activity_id === activityId);
    assert.equal(activity?.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
    assert.equal(activity?.curriculum_alignment.status, 'prerequisite_draft_authored_not_runtime');
  }
  assert.ok(colors.assessment_gate.before_unlock.includes('a1-listen-002'));
  assert.ok(colors.language_focus.model_sentences.some((item: any) => item.en === 'The ball is red.'));
  assert.ok(colors.teaching_sequence.some((step: any) => step.teacher_script.en.includes('The ball is red.')));
  assert.ok(colors.listening_recording_plan.scripts.includes('The ball is red.'));
});

test('animal lesson teaches all four animal names before the animal listening assessment', () => {
  assertLessonShape(animals, 'a1-prelisten-animals-01', ['cat', 'elephant', 'lion', 'giraffe']);
  assert.ok(animals.dependencies.unlocks.includes('a1-listen-003'));
  assert.ok(animals.dependencies.also_supports.includes('a1-listen-009'));
  const animalPath = path.lessons.find((item: any) => item.lesson_id === animals.lesson_id);
  assert.ok(animalPath);
  assert.ok(!animalPath.activities_unlocked.includes('a1-listen-009'), 'cat action listening must remain locked until the actions lesson is complete');
  assert.ok(animals.assessment_gate.before_unlock.includes('a1-listen-003'));
  const animalActivity = catalog.activities.find((item: any) => item.activity_id === 'a1-listen-003');
  assert.equal(animalActivity?.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
  assert.equal(animalActivity?.curriculum_alignment.status, 'prerequisite_draft_authored_not_runtime');
});

test('detailed lessons match the prerequisite path vocabulary and unlock references', () => {
  const pathColors = path.lessons.find((lesson: any) => lesson.lesson_id === colors.lesson_id);
  const pathAnimals = path.lessons.find((lesson: any) => lesson.lesson_id === animals.lesson_id);
  assert.ok(pathColors);
  assert.ok(pathAnimals);
  assert.equal(pathColors.detailed_lesson_file, 'a1-prelisten-colors-lesson-v1.json');
  assert.equal(pathAnimals.detailed_lesson_file, 'a1-prelisten-animals-lesson-v1.json');
  assert.deepEqual(
    new Set(pathColors.target_words.map((word: any) => word.en)),
    new Set(colors.target_vocabulary.map((word: any) => word.en))
  );
  assert.deepEqual(
    new Set(pathAnimals.target_words.map((word: any) => word.en)),
    new Set(animals.target_vocabulary.map((word: any) => word.en))
  );
  for (const activityId of [...colors.dependencies.unlocks, ...colors.dependencies.also_supports, ...animals.dependencies.unlocks, ...animals.dependencies.also_supports]) {
    assert.ok(catalog.activities.some((activity: any) => activity.activity_id === activityId), activityId);
  }
});

test('animal prerequisite path contains no duplicate vocabulary entries', () => {
  const animalPath = path.lessons.find((lesson: any) => lesson.lesson_id === animals.lesson_id);
  const words = animalPath.target_words.map((word: any) => word.en.toLowerCase());
  assert.equal(new Set(words).size, words.length);
});


test('actions lesson teaches action vocabulary and affirmative present-continuous listening before dependent activities', () => {
  assertLessonShape(actions, 'a1-prelisten-actions-01', ['boy', 'sleep', 'run', 'eat', 'read']);
  assert.ok(actions.dependencies.known_prerequisite_lessons.includes('a1-prelisten-animals-01'));
  assert.ok(actions.dependencies.unlocks.includes('a1-listen-009'));
  assert.ok(actions.dependencies.unlocks.includes('a1-listen-012'));
  assert.ok(actions.assessment_gate.before_unlock.includes('a1-listen-009'));
  for (const activityId of ['a1-listen-009', 'a1-listen-012']) {
    const activity = catalog.activities.find((item: any) => item.activity_id === activityId);
    assert.ok(activity);
    assert.equal(activity.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
    assert.equal(activity.publication_readiness, 'blocked_pending_editorial_review_and_runtime_integration');
  }
  assert.ok(actions.language_focus.spelling_changes.some((item: any) => item.base === 'run' && item.ing === 'running'));
  assert.ok(actions.language_focus.model_sentences.some((item: any) => item.en === 'The cat is sleeping.'));
  assert.ok(actions.language_focus.model_sentences.some((item: any) => item.en === 'The boy is reading.'));
  const pathActions = path.lessons.find((item: any) => item.lesson_id === actions.lesson_id);
  assert.ok(pathActions);
  assert.equal(pathActions.detailed_lesson_file, 'a1-prelisten-actions-lesson-v1.json');
  assert.deepEqual(
    new Set(pathActions.target_words.map((word: any) => word.en)),
    new Set(actions.target_vocabulary.map((word: any) => word.en))
  );
});


test('feelings lesson teaches all three target words and I am statements before listening assessment', () => {
  assertLessonShape(feelings, 'a1-prelisten-feelings-01', ['hungry', 'sleepy', 'happy']);
  assert.ok(feelings.language_focus.model_sentences.some((item: any) => item.en === 'I am hungry.'));
  assert.ok(feelings.language_focus.model_sentences.some((item: any) => item.en === 'I am sleepy.'));
  assert.ok(feelings.language_focus.model_sentences.some((item: any) => item.en === 'I am happy.'));
  assert.ok(feelings.assessment_gate.before_unlock.includes('a1-listen-008'));
  const activity = catalog.activities.find((item: any) => item.activity_id === 'a1-listen-008');
  assert.ok(activity);
  assert.equal(activity.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
  assert.equal(activity.publication_readiness, 'blocked_pending_editorial_review_and_runtime_integration');
  const pathFeelings = path.lessons.find((item: any) => item.lesson_id === feelings.lesson_id);
  assert.ok(pathFeelings);
  assert.equal(pathFeelings.detailed_lesson_file, 'a1-prelisten-feelings-lesson-v1.json');
  assert.deepEqual(
    new Set(pathFeelings.target_words.map((word: any) => word.en)),
    new Set(feelings.target_vocabulary.map((word: any) => word.en))
  );
});


test('classroom lesson teaches the three one-step commands before the classroom listening assessment', () => {
  assertLessonShape(classroom, 'a1-prelisten-classroom-01', ['pencil', 'open', 'close', 'pick up', 'table']);
  assert.deepEqual(classroom.known_prerequisites.map((item: any) => item.en), ['book']);
  assert.ok(classroom.language_focus.model_sentences.some((item: any) => item.en === 'Open your book.'));
  assert.ok(classroom.language_focus.model_sentences.some((item: any) => item.en === 'Close your book.'));
  assert.ok(classroom.language_focus.model_sentences.some((item: any) => item.en === 'Pick up your pencil.'));
  assert.ok(classroom.assessment_gate.before_unlock.includes('a1-listen-013'));
  const classroomPath = path.lessons.find((item: any) => item.lesson_id === classroom.lesson_id);
  assert.ok(classroomPath);
  assert.ok(classroomPath.activities_unlocked.includes('a1-listen-013'));
  assert.ok(!classroomPath.activities_unlocked.includes('a1-listen-015'), 'position listening must remain locked until the positions lesson is complete');
  const activity = catalog.activities.find((item: any) => item.activity_id === 'a1-listen-013');
  assert.ok(activity);
  assert.equal(activity.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
  assert.equal(activity.publication_readiness, 'blocked_pending_editorial_review_and_runtime_integration');
  const pathClassroom = path.lessons.find((item: any) => item.lesson_id === classroom.lesson_id);
  assert.ok(pathClassroom);
  assert.equal(pathClassroom.status, 'editorial_draft_not_in_runtime');
  assert.equal(pathClassroom.detailed_lesson_file, 'a1-prelisten-classroom-lesson-v1.json');
  assert.deepEqual(
    new Set(pathClassroom.target_words.map((word: any) => word.en)),
    new Set(classroom.target_vocabulary.map((word: any) => word.en).concat(['book']))
  );
  assert.ok(classroom.listening_recording_plan.scripts.includes('Pick up your pencil.'));
});


test('body parts lesson teaches all target words and three safe one-step touch commands before listening assessment', () => {
  assertLessonShape(bodyParts, 'a1-prelisten-body-01', ['nose', 'ears', 'head', 'touch']);
  assert.ok(bodyParts.language_focus.model_sentences.some((item: any) => item.en === 'Touch your nose.'));
  assert.ok(bodyParts.language_focus.model_sentences.some((item: any) => item.en === 'Touch your ears.'));
  assert.ok(bodyParts.language_focus.model_sentences.some((item: any) => item.en === 'Touch your head.'));
  assert.ok(bodyParts.assessment_gate.before_unlock.includes('a1-listen-014'));
  assert.ok(bodyParts.visual_design.accessibility.some((item: string) => item.includes('self-touch')));
  assert.ok(bodyParts.visual_design.accessibility.some((item: string) => item.includes('on-screen')));
  const activity = catalog.activities.find((item: any) => item.activity_id === 'a1-listen-014');
  assert.ok(activity);
  assert.equal(activity.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
  assert.equal(activity.publication_readiness, 'blocked_pending_editorial_review_and_runtime_integration');
  const pathBody = path.lessons.find((item: any) => item.lesson_id === bodyParts.lesson_id);
  assert.ok(pathBody);
  assert.equal(pathBody.status, 'editorial_draft_not_in_runtime');
  assert.equal(pathBody.detailed_lesson_file, 'a1-prelisten-body-lesson-v1.json');
  assert.deepEqual(
    new Set(pathBody.target_words.map((word: any) => word.en)),
    new Set(bodyParts.target_vocabulary.map((word: any) => word.en))
  );
  assert.ok(bodyParts.listening_recording_plan.scripts.includes('Touch your ears.'));
});


const positions = JSON.parse(readFileSync(fileURLToPath(new URL('a1-prelisten-positions-lesson-v1.json', root)), 'utf8')) as any;

test('positions lesson teaches bag, all three location words and the complete pencil question-answer exchange before activity 15', () => {
  assertLessonShape(positions, 'a1-prelisten-positions-01', ['bag', 'on', 'under', 'in', 'where is my pencil?', 'it is on the table.']);
  assert.deepEqual(positions.known_prerequisites.map((item: any) => item.en), ['pencil', 'table', 'book']);
  for (const sentence of [
    'The pencil is on the table.',
    'The pencil is under the table.',
    'The pencil is in the bag.',
    'Where is my pencil?',
    'It is on the table.',
    'It is under the table.',
    'It is in the bag.'
  ]) {
    assert.ok(positions.language_focus.model_sentences.some((item: any) => item.en === sentence), sentence);
    assert.ok(positions.listening_recording_plan.scripts.includes(sentence), sentence);
  }
  assert.ok(positions.assessment_gate.before_unlock.includes('a1-listen-015'));
  const positionsPath = path.lessons.find((item: any) => item.lesson_id === positions.lesson_id);
  assert.ok(positionsPath?.activities_unlocked.includes('a1-listen-015'));
  const activity = catalog.activities.find((item: any) => item.activity_id === 'a1-listen-015');
  assert.ok(activity);
  assert.equal(activity.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
  assert.equal(activity.publication_readiness, 'blocked_pending_editorial_review_and_runtime_integration');
  assert.ok(activity.prerequisite_content.items.includes('Where is my pencil?'));
  const pathPositions = path.lessons.find((item: any) => item.lesson_id === positions.lesson_id);
  assert.ok(pathPositions);
  assert.equal(pathPositions.status, 'editorial_draft_not_in_runtime');
  assert.equal(pathPositions.detailed_lesson_file, 'a1-prelisten-positions-lesson-v1.json');
  assert.deepEqual(
    new Set(pathPositions.target_words.map((word: any) => word.en)),
    new Set(positions.target_vocabulary.map((word: any) => word.en))
  );
  assert.ok(positions.listening_recording_plan.scripts.includes('Where is my pencil? It is on the table.'));
  assert.ok(positions.practice_items.every((item: any) => item.options.length === 3 && item.options.filter((option: any) => option.correct).length === 1));
});

test('food preferences lesson teaches fruit vocabulary and affirmative preference exchange before dependent listening activities', () => {
  assertLessonShape(preferences, 'a1-prelisten-preferences-01', ['apple', 'banana', 'orange', 'apples', 'bananas', 'oranges', 'do you like ...?', 'yes, i do.']);
  assert.deepEqual(preferences.known_prerequisites.map((item: any) => item.en), ['apple', 'food and drinks']);
  for (const sentence of [
    'Do you like apples?', 'Do you like bananas?', 'Do you like oranges?',
    'Yes, I do.', 'Do you like apples? Yes, I do.',
    'Do you like bananas? Yes, I do.', 'Do you like oranges? Yes, I do.'
  ]) {
    assert.ok(preferences.language_focus.model_sentences.some((item: any) => item.en === sentence) ||
      preferences.teaching_sequence.some((step: any) => step.teacher_script.en.includes(sentence)), sentence);
    assert.ok(preferences.listening_recording_plan.scripts.includes(sentence), sentence);
  }
  assert.ok(preferences.assessment_gate.before_unlock.includes('a1-listen-016'));
  const activity = catalog.activities.find((item: any) => item.activity_id === 'a1-listen-016');
  assert.ok(activity);
  assert.equal(activity.prerequisite_content.status, 'prerequisite_draft_authored_not_runtime');
  assert.equal(activity.publication_readiness, 'blocked_pending_editorial_review_and_runtime_integration');
  assert.ok(activity.prerequisite_content.items.includes('banana'));
  assert.ok(activity.prerequisite_content.items.includes('Do you like ...?'));
  const pathPreferences = path.lessons.find((item: any) => item.lesson_id === preferences.lesson_id);
  assert.ok(pathPreferences);
  assert.equal(pathPreferences.status, 'editorial_draft_not_in_runtime');
  assert.equal(pathPreferences.detailed_lesson_file, 'a1-prelisten-preferences-lesson-v1.json');
  assert.deepEqual(
    new Set(pathPreferences.target_words.map((word: any) => word.en.toLowerCase())),
    new Set(preferences.target_vocabulary.map((word: any) => word.en.toLowerCase()))
  );
  assert.ok(preferences.practice_items.every((item: any) => item.options.length === 3 && item.options.filter((option: any) => option.correct).length === 1));
});


test('all eight prerequisite lesson drafts explicitly target ages 5-7 and require short micro-session adaptation', () => {
  const lessons = [colors, animals, actions, feelings, classroom, bodyParts, positions, preferences];
  assert.equal(ageStandard.target_age_band.label, '5–7 yaş');
  assert.equal(ageStandard.micro_lesson_design.max_minutes_per_session, 7);
  assert.equal(ageStandard.micro_lesson_design.max_new_spoken_targets_per_session, 3);
  for (const lesson of lessons) {
    assert.equal(lesson.audience.age_band, '5-7', lesson.lesson_id);
    assert.equal(lesson.age_adaptation.standard_file, 'age-5-7-pedagogy-standard-v1.json');
    assert.ok(lesson.age_adaptation.planned_minimum_micro_sessions >= 2, lesson.lesson_id);
    assert.equal(lesson.age_adaptation.hard_max_minutes_per_micro_session, 7, lesson.lesson_id);
    assert.equal(lesson.age_adaptation.max_new_spoken_targets_per_micro_session, 3, lesson.lesson_id);
    assert.equal(lesson.age_adaptation.independent_reading_required, false, lesson.lesson_id);
    assert.equal(lesson.age_adaptation.status, 'requires_detailed_micro_session_segmentation_and_child_pedagogy_review');
  }
});
