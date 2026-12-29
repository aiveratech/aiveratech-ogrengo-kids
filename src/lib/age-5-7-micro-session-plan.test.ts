import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = new URL('../../docs/curriculum/', import.meta.url);
const plan = JSON.parse(readFileSync(fileURLToPath(new URL('age-5-7-micro-session-plan-v1.json', root)), 'utf8')) as any;
const path = JSON.parse(readFileSync(fileURLToPath(new URL('a1-listening-prerequisite-path-v1.json', root)), 'utf8')) as any;

test('5-7 micro-session plan covers all eight prerequisite lessons', () => {
  assert.equal(plan.target_age_band, '5-7');
  assert.equal(plan.pedagogy_standard_file, 'age-5-7-pedagogy-standard-v1.json');
  assert.equal(plan.lesson_plans.length, 8);
  assert.deepEqual(
    new Set(plan.lesson_plans.map((lesson: any) => lesson.lesson_id)),
    new Set(path.lessons.map((lesson: any) => lesson.lesson_id)),
  );
});

test('every micro-session stays within duration and new-target limits', () => {
  const sessionIds = new Set<string>();
  for (const lesson of plan.lesson_plans) {
    assert.ok(lesson.sessions.length >= 2, lesson.lesson_id);
    for (const session of lesson.sessions) {
      assert.ok(!sessionIds.has(session.session_id), session.session_id);
      sessionIds.add(session.session_id);
      assert.ok(session.minutes >= 4 && session.minutes <= 6, session.session_id);
      assert.ok(session.new_spoken_targets.length <= 3, session.session_id);
      assert.ok(session.title_tr.trim(), session.session_id);
      assert.ok(session.learner_action.trim(), session.session_id);
      assert.ok(session.practice.trim(), session.session_id);
      assert.ok(session.exit_check.trim(), session.session_id);
      assert.ok(session.new_spoken_targets.every((target: string) => target.trim()), session.session_id);
      assert.ok(session.review_targets.every((target: string) => target.trim()), session.session_id);
      assert.equal(
        new Set(session.new_spoken_targets).size,
        session.new_spoken_targets.length,
        session.session_id,
      );
    }
  }
});

test('micro-session plan preserves non-reader and formative-learning safeguards', () => {
  assert.equal(plan.session_rules.hard_max_minutes, 7);
  assert.equal(plan.session_rules.max_new_spoken_targets, 3);
  assert.equal(plan.session_rules.independent_reading_required, false);
  assert.ok(plan.session_rules.response_modes.includes('tap a large picture'));
  assert.ok(plan.session_rules.response_modes.includes('match audio to a picture'));
  assert.ok(plan.validation_requirements.some((item: string) => item.includes('5–6 ve 6–7')));
  assert.ok(plan.non_claims.some((item: string) => item.includes('pilot')));
});
