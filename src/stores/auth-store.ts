import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { modules } from '@/features/shared/module-data';
import {
  clearTokens,
  decodeUserFromAccessToken,
  getAccessToken,
  getRefreshToken,
  persistTokens,
  type AuthUser,
} from '@/lib/auth-tokens';
import { refreshTokenPair } from '@/lib/create-api-client';
import { identityApi } from '@/lib/identity-api';

export type ModuleInfo = {
  id: string;
  name: string;
  description: string;
  root: string;
};

/**
 * How the effective permissions were resolved (access-control plan, phase 1):
 *  - 'org'  — permissions derive from the user's organisation-scoped roles
 *             (identity role_permissions is the single source today)
 *  - 'user' — reserved for user-direct permission grants (later phase)
 */
export type PermissionMode = 'org' | 'user';

/** Shape of identity's GET /auth/me response. */
export type MeResponse = {
  id: string;
  username: string;
  roles: string[];
  permissions: string[];
  modules: ModuleInfo[];
  permissionMode: PermissionMode;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  pictureUrl?: string | null;
};

/** All statically defined modules, mapped to the auth-store ModuleInfo shape. */
const ALL_MODULES: ModuleInfo[] = modules.map((m) => ({
  id: m.id,
  name: m.title,
  description: m.description,
  root: m.root,
}));

/** Return every module when the user is a super admin; otherwise the backend-filtered list. */
function modulesForUser(user: AuthUser | null, backendModules: ModuleInfo[]): ModuleInfo[] {
  if (user?.roles?.includes('super_admin')) {
    return ALL_MODULES;
  }
  return backendModules;
}

/** Deduplicates concurrent bootstrap calls during one navigation. */
let bootstrapInFlight: Promise<void> | null = null;

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  modules: ModuleInfo[];
  permissionMode: PermissionMode;
  loading: boolean;
  error: string | null;
  selectedOrganisationId: string | null | undefined;
  login: (username: string, password: string, remember?: boolean) => Promise<void>;
  /**
   * Sign in a staff account with a phone number and a one-time code sent by
   * identity (`POST /auth/console/verify-otp`). The account and its roles must
   * already exist — the console never auto-registers by phone.
   */
  loginWithOtp: (phone: string, code: string, remember?: boolean) => Promise<void>;
  loginWithOAuth: (
    provider: 'google' | 'facebook',
    payload: { accessToken?: string; idToken?: string },
    remember?: boolean
  ) => Promise<void>;
  logout: () => void;
  logoutAll: () => Promise<void>;
  bootstrap: () => Promise<void>;
  fetchModules: (force?: boolean) => Promise<void>;
  pendingModulesFetch: Promise<void> | null;
  /**
   * True once a `/auth/me` module fetch has completed this session (success OR
   * failure). Guards against re-fetching on every navigation when the response
   * is empty or errors — which previously caused a repeated `/identity/auth/me`
   * call loop right after login. Reset on login/logout; `fetchModules(true)`
   * bypasses it.
   */
  modulesFetched: boolean;
  setSelectedOrganisationId: (id: string | null | undefined) => void;
  /** Merge updated profile fields into the cached current user. */
  updateUser: (patch: Partial<AuthUser>) => void;
};

type AuthSet = (partial: Partial<AuthState>) => void;
type AuthGet = () => AuthState;

/**
 * Shared post-token-pair work for every console sign-in method (password, OTP,
 * OAuth): persist the tokens, derive the user from the access token, default the
 * organisation filter and load the user's modules/permissions.
 */
async function applyConsoleSession(
  set: AuthSet,
  get: AuthGet,
  tokens: { accessToken: string; refreshToken: string },
  remember?: boolean
): Promise<void> {
  persistTokens(tokens.accessToken, tokens.refreshToken, remember);
  const user = decodeUserFromAccessToken(tokens.accessToken);

  if (!user) {
    throw new Error('Invalid access token payload.');
  }

  set({
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user,
    // Default the header organisation filter to the user's own organisation.
    // A super admin defaults to "All organisations" (undefined) and may narrow
    // it afterwards.
    selectedOrganisationId: user.roles?.includes('super_admin')
      ? undefined
      : (user.organizationId ?? null),
    loading: false,
    error: null,
  });

  // Fetch user modules after login.
  try {
    const meResponse = await identityApi.get<MeResponse>('/auth/me');
    const currentUser = get().user;
    set({
      modules: modulesForUser(currentUser, meResponse.data.modules),
      permissionMode: meResponse.data.permissionMode,
      // Login already hit /auth/me — don't let bootstrap re-fetch it.
      modulesFetched: true,
      // Sync permissions from /auth/me — the JWT token may not carry the full
      // grant, so the single source of truth is the /auth/me response.
      ...(currentUser
        ? {
            user: {
              ...currentUser,
              permissions: meResponse.data.permissions ?? currentUser.permissions ?? [],
              ...(meResponse.data.pictureUrl !== undefined
                ? { pictureUrl: meResponse.data.pictureUrl }
                : {}),
              ...(meResponse.data.firstName !== undefined
                ? { firstName: meResponse.data.firstName }
                : {}),
              ...(meResponse.data.lastName !== undefined
                ? { lastName: meResponse.data.lastName }
                : {}),
            },
          }
        : {}),
    });
  } catch {
    set({
      modules: modulesForUser(user, [
        { id: 'rxsoft', name: 'RxSoft', description: 'Pharmacy Admin', root: '/items' },
        { id: 'admin', name: 'Admin Console', description: 'Administration', root: '/' },
      ]),
      permissionMode: 'org',
      modulesFetched: true,
    });
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      modules: [],
      permissionMode: 'org',
      loading: false,
      error: null,
      selectedOrganisationId: undefined,
      pendingModulesFetch: null,
      modulesFetched: false,

      login: async (username, password, remember) => {
        set({ loading: true, error: null });
        try {
          const response = await identityApi.post<{
            accessToken: string;
            refreshToken: string;
          }>('/auth/login', { username, password });
          await applyConsoleSession(set, get, response.data, remember);
        } catch {
          set({ loading: false, error: 'Invalid credentials' });
        }
      },

      loginWithOtp: async (phone, code, remember) => {
        set({ loading: true, error: null });
        try {
          const response = await identityApi.post<{
            accessToken: string;
            refreshToken: string;
          }>('/auth/console/verify-otp', { phone, code });
          await applyConsoleSession(set, get, response.data, remember);
        } catch (err) {
          const message =
            (err as { response?: { data?: { message?: string | string[] } } }).response?.data
              ?.message ?? 'Invalid or expired verification code';
          set({
            loading: false,
            error: Array.isArray(message) ? message.join(', ') : message,
          });
        }
      },

      logout: () => {
        const refreshToken = getRefreshToken();
        if (refreshToken) {
          // Best-effort server-side revocation of the current refresh token.
          void identityApi.post('/auth/logout', { refreshToken }).catch(() => {
            // Local session is cleared regardless of whether revocation succeeds.
          });
        }
        clearTokens();
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          modules: [],
          permissionMode: 'org',
          loading: false,
          error: null,
          pendingModulesFetch: null,
          modulesFetched: false,
        });
      },

      /**
       * Shared consumer-channel OAuth sign-in (Google/Facebook). The identity
       * service verifies the provider token server-side and either links the
       * verified email to any existing account role or auto-registers the
       * account; tokens are issued exactly like a password login.
       */
      loginWithOAuth: async (provider, payload, remember) => {
        set({ loading: true, error: null });
        try {
          const response = await identityApi.post<{
            accessToken: string;
            refreshToken: string;
          }>(`/auth/oauth/${provider}`, { ...payload, channel: 'console' });
          persistTokens(response.data.accessToken, response.data.refreshToken, remember);
          const user = decodeUserFromAccessToken(response.data.accessToken);

          if (!user) {
            throw new Error('Invalid access token payload.');
          }

          set({
            accessToken: response.data.accessToken,
            refreshToken: response.data.refreshToken,
            user,
            selectedOrganisationId: user.roles?.includes('super_admin')
              ? undefined
              : (user.organizationId ?? null),
            loading: false,
            error: null,
          });
          get().fetchModules();
        } catch (err) {
          const message =
            (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
            'Social sign in failed';
          set({ loading: false, error: message });
        }
      },

      logoutAll: async () => {
        const refreshToken = getRefreshToken();
        try {
          if (refreshToken) {
            await identityApi.post('/auth/logout-all', { refreshToken });
          }
        } catch {
          // Fall through — clear the local session even if revocation fails.
        }
        clearTokens();
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          modules: [],
          permissionMode: 'org',
          loading: false,
          error: null,
          pendingModulesFetch: null,
          modulesFetched: false,
        });
      },

      bootstrap: () => {
        if (bootstrapInFlight) return bootstrapInFlight;

        bootstrapInFlight = (async () => {
          const initialAccessToken = getAccessToken();
          let refreshToken = getRefreshToken();

          if (!initialAccessToken && !refreshToken) {
            // Clear any user/modules left over from Zustand rehydration. A
            // session-only login whose browser session has ended deliberately
            // has no tokens — it must not look signed in from persisted state.
            set({
              accessToken: null,
              refreshToken: null,
              user: null,
              modules: [],
              permissionMode: 'org',
              pendingModulesFetch: null,
              modulesFetched: false,
            });
            return;
          }

          let accessToken = initialAccessToken;
          let user = accessToken ? decodeUserFromAccessToken(accessToken) : null;

          // The access token is short-lived (15 min by default) while the
          // refresh token lasts up to 7 days. When the access token has expired
          // (or is malformed) but a refresh token is still present, rotate the
          // pair instead of destroying the session. Previously this branch
          // called clearTokens(), so a returning user was logged out even
          // though their refresh token was perfectly valid.
          if (!user && refreshToken) {
            try {
              // Shared with the 401 interceptor, so bootstrap and an in-flight
              // request can never rotate the same refresh token concurrently.
              const pair = await refreshTokenPair();
              accessToken = pair.accessToken;
              refreshToken = pair.refreshToken;
              user = decodeUserFromAccessToken(accessToken);
            } catch {
              // The refresh token itself is invalid/expired/revoked — the
              // session is genuinely over.
              clearTokens();
              set({
                accessToken: null,
                refreshToken: null,
                user: null,
                modules: [],
                permissionMode: 'org',
                loading: false,
                error: null,
                pendingModulesFetch: null,
                modulesFetched: false,
              });
              return;
            }
          }

          if (!accessToken || !user) {
            clearTokens();
            set({
              accessToken: null,
              refreshToken: null,
              user: null,
              modules: [],
              permissionMode: 'org',
              pendingModulesFetch: null,
              modulesFetched: false,
            });
            return;
          }

          set({ accessToken, refreshToken, user, loading: false, error: null });

          // Refresh modules in the background, but only if they haven't been
          // loaded yet. Force-fetching on every navigation caused unnecessary
          // re-renders that collapsed sidebar submenus. The non-force call also
          // dedupes concurrent fetches via `pendingModulesFetch`, which prevents
          // a fetch/remount feedback loop (see ehealthwares/ui#84).
          if (user && get().modules.length === 0) {
            // Await so the post-login / remembered-module resolver sees the
            // real module list instead of falling back to the chooser.
            await get().fetchModules();
          }
        })().finally(() => {
          bootstrapInFlight = null;
        });

        return bootstrapInFlight;
      },

      fetchModules: async (force = false) => {
        if (
          !force &&
          (get().modules.length > 0 || get().pendingModulesFetch || get().modulesFetched)
        ) {
          return get().pendingModulesFetch ?? Promise.resolve();
        }

        const pending = (async () => {
          try {
            const meResponse = await identityApi.get<MeResponse>('/auth/me');
            const currentUser = get().user;
            set({
              modules: modulesForUser(currentUser, meResponse.data.modules),
              permissionMode: meResponse.data.permissionMode ?? 'org',
              // Sync permissions from /auth/me — the JWT token may not carry
              // the full grant (e.g. shop.pos, shop.pos.dispense, shop), so
              // the single source of truth is the /auth/me response.
              ...(currentUser
                ? {
                    user: {
                      ...currentUser,
                      permissions: meResponse.data.permissions ?? currentUser.permissions ?? [],
                      ...(meResponse.data.pictureUrl !== undefined
                        ? { pictureUrl: meResponse.data.pictureUrl }
                        : {}),
                      ...(meResponse.data.firstName !== undefined
                        ? { firstName: meResponse.data.firstName }
                        : {}),
                      ...(meResponse.data.lastName !== undefined
                        ? { lastName: meResponse.data.lastName }
                        : {}),
                    },
                  }
                : {}),
            });
          } catch {
            // Silently fail - modules will be empty until fetched. The
            // `modulesFetched` latch (set below) prevents a retry storm.
          } finally {
            // Mark the attempt as settled even on failure so callers
            // (bootstrap, team switcher, module landing) do not re-request
            // `/auth/me` on every navigation.
            set({ pendingModulesFetch: null, modulesFetched: true });
          }
        })();

        set({ pendingModulesFetch: pending });
        await pending;
      },

      setSelectedOrganisationId: (id) => set({ selectedOrganisationId: id }),

      updateUser: (patch) =>
        set((state) => ({ user: state.user ? { ...state.user, ...patch } : state.user })),
    }),
    {
      name: 'rxsoft-admin-auth',
      // Tokens live in the dedicated auth-token storage (see lib/auth-tokens),
      // so the persisted store must not duplicate them. Persisting the profile
      // and module context keeps the first paint warm; `bootstrap()` still
      // validates/refreshes the session and clears this when it is over.
      partialize: (state) => ({
        user: state.user,
        modules: state.modules,
        permissionMode: state.permissionMode,
        selectedOrganisationId: state.selectedOrganisationId,
      }),
    }
  )
);
