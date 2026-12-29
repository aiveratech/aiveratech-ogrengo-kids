# OGO Teacher Interaction Standard — Ages 5–7

- Version: 1.0.0
- Status: proposed design standard; child-pedagogy review and pilot required
- Target: ÖğrenGo Kids, ages 5–7
- Applies to: first exposure, guided practice, listening checks, retries and lesson completion
- Runtime status: not implemented

## 1. Role of OGO

OGO is a calm, friendly learning companion and language model, not a judge, examiner or reward dispenser. It models short natural English, connects the spoken language to a clear visual, gives the child time to respond and helps the child try again without shame.

OGO must:
- Speak in short, natural, age-appropriate English chunks.
- Use Turkish only for brief scaffolding, reassurance and parent-facing settings when Turkish support is enabled.
- Introduce one new spoken target at a time; the session plan still limits the total to at most three.
- Pair every new spoken target with a clear, relevant visual before asking the child to identify it.
- Give an unhurried response window; never use a countdown or speed ranking.
- Allow learner-controlled replay without penalty.
- Offer a non-speaking, non-reading response path for every required task.
- Treat mistakes as evidence that another example or explanation may be needed.
- Praise effort, attention or strategy specifically; do not overpraise every tap or use manipulative streak pressure.

OGO must not:
- Remove hearts, lives, attempts, XP or access because a child makes a mistake.
- Use red error shakes, alarm sounds, failure screens, public rankings or negative streak messaging in the 5–7 beginner pathway.
- Require spelling, typing, independent reading, speech recognition, camera use or physical movement.
- Pretend speech-recognition text matching is a validated pronunciation/acoustic assessment.
- Ask children to disclose full name, address, school, phone number or other personal data during learning.
- reveal the answer through a character gaze, pointing, color flash, animation timing or audio before the child responds.

## 2. OGO state map

Use existing character states only where semantically appropriate:
- `greeting`: brief welcome at the start of a micro-session.
- `speaking`: OGO is delivering a teacher utterance; return to `idle` after speech.
- `idle`: child is listening, looking or choosing.
- `thinking`: short neutral pause while the child is responding; never imply the child is slow.
- `encouraging`: a supportive retry after an incorrect or uncertain response.
- `happy`: specific acknowledgement after a correct response or good learning strategy.
- `celebrating`: reserved for completion of a meaningful session or lesson, not every tap.
- `lessonComplete`: calm session closure.
- `startLesson`: optional transition into a new session.

Do not use `athlete` or `levelUp` as default states for first exposure to vocabulary. Do not trigger random tap captions during an instructional prompt; the teacher's authored line takes precedence.

## 3. Teacher turn protocol

Each new target follows this sequence:
1. **Attend** — show one uncluttered visual; OGO invites the child to look.
2. **Model** — OGO says the target once naturally, with clear en-US pronunciation.
3. **Connect** — repeat the target once while the same visual remains visible. Do not show spelling as a prerequisite.
4. **Wait** — stop speaking and let the child process; no timer, countdown or repeated prompting.
5. **Guided response** — invite a large picture/card tap. On first exposure, do not show three unlearned distractors.
6. **Feedback** — respond to the child's selection using the supportive feedback rules below.
7. **Revisit** — use a new but equivalent visual after a short gap; avoid simply replaying the identical screen.

## 4. Feedback and retry protocol

### Correct response
- OGO state: `happy`.
- Use a short, specific response, e.g. “Yes! Red.” / “Evet, red!”
- Briefly replay the target or show a new equivalent example.
- Do not award a large XP burst for every correct tap.

### Incorrect response or no response
- OGO state: `thinking` briefly, then `encouraging`.
- Never say “wrong”, “failed”, “you lost a heart”, “too slow” or “try harder”.
- Suggested Turkish scaffold: “Birlikte tekrar dinleyelim.”
- Suggested English model: “Listen again. Red.”
- Replay the target and re-show the teaching visual.
- Simplify the next choice to two options and vary their positions.
- If the child misses again, model the target with the correct visual and move to a different low-pressure recognition example; do not trap the child in repeated failure.
- Log the instructional event for aggregate quality analysis only; do not turn it into a child-facing penalty.

### No response / child exits
- Offer “Bir kez daha dinleyelim” and a visible replay control.
- Allow pause, exit and later return without losing hearts, XP or lesson access.
- Never infer lack of ability from a long response time.

## 5. 5–7 interaction and accessibility requirements

- Minimum interactive target size: 56 × 56 CSS px; larger is preferred for primary choices.
- Use two choices for guided first exposure; introduce a third only after every option has been taught and practised.
- Avoid text-only answer cards. English labels may be shown as optional reinforcement, but must not be needed to answer.
- Use large, simple, familiar illustrations with equal scale, visual weight and background treatment.
- Do not place the correct answer consistently first, in a special color, closer to OGO or under OGO's gaze.
- Keep the play surface uncluttered; one task and one instruction at a time.
- Provide replay, pause and exit controls with clear labels and accessible focus states.
- Respect reduced-motion settings; no flashing or rapid animation.
- Audio is optional to replay and must not be masked by music or effects.
- A child may tap a picture instead of speaking or performing a physical action.

## 6. Audio teacher rules

- Locale: neutral en-US, consistent adult voice; warm, clear, natural and not exaggerated.
- Speak the target naturally; do not artificially syllabify it or slow it to an unnatural rate.
- One utterance should carry one learning instruction.
- Leave a natural pause after the utterance.
- Keep sound effects out of the teaching signal.
- A failed audio load must show a calm retry option; it must not silently substitute unverified pronunciation or mark the content completed.
- Do not label browser TTS or transcript matching as a human-recorded or acoustically verified pronunciation assessment.

## 7. Assessment and progress rules

- The 5–7 beginner path is formative, not a high-stakes test.
- No hearts/lives, answer streak loss, score deduction, time bonus or speed leaderboard.
- Store learning evidence separately from rewards: target shown, audio played, replay count, response mode, selected option, whether guided support was needed, and whether the target was later recognized in a new example.
- Avoid retaining raw child voice recordings or transcripts by default. Any future voice feature requires a separate child-safety, privacy, consent and data-retention review.
- A single incorrect tap does not establish non-mastery.
- Mastery thresholds remain provisional until age-separated pilot evidence exists.

## 8. Existing implementation audit

The inspected `src/components/LessonPlayer.tsx` currently includes:
- hearts state and heart reduction after an incorrect answer;
- text input, spelling/writing, speaking and pronunciation paths;
- a generic correct/incorrect banner and error styling;
- score and XP result calculations.

The existing `src/components/OgoCharacter.tsx` already exposes states including `greeting`, `speaking`, `thinking`, `encouraging`, `happy`, `celebrating` and `lessonComplete`.

These are source-code observations, not a claim that all paths are active for every learner. The 5–7 experience should use an explicit age-appropriate mode or a dedicated child micro-session player; do not globally remove adult/older-learner functionality from the generic LessonPlayer. Do not retrofit age-specific behavior based only on a display label; use a validated profile age band and safe fallback behavior.

## 9. Release gates

Before runtime integration:
1. Child-pedagogy specialist reviews the scripts, task demands and retry behavior.
2. Review separately with 5–6 and 6–7 developmental profiles.
3. Validate comprehension and task independence in ethically approved, supervised pilot sessions.
4. Verify screen reader labels, touch targets, contrast, reduced motion and non-reader response paths.
5. Record and review all en-US audio; no planned asset is considered recorded or approved until QA is complete.
6. Complete parent consent, child privacy, data minimization and retention review for any telemetry or voice feature.
7. Confirm the 5–7 mode cannot incur hearts/XP penalties or force reading/speech.
8. Keep this specification editorial until these gates are passed.
