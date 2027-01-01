import { cleanup, fireEvent, render, screen, waitFor } from '@test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CareerApplicationEmailModal } from './email-modal';
import { buildCareerApplicationsConfig } from './schema';

const { get, post, notificationsShow } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  notificationsShow: vi.fn(),
}));

vi.mock('@/lib/rxsoft-api', () => ({
  rxsoftApi: { get, post },
}));

vi.mock('@mantine/notifications', () => ({
  notifications: { show: notificationsShow },
}));

const TEMPLATE = {
  templateCode: 'clinician_onboarding_programme',
  name: 'Clinician Onboarding Programme',
  subject: 'Clinician Onboarding Programme — January {{year}}',
  body: 'Dear {{recipientName}}, complete registration at {{signupUrl}}.',
  html: '<html><body><h1>Happy New Year {{year}}!</h1><p>Dear {{recipientName}},</p><p>Sign up: <a href="{{signupUrl}}">Complete registration</a></p></body></html>',
  channelCode: 'ZOHO_EHEALTHWARES_SMTP',
  channelLabel: 'Zoho eHealthWares SMTP Email',
  parameters: ['recipientName', 'year', 'signupUrl'],
  defaults: { year: 2027, signupUrl: 'https://app.ehealthwares.com/clinician-signup' },
};

const APPLICATION = {
  _id: 'app-1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  careerTitle: 'Clinician',
};

const CURRENT_YEAR = new Date().getFullYear();

function renderModal(onClose = vi.fn()) {
  return {
    onClose,
    ...render(<CareerApplicationEmailModal application={APPLICATION} onClose={onClose} />),
  };
}

describe('CareerApplicationEmailModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockResolvedValue({ data: TEMPLATE });
    post.mockResolvedValue({ data: { sent: 1 } });
  });

  afterEach(() => {
    cleanup();
  });

  it('prefills the applicant defaults and renders the email with its parameters', async () => {
    renderModal();

    await waitFor(() =>
      expect(screen.getByTestId('career-email-preview-subject')).toHaveTextContent(
        `Clinician Onboarding Programme — January ${CURRENT_YEAR}`
      )
    );
    expect(get).toHaveBeenCalledWith(
      '/ehealthwares/admin/career-applications/onboarding-email-template'
    );
    expect(screen.getByTestId('career-email-recipient')).toHaveValue('ada@example.com');
    expect(screen.getByTestId('career-email-recipient-name')).toHaveValue('Ada Lovelace');
    expect(screen.getByTestId('career-email-year')).toHaveValue(String(CURRENT_YEAR));
    expect(screen.getByTestId('career-email-signup-url')).toHaveValue(
      'https://app.ehealthwares.com/clinician-signup'
    );
    expect(screen.getByTestId('career-email-channel')).toHaveTextContent('ZOHO_EHEALTHWARES_SMTP');
    const frame = screen.getByTestId('career-email-preview-iframe');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toContain(`Happy New Year ${CURRENT_YEAR}!`);
    expect(frame.getAttribute('srcdoc')).toContain('Dear Ada Lovelace,');
    expect(frame.getAttribute('srcdoc')).toContain('https://app.ehealthwares.com/clinician-signup');
  });

  it('updates the rendered email when parameters change', async () => {
    renderModal();
    await waitFor(() => expect(screen.getByTestId('career-email-recipient-name')).toBeVisible());

    fireEvent.change(screen.getByTestId('career-email-recipient-name'), {
      target: { value: 'Ada Okafor' },
    });
    fireEvent.change(screen.getByTestId('career-email-year'), {
      target: { value: '2028' },
    });
    fireEvent.change(screen.getByTestId('career-email-signup-url'), {
      target: { value: 'https://app.ehealthwares.com/clinician-signup?invite=1' },
    });

    expect(await screen.findByTestId('career-email-preview-subject')).toHaveTextContent(
      'Clinician Onboarding Programme — January 2028'
    );
    const frame = screen.getByTestId('career-email-preview-iframe');
    expect(frame.getAttribute('srcdoc')).toContain('Happy New Year 2028!');
    expect(frame.getAttribute('srcdoc')).toContain('Dear Ada Okafor,');
    expect(frame.getAttribute('srcdoc')).toContain(
      'https://app.ehealthwares.com/clinician-signup?invite=1'
    );
  });

  it('shows visible validation and makes no request when parameters are invalid', async () => {
    renderModal();
    await waitFor(() => expect(screen.getByTestId('career-email-send')).toBeVisible());

    fireEvent.change(screen.getByTestId('career-email-recipient'), {
      target: { value: 'not-an-email' },
    });
    fireEvent.change(screen.getByTestId('career-email-recipient-name'), {
      target: { value: '   ' },
    });
    fireEvent.change(screen.getByTestId('career-email-year'), {
      target: { value: '20' },
    });
    fireEvent.change(screen.getByTestId('career-email-signup-url'), {
      target: { value: 'not-a-url' },
    });
    fireEvent.click(screen.getByTestId('career-email-send'));

    expect(screen.getByText('Enter a valid email address')).toBeVisible();
    expect(screen.getByText('Enter the recipient name')).toBeVisible();
    expect(screen.getByText('Enter a valid 4-digit year')).toBeVisible();
    expect(screen.getByText('Enter a valid sign-up URL')).toBeVisible();
    expect(screen.getByTestId('career-email-validation-summary')).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });

  it('sends the edited parameters through the career application endpoint', async () => {
    const { onClose } = renderModal();
    await waitFor(() => expect(screen.getByTestId('career-email-send')).toBeVisible());

    fireEvent.change(screen.getByTestId('career-email-year'), {
      target: { value: '2028' },
    });
    fireEvent.click(screen.getByTestId('career-email-send'));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        '/ehealthwares/admin/career-applications/app-1/send-onboarding-email',
        {
          recipientEmail: 'ada@example.com',
          recipientName: 'Ada Lovelace',
          year: 2028,
          signupUrl: 'https://app.ehealthwares.com/clinician-signup',
        }
      )
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(notificationsShow).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'green',
        message: 'Onboarding email sent to ada@example.com.',
      })
    );
  });

  it('shows the server error and stays open when sending fails', async () => {
    post.mockRejectedValueOnce(new Error('Zoho channel disabled'));
    const { onClose } = renderModal();
    await waitFor(() => expect(screen.getByTestId('career-email-send')).toBeVisible());

    fireEvent.click(screen.getByTestId('career-email-send'));

    await waitFor(() =>
      expect(screen.getByTestId('career-email-error')).toHaveTextContent('Zoho channel disabled')
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('exposes an inline row action for sending the onboarding email', () => {
    const onSend = vi.fn();
    const config = buildCareerApplicationsConfig({ onSendOnboardingEmail: onSend });
    expect(config.rowActionsInline).toBe(true);
    expect(config.rowActions?.[0]).toMatchObject({
      id: 'send-onboarding-email',
      label: 'Send onboarding email',
    });
    config.rowActions?.[0].onClick?.(APPLICATION);
    expect(onSend).toHaveBeenCalledWith(APPLICATION);
  });
});
