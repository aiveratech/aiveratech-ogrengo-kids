import type { MicroSessionScript, MicroSessionTimelineStep } from './microSessionScript';

export interface MicroSessionRuntimeState {
  stepIndex: number;
  reviewPromptIndex: number;
  selectedOption: string | null;
  feedback: 'correct' | 'retry' | null;
  started: boolean;
  paused: boolean;
  completed: boolean;
}

export function createMicroSessionRuntimeState(): MicroSessionRuntimeState {
  return {
    stepIndex: 0,
    reviewPromptIndex: 0,
    selectedOption: null,
    feedback: null,
    started: false,
    paused: false,
    completed: false,
  };
}

export function getActiveMicroSessionStep(
  script: MicroSessionScript,
  state: MicroSessionRuntimeState,
): MicroSessionTimelineStep | null {
  return script.timeline[state.stepIndex] ?? null;
}

export function getActiveMicroSessionTarget(
  step: MicroSessionTimelineStep | null,
  reviewPromptIndex: number,
): string | null {
  if (!step) return null;
  if (step.stage === 'model' || step.stage === 'guided_choice') return step.target ?? null;
  if (step.stage === 'review' && Array.isArray(step.review_targets)) {
    return step.review_targets[reviewPromptIndex] ?? null;
  }
  return null;
}

export function startMicroSession(
  state: MicroSessionRuntimeState,
  script: MicroSessionScript,
): MicroSessionRuntimeState {
  if (state.started || state.completed) return state;
  const firstTeachingIndex = script.timeline.findIndex((step) => step.stage !== 'greeting');
  return {
    ...state,
    started: true,
    stepIndex: firstTeachingIndex < 0 ? 0 : firstTeachingIndex,
  };
}

export function selectMicroSessionOption(
  state: MicroSessionRuntimeState,
  script: MicroSessionScript,
  option: string,
): MicroSessionRuntimeState {
  if (!state.started || state.paused || state.completed || state.feedback === 'correct') return state;
  const step = getActiveMicroSessionStep(script, state);
  if (!step || (step.stage !== 'guided_choice' && step.stage !== 'review')) return state;
  if (!step.options?.includes(option)) return state;
  const target = getActiveMicroSessionTarget(step, state.reviewPromptIndex);
  if (!target) return state;
  return {
    ...state,
    selectedOption: option,
    feedback: option === target ? 'correct' : 'retry',
  };
}

export function retryMicroSessionStep(state: MicroSessionRuntimeState): MicroSessionRuntimeState {
  if (state.completed || state.feedback !== 'retry') return state;
  return { ...state, selectedOption: null, feedback: null };
}

export function advanceMicroSession(
  state: MicroSessionRuntimeState,
  script: MicroSessionScript,
): MicroSessionRuntimeState {
  if (!state.started || state.paused || state.completed) return state;
  const step = getActiveMicroSessionStep(script, state);
  if (!step) return state;

  if (step.stage === 'guided_choice' && state.feedback !== 'correct') return state;
  if (step.stage === 'review') {
    if (state.feedback !== 'correct') return state;
    const reviewTargets = Array.isArray(step.review_targets) ? step.review_targets : [];
    if (state.reviewPromptIndex + 1 < reviewTargets.length) {
      return {
        ...state,
        reviewPromptIndex: state.reviewPromptIndex + 1,
        selectedOption: null,
        feedback: null,
      };
    }
  }

  return {
    ...state,
    stepIndex: Math.min(state.stepIndex + 1, script.timeline.length - 1),
    reviewPromptIndex: 0,
    selectedOption: null,
    feedback: null,
  };
}

export function toggleMicroSessionPause(state: MicroSessionRuntimeState): MicroSessionRuntimeState {
  if (!state.started || state.completed) return state;
  return { ...state, paused: !state.paused };
}

export function completeMicroSession(state: MicroSessionRuntimeState): MicroSessionRuntimeState {
  if (state.completed) return state;
  return { ...state, completed: true, paused: false };
}
