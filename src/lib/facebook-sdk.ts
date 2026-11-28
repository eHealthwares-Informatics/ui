/**
 * Facebook JS SDK — loader and typed wrappers.
 *
 * Mirrors the Meta quickstart for Web (`FB.init` → `FB.getLoginStatus` →
 * `FB.login`), with two distinct apps:
 *
 *   customer — the shop. Classic Facebook Login (`scope`), produces an access
 *              token that identity exchanges for a shopper JWT.
 *   business — Ehealthwares Customer Chat. Facebook Login for Business
 *              (`config_id`), produces a token that represents the WhatsApp
 *              Business assets a company granted.
 *
 * They are deliberately separate profiles: the tokens mean different things
 * and must never be exchanged on the same endpoint.
 *
 * One caveat from the SDK: `FB.init` binds a page to a single app id. Using
 * both profiles on the same page re-initialises the SDK, so keep them on
 * separate routes.
 */

export type FacebookAppKey = 'customer' | 'business';

export interface FacebookAppConfig {
  key: FacebookAppKey;
  /** Facebook app id. Empty string = not configured. */
  appId: string;
  /** Facebook Login for Business configuration id (optional). */
  configId: string;
  version: string;
  label: string;
}

const DEFAULT_VERSION = 'v23.0';
const SDK_SRC = 'https://connect.facebook.net/en_US/sdk.js';

/** Permissions requested by the customer flow when no config id is set. */
const CUSTOMER_SCOPE = 'public_profile,email';

export const FACEBOOK_APPS: Record<FacebookAppKey, FacebookAppConfig> = {
  customer: {
    key: 'customer',
    appId: (import.meta.env.VITE_FACEBOOK_APP_ID as string | undefined) || '',
    configId: (import.meta.env.VITE_FACEBOOK_CONFIG_ID as string | undefined) || '',
    version: (import.meta.env.VITE_FACEBOOK_API_VERSION as string | undefined) || DEFAULT_VERSION,
    label: 'Customer',
  },
  business: {
    key: 'business',
    appId: (import.meta.env.VITE_FACEBOOK_BUSINESS_APP_ID as string | undefined) || '',
    configId: (import.meta.env.VITE_FACEBOOK_BUSINESS_CONFIG_ID as string | undefined) || '',
    version:
      (import.meta.env.VITE_FACEBOOK_BUSINESS_API_VERSION as string | undefined) || DEFAULT_VERSION,
    label: 'Business',
  },
};

export function getFacebookApp(key: FacebookAppKey = 'customer'): FacebookAppConfig {
  return FACEBOOK_APPS[key];
}

export type FacebookLoginStatusName = 'connected' | 'not_authorized' | 'unknown';

export interface FacebookAuthResponse {
  accessToken: string;
  expiresIn?: number;
  signedRequest?: string;
  userID: string;
  grantedScopes?: string;
  graphDomain?: string;
}

export interface FacebookLoginStatus {
  status: FacebookLoginStatusName;
  authResponse?: FacebookAuthResponse | null;
}

interface FacebookSdk {
  init(options: { appId: string; cookie?: boolean; xfbml?: boolean; version: string }): void;
  getLoginStatus(callback: (response: FacebookLoginStatus) => void): void;
  login(
    callback: (response: FacebookLoginStatus) => void,
    options?: { config_id?: string; scope?: string; return_scopes?: boolean }
  ): void;
  logout(callback?: (response: unknown) => void): void;
  api(
    path: string,
    params: Record<string, string>,
    callback: (response: { name?: string; id?: string; error?: unknown }) => void
  ): void;
  AppEvents?: { logPageView?: () => void };
}

type FacebookWindow = Window & {
  FB?: FacebookSdk;
  fbAsyncInit?: () => void;
};

export class FacebookSdkError extends Error {}

const sdkPromises = new Map<string, Promise<FacebookSdk>>();
let initialisedAppId: string | null = null;

function existingScript(): HTMLScriptElement | null {
  return document.querySelector<HTMLScriptElement>(`script[src="${SDK_SRC}"]`);
}

/** Load sdk.js, reusing a tag another module may already have inserted. */
function loadScript(): Promise<void> {
  const existing = existingScript();
  if (existing) {
    if (existing.dataset.loaded === 'true' || (window as FacebookWindow).FB) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new FacebookSdkError('Failed to load the Facebook SDK')),
        { once: true }
      );
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = 'true';
        resolve();
      },
      { once: true }
    );
    script.addEventListener(
      'error',
      () => reject(new FacebookSdkError('Failed to load the Facebook SDK')),
      { once: true }
    );
    document.head.appendChild(script);
  });
}

/**
 * Resolve the SDK initialised for one app profile. Rejects when that app id is
 * missing (a configuration error, not a user error) or the script cannot load.
 */
export function getFacebookSdk(key: FacebookAppKey = 'customer'): Promise<FacebookSdk> {
  const app = getFacebookApp(key);

  const cached = sdkPromises.get(app.appId || key);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    if (!app.appId) {
      throw new FacebookSdkError(
        `The ${app.label.toLowerCase()} Facebook app is not configured (${
          key === 'business' ? 'VITE_FACEBOOK_BUSINESS_APP_ID' : 'VITE_FACEBOOK_APP_ID'
        } is empty).`
      );
    }

    await loadScript();

    const sdk = (window as FacebookWindow).FB;
    if (!sdk) {
      throw new FacebookSdkError('Facebook SDK loaded but window.FB is missing.');
    }

    // FB.init can be called again, but only when the app actually changes —
    // re-initialising on every call drops the login state.
    if (initialisedAppId !== app.appId) {
      sdk.init({
        appId: app.appId,
        cookie: true,
        xfbml: true,
        version: app.version,
      });
      initialisedAppId = app.appId;
    }

    return sdk;
  })();

  sdkPromises.set(app.appId || key, promise);

  // A failure must not poison the cache forever — let the next caller retry.
  promise.catch(() => {
    sdkPromises.delete(app.appId || key);
  });

  return promise;
}

export async function getFacebookLoginStatus(
  key: FacebookAppKey = 'customer'
): Promise<FacebookLoginStatus> {
  const sdk = await getFacebookSdk(key);
  return new Promise((resolve) => {
    sdk.getLoginStatus((response) => resolve(response));
  });
}

/**
 * Open the Facebook login dialog for one app profile.
 *
 * - business: permissions come from the Facebook Login for Business
 *   configuration (`config_id`); a missing configuration is a hard error
 *   because the classic scope flow grants no business assets.
 * - customer: `config_id` when configured, otherwise the profile+email scope.
 */
export async function facebookSdkLogin(
  key: FacebookAppKey = 'customer',
  options?: { configId?: string; scope?: string }
): Promise<FacebookLoginStatus> {
  const app = getFacebookApp(key);
  const sdk = await getFacebookSdk(key);
  const configId = options?.configId ?? app.configId;

  if (key === 'business' && !configId) {
    throw new FacebookSdkError(
      'Business login needs a configuration: create one under Facebook Login for Business → Configurations and set VITE_FACEBOOK_BUSINESS_CONFIG_ID.'
    );
  }

  const loginOptions = configId
    ? { config_id: configId, return_scopes: true }
    : { scope: options?.scope ?? CUSTOMER_SCOPE };

  return new Promise((resolve, reject) => {
    try {
      sdk.login((response) => resolve(response), loginOptions);
    } catch (error) {
      reject(error instanceof Error ? error : new FacebookSdkError('Facebook login failed'));
    }
  });
}

/** Sign out of Facebook itself (so the next attempt can pick another account). */
export async function facebookSdkLogout(key: FacebookAppKey = 'customer'): Promise<void> {
  const sdk = await getFacebookSdk(key);
  await new Promise<void>((resolve) => {
    sdk.logout(() => resolve());
  });
}

/** Display name for the connected user, best effort (needs public_profile). */
export async function getFacebookProfileName(
  key: FacebookAppKey = 'customer'
): Promise<string | null> {
  const sdk = await getFacebookSdk(key);
  return new Promise((resolve) => {
    try {
      sdk.api('/me', { fields: 'name' }, (response) => {
        resolve(response?.error ? null : response?.name?.trim() || null);
      });
    } catch {
      resolve(null);
    }
  });
}

/**
 * Decode the payload half of a Facebook `signed_request`
 * (`<base64url signature>.<base64url json>`).
 *
 * This is for display/auditing only — the signature is verified server-side
 * by identity (`POST /auth/:provider/*`), never in the browser.
 */
export function decodeSignedRequestPayload(
  signedRequest: string | undefined | null
): Record<string, unknown> | null {
  if (!signedRequest) {
    return null;
  }
  const [, encodedPayload] = signedRequest.split('.');
  if (!encodedPayload) {
    return null;
  }
  try {
    const json = atob(encodedPayload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodeURIComponent(escape(json))) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Test/development helper — forget cached initialisations. */
export function resetFacebookSdkForTests(): void {
  sdkPromises.clear();
  initialisedAppId = null;
}
