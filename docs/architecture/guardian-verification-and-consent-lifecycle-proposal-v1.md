# Guardian Verification, Child Relationship and Consent Lifecycle — Design Proposal v1

**Status:** design proposal only. No migration, RLS change, database write, email send, deployment, or production feature enablement is included.
**Repository baseline:** PR #33 head at review time: c60ccdabae9b1fea1d329bd8a5e0c213287249ca.

## 1. Executive decision

The current parent/child and consent implementation is not sufficient to establish verified guardian authority. Keep child voice capture, AI speaking, and other consent-gated child features disabled until a separately authenticated guardian workflow, a trustworthy relationship-verification method, and purpose-specific consent records exist.

Do not treat these as interchangeable:
1. Email verification: control of an email inbox.
2. Adult/guardian identity verification: evidence that the person is the claimed adult/guardian.
3. Parent-child relationship verification: evidence that this verified adult has authority for this specific child account.
4. Feature consent: an informed decision for a named purpose, policy version, and child account.
5. Feature eligibility: a server-side decision that all required conditions are currently valid.

A successful check in one category must not silently satisfy another.

## 2. Verified repository findings

These findings describe the current PR #33 branch and migrations, not live production database state.

### Existing relationship table

Migration 002_rbac_admin_and_sync.sql creates public.parent_child_links with parent_user_id, child_user_id, relationship type (parent/guardian), status (pending/active/revoked), verified_at, timestamps, a unique parent/child pair, and a no-self-link check.

RLS permits the parent/child parties and super admins to read link rows; only active super admins receive table-wide management rights. public.is_parent_of() currently treats an active row plus an active parent/admin role as sufficient for linked-parent reads. It does not itself require verified_at IS NOT NULL.

### Current admin linking endpoint

In server.ts, POST /api/admin/parents/link is protected by requireAuth and requireRole(['admin']), obtains a service-role client, and upserts the link directly as status active with verified_at set to the current server time. This is an administrator action, not an identity or relationship verification workflow. The timestamp records when the endpoint ran; it does not prove the relationship.

### Current parental-consent email code

In server.ts:
- POST /api/auth/parental-consent/request requires the child's currently authenticated session, accepts a parentEmail supplied in that request, and creates a six-digit code.
- POST /api/auth/parental-consent/verify also requires that same authenticated account. The same account submits the code; on success the server sets that child's parental_controls.consent_verified = true.
- The code is bound to the child user ID and expires after 15 minutes. Its hash is stored in existing parental_controls columns when available; a process-local fallback cache also exists.
- Verification does not require a separately authenticated parent account, verified adult identity, verified parent-child relationship, or feature-specific consent record.
- The code proves at most that the person completing the flow could obtain the code delivered to the entered mailbox. It does not establish the mailbox owner's identity, legal authority, or informed action in a parent-controlled session.
- The request flow writes consent_verified = false before verification. The success flow sets a broad account-level flag, not purpose-scoped consent.

The current middleware checks this broad flag for child AI speaking/writing paths. Therefore the current gate relies on a weaker signal than its label implies. Do not describe the existing flow as verified guardian consent or legal compliance.

### Existing consent protection

Migration 002 protects changes to parental_controls.consent_verified with a trigger that rejects ordinary authenticated-client changes. However, the server's current authenticated-child OTP flow uses its service-role client and can set the flag after the child-session verification described above. The trigger does not fix the missing guardian identity/relationship boundary.

Migration 006 adds consent_token_hash, consent_code_expires_at, and consent_requested_at. It does not add guardian identity evidence, relationship evidence, purpose-specific consent, or revocation history.

## 3. Proposed trust model

Represent these as separate server-controlled states. Exact schema is deferred until product and legal review.

- Guardian identity: unverified / pending / verified / expired / revoked.
- Guardian-child relationship: pending / active / disputed / revoked.
- Consent per purpose: not_requested / pending / granted / denied / withdrawn / expired.
- Feature eligibility: enabled only when all policy-required predicates are true; otherwise disabled.

No client boolean, local cache value, email OTP, age_group = child, or guardianAgeBandSelectionAttested may directly promote a trusted state.

Treat the existing parental_controls.consent_verified as a legacy compatibility flag during migration planning, not the long-term source of truth for multiple purposes. Do not repurpose it without a reviewed transition plan.

## 4. Proposed enrollment and linking workflow

### A — Guardian-controlled account
1. The adult creates or signs into a distinct guardian account.
2. Verify the account email independently.
3. Require an adult/guardian identity-verification method selected after privacy, legal, and security review. Email verification alone is insufficient.
4. Record only the minimum verification result, provider/reference, method, timestamp, and status. Do not retain raw identity documents or biometric material by default.

### B — Establish the specific child relationship
1. The authenticated guardian initiates a link request for a specific child account.
2. Use a cryptographically random, high-entropy, single-use token. Store only a keyed hash; bind it to the guardian, intended child, purpose, expiry, and nonce.
3. Keep the link pending until the server verifies the required relationship evidence under the approved policy.
4. Child-side confirmation may prevent linking the wrong account, but must never be represented as proof of guardian authority.
5. An assisted/manual review path must have named authorized reviewers, documented evidence handling, audit events, and an appeal/correction process.
6. Activate the link only through a server-side operation after all required checks pass. Never accept active status or verified_at from a client payload.

### C — Purpose-specific consent
Present clear, separate choices for each feature that requires consent. Evaluate separately:
- AI speaking interaction with live child audio;
- recording or storing child audio;
- retaining transcripts or generated summaries;
- optional model-training or secondary-use purposes.

Do not bundle optional retention or secondary use into core learning. Record guardian account, child account, purpose, affirmative action, exact notice/policy version, timestamp, locale, and withdrawal status. Denial or absence of consent leaves that feature disabled.

### D — Server-side feature gate
Every protected endpoint evaluates current trusted state:
- authenticated account is active;
- child account is correctly identified;
- guardian identity is currently verified;
- relationship to this exact child is active and not disputed/revoked;
- required purpose-specific consent is granted and not withdrawn/expired;
- applicable policy version remains accepted;
- additional product age and safety requirements are satisfied.

The client may mirror the result for UX, but client state is never authoritative. Fail closed on missing rows, stale status, provider errors, ambiguous identity, expired token, or unavailable verification service.

## 5. Revocation, unlinking and lifecycle

- Guardian can withdraw each consent purpose independently from a guardian area.
- Guardian can request unlinking; authorized support/admin can resolve disputed or inaccessible-account cases.
- A child account may request help or report an incorrect link; this does not transfer guardian authority.
- Revocation invalidates active feature grants or causes protected endpoints to deny access on the next request. Do not rely only on client logout.
- Unlinking disables all relationship-dependent guardian access immediately.
- Withdrawal of audio-storage consent stops new storage immediately and triggers the documented retention/deletion policy for existing audio/transcripts.
- Preserve minimal append-only audit events for grant, denial, expiry, revocation, unlink, and administrative review.
- Re-linking requires a fresh verification decision. A revoked link or old token must not be reactivated by replay.

## 6. Token and abuse controls

For any future invite or verification token:
- Generate with a cryptographically secure random generator and at least 128 bits of entropy (prefer 256 bits).
- Store a keyed hash, never the raw token.
- Bind to one guardian, one child, one purpose and one workflow.
- Expire quickly; proposed 15 minutes for an interactive code. Longer invitation links require risk review.
- Allow one successful use only and consume atomically.
- Rate-limit by account, IP/network signal, destination and workflow; add resend cooldowns.
- Cap failed attempts and invalidate after abuse thresholds.
- Avoid exposing whether a child account or email address exists.
- Use constant-time comparison where applicable.
- Never return production verification codes in API responses or logs.
- Send through a production transactional email provider with delivery/error monitoring and no code logging.

The current child-session six-digit code flow is not a verified guardian workflow. The in-memory fallback is not durable verification state across server restarts or multiple instances.

## 7. Proposed authorization and RLS test matrix

| Actor / state | Read child data | Manage link | Consent | Consent-gated feature |
|---|---|---|---|---|
| Unauthenticated | Deny | Deny | Deny | Deny |
| Learner, own child account | Own data only | Deny | Deny | Deny unless server confirms separate guardian authorization |
| Learner, another child | Deny | Deny | Deny | Deny |
| Parent, identity unverified | Deny | Deny | Deny | Deny |
| Verified guardian, no active link | Deny | Request only | Deny for child | Deny |
| Verified guardian, pending link | Minimum pending status only | View/cancel own request | Deny | Deny |
| Verified guardian, active link | Minimum authorized child data | Request unlink; no direct status mutation | Own child's purpose consent via server | Only with current purpose consent |
| Revoked/disputed link | Deny | View revocation / appeal | Deny | Deny |
| Content editor | No child personal data by default | Deny | Deny | Deny |
| Super admin | Audited need-to-know access | Audited review workflow | No routine substitution for guardian | No bypass |
| Service role | Server-only narrow operations | Atomic verified workflow | Atomic consent workflow | Must still evaluate policy |

Automated tests must cover direct REST/RLS access and server endpoints, including forged IDs/statuses, replayed and expired tokens, concurrent token use, revoked links, withdrawn consent, and service-role misuse.

## 8. Data minimization and privacy controls

- Keep full child date of birth out unless a separately reviewed legal requirement makes it necessary.
- Keep the 5–7 content-band selection as a preference, separate from identity and consent.
- Do not store identity-document images, biometric templates, or raw proof documents by default.
- Store only verification status, method/provider reference, timestamps, purpose/policy version, and minimal audit evidence.
- Define retention/deletion periods before implementation, including expired, denied, and withdrawn records.
- Do not retain child audio/transcripts by default. If storage is separately enabled, define encryption, access, expiry, deletion, and backup lifecycle.
- Ensure logs, analytics, errors, and support tools do not expose child voice, transcripts, tokens, identity evidence, or unnecessary child identifiers.
- Obtain specialist legal/privacy review for Turkey's KVKK and any other jurisdiction served. This is an engineering proposal, not a legal compliance opinion.

## 9. Implementation sequence and release gates

1. Containment review: identify every endpoint/UI path reading or writing consent_verified, parent_child_links.status, and child speaking/audio state. Keep the micro-session route disconnected.
2. Product/legal decision: select accepted guardian identity and relationship evidence, supported regions, age rules, consent purposes, notices, retention and withdrawal policy.
3. Threat model: review account takeover, shared devices, wrong-child linking, replay, insider/admin abuse, provider outage, and support recovery.
4. Schema/RLS proposal: design narrowly scoped tables/functions and append-only events only after trust-model approval. Revoke broad direct writes; do not rely on client timestamps.
5. Server workflow: implement atomic, idempotent verification and consent operations. Service-role access stays inside server handlers and is never exposed to clients.
6. Tests: run the complete RLS/API matrix against a disposable Supabase project, including negative and concurrency cases.
7. Migration review: prove safe defaults, no legacy auto-approval, rollback/recovery, and no privilege widening.
8. Pilot: use test identities and non-production child accounts; verify withdrawal and deletion end to end.
9. Release gate: security, privacy, pedagogy, accessibility, audio QA, and legal review sign off before production routing or voice capture.

## 10. Explicit non-actions in this PR

- No SQL migration is created or applied.
- No RLS policy, database grant, trigger, or production row is changed.
- No parent/child link is created or activated.
- No consent flag is changed.
- No email, SMS, identity check, or verification provider is invoked.
- No audio recording, transcript storage, or AI speaking feature is enabled.
- No production routing, deployment, or merge is performed.

## 11. Immediate engineering recommendation

Before any new guardian workflow is implemented, audit and plan the replacement of the existing child-session OTP endpoints and the admin endpoint that marks links active. Their current behavior identifies integration points, but neither is sufficient evidence of verified guardian authority. Keep the current micro-session prototype isolated and treat the current broad consent flag as untrusted for new feature authorization until the replacement server gate is in place.
