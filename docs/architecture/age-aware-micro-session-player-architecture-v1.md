# Age-Aware Micro-Session Player — Architecture Proposal v1

**Status:** isolated prototype implemented; application routing and persistence remain disabled  
**Parent baseline:** `feature/a1-listening-catalog-v1`  
**Scope:** isolate the confirmed 5–7 first-release micro-session experience without changing the existing learner flow.

## 1. Verified baseline

Repository inspection at the parent branch confirmed:

- `UserProfile.ageGroup` is currently one of `child | teen | adult | senior`. There is no numeric age or child age-band field.
- The onboarding flow assigns `ageGroup: 'child'`; its age step now records the guardian-selected first-release `5-7` band and a separate self-attestation flag. After email verification, sign-in reads `user_profiles.onboarding_completed` and sends incomplete accounts back through profile and guardian age selection. This is still not a verified consent record.
- `LearnerState.lessonProgress` stores lesson status, best score, attempts and completion timestamp keyed by lesson ID.
- Local persistence is implemented by `localLearnerRepository`; authenticated progress is hydrated from Supabase and authoritative learning writes are routed through `learningSync` and server endpoints.
- `LessonPlayer` is the shared legacy player. It includes hearts, writing/speaking paths, generic answer feedback and XP-oriented completion. It must not be globally changed as part of this work.
- `OgoCharacter` supports authored state and message props, but `interactive` can replace the authored caption with a random tap caption. Instructional OGO instances must not enable that behavior.

These observations are implementation facts, not assumptions about a learner's exact age.

Authentication/onboarding audit found that the email-verification callback previously forced `onboardingCompleted = true`, and the remote-profile fallback could also preserve a stale local completion flag. Both shortcuts have been removed: email verification now proves mailbox control only, and remote onboarding completion is accepted only from an explicit `user_profiles.onboarding_completed = true` value. Local age-band self-attestation is retained only when the hydrated profile ID matches the authenticated user, preventing a different account on the same device from inheriting it.

## 2. Product and safety decision

**Product decision confirmed:** ÖğrenGo Kids v1 targets children aged 5–7. This age range is approved as the first-release product target. It is not yet captured by the existing profile model, so the product must still obtain an explicit guardian-selected age-band value before routing a learner into this experience. The mode must not be enabled solely because `ageGroup === 'child'`.

Before routing a learner into a specific age-designed experience, the product needs a guardian-selected, minimal age-band value. Do not collect a child's full date of birth for this purpose.

Initial-release profile data contract:

- `childAgeBand?: '5-7' | null`
- `guardianAgeBandSelectionAttested?: boolean`

The onboarding screen now presents the 5–7 first-release band and requires a parent/guardian self-attestation before continuing. This is an age-band selection acknowledgement only; it is not identity verification, verified legal consent or permission to enable voice features.

These optional TypeScript profile fields are currently retained in the local learner cache. The Supabase profile sync deliberately does not write them, and they are not cross-device durable. A future schema change must be delivered as a reviewed migration with safe backfill, RLS and cross-device sync semantics. Do not apply it to Supabase as part of this PR.

## 3. Component boundary

A separate component has now been added as an isolated prototype:

`src/components/AgeAwareMicroSessionPlayer.tsx`

Responsibilities:

- Render the first colors micro-session from a runtime-validated script.
- Use a deterministic state machine in `src/lib/microSessionPlayerState.ts` for start, guided choice, review prompts, retry, pause/resume and completion.
- Use device-local en-US speech synthesis only as an explicitly labelled prototype fallback; this is not a recorded or QA-approved teacher voice.
- Own only transient session UI state: current step, selected option, replay state, pause/resume and completion presentation.
- Render OGO with authored state/message and without random interactive captions during teaching.
- Enforce the child-mode interaction contract: no heart loss, XP loss, countdown, speed ranking, punitive error state, forced reading, forced speaking or forced writing.
- Support audio replay and a non-audio visual fallback where the lesson definition allows it.
- Emit a normalized completion payload to the parent application; never write to Supabase or award XP directly.

The component is not imported by `App.tsx` and is not reachable through production routing.

Non-responsibilities:

- Authentication, verified parent consent or identity verification.
- Direct localStorage or Supabase writes.
- XP calculation, streak mutation, achievement awards or authoritative progress.
- AI-generated child-facing instructions during the fixed scripted lesson.
- Recording or retaining raw child voice by default.

## 4. Routing contract

Keep the current `LessonPlayer` as the default for all existing lesson IDs.

Route to the micro-session player only when all conditions are true:

1. The learner profile contains an explicitly selected and valid age band.
2. The requested lesson ID resolves to an approved micro-session definition.
3. The definition passes runtime schema validation.
4. Required content assets are available or the definition explicitly supports a safe fallback.
5. The learner is not in an unsupported account or safety state.

If any condition fails, do not guess. Keep the existing lesson route or show a safe unavailable state.

Do not infer age band from CEFR level, onboarding ageGroup, name, school grade, device, or learning performance.

## 5. Content contract

The first proof of concept should consume the editorial script `docs/curriculum/colors-01-ogo-teacher-script-v1.json` through a typed adapter. It must not import arbitrary JSON directly into rendering code.

The validator in `src/lib/microSessionScript.ts` currently checks:

- stable lesson and session IDs and localized titles;
- ordered timeline steps and non-negative durations;
- declared session duration equals the sum of step durations;
- every target is modelled before a guided check;
- guided checks use only previously modelled targets;
- three-choice review occurs only after all relevant targets are taught, with an explicit ordered `review_targets` prompt list;
- no forbidden penalty or forced-output interaction is declared;
- all referenced audio/visual assets are either verified or explicitly marked unavailable.

Editorial drafts remain non-publishable until language, pedagogy, accessibility, visual and audio QA approvals are recorded.

## 6. State and persistence integration

The component should receive a narrow callback interface, not a repository object:

- `onExit()`
- `onSessionStarted(sessionId)`
- `onSessionCompleted({ lessonId, sessionId, outcome })`

The parent application maps a completed micro-session to the existing canonical lesson-progress workflow only after product rules define whether a micro-session completion is equivalent to a lesson completion.

Do not map every micro-session to a completed canonical lesson by default. A session may be a segment of a lesson, not a full lesson.

Progress semantics to settle before implementation:

- whether partial session position is resumable;
- whether session completion alone updates lesson progress;
- what score means in a non-punitive practice mode;
- whether XP is awarded, and if so, by the existing server-authoritative route;
- how duplicate completion submissions are idempotently handled.

Until those decisions are approved, the component may emit local UI completion but must not mutate authoritative progress or XP.

## 7. Accessibility and child interaction requirements

- Minimum touch target: 56 × 56 CSS px for primary child controls.
- No timer or forced pace; pause, exit and replay are learner-controlled.
- No independent reading requirement in the first 5–7 path.
- Model each new spoken target before asking the learner to identify it.
- Use two-choice guided practice before any three-choice review.
- Never use color alone as the only cue where accessible shape, icon or spoken label can be added.
- Do not make OGO's gaze, placement, animation or visual emphasis reveal the correct answer.
- Respect reduced-motion preferences.
- Audio failure must not trap the learner; provide a clear retry and a defined non-audio fallback when pedagogically valid.

## 8. Privacy and guardian controls

- Do not add full date of birth to the profile for age routing.
- Store only the minimum age-band value needed for experience selection.
- Do not retain raw child audio or speech transcripts by default.
- Do not enable voice recording or AI speaking from this component.
- Respect existing parent-consent gates; age-band self-attestation does not grant or infer consent.
- Any analytics event must be minimized, non-content-bearing and reviewed before collection.

## 9. Delivery sequence

1. Confirmed: the first-release target age is 5–7.
2. Implement guardian-facing age-band selection and the local-only profile contract. (implemented; no remote schema change)
3. Ensure email-verified accounts that have not completed onboarding return to the guardian age-selection step. (implemented with a read-only profile status check)
4. Implement and test a pure age-band resolver with safe fallback. (implemented; still not connected to player routing)
5. Implement the typed script adapter and schema validation. (prototype complete)
6. Implement the isolated player component without application routing. (prototype complete)
7. Add state-machine tests for sequence order, replay/retry, pause/resume and no-penalty behavior. (initial coverage complete; manual UX/audio review remains)
8. Integrate with the parent application's existing progress callback only after session-to-lesson completion semantics are approved.
9. Run unit tests, TypeScript validation, production build and manual child-UX review.
10. Keep the PR draft until pedagogical, privacy, accessibility and product approvals are complete.

## 10. Explicit non-actions

This prototype does not:

- modify `LessonPlayer` or existing learner behavior;
- add the new player to production routing;
- change the Supabase database schema or apply migrations;
- sync the new age-band fields to Supabase or claim cross-device persistence;
- change Supabase data, Storage or RLS;
- generate, upload or publish audio or visual assets;
- enable AI voice features;
- merge, deploy or publish the application.

## 11. Acceptance criteria for implementation

- Existing lesson IDs continue to use the existing player unless explicitly allowlisted.
- Only an explicit guardian-selected `childAgeBand: '5-7'` may route a learner into the 5–7 player; missing or invalid data falls back to the existing player.
- The micro-session component has no direct database, XP or localStorage dependency.
- Completion is emitted once per session attempt and is safe against duplicate parent callbacks.
- Replay, pause and exit never reduce progress or rewards.
- No new child voice data is collected or retained.
- All automated checks pass and the PR remains draft pending specialist review.
