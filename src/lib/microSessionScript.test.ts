import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { validateMicroSessionScript } from './microSessionScript';

const scriptUrl = new URL('../../docs/curriculum/colors-01-ogo-teacher-script-v1.json', import.meta.url);
const source = JSON.parse(readFileSync(fileURLToPath(scriptUrl), 'utf8')) as Record<string, any>;

test('validates the editorial colors script without treating it as publication approval', () => {
  const result = validateMicroSessionScript(source);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.script.session_id, 'colors-01');
    assert.equal(result.script.status, 'editorial_script_pending_child_pedagogy_audio_visual_review');
  }
});

test('rejects an unknown age band and unsupported publication status', () => {
  const changed = { ...source, target_age_band: '8-9', status: 'published' };
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((issue) => issue.code === 'unsupported_age_band'));
    assert.ok(result.issues.some((issue) => issue.code === 'not_editorial_draft'));
  }
});

test('rejects a guided choice that appears before its target model', () => {
  const changed = structuredClone(source);
  const modelIndex = changed.timeline.findIndex((step: any) => step.step_id === 'model-red');
  const guidedIndex = changed.timeline.findIndex((step: any) => step.step_id === 'guided-red');
  [changed.timeline[modelIndex], changed.timeline[guidedIndex]] =
    [changed.timeline[guidedIndex], changed.timeline[modelIndex]];
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === 'target_not_previously_modelled'));
});

test('rejects punitive retry settings and a required spoken response', () => {
  const changed = structuredClone(source);
  changed.retry_policy.heart_loss = true;
  changed.speaking_required = true;
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((issue) => issue.code === 'penalty_forbidden'));
    assert.ok(result.issues.some((issue) => issue.code === 'speaking_gate_forbidden'));
  }
});

test('rejects a duration mismatch and duplicate step identifiers', () => {
  const changed = structuredClone(source);
  changed.duration_seconds += 1;
  changed.timeline[1].step_id = changed.timeline[0].step_id;
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((issue) => issue.code === 'timeline_duration_mismatch'));
    assert.ok(result.issues.some((issue) => issue.code === 'duplicate_step_id'));
  }
});

test('rejects a review stage before all new targets have been modelled', () => {
  const changed = structuredClone(source);
  const reviewIndex = changed.timeline.findIndex((step: any) => step.step_id === 'review');
  const yellowIndex = changed.timeline.findIndex((step: any) => step.step_id === 'model-yellow');
  [changed.timeline[reviewIndex], changed.timeline[yellowIndex]] =
    [changed.timeline[yellowIndex], changed.timeline[reviewIndex]];
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === 'review_before_teaching_complete'));
});

test('rejects empty or non-object input safely', () => {
  const result = validateMicroSessionScript(null);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.issues[0].code, 'invalid_root');
});

test('review script declares every taught color as an explicit prompt', () => {
  const review = source.timeline.find((step: any) => step.step_id === 'review');
  assert.deepEqual(review.review_targets, ['red', 'blue', 'yellow']);
});

test('rejects a review step with an incomplete prompt sequence', () => {
  const changed = structuredClone(source);
  const review = changed.timeline.find((step: any) => step.step_id === 'review');
  review.review_targets = ['red', 'blue'];
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === 'review_target_coverage_gap'));
});

test('rejects a guided answer key that does not match the spoken target', () => {
  const changed = structuredClone(source);
  const guided = changed.timeline.find((step: any) => step.step_id === 'guided-red');
  guided.correct = 'blue';
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === 'guided_answer_target_mismatch'));
});

test('rejects a review prompt that is not among the selectable cards', () => {
  const changed = structuredClone(source);
  const review = changed.timeline.find((step: any) => step.step_id === 'review');
  review.options = ['red', 'blue'];
  const result = validateMicroSessionScript(changed);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.issues.some((issue) => issue.code === 'review_target_not_selectable'));
});
