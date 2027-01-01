import { Alert, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { renderTemplate } from '@/features/conversation/pages/notification-dispatches/preview';
import { getApiErrorMessage } from '@/lib/get-api-error-message';
import { rxsoftApi } from '@/lib/rxsoft-api';

export type CareerApplicationEmailTemplate = {
  templateCode: string;
  name: string;
  subject: string;
  body: string;
  html: string;
  channelCode: string;
  channelLabel: string;
  parameters: string[];
  defaults?: {
    year?: number;
    signupUrl?: string;
  };
};

type FormErrors = {
  recipientEmail?: string;
  recipientName?: string;
  year?: string;
  signupUrl?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_SIGNUP_URL = 'https://app.ehealthwares.com/clinician-signup';

function validateForm(values: {
  recipientEmail: string;
  recipientName: string;
  year: string;
  signupUrl: string;
}): FormErrors {
  const errors: FormErrors = {};
  const email = values.recipientEmail.trim();
  if (!email) {
    errors.recipientEmail = 'Enter the applicant email';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.recipientEmail = 'Enter a valid email address';
  }
  if (!values.recipientName.trim()) {
    errors.recipientName = 'Enter the recipient name';
  }
  const year = values.year.trim();
  if (!year) {
    errors.year = 'Enter the year';
  } else if (!/^\d{4}$/.test(year) || Number(year) < 2000 || Number(year) > 2100) {
    errors.year = 'Enter a valid 4-digit year';
  }
  const signupUrl = values.signupUrl.trim();
  if (!signupUrl) {
    errors.signupUrl = 'Enter the sign-up URL';
  } else {
    try {
      const parsed = new URL(signupUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.signupUrl = 'Enter a valid sign-up URL';
      }
    } catch {
      errors.signupUrl = 'Enter a valid sign-up URL';
    }
  }
  return errors;
}

function safeRender(source: string, context: Record<string, unknown>): string {
  try {
    return renderTemplate(source, context);
  } catch {
    return '';
  }
}

export function CareerApplicationEmailModal({
  application,
  onClose,
}: {
  application: Record<string, unknown> | null;
  onClose: () => void;
}) {
  const [template, setTemplate] = useState<CareerApplicationEmailTemplate | null>(null);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [year, setYear] = useState('');
  const [signupUrl, setSignupUrl] = useState(DEFAULT_SIGNUP_URL);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const applicationId = application ? String(application.id ?? application._id ?? '') : '';

  useEffect(() => {
    if (!application) {
      return;
    }
    setRecipientEmail(String(application.email ?? ''));
    setRecipientName(String(application.name ?? ''));
    setYear(String(new Date().getFullYear()));
    setSignupUrl(DEFAULT_SIGNUP_URL);
    setErrors({});
    setSubmitError(null);
    setSending(false);
  }, [application]);

  useEffect(() => {
    if (!application) {
      return;
    }
    let active = true;
    setTemplateLoading(true);
    setTemplateError(null);
    rxsoftApi
      .get<CareerApplicationEmailTemplate>(
        '/ehealthwares/admin/career-applications/onboarding-email-template'
      )
      .then((response) => {
        if (!active) {
          return;
        }
        const data = response.data;
        setTemplate(data);
        setYear((previous) => previous || String(data.defaults?.year ?? new Date().getFullYear()));
        setSignupUrl(
          (previous) => data.defaults?.signupUrl?.trim() || previous || DEFAULT_SIGNUP_URL
        );
      })
      .catch((error) => {
        if (active) {
          setTemplate(null);
          setTemplateError(getApiErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setTemplateLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [application, reloadKey]);

  const context = useMemo(
    () => ({
      recipientEmail: recipientEmail.trim(),
      recipientName: recipientName.trim(),
      year: year.trim(),
      signupUrl: signupUrl.trim(),
    }),
    [recipientEmail, recipientName, year, signupUrl]
  );

  const previewSubject = template ? safeRender(template.subject, context) : '';
  const previewHtml = template ? safeRender(template.html, context) : '';

  const clearFieldError = useCallback((field: keyof FormErrors) => {
    setErrors((previous) => {
      if (!previous[field]) {
        return previous;
      }
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setSubmitError(null);
  }, []);

  const errorsCount = Object.keys(errors).length;

  const handleSend = async () => {
    if (!application || !applicationId) {
      setSubmitError('Could not resolve the career application.');
      return;
    }
    if (!template) {
      setSubmitError('The onboarding email template is not available yet.');
      return;
    }
    const validation = validateForm({
      recipientEmail,
      recipientName,
      year,
      signupUrl,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setSubmitError(null);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setSending(true);
    try {
      await rxsoftApi.post(
        `/ehealthwares/admin/career-applications/${encodeURIComponent(
          applicationId
        )}/send-onboarding-email`,
        {
          recipientEmail: recipientEmail.trim(),
          recipientName: recipientName.trim(),
          year: Number(year.trim()),
          signupUrl: signupUrl.trim(),
        }
      );
      notifications.show({
        color: 'green',
        message: `Onboarding email sent to ${recipientEmail.trim()}.`,
      });
      onClose();
    } catch (error) {
      setSubmitError(getApiErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  if (!application) {
    return null;
  }

  const title = `Send onboarding email — ${String(
    application.careerTitle || application.name || 'Applicant'
  )}`;

  return (
    <Modal
      opened={Boolean(application)}
      onClose={onClose}
      title={title}
      size="xl"
      centered
      data-testid="career-email-modal"
    >
      <Stack gap="md" data-testid="career-email-modal-content">
        <Text size="sm" c="dimmed">
          Preview and edit the template parameters. The applicant receives the rendered email
          through the Zoho SMTP channel.
        </Text>

        {template && (
          <Group gap="xs" wrap="wrap">
            <Text size="xs" c="dimmed" data-testid="career-email-template-code">
              Template: {template.templateCode}
            </Text>
            <Text size="xs" c="dimmed" data-testid="career-email-channel">
              Channel: {template.channelLabel} ({template.channelCode})
            </Text>
          </Group>
        )}

        {templateLoading && !template && (
          <Text size="sm" data-testid="career-email-loading">
            Loading the email template…
          </Text>
        )}

        {templateError && (
          <Alert color="red" variant="light" data-testid="career-email-template-error">
            <Stack gap="xs">
              <Text size="sm">{templateError}</Text>
              <Group>
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => setReloadKey((value) => value + 1)}
                  data-testid="career-email-template-retry"
                >
                  Retry
                </Button>
              </Group>
            </Stack>
          </Alert>
        )}

        {template && (
          <>
            <div className="career-email-parameters">
              <Text size="sm" fw={600} mb={6}>
                Parameters
              </Text>
              <Stack gap="sm">
                <TextInput
                  label="Recipient email"
                  description="Defaults to the applicant email in the career application."
                  required
                  withAsterisk
                  value={recipientEmail}
                  error={errors.recipientEmail}
                  onChange={(event) => {
                    setRecipientEmail(event.currentTarget.value);
                    clearFieldError('recipientEmail');
                  }}
                  data-testid="career-email-recipient"
                  type="email"
                />
                <Group grow align="flex-start">
                  <TextInput
                    label="recipientName"
                    description="Applicant name"
                    required
                    withAsterisk
                    value={recipientName}
                    error={errors.recipientName}
                    onChange={(event) => {
                      setRecipientName(event.currentTarget.value);
                      clearFieldError('recipientName');
                    }}
                    data-testid="career-email-recipient-name"
                  />
                  <TextInput
                    label="year"
                    description="Current year by default"
                    required
                    withAsterisk
                    value={year}
                    error={errors.year}
                    onChange={(event) => {
                      setYear(event.currentTarget.value);
                      clearFieldError('year');
                    }}
                    data-testid="career-email-year"
                  />
                </Group>
                <TextInput
                  label="signupUrl"
                  description="Clinician sign-up link used by the registration button."
                  required
                  withAsterisk
                  value={signupUrl}
                  error={errors.signupUrl}
                  onChange={(event) => {
                    setSignupUrl(event.currentTarget.value);
                    clearFieldError('signupUrl');
                  }}
                  data-testid="career-email-signup-url"
                />
              </Stack>
            </div>

            {errorsCount > 0 && (
              <Alert color="red" variant="light" data-testid="career-email-validation-summary">
                Fix the highlighted parameters before sending.
              </Alert>
            )}

            <Stack gap="xs" data-testid="career-email-preview">
              <Text size="sm" fw={600}>
                Email preview
              </Text>
              <div>
                <Text size="xs" c="dimmed" mb={2}>
                  Subject
                </Text>
                <Text size="sm" fw={600} data-testid="career-email-preview-subject">
                  {previewSubject}
                </Text>
              </div>
              <iframe
                title="Onboarding email preview"
                srcDoc={previewHtml}
                sandbox=""
                data-testid="career-email-preview-iframe"
                style={{
                  width: '100%',
                  height: 460,
                  border: '1px solid var(--mantine-color-default-border)',
                  borderRadius: 4,
                  background: '#fff',
                }}
              />
            </Stack>

            {submitError && (
              <Alert color="red" variant="light" data-testid="career-email-error" role="alert">
                {submitError}
              </Alert>
            )}

            <Group justify="flex-end">
              <Button
                variant="default"
                onClick={onClose}
                disabled={sending}
                data-testid="career-email-cancel"
              >
                Cancel
              </Button>
              <Button
                loading={sending}
                onClick={() => void handleSend()}
                data-testid="career-email-send"
              >
                Send email
              </Button>
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
}
