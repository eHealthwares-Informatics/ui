import { clearTokens, persistTokens } from '@/lib/auth-tokens';
import { emrApi } from '@/lib/emr-api';
import { identityApi } from '@/lib/identity-api';
import {
  COUNTRIES,
  VERIFICATION_CODE_FIELDS,
  certificateCountries,
  emrRoleTypeForProfession,
  professionForCertificates,
  qualificationOptionFor,
  signupUsername,
  verificationCodeFor,
  type ClinicianSignupData,
  type IdentityCheckResult,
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

export async function checkSignupIdentity(input: {
  email?: string;
  phone?: string;
  username?: string;
}): Promise<IdentityCheckResult> {
  const response = await identityApi.post<IdentityCheckResult>(
    '/auth/signup/check-identity',
    input
  );
  return response.data;
}

export function buildClinicianSignupPayload(data: ClinicianSignupData): Record<string, unknown> {
  const firstName = data.firstName.trim() || 'Clinician';
  const lastName = data.lastName.trim();

  const certificates = data.certificates.map((certificate) => {
    const qualification = certificate.qualification.trim();
    const qualificationOption = qualificationOptionFor(qualification);
    return {
      name: qualification || undefined,
      qualification: qualification || undefined,
      type: qualificationOption?.value ?? (qualification ? 'other' : undefined),
      customType: qualification && !qualificationOption ? qualification : undefined,
      institution: certificate.institution.trim() || undefined,
      institutionId: certificate.institutionId || undefined,
      issuingCountry: certificate.issuingCountry
        ? countryName(certificate.issuingCountry)
        : undefined,
      issuingCountryCode: certificate.issuingCountry || undefined,
      licenceNumber: certificate.licenceNumber.trim() || undefined,
      fileName: certificate.fileName,
      fileSize: certificate.fileSize,
      fileType: certificate.fileType,
    };
  });

  const firstCertificate = data.certificates[0];
  const firstQualification = firstCertificate?.qualification.trim() || '';
  const clinicalProfession = professionForCertificates(data.certificates);
  const emrRoleType = emrRoleTypeForProfession(clinicalProfession);
  const currentYear = new Date().getFullYear();
  const experienceYears = Number(data.yearsOfExperience);
  const hasExperienceYears =
    data.yearsOfExperience.trim() !== '' &&
    Number.isFinite(experienceYears) &&
    experienceYears >= 0;
  const yearFromActiveExperience = hasExperienceYears
    ? Math.min(2100, Math.max(1900, currentYear - experienceYears))
    : undefined;
  const yearOfFirstCertification = /^\d{4}$/.test(data.yearOfFirstCertification.trim())
    ? Number(data.yearOfFirstCertification.trim())
    : undefined;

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
    qualification: firstQualification || undefined,
    qualificationInstitution: firstCertificate?.institution.trim() || undefined,
    licenceNumber: firstCertificate?.licenceNumber.trim() || undefined,
    clinicalProfession: clinicalProfession !== 'Other' ? clinicalProfession : undefined,
    roleType: emrRoleType,
    speciality: data.speciality.trim() || undefined,
    professionalLevel: data.professionalLevel || undefined,
    yearFromQualification: yearOfFirstCertification,
    yearFromActiveExperience,
    certifications: certificates,
    cv: data.cv
      ? {
          fileName: data.cv.fileName,
          fileSize: data.cv.fileSize,
          fileType: data.cv.fileType,
        }
      : null,
    countriesOfPractice: practiceCountries,
    countriesOfResidence: residenceCountries,
    countriesOfLicence: licenceCountries,
    countriesWorkedAt: practiceCountries,
    countryOfResidence: residenceCountries[0] ?? undefined,
    facilities,
    languagesSpoken: data.languagesSpoken,
    tribe: data.tribe.trim(),
    religion: data.religion,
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
      source: 'ehealthwares-clinician-signup',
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
  const firstName = data.firstName.trim();
  const lastName = data.lastName.trim();
  const username = signupUsername(firstName, lastName) || email;
  const clinicalProfession = professionForCertificates(data.certificates);
  const firstQualification = data.certificates[0]?.qualification.trim() || '';
  const certifications = data.certificates.map((certificate) => {
    const qualification = certificate.qualification.trim();
    const option = qualificationOptionFor(qualification);
    return {
      name: qualification || undefined,
      qualification: qualification || undefined,
      type: option?.value ?? (qualification ? 'other' : undefined),
      customType: qualification && !option ? qualification : undefined,
      institution: certificate.institution.trim() || undefined,
      issuingCountry: certificate.issuingCountry
        ? countryName(certificate.issuingCountry)
        : undefined,
      issuingCountryCode: certificate.issuingCountry || undefined,
      licenceNumber: certificate.licenceNumber.trim() || undefined,
    };
  });
  let tokens: TokenPair | undefined;

  try {
    const response = await identityApi.post<TokenPair>('/auth/register', {
      username,
      email,
      phone: data.phone.trim(),
      password: data.password,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      ...(firstQualification ? { qualification: firstQualification } : {}),
      ...(clinicalProfession !== 'Other' ? { clinicalProfession } : {}),
      certifications,
      ...(data.displayPicture.trim() ? { pictureUrl: data.displayPicture.trim() } : {}),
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
