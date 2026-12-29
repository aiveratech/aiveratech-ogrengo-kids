import assert from 'node:assert/strict';
import test from 'node:test';
import { isRemoteOnboardingComplete } from './onboardingCompletion';

test('accepts only an explicit true value from an existing remote profile', () => {
  assert.equal(isRemoteOnboardingComplete({ onboarding_completed: true }), true);
});

test('does not treat email verification, truthy values, or missing rows as onboarding completion', () => {
  for (const profile of [
    null,
    undefined,
    {},
    { onboarding_completed: false },
    { onboarding_completed: 1 },
    { onboarding_completed: 'true' },
  ]) {
    assert.equal(isRemoteOnboardingComplete(profile), false);
  }
});
