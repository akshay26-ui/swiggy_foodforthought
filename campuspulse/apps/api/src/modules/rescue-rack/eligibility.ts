import type {
  EvaluateRescueChecklistRequest,
  RescueEligibilityStatus,
} from '@campuspulse/shared';

export interface EligibilityEvaluation {
  status: Extract<RescueEligibilityStatus, 'ELIGIBLE' | 'INELIGIBLE'>;
  failureReasons: string[];
}

/**
 * Pure deterministic eligibility evaluator for prepared surplus meals.
 *
 * Rules (ALL must pass for ELIGIBLE; ANY violation -> INELIGIBLE with reasons):
 * - served === false ("no")
 * - opened === false ("no")
 * - withinTimeTempWindow === true (organiser confirms)
 * - sealedAndLabelled === true (captain confirms)
 * - withinShelfLife === true (organiser confirms)
 */
export function evaluateRescueEligibility(
  checklist: Pick<
    EvaluateRescueChecklistRequest,
    | 'served'
    | 'opened'
    | 'withinTimeTempWindow'
    | 'sealedAndLabelled'
    | 'withinShelfLife'
  >,
): EligibilityEvaluation {
  const failureReasons: string[] = [];

  if (checklist.served) {
    failureReasons.push('Food has already been served.');
  }
  if (checklist.opened) {
    failureReasons.push('Packaging has been opened.');
  }
  if (!checklist.withinTimeTempWindow) {
    failureReasons.push(
      'Not confirmed within safe time-temperature window (organiser confirmation required).',
    );
  }
  if (!checklist.sealedAndLabelled) {
    failureReasons.push(
      'Not confirmed sealed and labelled (captain confirmation required).',
    );
  }
  if (!checklist.withinShelfLife) {
    failureReasons.push(
      'Not confirmed within shelf life (organiser confirmation required).',
    );
  }

  return {
    status: failureReasons.length === 0 ? 'ELIGIBLE' : 'INELIGIBLE',
    failureReasons,
  };
}
