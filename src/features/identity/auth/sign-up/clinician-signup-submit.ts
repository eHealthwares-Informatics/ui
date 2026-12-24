import { clearTokens, persistTokens } from '@/lib/auth-tokens';
import { emrApi } from '@/lib/emr-api';
import { identityApi } from '@/lib/identity-api';
import {
  CERTIFICATE_TYPES,
  COUNTRIES,
  VERIFICATION_CODE_FIELDS,
  certificateCountries,
  qualificationLabel,
  verificationCodeFor,
  type ClinicianSignupData,
  type VerificationChannel,
} from './clinician-signup-types';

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

function certificateName(certificateType: string, customType?: string): string {
  if (certificateType === 'other' && customType?.trim()) {
    return customType.trim();
  }
  return CERTIFICATE_TYPES.find((type) => type.value === certificateType)?.label ?? certificateType;
}

export type SignupOtpChannel = 'email' | VerificationChannel;

export async function requestSignupOtp(input: {
  channel: SignupOtpChannel;
  email?: string;
  phone?: string;
  name?: string;
}): Promise<{ sent: boolean; channel: string; code?: string }> {
  const response = await identityApi.post<{ sent: boolean; channel: string; code?: string }>(
    '/auth/signup/request-otp',
    input
  );
  return response.data;
}

export async function verifySignupOtp(input: {
  channel: SignupOtpChannel;
  code: string;
  email?: string;
  phone?: string;
}): Promise<{ verified: boolean }> {
  const response = await identityApi.post<{ verified: boolean }>('/auth/signup/verify-otp', input);
  return response.data;
}

export function buildClinicianSignupPayload(data: ClinicianSignupData): Record<string, unknown> {
  const firstName = data.firstName.trim() || 'Clinician';
  const lastName = data.lastName.trim();

  const certificates = data.certificates.map((certificate) => ({
    name: certificateName(certificate.certificateType, certificate.customType),
    type: certificate.certificateType,
    customType:
      certificate.certificateType === 'other'
        ? certificate.customType.trim() || undefined
        : undefined,
    institution: certificate.institution.trim() || undefined,
    institutionId: certificate.institutionId || undefined,
    issuingCountry: certificate.issuingCountry
      ? countryName(certificate.issuingCountry)
      : undefined,
    issuingCountryCode: certificate.issuingCountry || undefined,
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

  // Countries are no longer asked for directly: the certificate issuing country
  // now drives both facility lists and bank selection.
  const certificateCountryCodes = certificateCountries(data.certificates);
  const practiceCountries = certificateCountryCodes.map((code) => countryName(code));
  const bankCountryCode =
    certificateCountryCodes.includes(data.bankCountry) || certificateCountryCodes.length === 0
      ? data.bankCountry || certificateCountryCodes[0]
      : certificateCountryCodes[0];
  const bankCountryLabel = bankCountryCode ? countryName(bankCountryCode) : undefined;
  const residenceCountries = bankCountryLabel ? [bankCountryLabel] : practiceCountries;
  const licenceCountries = practiceCountries;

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
    lastName: lastName || undefined,
    email: data.email.trim(),
    phone: data.phone.trim(),
    qualification: data.qualification ? qualificationLabel(data.qualification) : undefined,
    qualificationInstitution: data.qualificationInstitution.trim() || undefined,
    licenceNumber: data.licenceNumber.trim() || undefined,
    issuingAuthority: data.issuingAuthority || undefined,
    otherAuthority:
      data.issuingAuthority === 'other' ? data.otherAuthority.trim() || undefined : undefined,
    speciality: speciality || undefined,
    yearFromQualification,
    yearFromActiveExperience,
    certifications: certificates,
    cv: data.cv
      ? {
          fileName: data.cv.fileName,
          fileSize: data.cv.fileSize,
          fileType: data.cv.fileType,
        }
      : undefined,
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
    bankCountry: bankCountryLabel,
    bankName: data.bankName || undefined,
    bankAccountNumber: data.accountNumber.trim() || undefined,
    paymentFrequency: data.paymentFrequency || undefined,
    consultationFee: Number.isFinite(consultationFee) ? consultationFee : undefined,
    offersFreeInitialConsultation: data.offersFreeInitialConsultation,
    engagements,
    otherDetails: {
      source: 'myaiha-clinician-signup',
      fullName: [data.firstName.trim(), data.lastName.trim()].filter(Boolean).join(' '),
    },
  };
}

type TokenPair = { accessToken: string; refreshToken: string };

function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

function verificationCodePayload(data: ClinicianSignupData): Record<string, string> {
  const payload: Record<string, string> = {};
  for (const channel of data.verificationChannels) {
    const code = verificationCodeFor(data, channel).trim();
    if (code) {
      payload[VERIFICATION_CODE_FIELDS[channel]] = code;
    }
  }
  return payload;
}

export type SubmitClinicianSignupOptions = {
  includeVerificationCodes?: boolean;
};

/**
 * Create the identity account (or sign in when it already exists from a
 * previous submit attempt), then persist the clinician profile in EMR.
 */
export async function submitClinicianSignup(
  data: ClinicianSignupData,
  options: SubmitClinicianSignupOptions = {}
): Promise<void> {
  const includeVerificationCodes = options.includeVerificationCodes !== false;
  const email = data.email.trim().toLowerCase();
  let tokens: TokenPair | undefined;

  try {
    const response = await identityApi.post<TokenPair>('/auth/register', {
      username: email,
      email,
      phone: data.phone.trim(),
      password: data.password,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      ...(includeVerificationCodes ? verificationCodePayload(data) : {}),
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
