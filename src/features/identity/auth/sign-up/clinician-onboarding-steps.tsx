import {
  Button,
  Checkbox,
  MultiSelect,
  PasswordInput,
  Select,
  Switch,
  TextInput,
} from '@mantine/core';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  Home,
  Info,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  AUTHORITIES,
  BILLING_PLANS,
  CERTIFICATE_TYPE_GROUPS,
  COUNTRIES,
  COUNTRY_STATES,
  ENGAGEMENT_OPTIONS,
  FACILITY_TYPES,
  NIGERIAN_BANKS,
  PAYOUT_FREQUENCIES,
  SLOT_DURATIONS,
  TIME_SLOTS,
  TIMEZONES,
  WORKING_DAYS,
  countryLabel,
  deviceFileSummary,
  formatNaira,
  type BillingCycle,
  type ClinicianSignupData,
  type EngagementOptions,
  type Option,
  type PayoutMethod,
  type SelectedFacility,
  type StepErrors,
  type UploadedCertificate,
} from './clinician-signup-types';
import {
  fetchSignupCountries,
  fetchSignupStates,
  searchSignupFacilities,
  type ConceptsFacility,
} from './concepts-client';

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
const MAX_CERTIFICATES = 10;

function facilityTypeLabel(value: string): string {
  return FACILITY_TYPES.find((type) => type.value === value)?.label ?? value;
}

function uniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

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

function makeCertificate(partial: Partial<UploadedCertificate> = {}): UploadedCertificate {
  return {
    id: uniqueId('cert'),
    certificateType: '',
    speciality: '',
    yearsOfService: '',
    yearOfCertification: '',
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

      {/* CERTIFICATES */}
      <div>
        <div className="cs-cert-heading">
          <div>
            <span className="cs-label">
              Certificates <span className="cs-required">*</span>
            </span>
            <p className="cs-hint">
              Add one or more certificates — academic qualifications or country-specific
              certifications.
            </p>
          </div>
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

        <div
          className="cs-dropzone cs-dropzone-compact"
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            addCertificates(event.dataTransfer.files);
          }}
          data-testid="sign-up-certificates-dropzone"
        >
          <label className="cs-dropzone-label cs-dropzone-label-compact">
            <Upload size={30} strokeWidth={1.8} color="#078b8b" />
            <span className="cs-dropzone-title">Drag and drop your certificate files here</span>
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

                  <Select
                    label="Certificate type"
                    placeholder="Select certificate type"
                    required
                    withAsterisk
                    data={CERTIFICATE_TYPE_GROUPS}
                    value={certificate.certificateType}
                    onChange={(value) => updateCertificate(index, { certificateType: value ?? '' })}
                    error={errors[`${prefix}.certificateType`]}
                    classNames={fieldClassNames}
                    searchable
                    allowDeselect={false}
                    data-testid={`sign-up-certificate-type-${index}`}
                  />

                  <TextInput
                    label="Speciality"
                    placeholder="e.g. Cardiology"
                    required
                    withAsterisk
                    value={certificate.speciality}
                    onChange={(event) =>
                      updateCertificate(index, { speciality: event.currentTarget.value })
                    }
                    error={errors[`${prefix}.speciality`]}
                    classNames={fieldClassNames}
                    data-testid={`sign-up-certificate-speciality-${index}`}
                  />

                  <div className="cs-field-grid">
                    <TextInput
                      label="Years of service"
                      placeholder="e.g. 5"
                      required
                      withAsterisk
                      inputMode="numeric"
                      value={certificate.yearsOfService}
                      onChange={(event) =>
                        updateCertificate(index, {
                          yearsOfService: event.currentTarget.value.replace(/\D/g, '').slice(0, 2),
                        })
                      }
                      error={errors[`${prefix}.yearsOfService`]}
                      classNames={fieldClassNames}
                      data-testid={`sign-up-certificate-years-${index}`}
                    />

                    <TextInput
                      label="Year of certification"
                      placeholder="e.g. 2018"
                      required
                      withAsterisk
                      inputMode="numeric"
                      value={certificate.yearOfCertification}
                      onChange={(event) =>
                        updateCertificate(index, {
                          yearOfCertification: event.currentTarget.value
                            .replace(/\D/g, '')
                            .slice(0, 4),
                        })
                      }
                      error={errors[`${prefix}.yearOfCertification`]}
                      classNames={fieldClassNames}
                      data-testid={`sign-up-certificate-year-${index}`}
                    />
                  </div>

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
      </div>

      <div className="cs-verification-notice">
        <ClipboardCheck size={20} />
        <span>Certificates will be verified before activation</span>
      </div>
    </div>
  );
}

export function LocationFacilitiesStep({ data, errors, update }: StepProps) {
  const [countryOptions, setCountryOptions] = useState<Option[]>(COUNTRIES);
  const [stateOptions, setStateOptions] = useState<Record<string, Option[]>>(COUNTRY_STATES);

  const [searchCountry, setSearchCountry] = useState('NG');
  const [searchState, setSearchState] = useState('');
  const [facilityQuery, setFacilityQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ConceptsFacility[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualType, setManualType] = useState('clinic');
  const [manualCountry, setManualCountry] = useState('NG');
  const [manualState, setManualState] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  // Prefer the concepts reference data, but keep the mirrored static lists as a
  // fallback when concepts is unreachable.
  useEffect(() => {
    let active = true;
    const loadReferenceData = async () => {
      try {
        const remoteCountries = await fetchSignupCountries();
        if (!active || remoteCountries.length === 0) {
          return;
        }
        const mapped = remoteCountries.map((country) => ({
          value: country.code,
          label: country.name,
        }));
        setCountryOptions(mapped);

        const settled = await Promise.allSettled(
          mapped.map(async (country) => {
            const remoteStates = await fetchSignupStates(country.value);
            return [
              country.value,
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
      } catch {
        // Static lists remain in place.
      }
    };
    void loadReferenceData();
    return () => {
      active = false;
    };
  }, []);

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
        countryCode: searchCountry,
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
    const alreadyAdded = data.facilities.some(
      (item) => item.source === 'concepts' && item.id === facility.id
    );
    if (alreadyAdded) {
      return;
    }
    const selected: SelectedFacility = {
      id: facility.id,
      name: facility.name,
      type: facility.type,
      country: facility.country,
      state: facility.state,
      ...(facility.address ? { address: facility.address } : {}),
      source: 'concepts',
      ...(facility.externalId ? { externalId: facility.externalId } : {}),
    };
    update({ facilities: [...data.facilities, selected] });
  };

  const removeFacility = (id: string) => {
    update({ facilities: data.facilities.filter((facility) => facility.id !== id) });
  };

  const addManualFacility = () => {
    const name = manualName.trim();
    if (!name) {
      setManualError('Enter the facility name.');
      return;
    }
    if (!manualCountry) {
      setManualError('Select the facility country.');
      return;
    }
    if (!manualState) {
      setManualError('Select the state or province.');
      return;
    }
    const manualStateLabel =
      stateOptions[manualCountry]?.find((state) => state.value === manualState)?.label ??
      manualState;
    const selected: SelectedFacility = {
      id: uniqueId('manual-facility'),
      name,
      type: manualType || 'clinic',
      country: countryLabel(manualCountry),
      state: manualStateLabel,
      ...(manualAddress.trim() ? { address: manualAddress.trim() } : {}),
      source: 'manual',
    };
    update({ facilities: [...data.facilities, selected] });
    setManualName('');
    setManualType('clinic');
    setManualState('');
    setManualAddress('');
    setManualError(null);
    setManualOpen(false);
  };

  const searchStateData = stateOptions[searchCountry] ?? [];
  const manualStateData = stateOptions[manualCountry] ?? [];

  return (
    <div className="cs-form-stack">
      <MultiSelect
        label="Countries of Practice"
        placeholder="Select countries where you practise"
        required
        withAsterisk
        data={countryOptions}
        value={data.countriesOfPractice}
        onChange={(value) => update({ countriesOfPractice: value })}
        error={errors.countriesOfPractice}
        leftSection={<MapPin size={18} />}
        classNames={fieldClassNames}
        searchable
        clearable
        data-testid="sign-up-countries-practice"
      />

      <div className="cs-field-grid">
        <MultiSelect
          label="Countries of Residence"
          placeholder="Select countries of residence"
          required
          withAsterisk
          data={countryOptions}
          value={data.countriesOfResidence}
          onChange={(value) => update({ countriesOfResidence: value })}
          error={errors.countriesOfResidence}
          classNames={fieldClassNames}
          searchable
          clearable
          data-testid="sign-up-countries-residence"
        />

        <MultiSelect
          label="Countries of Licence"
          placeholder="Select countries where you are licensed"
          required
          withAsterisk
          data={countryOptions}
          value={data.countriesOfLicence}
          onChange={(value) => update({ countriesOfLicence: value })}
          error={errors.countriesOfLicence}
          classNames={fieldClassNames}
          searchable
          clearable
          data-testid="sign-up-countries-licence"
        />
      </div>

      <div className="cs-verification-notice" data-testid="sign-up-affiliation-notice">
        <Info size={20} />
        <span>We can affiliate you with a healthcare provider in your location.</span>
      </div>

      {/* FACILITIES IN YOUR AREA */}
      <div className="cs-facility-panel">
        <div className="cs-section-heading">
          <span className="cs-label">Facilities in Your Area</span>
          <p className="cs-hint">
            Pick facilities from the concepts directory (hospitals, clinics, pharmacies and
            laboratories) or add your facility manually.
          </p>
        </div>

        <div className="cs-field-grid">
          <Select
            label="Search country"
            data={countryOptions}
            value={searchCountry}
            onChange={(value) => {
              setSearchCountry(value ?? 'NG');
              setSearchState('');
              setSearchResults([]);
              setHasSearched(false);
              setSearchError(null);
            }}
            classNames={fieldClassNames}
            allowDeselect={false}
            searchable
            data-testid="sign-up-facility-search-country"
          />

          <Select
            label="State / Province"
            placeholder="All states"
            data={searchStateData}
            value={searchState || null}
            onChange={(value) => setSearchState(value ?? '')}
            classNames={fieldClassNames}
            clearable
            searchable
            data-testid="sign-up-facility-search-state"
          />
        </div>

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
            data-testid="sign-up-facility-search-input"
          />
          <Button
            variant="light"
            color="teal"
            className="cs-facility-search-button"
            loading={searching}
            onClick={() => void runFacilitySearch()}
            data-testid="sign-up-facility-search-button"
          >
            Search
          </Button>
        </div>

        {searchCountry !== 'NG' && (
          <p className="cs-hint" data-testid="sign-up-facility-directory-note">
            The facility directory is currently available for Nigeria. Use manual entry below for
            facilities in {countryLabel(searchCountry)}.
          </p>
        )}

        {searchError && (
          <p className="cs-field-error" data-testid="sign-up-facility-search-error" role="alert">
            {searchError}
          </p>
        )}

        {searchResults.length > 0 && (
          <ul className="cs-facility-results" data-testid="sign-up-facility-results">
            {searchResults.map((facility, index) => {
              const alreadyAdded = data.facilities.some(
                (item) => item.source === 'concepts' && item.id === facility.id
              );
              return (
                <li
                  key={facility.id}
                  className="cs-facility-result"
                  data-testid={`sign-up-facility-result-${index}`}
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
                    data-testid={`sign-up-facility-result-add-${index}`}
                  >
                    {alreadyAdded ? 'Added' : 'Add'}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {hasSearched && !searching && searchResults.length === 0 && !searchError && (
          <p className="cs-hint" data-testid="sign-up-facility-search-empty">
            No facilities found. Try a different search or add your facility manually.
          </p>
        )}

        <Button
          variant="default"
          size="xs"
          leftSection={<Plus size={15} />}
          onClick={() => {
            setManualOpen((open) => !open);
            setManualError(null);
          }}
          data-testid="sign-up-manual-facility-toggle"
        >
          {manualOpen ? 'Close manual entry' : 'Add facility manually'}
        </Button>

        {manualOpen && (
          <div className="cs-manual-panel" data-testid="sign-up-manual-facility-panel">
            <TextInput
              label="Facility name"
              placeholder="e.g. Grace Medical Centre"
              required
              withAsterisk
              value={manualName}
              onChange={(event) => setManualName(event.currentTarget.value)}
              classNames={fieldClassNames}
              data-testid="sign-up-manual-facility-name"
            />

            <div className="cs-field-grid">
              <Select
                label="Facility type"
                data={FACILITY_TYPES}
                value={manualType}
                onChange={(value) => setManualType(value ?? 'clinic')}
                classNames={fieldClassNames}
                allowDeselect={false}
                data-testid="sign-up-manual-facility-type"
              />

              <Select
                label="Country"
                required
                withAsterisk
                data={countryOptions}
                value={manualCountry}
                onChange={(value) => {
                  setManualCountry(value ?? '');
                  setManualState('');
                }}
                classNames={fieldClassNames}
                allowDeselect={false}
                searchable
                data-testid="sign-up-manual-facility-country"
              />
            </div>

            <Select
              label="State / Province"
              placeholder={manualCountry ? 'Select state or province' : 'Select a country first'}
              required
              withAsterisk
              data={manualStateData}
              value={manualState || null}
              onChange={(value) => setManualState(value ?? '')}
              disabled={!manualCountry}
              classNames={fieldClassNames}
              searchable
              data-testid="sign-up-manual-facility-state"
            />

            <TextInput
              label="Address (optional)"
              placeholder="Street address or landmark"
              value={manualAddress}
              onChange={(event) => setManualAddress(event.currentTarget.value)}
              classNames={fieldClassNames}
              data-testid="sign-up-manual-facility-address"
            />

            {manualError && (
              <p
                className="cs-field-error"
                data-testid="sign-up-manual-facility-error"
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
                data-testid="sign-up-manual-facility-cancel"
              >
                Cancel
              </Button>
              <Button
                size="xs"
                color="teal"
                onClick={addManualFacility}
                data-testid="sign-up-manual-facility-add"
              >
                Add facility
              </Button>
            </div>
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
