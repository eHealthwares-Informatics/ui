import {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Code,
  Container,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useNavigate, Link } from '@tanstack/react-router';
import { AlertCircle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  FacebookSdkError,
  facebookSdkLogin,
  facebookSdkLogout,
  getFacebookApp,
  getFacebookLoginStatus,
  getFacebookProfileName,
  type FacebookLoginStatus,
} from '@/lib/facebook-sdk';
import { useAuthStore } from '../website/auth-store';
import { green, ink, line, muted } from '../website/components';
import { WebsiteLayout } from '../website/layout';

type Phase = 'initializing' | 'ready' | 'unavailable';

/** The brand mark is not part of lucide's icon set — inline it. */
function FacebookMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

const STATUS_COPY: Record<FacebookLoginStatus['status'], string> = {
  connected: 'Connected — Facebook has an active session for this app.',
  not_authorized: 'Signed in to Facebook, but this app is not authorised yet.',
  unknown: 'No Facebook session on this browser yet.',
};

/**
 * Facebook Login for Business — SDK sign-in page.
 *
 * Implements the Meta quickstart (Web) flow: load sdk.js → `FB.init` →
 * `FB.getLoginStatus` → `FB.login` → exchange the access token server-side.
 * The only addition is the server exchange: identity verifies the token and
 * issues this app's JWT pair (the SDK alone never proves identity to us).
 */
export default function FacebookSdkLoginPage() {
  const navigate = useNavigate();
  const facebookSignIn = useAuthStore((state) => state.facebookSignIn);
  const app = getFacebookApp('customer');

  const [phase, setPhase] = useState<Phase>('initializing');
  const [loginStatus, setLoginStatus] = useState<FacebookLoginStatus | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<'login' | 'refresh' | 'logout' | null>(null);

  /** Read the Facebook session + display name. No React state — callers own it. */
  const readStatus = useCallback(async () => {
    const status = await getFacebookLoginStatus();
    const name = status.status === 'connected' ? await getFacebookProfileName() : null;
    return { status, name };
  }, []);

  const applyStatus = useCallback(
    ({ status, name }: { status: FacebookLoginStatus; name: string | null }) => {
      setLoginStatus(status);
      setProfileName(name);
      setPhase('ready');
    },
    []
  );

  const describeError = (error: unknown) =>
    error instanceof FacebookSdkError
      ? error.message
      : 'Could not reach the Facebook SDK. Check your connection and try again.';

  // Initial check. State is applied from the promise callbacks, never
  // synchronously, so the effect only starts an external read.
  useEffect(() => {
    let cancelled = false;
    readStatus()
      .then((result) => {
        if (!cancelled) {
          applyStatus(result);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setPhase('unavailable');
        setErrorMessage(describeError(error));
      });
    return () => {
      cancelled = true;
    };
  }, [readStatus, applyStatus]);

  const refreshStatus = async () => {
    setBusy('refresh');
    setErrorMessage(null);
    try {
      applyStatus(await readStatus());
    } catch (error) {
      setPhase('unavailable');
      setErrorMessage(describeError(error));
    } finally {
      setBusy(null);
    }
  };

  const handleLogin = async () => {
    setBusy('login');
    setErrorMessage(null);
    try {
      const status = await facebookSdkLogin();
      setLoginStatus(status);

      const accessToken = status.authResponse?.accessToken;
      if (status.status !== 'connected' || !accessToken) {
        setErrorMessage(
          status.status === 'not_authorized'
            ? 'Facebook did not authorise this app. Approve the requested permissions to continue.'
            : 'Sign-in was cancelled.'
        );
        return;
      }

      await facebookSignIn(accessToken);
      notifications.show({
        title: 'Signed in',
        message: 'You are signed in with Facebook.',
        color: 'green',
      });
      navigate({ to: '/shop' });
    } catch (error) {
      notifications.show({
        message: error instanceof Error ? error.message : 'Facebook sign-in failed.',
        color: 'red',
      });
      setErrorMessage(error instanceof Error ? error.message : 'Facebook sign-in failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleLogout = async () => {
    setBusy('logout');
    setErrorMessage(null);
    try {
      await facebookSdkLogout();
      await refreshStatus();
    } catch {
      setErrorMessage('Could not sign out of Facebook.');
    } finally {
      setBusy(null);
    }
  };

  const connected = loginStatus?.status === 'connected';
  const userId = loginStatus?.authResponse?.userID ?? null;

  return (
    <WebsiteLayout>
      <Container size="xs" py={{ base: 28, md: 48 }}>
        <Paper
          radius={24}
          p="xl"
          withBorder
          style={{ borderColor: line }}
          data-testid="facebook-sdk-login-page"
        >
          <Stack gap="lg">
            <Box ta="center">
              <Title order={2} className="damorex-heading" c={ink}>
                Continue with Facebook
              </Title>
              <Text c={muted} size="sm">
                Uses the Facebook JavaScript SDK. Your token is verified by our servers before
                anyone is signed in.
              </Text>
            </Box>

            <Group justify="space-between" wrap="nowrap" data-testid="facebook-sdk-status">
              <Group gap="xs" wrap="nowrap">
                {connected ? (
                  <CheckCircle2 size={18} color={green} />
                ) : (
                  <ShieldCheck size={18} color={muted} />
                )}
                <Text size="sm" c={ink} fw={600}>
                  {phase === 'initializing'
                    ? 'Checking your Facebook session…'
                    : phase === 'unavailable'
                      ? 'Facebook SDK unavailable'
                      : STATUS_COPY[loginStatus?.status ?? 'unknown']}
                </Text>
              </Group>
              <Badge
                variant="light"
                color={connected ? 'green' : 'gray'}
                data-testid="facebook-sdk-status-badge"
              >
                {phase === 'initializing' ? 'checking' : (loginStatus?.status ?? 'unavailable')}
              </Badge>
            </Group>

            {connected && (
              <Box data-testid="facebook-sdk-connected-details">
                <Text size="sm" c={muted}>
                  {profileName ? `Signed in to Facebook as ` : 'Facebook user id: '}
                  <Text span c={ink} fw={700}>
                    {profileName ?? userId ?? 'unknown'}
                  </Text>
                </Text>
                {app.configId && (
                  <Text size="xs" c={muted} mt={4}>
                    Login configuration: <Code>{app.configId}</Code>
                  </Text>
                )}
              </Box>
            )}

            {errorMessage && (
              <Alert
                icon={<AlertCircle size={16} />}
                color="red"
                variant="light"
                data-testid="facebook-sdk-error"
              >
                {errorMessage}
              </Alert>
            )}

            <Button
              leftSection={busy === 'login' ? undefined : <FacebookMark />}
              size="md"
              radius="xl"
              color="blue"
              loading={busy === 'login'}
              disabled={phase !== 'ready'}
              onClick={handleLogin}
              data-testid="facebook-sdk-login-button"
            >
              {connected ? 'Continue as Facebook user' : 'Log in with Facebook'}
            </Button>

            <Group grow>
              <Button
                variant="default"
                radius="xl"
                leftSection={<RefreshCw size={14} />}
                loading={busy === 'refresh'}
                disabled={phase === 'initializing'}
                onClick={() => void refreshStatus()}
                data-testid="facebook-sdk-refresh-button"
              >
                Check status
              </Button>
              <Button
                variant="subtle"
                color="gray"
                radius="xl"
                loading={busy === 'logout'}
                disabled={!connected}
                onClick={() => void handleLogout()}
                data-testid="facebook-sdk-logout-button"
              >
                Use another account
              </Button>
            </Group>

            <Text size="xs" c={muted} ta="center">
              Customer app <Code>{app.appId || 'not configured'}</Code> · SDK{' '}
              <Code>{app.version}</Code>
            </Text>

            <Text size="sm" c={muted} ta="center">
              Prefer email or phone?{' '}
              <Anchor
                component={Link}
                to="/shop/login"
                size="sm"
                c={green}
                data-testid="facebook-sdk-back-to-login"
              >
                Use the standard sign-in
              </Anchor>
            </Text>
          </Stack>
        </Paper>
      </Container>
    </WebsiteLayout>
  );
}
