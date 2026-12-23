import { fireEvent, render, screen, waitFor } from '@test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { ClinicianOnboarding } from './clinician-onboarding';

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

async function goToCredentialsStep() {
  fillAccountBasics();
  fireEvent.click(screen.getByTestId('sign-up-continue'));
  await waitFor(() =>
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Professional Credentials')
  );
}

describe('ClinicianOnboarding', () => {
  beforeEach(() => {
    window.localStorage.clear();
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

  it('advances to Professional Credentials and validates credentials', async () => {
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    expect(screen.getByText('Please enter your medical qualification(s)')).toBeVisible();
    expect(screen.getByText('Please enter your professional licence number')).toBeVisible();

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
    expect(screen.getByText('mdcn-certificate.pdf')).toBeVisible();

    fireEvent.click(screen.getByTestId('sign-up-continue'));
    await waitFor(() =>
      expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Location & Facilities')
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

  it('navigates back to a completed step from the sidebar', async () => {
    render(<ClinicianOnboarding />);
    await goToCredentialsStep();

    fireEvent.click(screen.getByTestId('sign-up-step-0'));
    expect(screen.getByTestId('sign-up-step-title')).toHaveTextContent('Account Basics');
    expect(screen.getByTestId('sign-up-full-name')).toHaveValue('Dr Amaka Okafor');
  });
});
