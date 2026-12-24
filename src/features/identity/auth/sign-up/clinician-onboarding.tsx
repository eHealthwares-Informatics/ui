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
import { submitClinicianSignup } from './clinician-signup-submit';
import {
  CLINICIAN_STEPS,
  AUTHORITIES,
  BILLING_PLANS,
  certificateTypeLabel,
  countryLabel,
  createDefaultClinicianData,
  formatNaira,
  validateClinicianStep,
  type ClinicianSignupData,
  type EngagementOptions,
  type SelectedFacility,
  type StepErrors,
  type UploadedCertificate,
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

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.filter((item): item is string => typeof item === 'string');
}

function normalizeCertificate(raw: unknown, index: number): UploadedCertificate | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const legacyName = typeof record.name === 'string' ? record.name : '';
  const fileName = typeof record.fileName === 'string' ? record.fileName : legacyName;
  const fileSize =
    typeof record.fileSize === 'number'
      ? record.fileSize
      : typeof record.size === 'number'
        ? record.size
        : 0;
  const fileType =
    typeof record.fileType === 'string'
      ? record.fileType
      : typeof record.type === 'string'
        ? record.type
        : '';
  return {
    id: typeof record.id === 'string' && record.id ? record.id : `certificate-restored-${index}`,
    certificateType: typeof record.certificateType === 'string' ? record.certificateType : '',
    speciality: typeof record.speciality === 'string' ? record.speciality : '',
    yearsOfService: typeof record.yearsOfService === 'string' ? record.yearsOfService : '',
    yearOfCertification:
      typeof record.yearOfCertification === 'string' ? record.yearOfCertification : '',
    fileName,
    fileSize,
    fileType,
  };
}

function normalizeFacilities(raw: unknown): SelectedFacility[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const facilities: SelectedFacility[] = [];
  raw.forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      return;
    }
    const record = item as Record<string, unknown>;
    const name = typeof record.name === 'string' ? record.name.trim() : '';
    if (!name) {
      return;
    }
    facilities.push({
      id: typeof record.id === 'string' && record.id ? record.id : `facility-restored-${index}`,
      name,
      type: typeof record.type === 'string' && record.type ? record.type : 'clinic',
      country: typeof record.country === 'string' ? record.country : '',
      state: typeof record.state === 'string' ? record.state : '',
      ...(typeof record.address === 'string' && record.address ? { address: record.address } : {}),
      source: record.source === 'concepts' ? 'concepts' : 'manual',
      ...(typeof record.externalId === 'string' && record.externalId
        ? { externalId: record.externalId }
        : {}),
    });
  });
  return facilities;
}

function normalizeEngagement(raw: unknown, defaults: EngagementOptions): EngagementOptions {
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const record = raw as Record<string, unknown>;
  return {
    chat: typeof record.chat === 'boolean' ? record.chat : defaults.chat,
    voice: typeof record.voice === 'boolean' ? record.voice : defaults.voice,
    video: typeof record.video === 'boolean' ? record.video : defaults.video,
    homeVisits: typeof record.homeVisits === 'boolean' ? record.homeVisits : defaults.homeVisits,
    followUps: typeof record.followUps === 'boolean' ? record.followUps : defaults.followUps,
    aiHandoff: typeof record.aiHandoff === 'boolean' ? record.aiHandoff : defaults.aiHandoff,
  };
}

function loadDraft(): ClinicianSignupData {
  const defaults = createDefaultClinicianData();
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<ClinicianSignupData>;
    const certificates = Array.isArray(parsed.certificates)
      ? parsed.certificates
          .map((certificate, index) => normalizeCertificate(certificate, index))
          .filter((certificate): certificate is UploadedCertificate => certificate !== null)
      : [];
    return {
      ...defaults,
      ...parsed,
      engagement: normalizeEngagement(parsed.engagement, defaults.engagement),
      certificates,
      countriesOfPractice: stringArray(parsed.countriesOfPractice) ?? defaults.countriesOfPractice,
      countriesOfResidence:
        stringArray(parsed.countriesOfResidence) ?? defaults.countriesOfResidence,
      countriesOfLicence: stringArray(parsed.countriesOfLicence) ?? defaults.countriesOfLicence,
      facilities: normalizeFacilities(parsed.facilities),
      workingDays: stringArray(parsed.workingDays) ?? defaults.workingDays,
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

function apiErrorMessage(error: unknown): string {
  const response = (error as { response?: { data?: unknown } } | null)?.response;
  const data = response?.data;
  if (typeof data === 'string' && data.trim()) {
    return `Could not submit your application: ${data.trim()}`;
  }
  if (data && typeof data === 'object') {
    const message = (data as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) {
      return `Could not submit your application: ${message.trim()}`;
    }
    if (Array.isArray(message) && message.length > 0) {
      return `Could not submit your application: ${message.join(', ')}`;
    }
  }
  if (error instanceof Error && error.message) {
    return `Could not submit your application: ${error.message}`;
  }
  return 'Could not submit your application. Please try again.';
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
        for (const errorKey of Object.keys(next)) {
          if (errorKey.startsWith(`${key}.`)) {
            delete next[errorKey];
          }
        }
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
      await submitClinicianSignup(data);
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Storage may be unavailable (private mode) — submission still succeeds.
      }
      setSubmitted(true);
    } catch (error: unknown) {
      setSummary(apiErrorMessage(error));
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
              Thank you{data.fullName ? `, ${data.fullName}` : ''}. Your clinician profile has been
              created. Our team will verify your credentials and email you at{' '}
              <strong>{data.email}</strong> once your account is activated.
            </Text>

            <div className="cs-success-summary" data-testid="sign-up-success-summary">
              <div>
                <span>Licence</span>
                <strong>
                  {data.licenceNumber} · {labelForAuthority(data.issuingAuthority)}
                </strong>
              </div>
              <div>
                <span>Countries of practice</span>
                <strong>
                  {data.countriesOfPractice.map((code) => countryLabel(code)).join(', ') || '—'}
                </strong>
              </div>
              <div>
                <span>Certificates</span>
                <strong>
                  {data.certificates.length} added
                  {data.certificates[0]
                    ? ` · ${certificateTypeLabel(data.certificates[0].certificateType)}`
                    : ''}
                </strong>
              </div>
              <div>
                <span>Facilities</span>
                <strong>
                  {data.facilities.length > 0
                    ? data.facilities.map((facility) => facility.name).join(', ')
                    : 'No facilities added'}
                </strong>
              </div>
              <div>
                <span>Plan</span>
                <strong>
                  {selectedPlan?.name ?? 'Professional'} · {formatNaira(monthlyPlanPrice)}/month
                  {data.offersFreeInitialConsultation ? ' · Free initial consultation' : ''}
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
