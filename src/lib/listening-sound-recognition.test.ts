import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_UNITS } from '../data/curriculum';

test('A1 sound listening activity measures spoken-word recognition', () => {
  const lesson = CURRICULUM_UNITS
    .find((unit) => unit.id === 'u_a1_1')
    ?.lessons.find((item) => item.id === 'l_a1_1_1');
  assert.ok(lesson);

  const exercise = lesson.exercises.find((item) => item.id === 'ex_a1_1_3');
  assert.ok(exercise);
  assert.equal(exercise.type, 'listening');
  assert.equal(exercise.promptEn, 'Listen and choose the word you hear.');
  assert.equal(exercise.promptTr, 'Dinle ve duyduğun kelimeyi seç.');
  assert.equal(exercise.audioText, 'Sound.');
  assert.deepEqual(exercise.options, ['sound', 'round', 'sand']);
  assert.equal(exercise.answerKey, 'sound');
  assert.doesNotMatch(exercise.audioText ?? '', /spell/i);
});

