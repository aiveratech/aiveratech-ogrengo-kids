import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveMicroSessionEligibility } from './microSessionEligibility';

test('allows the confirmed first-release band only after guardian confirmation', () => {
  assert.deepEqual(
    resolveMicroSessionEligibility({
      guardianSelectionConfirmed: true,
      selectedAgeBand: '5-7',
      sessionTargetAgeBand: '5-7',
    }),
    { eligible: true, ageBand: '5-7' },
  );
});

test('does not infer eligibility from a broad child profile label', () => {
  const result = resolveMicroSessionEligibility({
    guardianSelectionConfirmed: false,
    selectedAgeBand: 'child',
    sessionTargetAgeBand: '5-7',
  });
  assert.deepEqual(result, { eligible: false, reason: 'guardian_selection_required' });
});

test('rejects missing or unsupported age-band values', () => {
  for (const selectedAgeBand of [null, undefined, '', '6-7', '8-9', 'child']) {
    const result = resolveMicroSessionEligibility({
      guardianSelectionConfirmed: true,
      selectedAgeBand,
      sessionTargetAgeBand: '5-7',
    });
    assert.deepEqual(result, { eligible: false, reason: 'unsupported_age_band' });
  }
});

test('rejects a session whose target band differs from the guardian selection', () => {
  const result = resolveMicroSessionEligibility({
    guardianSelectionConfirmed: true,
    selectedAgeBand: '5-7',
    sessionTargetAgeBand: '8-9',
  });
  assert.deepEqual(result, { eligible: false, reason: 'session_age_band_mismatch' });
});
