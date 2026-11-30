import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  beginPkceLogin,
  createCodeChallenge,
  createCodeVerifier,
  createState,
  takePending,
} from './oauth-pkce';

describe('oauth-pkce', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'google-client');
    vi.stubEnv('VITE_FACEBOOK_APP_ID', 'facebook-app');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    sessionStorage.clear();
  });

  it('produces a verifier inside RFC 7636 length bounds and a url-safe alphabet', () => {
    const verifier = createCodeVerifier();

    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('computes the S256 challenge for the RFC 7636 reference vector', async () => {
    // RFC 7636 Appendix B.
    await expect(createCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).resolves.toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
    );
  });

  it('builds a Google authorize URL with PKCE and remembers the verifier', async () => {
    const url = await beginPkceLogin('google', { channel: 'website' });
    const params = new URL(url).searchParams;

    expect(url.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')).toBe(true);
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('code_challenge')).toBeTruthy();
    expect(params.get('redirect_uri')).toContain('/auth/callback/google');

    const pending = takePending('google');
    expect(pending?.state).toBe(params.get('state'));
    expect(pending?.verifier).toBeTruthy();
  });

  it('does not send PKCE parameters to Facebook (unsupported by Meta web OAuth)', async () => {
    const url = await beginPkceLogin('facebook');
    const params = new URL(url).searchParams;

    expect(params.get('code_challenge')).toBeNull();
    expect(params.get('state')).toBeTruthy();
    expect(takePending('facebook')?.redirectUri).toContain('/auth/callback/facebook');
  });

  it('consumes the pending entry exactly once', async () => {
    await beginPkceLogin('google');

    expect(takePending('google')).not.toBeNull();
    expect(takePending('google')).toBeNull();
  });

  it('rejects a pending entry older than the TTL', async () => {
    vi.useFakeTimers();
    try {
      await beginPkceLogin('google');
      vi.advanceTimersByTime(11 * 60 * 1000);
      expect(takePending('google')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails loudly when the provider client id is missing', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');

    await expect(beginPkceLogin('google')).rejects.toThrow(/VITE_GOOGLE_CLIENT_ID/);
  });

  it('generates distinct state values', () => {
    expect(createState()).not.toBe(createState());
  });
});
