/**
 * Persists a business grant (Facebook Login for Business → WhatsApp assets)
 * with identity. The browser holds the grant; identity verifies the
 * `signedRequest` HMAC before storing, and never returns the token back.
 */

const IDENTITY_API_URL =
  (import.meta.env.VITE_IDENTITY_API_URL as string | undefined) || '/api/identity';

export type ProviderConnectionRecord = {
  id: string;
  provider: string;
  provider_user_id: string;
  organization_id: string | null;
  granted_scopes: string[];
  graph_domain: string | null;
  status: 'active' | 'revoked' | 'expired';
  token_expires_at: string | null;
  last_connected_at: string;
};

export type SaveProviderConnectionInput = {
  accessToken: string;
  signedRequest?: string | null;
  grantedScopes?: string | null;
  expiresIn?: number;
  graphDomain?: string | null;
  organizationId?: string | null;
};

export async function saveProviderConnection(
  provider: string,
  input: SaveProviderConnectionInput
): Promise<ProviderConnectionRecord> {
  if (!input.signedRequest) {
    throw new Error('The provider returned no signed request to verify.');
  }

  const response = await fetch(`${IDENTITY_API_URL}/auth/${provider}/business-connection`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      accessToken: input.accessToken,
      signedRequest: input.signedRequest,
      grantedScopes: input.grantedScopes ?? undefined,
      expiresIn: input.expiresIn,
      graphDomain: input.graphDomain ?? undefined,
      organizationId: input.organizationId ?? undefined,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `Could not save the connection (${response.status})${
        detail ? `: ${detail.slice(0, 160)}` : ''
      }`
    );
  }

  return (await response.json()) as ProviderConnectionRecord;
}
