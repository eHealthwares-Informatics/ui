import {
  Alert,
  Box,
  Button,
  Center,
  Container,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { AlertCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/features/shop/website/auth-store';
import { ink, line, muted } from '@/features/shop/website/components';
import { exchangeCode, takePending, type PkceProvider } from '@/lib/oauth-pkce';

type Phase = 'working' | 'error';

type Attempt = {
  error?: string;
  code?: string;
  verifier?: string;
  redirectUri?: string;
  channel?: 'website' | 'console' | 'shopper' | 'emr';
};

/**
 * Validate the redirect and consume the pending PKCE entry. Runs once, during
 * render, because `takePending` is read-once and StrictMode re-runs effects.
 */
function prepareAttempt(provider: PkceProvider): Attempt {
  const params = new URLSearchParams(window.location.search);
  const providerError = params.get('error') ?? params.get('error_description');
  if (providerError) {
    return { error: `The provider refused the sign-in: ${providerError}` };
  }

  const code = params.get('code');
  const state = params.get('state');
  const pending = takePending(provider);

  if (!code || !state) {
    return { error: 'This sign-in link is missing its authorization code.' };
  }
  if (!pending || pending.state !== state) {
    return {
      error: 'This sign-in attempt could not be verified. Start again from the sign-in page.',
    };
  }

  return {
    code,
    verifier: pending.verifier,
    redirectUri: pending.redirectUri,
    channel: pending.channel,
  };
}

/**
 * OAuth redirect target for the storefront.
 *
 * Reads `code`/`state` from the query, checks `state` against the value kept
 * in sessionStorage, then hands the code + PKCE verifier to identity. The
 * browser never receives the provider's tokens — only our JWT pair.
 */
export default function OAuthCallbackPage({ provider }: { provider: PkceProvider }) {
  const navigate = useNavigate();
  const signInWithTokens = useAuthStore((state) => state.signInWithTokens);

  const [attempt] = useState<Attempt>(() => prepareAttempt(provider));
  const [phase, setPhase] = useState<Phase>(attempt.error ? 'error' : 'working');
  const [message, setMessage] = useState<string | null>(attempt.error ?? null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || attempt.error || !attempt.code) {
      return;
    }
    started.current = true;

    exchangeCode(provider, {
      code: attempt.code,
      verifier: attempt.verifier ?? '',
      redirectUri: attempt.redirectUri ?? '',
      channel: attempt.channel ?? 'website',
    })
      .then((result) => {
        signInWithTokens(result.accessToken, result.refreshToken);
        // Drop the code from the URL/history before navigating on.
        window.history.replaceState({}, '', window.location.pathname);
        navigate({ to: '/shop' });
      })
      .catch((error: unknown) => {
        setPhase('error');
        setMessage(error instanceof Error ? error.message : 'Sign-in failed.');
      });
  }, [attempt, navigate, provider, signInWithTokens]);

  return (
    <Container size="xs" py={{ base: 40, md: 64 }}>
      <Paper
        radius={24}
        p="xl"
        withBorder
        style={{ borderColor: line }}
        data-testid="oauth-callback-page"
      >
        <Stack gap="lg" align="center">
          <Title order={3} c={ink}>
            {phase === 'error' ? 'Sign-in problem' : 'Finishing sign-in…'}
          </Title>

          {phase === 'working' ? (
            <Center>
              <Loader color="green" />
            </Center>
          ) : (
            <Alert
              icon={<AlertCircle size={16} />}
              color="red"
              variant="light"
              w="100%"
              data-testid="oauth-callback-error"
            >
              {message}
            </Alert>
          )}

          {phase === 'error' && (
            <Box w="100%">
              <Button
                fullWidth
                radius="xl"
                color="green"
                onClick={() => navigate({ to: '/shop/login' })}
                data-testid="oauth-callback-retry"
              >
                Back to sign-in
              </Button>
              <Text size="xs" c={muted} ta="center" mt="xs">
                Nothing was saved. You can try again or use email and password.
              </Text>
            </Box>
          )}
        </Stack>
      </Paper>
    </Container>
  );
}
