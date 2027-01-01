import { emrPublicApi } from '@/lib/emr-public-api';

/** Fetch the saved EMR clinician profile for an identity user (sign-up upsert). */
export async function fetchSignupProfile(userId: string): Promise<Record<string, unknown> | null> {
  try {
    const response = await emrPublicApi.get<{
      profile?: Record<string, unknown> | null;
    }>(`/staff/signup-profile/${encodeURIComponent(userId)}`);
    return response.data?.profile ?? null;
  } catch {
    return null;
  }
}
