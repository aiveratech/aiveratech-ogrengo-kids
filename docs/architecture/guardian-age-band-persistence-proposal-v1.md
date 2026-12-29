# Guardian Age-Band Persistence and Consent Boundary — Proposal v1

**Status:** design proposal only; no SQL migration has been applied and no Supabase data has been changed.

## 1. Purpose

Persist the minimum age-band selection needed to restore the 5–7 experience across devices without collecting a child's full date of birth. This proposal intentionally separates an age-band self-attestation from verified parental consent.

## 2. Proposed profile fields

| Field | Proposed type | Default | Meaning |
|---|---|---|---|
| `child_age_band` | `TEXT NULL` | `NULL` | Selected child content band; v1 permits only `5-7`. |
| `guardian_age_band_selection_attested` | `BOOLEAN NOT NULL` | `FALSE` | The user completing onboarding attested that they are selecting the band as a parent/guardian. |

Suggested database constraint:

```sql
CHECK (child_age_band IS NULL OR child_age_band IN ('5-7'))
```

Do not add date of birth, birth month/year, school, or grade solely to route the micro-session experience.

The boolean is a self-attestation only. It is not identity verification, a verified parent-child relationship, legally valid consent, or permission to enable child voice recording / AI speaking.

## 3. Existing security model

The existing `user_profiles` policies allow an authenticated user to read and update their own profile. Adding these fields under the same policy would allow the account holder to edit their own age-band selection and attestation. That is acceptable only as a user-provided preference, not as a trusted guardian-consent signal.

The existing `parental_controls.consent_verified` flag is protected by a trigger that blocks ordinary authenticated users from changing it. Do not weaken or bypass that protection, and do not repurpose the age-band attestation as consent.

The existing `parent_child_links` table has admin-controlled relationship management. An actual verified guardian flow must define how a parent account is authenticated, how the parent-child relationship is verified, how revocation is handled, and how consent evidence is recorded. No such workflow is implemented by this proposal.

## 4. Required implementation safeguards before migration

1. Keep age-band selection separate from consent and identity state.
2. Add the two profile columns with nullable / safe defaults and a strict allowlist check.
3. Confirm that no legacy row is silently backfilled to `5-7`; all existing rows remain `NULL/FALSE` until a guardian selection is collected.
4. Review whether existing broad self-update grants are appropriate for these fields. If the product requires trusted server timestamps or guardian-only changes, use a narrowly scoped authenticated RPC and column-level privilege review rather than trusting client timestamps.
5. Update the profile read/write contract, generated database types, local-cache hydration, and cross-device tests together.
6. Keep the new micro-session route disabled unless the server-side eligibility decision can verify the required profile state and any separate consent requirements.
7. Test RLS with at least: unauthenticated user, learner editing own row, learner editing another row, parent without active link, parent with active link, revoked link, and service-role workflow.
8. Verify migration idempotency and rollback/recovery behavior in a disposable test project before production consideration.

## 5. Data flow proposal

- Onboarding collects `childAgeBand = '5-7'` and `guardianAgeBandSelectionAttested = true`.
- A future profile sync may persist those two values as preference/attestation data.
- Profile hydration may restore them on another device.
- The client-side resolver remains a UX guard only. It is not an authorization boundary.
- Verified consent remains controlled by a separate server workflow and the existing protected consent flag.
- No child audio, transcript, or additional personal data is required for age-band persistence.

## 6. Explicit non-actions

This proposal does not:
- apply or execute a Supabase migration;
- change RLS policies or grants;
- write to Supabase or Storage;
- verify a guardian's identity or legal authority;
- set `consent_verified` or enable voice features;
- enable the micro-session player in production routing.

## 7. Acceptance gate

The migration should be considered only after product, privacy, security and legal review of the guardian-verification model. A local checkbox must never be presented as sufficient proof of guardian authority.
