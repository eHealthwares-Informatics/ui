/**
 * Authorization-code + PKCE for the storefront (confidential client).
 *
 * The browser keeps the `code_verifier` and `state`; the provider only ever
 * sees the SHA-256 challenge. After the redirect, the code + verifier are sent
 * to identity, which performs the token request with the app secret. Result:
 * a provider access token never exists in the browser.
 *
 * Facebook note: Meta's web OAuth dialog does not accept PKCE parameters, so
 * the Facebook variant sends `state` only — the exchange is still server-side.
 */
export type PkceProvider = 'google' | 'facebook';

type Pending = {
  verifier: string;
  state: string;
  redirectUri: string;
  channel: 'website' | 'console' | 'shopper' | 'emr';
  createdAt: number;
};

const STORAGE_PREFIX = 'rxsoft_oauth_pkce_';
/** A login round-trip that has not completed in 10 minutes is abandoned. */
const PENDING_TTL_MS = 10 * 60 * 1000;

const IDENTITY_API_URL =
  (import.meta.env.VITE_IDENTITY_API_URL as string | undefined) || '/api/identity';

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** 64 random bytes → 86 url-safe chars (RFC 7636 allows 43–128). */
export function createCodeVerifier(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(64)));
}

export function createState(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(24)));
}

/** S256 challenge — the only method used (plain is not offered). */
export async function createCodeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

function storageKey(provider: PkceProvider): string {
  return `${STORAGE_PREFIX}${provider}`;
}

function storePending(provider: PkceProvider, pending: Pending): void {
  sessionStorage.setItem(storageKey(provider), JSON.stringify(pending));
}

/** Read-once: the pending entry is removed as soon as it is consumed. */
export function takePending(provider: PkceProvider): Pending | null {
  const raw = sessionStorage.getItem(storageKey(provider));
  sessionStorage.removeItem(storageKey(provider));
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Pending;
    if (Date.now() - parsed.createdAt > PENDING_TTL_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function callbackUrl(provider: PkceProvider): string {
  return `${window.location.origin}/auth/callback/${provider}`;
}

/** Google's web OAuth client id (public). */
export function googleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
}

/** Facebook customer app id (public). */
export function facebookClientId(): string {
  return (import.meta.env.VITE_FACEBOOK_APP_ID as string | undefined) ?? '';
}

/**
 * Build the provider authorize URL and remember the verifier/state for the
 * callback. Throw instead of redirecting when the client id is missing.
 */
export async function beginPkceLogin(
  provider: PkceProvider,
  options: { channel?: Pending['channel'] } = {}
): Promise<string> {
  const clientId = provider === 'google' ? googleClientId() : facebookClientId();
  if (!clientId) {
    throw new Error(
      provider === 'google'
        ? 'Google sign-in is not configured (VITE_GOOGLE_CLIENT_ID is empty).'
        : 'Facebook sign-in is not configured (VITE_FACEBOOK_APP_ID is empty).'
    );
  }

  const verifier = createCodeVerifier();
  const challenge = await createCodeChallenge(verifier);
  const state = createState();
  const redirectUri = callbackUrl(provider);
  const channel = options.channel ?? 'website';

  storePending(provider, { verifier, state, redirectUri, channel, createdAt: Date.now() });

  if (provider === 'google') {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'public_profile,email',
    state,
  });
  return `https://www.facebook.com/v23.0/dialog/oauth?${params.toString()}`;
}

export type CodeExchangeResult = {
  accessToken: string;
  refreshToken: string;
  user: unknown;
};

/** Send the code + verifier to identity; it returns our own token pair. */
export async function exchangeCode(
  provider: PkceProvider,
  input: { code: string; verifier: string; redirectUri: string; channel: Pending['channel'] }
): Promise<CodeExchangeResult> {
  const response = await fetch(`${IDENTITY_API_URL}/auth/oauth/${provider}/exchange`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      code: input.code,
      codeVerifier: input.verifier,
      redirectUri: input.redirectUri,
      channel: input.channel,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `Sign-in could not be completed (${response.status})${detail ? `: ${detail.slice(0, 160)}` : ''}`
    );
  }

  return (await response.json()) as CodeExchangeResult;
}
