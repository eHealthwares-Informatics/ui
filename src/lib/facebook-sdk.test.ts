import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The SDK module caches one initialisation per app profile and reads VITE_* at
 * import time, so every test re-imports it after stubbing env and installing a
 * fake window.FB.
 */

const SDK_SRC = 'https://connect.facebook.net/en_US/sdk.js';

type FakeSdk = {
  init: ReturnType<typeof vi.fn>;
  getLoginStatus: ReturnType<typeof vi.fn>;
  login: ReturnType<typeof vi.fn>;
  logout: ReturnType<typeof vi.fn>;
  api: ReturnType<typeof vi.fn>;
};

function installFakeSdk(): FakeSdk {
  const sdk: FakeSdk = {
    init: vi.fn(),
    getLoginStatus: vi.fn((callback: (response: unknown) => void) =>
      callback({ status: 'unknown', authResponse: null })
    ),
    login: vi.fn((callback: (response: unknown) => void) =>
      callback({
        status: 'connected',
        authResponse: { accessToken: 'access-token', userID: 'fb-user-1' },
      })
    ),
    logout: vi.fn((callback?: () => void) => callback?.()),
    api: vi.fn((_path: string, _params: unknown, callback: (response: unknown) => void) =>
      callback({ name: 'Ada Lovelace', id: 'fb-user-1' })
    ),
  };

  // A loaded script tag makes loadScript() resolve without touching the network.
  const script = document.createElement('script');
  script.src = SDK_SRC;
  script.dataset.loaded = 'true';
  document.head.appendChild(script);

  (window as unknown as { FB?: FakeSdk }).FB = sdk;
  return sdk;
}

type Env = {
  appId?: string;
  configId?: string;
  version?: string;
  businessAppId?: string;
  businessConfigId?: string;
};

async function importModule(env: Env = {}) {
  vi.resetModules();
  vi.stubEnv('VITE_FACEBOOK_APP_ID', env.appId ?? 'app-123');
  vi.stubEnv('VITE_FACEBOOK_CONFIG_ID', env.configId ?? '');
  vi.stubEnv('VITE_FACEBOOK_API_VERSION', env.version ?? '');
  vi.stubEnv('VITE_FACEBOOK_BUSINESS_APP_ID', env.businessAppId ?? '');
  vi.stubEnv('VITE_FACEBOOK_BUSINESS_CONFIG_ID', env.businessConfigId ?? '');
  return import('./facebook-sdk');
}

beforeEach(() => {
  document.head.innerHTML = '';
  delete (window as unknown as { FB?: unknown }).FB;
});

afterEach(() => {
  vi.unstubAllEnvs();
  document.head.innerHTML = '';
  delete (window as unknown as { FB?: unknown }).FB;
});

describe('facebook-sdk (customer app)', () => {
  it('initialises the SDK once with the configured app id and default version', async () => {
    const sdk = installFakeSdk();
    const { getFacebookSdk } = await importModule({ appId: 'app-123' });

    await getFacebookSdk();
    await getFacebookSdk();

    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith({
      appId: 'app-123',
      cookie: true,
      xfbml: true,
      version: 'v23.0',
    });
  });

  it('uses VITE_FACEBOOK_API_VERSION when provided', async () => {
    const sdk = installFakeSdk();
    const { getFacebookSdk } = await importModule({ version: 'v21.0' });

    await getFacebookSdk();

    expect(sdk.init).toHaveBeenCalledWith(expect.objectContaining({ version: 'v21.0' }));
  });

  it('fails closed with a configuration error when the app id is missing', async () => {
    installFakeSdk();
    const { getFacebookSdk, FacebookSdkError } = await importModule({ appId: '' });

    await expect(getFacebookSdk()).rejects.toBeInstanceOf(FacebookSdkError);
    await expect(getFacebookSdk()).rejects.toThrow(/VITE_FACEBOOK_APP_ID/);
  });

  it('returns the login status reported by the SDK', async () => {
    const sdk = installFakeSdk();
    sdk.getLoginStatus.mockImplementation((callback: (response: unknown) => void) =>
      callback({
        status: 'connected',
        authResponse: { accessToken: 'token-1', userID: 'fb-user-1' },
      })
    );
    const { getFacebookLoginStatus } = await importModule();

    const status = await getFacebookLoginStatus();

    expect(status.status).toBe('connected');
    expect(status.authResponse?.accessToken).toBe('token-1');
  });

  it('logs in with config_id when a customer configuration is configured', async () => {
    const sdk = installFakeSdk();
    const { facebookSdkLogin } = await importModule({ configId: 'cfg-9' });

    const status = await facebookSdkLogin();

    expect(sdk.login).toHaveBeenCalledWith(expect.any(Function), {
      config_id: 'cfg-9',
      return_scopes: true,
    });
    expect(status.authResponse?.accessToken).toBe('access-token');
  });

  it('falls back to the profile scope when no configuration is configured', async () => {
    const sdk = installFakeSdk();
    const { facebookSdkLogin } = await importModule({ configId: '' });

    await facebookSdkLogin();

    expect(sdk.login).toHaveBeenCalledWith(expect.any(Function), {
      scope: 'public_profile,email',
    });
  });

  it('reads the connected profile name, best effort', async () => {
    const sdk = installFakeSdk();
    const { getFacebookProfileName } = await importModule();

    expect(await getFacebookProfileName()).toBe('Ada Lovelace');
    expect(sdk.api).toHaveBeenCalledWith('/me', { fields: 'name' }, expect.any(Function));
  });

  it('returns null for the profile name when the API answers with an error', async () => {
    const sdk = installFakeSdk();
    sdk.api.mockImplementation((_path: string, _params: unknown, callback: (r: unknown) => void) =>
      callback({ error: { message: 'no permission' } })
    );
    const { getFacebookProfileName } = await importModule();

    expect(await getFacebookProfileName()).toBeNull();
  });
});

describe('facebook-sdk (business app)', () => {
  it('initialises the business app id, separately from the customer app', async () => {
    const sdk = installFakeSdk();
    const { getFacebookSdk } = await importModule({
      appId: 'customer-app',
      businessAppId: 'business-app',
    });

    await getFacebookSdk('business');
    await getFacebookSdk('business');

    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith(expect.objectContaining({ appId: 'business-app' }));
  });

  it('re-initialises when the profile switches app ids', async () => {
    const sdk = installFakeSdk();
    const { getFacebookSdk } = await importModule({
      appId: 'customer-app',
      businessAppId: 'business-app',
    });

    await getFacebookSdk('customer');
    await getFacebookSdk('business');

    expect(sdk.init).toHaveBeenCalledTimes(2);
    expect(sdk.init).toHaveBeenLastCalledWith(expect.objectContaining({ appId: 'business-app' }));
  });

  it('reports the business app id as the missing piece when unset', async () => {
    installFakeSdk();
    const { getFacebookSdk } = await importModule({ businessAppId: '' });

    await expect(getFacebookSdk('business')).rejects.toThrow(/VITE_FACEBOOK_BUSINESS_APP_ID/);
  });

  it('refuses business login without a configuration', async () => {
    installFakeSdk();
    const { facebookSdkLogin, FacebookSdkError } = await importModule({
      businessAppId: 'business-app',
      businessConfigId: '',
    });

    await expect(facebookSdkLogin('business')).rejects.toBeInstanceOf(FacebookSdkError);
    await expect(facebookSdkLogin('business')).rejects.toThrow(/VITE_FACEBOOK_BUSINESS_CONFIG_ID/);
  });

  it('logs in with the business config_id', async () => {
    const sdk = installFakeSdk();
    const { facebookSdkLogin } = await importModule({
      businessAppId: 'business-app',
      businessConfigId: 'biz-cfg-1',
    });

    await facebookSdkLogin('business');

    expect(sdk.login).toHaveBeenCalledWith(expect.any(Function), {
      config_id: 'biz-cfg-1',
      return_scopes: true,
    });
  });
});

describe('decodeSignedRequestPayload', () => {
  const encode = (payload: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(payload)).toString('base64url');

  it('decodes the payload half of a signed_request', async () => {
    const { decodeSignedRequestPayload } = await importModule();

    expect(
      decodeSignedRequestPayload(
        `signature.${encode({ user_id: 'fb-1', algorithm: 'HMAC-SHA256' })}`
      )
    ).toEqual({ user_id: 'fb-1', algorithm: 'HMAC-SHA256' });
  });

  it('returns null for missing or malformed values', async () => {
    const { decodeSignedRequestPayload } = await importModule();

    expect(decodeSignedRequestPayload(null)).toBeNull();
    expect(decodeSignedRequestPayload('')).toBeNull();
    expect(decodeSignedRequestPayload('no-dot')).toBeNull();
    expect(decodeSignedRequestPayload('sig.not-json')).toBeNull();
  });
});
