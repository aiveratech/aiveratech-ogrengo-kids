/**
 * Reads onboarding completion only from an existing remote profile row.
 * Email verification is not onboarding completion and must never be used as
 * a fallback signal for guardian age-band selection.
 */
export function isRemoteOnboardingComplete(
  profile: { onboarding_completed?: unknown } | null | undefined,
): boolean {
  return Boolean(profile && profile.onboarding_completed === true);
}
