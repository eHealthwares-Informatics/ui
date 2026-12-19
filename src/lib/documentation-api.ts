import { createAuthApiClient } from '@/lib/create-api-client';

/**
 * Dedicated API client for the Documentation module.
 *
 * The backend documentation module currently lives inside the conversation
 * service (at /api/documentation) and is expected to be extracted into its own
 * NestJS project. Keep base-URL configuration isolated here so pointing at the
 * standalone service is an env change only.
 */
export const DOCUMENTATION_API_BASE_URL =
  (import.meta.env.VITE_DOCUMENTATION_API_URL as string | undefined) ?? '/api/documentation';

export const documentationApi = createAuthApiClient({
  baseURL: DOCUMENTATION_API_BASE_URL,
  timeout: 15000,
});
