import { ClinicianOnboarding } from '../clinician-onboarding';

/**
 * Public clinician sign-up flow.
 *
 * Multi-step onboarding modeled on the MyAIha clinician journey: account
 * basics, professional credentials, practice location, schedule, payouts,
 * billing plan and patient engagement options. Progress can be saved to
 * localStorage and resumed later; the final step submits the application for
 * credential verification.
 */
export function SignUp() {
  return <ClinicianOnboarding />;
}
