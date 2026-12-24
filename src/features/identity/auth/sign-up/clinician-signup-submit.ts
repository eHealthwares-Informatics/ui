import { clearTokens, persistTokens } from '@/lib/auth-tokens';
import { emrApi } from '@/lib/emr-api';
import { identityApi } from '@/lib/identity-api';
import { CERTIFICATE_TYPES, COUNTRIES, type ClinicianSignupData } from './clinician-signup-types';

const DAY_NUMBER: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function countryName(value: string): string {
  return COUNTRIES.find((country) => country.value === value)?.label ?? value;
}

function certificateName(value: string): string {
  return CERTIFICATE_TYPES.find((type) => type.value === value)?.label ?? value;
}

export function buildClinicianSignupPayload(data: ClinicianSignupData): Record<string, unknown> {
  const nameParts = data.fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] ?? 'Clinician';
  const lastName = nameParts.slice(1).join(' ');

  const certificates = data.certificates.map((certificate) => ({
    name: certificateName(certificate.certificateType),
    type: certificate.certificateType,
    speciality: certificate.speciality.trim() || undefined,
    yearsOfService: certificate.yearsOfService.trim() || undefined,
    yearOfCertification: certificate.yearOfCertification.trim() || undefined,
    fileName: certificate.fileName,
    fileSize: certificate.fileSize,
    fileType: certificate.fileType,
  }));

  const speciality = data.certificates
    .find((certificate) => certificate.speciality.trim())
    ?.speciality.trim();
  const certificationYears = data.certificates
    .map((certificate) => Number(certificate.yearOfCertification))
    .filter((year) => Number.isFinite(year) && year >= 1900);
  const serviceYears = data.certificates
    .map((certificate) => Number(certificate.yearsOfService))
    .filter((years) => Number.isFinite(years) && years >= 0);
  const currentYear = new Date().getFullYear();
  const yearFromQualification = certificationYears.length
    ? Math.min(...certificationYears)
    : undefined;
  const yearFromActiveExperience = serviceYears.length
    ? Math.min(2100, Math.max(1900, currentYear - Math.max(...serviceYears)))
    : yearFromQualification;

  const practiceCountries = data.countriesOfPractice.map(countryName);
  const residenceCountries = data.countriesOfResidence.map(countryName);
  const licenceCountries = data.countriesOfLicence.map(countryName);

  const facilities = data.facilities.map((facility) => ({
    name: facility.name,
    type: facility.type,
    country: facility.country,
    state: facility.state,
    ...(facility.address ? { address: facility.address } : {}),
    source: facility.source,
    ...(facility.externalId ? { externalId: facility.externalId } : {}),
  }));

  const weeklySchedule =
    data.workingDays.length > 0 && data.startTime && data.endTime
      ? [
          {
            days: data.workingDays.map((day) => DAY_NUMBER[day]).filter((day) => day !== undefined),
            from: data.startTime,
            to: data.endTime,
          },
        ]
      : [];

  const engagements = Object.entries(data.engagement)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key);

  const consultationFee = Number(data.consultationFee);

  return {
    firstName,
    lastName,
    email: data.email.trim(),
    phone: data.phone.trim(),
    qualification: data.qualification.trim() || undefined,
    licenceNumber: data.licenceNumber.trim() || undefined,
    issuingAuthority: data.issuingAuthority || undefined,
    otherAuthority:
      data.issuingAuthority === 'other' ? data.otherAuthority.trim() || undefined : undefined,
    speciality: speciality || undefined,
    yearFromQualification,
    yearFromActiveExperience,
    certifications: certificates,
    countriesOfPractice: practiceCountries,
    countriesOfResidence: residenceCountries,
    countriesOfLicence: licenceCountries,
    countriesWorkedAt: practiceCountries,
    countryOfResidence: residenceCountries[0] ?? undefined,
    facilities,
    weeklySchedule,
    timezone: data.timezone || undefined,
    slotDuration: data.slotDuration || undefined,
    urgentConsults: data.urgentConsults,
    payoutMethod: data.payoutMethod,
    accountName: data.accountName.trim() || undefined,
    bankName: data.payoutMethod === 'bank' ? data.bankName || undefined : undefined,
    bankAccountNumber:
      data.payoutMethod === 'bank' ? data.accountNumber.trim() || undefined : undefined,
    palmPayPhone:
      data.payoutMethod === 'palmpay' ? data.palmPayPhone.trim() || undefined : undefined,
    paymentFrequency: data.payoutFrequency || undefined,
    billingPlan: data.billingPlan,
    billingCycle: data.billingCycle,
    consultationFee: Number.isFinite(consultationFee) ? consultationFee : undefined,
    offersFreeInitialConsultation: data.offersFreeInitialConsultation,
    engagements,
    otherDetails: {
      source: 'myaiha-clinician-signup',
      fullName: data.fullName.trim(),
    },
  };
}

type TokenPair = { accessToken: string; refreshToken: string };

function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

/**
 * Create the identity account (or sign in when it already exists from a
 * previous submit attempt), then persist the clinician profile in EMR.
 */
export async function submitClinicianSignup(data: ClinicianSignupData): Promise<void> {
  const email = data.email.trim().toLowerCase();
  let tokens: TokenPair | undefined;

  try {
    const response = await identityApi.post<TokenPair>('/auth/register', {
      username: email,
      email,
      phone: data.phone.trim(),
      password: data.password,
    });
    tokens = response.data;
  } catch (registerError) {
    const status = httpStatus(registerError);
    if (status !== 409 && status !== 400) {
      throw registerError;
    }
    try {
      const response = await identityApi.post<TokenPair>('/auth/login', {
        username: email,
        password: data.password,
      });
      tokens = response.data;
    } catch {
      throw registerError;
    }
  }

  if (!tokens?.accessToken || !tokens?.refreshToken) {
    throw new Error('Could not start your session. Please try again.');
  }

  persistTokens(tokens.accessToken, tokens.refreshToken, true);
  try {
    await emrApi.put('/staff/me', buildClinicianSignupPayload(data));
  } finally {
    clearTokens();
  }
}
