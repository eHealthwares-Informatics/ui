import { Checkbox, Select, Switch, TextInput, PasswordInput } from '@mantine/core';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  Home,
  Info,
  MessageCircle,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  AUTHORITIES,
  BILLING_PLANS,
  ENGAGEMENT_OPTIONS,
  FACILITY_TYPES,
  NIGERIAN_BANKS,
  NIGERIAN_STATES,
  PAYOUT_FREQUENCIES,
  SLOT_DURATIONS,
  TIME_SLOTS,
  TIMEZONES,
  WORKING_DAYS,
  deviceFileSummary,
  formatNaira,
  type BillingCycle,
  type ClinicianSignupData,
  type EngagementOptions,
  type PayoutMethod,
  type StepErrors,
  type UploadedCertificate,
} from './clinician-signup-types';

export type StepProps = {
  data: ClinicianSignupData;
  errors: StepErrors;
  update: (patch: Partial<ClinicianSignupData>) => void;
};

export const fieldClassNames = {
  input: 'cs-input',
  label: 'cs-label',
  error: 'cs-error',
  description: 'cs-hint',
};

const MAX_CERTIFICATE_BYTES = 10 * 1024 * 1024;
const ALLOWED_CERTIFICATE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

export function AccountBasicsStep({ data, errors, update }: StepProps) {
  return (
    <div className="cs-form-stack">
      <TextInput
        label="Full name"
        placeholder="e.g. Dr Amaka Okafor"
        required
        withAsterisk
        value={data.fullName}
        onChange={(event) => update({ fullName: event.currentTarget.value })}
        error={errors.fullName}
        classNames={fieldClassNames}
        data-testid="sign-up-full-name"
        autoComplete="name"
      />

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
        </div>
      </div>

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

      <div>
        <Checkbox
          label={
            <span className="cs-checkbox-label">
              I agree to the <a href="/terms">Terms of Service</a> and{' '}
              <a href="/privacy">Privacy Policy</a>.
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

export function ProfessionalCredentialsStep({ data, errors, update }: StepProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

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
      const allowedType = ALLOWED_CERTIFICATE_TYPES.includes(file.type);
      if (!allowedType || file.size > MAX_CERTIFICATE_BYTES) {
        rejected = true;
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${file.name}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        size: file.size,
        type: file.type,
      });
    }

    if (rejected) {
      setUploadError('Only PDF, JPG or PNG files up to 10 MB are allowed.');
    } else {
      setUploadError(null);
    }

    if (accepted.length > 0) {
      update({
        certificates: [...data.certificates, ...accepted].slice(0, 10),
      });
    }
  };

  const removeCertificate = (id: string) => {
    update({ certificates: data.certificates.filter((certificate) => certificate.id !== id) });
  };

  return (
    <div className="cs-form-stack">
      <TextInput
        label="Medical Qualification(s)"
        placeholder="e.g. MBBS, FMCP"
        required
        withAsterisk
        value={data.qualification}
        onChange={(event) => update({ qualification: event.currentTarget.value })}
        error={errors.qualification}
        classNames={fieldClassNames}
        rightSection={
          data.qualification ? (
            <button
              type="button"
              className="cs-input-clear"
              aria-label="Clear medical qualifications"
              onClick={() => update({ qualification: '' })}
            >
              <X size={17} />
            </button>
          ) : null
        }
        rightSectionPointerEvents="all"
        data-testid="sign-up-qualification"
      />

      <TextInput
        label="Professional Licence Number"
        placeholder="e.g. MDCN-123456"
        required
        withAsterisk
        value={data.licenceNumber}
        onChange={(event) => update({ licenceNumber: event.currentTarget.value })}
        error={errors.licenceNumber}
        classNames={fieldClassNames}
        data-testid="sign-up-licence"
      />

      <Select
        label="Licence Issuing Authority"
        placeholder="Select issuing authority"
        required
        withAsterisk
        data={AUTHORITIES}
        value={data.issuingAuthority}
        onChange={(value) => update({ issuingAuthority: value ?? '' })}
        leftSection={<Building2 size={19} />}
        error={errors.issuingAuthority}
        classNames={fieldClassNames}
        allowDeselect={false}
        data-testid="sign-up-authority"
      />

      {data.issuingAuthority === 'other' && (
        <TextInput
          label="Specify issuing authority"
          placeholder="Name of the issuing body"
          required
          withAsterisk
          value={data.otherAuthority}
          onChange={(event) => update({ otherAuthority: event.currentTarget.value })}
          error={errors.otherAuthority}
          classNames={fieldClassNames}
          data-testid="sign-up-other-authority"
        />
      )}

      {/* CERTIFICATE UPLOAD */}
      <div>
        <div className="cs-upload-heading">
          <span className="cs-label">Upload Certificates</span>
          <span className="cs-info-icon" title="Accepted formats: PDF, JPG, PNG. Max 10MB each.">
            <Info size={18} />
          </span>
        </div>

        <div
          className="cs-dropzone"
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            addCertificates(event.dataTransfer.files);
          }}
          data-testid="sign-up-certificates-dropzone"
        >
          <label className="cs-dropzone-label">
            <Upload size={38} strokeWidth={1.8} color="#078b8b" />
            <span className="cs-dropzone-title">Drag and drop your certificates here</span>
            <span className="cs-dropzone-sub">
              or <span className="cs-browse-text">browse files</span>
            </span>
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

        {data.certificates.length > 0 && (
          <ul className="cs-certificate-list">
            {data.certificates.map((certificate) => (
              <li key={certificate.id} className="cs-certificate-item">
                <span className="cs-certificate-name">{certificate.name}</span>
                <span className="cs-certificate-size">{deviceFileSummary(certificate.size)}</span>
                <button
                  type="button"
                  className="cs-certificate-remove"
                  aria-label={`Remove ${certificate.name}`}
                  onClick={() => removeCertificate(certificate.id)}
                >
                  <X size={17} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="cs-verification-notice">
        <ClipboardCheck size={20} />
        <span>Certificates will be verified before activation</span>
      </div>
    </div>
  );
}

export function LocationFacilitiesStep({ data, errors, update }: StepProps) {
  return (
    <div className="cs-form-stack">
      <div className="cs-field-grid">
        <TextInput
          label="Facility or practice name"
          placeholder="e.g. Grace Medical Centre"
          required
          withAsterisk
          value={data.facilityName}
          onChange={(event) => update({ facilityName: event.currentTarget.value })}
          error={errors.facilityName}
          classNames={fieldClassNames}
          data-testid="sign-up-facility-name"
        />

        <Select
          label="Facility type"
          data={FACILITY_TYPES}
          value={data.facilityType}
          onChange={(value) => update({ facilityType: value ?? '' })}
          error={errors.facilityType}
          classNames={fieldClassNames}
          allowDeselect={false}
          data-testid="sign-up-facility-type"
        />
      </div>

      <TextInput
        label="Street address"
        placeholder="e.g. 12 Admiralty Way, Lekki Phase 1"
        required
        withAsterisk
        value={data.address}
        onChange={(event) => update({ address: event.currentTarget.value })}
        error={errors.address}
        classNames={fieldClassNames}
        data-testid="sign-up-address"
      />

      <div className="cs-field-grid">
        <TextInput
          label="City"
          placeholder="e.g. Lekki"
          required
          withAsterisk
          value={data.city}
          onChange={(event) => update({ city: event.currentTarget.value })}
          error={errors.city}
          classNames={fieldClassNames}
          data-testid="sign-up-city"
        />

        <Select
          label="State"
          data={NIGERIAN_STATES}
          value={data.state}
          onChange={(value) => update({ state: value ?? '' })}
          error={errors.state}
          classNames={fieldClassNames}
          allowDeselect={false}
          searchable
          data-testid="sign-up-state"
        />
      </div>

      <TextInput
        label="Country"
        value={data.country}
        readOnly
        classNames={fieldClassNames}
        data-testid="sign-up-country"
      />

      <div className="cs-verification-notice">
        <Info size={20} />
        <span>You can add more practice locations after your account is approved.</span>
      </div>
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
  const setPayoutMethod = (method: PayoutMethod) => {
    update({ payoutMethod: method });
  };

  return (
    <div className="cs-form-stack">
      <div>
        <span className="cs-label">
          Payout method <span className="cs-required">*</span>
        </span>
        <div className="cs-method-grid" role="radiogroup" aria-label="Payout method">
          <label
            className={`cs-method-card ${data.payoutMethod === 'bank' ? 'selected' : ''}`}
            data-testid="sign-up-payout-bank"
          >
            <input
              type="radio"
              name="payoutMethod"
              value="bank"
              checked={data.payoutMethod === 'bank'}
              onChange={() => setPayoutMethod('bank')}
            />
            <span className="cs-method-title">Bank transfer</span>
            <span className="cs-method-sub">Any Nigerian bank account</span>
          </label>
          <label
            className={`cs-method-card ${data.payoutMethod === 'palmpay' ? 'selected' : ''}`}
            data-testid="sign-up-payout-palmpay"
          >
            <input
              type="radio"
              name="payoutMethod"
              value="palmpay"
              checked={data.payoutMethod === 'palmpay'}
              onChange={() => setPayoutMethod('palmpay')}
            />
            <span className="cs-method-title">PalmPay wallet</span>
            <span className="cs-method-sub">Instant transfers to PalmPay</span>
          </label>
        </div>
      </div>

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

      {data.payoutMethod === 'bank' ? (
        <div className="cs-field-grid">
          <Select
            label="Bank"
            placeholder="Select your bank"
            data={NIGERIAN_BANKS}
            value={data.bankName}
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
            placeholder="10-digit NUBAN"
            inputMode="numeric"
            maxLength={10}
            required
            withAsterisk
            value={data.accountNumber}
            onChange={(event) =>
              update({ accountNumber: event.currentTarget.value.replace(/\D/g, '').slice(0, 10) })
            }
            error={errors.accountNumber}
            classNames={fieldClassNames}
            data-testid="sign-up-account-number"
          />
        </div>
      ) : (
        <TextInput
          label="PalmPay phone number"
          placeholder="e.g. 0803 123 4567"
          required
          withAsterisk
          value={data.palmPayPhone}
          onChange={(event) => update({ palmPayPhone: event.currentTarget.value })}
          error={errors.palmPayPhone}
          classNames={fieldClassNames}
          data-testid="sign-up-palmpay-phone"
        />
      )}

      <Select
        label="Payout frequency"
        data={PAYOUT_FREQUENCIES}
        value={data.payoutFrequency}
        onChange={(value) => update({ payoutFrequency: value ?? '' })}
        required
        withAsterisk
        error={errors.payoutFrequency}
        classNames={fieldClassNames}
        allowDeselect={false}
        data-testid="sign-up-payout-frequency"
      />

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

export function BillingPlanStep({ data, errors, update }: StepProps) {
  const cycle: BillingCycle = data.billingCycle;

  return (
    <div className="cs-form-stack">
      <div className="cs-cycle-row">
        <button
          type="button"
          className={`cs-cycle-button ${cycle === 'monthly' ? 'active' : ''}`}
          onClick={() => update({ billingCycle: 'monthly' })}
          data-testid="sign-up-cycle-monthly"
        >
          Monthly
        </button>
        <button
          type="button"
          className={`cs-cycle-button ${cycle === 'annual' ? 'active' : ''}`}
          onClick={() => update({ billingCycle: 'annual' })}
          data-testid="sign-up-cycle-annual"
        >
          Annual <span className="cs-cycle-discount">Save 20%</span>
        </button>
      </div>

      <div className="cs-plan-grid" role="radiogroup" aria-label="Billing plan">
        {BILLING_PLANS.map((plan) => {
          const selected = data.billingPlan === plan.id;
          const monthly =
            cycle === 'annual' ? Math.round(plan.monthlyPrice * 0.8) : plan.monthlyPrice;
          return (
            <label
              key={plan.id}
              className={`cs-plan-card ${selected ? 'selected' : ''} ${plan.popular ? 'popular' : ''}`}
              data-testid={`sign-up-plan-${plan.id}`}
            >
              <input
                type="radio"
                name="billingPlan"
                value={plan.id}
                checked={selected}
                onChange={() => update({ billingPlan: plan.id })}
              />
              <div className="cs-plan-head">
                <span className="cs-plan-name">{plan.name}</span>
                {plan.popular && <span className="cs-plan-badge">Most popular</span>}
              </div>
              <div className="cs-plan-price">
                {formatNaira(monthly)}
                <span>/month</span>
              </div>
              {cycle === 'annual' && plan.monthlyPrice > 0 && (
                <div className="cs-plan-billed">{formatNaira(monthly * 12)} billed annually</div>
              )}
              <p className="cs-plan-tagline">{plan.tagline}</p>
              <ul className="cs-plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <span className="cs-feature-check">✓</span>
                    {feature}
                  </li>
                ))}
              </ul>
            </label>
          );
        })}
      </div>

      {errors.billingPlan && (
        <p className="cs-field-error" data-testid="sign-up-billing-plan-error" role="alert">
          {errors.billingPlan}
        </p>
      )}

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

      <div className="cs-verification-notice">
        <Sparkles size={19} />
        <span>You can change or cancel your plan at any time. No long-term contract.</span>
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
