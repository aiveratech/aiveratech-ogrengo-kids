export type MicroSessionStage =
  | 'greeting'
  | 'model'
  | 'guided_choice'
  | 'review'
  | 'completion';

export interface MicroSessionTimelineStep {
  step_id: string;
  seconds: number;
  stage: MicroSessionStage;
  target?: string;
  options?: string[];
  review_targets?: string[];
  correct?: string;
  audio_text?: string;
  teacher_tr?: string;
  teacher_en?: string;
  visual?: string;
  learner_action?: string;
  response?: string;
}

export interface MicroSessionScript {
  schema_version: string;
  session_id: string;
  lesson_id: string;
  target_age_band: string;
  status: string;
  title: { tr: string; en: string };
  duration_seconds: number;
  planned_duration_minutes: number;
  new_spoken_targets: string[];
  prerequisite_targets: string[];
  independent_reading_required: boolean;
  speaking_required: boolean;
  timeline: MicroSessionTimelineStep[];
  retry_policy: {
    wrong_answer_penalty: boolean;
    heart_loss: boolean;
    xp_loss: boolean;
    time_penalty: boolean;
    retry_limit: number | null;
  };
  [key: string]: unknown;
}

export interface MicroSessionValidationIssue {
  path: string;
  code: string;
  message: string;
}

export type MicroSessionValidationResult =
  | { ok: true; script: MicroSessionScript; issues: [] }
  | { ok: false; issues: MicroSessionValidationIssue[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Validates editorial micro-session data before it can be adapted for a player.
 * This function does not approve content, select an age band, persist progress,
 * or authorize runtime publication.
 */
export function validateMicroSessionScript(input: unknown): MicroSessionValidationResult {
  const issues: MicroSessionValidationIssue[] = [];
  const add = (path: string, code: string, message: string) => issues.push({ path, code, message });

  if (!isRecord(input)) {
    return {
      ok: false,
      issues: [{ path: '$', code: 'invalid_root', message: 'Script must be a JSON object.' }],
    };
  }

  const script = input;
  for (const key of ['schema_version', 'session_id', 'lesson_id', 'target_age_band', 'status']) {
    if (!isNonEmptyString(script[key])) add(key, 'required_string', `${key} must be a non-empty string.`);
  }

  if (script.schema_version !== '1.0.0') {
    add('schema_version', 'unsupported_version', 'Only schema version 1.0.0 is currently supported.');
  }
  if (script.target_age_band !== '5-7') {
    add('target_age_band', 'unsupported_age_band', 'This adapter currently validates only the proposed 5-7 editorial band.');
  }
  if (script.status !== 'editorial_script_pending_child_pedagogy_audio_visual_review') {
    add('status', 'not_editorial_draft', 'Only the known editorial-draft status is accepted; this validator does not publish content.');
  }
  if (!isRecord(script.title) || !isNonEmptyString(script.title.tr) || !isNonEmptyString(script.title.en)) {
    add('title', 'invalid_localized_title', 'A non-empty Turkish and English title is required.');
  }

  if (!Number.isInteger(script.duration_seconds) || (script.duration_seconds as number) <= 0 || (script.duration_seconds as number) > 420) {
    add('duration_seconds', 'invalid_duration', 'Session duration must be a positive integer no longer than seven minutes.');
  }
  if (!Number.isInteger(script.planned_duration_minutes) || (script.planned_duration_minutes as number) <= 0) {
    add('planned_duration_minutes', 'invalid_planned_duration', 'Planned duration must be a positive integer.');
  }

  if (!Array.isArray(script.new_spoken_targets) || script.new_spoken_targets.length === 0 ||
      !script.new_spoken_targets.every(isNonEmptyString)) {
    add('new_spoken_targets', 'invalid_targets', 'At least one non-empty new spoken target is required.');
  }
  if (!Array.isArray(script.prerequisite_targets) || !script.prerequisite_targets.every(isNonEmptyString)) {
    add('prerequisite_targets', 'invalid_prerequisites', 'Prerequisite targets must be an array of non-empty strings.');
  }
  if (script.independent_reading_required !== false) {
    add('independent_reading_required', 'reading_gate_forbidden', 'The first child micro-session must not require independent reading.');
  }
  if (script.speaking_required !== false) {
    add('speaking_required', 'speaking_gate_forbidden', 'The first child micro-session must not require spoken output.');
  }

  if (!isRecord(script.retry_policy)) {
    add('retry_policy', 'missing_retry_policy', 'A retry policy object is required.');
  } else {
    for (const key of ['wrong_answer_penalty', 'heart_loss', 'xp_loss', 'time_penalty']) {
      if (script.retry_policy[key] !== false) {
        add(`retry_policy.${key}`, 'penalty_forbidden', `${key} must be false.`);
      }
    }
    if (script.retry_policy.retry_limit !== null) {
      add('retry_policy.retry_limit', 'retry_limit_forbidden', 'Retry limit must be null (unlimited supportive retries).');
    }
  }

  if (!Array.isArray(script.timeline) || script.timeline.length === 0) {
    add('timeline', 'missing_timeline', 'Timeline must contain at least one step.');
  } else {
    const steps = script.timeline;
    const stepIds = new Set<string>();
    const targets = Array.isArray(script.new_spoken_targets) ? script.new_spoken_targets.filter(isNonEmptyString) : [];
    const prerequisites = Array.isArray(script.prerequisite_targets) ? script.prerequisite_targets.filter(isNonEmptyString) : [];
    const knownTargets = new Set([...targets, ...prerequisites]);
    const modelIndex = new Map<string, number>();
    let totalSeconds = 0;

    steps.forEach((rawStep, index) => {
      const path = `timeline[${index}]`;
      if (!isRecord(rawStep)) {
        add(path, 'invalid_step', 'Each timeline step must be an object.');
        return;
      }
      const step = rawStep;
      if (!isNonEmptyString(step.step_id)) add(`${path}.step_id`, 'required_string', 'Step ID is required.');
      else if (stepIds.has(step.step_id)) add(`${path}.step_id`, 'duplicate_step_id', 'Step IDs must be unique.');
      else stepIds.add(step.step_id);

      if (!Number.isInteger(step.seconds) || (step.seconds as number) <= 0) {
        add(`${path}.seconds`, 'invalid_step_duration', 'Step duration must be a positive integer.');
      } else totalSeconds += step.seconds as number;

      const validStages = ['greeting', 'model', 'guided_choice', 'review', 'completion'];
      if (typeof step.stage !== 'string' || !validStages.includes(step.stage)) {
        add(`${path}.stage`, 'invalid_stage', 'Step stage is not supported.');
        return;
      }

      if (step.stage === 'model') {
        if (!isNonEmptyString(step.target) || !targets.includes(step.target)) {
          add(`${path}.target`, 'unknown_model_target', 'Model step must introduce a declared new spoken target.');
        } else if (!modelIndex.has(step.target)) {
          modelIndex.set(step.target, index);
        }
        if (!isNonEmptyString(step.audio_text) || !step.audio_text.toLocaleLowerCase('en-US').includes(String(step.target).toLocaleLowerCase('en-US'))) {
          add(`${path}.audio_text`, 'model_audio_mismatch', 'Model audio must contain its target word.');
        }
      }

      if (step.stage === 'guided_choice') {
        if (!isNonEmptyString(step.target) || !knownTargets.has(step.target)) {
          add(`${path}.target`, 'unknown_guided_target', 'Guided choice must use a declared new or prerequisite target.');
        } else {
          const modeledAt = modelIndex.get(step.target);
          if (targets.includes(step.target) && (modeledAt === undefined || modeledAt >= index)) {
            add(`${path}.target`, 'target_not_previously_modelled', 'A new target must be modelled before its guided check.');
          }
        }
        if (!Array.isArray(step.options) || step.options.length !== 2 ||
            !step.options.every((option: unknown) => typeof option === 'string' && knownTargets.has(option))) {
          add(`${path}.options`, 'invalid_guided_options', 'Guided practice must present exactly two declared targets.');
        }
        if (typeof step.correct !== 'string' || !Array.isArray(step.options) || !step.options.includes(step.correct)) {
          add(`${path}.correct`, 'invalid_correct_option', 'Correct answer must be one of the two guided options.');
        } else if (step.correct !== step.target) {
          add(`${path}.correct`, 'guided_answer_target_mismatch', 'The correct option must match the word being taught and heard.');
        }
        if (!isNonEmptyString(step.audio_text)) {
          add(`${path}.audio_text`, 'missing_guided_audio', 'Guided listening choice requires target audio text.');
        }
      }

      if (step.stage === 'review') {
        const allModelledBeforeReview = targets.every((target) => {
          const at = modelIndex.get(target);
          return at !== undefined && at < index;
        });
        if (!allModelledBeforeReview) {
          add(path, 'review_before_teaching_complete', 'Review cannot occur until every new target has been modelled.');
        }
        if (!Array.isArray(step.options) || step.options.length < 2 ||
            !step.options.every((option: unknown) => typeof option === 'string' && knownTargets.has(option))) {
          add(`${path}.options`, 'invalid_review_options', 'Review options must use declared targets.');
        }
        const reviewTargets = step.review_targets;
        if (!Array.isArray(reviewTargets) || reviewTargets.length === 0 ||
            !reviewTargets.every((target: unknown) => typeof target === 'string' && knownTargets.has(target))) {
          add(`${path}.review_targets`, 'invalid_review_targets', 'Review must declare an explicit sequence of known target prompts.');
        } else if (targets.some((target) => !reviewTargets.includes(target))) {
          add(`${path}.review_targets`, 'review_target_coverage_gap', 'Review must include every newly taught target.');
        } else {
          const reviewOptions = step.options;
          if (!Array.isArray(reviewOptions) || reviewTargets.some((target) => !reviewOptions.includes(target))) {
            add(`${path}.review_targets`, 'review_target_not_selectable', 'Every review prompt target must be present among the selectable options.');
          }
        }
        if (step.correct !== 'varies_by_prompt') {
          add(`${path}.correct`, 'invalid_review_answer', 'Variable review prompts must declare correct as varies_by_prompt.');
        }
      }

      for (const key of ['teacher_tr', 'teacher_en', 'visual', 'learner_action', 'response']) {
        if (step[key] !== undefined && !isNonEmptyString(step[key])) {
          add(`${path}.${key}`, 'invalid_optional_text', `${key} must be a non-empty string when provided.`);
        }
      }
    });

    if (Number.isInteger(script.duration_seconds) && totalSeconds !== script.duration_seconds) {
      add('duration_seconds', 'timeline_duration_mismatch', 'Timeline step durations must sum to duration_seconds.');
    }
    if (steps[0] && isRecord(steps[0]) && steps[0].stage !== 'greeting') {
      add('timeline[0].stage', 'greeting_must_be_first', 'The first step must be a greeting.');
    }
    if (steps[steps.length - 1] && isRecord(steps[steps.length - 1]) && steps[steps.length - 1].stage !== 'completion') {
      add(`timeline[${steps.length - 1}].stage`, 'completion_must_be_last', 'The last step must be completion.');
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, script: script as unknown as MicroSessionScript, issues: [] };
}
