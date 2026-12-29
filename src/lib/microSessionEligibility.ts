export type InitialChildAgeBand = '5-7';

export type MicroSessionEligibility =
  | { eligible: true; ageBand: InitialChildAgeBand }
  | {
      eligible: false;
      reason: 'guardian_selection_required' | 'unsupported_age_band' | 'session_age_band_mismatch';
    };

export interface MicroSessionAgeSelection {
  guardianSelectionConfirmed: boolean;
  selectedAgeBand: string | null | undefined;
  sessionTargetAgeBand: string;
}

/**
 * Resolves eligibility for the first-release 5–7 experience.
 * The confirmation is a self-attested selector acknowledgement, not verified legal consent. It refuses to infer an age band from broad profile labels
 * such as "child". It performs no profile, database, or routing mutation.
 */
export function resolveMicroSessionEligibility(
  selection: MicroSessionAgeSelection,
): MicroSessionEligibility {
  if (!selection.guardianSelectionConfirmed) {
    return { eligible: false, reason: 'guardian_selection_required' };
  }

  if (selection.selectedAgeBand !== '5-7') {
    return { eligible: false, reason: 'unsupported_age_band' };
  }

  if (selection.sessionTargetAgeBand !== '5-7') {
    return { eligible: false, reason: 'session_age_band_mismatch' };
  }

  return { eligible: true, ageBand: '5-7' };
}
