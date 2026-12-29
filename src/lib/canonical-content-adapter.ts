import type { ExerciseItem, ExerciseType, MatchPair } from '../types';

/**
 * Canonical v1 activity adapter.
 *
 * This adapter deliberately retains the complete canonical activity alongside
 * the legacy renderer projection. The projection is not proof that the current
 * LessonPlayer can execute every canonical feature.
 */

export type CanonicalActivityV1 = {
  id: string;
  type: ExerciseType;
  prompt: { en: string; tr: string };
  explanation: { en: string; tr: string };
  difficulty: 1 | 2 | 3;
  instruction?: { en: string; tr: string };
  options?: string[];
  answer_key?: string;
  accepted_answers?: string[];
  pairs?: Array<{ left: string; right: string }>;
  words_to_order?: string[];
  display_text?: string;
  reading_passage?: string;
  audio?: {
    asset_id: string;
    status: 'required' | 'planned' | 'available' | 'verified' | 'blocked';
    locale: 'en-US' | 'en-GB' | 'en-AU' | 'en-CA';
    transcript: string;
    uri?: string;
    tts_fallback?: boolean;
    checksum_sha256?: string;
  };
  image?: {
    asset_id: string;
    kind: 'image' | 'illustration' | 'icon' | 'audio';
    status: 'required' | 'planned' | 'available' | 'verified' | 'blocked';
    alt_text: { en: string; tr: string };
    uri?: string;
    license?: string;
    checksum_sha256?: string;
  };
  rubric?: Array<{
    criterion: string;
    weight: number;
    description: { en: string; tr: string };
  }>;
  scoring_method?: string;
  privacy_note?: string;
  [key: string]: unknown;
};

export type AdapterIssueCode =
  | 'missing_answer_key'
  | 'accepted_answers_not_supported_by_renderer'
  | 'fill_blank_requires_options'
  | 'audio_not_verified'
  | 'image_not_verified'
  | 'rubric_not_consumed_by_renderer'
  | 'scoring_method_not_consumed_by_renderer'
  | 'renderer_support_not_confirmed';

export interface AdaptedCanonicalActivity {
  /** Legacy projection consumed by existing app types. */
  exercise: ExerciseItem;
  /** Original canonical payload; never discard this when persisting/importing. */
  source: CanonicalActivityV1;
  /** Explicit limitations; an empty list does not replace schema validation. */
  issues: Array<{ code: AdapterIssueCode; detail: string }>;
  /** False means the current LessonPlayer needs work before this is executable. */
  renderableByCurrentLessonPlayer: boolean;
}

const supportedTypes: readonly ExerciseType[] = [
  'multiple_choice',
  'word_matching',
  'sentence_ordering',
  'fill_blank',
  'listening',
  'image_vocab',
  'translation',
  'spelling',
  'pronunciation',
  'reading',
  'writing',
  'speaking',
];

function firstAnswer(activity: CanonicalActivityV1): string {
  return activity.answer_key ?? activity.accepted_answers?.[0] ?? '';
}

/**
 * Projects canonical v1 into the existing ExerciseItem shape without losing
 * canonical-only data: callers must retain the returned source object.
 */
export function adaptCanonicalActivity(
  activity: CanonicalActivityV1,
): AdaptedCanonicalActivity {
  if (!supportedTypes.includes(activity.type)) {
    throw new Error(`Unsupported canonical activity type: ${String(activity.type)}`);
  }

  const issues: AdaptedCanonicalActivity['issues'] = [];
  const hasAnswer = Boolean(activity.answer_key || activity.accepted_answers?.length);

  if (!hasAnswer && !['word_matching', 'writing', 'speaking'].includes(activity.type)) {
    issues.push({
      code: 'missing_answer_key',
      detail: 'No answer_key or accepted_answers is available for the legacy projection.',
    });
  }
  // accepted_answers are projected into ExerciseItem and consumed by the
  // current answer evaluator for supported objective/free-text exercise types.
  // The current LessonPlayer supports both option-based and free-text fill_blank.
  if (activity.audio && activity.audio.status !== 'verified') {
    issues.push({
      code: 'audio_not_verified',
      detail: `Audio asset ${activity.audio.asset_id} is ${activity.audio.status}, not verified.`,
    });
  }
  if (activity.image && activity.image.status !== 'verified') {
    issues.push({
      code: 'image_not_verified',
      detail: `Image asset ${activity.image.asset_id} is ${activity.image.status}, not verified.`,
    });
  }
  if (activity.rubric?.length) {
    issues.push({
      code: 'rubric_not_consumed_by_renderer',
      detail: 'Weighted rubric is preserved in source but not evaluated by the current LessonPlayer contract.',
    });
  }
  if (activity.scoring_method) {
    issues.push({
      code: 'scoring_method_not_consumed_by_renderer',
      detail: `Canonical scoring method ${activity.scoring_method} is retained but not selected by the current renderer.`,
    });
  }
  issues.push({
    code: 'renderer_support_not_confirmed',
    detail: 'This projection has not been runtime-tested against the LessonPlayer UI.',
  });

  const pairs: MatchPair[] | undefined = activity.pairs?.map(({ left, right }) => ({
    left,
    right,
  }));

  const exercise: ExerciseItem = {
    id: activity.id,
    type: activity.type,
    promptEn: activity.prompt.en,
    promptTr: activity.prompt.tr,
    displayText: activity.display_text,
    audioText: activity.audio?.transcript,
    audioAsset: activity.audio
      ? {
          assetId: activity.audio.asset_id,
          status: activity.audio.status,
          locale: activity.audio.locale,
          transcript: activity.audio.transcript,
          uri: activity.audio.uri,
          ttsFallback: activity.audio.tts_fallback,
          checksumSha256: activity.audio.checksum_sha256,
        }
      : undefined,
    readingPassage: activity.reading_passage,
    options: activity.options ? [...activity.options] : undefined,
    pairs,
    wordsToOrder: activity.words_to_order ? [...activity.words_to_order] : undefined,
    answerKey: firstAnswer(activity),
    acceptedAnswers: activity.accepted_answers ? [...activity.accepted_answers] : undefined,
    explanationEn: activity.explanation.en,
    explanationTr: activity.explanation.tr,
    assessmentCriteria: activity.rubric
      ?.map((item) => `${item.criterion} (${item.weight}): ${item.description.en} / ${item.description.tr}`)
      .join('\n'),
    difficulty: activity.difficulty,
  };

  return {
    exercise,
    source: activity,
    issues,
    renderableByCurrentLessonPlayer: issues.length === 0,
  };
}
