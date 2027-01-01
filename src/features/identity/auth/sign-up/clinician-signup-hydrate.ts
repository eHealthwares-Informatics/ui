import {
  COUNTRIES,
  ENGAGEMENT_OPTIONS,
  PAYMENT_FREQUENCIES,
  WORKING_DAYS,
  type ClinicianSignupData,
  type CvFile,
  type EngagementOptions,
  type PaymentFrequency,
  type SelectedFacility,
  type UploadedCertificate,
} from './clinician-signup-types';

const DAY_NUMBER_TO_KEY: Record<number, string> = {
  0: 'sun',
  1: 'mon',
  2: 'tue',
  3: 'wed',
  4: 'thu',
  5: 'fri',
  6: 'sat',
};
const VALID_WORKING_DAYS = new Set(WORKING_DAYS.map((day) => day.value));

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeCountryCode(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) {
    return '';
  }
  const trimmed = value.trim();
  const direct = COUNTRIES.find(
    (country) =>
      country.value.toUpperCase() === trimmed.toUpperCase() ||
      country.label.toLowerCase() === trimmed.toLowerCase()
  );
  return direct?.value ?? '';
}

function parseCv(raw: unknown): CvFile | null {
  const record = asRecord(raw);
  const fileName = typeof record?.fileName === 'string' ? record.fileName.trim() : '';
  if (!record || !fileName) {
    return null;
  }
  return {
    fileName,
    fileSize: typeof record.fileSize === 'number' ? record.fileSize : Number(record.fileSize) || 0,
    fileType: typeof record.fileType === 'string' ? record.fileType : '',
  };
}

function parseCertificates(
  rawCertifications: unknown,
  staff: Record<string, unknown>
): UploadedCertificate[] {
  const certificates: UploadedCertificate[] = [];
  if (Array.isArray(rawCertifications)) {
    rawCertifications.forEach((item, index) => {
      const record = asRecord(item);
      if (!record) return;
      const issuingCountry =
        typeof record.issuingCountryCode === 'string' && record.issuingCountryCode
          ? record.issuingCountryCode
          : normalizeCountryCode(record.issuingCountry);
      const institutionId =
        typeof record.institutionId === 'string' && record.institutionId
          ? record.institutionId
          : undefined;
      certificates.push({
        id: `restored-cert-${index}`,
        qualification: String(record.qualification ?? record.name ?? '').trim(),
        issuingCountry,
        institution: String(record.institution ?? '').trim(),
        ...(institutionId ? { institutionId } : {}),
        ...(institutionId && issuingCountry === 'NG' ? { institutionFromBackend: true } : {}),
        licenceNumber: String(record.licenceNumber ?? '').trim(),
        fileName: String(record.fileName ?? '').trim(),
        fileSize:
          typeof record.fileSize === 'number' ? record.fileSize : Number(record.fileSize) || 0,
        fileType: String(record.fileType ?? ''),
      });
    });
  }

  if (
    certificates.length === 0 &&
    (staff.qualification || staff.qualificationInstitution || staff.licenceNumber)
  ) {
    const licenceCountries = Array.isArray(staff.countriesOfLicence)
      ? staff.countriesOfLicence
      : [];
    certificates.push({
      id: 'restored-cert-0',
      qualification: String(staff.qualification ?? '').trim(),
      issuingCountry: normalizeCountryCode(licenceCountries[0]),
      institution: String(staff.qualificationInstitution ?? '').trim(),
      licenceNumber: String(staff.licenceNumber ?? '').trim(),
      fileName: '',
      fileSize: 0,
      fileType: '',
    });
  }

  return certificates;
}

function parseFacilities(raw: unknown): SelectedFacility[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const facilities: SelectedFacility[] = [];
  raw.forEach((item, index) => {
    const record = asRecord(item);
    const name = typeof record?.name === 'string' ? record.name.trim() : '';
    if (!record || !name) return;
    facilities.push({
      id: typeof record.id === 'string' && record.id ? record.id : `restored-facility-${index}`,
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

function parseEngagement(raw: unknown): EngagementOptions | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }
  const selected = new Set(raw.filter((item): item is string => typeof item === 'string'));
  return Object.fromEntries(
    ENGAGEMENT_OPTIONS.map((option) => [option.key, selected.has(option.key)])
  ) as EngagementOptions;
}

/**
 * Hydrate the sign-up form from a saved EMR clinician profile so an existing
 * clinician can edit any field and upsert the changes on submit. Identity
 * fields (names/email/phone/password/terms/verification) are preserved.
 */
export function applyStaffProfileToSignupData(
  current: ClinicianSignupData,
  staffRaw: Record<string, unknown>
): ClinicianSignupData {
  const staff = asRecord(staffRaw) ?? {};
  const patch: Partial<ClinicianSignupData> = {};

  const cv = parseCv(staff.cv);
  if (cv) {
    patch.cv = cv;
  }

  const certificates = parseCertificates(staff.certifications, staff);
  if (certificates.length > 0) {
    patch.certificates = certificates;
  }

  if (typeof staff.speciality === 'string') {
    patch.speciality = staff.speciality;
  }
  if (typeof staff.professionalLevel === 'string') {
    patch.professionalLevel = staff.professionalLevel;
  }
  if (staff.yearFromQualification != null && Number.isFinite(Number(staff.yearFromQualification))) {
    patch.yearOfFirstCertification = String(staff.yearFromQualification);
  }
  if (
    staff.yearFromActiveExperience != null &&
    Number.isFinite(Number(staff.yearFromActiveExperience))
  ) {
    const years = Math.max(0, new Date().getFullYear() - Number(staff.yearFromActiveExperience));
    patch.yearsOfExperience = String(years);
  }

  if (Array.isArray(staff.languagesSpoken)) {
    patch.languagesSpoken = staff.languagesSpoken.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );
  }
  if (typeof staff.tribe === 'string') {
    patch.tribe = staff.tribe;
  }
  if (typeof staff.religion === 'string') {
    patch.religion = staff.religion;
  }

  const facilities = parseFacilities(staff.facilities);
  if (facilities.length > 0) {
    patch.facilities = facilities;
  }

  if (Array.isArray(staff.weeklySchedule) && staff.weeklySchedule.length > 0) {
    const first = asRecord(staff.weeklySchedule[0]);
    if (first) {
      if (Array.isArray(first.days)) {
        const days = Array.from(
          new Set(
            first.days
              .map((day) => DAY_NUMBER_TO_KEY[Number(day)])
              .filter((day): day is string => !!day && VALID_WORKING_DAYS.has(day))
          )
        );
        if (days.length > 0) {
          patch.workingDays = days;
        }
      }
      if (typeof first.from === 'string' && first.from) {
        patch.startTime = first.from;
      }
      if (typeof first.to === 'string' && first.to) {
        patch.endTime = first.to;
      }
    }
  }
  if (typeof staff.slotDuration === 'string' && staff.slotDuration) {
    patch.slotDuration = staff.slotDuration;
  }
  if (typeof staff.timezone === 'string' && staff.timezone) {
    patch.timezone = staff.timezone;
  }
  if (typeof staff.urgentConsults === 'boolean') {
    patch.urgentConsults = staff.urgentConsults;
  }

  const engagement = parseEngagement(staff.engagements);
  if (engagement) {
    patch.engagement = engagement;
  }

  if (staff.payoutMethod === 'bank') {
    patch.payoutMethod = 'bank';
  }
  if (typeof staff.accountName === 'string') {
    patch.accountName = staff.accountName;
  }
  const bankCountry = normalizeCountryCode(staff.bankCountry);
  if (bankCountry) {
    patch.bankCountry = bankCountry;
  }
  if (typeof staff.bankName === 'string') {
    patch.bankName = staff.bankName;
  }
  if (typeof staff.bankAccountNumber === 'string') {
    patch.accountNumber = staff.bankAccountNumber;
  }
  if (
    typeof staff.paymentFrequency === 'string' &&
    PAYMENT_FREQUENCIES.some((item) => item.value === staff.paymentFrequency)
  ) {
    patch.paymentFrequency = staff.paymentFrequency as PaymentFrequency;
  }
  if (staff.consultationFee != null && Number.isFinite(Number(staff.consultationFee))) {
    patch.consultationFee = String(staff.consultationFee);
  }
  if (typeof staff.offersFreeInitialConsultation === 'boolean') {
    patch.offersFreeInitialConsultation = staff.offersFreeInitialConsultation;
  }

  return { ...current, ...patch };
}
