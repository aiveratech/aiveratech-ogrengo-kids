import type { CurriculumUnit, ExerciseItem, LessonItem } from '../types';
import actionsDraft from '../../docs/curriculum/pre-a1-actions-micro-sessions-v1.json';
import bodyDraft from '../../docs/curriculum/pre-a1-body-parts-micro-sessions-v1.json';
import familyDraft from '../../docs/curriculum/pre-a1-family-micro-sessions-v1.json';
import numbersDraft from '../../docs/curriculum/pre-a1-numbers-micro-sessions-v1.json';
import shapesDraft from '../../docs/curriculum/pre-a1-shapes-micro-sessions-v1.json';
import foodDraft from '../../docs/curriculum/pre-a1-food-drinks-micro-sessions-v1.json';
import clothesDraft from '../../docs/curriculum/pre-a1-clothes-micro-sessions-v1.json';
import toysDraft from '../../docs/curriculum/pre-a1-toys-micro-sessions-v1.json';
import colorsDraft from '../../docs/curriculum/pre-a1-colors-micro-sessions-v1.json';
import animalsDraft from '../../docs/curriculum/pre-a1-animals-micro-sessions-v1.json';

type Bilingual = string | { en?: string; tr?: string };
type Target = string | { id?: string; en?: string; tr?: string; pronunciation?: string };
type Phase = {
  id?: string;
  type?: string;
  stage?: string;
  target?: Target;
  teacher_en?: string;
  support_tr?: string;
  choices?: string[];
  options?: string[];
  correct?: string;
  feedback?: string;
  feedback_correct_en?: string;
};
type Session = {
  id: string;
  title: Bilingual;
  duration_seconds?: number;
  new_targets?: Target[];
  review_targets?: Target[];
  phases?: Phase[];
  timeline?: Phase[];
};
type Draft = {
  content_id: string;
  title: Bilingual;
  sessions?: Session[];
  modules?: Array<{ sessions?: Session[] }>;
};

const titleTranslations: Record<string, string> = {
  'actions-01': 'Hareket Edelim',
  'actions-02': 'Günlük Eylemler',
  'actions-03': 'Ne Yapıyorlar?',
  'actions-04': 'Eylemleri Tekrar Edelim',
  'body-01': 'Yüz – 1. Bölüm',
  'body-02': 'Yüz – 2. Bölüm',
  'body-03': 'Kollar ve Bacaklar',
  'body-04': 'Vücudumuzu Tekrar Edelim',
  'family-01': 'Ailedeki Kişiler',
  'family-02': 'Kardeşler ve Bebekler',
  'family-03': 'Dedeler ve Arkadaşlar',
  'family-04': 'Aile ve Arkadaşları Tekrar Edelim',
  'numbers-01': '1, 2 ve 3',
  'numbers-02': '4, 5 ve 6',
  'numbers-03': '7, 8, 9 ve 10',
  'numbers-04': '1–10 Tekrar',
  'shapes-01': 'İlk Şekiller',
  'shapes-02': 'Yeni Şekiller',
  'shapes-03': 'Çevremizdeki Şekiller',
  'shapes-04': 'Şekilleri Tekrar Edelim',
  'food-01': 'Meyveler',
  'food-02': 'Günlük Yiyecek ve İçecekler',
  'food-03': 'Diğer Yiyecek ve İçecekler',
  'food-04': 'Yiyecek ve İçecekleri Tekrar Edelim',
  'clothes-01': 'Günlük Giysiler',
  'clothes-02': 'Ayakkabılar ve Aksesuarlar',
  'clothes-03': 'Farklı Havalara Uygun Giysiler',
  'clothes-04': 'Giysileri Tekrar Edelim',
  'toys-01': 'Oynayabileceğimiz Şeyler',
  'toys-02': 'Oyuncak Taşıtlar',
  'toys-03': 'Oyun Zamanı Kelimeleri',
  'toys-04': 'Oyuncakları Tekrar Edelim',
};

function bilingual(value: Bilingual | undefined, fallback = '') {
  if (typeof value === 'string') return { en: value, tr: fallback || value };
  return { en: value?.en || fallback, tr: value?.tr || fallback || value?.en || '' };
}

function targetText(value: Target | undefined): string {
  if (typeof value === 'string') return value;
  return value?.en || value?.id || '';
}

function targetTranslation(value: Target | undefined): string {
  if (typeof value === 'string') return value;
  return value?.tr || value?.en || value?.id || '';
}

function vocabId(value: string): string {
  return `v_kids_${value.trim().toLocaleLowerCase('en-US').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
}

function sessionList(draft: Draft): Session[] {
  if (Array.isArray(draft.sessions)) return draft.sessions;
  return (draft.modules || []).flatMap((module) => module.sessions || []);
}

function phaseList(session: Session): Phase[] {
  return session.phases || session.timeline || [];
}

function makeExercise(
  contentId: string,
  sessionId: string,
  phaseId: string,
  target: string,
  options: string[],
  answer: string,
  promptEn: string,
  promptTr: string,
  explanationEn: string,
  explanationTr: string,
): ExerciseItem {
  return {
    id: `ex_kids_${contentId}_${sessionId}_${phaseId}`,
    type: 'listening',
    promptEn,
    promptTr,
    displayText: target,
    audioText: target,
    options,
    answerKey: answer,
    explanationEn,
    explanationTr,
    difficulty: 1,
  };
}

function buildDraftUnit(draft: Draft, unitNumber: number): CurriculumUnit {
  const sessions = sessionList(draft);
  const contentId = draft.content_id;
  const title = bilingual(draft.title);
  const unitTitleTr: Record<string, string> = {
    'pre-a1-actions-micro-sessions-v1': 'Eylemler',
    'pre-a1-body-parts-micro-sessions-v1': 'Vücudum',
    'pre-a1-family-micro-sessions-v1': 'Aile ve Arkadaşlar',
    'pre-a1-numbers-micro-sessions-v1': '1–10 Sayıları',
    'pre-a1-shapes-micro-sessions-v1': 'Şekiller',
    'pre-a1-food-drinks-micro-sessions-v1': 'Yiyecek ve İçecekler',
    'pre-a1-clothes-micro-sessions-v1': 'Giysiler',
    'pre-a1-toys-micro-sessions-v1': 'Oyuncaklar',
    'pre-a1-colors-micro-sessions-v1': 'Renkler',
    'pre-a1-animals-micro-sessions-v1': 'Hayvanlar',
  };
  const allTargets = sessions
    .filter((session) => (session.new_targets || []).length > 0)
    .flatMap((session) => (session.new_targets || []).map(targetText))
    .filter(Boolean);
  const uniqueTargets = [...new Set(allTargets)];

  const lessons: LessonItem[] = sessions.map((session, index) => {
    const sessionTitle = bilingual(session.title);
    const sessionTitleTr = typeof session.title === 'string' ? (titleTranslations[session.id] || session.title) : (session.title.tr || session.title.en || '');
    const phases = phaseList(session);
    const guided = phases.filter((phase) => ['guided_choice', 'guided-choice'].includes(phase.type || phase.stage || ''));
    let exercises = guided.map((phase, phaseIndex) => {
      const target = targetText(phase.target);
      const options = phase.choices || phase.options || [];
      const answer = phase.correct || target;
      return makeExercise(
        contentId,
        session.id,
        phase.id || String(phaseIndex + 1),
        target || answer,
        options,
        answer,
        phase.teacher_en || `Listen and choose: ${target}`,
        phase.support_tr || 'Dinle ve doğru kelimeyi seç.',
        phase.feedback || phase.feedback_correct_en || 'Great work. Listen once more.',
        phase.support_tr || 'Harika! Bir kez daha dinleyelim.',
      );
    });

    if (guided.length === 0) {
      const reviewTargets = session.review_targets?.map(targetText).filter(Boolean) || uniqueTargets;
      exercises = reviewTargets.map((target, reviewIndex) => {
        const targetIndex = uniqueTargets.indexOf(target);
        const distractor = uniqueTargets[(Math.max(0, targetIndex) + 1) % uniqueTargets.length] || target;
        return makeExercise(
          contentId,
          session.id,
          `review-${reviewIndex + 1}`,
          target,
          [target, distractor],
          target,
          `Listen and choose: ${target}`,
          'Dinle ve doğru kelimeyi seç.',
          `The word is ${target}. Listen again.`,
          `Doğru kelime: ${target}. Bir kez daha dinle.`,
        );
      });
    }

    const lessonId = `l_kids_${session.id}`;
    return {
      id: lessonId,
      unitId: `u_kids_${contentId}`,
      lessonNumber: index + 1,
      titleEn: sessionTitle.en,
      titleTr: sessionTitleTr,
      lessonType: 'listening',
      objectiveEn: `Recognize and understand key words in ${title.en}.`,
      objectiveTr: `${title.tr} konusundaki temel İngilizce kelimeleri dinleyerek tanı.`,
      xpReward: 15,
      estimatedMinutes: Math.max(3, Math.round((session.duration_seconds || 240) / 60)),
      introSummaryEn: `Listen, learn and choose the words in ${sessionTitle.en}.`,
      introSummaryTr: `${sessionTitleTr} konusunu dinle, öğren ve doğru kelimeleri seç.`,
      exercises,
    };
  });

  return {
    id: `u_kids_${contentId}`,
    cefr: 'Pre-A1',
    unitNumber,
    titleEn: title.en,
    titleTr: typeof draft.title === 'string' ? (unitTitleTr[contentId] || draft.title) : (draft.title.tr || draft.title.en || ''),
    objectiveEn: `Recognize and understand familiar words about ${title.en.toLowerCase()}.`,
    objectiveTr: `${unitTitleTr[contentId] || title.tr} konusundaki temel İngilizce kelimeleri tanı.`,
    status: 'preview',
    grammar: {
      id: `g_kids_${contentId}`,
      titleEn: 'Listen and choose',
      titleTr: 'Dinle ve seç',
      summaryEn: 'Listen to the word, then choose the matching answer.',
      summaryTr: 'Kelimeyi dinle ve doğru seçeneği işaretle.',
      examples: [{ en: 'Listen. Choose.', tr: 'Dinle. Seç.' }],
    },
    vocabIds: uniqueTargets.map(vocabId),
    lessons,
  };
}

const drafts = [
  colorsDraft,
  animalsDraft,
  numbersDraft,
  shapesDraft,
  bodyDraft,
  familyDraft,
  foodDraft,
  clothesDraft,
  toysDraft,
  actionsDraft,
] as unknown as Draft[];

// The legacy Pre-A1 starter unit already occupies unit_number 1 in this course.
// Start the ten Kids units at 2 to satisfy UNIQUE(course_id, unit_number).
export const PRE_A1_KIDS_UNITS: CurriculumUnit[] = drafts.map((draft, index) =>
  buildDraftUnit(draft, index + 2),
);


// Stable vocabulary records make every editorial Pre-A1 target available in WordsHub and SRS.
const preA1VocabById = new Map<string, import('../types').VocabItem>();
for (const draft of drafts) {
  const unitId = `u_kids_${draft.content_id}`;
  for (const session of sessionList(draft)) {
    for (const target of session.new_targets || []) {
      const term = targetText(target).trim();
      if (!term) continue;
      const id = vocabId(term);
      if (preA1VocabById.has(id)) continue;
      preA1VocabById.set(id, {
        id,
        unitId,
        cefr: 'Pre-A1',
        term,
        translationTr: targetTranslation(target),
        phonetic: typeof target === 'string' ? '' : target.pronunciation || '',
        partOfSpeech: 'word',
        exampleEn: term,
        exampleTr: targetTranslation(target),
        icon: 'Book',
        difficulty: 1,
      });
    }
  }
}
export const PRE_A1_KIDS_VOCAB = [...preA1VocabById.values()];
