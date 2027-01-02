export const CLINICAL_PROFESSIONS = [
  'Doctor',
  'Nurse',
  'Pharmacist',
  'Laboratory Technician',
  'Dietician',
  'Other',
] as const;

export const CERTIFICATION_NAME_OPTIONS = [
  'Medical License',
  'Board Certification',
  'BLS',
  'ACLS',
  'PALS',
  'Nursing License',
  'Pharmacy License',
  'Laboratory Technician License',
  'Dietitian License',
  'Fellowship Certificate',
  'Degree Certificate',
  'Other',
] as const;

export const CERTIFICATION_TYPE_OPTIONS = [
  'Medical License',
  'Board Certification',
  'Professional License',
  'Course Completion',
  'Fellowship',
  'Degree',
  'Other',
] as const;

export const PAYMENT_FREQUENCIES = [
  'Hourly',
  'Daily',
  'Weekly',
  'Monthly',
  'Per Encounter',
] as const;

export const ENGAGEMENT_OPTIONS = [
  'Video Calls',
  'Audio Calls',
  'Reviews',
  'Specialist consultation',
  'AI Medical Inquiry Evaluations',
  'Physical Patient Visits',
] as const;

export const DAY_OPTIONS = [
  { value: '0', label: 'Sun' },
  { value: '1', label: 'Mon' },
  { value: '2', label: 'Tue' },
  { value: '3', label: 'Wed' },
  { value: '4', label: 'Thu' },
  { value: '5', label: 'Fri' },
  { value: '6', label: 'Sat' },
];

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const COUNTRIES = [
  'Nigeria',
  'Ghana',
  'Kenya',
  'South Africa',
  'Egypt',
  'Ethiopia',
  'Rwanda',
  'Uganda',
  'Tanzania',
  'Cameroon',
  'Senegal',
  "Côte d'Ivoire",
  'Morocco',
  'Algeria',
  'Tunisia',
  'Zambia',
  'Zimbabwe',
  'Botswana',
  'Namibia',
  'United Kingdom',
  'Ireland',
  'United States',
  'Canada',
  'Mexico',
  'Brazil',
  'Argentina',
  'Chile',
  'Colombia',
  'Peru',
  'France',
  'Germany',
  'Netherlands',
  'Belgium',
  'Spain',
  'Portugal',
  'Italy',
  'Switzerland',
  'Austria',
  'Sweden',
  'Norway',
  'Denmark',
  'Finland',
  'Poland',
  'Czech Republic',
  'Greece',
  'Turkey',
  'Russia',
  'Ukraine',
  'United Arab Emirates',
  'Saudi Arabia',
  'Qatar',
  'Kuwait',
  'Jordan',
  'Lebanon',
  'Israel',
  'India',
  'Pakistan',
  'Bangladesh',
  'Sri Lanka',
  'Nepal',
  'China',
  'Japan',
  'South Korea',
  'Singapore',
  'Malaysia',
  'Indonesia',
  'Philippines',
  'Thailand',
  'Vietnam',
  'Australia',
  'New Zealand',
  'Other',
];

export type ClinicianCertification = {
  name: string;
  otherName?: string;
  type: string;
  fileName?: string;
  fileUrl?: string;
};

export type WeeklyScheduleEntry = {
  days: number[];
  from: string;
  to: string;
};

export type ScheduleExceptionEntry = {
  date: string;
  from?: string;
  to?: string;
  note?: string;
};

export type ClinicianProfileValues = {
  location: string;
  countriesWorkedAt: string[];
  countryOfOrigin: string;
  countryOfResidence: string;
  clinicalProfession: string;
  speciality: string;
  yearFromQualification: string;
  yearFromActiveExperience: string;
  certifications: ClinicianCertification[];
  hasCalendar: boolean;
  weeklySchedule: WeeklyScheduleEntry[];
  scheduleExceptions: ScheduleExceptionEntry[];
  paymentFrequency: string;
  bankCountry: string;
  bankName: string;
  bankAccountNumber: string;
  engagements: string[];
};

export function emptyClinicianProfile(): ClinicianProfileValues {
  return {
    location: '',
    countriesWorkedAt: [],
    countryOfOrigin: '',
    countryOfResidence: '',
    clinicalProfession: '',
    speciality: '',
    yearFromQualification: '',
    yearFromActiveExperience: '',
    certifications: [],
    hasCalendar: false,
    weeklySchedule: [],
    scheduleExceptions: [],
    paymentFrequency: '',
    bankCountry: '',
    bankName: '',
    bankAccountNumber: '',
    engagements: [],
  };
}

/** Normalize an EMR staff row into the controlled clinician-profile shape. */
export function clinicianProfileFromRow(
  row: Record<string, unknown> | null | undefined
): ClinicianProfileValues {
  const base = emptyClinicianProfile();
  if (!row) {
    return base;
  }
  const asString = (value: unknown) => (value == null ? '' : String(value));
  const asStringArray = (value: unknown) =>
    Array.isArray(value) ? value.map((entry) => String(entry)) : [];
  const certifications = Array.isArray(row.certifications)
    ? (row.certifications as Array<Record<string, unknown>>).map((entry) => ({
        name: asString(entry.name),
        otherName: asString(entry.otherName),
        type: asString(entry.type),
        fileName: asString(entry.fileName),
        fileUrl: asString(entry.fileUrl),
      }))
    : [];
  const weeklySchedule = Array.isArray(row.weeklySchedule)
    ? (row.weeklySchedule as Array<Record<string, unknown>>).map((entry) => ({
        days: Array.isArray(entry.days)
          ? entry.days.map((day) => Number(day)).filter((day) => Number.isFinite(day))
          : [],
        from: asString(entry.from),
        to: asString(entry.to),
      }))
    : [];
  const scheduleExceptions = Array.isArray(row.scheduleExceptions)
    ? (row.scheduleExceptions as Array<Record<string, unknown>>).map((entry) => ({
        date: asString(entry.date),
        from: asString(entry.from),
        to: asString(entry.to),
        note: asString(entry.note),
      }))
    : [];
  return {
    location: asString(row.location),
    countriesWorkedAt: asStringArray(row.countriesWorkedAt),
    countryOfOrigin: asString(row.countryOfOrigin),
    countryOfResidence: asString(row.countryOfResidence),
    clinicalProfession: asString(row.clinicalProfession),
    speciality: asString(row.speciality),
    yearFromQualification: asString(row.yearFromQualification),
    yearFromActiveExperience: asString(row.yearFromActiveExperience),
    certifications,
    hasCalendar: Boolean(row.hasCalendar),
    weeklySchedule,
    scheduleExceptions,
    paymentFrequency: asString(row.paymentFrequency),
    bankCountry: asString(row.bankCountry),
    bankName: asString(row.bankName),
    bankAccountNumber: asString(row.bankAccountNumber),
    engagements: asStringArray(row.engagements),
  };
}

export function hasAnyClinicianData(values: ClinicianProfileValues): boolean {
  return Boolean(
    values.location.trim() ||
    values.countriesWorkedAt.length ||
    values.countryOfOrigin.trim() ||
    values.countryOfResidence.trim() ||
    values.clinicalProfession.trim() ||
    values.speciality.trim() ||
    values.yearFromQualification.trim() ||
    values.yearFromActiveExperience.trim() ||
    values.certifications.length ||
    values.hasCalendar ||
    values.weeklySchedule.length ||
    values.scheduleExceptions.length ||
    values.paymentFrequency.trim() ||
    values.bankCountry.trim() ||
    values.bankName.trim() ||
    values.bankAccountNumber.trim() ||
    values.engagements.length
  );
}

/** Serialize the controlled form values into the EMR staff payload. */
export function buildClinicianProfilePayload(values: ClinicianProfileValues) {
  const year = (value: string): number | undefined => {
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const certifications = values.certifications
    .filter((entry) => entry.name || entry.type || entry.fileUrl || entry.otherName)
    .map((entry) => ({
      name: entry.name === 'Other' ? entry.otherName?.trim() || 'Other' : entry.name,
      otherName: entry.name === 'Other' ? entry.otherName?.trim() || undefined : undefined,
      type: entry.type,
      ...(entry.fileUrl ? { fileUrl: entry.fileUrl, fileName: entry.fileName || undefined } : {}),
    }));
  const weeklySchedule = values.weeklySchedule
    .filter((entry) => entry.days.length && entry.from && entry.to)
    .map((entry) => ({ days: entry.days, from: entry.from, to: entry.to }));
  const scheduleExceptions = values.scheduleExceptions
    .filter((entry) => entry.date)
    .map((entry) => ({
      date: entry.date,
      ...(entry.from ? { from: entry.from } : {}),
      ...(entry.to ? { to: entry.to } : {}),
      ...(entry.note?.trim() ? { note: entry.note.trim() } : {}),
    }));

  return {
    location: values.location.trim() || undefined,
    countriesWorkedAt: values.countriesWorkedAt,
    countryOfOrigin: values.countryOfOrigin.trim() || undefined,
    countryOfResidence: values.countryOfResidence.trim() || undefined,
    clinicalProfession: values.clinicalProfession.trim() || undefined,
    speciality: values.speciality.trim() || undefined,
    yearFromQualification: year(values.yearFromQualification),
    yearFromActiveExperience: year(values.yearFromActiveExperience),
    certifications,
    hasCalendar: values.hasCalendar,
    weeklySchedule,
    scheduleExceptions,
    paymentFrequency: values.paymentFrequency.trim() || undefined,
    bankCountry: values.bankCountry.trim() || undefined,
    bankName: values.bankName.trim() || undefined,
    bankAccountNumber: values.bankAccountNumber.trim() || undefined,
    engagements: values.engagements,
  };
}
