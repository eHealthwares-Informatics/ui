import './clinician-signup.css';
import { Button, Paper, Text, Title } from '@mantine/core';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Save, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccountBasicsStep,
  ChannelsVerificationStep,
  EngagementOptionsStep,
  LocationFacilitiesStep,
  PaymentDetailsStep,
  ProfessionalCredentialsStep,
  ScheduleAvailabilityStep,
  VerificationChannelsPanel,
} from './clinician-onboarding-steps';
import { applyStaffProfileToSignupData } from './clinician-signup-hydrate';
import {
  checkSignupIdentity,
  submitClinicianSignup,
  verifySignupOtp,
} from './clinician-signup-submit';
import {
  CLINICIAN_STEPS,
  PAYMENT_FREQUENCIES,
  certificateCountries,
  certificateTypeLabel,
  countryLabel,
  qualificationLabel,
  createDefaultClinicianData,
  formatNaira,
  signupUsername,
  validateClinicianStep,
  verificationChannelLabel,
  verificationCodeFor,
  type ClinicianSignupData,
  type CvFile,
  type EngagementOptions,
  type IdentityCheckResult,
  type SelectedFacility,
  type StepErrors,
  type UploadedCertificate,
  type VerificationChannel,
} from './clinician-signup-types';
import { STEP_ILLUSTRATIONS, STEP_ILLUSTRATION_COPY } from './onboarding-illustrations';
import { fetchSignupProfile } from './signup-profile-client';

const DRAFT_STORAGE_KEY = 'myaiha_clinician_signup_draft';

const STEP_COMPONENTS = [
  AccountBasicsStep,
  ProfessionalCredentialsStep,
  LocationFacilitiesStep,
  ScheduleAvailabilityStep,
  EngagementOptionsStep,
  PaymentDetailsStep,
  ChannelsVerificationStep,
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
  const institutionFromBackend = record.institutionFromBackend === true;
  const legacyType = typeof record.certificateType === 'string' ? record.certificateType : '';
  const legacyCustomType = typeof record.customType === 'string' ? record.customType : '';
  const storedQualification = typeof record.qualification === 'string' ? record.qualification : '';
  const legacyQualification =
    legacyType === 'other'
      ? legacyCustomType.trim() || certificateTypeLabel(legacyType)
      : legacyType
        ? certificateTypeLabel(legacyType)
        : '';
  return {
    id: typeof record.id === 'string' && record.id ? record.id : `certificate-restored-${index}`,
    qualification: storedQualification || legacyQualification,
    issuingCountry:
      typeof record.issuingCountry === 'string'
        ? record.issuingCountry
        : institutionFromBackend
          ? 'NG'
          : '',
    institution: typeof record.institution === 'string' ? record.institution : '',
    ...(typeof record.institutionId === 'string' && record.institutionId
      ? { institutionId: record.institutionId }
      : {}),
    ...(institutionFromBackend ? { institutionFromBackend: true } : {}),
    licenceNumber: typeof record.licenceNumber === 'string' ? record.licenceNumber : '',
    fileName,
    fileSize,
    fileType,
  };
}

function normalizeCv(raw: unknown): CvFile | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const fileName = typeof record.fileName === 'string' ? record.fileName : '';
  if (!fileName) {
    return null;
  }
  return {
    fileName,
    fileSize: typeof record.fileSize === 'number' ? record.fileSize : 0,
    fileType: typeof record.fileType === 'string' ? record.fileType : '',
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
    inquiryEvaluation:
      typeof record.inquiryEvaluation === 'boolean'
        ? record.inquiryEvaluation
        : defaults.inquiryEvaluation,
    physicalVisitsLocality:
      typeof record.physicalVisitsLocality === 'boolean'
        ? record.physicalVisitsLocality
        : defaults.physicalVisitsLocality,
    futureAppointments:
      typeof record.futureAppointments === 'boolean'
        ? record.futureAppointments
        : defaults.futureAppointments,
    immediateAppointments:
      typeof record.immediateAppointments === 'boolean'
        ? record.immediateAppointments
        : defaults.immediateAppointments,
  };
}

function normalizeVerificationChannels(raw: unknown): VerificationChannel[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const channels = raw.filter(
    (item): item is VerificationChannel =>
      item === 'email' || item === 'sms' || item === 'whatsapp' || item === 'telegram'
  );
  return Array.from(new Set(channels));
}

function loadDraft(): ClinicianSignupData {
  const defaults = createDefaultClinicianData();
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<ClinicianSignupData> & {
      fullName?: string;
      qualification?: string;
      qualificationInstitution?: string;
      licenceNumber?: string;
      phoneVerificationChannel?: string;
      phoneVerificationCode?: string;
    };
    const rawCertificates = Array.isArray(parsed.certificates) ? parsed.certificates : [];
    const firstRawCertificate =
      rawCertificates[0] && typeof rawCertificates[0] === 'object'
        ? (rawCertificates[0] as Record<string, unknown>)
        : undefined;
    const certificates = rawCertificates
      .map((certificate, index) => normalizeCertificate(certificate, index))
      .filter((certificate): certificate is UploadedCertificate => certificate !== null);
    const legacyQualification =
      typeof parsed.qualification === 'string' ? parsed.qualification : '';
    const legacyQualificationInstitution =
      typeof parsed.qualificationInstitution === 'string' ? parsed.qualificationInstitution : '';
    const legacyLicenceNumber =
      typeof parsed.licenceNumber === 'string' ? parsed.licenceNumber : '';
    if (certificates.length > 0) {
      const first = certificates[0];
      const firstHasStoredQualification =
        typeof firstRawCertificate?.qualification === 'string' &&
        firstRawCertificate.qualification.trim() !== '';
      if (!firstHasStoredQualification && legacyQualification.trim()) {
        first.qualification = qualificationLabel(legacyQualification);
      }
      if (!first.institution.trim() && legacyQualificationInstitution.trim()) {
        first.institution = legacyQualificationInstitution;
      }
      if (!first.licenceNumber.trim() && legacyLicenceNumber.trim()) {
        first.licenceNumber = legacyLicenceNumber;
      }
    }
    const legacySpeciality =
      firstRawCertificate && typeof firstRawCertificate.speciality === 'string'
        ? firstRawCertificate.speciality
        : '';
    const legacyYearsOfService =
      firstRawCertificate && typeof firstRawCertificate.yearsOfService === 'string'
        ? firstRawCertificate.yearsOfService
        : '';
    let firstName = typeof parsed.firstName === 'string' ? parsed.firstName : '';
    let lastName = typeof parsed.lastName === 'string' ? parsed.lastName : '';
    if (!firstName && !lastName && typeof parsed.fullName === 'string') {
      const parts = parsed.fullName.trim().split(/\s+/).filter(Boolean);
      firstName = parts[0] ?? '';
      lastName = parts.slice(1).join(' ');
    }
    const legacyPhoneChannel: VerificationChannel =
      parsed.phoneVerificationChannel === 'sms' ||
      parsed.phoneVerificationChannel === 'whatsapp' ||
      parsed.phoneVerificationChannel === 'telegram'
        ? parsed.phoneVerificationChannel
        : 'sms';
    const storedChannels = normalizeVerificationChannels(parsed.verificationChannels);
    const legacyPhoneCode =
      typeof parsed.phoneVerificationCode === 'string' ? parsed.phoneVerificationCode : '';
    const verificationChannels: VerificationChannel[] =
      storedChannels.length > 0
        ? storedChannels
        : legacyPhoneCode
          ? Array.from(new Set<VerificationChannel>(['email', legacyPhoneChannel]))
          : ['email'];
    const codeString = (value: unknown): string => (typeof value === 'string' ? value : '');
    const restored: ClinicianSignupData = {
      ...defaults,
      ...parsed,
      firstName,
      lastName,
      email: typeof parsed.email === 'string' ? parsed.email : defaults.email,
      phone: typeof parsed.phone === 'string' ? parsed.phone : defaults.phone,
      password: typeof parsed.password === 'string' ? parsed.password : defaults.password,
      confirmPassword:
        typeof parsed.confirmPassword === 'string'
          ? parsed.confirmPassword
          : defaults.confirmPassword,
      displayPicture:
        typeof parsed.displayPicture === 'string' ? parsed.displayPicture : defaults.displayPicture,
      agreeTerms: typeof parsed.agreeTerms === 'boolean' ? parsed.agreeTerms : defaults.agreeTerms,
      verificationChannels,
      emailVerificationCode: codeString(parsed.emailVerificationCode),
      smsVerificationCode:
        codeString(parsed.smsVerificationCode) ||
        (legacyPhoneChannel === 'sms' ? legacyPhoneCode : ''),
      whatsappVerificationCode:
        codeString(parsed.whatsappVerificationCode) ||
        (legacyPhoneChannel === 'whatsapp' ? legacyPhoneCode : ''),
      telegramVerificationCode:
        codeString(parsed.telegramVerificationCode) ||
        (legacyPhoneChannel === 'telegram' ? legacyPhoneCode : ''),
      engagement: normalizeEngagement(parsed.engagement, defaults.engagement),
      certificates,
      cv: normalizeCv(parsed.cv),
      speciality: typeof parsed.speciality === 'string' ? parsed.speciality : legacySpeciality,
      professionalLevel:
        typeof parsed.professionalLevel === 'string' ? parsed.professionalLevel : '',
      yearsOfExperience:
        typeof parsed.yearsOfExperience === 'string'
          ? parsed.yearsOfExperience
          : legacyYearsOfService,
      yearOfFirstCertification:
        typeof parsed.yearOfFirstCertification === 'string' ? parsed.yearOfFirstCertification : '',
      languagesSpoken: stringArray(parsed.languagesSpoken) ?? [],
      tribe: typeof parsed.tribe === 'string' ? parsed.tribe : '',
      religion: typeof parsed.religion === 'string' ? parsed.religion : '',
      facilities: normalizeFacilities(parsed.facilities),
      workingDays: stringArray(parsed.workingDays) ?? defaults.workingDays,
      bankCountry:
        typeof parsed.bankCountry === 'string' && parsed.bankCountry
          ? parsed.bankCountry
          : defaults.bankCountry,
      bankName: typeof parsed.bankName === 'string' ? parsed.bankName : '',
      accountName: typeof parsed.accountName === 'string' ? parsed.accountName : '',
      accountNumber: typeof parsed.accountNumber === 'string' ? parsed.accountNumber : '',
      paymentFrequency:
        parsed.paymentFrequency === 'daily' ||
        parsed.paymentFrequency === 'weekly' ||
        parsed.paymentFrequency === 'monthly' ||
        parsed.paymentFrequency === 'per_encounter' ||
        parsed.paymentFrequency === 'per_consultation' ||
        parsed.paymentFrequency === 'per_appointment'
          ? parsed.paymentFrequency
          : defaults.paymentFrequency,
      consultationFee:
        typeof parsed.consultationFee === 'string'
          ? parsed.consultationFee
          : defaults.consultationFee,
      offersFreeInitialConsultation:
        typeof parsed.offersFreeInitialConsultation === 'boolean'
          ? parsed.offersFreeInitialConsultation
          : defaults.offersFreeInitialConsultation,
    };
    const legacy = restored as unknown as Record<string, unknown>;
    for (const key of [
      'fullName',
      'qualification',
      'qualificationInstitution',
      'licenceNumber',
      'issuingAuthority',
      'otherAuthority',
      'countriesOfPractice',
      'countriesOfResidence',
      'countriesOfLicence',
      'palmPayPhone',
      'phoneVerificationChannel',
      'phoneVerificationCode',
      'payoutFrequency',
      'billingPlan',
      'billingCycle',
    ]) {
      delete legacy[key];
    }
    return restored;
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

function verificationErrorMessage(error: unknown, fallback: string): string {
  const response = (error as { response?: { data?: unknown } } | null)?.response;
  const data = response?.data;
  if (typeof data === 'string' && data.trim()) {
    return data.trim();
  }
  if (data && typeof data === 'object') {
    const message = (data as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) {
      return message.trim();
    }
    if (Array.isArray(message) && message.length > 0) {
      return message.map(String).join(', ');
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function SignupHeader() {
  return (
    <header className="cs-header">
      <div className="cs-brand">
        <img
          className="cs-brand-logo-image"
          src="/assets/logo.png"
          alt="eHealthWares"
          data-testid="sign-up-brand-logo"
        />
        <div>
          <Title order={2} className="cs-brand-name" data-testid="sign-up-brand-name">
            eHealthWares
          </Title>
          <Text size="xs" className="cs-brand-tagline">
            eConnect healthcare data for meaningful use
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
  const [verifyStage, setVerifyStage] = useState<'choice' | 'channels' | null>(null);
  const [dialogSummary, setDialogSummary] = useState<string | null>(null);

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
      return next;
    });
    setSummary(null);
    setDialogSummary(null);
    setSaveMessage(null);
  }, []);

  const [identityCheck, setIdentityCheck] = useState<IdentityCheckResult | null>(null);
  const [identityChecking, setIdentityChecking] = useState(false);
  const [identityCheckError, setIdentityCheckError] = useState<string | null>(null);
  const hydratedAccountId = useRef<string | null>(null);

  const performIdentityCheck = useCallback(
    async (values: {
      email: string;
      phone: string;
      firstName: string;
      lastName: string;
    }): Promise<IdentityCheckResult | null> => {
      const email = values.email.trim();
      const phone = values.phone.trim();
      const derivedUsername = signupUsername(values.firstName, values.lastName);
      if (!email && !phone && !derivedUsername) {
        setIdentityCheck(null);
        setIdentityChecking(false);
        setIdentityCheckError(null);
        return null;
      }
      setIdentityChecking(true);
      try {
        const result = await checkSignupIdentity({
          ...(email ? { email } : {}),
          ...(phone ? { phone } : {}),
          ...(derivedUsername ? { username: derivedUsername } : {}),
        });
        setIdentityCheck(result);
        setIdentityCheckError(null);
        setIdentityChecking(false);
        if (result.account?.id && hydratedAccountId.current !== result.account.id) {
          hydratedAccountId.current = result.account.id;
          void fetchSignupProfile(result.account.id).then((profile) => {
            if (profile) {
              setData((previous) => applyStaffProfileToSignupData(previous, profile));
            }
          });
        }
        if (result.account) {
          const existing = result.account;
          setData((previous) => {
            const patch: Partial<ClinicianSignupData> = {};
            if (!previous.firstName.trim() && existing.firstName) {
              patch.firstName = existing.firstName;
            }
            if (!previous.lastName.trim() && existing.lastName) {
              patch.lastName = existing.lastName;
            }
            if (!previous.email.trim() && existing.email) {
              patch.email = existing.email;
            }
            if (!previous.phone.trim() && existing.phone) {
              patch.phone = existing.phone;
            }
            if (!previous.displayPicture.trim() && existing.pictureUrl) {
              patch.displayPicture = existing.pictureUrl;
            }
            return Object.keys(patch).length > 0 ? { ...previous, ...patch } : previous;
          });
        }
        return result;
      } catch (error) {
        setIdentityCheck(null);
        setIdentityChecking(false);
        setIdentityCheckError(
          error instanceof Error
            ? error.message
            : 'Could not check email, phone and username availability. Please try again.'
        );
        return null;
      }
    },
    []
  );

  useEffect(() => {
    if (currentStep !== 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      void performIdentityCheck({
        email: data.email,
        phone: data.phone,
        firstName: data.firstName,
        lastName: data.lastName,
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [currentStep, data.email, data.phone, data.firstName, data.lastName, performIdentityCheck]);

  const goToStep = (step: number) => {
    setCurrentStep(step);
    setErrors({});
    setSummary(null);
    setDialogSummary(null);
    setVerifyStage(null);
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

  const validateDataSteps = (): boolean => {
    for (let step = 0; step < CLINICIAN_STEPS.length - 1; step += 1) {
      const validation = validateClinicianStep(step, data);
      if (Object.keys(validation).length > 0) {
        setCurrentStep(step);
        setErrors(validation);
        setSummary(`Please complete "${CLINICIAN_STEPS[step].title}" before submitting.`);
        return false;
      }
    }
    return true;
  };

  const handleContinue = async () => {
    if (currentStep === CLINICIAN_STEPS.length - 1) {
      if (!validateDataSteps()) {
        return;
      }
      const identityCheckResult = await performIdentityCheck({
        email: data.email,
        phone: data.phone,
        firstName: data.firstName,
        lastName: data.lastName,
      });
      if (!identityCheckResult || !identityCheckResult.canProceed) {
        setCurrentStep(0);
        setSummary(
          identityCheckResult?.message ??
            'Could not verify your account details. Please fix the highlighted fields before submitting.'
        );
        return;
      }
      setErrors({});
      setSummary(null);
      setDialogSummary(null);
      setVerifyStage('choice');
      return;
    }

    const validation = validateClinicianStep(currentStep, data);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setSummary('Please fix the highlighted fields before continuing.');
      return;
    }

    if (currentStep === 0) {
      const identityCheckResult = await performIdentityCheck({
        email: data.email,
        phone: data.phone,
        firstName: data.firstName,
        lastName: data.lastName,
      });
      if (!identityCheckResult || !identityCheckResult.canProceed) {
        setSummary(
          identityCheckResult?.message ??
            'Could not check email, phone and username availability. Please try again.'
        );
        return;
      }
      const existing = identityCheckResult.account;
      if (existing) {
        const patch: Partial<ClinicianSignupData> = {};
        if (!data.firstName.trim() && existing.firstName) patch.firstName = existing.firstName;
        if (!data.lastName.trim() && existing.lastName) patch.lastName = existing.lastName;
        if (!data.email.trim() && existing.email) patch.email = existing.email;
        if (!data.phone.trim() && existing.phone) patch.phone = existing.phone;
        if (Object.keys(patch).length > 0) {
          update(patch);
        }
      }
    }

    const nextStep = currentStep + 1;
    setErrors({});
    setSummary(null);
    setCurrentStep(nextStep);
    setMaxVisited((visited) => Math.max(visited, nextStep));
    persistDraft(data);
  };

  const submitApplication = async (includeVerificationCodes: boolean): Promise<boolean> => {
    try {
      await submitClinicianSignup(data, { includeVerificationCodes });
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Storage may be unavailable (private mode) — submission still succeeds.
      }
      setSubmitted(true);
      setVerifyStage(null);
      return true;
    } catch (error: unknown) {
      setSummary(apiErrorMessage(error));
      setVerifyStage(null);
      return false;
    }
  };

  const handleVerifyLater = async () => {
    setSubmitting(true);
    setDialogSummary(null);
    try {
      await submitApplication(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAndSubmit = async () => {
    const validation = validateClinicianStep(CLINICIAN_STEPS.length - 1, data);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setDialogSummary(
        'Enter a valid verification code for every selected channel, or choose Verify later.'
      );
      return;
    }

    setSubmitting(true);
    setErrors({});
    setDialogSummary(null);
    setSummary(null);
    try {
      for (const channel of data.verificationChannels) {
        try {
          await verifySignupOtp({
            channel,
            ...(channel === 'email'
              ? { email: data.email.trim().toLowerCase() }
              : { phone: data.phone.trim() }),
            code: verificationCodeFor(data, channel).trim(),
          });
        } catch (error: unknown) {
          const label = verificationChannelLabel(channel);
          setErrors({
            [`${channel}VerificationCode`]: verificationErrorMessage(
              error,
              `Invalid ${label} verification code`
            ),
          });
          setDialogSummary(`Please verify your ${label} code before submitting.`);
          return;
        }
      }
      await submitApplication(true);
    } finally {
      setSubmitting(false);
    }
  };

  const fullName = [data.firstName.trim(), data.lastName.trim()].filter(Boolean).join(' ');
  const certificateCountryLabels = certificateCountries(data.certificates).map((code) =>
    countryLabel(code)
  );
  const paymentFrequencyLabel =
    PAYMENT_FREQUENCIES.find((item) => item.value === data.paymentFrequency)?.label ??
    data.paymentFrequency;
  const firstCertificate = data.certificates[0];
  const firstCertificateLabel = firstCertificate ? firstCertificate.qualification.trim() : '';
  const licenceNumbers = data.certificates
    .map((certificate) => certificate.licenceNumber.trim())
    .filter(Boolean);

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
              Thank you{fullName ? `, ${fullName}` : ''}. Your clinician profile has been created.
              Our team will verify your credentials and email you at <strong>{data.email}</strong>{' '}
              once your account is activated.
            </Text>

            <div className="cs-success-summary" data-testid="sign-up-success-summary">
              <div>
                <span>Licence</span>
                <strong>{licenceNumbers.join(', ') || '—'}</strong>
              </div>
              <div>
                <span>Certificates</span>
                <strong>
                  {data.certificates.length} added
                  {firstCertificateLabel ? ` · ${firstCertificateLabel}` : ''}
                </strong>
              </div>
              <div>
                <span>Specialty</span>
                <strong>{data.speciality.trim() || '—'}</strong>
              </div>
              <div>
                <span>Professional experience</span>
                <strong>
                  {data.yearsOfExperience.trim() ? `${data.yearsOfExperience.trim()} years` : '—'}
                </strong>
              </div>
              <div>
                <span>Certificate countries</span>
                <strong>{certificateCountryLabels.join(', ') || '—'}</strong>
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
                <span>Payment frequency</span>
                <strong>{paymentFrequencyLabel}</strong>
              </div>
              <div>
                <span>Channels verification</span>
                <strong>
                  {data.verificationChannels.some(
                    (channel) => verificationCodeFor(data, channel).trim().length > 0
                  )
                    ? `Verified: ${data.verificationChannels
                        .filter((channel) => verificationCodeFor(data, channel).trim().length > 0)
                        .map((channel) => verificationChannelLabel(channel))
                        .join(', ')}`
                    : 'Verify later — pending'}
                </strong>
              </div>
              <div>
                <span>Consultation fee</span>
                <strong>
                  {formatNaira(Number(data.consultationFee) || 0)}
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
              <StepComponent
                data={data}
                errors={errors}
                update={update}
                identityCheck={identityCheck}
                identityChecking={identityChecking}
                identityCheckError={identityCheckError}
              />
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
              onClick={() => void handleContinue()}
              loading={submitting}
              disabled={submitting}
              data-testid="sign-up-continue"
            >
              {isLastStep ? 'Submit Application' : 'Continue'}
            </Button>
          </div>
        </Paper>
      </main>

      {verifyStage && (
        <div className="cs-verify-overlay" data-testid="sign-up-verify-overlay">
          <div
            className="cs-verify-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sign-up-verify-dialog-title"
            data-testid="sign-up-verify-dialog"
          >
            {verifyStage === 'choice' ? (
              <>
                <div className="cs-verify-dialog-icon" aria-hidden>
                  <ShieldCheck size={30} />
                </div>
                <Title
                  order={3}
                  id="sign-up-verify-dialog-title"
                  className="cs-verify-dialog-title"
                  data-testid="sign-up-verify-dialog-title"
                >
                  Verify your channels?
                </Title>
                <Text className="cs-verify-dialog-copy">
                  You can verify your email and phone channels now, or submit now and verify them
                  later from your profile.
                </Text>

                <div className="cs-verify-choice-grid">
                  <button
                    type="button"
                    className="cs-verify-choice cs-verify-choice-primary"
                    onClick={() => {
                      setErrors({});
                      setDialogSummary(null);
                      setVerifyStage('channels');
                    }}
                    disabled={submitting}
                    data-testid="sign-up-verify-now"
                  >
                    <CheckCircle2 size={22} />
                    <span>
                      <strong>Verify now</strong>
                      <span>Select channels, send codes and verify before submitting.</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="cs-verify-choice"
                    onClick={() => void handleVerifyLater()}
                    disabled={submitting}
                    data-testid="sign-up-verify-later"
                  >
                    <Save size={22} />
                    <span>
                      <strong>Verify later</strong>
                      <span>Submit without verification codes and confirm channels later.</span>
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="cs-verify-dialog-head">
                  <div>
                    <Title
                      order={3}
                      id="sign-up-verify-dialog-title"
                      className="cs-verify-dialog-title"
                      data-testid="sign-up-verify-dialog-title"
                    >
                      Communication Channels
                    </Title>
                    <Text className="cs-verify-dialog-copy">
                      Select the channels to verify, send a code to each, then enter the codes
                      below.
                    </Text>
                  </div>
                  <button
                    type="button"
                    className="cs-verify-close"
                    aria-label="Back to verification choices"
                    onClick={() => {
                      setVerifyStage('choice');
                      setErrors({});
                      setDialogSummary(null);
                    }}
                    disabled={submitting}
                    data-testid="sign-up-verify-back-icon"
                  >
                    <ArrowLeft size={18} />
                  </button>
                </div>

                <VerificationChannelsPanel data={data} errors={errors} update={update} />

                {dialogSummary && (
                  <Text
                    className="cs-summary-error"
                    role="alert"
                    data-testid="sign-up-verify-error-summary"
                  >
                    {dialogSummary}
                  </Text>
                )}

                <div className="cs-verify-actions">
                  <Button
                    variant="default"
                    onClick={() => {
                      setVerifyStage('choice');
                      setErrors({});
                      setDialogSummary(null);
                    }}
                    disabled={submitting}
                    data-testid="sign-up-verify-back"
                  >
                    Back
                  </Button>
                  <Button
                    className="cs-primary-button"
                    onClick={() => void handleVerifyAndSubmit()}
                    loading={submitting}
                    disabled={submitting}
                    data-testid="sign-up-verify-submit"
                  >
                    Verify &amp; Submit
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
