import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const directory = join(process.cwd(), 'docs', 'curriculum');
const files = (await readdir(directory))
  .filter((name) => /^pre-a1-.*-micro-sessions-v1\.json$/.test(name))
  .sort();

if (files.length === 0) {
  throw new Error('No Pre-A1 micro-session curriculum files were found.');
}

const targetKey = (target) => {
  if (typeof target === 'string') return target;
  if (target && typeof target === 'object') {
    if (typeof target.id === 'string') return target.id;
    if (typeof target.en === 'string') return target.en;
  }
  return null;
};

const lessonPlayerSource = await readFile(join(process.cwd(), 'src', 'components', 'LessonPlayer.tsx'), 'utf8');
const illustrationSource = await readFile(join(process.cwd(), 'src', 'components', 'WordIllustration.tsx'), 'utf8');

const visualMapMatch = lessonPlayerSource.match(/const PRE_A1_WORD_VISUALS:[\s\S]*?= \{([\s\S]*?)\n\};/);
if (!visualMapMatch) throw new Error('PRE_A1_WORD_VISUALS mapping was not found.');
const visualLabels = new Set([...visualMapMatch[1].matchAll(/(?:'([^']+)'|([a-z][a-z0-9_]*))\s*:/g)].map((match) => (match[1] ?? match[2]).trim().toLowerCase()));
const illustratedWords = new Set([...illustrationSource.matchAll(/\bword === '([^']+)'/g)].map((match) => match[1]));
for (const match of illustrationSource.matchAll(/\[([^\]]+)\]\.includes\(word\)/g)) {
  for (const word of match[1].matchAll(/'([^']+)'/g)) illustratedWords.add(word[1]);
}
const normalizeWord = (value) => value.trim().toLowerCase().replace(/\s+/g, ' ');

const errors = [];
const summaries = [];

for (const file of files) {
  const filePath = join(directory, file);
  let content;
  try {
    content = JSON.parse(await readFile(filePath, 'utf8'));
  } catch (error) {
    errors.push(`${file}: invalid JSON (${error instanceof Error ? error.message : String(error)})`);
    continue;
  }

  if (typeof content.content_id !== 'string' || !content.content_id) {
    errors.push(`${file}: missing content_id`);
  }

  const sessions = Array.isArray(content.sessions)
    ? content.sessions
    : Array.isArray(content.modules)
      ? content.modules.flatMap((module) => Array.isArray(module.sessions) ? module.sessions : [])
      : [];

  if (sessions.length !== 4) {
    errors.push(`${file}: expected 4 sessions, found ${sessions.length}`);
  }

  const allNewTargets = new Set();
  const sessionIds = new Set();

  for (const session of sessions) {
    if (!session.id || sessionIds.has(session.id)) {
      errors.push(`${file}: missing or duplicate session id '${session.id ?? ''}'`);
    }
    sessionIds.add(session.id);
    const phaseIds = new Set();

    const timeline = Array.isArray(session.phases) ? session.phases : session.timeline;
    if (!Array.isArray(timeline) || timeline.length === 0) {
      errors.push(`${file}/${session.id}: missing phases or timeline`);
      continue;
    }

    const declaredDuration = session.duration_seconds;
    const actualDuration = timeline.reduce((sum, phase) => {
      const seconds = phase.duration_seconds ?? phase.seconds;
      if (!Number.isFinite(seconds) || seconds <= 0) {
        errors.push(`${file}/${session.id}/${phase.id ?? 'phase'}: invalid duration`);
        return sum;
      }
      if (!phase.id || phaseIds.has(phase.id)) {
        errors.push(`${file}/${session.id}: missing or duplicate phase id '${phase.id ?? ''}'`);
      }
      phaseIds.add(phase.id);
      return sum + seconds;
    }, 0);

    if (!Number.isFinite(declaredDuration) || declaredDuration !== actualDuration) {
      errors.push(`${file}/${session.id}: duration mismatch (declared ${declaredDuration}, phases ${actualDuration})`);
    }

    const targets = Array.isArray(session.new_targets) ? session.new_targets : [];
    for (const target of targets) {
      const key = targetKey(target);
      if (key) {
        const normalized = normalizeWord(key);
        allNewTargets.add(normalized);
        // Color lessons use the dedicated color-swatch renderer in LessonPlayer,
        // not the vocabulary illustration/translation card pipeline.
        const usesDedicatedColorRenderer = file === 'pre-a1-colors-micro-sessions-v1.json';
        if (!usesDedicatedColorRenderer && !visualLabels.has(normalized)) {
          errors.push(`${file}/${session.id}: target '${key}' has no Turkish visual label mapping`);
        }
        if (!usesDedicatedColorRenderer && !illustratedWords.has(normalized)) {
          errors.push(`${file}/${session.id}: target '${key}' has no dedicated illustration branch`);
        }
      } else errors.push(`${file}/${session.id}: invalid new target entry`);
    }

    const stageOf = (phase) => phase.type ?? phase.stage;

    const newTargets = Array.isArray(session.new_targets) ? session.new_targets : [];
    if (newTargets.length > 3) {
      errors.push(`${file}/${session.id}: exceeds the maximum of 3 new spoken targets (found ${newTargets.length})`);
    }
    if (Number.isFinite(declaredDuration) && (declaredDuration < 240 || declaredDuration > 360)) {
      errors.push(`${file}/${session.id}: session duration must be 240–360 seconds (found ${declaredDuration})`);
    }

    for (const phase of timeline.filter((item) => ['guided_choice', 'guided-choice'].includes(stageOf(item)))) {
      const choices = Array.isArray(phase.choices) ? phase.choices : phase.options;
      const correct = typeof phase.correct === 'string' ? phase.correct : targetKey(phase.target);
      if (!Array.isArray(choices) || choices.length < 2) {
        errors.push(`${file}/${session.id}/${phase.id ?? 'phase'}: guided choice must provide at least 2 options`);
        continue;
      }
      const normalizedChoices = choices.map((choice) => normalizeWord(String(choice)));
      if (new Set(normalizedChoices).size !== normalizedChoices.length) {
        errors.push(`${file}/${session.id}/${phase.id ?? 'phase'}: guided choice contains duplicate options`);
      }
      if (!correct || !normalizedChoices.includes(normalizeWord(correct))) {
        errors.push(`${file}/${session.id}/${phase.id ?? 'phase'}: correct answer is missing from guided-choice options`);
      }
    }
    const modelTargets = new Set(
      timeline
        .filter((phase) => stageOf(phase) === 'model' && phase.target)
        .map((phase) => targetKey(phase.target))
        .filter(Boolean)
        .map(normalizeWord)
    );
    const guidedTargets = new Set(
      timeline
        .filter((phase) => ['guided_choice', 'guided-choice'].includes(stageOf(phase)) && phase.target)
        .map((phase) => targetKey(phase.target))
        .filter(Boolean)
        .map(normalizeWord)
    );

    for (const target of guidedTargets) {
      if (!modelTargets.has(target)) {
        errors.push(`${file}/${session.id}: guided target '${target}' has no model phase in the same session`);
      }
    }
    const normalizedNewTargets = targets.map(targetKey).filter(Boolean).map(normalizeWord);
    if (new Set(normalizedNewTargets).size !== normalizedNewTargets.length) {
      errors.push(`${file}/${session.id}: new_targets contains duplicate target words`);
    }
    for (const target of normalizedNewTargets) {
      if (!modelTargets.has(target)) {
        errors.push(`${file}/${session.id}: new target '${target}' has no model phase`);
      }
      if (!guidedTargets.has(target)) {
        errors.push(`${file}/${session.id}: new target '${target}' has no guided-choice check`);
      }
    }
  }

  const reviewSession = sessions.at(-1);
  if (reviewSession) {
    const rawReviewTargets = [
      ...(reviewSession.review_targets ?? []),
      ...(Array.isArray(reviewSession.timeline)
        ? reviewSession.timeline.flatMap((phase) => phase.review_targets ?? [])
        : []),
      ...(Array.isArray(reviewSession.phases)
        ? reviewSession.phases.flatMap((phase) => phase.targets ?? [])
        : []),
    ];
    const reviewTargets = new Set(rawReviewTargets.map(targetKey).filter(Boolean).map(normalizeWord));
    for (const target of allNewTargets) {
      if (!reviewTargets.has(normalizeWord(target))) {
        errors.push(`${file}: final review does not include new target '${target}'`);
      }
    }
  }

  summaries.push({ file, sessions: sessions.length, newTargets: allNewTargets.size });
}

for (const summary of summaries) {
  console.log(`PASS ${summary.file}: ${summary.sessions} sessions, ${summary.newTargets} new targets`);
}

if (errors.length > 0) {
  console.error('\\nCurriculum validation failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`\\nValidated ${summaries.length} Pre-A1 curriculum files successfully.`);
}
