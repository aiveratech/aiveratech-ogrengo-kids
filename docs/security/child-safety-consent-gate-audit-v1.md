# Child Safety and Consent Gate Audit — API/UI Inventory v1

**Status:** audit and remediation plan only. No runtime code, migration, RLS, production data, provider configuration, or deployment was changed.
**Reviewed branch:** feature/age-aware-micro-session-architecture-v1
**Reviewed head:** b99f37bfe6604b760a31cfc3deb6f62403dfe5d0

## 1. Scope

Static review of server routes, child-safety middleware, SpeakStudio, profile safety controls, speech helpers, parent-link APIs, and migration 002/006. Findings describe repository code at the reviewed head; they do not prove the live Supabase project has the same migration state.

## 2. Executive summary

The repository has a central child-safety middleware and applies it to the main AI teacher, writing, conversation-summary, TTS, and acoustic pronunciation endpoints. This is a useful baseline, but the middleware trusts a single broad account-level parental_controls.consent_verified boolean. The existing code that sets this boolean does not establish a separately authenticated guardian, verified relationship, or purpose-specific consent.

**Release decision:** do not connect the 5–7 micro-session prototype to production routing, and do not enable child microphone, AI speaking, or audio analysis for child accounts until the replacement server-side guardian/consent gate and its negative tests are complete.

## 3. Endpoint and UI inventory

| Surface | Current guard / behavior | Audit result |
|---|---|---|
| POST /api/ai/teacher-chat | requireAuth + enforceChildSafety + text quota | Child requests depend on broad consent flag; not purpose-specific |
| POST /api/ai/evaluate-writing | requireAuth + enforceChildSafety + text quota | Same broad flag; writing consent should be separately reviewed |
| POST /api/ai/conversation-summary | requireAuth + enforceChildSafety + text quota | Same broad flag; transcript is sent to AI provider with store:false |
| POST /api/ai/tts | requireAuth + enforceChildSafety + TTS quota | Child access depends on broad flag; this is generated teacher audio, not child recording |
| POST /api/ai/evaluate-pronunciation-audio | requireAuth + enforceChildSafety + quota | Receives child audio, sends it to AI provider with store:false, then stores derived recognized text/scores/feedback in pronunciation_results when Supabase is configured |
| Browser speech recognition in SpeakStudio | Client starts browser SpeechRecognition through startListeningEnglish | No separate purpose/guardian consent UX or explicit child-specific gate in component; audio processing path depends on browser/platform implementation |
| Browser audio recording in SpeakStudio | startAudioRecording, max 10 seconds, then posts base64 audio to pronunciation endpoint | Server gate exists, but no feature-specific consent or separate audio capture notice is evident in reviewed component |
| POST /api/learning/speaking-turn | requireAuth only | Awards XP/mission for a claimed speaking turn; does not itself transmit audio or invoke AI |
| POST /api/auth/parental-consent/request | requireAuth; caller supplies parentEmail; code generated against child user ID | Child-session initiated; not guardian-controlled |
| POST /api/auth/parental-consent/verify | requireAuth; same child session submits code; service-role update sets consent_verified true | Critical trust-boundary mismatch; code completion is not guardian identity/relationship verification |
| POST /api/auth/session-safety | local-preview only; production Supabase mode returns 403 | In local preview, request body can set consentVerified=true after recording a parent email; response labels method local_preview_unverified_email. Must never be represented as verified consent |
| POST /api/admin/parents/link | admin role; service-role upsert directly sets status active and verified_at now | Admin operation can create an active link without relationship evidence workflow |
| PATCH /api/admin/parents/:childId/consent | admin role; service-role writes broad consent flag | Admin can manually set consent without purpose-specific guardian evidence; audit log records action but not underlying evidence |
| GET /api/parent/children | parent/admin role; filters active links | Server-side route trusts active link status; no separate verified guardian identity check in this handler |

## 4. Findings and severity

### P0 — Current consent flag does not prove guardian authority

The request/verify endpoints are both authenticated as the child account. A code is sent to the email supplied by that child session; the same child session submits the code. On success the server sets parental_controls.consent_verified = true. This is not proof that a verified adult guardian initiated the action or that the adult has authority for that child.

**Required remediation:** replace the child-session flow with a guardian-authenticated flow. Do not use this flag as authorization for new child features. Add server-side tests proving a child token cannot create or grant guardian consent.

### P0 — Admin link activation bypasses relationship-verification workflow

The admin link endpoint accepts parentUserId and childUserId and immediately upserts status active with a server-generated verified_at timestamp. The timestamp is not evidence. The parent portal then returns children based on active links.

**Required remediation:** distinguish an audited admin-assisted verification decision from a routine admin link action. Require documented evidence/review and a server-side state transition. Until implemented, active links must not be described as independently verified guardian relationships.

### P1 — Local preview safety endpoint accepts client-supplied consent

The local-preview-only session-safety endpoint can set consentVerified=true when parentEmail is present. It returns verificationMethod=local_preview_unverified_email, and it is disabled for Supabase-auth mode. This is not a production bypass based on the reviewed branch, but it creates a misleading local-preview state and is unsafe if preview credentials/configuration are accidentally exposed or the mode boundary regresses.

**Required remediation:** remove the ability to set a verified-consent boolean through client payloads even in preview. Use an explicitly named mock/demo state that can never satisfy production feature gates; add tests for Supabase and preview modes.

### P1 — One broad consent bit gates several distinct AI features

The middleware checks only ageGroup === child and consentVerified. It does not distinguish text AI, generated TTS, browser speech recognition, child audio upload, acoustic evaluation, transcript use, or storage/retention purposes.

**Required remediation:** replace with purpose-scoped server-side eligibility checks. A grant for one purpose must not authorize another. Keep missing/unknown/expired/withdrawn state denied.

### P1 — Audio evaluation stores derived child speech data

The audio endpoint sends the submitted audio to the AI provider with store:false, then writes recognizedText, targetText, scores, feedback, and missedWords into pronunciation_results. The inspected path does not write the raw audio bytes to the database. However, derived transcript and assessment data are still child speech-related personal data and need a specific purpose, retention, deletion, and access policy.

**Required remediation:** define whether derived transcript retention is necessary. Default to no transcript persistence for child accounts unless separately consented and approved. Document provider processing and retention independently from application database retention.

### P1 — Browser microphone experience lacks visible purpose-specific guardian gating

SpeakStudio exposes browser speech recognition and audio recording controls. The audio evaluation API has a server-side child-safety middleware gate, but the component itself does not show a guardian consent state or a child-specific pre-capture gate. Browser speech recognition may involve browser/OS provider processing; it must not be described as strictly on-device without platform-specific verification.

**Required remediation:** hide/disable child microphone controls unless server returns a current purpose-specific eligibility grant. Show age-appropriate, guardian-approved notices. Never rely on UI-only gating; retain endpoint enforcement.

### P2 — Parent data access depends on active link state only

The SQL helper is_parent_of() checks active link status and parent/admin role, but not verified_at or separate guardian identity state. Parent RLS policies use this helper for profile, progress, streaks, missions, speaking sessions, and pronunciation results. The server parent children endpoint similarly filters status=active.

**Required remediation:** update the helper and all dependent policies only after the verified relationship model is designed. Test direct PostgREST access, not just server endpoints. Review whether the current broad child-data visibility is appropriate for every parent-facing data type.

### P2 — Administrative consent route is a high-trust manual override

The admin consent endpoint writes the broad flag directly and logs the actor/action. It does not capture purpose, notice version, guardian identity reference, relationship reference, or consent evidence. An admin role is not itself a guardian.

**Required remediation:** remove routine manual consent toggling. If an exceptional support override is legally approved, model it as a distinct, time-bounded, reasoned, audited administrative decision and do not label it guardian consent.

## 5. Positive controls observed

- Main AI endpoints call enforceChildSafety before the provider call.
- Supabase mode rejects the local-preview session-safety endpoint.
- Local preview session creation defaults consentVerified to false.
- The audio analysis request has a bounded base64 length and allowlisted MIME types.
- AI interaction calls inspected use store:false.
- The audio endpoint persists derived assessment fields, not raw audio bytes, in the inspected insert.
- Migration 002 includes a trigger intended to prevent ordinary authenticated clients from directly flipping consent_verified.
- Parent-child link RLS is enabled, and direct link table management is limited to super admins in the inspected migration.
- The new age-aware micro-session player remains unconnected to App.tsx production routing.

These controls reduce some risks but do not resolve the guardian trust-boundary problem.

## 6. Required negative tests before implementation/release

1. Child session cannot request or verify guardian consent for itself.
2. Child cannot set consent via session-safety payload in any mode.
3. Unverified adult cannot create an active relationship.
4. Child-side link confirmation cannot establish guardian authority.
5. Forged parent_user_id / child_user_id cannot alter link state.
6. A pending, disputed, revoked, expired, or deleted link grants no parent data access.
7. Missing verified_at or missing guardian identity state fails closed.
8. Revoked relationship immediately blocks parent API and direct RLS access.
9. Consent granted for text chat does not enable microphone, audio upload, transcript storage, or secondary use.
10. Withdrawn/expired consent blocks subsequent requests even with an old client session.
11. Audio endpoint rejects child audio without the exact required current consent purpose.
12. Admin cannot silently substitute for guardian consent.
13. Replay and concurrent use of invite/consent tokens cannot activate more than one transition.
14. Provider outage, missing schema, malformed rows, or stale cache results in deny, not allow.
15. Service-role endpoints validate the actor and current policy state before mutation; service role is not treated as blanket authorization.

## 7. Remediation order

1. Freeze use of the current broad consent flag for new child capabilities; keep the micro-session route disconnected.
2. Add tests and remove client-settable preview consent semantics.
3. Design the guardian identity and child relationship workflow with legal/privacy/security review.
4. Design purpose-specific consent and withdrawal records.
5. Replace the child-session OTP and admin active-link paths.
6. Add a shared server-side eligibility resolver for every protected AI/audio endpoint.
7. Update parent data RLS helper/policies and direct PostgREST tests.
8. Define derived transcript retention/deletion and browser speech provider disclosure.
9. Run disposable-project RLS/API tests and a non-production pilot.
10. Only then consider production routing and child microphone access.

## 8. Non-actions

No code or tests were changed in this audit commit. No migration or RLS policy was applied. No consent or link state was changed. No audio was recorded or sent. No provider or production environment was accessed. No deploy or merge was performed.
