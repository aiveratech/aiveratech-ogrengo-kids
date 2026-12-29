import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = new URL('../../docs/curriculum/', import.meta.url);
const script = JSON.parse(readFileSync(fileURLToPath(new URL('colors-01-ogo-teacher-script-v1.json', root)), 'utf8'));

test('first colors micro-session is age 5-7, five minutes and non-reader friendly', () => {
  assert.equal(script.target_age_band, '5-7');
  assert.equal(script.planned_duration_minutes, 5);
  assert.equal(script.duration_seconds, 290);
  assert.equal(script.independent_reading_required, false);
  assert.equal(script.speaking_required, false);
  assert.deepEqual(script.new_spoken_targets, ['red', 'blue', 'yellow']);
});

test('every first-exposure target is modelled before a guided two-choice check', () => {
  for (const target of script.new_spoken_targets) {
    const model = script.timeline.find((step: any) => step.stage === 'model' && step.target === target);
    const guided = script.timeline.find((step: any) => step.stage === 'guided_choice' && step.target === target);
    assert.ok(model, target);
    assert.ok(guided, target);
    assert.ok(model.seconds > 0 && guided.seconds > 0, target);
    assert.equal(guided.options.length, 2, target);
    assert.equal(guided.correct, target);
    assert.ok(guided.audio_text.toLocaleLowerCase('en-US').includes(target), target);
  }
});

test('first colors session has no punitive retry or reading/speaking gate', () => {
  assert.equal(script.retry_policy.wrong_answer_penalty, false);
  assert.equal(script.retry_policy.heart_loss, false);
  assert.equal(script.retry_policy.xp_loss, false);
  assert.equal(script.retry_policy.time_penalty, false);
  assert.equal(script.retry_policy.retry_limit, null);
  assert.equal(script.independent_reading_required, false);
  assert.equal(script.speaking_required, false);
  assert.equal(script.measurement.do_not_score.includes('number_of_replays'), true);
  assert.equal(script.measurement.do_not_score.includes('response_speed'), true);
});

test('the script has a three-choice review only after all three colors were taught', () => {
  const review = script.timeline.find((step: any) => step.step_id === 'review');
  assert.ok(review);
  assert.deepEqual(review.options, ['red', 'blue', 'yellow']);
  const reviewIndex = script.timeline.indexOf(review);
  for (const target of script.new_spoken_targets) {
    const modelIndex = script.timeline.findIndex((step: any) => step.stage === 'model' && step.target === target);
    assert.ok(modelIndex < reviewIndex, target);
  }
});

test('planned timeline sums to the declared session duration', () => {
  const total = script.timeline.reduce((sum: number, step: any) => sum + step.seconds, 0);
  assert.equal(total, script.duration_seconds);
  assert.ok(total <= 7 * 60);
});
