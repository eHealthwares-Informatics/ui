import { emrPublicApi } from '@/lib/emr-public-api';
import { DEFAULT_SPECIALITIES } from './clinician-signup-types';

/**
 * Speciality suggestions for the clinician sign-up form: specialities already
 * submitted by clinicians (EMR `staff/specialities`) merged with a curated
 * default list so the first sign-up still has options.
 */
export async function fetchSignupSpecialities(): Promise<string[]> {
  let submitted: string[] = [];
  try {
    const response = await emrPublicApi.get<unknown>('/staff/specialities');
    const payload = response.data as unknown[] | { data?: unknown[] } | null | undefined;
    const list = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : [];
    submitted = list.map((item) => String(item ?? '').trim()).filter(Boolean);
  } catch {
    submitted = [];
  }

  const seen = new Set(DEFAULT_SPECIALITIES.map((item) => item.toLowerCase()));
  const merged = [...DEFAULT_SPECIALITIES];
  for (const item of submitted) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => a.localeCompare(b));
}
