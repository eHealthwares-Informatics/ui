import {
  request as playwrightRequest,
  expect,
  test,
  type APIRequestContext,
} from '@playwright/test';
import { adminCredentials } from '../../fixtures/data';
import { SignInPage } from '../../page-objects/sign-in.page';

/**
 * Role / permission matrix coverage.
 *
 * Signs in through the real UI once per identity role and asserts:
 *  - the session carries exactly the expected role;
 *  - the effective permissions match the role's permission grants
 *    (accounting for parent-prefix compression);
 *  - the /modules grid renders exactly the modules returned for the role;
 *  - permission-gated list pages no longer return "Insufficient role".
 *
 * Temporary users are created through the identity API for roles that do not
 * have a dedicated isolated account and deleted afterwards. TELE_* roles use
 * the seeded tele_* accounts when present (they live in a separate org).
 */

const EXPLICIT_BASE = process.env.E2E_ROLE_BASE_URL?.replace(/\/$/, '');
const APP_ORIGIN = EXPLICIT_BASE ?? 'http://localhost:5173';

function appUrl(path: string): string {
  return EXPLICIT_BASE ? `${EXPLICIT_BASE}${path}` : path;
}

type RoleInfo = { code: string; name: string; permissionCodes: string[] };
type RoleCase = {
  code: string;
  username: string;
  password: string;
  expectedPermissions: string[];
  temporary: boolean;
  userId?: string;
};

const TEMP_PASSWORD = 'QaRole!2027';

function permissionMatches(userPerm: string, requiredCode: string): boolean {
  if (userPerm === '*') return true;
  const userParts = userPerm.split('.');
  const requiredParts = requiredCode.split('.');
  for (let i = 0; i < userParts.length; i += 1) {
    if (userParts[i] === '*') {
      if (i === userParts.length - 1) return true;
      continue;
    }
    if (i >= requiredParts.length) return false;
    if (userParts[i] !== requiredParts[i]) return false;
  }
  return true;
}

function permissionsEquivalent(actual: string[], expected: string[]): boolean {
  return (
    expected.every((required) => actual.some((granted) => permissionMatches(granted, required))) &&
    actual.every((granted) => expected.some((required) => permissionMatches(granted, required)))
  );
}

let api: APIRequestContext;
let adminToken: string;
let roleCases: RoleCase[] = [];
const cleanupIds: string[] = [];

async function apiLogin(context: APIRequestContext, username: string, password: string) {
  const res = await context.post('/api/identity/auth/login', {
    data: { username, password },
  });
  if (!res.ok()) {
    return null;
  }
  return (await res.json()) as { accessToken: string };
}

async function clearSession(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.cookie.split(';').forEach((cookie) => {
      document.cookie = `${cookie.split('=')[0]}=; Max-Age=0; path=/`;
    });
  });
  await page.context().clearCookies();
}

async function signInAs(
  page: import('@playwright/test').Page,
  username: string,
  password: string
): Promise<void> {
  const signInPage = new SignInPage(page);
  await page.goto(appUrl('/sign-in'), { waitUntil: 'domcontentloaded' });
  await clearSession(page);
  await page.goto(appUrl('/sign-in'), { waitUntil: 'domcontentloaded' });
  await expect(signInPage.usernameInput).toBeVisible();
  await expect(signInPage.submitButton).toBeEnabled();
  await expect(page.locator('#rxsoft-loader')).toHaveCount(0);
  await signInPage.fillUsername(username);
  await signInPage.fillPassword(password);
  await signInPage.submitButton.click();
  await expect(page).not.toHaveURL(/\/sign-in/, { timeout: 30_000 });
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const store = JSON.parse(window.localStorage.getItem('rxsoft-admin-auth') || '{}');
          return store?.state?.user?.roles?.[0] ?? null;
        }),
      { timeout: 30_000 }
    )
    .not.toBeNull();
}

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('all identity roles — login, role, permissions and module visibility', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    api = await playwrightRequest.newContext({ baseURL: APP_ORIGIN });
    const creds =
      process.env.E2E_ROLE_ADMIN_USERNAME && process.env.E2E_ROLE_ADMIN_PASSWORD
        ? {
            username: process.env.E2E_ROLE_ADMIN_USERNAME,
            password: process.env.E2E_ROLE_ADMIN_PASSWORD,
          }
        : adminCredentials();
    const login = await apiLogin(api, creds.username, creds.password);
    if (!login) {
      throw new Error(`role QA could not log in as ${creds.username}`);
    }
    adminToken = login.accessToken;

    const rolesRes = await api.get('/api/identity/roles?limit=100', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(rolesRes.ok()).toBeTruthy();
    const adminOrgRoles = ((await rolesRes.json()).data ?? []) as RoleInfo[];

    // TELE roles live in the EHEALTHWARES org; read their role definitions via
    // a super-admin token when available.
    const superUsername = process.env.E2E_ROLE_SUPER_ADMIN_USERNAME ?? 'super_admin';
    const superPassword = process.env.E2E_ROLE_SUPER_ADMIN_PASSWORD ?? 'password';
    const superLogin = await apiLogin(api, superUsername, superPassword);
    const allRoles: RoleInfo[] = [...adminOrgRoles];
    if (superLogin) {
      const res = await api.get('/api/identity/roles?limit=100', {
        headers: { Authorization: `Bearer ${superLogin.accessToken}` },
      });
      if (res.ok()) {
        const rows = ((await res.json()).data ?? []) as RoleInfo[];
        for (const row of rows) {
          if (!allRoles.some((existing) => existing.code === row.code)) {
            allRoles.push(row);
          }
        }
      }
    }

    const teleAccounts: Record<string, string> = {
      TELE_LAB: 'tele_lab',
      TELE_PHARM: 'tele_pharm',
      TELE_DOC: 'tele_doc',
      TELE_NURSE: 'tele_nurse',
    };
    const stamp = Date.now().toString(36);
    for (const role of allRoles) {
      if (role.code.startsWith('TELE_')) {
        const username = teleAccounts[role.code];
        if (!username) continue;
        const existingLogin = await apiLogin(api, username, 'password');
        if (!existingLogin) continue;
        roleCases.push({
          code: role.code,
          username,
          password: 'password',
          expectedPermissions: role.permissionCodes ?? [],
          temporary: false,
        });
        continue;
      }

      const username = `qa.role.${role.code.toLowerCase()}.${stamp}`;
      const createRes = await api.post('/api/identity/users', {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: {
          username,
          password: TEMP_PASSWORD,
          email: `${username}@qa.ehealthwares.test`,
          firstName: 'QA',
          lastName: role.name,
          roleCodes: [role.code],
          isActive: true,
        },
      });
      expect(
        createRes.ok(),
        `create temp role user for ${role.code}: ${await createRes.text()}`
      ).toBeTruthy();
      const created = (await createRes.json()) as { id: string };
      cleanupIds.push(created.id);
      roleCases.push({
        code: role.code,
        username,
        password: TEMP_PASSWORD,
        expectedPermissions: role.permissionCodes ?? [],
        temporary: true,
        userId: created.id,
      });
    }

    expect(roleCases.length).toBeGreaterThan(0);
  });

  test.afterAll(async () => {
    for (const id of cleanupIds) {
      await api
        .delete(`/api/identity/users/${id}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
        .catch(() => undefined);
    }
    await api?.dispose();
  });

  test('every role signs in with its exact role, permissions and modules', async ({
    page,
  }, testInfo) => {
    testInfo.setTimeout(600_000);
    const failures: string[] = [];

    for (const roleCase of roleCases) {
      try {
        await signInAs(page, roleCase.username, roleCase.password);
        await expect
          .poll(
            async () =>
              page.evaluate(() => {
                const store = JSON.parse(window.localStorage.getItem('rxsoft-admin-auth') || '{}');
                return (store?.state?.modules ?? []).length;
              }),
            { timeout: 30_000 }
          )
          .toBeGreaterThan(0);

        const session = await page.evaluate(() => {
          const store = JSON.parse(window.localStorage.getItem('rxsoft-admin-auth') || '{}');
          const user = store?.state?.user ?? null;
          return {
            roles: (user?.roles ?? []) as string[],
            permissions: (user?.permissions ?? []) as string[],
            modules: ((store?.state?.modules ?? []) as Array<{ id: string }>).map((m) => m.id),
          };
        });

        expect(session.roles, `${roleCase.code}: role`).toEqual([roleCase.code]);
        if (roleCase.code === 'super_admin') {
          expect(
            session.permissions.length === 0 || session.permissions.includes('*'),
            `${roleCase.code}: super_admin permissions`
          ).toBe(true);
        } else {
          expect(
            permissionsEquivalent(session.permissions, roleCase.expectedPermissions),
            `${roleCase.code}: permissions mismatch (got ${session.permissions.join(', ')})`
          ).toBe(true);
        }

        await page.goto(appUrl('/modules'), { waitUntil: 'domcontentloaded' });
        await expect(page.getByTestId('module-grid')).toBeVisible({ timeout: 20_000 });
        const cards = await page
          .locator('[data-testid^="module-card-"][data-testid$="-title"]')
          .evaluateAll((nodes) =>
            nodes
              .map((node) => node.getAttribute('data-testid') ?? '')
              .map((id) => id.replace('module-card-', '').replace('-title', ''))
              .sort()
          );
        expect(cards, `${roleCase.code}: module cards`).toEqual([...session.modules].sort());
      } catch (error) {
        failures.push(`${roleCase.code}: ${(error as Error).message.split('\n')[0]}`);
        await clearSession(page).catch(() => undefined);
      }
    }

    expect(failures, failures.join('\n')).toEqual([]);
  });

  test('permission-gated lists load without "Insufficient role"', async ({ page }, testInfo) => {
    testInfo.setTimeout(180_000);
    const byCode = new Map(roleCases.map((roleCase) => [roleCase.code, roleCase]));

    const selectModule = async (moduleId: string): Promise<void> => {
      await page.goto(appUrl('/modules'), { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#rxsoft-loader')).toHaveCount(0, { timeout: 30_000 });
      await page.getByTestId(`module-card-${moduleId}`).click();
      await expect(page).toHaveURL(new RegExp(`/${moduleId}/dashboard`), { timeout: 30_000 });
      await expect(page.locator('#rxsoft-loader')).toHaveCount(0, { timeout: 30_000 });
    };

    const visitAndCheck = async (
      roleCode: string,
      moduleId: string,
      path: string,
      expectTable = true
    ): Promise<void> => {
      const roleCase = byCode.get(roleCode);
      if (!roleCase) return;
      await signInAs(page, roleCase.username, roleCase.password);
      await selectModule(moduleId);
      await page.goto(appUrl(path), { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1_200);
      await expect(page).toHaveURL(new RegExp(path.replace(/\//g, '\\/')));
      if (expectTable) {
        await expect(page.getByTestId('data-table-body')).toBeVisible({ timeout: 30_000 });
      }
      await expect(page.getByText('Insufficient role')).toHaveCount(0);
      await expect(page.getByText('Forbidden')).toHaveCount(0);
    };

    const requiredLists: Array<[string, string, string, boolean]> = [
      ['nurse', 'rxsoft', '/rxsoft/website-orders', true],
      ['doctor', 'rxsoft', '/rxsoft/orders', true],
      ['doctor', 'rxsoft', '/rxsoft/website-prescriptions', true],
      ['identity_admin', 'identity', '/identity/users', true],
      ['identity_admin', 'identity', '/identity/roles', true],
    ];

    for (const [roleCode, moduleId, path, expectTable] of requiredLists) {
      if (!byCode.has(roleCode)) continue;
      await visitAndCheck(roleCode, moduleId, path, expectTable);
    }

    const conversationAdmin = byCode.get('conversation_admin');
    if (conversationAdmin) {
      await signInAs(page, conversationAdmin.username, conversationAdmin.password);
      await selectModule('conversation');
      await page.goto(appUrl('/conversation/chats'), { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1_000);
      await expect(page.locator('a[href="/conversation/notification-templates"]')).not.toHaveCount(
        0
      );
    }
  });
});
