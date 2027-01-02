import {
  Autocomplete,
  Button,
  Checkbox,
  Modal,
  PasswordInput,
  Select,
  Switch,
  TagsInput,
  TextInput,
} from '@mantine/core';
import {
  Building2,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Headphones,
  Home,
  Info,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { requestSignupOtp } from './clinician-signup-submit';
import {
  COUNTRIES,
  COUNTRY_STATES,
  DEFAULT_SPECIALITIES,
  ENGAGEMENT_OPTIONS,
  FACILITY_TYPES,
  LANGUAGE_SUGGESTIONS,
  PAYMENT_FREQUENCIES,
  PROFESSIONAL_LEVELS,
  RELIGION_OPTIONS,
  QUALIFICATION_LICENCE_TRAINING_GROUPS,
  SLOT_DURATIONS,
  TIME_SLOTS,
  TIMEZONES,
  VERIFICATION_CHANNELS,
  WORKING_DAYS,
  banksForCountry,
  certificateCountries,
  countryLabel,
  deviceFileSummary,
  signupUsername,
  verificationChannelLabel,
  verificationCodeFor,
  verificationCodePatch,
  type ClinicianSignupData,
  type EngagementOptions,
  type IdentityCheckResult,
  type Option,
  type SelectedFacility,
  type StepErrors,
  type UploadedCertificate,
  type VerificationChannel,
} from './clinician-signup-types';
import {
  fetchSignupStates,
  searchSignupFacilities,
  type ConceptsFacility,
} from './concepts-client';
import {
  ALLOWED_DISPLAY_PICTURE_TYPES,
  MAX_DISPLAY_PICTURE_BYTES,
  uploadSignupDisplayPicture,
} from './signup-upload-client';
import { fetchSignupSpecialities } from './specialities-client';

export type StepProps = {
  data: ClinicianSignupData;
  errors: StepErrors;
  update: (patch: Partial<ClinicianSignupData>) => void;
  verificationOpen?: boolean;
  identityCheck?: IdentityCheckResult | null;
  identityChecking?: boolean;
  identityCheckError?: string | null;
};

export const fieldClassNames = {
  input: 'cs-input',
  label: 'cs-label',
  error: 'cs-error',
  description: 'cs-hint',
};

const MAX_CERTIFICATE_BYTES = 10 * 1024 * 1024;
const ALLOWED_CERTIFICATE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_CERTIFICATES = 10;

function facilityTypeLabel(value: string): string {
  return FACILITY_TYPES.find((type) => type.value === value)?.label ?? value;
}

function uniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function otpErrorMessage(error: unknown, fallback: string): string {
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

type OtpRequestState = {
  sending: boolean;
  sentTo: string | null;
  devCode: string | null;
  error: string | null;
};

const EMPTY_OTP_STATE: OtpRequestState = {
  sending: false,
  sentTo: null,
  devCode: null,
  error: null,
};

function displayName(data: ClinicianSignupData): string {
  return [data.firstName.trim(), data.lastName.trim()].filter(Boolean).join(' ') || 'there';
}

function describeIdentityAccount(account: {
  firstName?: string | null;
  lastName?: string | null;
  username?: string;
  email?: string | null;
  phone?: string | null;
}): string {
  const name =
    [account.firstName, account.lastName].filter(Boolean).join(' ') ||
    account.username ||
    'Existing account';
  return [
    name,
    account.email ?? 'no email',
    account.phone ?? 'no phone',
    account.username ? `@${account.username}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function AccountBasicsStep({
  data,
  errors,
  update,
  identityCheck,
  identityChecking,
  identityCheckError,
}: StepProps) {
  const username = signupUsername(data.firstName, data.lastName);
  const conflict = identityCheck?.conflict === true;
  const account = identityCheck?.account ?? null;
  const emailAccount = identityCheck?.fields.email.account ?? null;
  const phoneAccount = identityCheck?.fields.phone.account ?? null;
  const usernameAccount = identityCheck?.fields.username.account ?? null;
  const checking = identityChecking === true;
  const [pictureUploading, setPictureUploading] = useState(false);
  const [pictureError, setPictureError] = useState<string | null>(null);
  const pictureInputRef = useRef<HTMLInputElement>(null);

  const attachDisplayPicture = async (file: File | undefined | null) => {
    if (!file) {
      return;
    }
    if (!ALLOWED_DISPLAY_PICTURE_TYPES.includes(file.type)) {
      setPictureError('Upload a JPG, PNG, WEBP or GIF image');
      return;
    }
    if (file.size > MAX_DISPLAY_PICTURE_BYTES) {
      setPictureError('Image must be 5MB or smaller');
      return;
    }
    setPictureUploading(true);
    setPictureError(null);
    try {
      const url = await uploadSignupDisplayPicture(file);
      update({ displayPicture: url });
    } catch (error) {
      setPictureError(
        error instanceof Error && error.message
          ? `Could not upload display picture: ${error.message}`
          : 'Could not upload display picture. Please try again.'
      );
    } finally {
      setPictureUploading(false);
    }
  };

  let emailCheck: string | null = null;
  let emailCheckError = false;
  if (data.email.trim()) {
    if (checking && !identityCheck) {
      emailCheck = 'Checking email…';
    } else if (emailAccount) {
      emailCheck = `Already registered: ${describeIdentityAccount(emailAccount)}`;
      emailCheckError = conflict;
    } else if (account?.email && account.email.toLowerCase() !== data.email.trim().toLowerCase()) {
      emailCheck = `This account is linked to email ${account.email}`;
      emailCheckError = true;
    } else if (identityCheck) {
      emailCheck = 'Email is available';
    }
  }

  let phoneCheck: string | null = null;
  let phoneCheckError = false;
  if (data.phone.trim()) {
    if (checking && !identityCheck) {
      phoneCheck = 'Checking phone number…';
    } else if (phoneAccount) {
      phoneCheck = `Already registered: ${describeIdentityAccount(phoneAccount)}`;
      phoneCheckError = conflict;
    } else if (
      account?.phone &&
      account.phone.replace(/\D/g, '') !== data.phone.replace(/\D/g, '')
    ) {
      phoneCheck = `This account is linked to phone ${account.phone}`;
      phoneCheckError = true;
    } else if (identityCheck) {
      phoneCheck = 'Phone number is available';
    }
  }

  let usernameCheck: string | null = null;
  let usernameCheckError = false;
  if (username) {
    if (checking && !identityCheck) {
      usernameCheck = `Username: ${username} (checking…)`;
    } else if (usernameAccount) {
      usernameCheck = `Username ${username} already taken: ${describeIdentityAccount(usernameAccount)}`;
      usernameCheckError = conflict;
    } else if (account?.username && account.username !== username) {
      usernameCheck = `This account uses username ${account.username}`;
      usernameCheckError = true;
    } else if (identityCheck) {
      usernameCheck = `Username ${username} is available`;
    }
  }

  return (
    <div className="cs-form-stack">
      <div className="cs-field-grid">
        <div>
          <TextInput
            label="Email address"
            placeholder="you@example.com"
            type="email"
            required
            withAsterisk
            value={data.email}
            onChange={(event) => update({ email: event.currentTarget.value })}
            error={errors.email}
            classNames={fieldClassNames}
            data-testid="sign-up-email"
            autoComplete="email"
          />
          {emailCheck && (
            <p
              className={emailCheckError ? 'cs-field-error' : 'cs-hint'}
              data-testid="sign-up-email-check"
            >
              {emailCheck}
            </p>
          )}
        </div>

        <div>
          <TextInput
            label="Phone number"
            placeholder="e.g. 0803 123 4567"
            required
            withAsterisk
            value={data.phone}
            onChange={(event) => update({ phone: event.currentTarget.value })}
            error={errors.phone}
            classNames={fieldClassNames}
            data-testid="sign-up-phone"
            autoComplete="tel"
          />
          {phoneCheck && (
            <p
              className={phoneCheckError ? 'cs-field-error' : 'cs-hint'}
              data-testid="sign-up-phone-check"
            >
              {phoneCheck}
            </p>
          )}
        </div>
      </div>

      {identityCheckError && (
        <p className="cs-field-error" data-testid="sign-up-identity-check-error" role="alert">
          {identityCheckError}
        </p>
      )}

      <div className="cs-display-picture" data-testid="sign-up-display-picture">
        <span className="cs-label">Display picture</span>
        <p className="cs-hint">
          Upload a clear photo of yourself (JPG, PNG, WEBP or GIF, max 5MB).
        </p>
        <div className="cs-display-picture-row">
          {data.displayPicture ? (
            <img
              src={data.displayPicture}
              alt="Display picture preview"
              className="cs-display-picture-preview"
              data-testid="sign-up-display-picture-preview"
            />
          ) : (
            <div className="cs-display-picture-placeholder" aria-hidden="true">
              <Upload size={20} strokeWidth={1.8} color="#078b8b" />
            </div>
          )}
          <div className="cs-display-picture-actions">
            <input
              ref={pictureInputRef}
              id="sign-up-display-picture-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="cs-visually-hidden"
              onChange={(event) => {
                void attachDisplayPicture(event.currentTarget.files?.[0]);
                event.currentTarget.value = '';
              }}
              data-testid="sign-up-display-picture-input"
            />
            <Button
              type="button"
              variant="outline"
              size="xs"
              loading={pictureUploading}
              onClick={() => pictureInputRef.current?.click()}
              data-testid="sign-up-display-picture-upload"
            >
              {data.displayPicture ? 'Replace picture' : 'Upload picture'}
            </Button>
            {data.displayPicture && (
              <Button
                type="button"
                variant="subtle"
                color="gray"
                size="xs"
                onClick={() => {
                  setPictureError(null);
                  update({ displayPicture: '' });
                }}
                data-testid="sign-up-display-picture-remove"
              >
                Remove
              </Button>
            )}
          </div>
        </div>
        {pictureError && (
          <p className="cs-field-error" data-testid="sign-up-display-picture-error" role="alert">
            {pictureError}
          </p>
        )}
      </div>

      <div className="cs-field-grid">
        <TextInput
          label="First name"
          placeholder="e.g. Amaka"
          required
          withAsterisk
          value={data.firstName}
          onChange={(event) => update({ firstName: event.currentTarget.value })}
          error={errors.firstName}
          classNames={fieldClassNames}
          data-testid="sign-up-first-name"
          autoComplete="given-name"
        />

        <TextInput
          label="Last name"
          placeholder="e.g. Okafor"
          required
          withAsterisk
          value={data.lastName}
          onChange={(event) => update({ lastName: event.currentTarget.value })}
          error={errors.lastName}
          classNames={fieldClassNames}
          data-testid="sign-up-last-name"
          autoComplete="family-name"
        />
      </div>

      {username && (
        <p
          className={usernameCheckError ? 'cs-field-error' : 'cs-hint'}
          data-testid="sign-up-username-check"
        >
          {usernameCheck ?? `Username: ${username}`}
        </p>
      )}

      <div className="cs-field-grid">
        <PasswordInput
          label="Password"
          placeholder="At least 8 characters"
          required
          withAsterisk
          value={data.password}
          onChange={(event) => update({ password: event.currentTarget.value })}
          error={errors.password}
          classNames={fieldClassNames}
          data-testid="sign-up-password"
          autoComplete="new-password"
        />

        <PasswordInput
          label="Confirm password"
          placeholder="Repeat your password"
          required
          withAsterisk
          value={data.confirmPassword}
          onChange={(event) => update({ confirmPassword: event.currentTarget.value })}
          error={errors.confirmPassword}
          classNames={fieldClassNames}
          data-testid="sign-up-confirm-password"
          autoComplete="new-password"
        />
      </div>

      <div className="cs-verification-notice">
        <Info size={18} />
        <span>We will verify your email and phone channels after you submit your application.</span>
      </div>

      <div>
        <Checkbox
          label={
            <span className="cs-checkbox-label">
              I agree to the{' '}
              <a
                href="https://ehealthwares.com/terms-of-service"
                target="_blank"
                rel="noreferrer noopener"
              >
                Terms of Service
              </a>{' '}
              and{' '}
              <a
                href="https://ehealthwares.com/privacy-policy"
                target="_blank"
                rel="noreferrer noopener"
              >
                Privacy Policy
              </a>
              .
            </span>
          }
          checked={data.agreeTerms}
          onChange={(event) => update({ agreeTerms: event.currentTarget.checked })}
          classNames={{ label: 'cs-checkbox-label' }}
          data-testid="sign-up-agree-terms"
        />
        {errors.agreeTerms && (
          <p className="cs-field-error" data-testid="sign-up-agree-terms-error" role="alert">
            {errors.agreeTerms}
          </p>
        )}
      </div>
    </div>
  );
}

function makeCertificate(partial: Partial<UploadedCertificate> = {}): UploadedCertificate {
  return {
    id: uniqueId('cert'),
    qualification: '',
    issuingCountry: '',
    institution: '',
    licenceNumber: '',
    fileName: '',
    fileSize: 0,
    fileType: '',
    ...partial,
  };
}

function readCertificateFile(file: File): UploadedCertificate | null {
  if (!ALLOWED_CERTIFICATE_TYPES.includes(file.type) || file.size > MAX_CERTIFICATE_BYTES) {
    return null;
  }
  return makeCertificate({
    fileName: file.name,
    fileSize: file.size,
    fileType: file.type,
  });
}

type CertificateInstitutionFieldProps = {
  certificate: UploadedCertificate;
  index: number;
  error?: string;
  updateCertificate: (index: number, patch: Partial<UploadedCertificate>) => void;
};

function CertificateInstitutionField({
  certificate,
  index,
  error,
  updateCertificate,
}: CertificateInstitutionFieldProps) {
  const [options, setOptions] = useState<ConceptsFacility[]>([]);
  const [searching, setSearching] = useState(false);
  const query = certificate.institution.trim();

  useEffect(() => {
    if (certificate.institutionFromBackend || query.length < 2) {
      setOptions([]);
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchSignupFacilities({ query, countryCode: 'NG', limit: 6 })
        .then((results) => {
          if (!active) {
            return;
          }
          const seenNames = new Set<string>();
          const uniqueResults = results.filter((result) => {
            const key = result.name.trim().toLowerCase();
            if (!key || seenNames.has(key)) {
              return false;
            }
            seenNames.add(key);
            return true;
          });
          const exact = uniqueResults.find(
            (result) => result.name.trim().toLowerCase() === query.toLowerCase()
          );
          if (exact) {
            updateCertificate(index, {
              institution: exact.name,
              institutionId: exact.externalId ?? exact.id,
              institutionFromBackend: true,
              issuingCountry: 'NG',
            });
            setOptions([]);
            return;
          }
          setOptions(uniqueResults);
        })
        .catch(() => {
          if (active) {
            setOptions([]);
          }
        })
        .finally(() => {
          if (active) {
            setSearching(false);
          }
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
      setSearching(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, certificate.institutionFromBackend, index]);

  const handleChange = (value: string) => {
    const match = options.find((option) => option.name === value);
    if (match) {
      updateCertificate(index, {
        institution: match.name,
        institutionId: match.externalId ?? match.id,
        institutionFromBackend: true,
        issuingCountry: 'NG',
      });
      setOptions([]);
      return;
    }
    updateCertificate(index, {
      institution: value,
      institutionId: undefined,
      institutionFromBackend: false,
      ...(certificate.institutionFromBackend ? { issuingCountry: '' } : {}),
    });
  };

  return (
    <Autocomplete
      label="Issuing institution"
      placeholder="Search or enter e.g. University of Lagos"
      required
      withAsterisk
      value={certificate.institution}
      data={options.map((option) => option.name)}
      onChange={handleChange}
      error={error}
      description={
        certificate.institutionFromBackend
          ? 'Matched in the directory — issuing country set to Nigeria.'
          : searching
            ? 'Searching the directory…'
            : 'Search the directory or type your issuing institution manually.'
      }
      classNames={fieldClassNames}
      data-testid={`sign-up-certificate-institution-${index}`}
      autoComplete="off"
    />
  );
}

export function ProfessionalCredentialsStep({ data, errors, update }: StepProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [specialtyOptions, setSpecialtyOptions] = useState<string[]>(DEFAULT_SPECIALITIES);

  useEffect(() => {
    let active = true;
    fetchSignupSpecialities()
      .then((options) => {
        if (active) {
          setSpecialtyOptions(options);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const addCertificates = (incoming: FileList | File[] | null) => {
    if (!incoming) {
      return;
    }
    const files = Array.from(incoming);
    if (files.length === 0) {
      return;
    }

    const accepted: UploadedCertificate[] = [];
    let rejected = false;

    for (const file of files) {
      const certificate = readCertificateFile(file);
      if (!certificate) {
        rejected = true;
        continue;
      }
      accepted.push(certificate);
    }

    if (rejected) {
      setUploadError('Only PDF, JPG or PNG files up to 10 MB are allowed.');
    } else {
      setUploadError(null);
    }

    if (accepted.length > 0) {
      const next = [...data.certificates, ...accepted].slice(0, MAX_CERTIFICATES);
      if (data.certificates.length + accepted.length > MAX_CERTIFICATES) {
        setUploadError(`You can add up to ${MAX_CERTIFICATES} certificates.`);
      }
      update({ certificates: next });
    }
  };

  const addEmptyCertificate = () => {
    if (data.certificates.length >= MAX_CERTIFICATES) {
      setUploadError(`You can add up to ${MAX_CERTIFICATES} certificates.`);
      return;
    }
    setUploadError(null);
    update({ certificates: [...data.certificates, makeCertificate()] });
  };

  const updateCertificate = (index: number, patch: Partial<UploadedCertificate>) => {
    update({
      certificates: data.certificates.map((certificate, certificateIndex) =>
        certificateIndex === index ? { ...certificate, ...patch } : certificate
      ),
    });
  };

  const attachFile = (index: number, files: FileList | null) => {
    const file = files?.[0];
    if (!file) {
      return;
    }
    if (!ALLOWED_CERTIFICATE_TYPES.includes(file.type) || file.size > MAX_CERTIFICATE_BYTES) {
      setUploadError('Only PDF, JPG or PNG files up to 10 MB are allowed.');
      return;
    }
    setUploadError(null);
    updateCertificate(index, {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
    });
  };

  const removeCertificate = (id: string) => {
    update({ certificates: data.certificates.filter((certificate) => certificate.id !== id) });
  };

  const attachCv = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) {
      return;
    }
    if (!ALLOWED_CERTIFICATE_TYPES.includes(file.type) || file.size > MAX_CERTIFICATE_BYTES) {
      setCvError('Only PDF, JPG or PNG files up to 10 MB are allowed.');
      return;
    }
    setCvError(null);
    update({
      cv: {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
      },
    });
  };

  const hasCertificate = data.certificates.length > 0;

  return (
    <div className="cs-form-stack">
      {/* CV UPLOAD */}
      <div>
        <span className="cs-label">Curriculum Vitae (CV)</span>
        <p className="cs-hint">Upload your current CV (PDF, JPG or PNG, max 10MB).</p>
        <div
          className={`cs-dropzone cs-cv-dropzone ${data.cv ? 'cs-dropzone-compact' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            attachCv(event.dataTransfer.files);
          }}
          data-testid="sign-up-cv-dropzone"
        >
          {data.cv ? (
            <div className="cs-cert-file-row cs-cv-file-row">
              <FileText size={18} color="#078b8b" />
              <span className="cs-cert-file-name" data-testid="sign-up-cv-file">
                {data.cv.fileName}
              </span>
              <span className="cs-certificate-size">{deviceFileSummary(data.cv.fileSize)}</span>
              <label className="cs-cert-file-button">
                Replace
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  className="cs-visually-hidden"
                  onChange={(event) => {
                    attachCv(event.currentTarget.files);
                    event.currentTarget.value = '';
                  }}
                  data-testid="sign-up-cv-input"
                />
              </label>
              <button
                type="button"
                className="cs-cert-card-remove"
                aria-label="Remove CV"
                onClick={() => update({ cv: null })}
                data-testid="sign-up-cv-remove"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ) : (
            <label className="cs-dropzone-label cs-dropzone-label-compact">
              <Upload size={22} strokeWidth={1.8} color="#078b8b" />
              <span className="cs-dropzone-title">Upload your CV</span>
              <span className="cs-dropzone-sub">
                or <span className="cs-browse-text">browse files</span>
              </span>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png"
                className="cs-visually-hidden"
                onChange={(event) => {
                  attachCv(event.currentTarget.files);
                  event.currentTarget.value = '';
                }}
                data-testid="sign-up-cv-input"
              />
            </label>
          )}
        </div>
        {cvError && (
          <p className="cs-field-error" data-testid="sign-up-cv-error" role="alert">
            {cvError}
          </p>
        )}
      </div>

      <div className="cs-field-grid">
        <Autocomplete
          label="Specialty"
          placeholder="Select or type your specialty"
          required
          withAsterisk
          data={specialtyOptions}
          value={data.speciality}
          onChange={(value) => update({ speciality: value })}
          error={errors.speciality}
          classNames={fieldClassNames}
          data-testid="sign-up-specialty"
          autoComplete="off"
        />

        <Select
          label="Professional Level"
          placeholder="Select professional level"
          required
          withAsterisk
          data={PROFESSIONAL_LEVELS}
          value={data.professionalLevel || null}
          onChange={(value) => update({ professionalLevel: value ?? '' })}
          error={errors.professionalLevel}
          classNames={fieldClassNames}
          searchable
          data-testid="sign-up-professional-level"
        />
      </div>

      <div className="cs-field-grid">
        <TextInput
          label="Years of Professional practice"
          placeholder="e.g. 5"
          required
          withAsterisk
          inputMode="numeric"
          value={data.yearsOfExperience}
          onChange={(event) =>
            update({
              yearsOfExperience: event.currentTarget.value.replace(/\D/g, '').slice(0, 2),
            })
          }
          error={errors.yearsOfExperience}
          classNames={fieldClassNames}
          data-testid="sign-up-years-experience"
        />

        <TextInput
          label="Year of first professional certification"
          placeholder="e.g. 2015"
          required
          withAsterisk
          inputMode="numeric"
          maxLength={4}
          value={data.yearOfFirstCertification}
          onChange={(event) =>
            update({
              yearOfFirstCertification: event.currentTarget.value.replace(/\D/g, '').slice(0, 4),
            })
          }
          error={errors.yearOfFirstCertification}
          classNames={fieldClassNames}
          data-testid="sign-up-year-first-certification"
        />
      </div>

      {/* CERTIFICATES */}
      <div>
        <div className="cs-cert-heading">
          <div>
            <span className="cs-label">
              Certificates <span className="cs-required">*</span>
            </span>
            <p className="cs-hint">
              Add one or more certificates — each with its qualification, issuing institution and
              licence or institution number.
            </p>
          </div>
        </div>

        <div
          className={`cs-dropzone ${hasCertificate ? 'cs-dropzone-compact cs-dropzone-mini' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            addCertificates(event.dataTransfer.files);
          }}
          data-testid="sign-up-certificates-dropzone"
        >
          <label
            className={`cs-dropzone-label ${hasCertificate ? 'cs-dropzone-label-compact' : ''}`}
          >
            <Upload size={hasCertificate ? 20 : 30} strokeWidth={1.8} color="#078b8b" />
            {hasCertificate ? (
              <>
                <span className="cs-dropzone-title">Add another certificate file</span>
                <span className="cs-dropzone-sub">
                  PDF, JPG, PNG — or <span className="cs-browse-text">browse files</span>
                </span>
              </>
            ) : (
              <>
                <span className="cs-dropzone-title">Drag and drop your certificate files here</span>
                <span className="cs-dropzone-sub">
                  or <span className="cs-browse-text">browse files</span>
                </span>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,image/jpeg,image/png"
              className="cs-visually-hidden"
              onChange={(event) => {
                addCertificates(event.currentTarget.files);
                event.currentTarget.value = '';
              }}
              data-testid="sign-up-certificates-input"
            />
          </label>
        </div>

        <p className="cs-upload-hint">Supported formats: PDF, JPG, PNG • Max size: 10MB per file</p>

        {uploadError && (
          <p className="cs-field-error" data-testid="sign-up-certificates-error" role="alert">
            {uploadError}
          </p>
        )}

        {errors.certificates && (
          <p
            className="cs-field-error"
            data-testid="sign-up-certificates-validation-error"
            role="alert"
          >
            {errors.certificates}
          </p>
        )}

        {data.certificates.length > 0 && (
          <div className="cs-cert-cards">
            {data.certificates.map((certificate, index) => {
              const prefix = `certificates.${index}`;
              return (
                <div
                  key={certificate.id}
                  className="cs-cert-card"
                  data-testid={`sign-up-certificate-card-${index}`}
                >
                  <div className="cs-cert-card-head">
                    <span className="cs-cert-card-title">Certificate {index + 1}</span>
                    <button
                      type="button"
                      className="cs-cert-card-remove"
                      aria-label={`Remove certificate ${index + 1}`}
                      onClick={() => removeCertificate(certificate.id)}
                      data-testid={`sign-up-remove-certificate-${index}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <Autocomplete
                    label="Qualification / Licence / Training"
                    placeholder="Enter or select qualification, licence or training"
                    required
                    withAsterisk
                    data={QUALIFICATION_LICENCE_TRAINING_GROUPS}
                    value={certificate.qualification}
                    onChange={(value) => updateCertificate(index, { qualification: value })}
                    error={errors[`${prefix}.qualification`]}
                    classNames={fieldClassNames}
                    data-testid={`sign-up-certificate-qualification-${index}`}
                    autoComplete="off"
                  />

                  <div className="cs-cert-institution-fields">
                    <CertificateInstitutionField
                      certificate={certificate}
                      index={index}
                      error={errors[`${prefix}.institution`]}
                      updateCertificate={updateCertificate}
                    />
                    {!certificate.institutionFromBackend ? (
                      <Select
                        label="Issuing country"
                        placeholder="Select country"
                        required
                        withAsterisk
                        data={COUNTRIES}
                        value={certificate.issuingCountry || null}
                        onChange={(value) =>
                          updateCertificate(index, { issuingCountry: value ?? '' })
                        }
                        error={errors[`${prefix}.issuingCountry`]}
                        classNames={fieldClassNames}
                        searchable
                        allowDeselect={false}
                        data-testid={`sign-up-certificate-country-${index}`}
                      />
                    ) : (
                      <p
                        className="cs-institution-verified"
                        data-testid={`sign-up-certificate-country-derived-${index}`}
                      >
                        <CheckCircle2 size={15} />
                        Issuing country: Nigeria (matched in directory)
                      </p>
                    )}
                  </div>

                  <TextInput
                    label="Licence Number or Institution number"
                    placeholder="e.g. MDCN-123456 or institution number"
                    required
                    withAsterisk
                    value={certificate.licenceNumber}
                    onChange={(event) =>
                      updateCertificate(index, { licenceNumber: event.currentTarget.value })
                    }
                    error={errors[`${prefix}.licenceNumber`]}
                    classNames={fieldClassNames}
                    data-testid={`sign-up-certificate-licence-${index}`}
                  />

                  <div className="cs-cert-file-row">
                    {certificate.fileName ? (
                      <>
                        <span className="cs-cert-file-name">{certificate.fileName}</span>
                        {certificate.fileSize > 0 && (
                          <span className="cs-certificate-size">
                            {deviceFileSummary(certificate.fileSize)}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="cs-cert-file-empty">No file attached yet</span>
                    )}
                    <label className="cs-cert-file-button">
                      {certificate.fileName ? 'Replace file' : 'Attach file'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png"
                        className="cs-visually-hidden"
                        onChange={(event) => {
                          attachFile(index, event.currentTarget.files);
                          event.currentTarget.value = '';
                        }}
                        data-testid={`sign-up-certificate-file-${index}`}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="cs-add-certificate-row">
          <Button
            variant="light"
            color="teal"
            size="xs"
            leftSection={<Plus size={15} />}
            onClick={addEmptyCertificate}
            data-testid="sign-up-add-certificate"
          >
            Add certificate
          </Button>
        </div>
      </div>

      <div className="cs-verification-notice">
        <ClipboardCheck size={20} />
        <span>Certificates will be verified before activation</span>
      </div>
    </div>
  );
}

type CountryFacilitySectionProps = {
  countryCode: string;
  states: Option[];
  facilities: SelectedFacility[];
  onAdd: (facility: SelectedFacility) => void;
};

function CountryFacilitySection({
  countryCode,
  states,
  facilities,
  onAdd,
}: CountryFacilitySectionProps) {
  const [searchState, setSearchState] = useState('');
  const [facilityQuery, setFacilityQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ConceptsFacility[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualType, setManualType] = useState('clinic');
  const [manualState, setManualState] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const country = countryLabel(countryCode);
  const stateData = states.length > 0 ? states : (COUNTRY_STATES[countryCode] ?? []);

  const runFacilitySearch = async () => {
    const query = facilityQuery.trim();
    if (query.length < 2) {
      setSearchError('Enter at least 2 characters to search facilities.');
      setSearchResults([]);
      setHasSearched(false);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const results = await searchSignupFacilities({
        query,
        countryCode,
        stateCode: searchState || undefined,
      });
      setSearchResults(results);
      setHasSearched(true);
    } catch (error: unknown) {
      setSearchError(
        error instanceof Error ? error.message : 'Could not load facilities from concepts.'
      );
      setSearchResults([]);
      setHasSearched(false);
    } finally {
      setSearching(false);
    }
  };

  const addConceptFacility = (facility: ConceptsFacility) => {
    const alreadyAdded = facilities.some(
      (item) => item.source === 'concepts' && item.id === facility.id
    );
    if (alreadyAdded) {
      return;
    }
    onAdd({
      id: facility.id,
      name: facility.name,
      type: facility.type,
      country: country,
      state: facility.state,
      ...(facility.address ? { address: facility.address } : {}),
      source: 'concepts',
      ...(facility.externalId ? { externalId: facility.externalId } : {}),
    });
  };

  const addManualFacility = () => {
    const name = manualName.trim();
    if (!name) {
      setManualError('Enter the facility name.');
      return;
    }
    if (!manualState) {
      setManualError('Select the state or province.');
      return;
    }
    const manualStateLabel =
      stateData.find((state) => state.value === manualState)?.label ?? manualState;
    onAdd({
      id: uniqueId('manual-facility'),
      name,
      type: manualType || 'clinic',
      country,
      state: manualStateLabel,
      ...(manualAddress.trim() ? { address: manualAddress.trim() } : {}),
      source: 'manual',
    });
    setManualName('');
    setManualType('clinic');
    setManualState('');
    setManualAddress('');
    setManualError(null);
    setManualOpen(false);
  };

  return (
    <div className="cs-facility-country" data-testid={`sign-up-facility-country-${countryCode}`}>
      <div className="cs-facility-country-head">
        <span className="cs-facility-country-title">{country}</span>
        <span className="cs-facility-country-sub">
          Search facilities in {country} or add one manually.
        </span>
      </div>

      <Select
        label="State / Province"
        placeholder="All states"
        data={stateData}
        value={searchState || null}
        onChange={(value) => setSearchState(value ?? '')}
        classNames={fieldClassNames}
        clearable
        searchable
        data-testid={`sign-up-facility-search-state-${countryCode}`}
      />

      <div className="cs-facility-search-row">
        <TextInput
          label="Search facilities"
          placeholder="e.g. Grace Medical Centre"
          value={facilityQuery}
          onChange={(event) => setFacilityQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void runFacilitySearch();
            }
          }}
          leftSection={<Search size={17} />}
          classNames={fieldClassNames}
          data-testid={`sign-up-facility-search-input-${countryCode}`}
        />
        <Button
          variant="light"
          color="teal"
          className="cs-facility-search-button"
          loading={searching}
          onClick={() => void runFacilitySearch()}
          data-testid={`sign-up-facility-search-button-${countryCode}`}
        >
          Search
        </Button>
      </div>

      {countryCode !== 'NG' && (
        <p className="cs-hint" data-testid={`sign-up-facility-directory-note-${countryCode}`}>
          The facility directory is currently available for Nigeria. Use manual entry below for
          facilities in {country}.
        </p>
      )}

      {searchError && (
        <p
          className="cs-field-error"
          data-testid={`sign-up-facility-search-error-${countryCode}`}
          role="alert"
        >
          {searchError}
        </p>
      )}

      {searchResults.length > 0 && (
        <ul className="cs-facility-results" data-testid={`sign-up-facility-results-${countryCode}`}>
          {searchResults.map((facility, index) => {
            const alreadyAdded = facilities.some(
              (item) => item.source === 'concepts' && item.id === facility.id
            );
            return (
              <li
                key={facility.id}
                className="cs-facility-result"
                data-testid={`sign-up-facility-result-${countryCode}-${index}`}
              >
                <div className="cs-facility-copy">
                  <span className="cs-facility-name">{facility.name}</span>
                  <span className="cs-facility-meta">
                    {facilityTypeLabel(facility.type)}
                    {facility.state ? ` · ${facility.state}` : ''}
                    {facility.country ? ` · ${facility.country}` : ''}
                  </span>
                </div>
                <Button
                  size="xs"
                  variant={alreadyAdded ? 'default' : 'light'}
                  color="teal"
                  disabled={alreadyAdded}
                  onClick={() => addConceptFacility(facility)}
                  data-testid={`sign-up-facility-result-add-${countryCode}-${index}`}
                >
                  {alreadyAdded ? 'Added' : 'Add'}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {hasSearched && !searching && searchResults.length === 0 && !searchError && (
        <p className="cs-hint" data-testid={`sign-up-facility-search-empty-${countryCode}`}>
          No facilities found. Try a different search or add your facility manually.
        </p>
      )}

      <Button
        variant="default"
        size="xs"
        leftSection={<Plus size={15} />}
        onClick={() => {
          setManualOpen(true);
          setManualError(null);
        }}
        data-testid={`sign-up-manual-facility-toggle-${countryCode}`}
      >
        Add facility manually
      </Button>

      <Modal
        opened={manualOpen}
        onClose={() => {
          setManualOpen(false);
          setManualError(null);
        }}
        title={`Add facility manually — ${country}`}
        centered
        size="md"
      >
        <div
          className="cs-manual-panel cs-manual-modal"
          data-testid={`sign-up-manual-facility-panel-${countryCode}`}
        >
          <TextInput
            label="Facility name"
            placeholder="e.g. Grace Medical Centre"
            required
            withAsterisk
            value={manualName}
            onChange={(event) => setManualName(event.currentTarget.value)}
            classNames={fieldClassNames}
            data-testid={`sign-up-manual-facility-name-${countryCode}`}
          />

          <div className="cs-field-grid">
            <Select
              label="Facility type"
              data={FACILITY_TYPES}
              value={manualType}
              onChange={(value) => setManualType(value ?? 'clinic')}
              classNames={fieldClassNames}
              allowDeselect={false}
              data-testid={`sign-up-manual-facility-type-${countryCode}`}
            />

            <TextInput
              label="Country"
              value={country}
              readOnly
              classNames={fieldClassNames}
              data-testid={`sign-up-manual-facility-country-${countryCode}`}
            />
          </div>

          <Select
            label="State / Province"
            placeholder="Select state or province"
            required
            withAsterisk
            data={stateData}
            value={manualState || null}
            onChange={(value) => setManualState(value ?? '')}
            classNames={fieldClassNames}
            searchable
            allowDeselect={false}
            data-testid={`sign-up-manual-facility-state-${countryCode}`}
          />

          <TextInput
            label="Address (optional)"
            placeholder="Street address or landmark"
            value={manualAddress}
            onChange={(event) => setManualAddress(event.currentTarget.value)}
            classNames={fieldClassNames}
            data-testid={`sign-up-manual-facility-address-${countryCode}`}
          />

          {manualError && (
            <p
              className="cs-field-error"
              data-testid={`sign-up-manual-facility-error-${countryCode}`}
              role="alert"
            >
              {manualError}
            </p>
          )}

          <div className="cs-manual-actions">
            <Button
              size="xs"
              variant="default"
              onClick={() => {
                setManualOpen(false);
                setManualError(null);
              }}
              data-testid={`sign-up-manual-facility-cancel-${countryCode}`}
            >
              Cancel
            </Button>
            <Button
              size="xs"
              color="teal"
              onClick={addManualFacility}
              data-testid={`sign-up-manual-facility-add-${countryCode}`}
            >
              Add facility
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function LocationFacilitiesStep({ data, update }: StepProps) {
  const [stateOptions, setStateOptions] = useState<Record<string, Option[]>>({});

  const certificateCountryCodes = certificateCountries(data.certificates);
  const certificateCountryKey = certificateCountryCodes.join(',');

  // Prefer the concepts reference data, but keep the mirrored static lists as a
  // fallback when concepts is unreachable.
  useEffect(() => {
    const codes = certificateCountryKey ? certificateCountryKey.split(',') : [];
    if (codes.length === 0) {
      return;
    }
    let active = true;
    const loadStates = async () => {
      const settled = await Promise.allSettled(
        codes.map(async (code) => {
          const remoteStates = await fetchSignupStates(code);
          return [
            code,
            remoteStates.map((state) => ({ value: state.code, label: state.name })),
          ] as const;
        })
      );
      if (!active) {
        return;
      }
      setStateOptions((previous) => {
        const next = { ...previous };
        for (const result of settled) {
          if (result.status === 'fulfilled' && result.value[1].length > 0) {
            next[result.value[0]] = result.value[1];
          }
        }
        return next;
      });
    };
    void loadStates().catch(() => {
      // Static state lists remain in place.
    });
    return () => {
      active = false;
    };
  }, [certificateCountryKey]);

  const addFacility = (facility: SelectedFacility) => {
    const alreadyAdded = data.facilities.some((item) => item.id === facility.id);
    if (alreadyAdded) {
      return;
    }
    update({ facilities: [...data.facilities, facility] });
  };

  const removeFacility = (id: string) => {
    update({ facilities: data.facilities.filter((facility) => facility.id !== id) });
  };

  return (
    <div className="cs-form-stack">
      <div className="cs-verification-notice" data-testid="sign-up-affiliation-notice">
        <Info size={20} />
        <span>We can affiliate you with a healthcare provider in your location.</span>
      </div>

      {/* ABOUT YOU */}
      <div className="cs-facility-panel" data-testid="sign-up-demographics-panel">
        <div className="cs-section-heading">
          <span className="cs-label">About you</span>
          <p className="cs-hint">
            Languages are the languages you can deliver care with. Add your tribe and religion too.
          </p>
        </div>

        <TagsInput
          label="Languages spoken"
          placeholder="Type a language and press Enter"
          description="Select the languages you can deliver care with."
          data={LANGUAGE_SUGGESTIONS}
          value={data.languagesSpoken}
          onChange={(value) => update({ languagesSpoken: value })}
          clearable
          classNames={fieldClassNames}
          data-testid="sign-up-languages-spoken"
        />

        <div className="cs-field-grid">
          <TextInput
            label="Tribe"
            placeholder="e.g. Yoruba"
            value={data.tribe}
            onChange={(event) => update({ tribe: event.currentTarget.value })}
            classNames={fieldClassNames}
            data-testid="sign-up-tribe"
          />
          <Select
            label="Religion"
            placeholder="Select religion"
            data={RELIGION_OPTIONS}
            value={data.religion || null}
            onChange={(value) => update({ religion: value ?? '' })}
            clearable
            searchable
            classNames={fieldClassNames}
            data-testid="sign-up-religion"
          />
        </div>
      </div>

      {/* FACILITIES */}
      <div className="cs-facility-panel">
        <div className="cs-section-heading">
          <span className="cs-label">Facilities</span>
          <p className="cs-hint">
            Facility lists follow the issuing country of your certificates. Pick facilities from the
            concepts directory (hospitals, clinics, pharmacies and laboratories) or add your
            facility manually.
          </p>
        </div>

        {certificateCountryCodes.length === 0 ? (
          <p className="cs-hint" data-testid="sign-up-facility-no-countries">
            Add a certificate with an issuing country in Certifications to see the facility list for
            that country.
          </p>
        ) : (
          <div className="cs-facility-sections">
            {certificateCountryCodes.map((countryCode) => (
              <div
                key={countryCode}
                className="cs-facility-section"
                data-testid={`sign-up-facility-section-${countryCode}`}
              >
                <CountryFacilitySection
                  countryCode={countryCode}
                  states={stateOptions[countryCode] ?? []}
                  facilities={data.facilities}
                  onAdd={addFacility}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {data.facilities.length > 0 && (
        <div>
          <span className="cs-label">Selected facilities</span>
          <ul className="cs-selected-facilities" data-testid="sign-up-selected-facilities">
            {data.facilities.map((facility, index) => (
              <li
                key={facility.id}
                className="cs-selected-facility"
                data-testid={`sign-up-selected-facility-${index}`}
              >
                <span className="cs-facility-icon" aria-hidden>
                  <Building2 size={18} />
                </span>
                <div className="cs-facility-copy">
                  <span className="cs-facility-name">{facility.name}</span>
                  <span className="cs-facility-meta">
                    {facilityTypeLabel(facility.type)}
                    {facility.state ? ` · ${facility.state}` : ''}
                    {facility.country ? ` · ${facility.country}` : ''}
                  </span>
                </div>
                {facility.source === 'concepts' && (
                  <span className="cs-facility-badge">Directory</span>
                )}
                <button
                  type="button"
                  className="cs-facility-remove"
                  aria-label={`Remove ${facility.name}`}
                  onClick={() => removeFacility(facility.id)}
                  data-testid={`sign-up-remove-facility-${index}`}
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ScheduleAvailabilityStep({ data, errors, update }: StepProps) {
  return (
    <div className="cs-form-stack">
      <div>
        <span className="cs-label">
          Working days <span className="cs-required">*</span>
        </span>
        <Checkbox.Group
          value={data.workingDays}
          onChange={(value) => update({ workingDays: value })}
          className="cs-days-group"
          data-testid="sign-up-working-days"
        >
          <div className="cs-days-row">
            {WORKING_DAYS.map((day) => (
              <Checkbox
                key={day.value}
                value={day.value}
                label={day.label}
                className="cs-day-checkbox"
                data-testid={`sign-up-day-${day.value}`}
              />
            ))}
          </div>
        </Checkbox.Group>
        {errors.workingDays && (
          <p className="cs-field-error" data-testid="sign-up-working-days-error" role="alert">
            {errors.workingDays}
          </p>
        )}
      </div>

      <div className="cs-field-grid">
        <Select
          label="Start time"
          data={TIME_SLOTS}
          value={data.startTime}
          onChange={(value) => update({ startTime: value ?? '' })}
          required
          withAsterisk
          error={errors.startTime}
          classNames={fieldClassNames}
          allowDeselect={false}
          data-testid="sign-up-start-time"
        />

        <Select
          label="End time"
          data={TIME_SLOTS}
          value={data.endTime}
          onChange={(value) => update({ endTime: value ?? '' })}
          required
          withAsterisk
          error={errors.endTime}
          classNames={fieldClassNames}
          allowDeselect={false}
          data-testid="sign-up-end-time"
        />
      </div>

      <div className="cs-field-grid">
        <Select
          label="Consultation length"
          data={SLOT_DURATIONS}
          value={data.slotDuration}
          onChange={(value) => update({ slotDuration: value ?? '' })}
          required
          withAsterisk
          error={errors.slotDuration}
          classNames={fieldClassNames}
          allowDeselect={false}
          data-testid="sign-up-slot-duration"
        />

        <Select
          label="Timezone"
          data={TIMEZONES}
          value={data.timezone}
          onChange={(value) => update({ timezone: value ?? '' })}
          required
          withAsterisk
          error={errors.timezone}
          classNames={fieldClassNames}
          allowDeselect={false}
          searchable
          data-testid="sign-up-timezone"
        />
      </div>

      <div className="cs-switch-card">
        <div>
          <span className="cs-switch-title">Accept urgent consultation requests</span>
          <span className="cs-switch-sub">
            Allow same-day bookings when you are online and available.
          </span>
        </div>
        <Switch
          checked={data.urgentConsults}
          onChange={(event) => update({ urgentConsults: event.currentTarget.checked })}
          aria-label="Accept urgent consultation requests"
          data-testid="sign-up-urgent-consults"
          color="#078b8b"
        />
      </div>

      <div className="cs-verification-notice">
        <Info size={20} />
        <span>Patients can only book slots within these hours ({data.timezone}).</span>
      </div>
    </div>
  );
}

export function PaymentDetailsStep({ data, errors, update }: StepProps) {
  const certificateCountryCodes = certificateCountries(data.certificates);
  const availableBankCountries =
    certificateCountryCodes.length > 0 ? certificateCountryCodes : ['NG'];
  const effectiveBankCountry = availableBankCountries.includes(data.bankCountry)
    ? data.bankCountry
    : availableBankCountries[0];
  const bankOptions = banksForCountry(effectiveBankCountry);
  const hasMultipleBankCountries = availableBankCountries.length > 1;
  const bankCountryOptions = availableBankCountries.map((code) => ({
    value: code,
    label: countryLabel(code),
  }));

  return (
    <div className="cs-form-stack">
      <div>
        <span className="cs-label">
          Payout bank account <span className="cs-required">*</span>
        </span>
        <p className="cs-hint">Bank choices follow the issuing country of your certificates.</p>
      </div>

      {hasMultipleBankCountries ? (
        <Select
          label="Bank country"
          data={bankCountryOptions}
          value={effectiveBankCountry}
          onChange={(value) =>
            update({
              bankCountry: value ?? availableBankCountries[0],
              bankName: '',
            })
          }
          required
          withAsterisk
          error={errors.bankCountry}
          classNames={fieldClassNames}
          allowDeselect={false}
          searchable
          data-testid="sign-up-bank-country"
        />
      ) : (
        <p className="cs-otp-status" data-testid="sign-up-bank-country-note">
          Banks available in {countryLabel(effectiveBankCountry)}.
        </p>
      )}

      <TextInput
        label="Account holder name"
        placeholder="Name exactly as it appears on the account"
        required
        withAsterisk
        value={data.accountName}
        onChange={(event) => update({ accountName: event.currentTarget.value })}
        error={errors.accountName}
        classNames={fieldClassNames}
        data-testid="sign-up-account-name"
      />

      <div className="cs-field-grid">
        <Select
          label="Bank"
          placeholder="Select your bank"
          data={bankOptions}
          value={data.bankName || null}
          onChange={(value) => update({ bankName: value ?? '' })}
          required
          withAsterisk
          error={errors.bankName}
          classNames={fieldClassNames}
          searchable
          data-testid="sign-up-bank-name"
        />

        <TextInput
          label="Account number"
          placeholder="Account number"
          inputMode="numeric"
          maxLength={18}
          required
          withAsterisk
          value={data.accountNumber}
          onChange={(event) =>
            update({ accountNumber: event.currentTarget.value.replace(/\D/g, '').slice(0, 18) })
          }
          error={errors.accountNumber}
          classNames={fieldClassNames}
          data-testid="sign-up-account-number"
        />
      </div>

      <div>
        <span className="cs-label">
          Payment frequency <span className="cs-required">*</span>
        </span>
        <p className="cs-hint">Choose how patients are billed when they reach you.</p>
        <div className="cs-frequency-grid" role="radiogroup" aria-label="Payment frequency">
          {PAYMENT_FREQUENCIES.map((option) => {
            const selected = data.paymentFrequency === option.value;
            return (
              <label
                key={option.value}
                className={`cs-method-card ${selected ? 'selected' : ''}`}
                data-testid={`sign-up-payment-frequency-${option.value}`}
              >
                <input
                  type="radio"
                  name="paymentFrequency"
                  value={option.value}
                  checked={selected}
                  onChange={() => update({ paymentFrequency: option.value })}
                />
                <span className="cs-method-title">{option.label}</span>
                <span className="cs-method-sub">{option.description}</span>
              </label>
            );
          })}
        </div>
        {errors.paymentFrequency && (
          <p className="cs-field-error" data-testid="sign-up-payment-frequency-error" role="alert">
            {errors.paymentFrequency}
          </p>
        )}
      </div>

      <TextInput
        label="Standard consultation fee (₦)"
        placeholder="e.g. 5000"
        leftSection="₦"
        inputMode="numeric"
        value={data.consultationFee}
        onChange={(event) =>
          update({ consultationFee: event.currentTarget.value.replace(/\D/g, '').slice(0, 9) })
        }
        error={errors.consultationFee}
        classNames={fieldClassNames}
        data-testid="sign-up-consultation-fee"
      />

      <div className="cs-switch-card">
        <div>
          <span className="cs-switch-title">I can offer an initial free consultation.</span>
          <span className="cs-switch-sub">
            Let patients book their first consultation with you at no charge.
          </span>
        </div>
        <Switch
          checked={data.offersFreeInitialConsultation}
          onChange={(event) =>
            update({ offersFreeInitialConsultation: event.currentTarget.checked })
          }
          aria-label="I can offer an initial free consultation."
          data-testid="sign-up-free-consultation"
          color="#078b8b"
        />
      </div>

      <div className="cs-verification-notice">
        <Info size={20} />
        <span>
          Payout details are verified before your first settlement. You can update them later from
          your profile.
        </span>
      </div>
    </div>
  );
}

const engagementIcons: Record<keyof EngagementOptions, typeof MessageCircle> = {
  chat: MessageCircle,
  voice: Headphones,
  video: Video,
  homeVisits: Home,
  followUps: ClipboardCheck,
  aiHandoff: Sparkles,
  inquiryEvaluation: ClipboardList,
  physicalVisitsLocality: MapPin,
  futureAppointments: CalendarClock,
  immediateAppointments: CalendarCheck,
};

export function EngagementOptionsStep({ data, update }: StepProps) {
  const toggle = (key: keyof EngagementOptions, checked: boolean) => {
    update({ engagement: { ...data.engagement, [key]: checked } });
  };

  return (
    <div className="cs-form-stack">
      <div className="cs-engagement-list">
        {ENGAGEMENT_OPTIONS.map((option) => {
          const Icon = engagementIcons[option.key];
          return (
            <div key={option.key} className="cs-engagement-card">
              <span className="cs-engagement-icon">
                <Icon size={21} />
              </span>
              <div className="cs-engagement-copy">
                <span className="cs-switch-title">{option.title}</span>
                <span className="cs-switch-sub">{option.description}</span>
              </div>
              <Switch
                checked={data.engagement[option.key]}
                onChange={(event) => toggle(option.key, event.currentTarget.checked)}
                aria-label={option.title}
                data-testid={`sign-up-engagement-${option.key}`}
                color="#078b8b"
              />
            </div>
          );
        })}
      </div>

      <div className="cs-verification-notice">
        <CheckCircle2 size={20} />
        <span>
          Your profile and credentials will be reviewed before your account is activated. We will
          email you once verification is complete.
        </span>
      </div>
    </div>
  );
}

function emptyVerificationState(): Record<VerificationChannel, OtpRequestState> {
  return {
    email: { ...EMPTY_OTP_STATE },
    sms: { ...EMPTY_OTP_STATE },
    whatsapp: { ...EMPTY_OTP_STATE },
    telegram: { ...EMPTY_OTP_STATE },
  };
}

export function ChannelsVerificationStep({ data }: StepProps) {
  return (
    <div className="cs-form-stack" data-testid="sign-up-channels-step">
      <div className="cs-verification-notice">
        <CheckCircle2 size={20} />
        <span>
          Channel verification happens after you submit. Click <strong>Submit Application</strong>{' '}
          to choose <strong>Verify now</strong> or <strong>Verify later</strong>.
        </span>
      </div>

      <div className="cs-channel-list">
        {VERIFICATION_CHANNELS.map(({ value: channel, label, description }) => {
          const target = channel === 'email' ? data.email.trim() : data.phone.trim();
          return (
            <div
              key={channel}
              className="cs-switch-card"
              data-testid={`sign-up-channel-summary-${channel}`}
            >
              <div>
                <span className="cs-switch-title">{label}</span>
                <span className="cs-switch-sub">{description}</span>
              </div>
              <span className="cs-channel-target">{target || 'Not provided'}</span>
            </div>
          );
        })}
      </div>

      <div className="cs-verification-notice">
        <ShieldCheck size={20} />
        <span>
          If you choose Verify later, your account is submitted without codes and the selected
          channels remain pending until you confirm them from your profile.
        </span>
      </div>
    </div>
  );
}

export function VerificationChannelsPanel({ data, errors, update }: StepProps) {
  const [states, setStates] =
    useState<Record<VerificationChannel, OtpRequestState>>(emptyVerificationState);

  const toggleChannel = (channel: VerificationChannel, checked: boolean) => {
    const next = checked
      ? Array.from(new Set([...data.verificationChannels, channel]))
      : data.verificationChannels.filter((item) => item !== channel);
    update({ verificationChannels: next });
  };

  const sendCode = async (channel: VerificationChannel) => {
    const target = channel === 'email' ? data.email.trim().toLowerCase() : data.phone.trim();
    setStates((previous) => ({
      ...previous,
      [channel]: { ...previous[channel], sending: true, error: null },
    }));
    try {
      const response = await requestSignupOtp({
        channel,
        ...(channel === 'email' ? { email: target } : { phone: target }),
        name: displayName(data),
      });
      setStates((previous) => ({
        ...previous,
        [channel]: {
          sending: false,
          sentTo: target,
          devCode: response.code ?? null,
          error: null,
        },
      }));
    } catch (error: unknown) {
      setStates((previous) => ({
        ...previous,
        [channel]: {
          ...previous[channel],
          sending: false,
          error: otpErrorMessage(
            error,
            `Could not send ${verificationChannelLabel(channel)} verification code`
          ),
        },
      }));
    }
  };

  const telegramPhoneDigits = data.phone.replace(/\D/g, '');
  const telegramStartLink =
    telegramPhoneDigits.length >= 10
      ? `https://t.me/myaiha_bot?start=phone_${telegramPhoneDigits}`
      : 'https://t.me/myaiha_bot?start=phone';

  return (
    <div className="cs-channel-panel" data-testid="sign-up-channels-panel">
      <div className="cs-channel-list">
        {VERIFICATION_CHANNELS.map(({ value: channel, label, description }) => {
          const selected = data.verificationChannels.includes(channel);
          const state = states[channel];
          const target = channel === 'email' ? data.email.trim() : data.phone.trim();
          const codeError = errors[`${channel}VerificationCode`];
          return (
            <div
              key={channel}
              className={`cs-channel-card ${selected ? 'selected' : ''}`}
              data-testid={`sign-up-channel-card-${channel}`}
            >
              <div className="cs-channel-head">
                <Checkbox
                  checked={selected}
                  onChange={(event) => toggleChannel(channel, event.currentTarget.checked)}
                  label={
                    <span className="cs-channel-copy">
                      <span className="cs-switch-title">{label}</span>
                      <span className="cs-switch-sub">{description}</span>
                    </span>
                  }
                  data-testid={`sign-up-channel-${channel}`}
                />
                <span className="cs-channel-target">{target || 'Not provided'}</span>
              </div>

              {selected && (
                <div className="cs-channel-body">
                  {channel === 'whatsapp' && (
                    <div className="cs-telegram-hint" data-testid="sign-up-whatsapp-hint">
                      <p className="cs-telegram-title">Message us on WhatsApp first</p>
                      <ol className="cs-telegram-steps">
                        <li>
                          Open this WhatsApp chat:{' '}
                          <a
                            href="https://wa.me/2348150487817?text=Hi"
                            rel="noreferrer noopener"
                            target="_blank"
                            className="cs-telegram-link"
                            data-testid="sign-up-whatsapp-link"
                          >
                            https://wa.me/2348150487817?text=Hi
                          </a>
                        </li>
                        <li>
                          Send the pre-filled message (or any message such as <code>Hi</code>).
                        </li>
                        <li>
                          Once your message is sent, click{' '}
                          <a
                            href="#"
                            className="cs-telegram-link"
                            onClick={(event) => {
                              event.preventDefault();
                              void sendCode(channel);
                            }}
                            data-testid="sign-up-whatsapp-send-code-link"
                          >
                            Send code
                          </a>{' '}
                          below to receive the OTP on WhatsApp.
                        </li>
                      </ol>
                    </div>
                  )}

                  {channel === 'telegram' && (
                    <div className="cs-telegram-hint" data-testid="sign-up-telegram-hint">
                      <p className="cs-telegram-title">Set up Telegram phone</p>
                      <ol className="cs-telegram-steps">
                        <li>
                          Open this link to start a chat with the bot:{' '}
                          <a
                            href={telegramStartLink}
                            rel="noreferrer noopener"
                            target="_blank"
                            className="cs-telegram-link"
                            data-testid="sign-up-telegram-link"
                          >
                            {telegramStartLink}
                          </a>
                        </li>
                        <li>
                          Press <strong>Start</strong> in the chat.
                        </li>
                        <li>
                          Send <code>/phone</code> (or tap "update phone" in the menu) and share
                          your contact when prompted.
                        </li>
                        <li>
                          Make sure the phone number on your application is the same number you
                          shared on Telegram, then click <strong>Send code</strong> to receive the
                          OTP.
                        </li>
                      </ol>
                    </div>
                  )}

                  <div className="cs-channel-send-row">
                    <Button
                      variant="light"
                      color="teal"
                      size="xs"
                      loading={state.sending}
                      onClick={() => void sendCode(channel)}
                      data-testid={`sign-up-send-${channel}-otp`}
                    >
                      Send code
                    </Button>
                    {state.sentTo && (
                      <span className="cs-otp-status" data-testid={`sign-up-${channel}-otp-status`}>
                        {channel === 'email'
                          ? `Code sent to ${state.sentTo}`
                          : `Code sent to ${state.sentTo} via ${label}`}
                        {state.devCode ? ` · dev code ${state.devCode}` : ''}
                      </span>
                    )}
                  </div>

                  {state.error && (
                    <p
                      className="cs-field-error"
                      data-testid={`sign-up-${channel}-otp-send-error`}
                      role="alert"
                    >
                      {state.error}
                    </p>
                  )}

                  <TextInput
                    label={`${label} verification code`}
                    placeholder="Enter 6-digit code"
                    inputMode="numeric"
                    maxLength={8}
                    value={verificationCodeFor(data, channel)}
                    onChange={(event) =>
                      update(
                        verificationCodePatch(
                          channel,
                          event.currentTarget.value.replace(/\D/g, '').slice(0, 8)
                        )
                      )
                    }
                    error={codeError}
                    classNames={fieldClassNames}
                    data-testid={`sign-up-${channel}-otp`}
                    autoComplete="one-time-code"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {errors.verificationChannels && (
        <p
          className="cs-field-error"
          data-testid="sign-up-verification-channels-error"
          role="alert"
        >
          {errors.verificationChannels}
        </p>
      )}
    </div>
  );
}
