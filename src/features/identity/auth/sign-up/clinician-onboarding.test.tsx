import { cleanup, fireEvent, render, screen, waitFor } from '@test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emrApi } from '@/lib/emr-api';
import { identityApi } from '@/lib/identity-api';
import { ClinicianOnboarding } from './clinician-onboarding';
import {
  LANGUAGE_SUGGESTIONS,
  createDefaultClinicianData,
  professionForCertificates,
} from './clinician-signup-types';
import { searchSignupFacilities } from './concepts-client';
import { fetchSignupProfile } from './signup-profile-client';
import { uploadSignupDisplayPicture } from './signup-upload-client';

vi.mock('@/lib/identity-api', () => ({
  identityApi: { post: vi.fn() },
}));

vi.mock('@/lib/emr-api', () => ({
  emrApi: { put: vi.fn() },
}));

vi.mock('./concepts-client', () => ({
  fetchSignupCountries: vi.fn(async () => []),
  fetchSignupStates: vi.fn(async () => []),
  searchSignupFacilities: vi.fn(async () => []),
}));

vi.mock('./specialities-client', () => ({
  fetchSignupSpecialities: vi.fn(async () => ['Cardiology', 'General Practice', 'Dermatology']),
}));

vi.mock('./signup-profile-client', () => ({
  fetchSignupProfile: vi.fn(async () => null),
}));

vi.mock('./signup-upload-client', () => ({
  ALLOWED_DISPLAY_PICTURE_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  MAX_DISPLAY_PICTURE_BYTES: 5 * 1024 * 1024,
  uploadSignupDisplayPicture: vi.fn(async () => 'https://cdn.example.com/avatar.png'),
}));

const TOKEN_RESPONSE = { data: { accessToken: 'access-token', refreshToken: 'refresh-token' } };

function installIdentityApiMock() {
  const mocked = vi.mocked(identityApi.post);
  mocked.mockImplementation((async (url: string, body?: Record<string, unknown>) => {
    if (url === '/auth/signup/request-otp') {
      const channel = String(body?.channel ?? 'email');
      return {
        data: {
          sent: true,
          channel,
          code: channel === 'email' ? '111111' : '222222',
        },
      };
    }
    if (url === '/auth/signup/verify-otp') {
      return { data: { verified: true } };
    }
    if (url === '/auth/signup/check-identity') {
      return {
        data: {
          canProceed: true,
          conflict: false,
          account: null,
          fields: {
            email: { value: null, exists: false, account: null },
            phone: { value: null, exists: false, account: null },
            username: { value: null, exists: false, account: null },
          },
          message: null,
        },
      };
    }
    return TOKEN_RESPONSE;
  }) as never);
}

function mockIdentityCheck(result: Record<string, unknown>) {
  const mocked = vi.mocked(identityApi.post);
  const previous = mocked.getMockImplementation();
  mocked.mockImplementation((async (url: string, body?: Record<string, unknown>) => {
    if (url === '/auth/signup/check-identity') {
      return { data: result };
    }
    if (previous) {
      return (previous as (u: string, b?: Record<string, unknown>) => unknown)(url, body);
    }
    return TOKEN_RESPONSE;
  }) as never);
}

function fillAccountBasics() {
  fireEvent.change(screen.getByTestId('sign-up-first-name'), {
    target: { value: 'Amaka' },
  });
  fireEvent.change(screen.getByTestId('sign-up-last-name'), {
    target: { value: 'Okafor' },
  });
  fireEvent.change(screen.getByTestId('sign-up-email'), {
    target: { value: 'amaka@example.com' },
  });
  fireEvent.change(screen.getByTestId('sign-up-phone'), {
    target: { value: '08031234567' },
  });
  fireEvent.change(screen.getByTestId('sign-up-password'), {
    target: { value: 'supersecret1' },
  });
  fireEvent.change(screen.getByTestId('sign-up-confirm-password'), {
    target: { value: 'supersecret1' },
  });
  fireEvent.click(screen.getByTestId('sign-up-agree-terms'));
}

async function continueTo(expectedTitle: string) {
  fireEvent.click(screen.getByTestId('sign-up-continue'));
  await waitFor(() =>
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent(expectedTitle)
  );
}

async function selectOption(testId: string, optionName: string) {
  fireEvent.click(screen.getByTestId(testId));
  const option = await screen.findByRole('option', { name: optionName });
  fireEvent.click(option);
}

async function goToCredentialsStep() {
  render(<ClinicianOnboarding />);
  fillAccountBasics();
  await continueTo('Certifications');
}

async function fillCredentialsStep() {
  const cv = new File(['cv'], 'amaka-cv.pdf', { type: 'application/pdf' });
  fireEvent.change(screen.getByTestId('sign-up-cv-input'), {
    target: { files: [cv] },
  });
  await screen.findByText('amaka-cv.pdf');

  const certificate = new File(['certificate'], 'mdcn-certificate.pdf', {
    type: 'application/pdf',
  });
  fireEvent.change(screen.getByTestId('sign-up-certificates-input'), {
    target: { files: [certificate] },
  });
  await screen.findByText('mdcn-certificate.pdf');

  await selectOption('sign-up-certificate-qualification-0', 'BSc');
  await selectOption('sign-up-certificate-country-0', 'Nigeria');
  fireEvent.change(screen.getByTestId('sign-up-certificate-institution-0'), {
    target: { value: 'University of Lagos' },
  });
  fireEvent.change(screen.getByTestId('sign-up-certificate-licence-0'), {
    target: { value: 'MDCN-123456' },
  });
  fireEvent.change(screen.getByTestId('sign-up-specialty'), {
    target: { value: 'Cardiology' },
  });
  await selectOption('sign-up-professional-level', 'Officer');
  fireEvent.change(screen.getByTestId('sign-up-years-experience'), {
    target: { value: '5' },
  });
  fireEvent.change(screen.getByTestId('sign-up-year-first-certification'), {
    target: { value: '2015' },
  });
}

async function fillSecondCertificate(countryName: string) {
  fireEvent.click(screen.getByTestId('sign-up-add-certificate'));
  await screen.findByTestId('sign-up-certificate-card-1');
  await selectOption('sign-up-certificate-qualification-1', 'Masters');
  await selectOption('sign-up-certificate-country-1', countryName);
  fireEvent.change(screen.getByTestId('sign-up-certificate-institution-1'), {
    target: { value: 'Imperial College London' },
  });
  fireEvent.change(screen.getByTestId('sign-up-certificate-licence-1'), {
    target: { value: 'GMC-654321' },
  });
  const secondFile = new File(['masters'], 'masters-certificate.pdf', {
    type: 'application/pdf',
  });
  fireEvent.change(screen.getByTestId('sign-up-certificate-file-1'), {
    target: { files: [secondFile] },
  });
  await screen.findByText('masters-certificate.pdf');
}

async function fillPaymentStep() {
  fireEvent.change(screen.getByTestId('sign-up-account-name'), {
    target: { value: 'Amaka Okafor' },
  });
  await selectOption('sign-up-bank-name', 'Access Bank');
  fireEvent.change(screen.getByTestId('sign-up-account-number'), {
    target: { value: '0123456789' },
  });
}

function validCertificates() {
  return [
    {
      id: 'cert-1',
      qualification: 'BSc',
      issuingCountry: 'NG',
      institution: 'University of Lagos',
      licenceNumber: 'MDCN-123456',
      fileName: 'cert.pdf',
      fileSize: 1200,
      fileType: 'application/pdf',
    },
  ];
}

function validDraft() {
  return {
    ...createDefaultClinicianData(),
    firstName: 'Amaka',
    lastName: 'Okafor',
    email: 'amaka@example.com',
    phone: '08031234567',
    password: 'supersecret1',
    confirmPassword: 'supersecret1',
    agreeTerms: true,
    speciality: 'Cardiology',
    professionalLevel: 'Officer',
    yearsOfExperience: '5',
    yearOfFirstCertification: '2015',
    certificates: validCertificates(),
    accountName: 'Amaka Okafor',
    bankName: 'Access Bank',
    accountNumber: '0123456789',
    offersFreeInitialConsultation: true,
  };
}

async function goToChannelsStep() {
  fillAccountBasics();
  await continueTo('Certifications');
  await fillCredentialsStep();
  await continueTo('Locality & Physical care Teams');
  await continueTo('Schedule & Duty');
  await continueTo('Engagement Options');
  await continueTo('Payment');
  await fillPaymentStep();
  await continueTo('Communication Channels');
}

async function openVerifyDialog() {
  fireEvent.click(screen.getByTestId('sign-up-continue'));
  await screen.findByTestId('sign-up-verify-dialog');
}

async function submitWithVerifyNow(input: {
  channels?: Array<'email' | 'sms' | 'whatsapp' | 'telegram'>;
  codes?: Partial<Record<'email' | 'sms' | 'whatsapp' | 'telegram', string>>;
}) {
  await openVerifyDialog();
  fireEvent.click(screen.getByTestId('sign-up-verify-now'));
  await waitFor(() =>
    expect(screen.getByTestId('sign-up-verify-dialog-title')).toHaveTextContent(
      'Communication Channels'
    )
  );

  for (const channel of input.channels ?? ['email']) {
    const checkbox = screen.getByTestId(`sign-up-channel-${channel}`) as HTMLInputElement;
    if (!checkbox.checked) {
      fireEvent.click(checkbox);
    }
  }

  for (const [channel, code] of Object.entries(input.codes ?? { email: '123456' })) {
    fireEvent.change(screen.getByTestId(`sign-up-${channel}-otp`), {
      target: { value: code },
    });
  }
}

describe('ClinicianOnboarding', { timeout: 15_000 }, () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(identityApi.post).mockReset();
    vi.mocked(emrApi.put).mockReset();
    vi.mocked(searchSignupFacilities).mockReset();
    vi.mocked(fetchSignupProfile).mockReset();
    installIdentityApiMock();
    vi.mocked(emrApi.put).mockResolvedValue({ data: {} } as never);
    vi.mocked(searchSignupFacilities).mockResolvedValue([]);
    vi.mocked(fetchSignupProfile).mockResolvedValue(null);
    vi.mocked(uploadSignupDisplayPicture).mockReset();
    vi.mocked(uploadSignupDisplayPicture).mockResolvedValue('https://cdn.example.com/avatar.png');
  });

  it('starts on Profile with 7 steps and validates required fields without early API calls', () => {
    render(<ClinicianOnboarding />);

    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Identity');
    expect(screen.getByText('Step 1 of 7')).toBeVisible();
    expect(screen.getByTestId('sign-up-brand-name')).toHaveTextContent('eHealthWares');
    expect(screen.getByTestId('sign-up-brand-logo')).toHaveAttribute('src', '/assets/logo.png');
    expect(screen.queryByTestId('sign-up-email-otp')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sign-up-phone-otp')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sign-up-continue'));

    expect(screen.getByTestId('sign-up-error-summary')).toBeVisible();
    expect(screen.getByText('Please enter your first name')).toBeVisible();
    expect(screen.getByText('Please enter your last name')).toBeVisible();
    expect(screen.getByText('Please enter your email')).toBeVisible();
    expect(screen.getByText('Please enter your phone number')).toBeVisible();
    expect(screen.getByText('Please enter a password')).toBeVisible();
    expect(screen.getByText('Please accept the Terms of Service and Privacy Policy')).toBeVisible();
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Identity');
    expect(identityApi.post).not.toHaveBeenCalled();
  });

  it('shows existing account details under fields and loads fields from the Identity tab', async () => {
    const account = {
      username: 'john.doe',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+2348031431200',
      isShadow: true,
    };
    mockIdentityCheck({
      canProceed: true,
      conflict: false,
      account,
      fields: {
        email: { value: 'john@example.com', exists: true, account },
        phone: { value: null, exists: false, account: null },
        username: { value: null, exists: false, account: null },
      },
      message: 'Existing account found. Its details were loaded so you can update them.',
    });

    render(<ClinicianOnboarding />);
    fireEvent.change(screen.getByTestId('sign-up-email'), {
      target: { value: 'john@example.com' },
    });

    await waitFor(() => expect(screen.getByTestId('sign-up-first-name')).toHaveValue('John'));
    expect(screen.getByTestId('sign-up-last-name')).toHaveValue('Doe');
    expect(screen.getByTestId('sign-up-phone')).toHaveValue('+2348031431200');
    expect(screen.getByTestId('sign-up-email-check')).toHaveTextContent('john@example.com');
    expect(screen.getByTestId('sign-up-username-check')).toHaveTextContent('john.doe');
  });

  it('uploads, previews and removes a display picture on the Identity tab', async () => {
    render(<ClinicianOnboarding />);

    expect(screen.getByTestId('sign-up-display-picture')).toBeVisible();
    const picture = new File(['image'], 'avatar.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('sign-up-display-picture-input'), {
      target: { files: [picture] },
    });

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-display-picture-preview')).toHaveAttribute(
        'src',
        'https://cdn.example.com/avatar.png'
      )
    );
    expect(uploadSignupDisplayPicture).toHaveBeenCalledWith(picture);

    fireEvent.click(screen.getByTestId('sign-up-display-picture-remove'));
    expect(screen.queryByTestId('sign-up-display-picture-preview')).not.toBeInTheDocument();

    const unsupported = new File(['text'], 'bio.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByTestId('sign-up-display-picture-input'), {
      target: { files: [unsupported] },
    });
    expect(screen.getByTestId('sign-up-display-picture-error')).toHaveTextContent(
      'Upload a JPG, PNG, WEBP or GIF image'
    );
    expect(uploadSignupDisplayPicture).toHaveBeenCalledTimes(1);
  });

  it('loads the display picture from an existing identity account', async () => {
    const account = {
      username: 'john.doe',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+2348031431200',
      pictureUrl: 'https://cdn.example.com/saved-picture.jpg',
      isShadow: false,
    };
    mockIdentityCheck({
      canProceed: true,
      conflict: false,
      account,
      fields: {
        email: { value: 'john@example.com', exists: true, account },
        phone: { value: null, exists: false, account: null },
        username: { value: null, exists: false, account: null },
      },
      message: 'Existing account found.',
    });

    render(<ClinicianOnboarding />);
    fireEvent.change(screen.getByTestId('sign-up-email'), {
      target: { value: 'john@example.com' },
    });

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-display-picture-preview')).toHaveAttribute(
        'src',
        'https://cdn.example.com/saved-picture.jpg'
      )
    );
  });

  it('loads existing CV, certificates and clinician profile fields for upsert', async () => {
    const account = {
      id: 'user-existing-1',
      username: 'john.doe',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+2348031431200',
      isShadow: true,
    };
    mockIdentityCheck({
      canProceed: true,
      conflict: false,
      account,
      fields: {
        email: { value: 'john@example.com', exists: true, account },
        phone: { value: null, exists: false, account: null },
        username: { value: null, exists: false, account: null },
      },
      message: 'Existing account found.',
    });
    vi.mocked(fetchSignupProfile).mockResolvedValue({
      speciality: 'Cardiology',
      professionalLevel: 'Officer',
      yearFromQualification: 2015,
      yearFromActiveExperience: new Date().getFullYear() - 7,
      languagesSpoken: ['English', 'Yoruba'],
      tribe: 'Yoruba',
      religion: 'Christianity',
      cv: { fileName: 'saved-cv.pdf', fileSize: 1200, fileType: 'application/pdf' },
      certifications: [
        {
          qualification: 'BSc',
          issuingCountry: 'Nigeria',
          issuingCountryCode: 'NG',
          institution: 'University of Lagos',
          institutionId: 'inst-1',
          licenceNumber: 'MDCN-123456',
          fileName: 'cert.pdf',
          fileSize: 500,
          fileType: 'application/pdf',
        },
      ],
      facilities: [
        {
          name: 'Grace Medical Centre',
          type: 'hospital',
          country: 'Nigeria',
          state: 'Lagos',
          source: 'manual',
        },
      ],
      engagements: ['chat', 'video', 'inquiryEvaluation'],
    });

    render(<ClinicianOnboarding />);
    fireEvent.change(screen.getByTestId('sign-up-email'), {
      target: { value: 'john@example.com' },
    });
    await waitFor(() => expect(screen.getByTestId('sign-up-first-name')).toHaveValue('John'));
    fireEvent.change(screen.getByTestId('sign-up-password'), {
      target: { value: 'supersecret1' },
    });
    fireEvent.change(screen.getByTestId('sign-up-confirm-password'), {
      target: { value: 'supersecret1' },
    });
    fireEvent.click(screen.getByTestId('sign-up-agree-terms'));
    await waitFor(() => expect(fetchSignupProfile).toHaveBeenCalledWith('user-existing-1'));
    fireEvent.click(screen.getByTestId('sign-up-continue'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Certifications')
    );
    await waitFor(() => expect(screen.getByTestId('sign-up-specialty')).toHaveValue('Cardiology'));
    expect(screen.getByTestId('sign-up-professional-level')).toHaveValue('Officer');
    expect(screen.getByTestId('sign-up-years-experience')).toHaveValue('7');
    expect(screen.getByTestId('sign-up-year-first-certification')).toHaveValue('2015');
    expect(screen.getByTestId('sign-up-cv-file')).toHaveTextContent('saved-cv.pdf');
    expect(screen.getByTestId('sign-up-certificate-institution-0')).toHaveValue(
      'University of Lagos'
    );
  });

  it('blocks continuing when email and phone belong to different accounts and shows linked values', async () => {
    const john = {
      username: 'john.doe',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+2348030000000',
      isShadow: true,
    };
    const jane = {
      username: 'jane.doe',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      phone: '08030000000',
      isShadow: true,
    };
    mockIdentityCheck({
      canProceed: false,
      conflict: true,
      account: null,
      fields: {
        email: { value: 'john@example.com', exists: true, account: john },
        phone: { value: '08030000000', exists: true, account: jane },
        username: { value: 'amaka.okafor', exists: false, account: null },
      },
      message:
        'These details match more than one account. Use the email, phone number and username that belong to the same account.',
    });

    render(<ClinicianOnboarding />);
    fillAccountBasics();
    fireEvent.change(screen.getByTestId('sign-up-email'), {
      target: { value: 'john@example.com' },
    });
    fireEvent.change(screen.getByTestId('sign-up-phone'), {
      target: { value: '08030000000' },
    });
    fireEvent.click(screen.getByTestId('sign-up-continue'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-error-summary')).toHaveTextContent(
        'These details match more than one account'
      )
    );
    expect(screen.getByTestId('sign-up-email-check')).toHaveTextContent('john@example.com');
    expect(screen.getByTestId('sign-up-phone-check')).toHaveTextContent('jane@example.com');
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Identity');
  });

  it('validates email format and password mismatch', () => {
    render(<ClinicianOnboarding />);

    fireEvent.change(screen.getByTestId('sign-up-email'), {
      target: { value: 'not-an-email' },
    });
    fireEvent.change(screen.getByTestId('sign-up-password'), {
      target: { value: 'short' },
    });
    fireEvent.change(screen.getByTestId('sign-up-confirm-password'), {
      target: { value: 'different' },
    });
    fireEvent.click(screen.getByTestId('sign-up-continue'));

    expect(screen.getByText('Invalid email address')).toBeVisible();
    expect(screen.getByText('Password must be at least 8 characters long')).toBeVisible();
    expect(screen.getByText("Passwords don't match")).toBeVisible();
  });

  it('hides issuing country when the certificate institution matches the directory, and shows it for manual entry', async () => {
    vi.mocked(searchSignupFacilities).mockImplementation(async (params) => {
      if (params.query.toLowerCase().includes('university of lagos')) {
        return [
          {
            id: 'facility-uni',
            name: 'University of Lagos',
            type: 'hospital',
            country: 'Nigeria',
            state: 'Lagos',
            source: 'concepts',
            externalId: 'uni-1',
          },
        ];
      }
      return [];
    });

    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');
    fireEvent.click(screen.getByTestId('sign-up-add-certificate'));
    await screen.findByTestId('sign-up-certificate-card-0');

    expect(screen.getByTestId('sign-up-certificate-country-0')).toBeVisible();

    const institution = screen.getByTestId('sign-up-certificate-institution-0');
    fireEvent.change(institution, { target: { value: 'University of Lagos' } });

    await waitFor(() =>
      expect(screen.queryByTestId('sign-up-certificate-country-0')).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('sign-up-certificate-country-derived-0')).toHaveTextContent(
      'Issuing country: Nigeria'
    );
    expect(searchSignupFacilities).toHaveBeenCalledWith({
      query: 'University of Lagos',
      countryCode: 'NG',
      limit: 6,
    });

    fireEvent.change(screen.getByTestId('sign-up-certificate-institution-0'), {
      target: { value: 'Manual Medical Institute' },
    });
    expect(screen.getByTestId('sign-up-certificate-country-0')).toBeVisible();
  });

  it('renders CV first, then specialty, professional level and experience, and certificates last', async () => {
    await goToCredentialsStep();

    expect(screen.getByText('Curriculum Vitae (CV)')).toBeVisible();
    const cv = screen.getByTestId('sign-up-cv-dropzone');
    const specialty = screen.getByTestId('sign-up-specialty');
    const level = screen.getByTestId('sign-up-professional-level');
    const experience = screen.getByTestId('sign-up-years-experience');
    const year = screen.getByTestId('sign-up-year-first-certification');
    const certificates = screen.getByTestId('sign-up-certificates-dropzone');
    const ordered = [cv, specialty, level, experience, year, certificates];
    for (let index = 0; index < ordered.length - 1; index += 1) {
      expect(
        ordered[index].compareDocumentPosition(ordered[index + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
    expect(screen.getByText('Specialty')).toBeVisible();
    expect(screen.getByText('Professional Level')).toBeVisible();
    expect(screen.getByText('Years of Professional practice')).toBeVisible();
    expect(screen.getByText('Year of first professional certification')).toBeVisible();

    fireEvent.click(screen.getByTestId('sign-up-add-certificate'));
    await screen.findByTestId('sign-up-certificate-card-0');

    const qualification = screen.getByTestId('sign-up-certificate-qualification-0');
    const institution = screen.getByTestId('sign-up-certificate-institution-0');
    const licence = screen.getByTestId('sign-up-certificate-licence-0');
    const certOrdered = [qualification, institution, licence];
    for (let index = 0; index < certOrdered.length - 1; index += 1) {
      expect(
        certOrdered[index].compareDocumentPosition(certOrdered[index + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
    expect(screen.getByText('Qualification / Licence / Training')).toBeVisible();
    expect(screen.getByText('Issuing institution')).toBeVisible();
    expect(screen.getByText('Licence Number or Institution number')).toBeVisible();
  });

  it('validates CV certificate details, specialty and experience before advancing', async () => {
    await goToCredentialsStep();

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    expect(screen.getByText('Enter your specialty')).toBeVisible();
    expect(screen.getByText('Enter your years of professional practice')).toBeVisible();
    expect(screen.getByTestId('sign-up-certificates-validation-error')).toHaveTextContent(
      'Add at least one certificate with its details'
    );

    const cv = new File(['cv'], 'amaka-cv.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('sign-up-cv-input'), {
      target: { files: [cv] },
    });
    expect(await screen.findByTestId('sign-up-cv-file')).toHaveTextContent('amaka-cv.pdf');

    const certificate = new File(['certificate'], 'mdcn-certificate.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(screen.getByTestId('sign-up-certificates-input'), {
      target: { files: [certificate] },
    });
    expect(await screen.findByText('mdcn-certificate.pdf')).toBeVisible();

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    expect(
      screen.getByText('Enter or select the qualification, licence or training')
    ).toBeVisible();
    expect(screen.getByText('Enter the issuing institution')).toBeVisible();
    expect(screen.getByText('Select the certificate issuing country')).toBeVisible();
    expect(screen.getByText('Enter the licence or institution number')).toBeVisible();
    expect(screen.getByText('Enter your specialty')).toBeVisible();
    expect(screen.getByText('Enter your years of professional practice')).toBeVisible();

    fireEvent.change(screen.getByTestId('sign-up-certificate-qualification-0'), {
      target: { value: 'Advanced Trauma Life Support' },
    });
    await selectOption('sign-up-certificate-country-0', 'Nigeria');
    fireEvent.change(screen.getByTestId('sign-up-certificate-institution-0'), {
      target: { value: 'University of Lagos' },
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-licence-0'), {
      target: { value: 'MDCN-123456' },
    });
    fireEvent.change(screen.getByTestId('sign-up-specialty'), {
      target: { value: 'Cardiology' },
    });
    await selectOption('sign-up-professional-level', 'Officer');
    fireEvent.change(screen.getByTestId('sign-up-years-experience'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByTestId('sign-up-year-first-certification'), {
      target: { value: '2015' },
    });

    await continueTo('Locality & Physical care Teams');
  });

  it('supports adding multiple certificates, removing one and rejecting unsupported files', async () => {
    await goToCredentialsStep();
    await fillCredentialsStep();

    await fillSecondCertificate('Nigeria');
    expect(screen.getByTestId('sign-up-certificate-card-0')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sign-up-remove-certificate-0'));
    await waitFor(() =>
      expect(screen.queryByTestId('sign-up-certificate-card-1')).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('sign-up-certificate-card-0')).toHaveTextContent(
      'masters-certificate.pdf'
    );

    const executable = new File(['bad'], 'virus.exe', { type: 'application/x-msdownload' });
    fireEvent.change(screen.getByTestId('sign-up-certificates-input'), {
      target: { files: [executable] },
    });
    expect(screen.getByTestId('sign-up-certificates-error')).toHaveTextContent(
      'Only PDF, JPG or PNG files up to 10 MB are allowed.'
    );
    expect(screen.queryByText('virus.exe')).not.toBeInTheDocument();
  });

  it('orders Purpose before Payment and shows Paths as the 7th step', async () => {
    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');
    expect(screen.getByText('Step 2 of 7')).toBeVisible();
    await fillCredentialsStep();
    await continueTo('Locality & Physical care Teams');
    await continueTo('Schedule & Duty');
    await continueTo('Engagement Options');
    expect(screen.getByText('Step 5 of 7')).toBeVisible();
    await continueTo('Payment');
    expect(screen.getByText('Step 6 of 7')).toBeVisible();
    await fillPaymentStep();
    await continueTo('Communication Channels');
    expect(screen.getByText('Step 7 of 7')).toBeVisible();
    expect(screen.getByTestId('sign-up-channels-step')).toBeVisible();
    expect(screen.getByTestId('sign-up-continue')).toHaveTextContent('Submit Application');
  });

  it('opens the Verify now / Verify later popup when submitting the last tab', async () => {
    render(<ClinicianOnboarding />);
    await goToChannelsStep();
    await openVerifyDialog();

    expect(screen.getByTestId('sign-up-verify-dialog-title')).toHaveTextContent(
      'Verify your channels?'
    );
    expect(screen.getByTestId('sign-up-verify-now')).toBeVisible();
    expect(screen.getByTestId('sign-up-verify-later')).toBeVisible();
  });

  it('submits without verification codes when Verify later is chosen', async () => {
    render(<ClinicianOnboarding />);
    await goToChannelsStep();
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-later'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-success-title')).toHaveTextContent('Application submitted')
    );

    const registerCall = vi
      .mocked(identityApi.post)
      .mock.calls.find(([url]) => url === '/auth/register');
    expect(registerCall?.[1]).toMatchObject({
      username: 'amaka.okafor',
      email: 'amaka@example.com',
      phone: '08031234567',
      password: 'supersecret1',
      firstName: 'Amaka',
      lastName: 'Okafor',
    });
    expect(registerCall?.[1]).not.toHaveProperty('emailVerificationCode');
    expect(registerCall?.[1]).not.toHaveProperty('smsVerificationCode');
    expect(screen.getByTestId('sign-up-success-summary')).toHaveTextContent(
      'Verify later — pending'
    );
    expect(identityApi.post).not.toHaveBeenCalledWith('/auth/signup/verify-otp', expect.anything());
    expect(emrApi.put).toHaveBeenCalledTimes(1);
  });

  it('sends codes for selected channels and verifies them before submitting when Verify now is chosen', async () => {
    render(<ClinicianOnboarding />);
    await goToChannelsStep();
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-now'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-verify-dialog-title')).toHaveTextContent(
        'Communication Channels'
      )
    );

    const emailCheckbox = screen.getByTestId('sign-up-channel-email') as HTMLInputElement;
    expect(emailCheckbox.checked).toBe(true);

    fireEvent.click(screen.getByTestId('sign-up-send-email-otp'));
    await waitFor(() =>
      expect(identityApi.post).toHaveBeenCalledWith('/auth/signup/request-otp', {
        channel: 'email',
        email: 'amaka@example.com',
        name: 'Amaka Okafor',
      })
    );
    expect(await screen.findByTestId('sign-up-email-otp-status')).toHaveTextContent(
      'Code sent to amaka@example.com'
    );

    fireEvent.click(screen.getByTestId('sign-up-channel-whatsapp'));
    fireEvent.click(screen.getByTestId('sign-up-send-whatsapp-otp'));
    await waitFor(() =>
      expect(identityApi.post).toHaveBeenCalledWith('/auth/signup/request-otp', {
        channel: 'whatsapp',
        phone: '08031234567',
        name: 'Amaka Okafor',
      })
    );
    expect(await screen.findByTestId('sign-up-whatsapp-otp-status')).toHaveTextContent(
      'Code sent to 08031234567 via WhatsApp'
    );

    fireEvent.change(screen.getByTestId('sign-up-email-otp'), {
      target: { value: '123456' },
    });
    fireEvent.change(screen.getByTestId('sign-up-whatsapp-otp'), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByTestId('sign-up-verify-submit'));

    await waitFor(() =>
      expect(identityApi.post).toHaveBeenCalledWith('/auth/signup/verify-otp', {
        channel: 'email',
        email: 'amaka@example.com',
        code: '123456',
      })
    );
    expect(identityApi.post).toHaveBeenCalledWith('/auth/signup/verify-otp', {
      channel: 'whatsapp',
      phone: '08031234567',
      code: '654321',
    });

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-success-title')).toHaveTextContent('Application submitted')
    );

    const registerCall = vi
      .mocked(identityApi.post)
      .mock.calls.find(([url]) => url === '/auth/register');
    expect(registerCall?.[1]).toMatchObject({
      emailVerificationCode: '123456',
      whatsappVerificationCode: '654321',
    });
    expect(registerCall?.[1]).not.toHaveProperty('smsVerificationCode');
    expect(registerCall?.[1]).not.toHaveProperty('telegramVerificationCode');
    expect(screen.getByTestId('sign-up-success-summary')).toHaveTextContent(
      'Verified: Email, WhatsApp'
    );
  });

  it('validates selected channels and codes in the Verify now dialog before verifying', async () => {
    render(<ClinicianOnboarding />);
    await goToChannelsStep();
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-now'));
    await screen.findByTestId('sign-up-channels-panel');

    fireEvent.click(screen.getByTestId('sign-up-channel-email'));
    fireEvent.click(screen.getByTestId('sign-up-verify-submit'));

    expect(screen.getByTestId('sign-up-verification-channels-error')).toHaveTextContent(
      'Select at least one channel to verify'
    );
    expect(screen.getByTestId('sign-up-verify-error-summary')).toBeVisible();
    expect(identityApi.post).not.toHaveBeenCalledWith('/auth/signup/verify-otp', expect.anything());

    fireEvent.click(screen.getByTestId('sign-up-channel-email'));
    fireEvent.click(screen.getByTestId('sign-up-verify-submit'));
    expect(await screen.findByText('Enter the code sent via Email')).toBeVisible();
    expect(identityApi.post).not.toHaveBeenCalledWith('/auth/signup/verify-otp', expect.anything());

    fireEvent.change(screen.getByTestId('sign-up-email-otp'), {
      target: { value: '12' },
    });
    fireEvent.click(screen.getByTestId('sign-up-verify-submit'));
    expect(await screen.findByText('Enter a valid verification code')).toBeVisible();
  });

  it('keeps the dialog open and shows an error when code verification fails', async () => {
    const mocked = vi.mocked(identityApi.post);
    installIdentityApiMock();
    const baseImplementation = mocked.getMockImplementation();
    mocked.mockImplementation((async (url: string, body?: Record<string, unknown>) => {
      if (url === '/auth/signup/verify-otp') {
        const error = Object.assign(new Error('Invalid verification code.'), {
          response: { data: { message: 'Invalid verification code.' } },
        });
        return Promise.reject(error);
      }
      return baseImplementation
        ? (baseImplementation as (url: string, body?: Record<string, unknown>) => unknown)(
            url,
            body
          )
        : TOKEN_RESPONSE;
    }) as never);

    render(<ClinicianOnboarding />);
    await goToChannelsStep();
    await submitWithVerifyNow({ codes: { email: '123456' } });
    fireEvent.click(screen.getByTestId('sign-up-verify-submit'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-verify-error-summary')).toHaveTextContent(
        'Please verify your Email code before submitting.'
      )
    );
    expect(screen.getByText('Invalid verification code.')).toBeVisible();
    expect(screen.getByTestId('sign-up-verify-dialog')).toBeVisible();
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Communication Channels');
    expect(identityApi.post).not.toHaveBeenCalledWith('/auth/register', expect.anything());
  });

  it('shows an error when requesting a verification code fails', async () => {
    const mocked = vi.mocked(identityApi.post);
    installIdentityApiMock();
    const baseImplementation = mocked.getMockImplementation();
    mocked.mockImplementation((async (url: string, body?: Record<string, unknown>) => {
      if (url === '/auth/signup/request-otp') {
        const error = Object.assign(new Error('Could not send verification code.'), {
          response: { data: { message: 'Could not send verification code.' } },
        });
        return Promise.reject(error);
      }
      return baseImplementation
        ? (baseImplementation as (url: string, body?: Record<string, unknown>) => unknown)(
            url,
            body
          )
        : TOKEN_RESPONSE;
    }) as never);

    render(<ClinicianOnboarding />);
    await goToChannelsStep();
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-now'));
    await screen.findByTestId('sign-up-channels-panel');
    fireEvent.click(screen.getByTestId('sign-up-send-email-otp'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-email-otp-send-error')).toHaveTextContent(
        'Could not send verification code.'
      )
    );
  });

  it('saves progress to localStorage and restores it on remount', async () => {
    const { unmount } = render(<ClinicianOnboarding />);
    fillAccountBasics();
    fireEvent.click(screen.getByTestId('sign-up-save'));

    expect(screen.getByTestId('sign-up-save-message')).toHaveTextContent('Draft saved');
    const stored = window.localStorage.getItem('myaiha_clinician_signup_draft');
    expect(stored).toContain('amaka@example.com');

    unmount();
    render(<ClinicianOnboarding />);
    expect(screen.getByTestId('sign-up-first-name')).toHaveValue('Amaka');
    expect(screen.getByTestId('sign-up-last-name')).toHaveValue('Okafor');
    expect(screen.getByTestId('sign-up-email')).toHaveValue('amaka@example.com');
  });

  it('normalizes legacy saved drafts with fullName, legacy certificates and legacy phone verification fields', async () => {
    window.localStorage.setItem(
      'myaiha_clinician_signup_draft',
      JSON.stringify({
        fullName: 'Dr Amaka Okafor',
        email: 'amaka@example.com',
        phone: '08031234567',
        password: 'supersecret1',
        confirmPassword: 'supersecret1',
        agreeTerms: true,
        emailVerificationCode: '123456',
        phoneVerificationChannel: 'whatsapp',
        phoneVerificationCode: '654321',
        qualification: 'mbbs',
        qualificationInstitution: 'University of Lagos',
        licenceNumber: 'MDCN-123456',
        certificates: [
          {
            id: 'legacy-1',
            certificateType: 'bsc',
            issuingCountry: 'NG',
            institution: 'University of Lagos',
            speciality: 'Cardiology',
            yearsOfService: '5',
            yearOfCertification: '2018',
            name: 'old-certificate.pdf',
            size: 2048,
            type: 'application/pdf',
          },
        ],
      })
    );
    render(<ClinicianOnboarding />);
    expect(screen.getByTestId('sign-up-first-name')).toHaveValue('Dr');
    expect(screen.getByTestId('sign-up-last-name')).toHaveValue('Amaka Okafor');

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Certifications')
    );

    expect(screen.getByTestId('sign-up-certificate-card-0')).toBeInTheDocument();
    expect(screen.getByText('old-certificate.pdf')).toBeVisible();
    expect(screen.getByTestId('sign-up-certificate-qualification-0')).toHaveValue('MBBS');
    expect(screen.getByTestId('sign-up-certificate-institution-0')).toHaveValue(
      'University of Lagos'
    );
    expect(screen.getByTestId('sign-up-certificate-licence-0')).toHaveValue('MDCN-123456');
    expect(screen.getByTestId('sign-up-specialty')).toHaveValue('Cardiology');
    expect(screen.getByTestId('sign-up-years-experience')).toHaveValue('5');
  });

  it('navigates back to a completed step from the sidebar', async () => {
    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');

    fireEvent.click(screen.getByTestId('sign-up-step-0'));
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Identity');
    expect(screen.getByTestId('sign-up-first-name')).toHaveValue('Amaka');
    expect(screen.getByTestId('sign-up-last-name')).toHaveValue('Okafor');
  });

  it('shows certificate-country facility sections, searches concepts facilities and adds manual facilities', async () => {
    vi.mocked(searchSignupFacilities).mockImplementation(async (params) => {
      if (params.query === 'Grace') {
        return [
          {
            id: 'facility-1',
            name: 'Grace Medical Centre',
            type: 'hospital',
            country: 'Nigeria',
            state: 'Lagos',
            source: 'concepts',
            externalId: '1',
          },
          {
            id: 'pharmacy-2',
            name: 'HealthPlus Pharmacy',
            type: 'pharmacy',
            country: 'Nigeria',
            state: 'Lagos',
            source: 'concepts',
            externalId: '2',
          },
        ];
      }
      return [];
    });

    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');
    await fillCredentialsStep();
    await continueTo('Locality & Physical care Teams');

    expect(screen.getByTestId('sign-up-affiliation-notice')).toHaveTextContent(
      'We can affiliate you with a healthcare provider in your location.'
    );
    expect(screen.getByTestId('sign-up-facility-section-NG')).toBeVisible();
    expect(screen.queryByTestId('sign-up-countries-practice')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sign-up-countries-residence')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sign-up-countries-licence')).not.toBeInTheDocument();

    await selectOption('sign-up-facility-search-state-NG', 'Lagos');
    fireEvent.change(screen.getByTestId('sign-up-facility-search-input-NG'), {
      target: { value: 'Grace' },
    });
    fireEvent.click(screen.getByTestId('sign-up-facility-search-button-NG'));
    expect(await screen.findByText('Grace Medical Centre')).toBeVisible();
    expect(screen.getByText('HealthPlus Pharmacy')).toBeVisible();
    expect(searchSignupFacilities).toHaveBeenCalledWith({
      query: 'Grace',
      countryCode: 'NG',
      stateCode: '124',
    });

    fireEvent.click(screen.getByTestId('sign-up-facility-result-add-NG-0'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facility-0')).toHaveTextContent(
        'Grace Medical Centre'
      )
    );

    fireEvent.click(screen.getByTestId('sign-up-manual-facility-toggle-NG'));
    expect(screen.getByTestId('sign-up-manual-facility-country-NG')).toHaveValue('Nigeria');
    fireEvent.change(screen.getByTestId('sign-up-manual-facility-name-NG'), {
      target: { value: 'Lagos Telehealth Clinic' },
    });

    fireEvent.click(screen.getByTestId('sign-up-manual-facility-add-NG'));
    expect(screen.getByTestId('sign-up-manual-facility-error-NG')).toHaveTextContent(
      'Select the state or province.'
    );

    await selectOption('sign-up-manual-facility-state-NG', 'Lagos');
    fireEvent.change(screen.getByTestId('sign-up-manual-facility-address-NG'), {
      target: { value: 'Plot 12 Victoria Island' },
    });
    fireEvent.click(screen.getByTestId('sign-up-manual-facility-add-NG'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facility-1')).toHaveTextContent(
        'Lagos Telehealth Clinic'
      )
    );
    expect(screen.getByTestId('sign-up-selected-facility-1')).toHaveTextContent('Lagos · Nigeria');

    fireEvent.click(screen.getByTestId('sign-up-remove-facility-0'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facilities')).not.toHaveTextContent(
        'Grace Medical Centre'
      )
    );
  });

  it('shows languages spoken, tribe and religion fields in the Partners step', async () => {
    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');
    await fillCredentialsStep();
    await continueTo('Locality & Physical care Teams');

    expect(screen.getByTestId('sign-up-demographics-panel')).toBeVisible();
    expect(screen.getByText('Languages spoken')).toBeVisible();
    expect(screen.getByTestId('sign-up-languages-spoken')).toBeVisible();
    fireEvent.change(screen.getByTestId('sign-up-tribe'), { target: { value: 'Yoruba' } });
    expect(screen.getByTestId('sign-up-tribe')).toHaveValue('Yoruba');
    await selectOption('sign-up-religion', 'Christianity');
    expect(screen.getByTestId('sign-up-religion')).toHaveValue('Christianity');
  });

  it('shows a facility section per certificate issuing country and banks follow the selected country', async () => {
    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');
    await fillCredentialsStep();
    await fillSecondCertificate('United Kingdom');
    await continueTo('Locality & Physical care Teams');

    expect(screen.getByTestId('sign-up-facility-section-NG')).toBeVisible();
    expect(screen.getByTestId('sign-up-facility-section-GB')).toBeVisible();
    expect(screen.getByTestId('sign-up-facility-directory-note-GB')).toHaveTextContent(
      'The facility directory is currently available for Nigeria.'
    );

    fireEvent.click(screen.getByTestId('sign-up-manual-facility-toggle-GB'));
    expect(screen.getByTestId('sign-up-manual-facility-country-GB')).toHaveValue('United Kingdom');
    fireEvent.change(screen.getByTestId('sign-up-manual-facility-name-GB'), {
      target: { value: 'Harley Street Clinic' },
    });
    await selectOption('sign-up-manual-facility-state-GB', 'England');
    fireEvent.click(screen.getByTestId('sign-up-manual-facility-add-GB'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facility-0')).toHaveTextContent(
        'Harley Street Clinic'
      )
    );
    expect(screen.getByTestId('sign-up-selected-facility-0')).toHaveTextContent(
      'England · United Kingdom'
    );

    await continueTo('Schedule & Duty');
    await continueTo('Engagement Options');
    await continueTo('Payment');

    expect(screen.queryByTestId('sign-up-payout-palmpay')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sign-up-palmpay-phone')).not.toBeInTheDocument();
    await selectOption('sign-up-bank-country', 'United Kingdom');
    fireEvent.click(screen.getByTestId('sign-up-bank-name'));
    expect(await screen.findByRole('option', { name: 'Barclays' })).toBeVisible();
  }, 15000);
  it('submits the account and clinician profile then shows the success summary and clears draft tokens', async () => {
    vi.mocked(searchSignupFacilities).mockImplementation(async (params) => {
      if (params.query === 'Grace') {
        return [
          {
            id: 'facility-1',
            name: 'Grace Medical Centre',
            type: 'hospital',
            country: 'Nigeria',
            state: 'Lagos',
            source: 'concepts',
            externalId: '1',
          },
        ];
      }
      return [];
    });

    render(<ClinicianOnboarding />);
    vi.mocked(uploadSignupDisplayPicture).mockResolvedValueOnce(
      'https://cdn.example.com/amaka.png'
    );
    const displayPicture = new File(['image'], 'amaka.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('sign-up-display-picture-input'), {
      target: { files: [displayPicture] },
    });
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-display-picture-preview')).toHaveAttribute(
        'src',
        'https://cdn.example.com/amaka.png'
      )
    );
    fillAccountBasics();
    await continueTo('Certifications');
    await fillCredentialsStep();
    await continueTo('Locality & Physical care Teams');

    fireEvent.change(screen.getByTestId('sign-up-facility-search-input-NG'), {
      target: { value: 'Grace' },
    });
    fireEvent.click(screen.getByTestId('sign-up-facility-search-button-NG'));
    await screen.findByText('Grace Medical Centre');
    fireEvent.click(screen.getByTestId('sign-up-facility-result-add-NG-0'));

    fireEvent.click(screen.getByTestId('sign-up-manual-facility-toggle-NG'));
    fireEvent.change(screen.getByTestId('sign-up-manual-facility-name-NG'), {
      target: { value: 'Lagos Telehealth Clinic' },
    });
    await selectOption('sign-up-manual-facility-state-NG', 'Lagos');
    fireEvent.click(screen.getByTestId('sign-up-manual-facility-add-NG'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facility-1')).toHaveTextContent(
        'Lagos Telehealth Clinic'
      )
    );

    await continueTo('Schedule & Duty');
    await continueTo('Engagement Options');
    await continueTo('Payment');
    await fillPaymentStep();

    const appointmentCard = screen.getByTestId('sign-up-payment-frequency-per_appointment');
    const appointmentRadio = appointmentCard.querySelector(
      'input[type="radio"]'
    ) as HTMLInputElement;
    fireEvent.click(appointmentRadio);
    expect(appointmentRadio).toBeChecked();

    const freeSwitch = screen.getByTestId('sign-up-free-consultation');
    expect(freeSwitch).not.toBeChecked();
    fireEvent.click(freeSwitch);
    expect(freeSwitch).toBeChecked();

    await continueTo('Communication Channels');
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-later'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-success-title')).toHaveTextContent('Application submitted')
    );

    const summary = screen.getByTestId('sign-up-success-summary');
    expect(summary).toHaveTextContent('Nigeria');
    expect(summary).toHaveTextContent('1 added · BSc');
    expect(summary).toHaveTextContent('Specialty');
    expect(summary).toHaveTextContent('Cardiology');
    expect(summary).toHaveTextContent('Professional experience');
    expect(summary).toHaveTextContent('5 years');
    expect(summary).toHaveTextContent('Grace Medical Centre, Lagos Telehealth Clinic');
    expect(summary).toHaveTextContent('Per Appointment');
    expect(summary).toHaveTextContent('Free initial consultation');

    expect(emrApi.put).toHaveBeenCalledTimes(1);
    const [path, payload] = vi.mocked(emrApi.put).mock.calls[0] as [string, Record<string, any>];
    expect(path).toBe('/staff/me');
    expect(payload).toMatchObject({
      firstName: 'Amaka',
      lastName: 'Okafor',
      email: 'amaka@example.com',
      phone: '08031234567',
      qualification: 'BSc',
      qualificationInstitution: 'University of Lagos',
      licenceNumber: 'MDCN-123456',
      speciality: 'Cardiology',
      professionalLevel: 'Officer',
      yearFromQualification: 2015,
      yearFromActiveExperience: new Date().getFullYear() - 5,
      countriesOfPractice: ['Nigeria'],
      countriesOfResidence: ['Nigeria'],
      countriesOfLicence: ['Nigeria'],
      offersFreeInitialConsultation: true,
      paymentFrequency: 'per_appointment',
      consultationFee: 5000,
      payoutMethod: 'bank',
      bankCountry: 'Nigeria',
      bankName: 'Access Bank',
      bankAccountNumber: '0123456789',
      cv: {
        fileName: 'amaka-cv.pdf',
        fileType: 'application/pdf',
      },
    });
    expect(payload).not.toHaveProperty('issuingAuthority');
    expect(payload).not.toHaveProperty('otherAuthority');
    expect(payload).not.toHaveProperty('billingPlan');
    expect(payload).not.toHaveProperty('billingCycle');
    expect(payload).not.toHaveProperty('palmPayPhone');
    expect(payload.certifications).toHaveLength(1);
    expect(payload.certifications[0]).toMatchObject({
      name: 'BSc',
      qualification: 'BSc',
      type: 'bsc',
      institution: 'University of Lagos',
      issuingCountry: 'Nigeria',
      issuingCountryCode: 'NG',
      licenceNumber: 'MDCN-123456',
    });
    expect(payload.certifications[0]).not.toHaveProperty('speciality');
    expect(payload.certifications[0]).not.toHaveProperty('yearsOfService');
    expect(payload.facilities).toHaveLength(2);
    expect(payload.facilities[0]).toMatchObject({
      name: 'Grace Medical Centre',
      type: 'hospital',
      country: 'Nigeria',
      state: 'Lagos',
      source: 'concepts',
      externalId: '1',
    });
    expect(payload.facilities[1]).toMatchObject({
      name: 'Lagos Telehealth Clinic',
      type: 'clinic',
      country: 'Nigeria',
      state: 'Lagos',
      source: 'manual',
    });

    const registerCall = vi
      .mocked(identityApi.post)
      .mock.calls.find(([url]) => url === '/auth/register');
    expect(registerCall?.[1]).toMatchObject({
      pictureUrl: 'https://cdn.example.com/amaka.png',
    });

    expect(window.localStorage.getItem('myaiha_clinician_signup_draft')).toBeNull();
    expect(window.localStorage.getItem('rxsoft_admin_access_token')).toBeNull();
  });

  it('shows an API error and stays on the form when submission fails', async () => {
    window.localStorage.setItem('myaiha_clinician_signup_draft', JSON.stringify(validDraft()));
    vi.mocked(emrApi.put).mockRejectedValueOnce({
      response: { data: { message: 'Validation failed' } },
    });

    render(<ClinicianOnboarding />);

    await continueTo('Certifications');
    await continueTo('Locality & Physical care Teams');
    await continueTo('Schedule & Duty');
    await continueTo('Engagement Options');
    await continueTo('Payment');
    await continueTo('Communication Channels');
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-later'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-error-summary')).toHaveTextContent(
        'Could not submit your application: Validation failed'
      )
    );
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Communication Channels');
    expect(screen.queryByTestId('sign-up-success-title')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('rxsoft_admin_access_token')).toBeNull();
  });

  it('validates the payment step including payment frequency and consultation fee', async () => {
    window.localStorage.setItem(
      'myaiha_clinician_signup_draft',
      JSON.stringify({
        ...validDraft(),
        accountName: '',
        bankName: '',
        accountNumber: '',
        consultationFee: '',
      })
    );
    render(<ClinicianOnboarding />);
    await continueTo('Certifications');
    await continueTo('Locality & Physical care Teams');
    await continueTo('Schedule & Duty');
    await continueTo('Engagement Options');
    await continueTo('Payment');

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    expect(screen.getByText('Enter the account holder name')).toBeVisible();
    expect(screen.getByText('Select your bank')).toBeVisible();
    expect(screen.getByText('Enter your account number')).toBeVisible();
    expect(screen.getByText('Enter your standard consultation fee')).toBeVisible();
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Payment');
  });

  it('puts email and phone first on the Identity tab and links to eHealthwares terms and privacy', () => {
    render(<ClinicianOnboarding />);

    const email = screen.getByTestId('sign-up-email');
    const phone = screen.getByTestId('sign-up-phone');
    const firstName = screen.getByTestId('sign-up-first-name');
    expect(
      email.compareDocumentPosition(firstName) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      phone.compareDocumentPosition(firstName) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute(
      'href',
      'https://ehealthwares.com/terms-of-service'
    );
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      'https://ehealthwares.com/privacy-policy'
    );
  });

  it('maps certifications to the clinician profession used for role assignment', () => {
    expect(professionForCertificates([{ qualification: 'Nigeria — MBBS' }])).toBe('Doctor');
    expect(professionForCertificates([{ qualification: 'Nigeria — RN' }])).toBe('Nurse');
    expect(professionForCertificates([{ qualification: 'Nigeria — PharmD' }])).toBe('Pharmacist');
    expect(professionForCertificates([{ qualification: 'BMLS' }])).toBe('Laboratory Technician');
    expect(professionForCertificates([{ qualification: 'BSc' }])).toBe('Other');
  });

  it('includes Afrikaans, Weekly and Monthly choices', () => {
    expect(LANGUAGE_SUGGESTIONS).toContain('Afrikaans');

    window.localStorage.setItem('myaiha_clinician_signup_draft', JSON.stringify(validDraft()));
    render(<ClinicianOnboarding />);
    return (async () => {
      await continueTo('Certifications');
      await continueTo('Locality & Physical care Teams');
      await continueTo('Schedule & Duty');
      await continueTo('Engagement Options');
      await continueTo('Payment');
      const weekly = screen.getByTestId('sign-up-payment-frequency-weekly');
      const monthly = screen.getByTestId('sign-up-payment-frequency-monthly');
      expect(weekly).toBeVisible();
      expect(monthly).toBeVisible();
      const monthlyRadio = monthly.querySelector('input[type="radio"]') as HTMLInputElement;
      fireEvent.click(monthlyRadio);
      expect(monthlyRadio).toBeChecked();
    })();
  });

  it('shows the Add certificate button below the certificate cards', async () => {
    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');
    fireEvent.click(screen.getByTestId('sign-up-add-certificate'));
    const card = await screen.findByTestId('sign-up-certificate-card-0');
    const button = screen.getByTestId('sign-up-add-certificate');
    expect(card.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('opens manual facility entry as a popup dialog', async () => {
    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Certifications');
    await fillCredentialsStep();
    await continueTo('Locality & Physical care Teams');
    fireEvent.click(screen.getByTestId('sign-up-manual-facility-toggle-NG'));
    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(screen.getByTestId('sign-up-manual-facility-panel-NG')).toBeVisible();
  });

  it('sends the certification-derived profession to identity and EMR', async () => {
    window.localStorage.setItem(
      'myaiha_clinician_signup_draft',
      JSON.stringify({
        ...validDraft(),
        certificates: [{ ...validCertificates()[0], qualification: 'Nigeria — MBBS' }],
      })
    );
    render(<ClinicianOnboarding />);
    await continueTo('Certifications');
    await continueTo('Locality & Physical care Teams');
    await continueTo('Schedule & Duty');
    await continueTo('Engagement Options');
    await continueTo('Payment');
    await continueTo('Communication Channels');
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-later'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-success-title')).toHaveTextContent('Application submitted')
    );
    const registerCall = vi
      .mocked(identityApi.post)
      .mock.calls.find(([url]) => url === '/auth/register');
    expect(registerCall?.[1]).toMatchObject({
      qualification: 'Nigeria — MBBS',
      clinicalProfession: 'Doctor',
      certifications: [expect.objectContaining({ qualification: 'Nigeria — MBBS' })],
    });
    const [, emrPayload] = vi.mocked(emrApi.put).mock.calls.at(-1) as [
      string,
      Record<string, unknown>,
    ];
    expect(emrPayload).toMatchObject({ clinicalProfession: 'Doctor', roleType: 'Doctor' });
  });

  it('renders the WhatsApp instruction as a link and places Send code below it', async () => {
    render(<ClinicianOnboarding />);
    await goToChannelsStep();
    await openVerifyDialog();
    fireEvent.click(screen.getByTestId('sign-up-verify-now'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-verify-dialog-title')).toHaveTextContent(
        'Communication Channels'
      )
    );
    const checkbox = screen.getByTestId('sign-up-channel-whatsapp') as HTMLInputElement;
    if (!checkbox.checked) {
      fireEvent.click(checkbox);
    }
    const link = screen.getByTestId('sign-up-whatsapp-send-code-link');
    const button = screen.getByTestId('sign-up-send-whatsapp-otp');
    expect(link.tagName).toBe('A');
    expect(
      screen.getByTestId('sign-up-whatsapp-hint').compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    fireEvent.click(link);
    await waitFor(() =>
      expect(identityApi.post).toHaveBeenCalledWith('/auth/signup/request-otp', {
        channel: 'whatsapp',
        phone: '08031234567',
        name: 'Amaka Okafor',
      })
    );
  });
});
