import { fireEvent, render, screen, userEvent, waitFor } from '@test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emrApi } from '@/lib/emr-api';
import { identityApi } from '@/lib/identity-api';
import { ClinicianOnboarding } from './clinician-onboarding';
import { createDefaultClinicianData } from './clinician-signup-types';
import { searchSignupFacilities } from './concepts-client';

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

function fillAccountBasics() {
  fireEvent.change(screen.getByTestId('sign-up-full-name'), {
    target: { value: 'Dr Amaka Okafor' },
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

async function selectMultiOptions(testId: string, optionNames: string[]) {
  const user = userEvent.setup();
  await user.click(screen.getByTestId(testId));
  for (const name of optionNames) {
    await user.click(await screen.findByRole('option', { name }));
  }
  await user.keyboard('{Escape}');
}

async function goToCredentialsStep() {
  fillAccountBasics();
  await continueTo('Professional Credentials');
}

async function fillCredentialsStep() {
  fireEvent.change(screen.getByTestId('sign-up-qualification'), {
    target: { value: 'MBBS, FMCP' },
  });
  fireEvent.change(screen.getByTestId('sign-up-licence'), {
    target: { value: 'MDCN-123456' },
  });

  const certificate = new File(['certificate'], 'mdcn-certificate.pdf', {
    type: 'application/pdf',
  });
  fireEvent.change(screen.getByTestId('sign-up-certificates-input'), {
    target: { files: [certificate] },
  });
  await screen.findByText('mdcn-certificate.pdf');

  await selectOption('sign-up-certificate-type-0', 'BSc');
  fireEvent.change(screen.getByTestId('sign-up-certificate-speciality-0'), {
    target: { value: 'Cardiology' },
  });
  fireEvent.change(screen.getByTestId('sign-up-certificate-years-0'), {
    target: { value: '5' },
  });
  fireEvent.change(screen.getByTestId('sign-up-certificate-year-0'), {
    target: { value: '2018' },
  });
}

async function fillLocationStep() {
  await selectMultiOptions('sign-up-countries-practice', ['Nigeria', 'United Kingdom']);
  await selectMultiOptions('sign-up-countries-residence', ['Nigeria']);
  await selectMultiOptions('sign-up-countries-licence', ['Nigeria', 'United Kingdom']);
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

function validDraft() {
  return {
    ...createDefaultClinicianData(),
    fullName: 'Dr Amaka Okafor',
    email: 'amaka@example.com',
    phone: '08031234567',
    password: 'supersecret1',
    confirmPassword: 'supersecret1',
    agreeTerms: true,
    qualification: 'MBBS, FMCP',
    licenceNumber: 'MDCN-123456',
    certificates: [
      {
        id: 'cert-1',
        certificateType: 'bsc',
        speciality: 'Cardiology',
        yearsOfService: '5',
        yearOfCertification: '2018',
        fileName: 'cert.pdf',
        fileSize: 1200,
        fileType: 'application/pdf',
      },
    ],
    countriesOfPractice: ['NG'],
    countriesOfResidence: ['NG'],
    countriesOfLicence: ['NG'],
    accountName: 'Amaka Okafor',
    bankName: 'Access Bank',
    accountNumber: '0123456789',
    offersFreeInitialConsultation: true,
  };
}

describe('ClinicianOnboarding', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(identityApi.post).mockReset();
    vi.mocked(emrApi.put).mockReset();
    vi.mocked(searchSignupFacilities).mockReset();
    vi.mocked(identityApi.post).mockResolvedValue({
      data: { accessToken: 'access-token', refreshToken: 'refresh-token' },
    } as never);
    vi.mocked(emrApi.put).mockResolvedValue({ data: {} } as never);
    vi.mocked(searchSignupFacilities).mockResolvedValue([]);
  });

  it('starts on Account Basics and blocks advancing with visible validation errors', async () => {
    render(<ClinicianOnboarding />);

    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Account Basics');
    expect(screen.getByText('Step 1 of 7')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sign-up-continue'));

    expect(screen.getByTestId('sign-up-error-summary')).toBeVisible();
    expect(screen.getByText('Please enter your full name')).toBeVisible();
    expect(screen.getByText('Please enter your email')).toBeVisible();
    expect(screen.getByText('Please enter a password')).toBeVisible();
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Account Basics');
  });

  it('validates email and password mismatch on Account Basics', () => {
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

  it('validates credentials and certificate details before advancing', async () => {
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    expect(screen.getByText('Please enter your medical qualification(s)')).toBeVisible();
    expect(screen.getByText('Please enter your professional licence number')).toBeVisible();
    expect(screen.getByTestId('sign-up-certificates-validation-error')).toHaveTextContent(
      'Add at least one certificate with its details'
    );

    fireEvent.change(screen.getByTestId('sign-up-qualification'), {
      target: { value: 'MBBS, FMCP' },
    });
    fireEvent.change(screen.getByTestId('sign-up-licence'), {
      target: { value: 'MDCN-123456' },
    });

    const certificate = new File(['certificate'], 'mdcn-certificate.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(screen.getByTestId('sign-up-certificates-input'), {
      target: { files: [certificate] },
    });
    expect(await screen.findByText('mdcn-certificate.pdf')).toBeVisible();

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    expect(screen.getByText('Select the certificate type')).toBeVisible();
    expect(screen.getByText('Enter your speciality')).toBeVisible();
    expect(screen.getByText('Enter your years of service')).toBeVisible();
    expect(screen.getByText('Enter the year of certification')).toBeVisible();

    await selectOption('sign-up-certificate-type-0', 'BSc');
    fireEvent.change(screen.getByTestId('sign-up-certificate-speciality-0'), {
      target: { value: 'Cardiology' },
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-years-0'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-year-0'), {
      target: { value: '2018' },
    });

    await continueTo('Location & Facilities');
  });

  it('supports adding multiple certificates and removing one', async () => {
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();
    await fillCredentialsStep();

    fireEvent.click(screen.getByTestId('sign-up-add-certificate'));
    expect(await screen.findByTestId('sign-up-certificate-card-1')).toBeInTheDocument();

    await selectOption('sign-up-certificate-type-1', 'Masters');
    fireEvent.change(screen.getByTestId('sign-up-certificate-speciality-1'), {
      target: { value: 'Internal Medicine' },
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-years-1'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-year-1'), {
      target: { value: '2021' },
    });
    const secondFile = new File(['masters'], 'masters-certificate.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-file-1'), {
      target: { files: [secondFile] },
    });
    expect(await screen.findByText('masters-certificate.pdf')).toBeVisible();
    expect(screen.getByTestId('sign-up-certificate-card-0')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sign-up-remove-certificate-0'));
    await waitFor(() =>
      expect(screen.queryByTestId('sign-up-certificate-card-1')).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('sign-up-certificate-card-0')).toHaveTextContent(
      'masters-certificate.pdf'
    );
  });

  it('rejects unsupported certificate files', async () => {
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();

    const executable = new File(['bad'], 'virus.exe', { type: 'application/x-msdownload' });
    fireEvent.change(screen.getByTestId('sign-up-certificates-input'), {
      target: { files: [executable] },
    });

    expect(screen.getByTestId('sign-up-certificates-error')).toHaveTextContent(
      'Only PDF, JPG or PNG files up to 10 MB are allowed.'
    );
    expect(screen.queryByText('virus.exe')).not.toBeInTheDocument();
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
    expect(screen.getByTestId('sign-up-full-name')).toHaveValue('Dr Amaka Okafor');
    expect(screen.getByTestId('sign-up-email')).toHaveValue('amaka@example.com');
  });

  it('normalizes legacy saved drafts', async () => {
    window.localStorage.setItem(
      'myaiha_clinician_signup_draft',
      JSON.stringify({
        fullName: 'Dr Amaka Okafor',
        certificates: [
          {
            id: 'legacy-1',
            name: 'old-certificate.pdf',
            size: 2048,
            type: 'application/pdf',
          },
        ],
      })
    );
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();

    expect(screen.getByTestId('sign-up-certificate-card-0')).toBeInTheDocument();
    expect(screen.getByText('old-certificate.pdf')).toBeVisible();
  });

  it('navigates back to a completed step from the sidebar', async () => {
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();

    fireEvent.click(screen.getByTestId('sign-up-step-0'));
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Account Basics');
    expect(screen.getByTestId('sign-up-full-name')).toHaveValue('Dr Amaka Okafor');
  });

  it('supports multi-country selection, concepts facility search and manual facility entry', async () => {
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();
    await fillCredentialsStep();
    await continueTo('Location & Facilities');

    expect(screen.getByTestId('sign-up-affiliation-notice')).toHaveTextContent(
      'We can affiliate you with a healthcare provider in your location.'
    );

    await fillLocationStep();

    vi.mocked(searchSignupFacilities).mockResolvedValueOnce([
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
    ]);

    await selectOption('sign-up-facility-search-state', 'Lagos');
    fireEvent.change(screen.getByTestId('sign-up-facility-search-input'), {
      target: { value: 'Grace' },
    });
    fireEvent.click(screen.getByTestId('sign-up-facility-search-button'));
    expect(await screen.findByText('Grace Medical Centre')).toBeVisible();
    expect(screen.getByText('HealthPlus Pharmacy')).toBeVisible();
    expect(searchSignupFacilities).toHaveBeenCalledWith({
      query: 'Grace',
      countryCode: 'NG',
      stateCode: '124',
    });

    fireEvent.click(screen.getByTestId('sign-up-facility-result-add-0'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facility-0')).toHaveTextContent(
        'Grace Medical Centre'
      )
    );

    const user = userEvent.setup();
    fireEvent.click(screen.getByTestId('sign-up-manual-facility-toggle'));
    fireEvent.change(screen.getByTestId('sign-up-manual-facility-name'), {
      target: { value: 'Kampala Clinic' },
    });
    await user.click(screen.getByTestId('sign-up-manual-facility-country'));
    await user.click(await screen.findByRole('option', { name: 'Uganda' }));

    fireEvent.click(screen.getByTestId('sign-up-manual-facility-add'));
    expect(screen.getByTestId('sign-up-manual-facility-error')).toHaveTextContent(
      'Select the state or province.'
    );

    await user.click(screen.getByTestId('sign-up-manual-facility-state'));
    await user.click(await screen.findByRole('option', { name: 'Central' }));
    fireEvent.change(screen.getByTestId('sign-up-manual-facility-address'), {
      target: { value: 'Plot 12 Kampala Road' },
    });
    fireEvent.click(screen.getByTestId('sign-up-manual-facility-add'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facility-1')).toHaveTextContent('Kampala Clinic')
    );
    expect(screen.getByTestId('sign-up-selected-facility-1')).toHaveTextContent('Central · Uganda');

    fireEvent.click(screen.getByTestId('sign-up-remove-facility-0'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facilities')).not.toHaveTextContent(
        'Grace Medical Centre'
      )
    );
  });

  it('submits the account and clinician profile then shows the success summary', async () => {
    vi.mocked(searchSignupFacilities).mockResolvedValueOnce([
      {
        id: 'facility-1',
        name: 'Grace Medical Centre',
        type: 'hospital',
        country: 'Nigeria',
        state: 'Lagos',
        source: 'concepts',
        externalId: '1',
      },
    ]);

    render(<ClinicianOnboarding />);
    fillAccountBasics();
    await continueTo('Professional Credentials');
    await fillCredentialsStep();

    fireEvent.click(screen.getByTestId('sign-up-add-certificate'));
    await selectOption('sign-up-certificate-type-1', 'Masters');
    fireEvent.change(screen.getByTestId('sign-up-certificate-speciality-1'), {
      target: { value: 'Internal Medicine' },
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-years-1'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByTestId('sign-up-certificate-year-1'), {
      target: { value: '2021' },
    });

    await continueTo('Location & Facilities');
    await fillLocationStep();

    fireEvent.change(screen.getByTestId('sign-up-facility-search-input'), {
      target: { value: 'Grace' },
    });
    fireEvent.click(screen.getByTestId('sign-up-facility-search-button'));
    await screen.findByText('Grace Medical Centre');
    fireEvent.click(screen.getByTestId('sign-up-facility-result-add-0'));

    fireEvent.click(screen.getByTestId('sign-up-manual-facility-toggle'));
    fireEvent.change(screen.getByTestId('sign-up-manual-facility-name'), {
      target: { value: 'Lagos Telehealth Clinic' },
    });
    await selectOption('sign-up-manual-facility-state', 'Lagos');
    fireEvent.click(screen.getByTestId('sign-up-manual-facility-add'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-selected-facility-1')).toHaveTextContent(
        'Lagos Telehealth Clinic'
      )
    );

    await continueTo('Schedule & Availability');
    await continueTo('Payment Details');
    await fillPaymentStep();
    await continueTo('Billing Plan');

    const freeSwitch = screen.getByTestId('sign-up-free-consultation');
    expect(freeSwitch).not.toBeChecked();
    fireEvent.click(freeSwitch);
    expect(freeSwitch).toBeChecked();

    await continueTo('Engagement Options');
    fireEvent.click(screen.getByTestId('sign-up-continue'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-success-title')).toHaveTextContent('Application submitted')
    );

    const summary = screen.getByTestId('sign-up-success-summary');
    expect(summary).toHaveTextContent('Nigeria, United Kingdom');
    expect(summary).toHaveTextContent('2 added');
    expect(summary).toHaveTextContent('Grace Medical Centre, Lagos Telehealth Clinic');
    expect(summary).toHaveTextContent('Free initial consultation');

    expect(identityApi.post).toHaveBeenCalledWith('/auth/register', {
      username: 'amaka@example.com',
      email: 'amaka@example.com',
      phone: '08031234567',
      password: 'supersecret1',
    });
    expect(emrApi.put).toHaveBeenCalledTimes(1);

    const [path, payload] = vi.mocked(emrApi.put).mock.calls[0] as [string, Record<string, any>];
    expect(path).toBe('/staff/me');
    expect(payload).toMatchObject({
      firstName: 'Dr',
      lastName: 'Amaka Okafor',
      email: 'amaka@example.com',
      phone: '08031234567',
      qualification: 'MBBS, FMCP',
      licenceNumber: 'MDCN-123456',
      issuingAuthority: 'mdcn',
      countriesOfPractice: ['Nigeria', 'United Kingdom'],
      countriesOfResidence: ['Nigeria'],
      countriesOfLicence: ['Nigeria', 'United Kingdom'],
      offersFreeInitialConsultation: true,
      billingPlan: 'professional',
      billingCycle: 'monthly',
      consultationFee: 5000,
      payoutMethod: 'bank',
      bankName: 'Access Bank',
      bankAccountNumber: '0123456789',
    });
    expect(payload.certifications).toHaveLength(2);
    expect(payload.certifications[0]).toMatchObject({
      name: 'BSc',
      type: 'bsc',
      speciality: 'Cardiology',
      yearsOfService: '5',
      yearOfCertification: '2018',
    });
    expect(payload.certifications[1]).toMatchObject({
      name: 'Masters',
      type: 'masters',
      speciality: 'Internal Medicine',
      yearsOfService: '3',
      yearOfCertification: '2021',
    });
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

    expect(window.localStorage.getItem('myaiha_clinician_signup_draft')).toBeNull();
    expect(window.localStorage.getItem('rxsoft_admin_access_token')).toBeNull();
  });

  it('shows an API error and stays on the form when submission fails', async () => {
    window.localStorage.setItem('myaiha_clinician_signup_draft', JSON.stringify(validDraft()));
    vi.mocked(emrApi.put).mockRejectedValueOnce({
      response: { data: { message: 'Validation failed' } },
    });

    render(<ClinicianOnboarding />);

    await continueTo('Professional Credentials');
    await continueTo('Location & Facilities');
    await continueTo('Schedule & Availability');
    await continueTo('Payment Details');
    await continueTo('Billing Plan');
    await continueTo('Engagement Options');
    fireEvent.click(screen.getByTestId('sign-up-continue'));

    await waitFor(() =>
      expect(screen.getByTestId('sign-up-error-summary')).toHaveTextContent(
        'Could not submit your application: Validation failed'
      )
    );
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Engagement Options');
    expect(screen.queryByTestId('sign-up-success-title')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('rxsoft_admin_access_token')).toBeNull();
  });
});
