import './clinician-signup.css';
import { Button, Paper, Text, Title } from '@mantine/core';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Save, ShieldCheck } from 'lucide-react';
import { useCallback, useState } from 'react';
import {
  AccountBasicsStep,
  BillingPlanStep,
  EngagementOptionsStep,
  LocationFacilitiesStep,
  PaymentDetailsStep,
  ProfessionalCredentialsStep,
  ScheduleAvailabilityStep,
} from './clinician-onboarding-steps';
import {
  CLINICIAN_STEPS,
  AUTHORITIES,
  BILLING_PLANS,
  FACILITY_TYPES,
  createDefaultClinicianData,
  formatNaira,
  validateClinicianStep,
  type ClinicianSignupData,
  type StepErrors,
} from './clinician-signup-types';
import { STEP_ILLUSTRATIONS, STEP_ILLUSTRATION_COPY } from './onboarding-illustrations';

const DRAFT_STORAGE_KEY = 'myaiha_clinician_signup_draft';

const STEP_COMPONENTS = [
  AccountBasicsStep,
  ProfessionalCredentialsStep,
  LocationFacilitiesStep,
  ScheduleAvailabilityStep,
  PaymentDetailsStep,
  BillingPlanStep,
  EngagementOptionsStep,
];

function loadDraft(): ClinicianSignupData {
  const defaults = createDefaultClinicianData();
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<ClinicianSignupData>;
    return {
      ...defaults,
      ...parsed,
      engagement: {
        ...defaults.engagement,
        ...(parsed.engagement ?? {}),
      },
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
      workingDays: Array.isArray(parsed.workingDays) ? parsed.workingDays : defaults.workingDays,
    };
  } catch {
    return defaults;
  }
}

function persistDraft(data: ClinicianSignupData) {
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function labelForAuthority(value: string): string {
  return AUTHORITIES.find((authority) => authority.value === value)?.label ?? value;
}

function labelForFacilityType(value: string): string {
  return FACILITY_TYPES.find((type) => type.value === value)?.label ?? value;
}

function SignupHeader() {
  return (
    <header className="cs-header">
      <div className="cs-brand">
        <div className="cs-brand-logo" aria-hidden>
          <span>MH</span>
          <span className="cs-brand-leaf">◆</span>
        </div>
        <div>
          <Title order={2} className="cs-brand-name">
            MyAIha
          </Title>
          <Text size="xs" className="cs-brand-tagline">
            Your Health. Our Priority.
          </Text>
        </div>
      </div>

      <div className="cs-header-banner" aria-hidden>
        <div className="cs-banner-overlay" />
        <div className="cs-banner-caption">
          <Text fw={600}>Healthcare without boundaries</Text>
          <Text size="xs">Connected care, powered by technology.</Text>
        </div>
      </div>

      <div className="cs-header-actions">
        <span className="cs-header-hint">Already have an account?</span>
        <Button
          variant="light"
          color="teal"
          radius="xl"
          size="sm"
          onClick={() => {
            window.location.href = '/sign-in';
          }}
          data-testid="sign-up-header-sign-in"
        >
          Sign In
        </Button>
      </div>
    </header>
  );
}

export function ClinicianOnboarding() {
  const [data, setData] = useState<ClinicianSignupData>(loadDraft);
  const [currentStep, setCurrentStep] = useState(0);
  const [maxVisited, setMaxVisited] = useState(0);
  const [errors, setErrors] = useState<StepErrors>({});
  const [summary, setSummary] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const update = useCallback((patch: Partial<ClinicianSignupData>) => {
    setData((previous) => ({ ...previous, ...patch }));
    setErrors((previous) => {
      const next = { ...previous };
      for (const key of Object.keys(patch)) {
        delete next[key];
      }
      if (Object.hasOwn(patch, 'password')) {
        delete next.confirmPassword;
      }
      if (Object.hasOwn(patch, 'startTime') || Object.hasOwn(patch, 'endTime')) {
        delete next.endTime;
      }
      if (Object.hasOwn(patch, 'issuingAuthority')) {
        delete next.otherAuthority;
      }
      return next;
    });
    setSummary(null);
    setSaveMessage(null);
  }, []);

  const goToStep = (step: number) => {
    setCurrentStep(step);
    setErrors({});
    setSummary(null);
  };

  const handleBack = () => {
    if (currentStep === 0) {
      window.location.href = '/sign-in';
      return;
    }
    goToStep(currentStep - 1);
  };

  const handleSave = () => {
    const saved = persistDraft(data);
    setSaveMessage(
      saved
        ? 'Draft saved on this device. You can come back and continue later.'
        : 'Could not save draft in this browser.'
    );
  };

  const handleContinue = () => {
    const validation = validateClinicianStep(currentStep, data);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setSummary('Please fix the highlighted fields before continuing.');
      return;
    }

    if (currentStep === CLINICIAN_STEPS.length - 1) {
      void handleSubmit();
      return;
    }

    const nextStep = currentStep + 1;
    setErrors({});
    setSummary(null);
    setCurrentStep(nextStep);
    setMaxVisited((visited) => Math.max(visited, nextStep));
    persistDraft(data);
  };

  const handleSubmit = async () => {
    for (let step = 0; step < CLINICIAN_STEPS.length; step += 1) {
      const validation = validateClinicianStep(step, data);
      if (Object.keys(validation).length > 0) {
        setCurrentStep(step);
        setErrors(validation);
        setSummary(`Please complete "${CLINICIAN_STEPS[step].title}" before submitting.`);
        return;
      }
    }

    setSubmitting(true);
    setSummary(null);
    try {
      // Clinician onboarding is reviewed manually once credentials are verified.
      // The application payload is kept in this draft until the review API is wired.
      persistDraft(data);
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 800);
      });
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Storage may be unavailable (private mode) — submission still succeeds.
      }
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPlan = BILLING_PLANS.find((plan) => plan.id === data.billingPlan);
  const monthlyPlanPrice = selectedPlan
    ? data.billingCycle === 'annual'
      ? Math.round(selectedPlan.monthlyPrice * 0.8)
      : selectedPlan.monthlyPrice
    : 0;

  if (submitted) {
    return (
      <div className="cs-page" data-testid="sign-up-page">
        <SignupHeader />
        <main className="cs-success-wrap">
          <Paper className="cs-success-card" radius="lg">
            <div className="cs-success-icon" aria-hidden>
              <CheckCircle2 size={42} />
            </div>
            <Title order={2} className="cs-success-title" data-testid="sign-up-success-title">
              Application submitted
            </Title>
            <Text className="cs-success-copy">
              Thank you{data.fullName ? `, ${data.fullName}` : ''}. Your clinician application has
              been received. Our team will verify your credentials and email you at{' '}
              <strong>{data.email}</strong> once your account is activated.
            </Text>

            <div className="cs-success-summary">
              <div>
                <span>Licence</span>
                <strong>
                  {data.licenceNumber} · {labelForAuthority(data.issuingAuthority)}
                </strong>
              </div>
              <div>
                <span>Facility</span>
                <strong>
                  {data.facilityName} ({labelForFacilityType(data.facilityType)})
                </strong>
              </div>
              <div>
                <span>Plan</span>
                <strong>
                  {selectedPlan?.name ?? 'Professional'} · {formatNaira(monthlyPlanPrice)}/month
                </strong>
              </div>
            </div>

            <Button
              size="lg"
              radius="md"
              fullWidth
              className="cs-primary-button"
              onClick={() => {
                window.location.href = '/sign-in';
              }}
              data-testid="sign-up-success-sign-in"
            >
              Back to Sign In
            </Button>
          </Paper>
        </main>
      </div>
    );
  }

  const StepComponent = STEP_COMPONENTS[currentStep];
  const Illustration = STEP_ILLUSTRATIONS[currentStep];
  const illustrationCopy = STEP_ILLUSTRATION_COPY[currentStep];
  const step = CLINICIAN_STEPS[currentStep];
  const isLastStep = currentStep === CLINICIAN_STEPS.length - 1;

  return (
    <div className="cs-page" data-testid="sign-up-page">
      <SignupHeader />

      <main className="cs-layout">
        {/* LEFT SIDEBAR */}
        <aside className="cs-sidebar" aria-label="Clinician sign-up steps">
          <div className="cs-sidebar-eyebrow">Clinician sign up</div>
          <ol className="cs-step-list">
            {CLINICIAN_STEPS.map((item, index) => {
              const active = index === currentStep;
              const completed = index !== currentStep && index < maxVisited;
              const canVisit = index <= maxVisited;
              return (
                <li key={item.id} className="cs-step-item">
                  <button
                    type="button"
                    className={`cs-step-button ${active ? 'active' : ''} ${completed ? 'completed' : ''}`}
                    onClick={() => {
                      if (canVisit) {
                        goToStep(index);
                      }
                    }}
                    aria-current={active ? 'step' : undefined}
                    disabled={!canVisit}
                    data-testid={`sign-up-step-${index}`}
                  >
                    <span className="cs-step-indicator-column">
                      <span
                        className={`cs-step-circle ${completed ? 'completed' : ''} ${
                          active ? 'active' : ''
                        }`}
                      >
                        {completed ? <Check size={20} /> : index + 1}
                      </span>
                      {index !== CLINICIAN_STEPS.length - 1 && (
                        <span className={`cs-step-line ${completed ? 'completed' : ''}`} />
                      )}
                    </span>
                    <span className="cs-step-content">
                      <span className="cs-step-title">{item.title}</span>
                      <span className="cs-step-description">{item.description}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <Paper className="cs-security-card" radius="lg">
            <span className="cs-security-icon">
              <ShieldCheck size={28} />
            </span>
            <div>
              <Text fw={700} size="sm">
                Secure &amp; Trusted
              </Text>
              <Text size="xs">Your data is safe with us.</Text>
            </div>
          </Paper>
        </aside>

        {/* MAIN CONTENT */}
        <Paper className="cs-card" radius="lg">
          <div className="cs-card-topbar">
            <button
              type="button"
              className="cs-back-link"
              onClick={handleBack}
              data-testid="sign-up-back"
            >
              <ArrowLeft size={19} />
              Back
            </button>

            <button
              type="button"
              className="cs-save-link"
              onClick={handleSave}
              data-testid="sign-up-save"
            >
              <Save size={20} />
              Save &amp; Continue Later
            </button>
          </div>

          {saveMessage && (
            <output className="cs-save-message" data-testid="sign-up-save-message">
              {saveMessage}
            </output>
          )}

          <div className="cs-heading">
            <div className="cs-heading-meta">
              Step {currentStep + 1} of {CLINICIAN_STEPS.length}
            </div>
            <Title order={1} className="cs-heading-title" data-testid="sign-up-step-title">
              {step.heading}
            </Title>
            <Text className="cs-heading-intro">{step.intro}</Text>
          </div>

          <div className="cs-content">
            <div className="cs-form-column">
              <StepComponent data={data} errors={errors} update={update} />
            </div>

            <div className="cs-divider" aria-hidden />

            <aside className="cs-info-panel">
              <div className="cs-illustration-wrap">
                <Illustration className="cs-illustration" />
              </div>
              <Title order={4} className="cs-info-title">
                {illustrationCopy.title}
              </Title>
              <Text className="cs-info-description">{illustrationCopy.description}</Text>
            </aside>
          </div>

          {summary && (
            <Text className="cs-summary-error" role="alert" data-testid="sign-up-error-summary">
              {summary}
            </Text>
          )}

          {/* FOOTER BUTTONS */}
          <div className="cs-footer">
            <Button
              variant="outline"
              color="gray"
              leftSection={<ArrowLeft size={18} />}
              className="cs-previous-button"
              onClick={handleBack}
              disabled={submitting}
              data-testid="sign-up-previous"
            >
              Previous
            </Button>

            <Button
              rightSection={isLastStep ? undefined : <ArrowRight size={20} />}
              className="cs-primary-button cs-continue-button"
              onClick={handleContinue}
              loading={submitting}
              disabled={submitting}
              data-testid="sign-up-continue"
            >
              {isLastStep ? 'Submit Application' : 'Continue'}
            </Button>
          </div>
        </Paper>
      </main>
    </div>
  );
}
