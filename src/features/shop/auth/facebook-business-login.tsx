import {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Code,
  Container,
  CopyButton,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { AlertCircle, CheckCircle2, Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { green, ink, line, muted } from '@/features/shop/website/components';
import {
  FacebookSdkError,
  decodeSignedRequestPayload,
  facebookSdkLogin,
  facebookSdkLogout,
  getFacebookApp,
  getFacebookLoginStatus,
  type FacebookLoginStatus,
} from '@/lib/facebook-sdk';
import { saveProviderConnection, type ProviderConnectionRecord } from '@/lib/provider-connections';

type Phase = 'initializing' | 'ready' | 'unavailable';

const STATUS_COPY: Record<FacebookLoginStatus['status'], string> = {
  connected: 'Meta has granted this company access to its business assets.',
  not_authorized: 'Signed in to Facebook, but no business assets have been granted yet.',
  unknown: 'No Facebook business session on this browser yet.',
};

function secondsToText(seconds?: number): string {
  if (!seconds || seconds <= 0) {
    return 'unknown';
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

/**
 * Facebook Login for Business — WhatsApp connection.
 *
 * This is NOT a customer sign-in. It uses the Customer Chat app with a
 * Facebook Login for Business configuration (`config_id`) and yields an access
 * token that represents the WhatsApp Business assets a company granted.
 *
 * The token is displayed for hand-off only: registering the WABA / phone
 * numbers is a backend job (the conversation service owns WhatsApp channels).
 */
export default function FacebookBusinessLoginPage() {
  const app = getFacebookApp('business');

  const [phase, setPhase] = useState<Phase>('initializing');
  const [loginStatus, setLoginStatus] = useState<FacebookLoginStatus | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<'login' | 'refresh' | 'logout' | null>(null);
  const [saved, setSaved] = useState<ProviderConnectionRecord | null>(null);

  const readStatus = useCallback(async () => getFacebookLoginStatus('business'), []);

  const describeError = (error: unknown) =>
    error instanceof FacebookSdkError
      ? error.message
      : 'Could not reach the Facebook SDK. Check your connection and try again.';

  useEffect(() => {
    let cancelled = false;
    readStatus()
      .then((status) => {
        if (cancelled) {
          return;
        }
        setLoginStatus(status);
        setPhase('ready');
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
  }, [readStatus]);

  const refreshStatus = async () => {
    setBusy('refresh');
    setErrorMessage(null);
    try {
      setLoginStatus(await readStatus());
      setPhase('ready');
    } catch (error) {
      setPhase('unavailable');
      setErrorMessage(describeError(error));
    } finally {
      setBusy(null);
    }
  };

  const handleConnect = async () => {
    setBusy('login');
    setErrorMessage(null);
    try {
      const status = await facebookSdkLogin('business');
      setLoginStatus(status);

      const auth = status.authResponse;
      if (status.status !== 'connected' || !auth?.accessToken) {
        setErrorMessage(
          status.status === 'not_authorized'
            ? 'The company did not grant the requested business assets.'
            : 'The WhatsApp connection was cancelled.'
        );
        return;
      }

      // Identity verifies the signed_request HMAC before storing the grant.
      setSaved(
        await saveProviderConnection('facebook', {
          accessToken: auth.accessToken,
          signedRequest: auth.signedRequest,
          grantedScopes: auth.grantedScopes,
          expiresIn: auth.expiresIn,
          graphDomain: auth.graphDomain,
        })
      );
    } catch (error) {
      setErrorMessage(describeError(error));
    } finally {
      setBusy(null);
    }
  };

  const handleDisconnect = async () => {
    setBusy('logout');
    setErrorMessage(null);
    try {
      await facebookSdkLogout('business');
      await refreshStatus();
    } catch {
      setErrorMessage('Could not disconnect the Facebook business session.');
    } finally {
      setBusy(null);
    }
  };

  const connected = loginStatus?.status === 'connected';
  const auth = loginStatus?.authResponse ?? null;
  const payload = decodeSignedRequestPayload(auth?.signedRequest);
  const grantedScopes = auth?.grantedScopes?.split(',').filter(Boolean) ?? [];

  return (
    <Container size="sm" py={{ base: 28, md: 48 }}>
      <Paper
        radius={24}
        p="xl"
        withBorder
        style={{ borderColor: line }}
        data-testid="facebook-business-login-page"
      >
        <Stack gap="lg">
          <Box>
            <Title order={2} c={ink}>
              Connect WhatsApp Business
            </Title>
            <Text c={muted} size="sm">
              Business login — grants Ehealthwares access to your company’s WhatsApp Business
              account. This is separate from shop sign-in and never creates a customer session.
            </Text>
          </Box>

          <Group justify="space-between" wrap="nowrap" data-testid="facebook-business-status">
            <Group gap="xs" wrap="nowrap">
              {connected ? (
                <CheckCircle2 size={18} color={green} />
              ) : (
                <ShieldCheck size={18} color={muted} />
              )}
              <Text size="sm" c={ink} fw={600}>
                {phase === 'initializing'
                  ? 'Checking the business session…'
                  : phase === 'unavailable'
                    ? 'Business login unavailable'
                    : STATUS_COPY[loginStatus?.status ?? 'unknown']}
              </Text>
            </Group>
            <Badge
              variant="light"
              color={connected ? 'green' : 'gray'}
              data-testid="facebook-business-status-badge"
            >
              {phase === 'initializing' ? 'checking' : (loginStatus?.status ?? 'unavailable')}
            </Badge>
          </Group>

          {errorMessage && (
            <Alert
              icon={<AlertCircle size={16} />}
              color="red"
              variant="light"
              data-testid="facebook-business-error"
            >
              {errorMessage}
            </Alert>
          )}

          {saved && (
            <Alert
              icon={<CheckCircle2 size={16} />}
              color="green"
              variant="light"
              data-testid="facebook-business-saved"
            >
              Stored with identity as <Code>{saved.id}</Code> · status <Code>{saved.status}</Code>
              {saved.granted_scopes.length > 0
                ? ` · ${saved.granted_scopes.length} granted asset(s)`
                : ''}
            </Alert>
          )}

          {connected && auth && (
            <Table
              variant="vertical"
              withRowBorders={false}
              data-testid="facebook-business-token-details"
            >
              <Table.Tbody>
                <Table.Tr>
                  <Table.Th w={170}>Facebook user</Table.Th>
                  <Table.Td>
                    <Text size="sm">{auth.userID}</Text>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Th>Token expires in</Table.Th>
                  <Table.Td>
                    <Text size="sm">{secondsToText(auth.expiresIn)}</Text>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Th>Granted assets</Table.Th>
                  <Table.Td>
                    {grantedScopes.length > 0 ? (
                      <Group gap={4}>
                        {grantedScopes.map((scope) => (
                          <Badge key={scope} size="sm" variant="light" color="gray">
                            {scope}
                          </Badge>
                        ))}
                      </Group>
                    ) : (
                      <Text size="sm" c={muted}>
                        Reported by the configuration (no scope list returned)
                      </Text>
                    )}
                  </Table.Td>
                </Table.Tr>
                {payload?.user_id ? (
                  <Table.Tr>
                    <Table.Th>Signed request subject</Table.Th>
                    <Table.Td>
                      <Text size="sm">{String(payload.user_id)}</Text>
                    </Table.Td>
                  </Table.Tr>
                ) : null}
                <Table.Tr>
                  <Table.Th>Access token</Table.Th>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap">
                      <Code
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: 320,
                        }}
                        data-testid="facebook-business-access-token"
                      >
                        {auth.accessToken}
                      </Code>
                      <CopyButton value={auth.accessToken}>
                        {({ copied, copy }) => (
                          <Button
                            size="compact-xs"
                            variant="subtle"
                            color={copied ? 'green' : 'gray'}
                            leftSection={<Copy size={12} />}
                            onClick={copy}
                            data-testid="facebook-business-copy-token"
                          >
                            {copied ? 'Copied' : 'Copy'}
                          </Button>
                        )}
                      </CopyButton>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
          )}

          <Button
            size="md"
            radius="xl"
            color="blue"
            loading={busy === 'login'}
            disabled={phase === 'initializing' || !app.appId}
            onClick={handleConnect}
            data-testid="facebook-business-connect-button"
          >
            {connected ? 'Reconnect WhatsApp Business' : 'Connect WhatsApp Business'}
          </Button>

          <Group grow>
            <Button
              variant="default"
              radius="xl"
              leftSection={<RefreshCw size={14} />}
              loading={busy === 'refresh'}
              onClick={() => void refreshStatus()}
              data-testid="facebook-business-refresh-button"
            >
              Check status
            </Button>
            <Button
              variant="subtle"
              color="gray"
              radius="xl"
              loading={busy === 'logout'}
              disabled={!connected}
              onClick={() => void handleDisconnect()}
              data-testid="facebook-business-disconnect-button"
            >
              Disconnect
            </Button>
          </Group>

          <Text size="xs" c={muted}>
            Business app <Code>{app.appId || 'not configured'}</Code> · configuration{' '}
            <Code>{app.configId || 'not configured'}</Code> · SDK <Code>{app.version}</Code>
          </Text>

          <Text size="sm" c={muted}>
            Registering the granted WhatsApp assets happens server-side. Looking for a shop account
            instead?{' '}
            <Anchor component={Link} to="/shop/login" size="sm" c={green}>
              Sign in as a customer
            </Anchor>
          </Text>
        </Stack>
      </Paper>
    </Container>
  );
}
