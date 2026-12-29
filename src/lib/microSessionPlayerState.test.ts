import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { validateMicroSessionScript } from './microSessionScript';
import {
  advanceMicroSession,
  completeMicroSession,
  createMicroSessionRuntimeState,
  getActiveMicroSessionStep,
  getActiveMicroSessionTarget,
  retryMicroSessionStep,
  selectMicroSessionOption,
  startMicroSession,
  toggleMicroSessionPause,
} from './microSessionPlayerState';

const scriptUrl = new URL('../../docs/curriculum/colors-01-ogo-teacher-script-v1.json', import.meta.url);
const parsed = JSON.parse(readFileSync(fileURLToPath(scriptUrl), 'utf8'));
const validation = validateMicroSessionScript(parsed);
if (!validation.ok) throw new Error(validation.issues.map((issue) => issue.message).join('; '));
const script = validation.script;

test('session begins after the authored greeting and is idempotent', () => {
  const initial = createMicroSessionRuntimeState();
  const started = startMicroSession(initial, script);
  assert.equal(started.started, true);
  assert.equal(getActiveMicroSessionStep(script, started)?.stage, 'model');
  assert.equal(startMicroSession(started, script), started);
});

test('a model step advances without requiring a spoken or written response', () => {
  const state = startMicroSession(createMicroSessionRuntimeState(), script);
  const next = advanceMicroSession(state, script);
  assert.equal(getActiveMicroSessionStep(script, next)?.stage, 'guided_choice');
});

test('incorrect choices never advance and can be retried without penalty', () => {
  let state = startMicroSession(createMicroSessionRuntimeState(), script);
  state = advanceMicroSession(state, script);
  const beforeIndex = state.stepIndex;
  state = selectMicroSessionOption(state, script, 'blue');
  assert.equal(state.feedback, 'retry');
  assert.equal(advanceMicroSession(state, script).stepIndex, beforeIndex);
  state = retryMicroSessionStep(state);
  assert.equal(state.selectedOption, null);
  assert.equal(state.feedback, null);
  assert.equal(state.stepIndex, beforeIndex);
});

test('correct guided choice advances only after learner confirmation', () => {
  let state = startMicroSession(createMicroSessionRuntimeState(), script);
  state = advanceMicroSession(state, script);
  state = selectMicroSessionOption(state, script, 'red');
  assert.equal(state.feedback, 'correct');
  state = advanceMicroSession(state, script);
  assert.equal(getActiveMicroSessionStep(script, state)?.stage, 'model');
  assert.equal(getActiveMicroSessionTarget(getActiveMicroSessionStep(script, state), 0), 'blue');
});

test('review presents one explicit target at a time and requires a correct choice', () => {
  let state = startMicroSession(createMicroSessionRuntimeState(), script);
  for (const target of ['red', 'blue', 'yellow']) {
    state = advanceMicroSession(state, script);
    state = advanceMicroSession(state, script);
    state = selectMicroSessionOption(state, script, target);
    state = advanceMicroSession(state, script);
  }
  assert.equal(getActiveMicroSessionStep(script, state)?.stage, 'review');
  assert.equal(getActiveMicroSessionTarget(getActiveMicroSessionStep(script, state), state.reviewPromptIndex), 'red');
  state = selectMicroSessionOption(state, script, 'blue');
  assert.equal(state.feedback, 'retry');
  state = retryMicroSessionStep(state);
  state = selectMicroSessionOption(state, script, 'red');
  state = advanceMicroSession(state, script);
  assert.equal(getActiveMicroSessionTarget(getActiveMicroSessionStep(script, state), state.reviewPromptIndex), 'blue');
  state = selectMicroSessionOption(state, script, 'blue');
  state = advanceMicroSession(state, script);
  assert.equal(getActiveMicroSessionTarget(getActiveMicroSessionStep(script, state), state.reviewPromptIndex), 'yellow');
});

test('pause blocks progression and can be resumed without losing the current step', () => {
  let state = startMicroSession(createMicroSessionRuntimeState(), script);
  state = toggleMicroSessionPause(state);
  const pausedIndex = state.stepIndex;
  assert.equal(advanceMicroSession(state, script).stepIndex, pausedIndex);
  state = toggleMicroSessionPause(state);
  assert.equal(state.paused, false);
  assert.equal(advanceMicroSession(state, script).stepIndex, pausedIndex + 1);
});

test('completion is idempotent and does not award progress or XP', () => {
  let state = startMicroSession(createMicroSessionRuntimeState(), script);
  while (getActiveMicroSessionStep(script, state)?.stage !== 'completion') {
    const step = getActiveMicroSessionStep(script, state);
    if (step?.stage === 'guided_choice' || step?.stage === 'review') {
      const target = getActiveMicroSessionTarget(step, state.reviewPromptIndex);
      assert.ok(target);
      state = selectMicroSessionOption(state, script, target);
    }
    state = advanceMicroSession(state, script);
  }
  state = completeMicroSession(state);
  assert.equal(state.completed, true);
  assert.equal(completeMicroSession(state), state);
  assert.equal('xpEarned' in state, false);
});
