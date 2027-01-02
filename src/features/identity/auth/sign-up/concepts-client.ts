import axios from 'axios';

const CONCEPTS_BASE_URL =
  (import.meta.env.VITE_CONCEPTS_API_URL as string | undefined) ||
  'https://api.ehealthwares.com/concepts';

const conceptsApi = axios.create({
  baseURL: CONCEPTS_BASE_URL,
  timeout: 12000,
});

export type ConceptsCountry = { code: string; name: string };
export type ConceptsState = { code: string; name: string; countryCode?: string | null };
export type ConceptsFacility = {
  id: string;
  name: string;
  type: 'clinic' | 'hospital' | 'diagnostic' | 'pharmacy';
  country: string;
  state: string;
  address?: string;
  source: 'concepts';
  externalId?: string;
};

function unwrapArray<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (
    payload &&
    typeof payload === 'object' &&
    Array.isArray((payload as { data?: unknown }).data)
  ) {
    return (payload as { data: T[] }).data;
  }
  return [];
}

export async function fetchSignupCountries(): Promise<ConceptsCountry[]> {
  const response = await conceptsApi.get('/v1/countries');
  return unwrapArray<Record<string, unknown>>(response.data)
    .map((country) => ({
      code: String(country.code ?? ''),
      name: String(country.name ?? ''),
    }))
    .filter((country) => country.code && country.name);
}

export async function fetchSignupStates(countryCode: string): Promise<ConceptsState[]> {
  const response = await conceptsApi.get(`/v1/countries/${encodeURIComponent(countryCode)}/states`);
  return unwrapArray<Record<string, unknown>>(response.data)
    .map((state) => ({
      code: String(state.code ?? ''),
      name: String(state.name ?? ''),
      countryCode: (state.countryCode as string | null | undefined) ?? null,
    }))
    .filter((state) => state.code && state.name);
}

function facilityTypeFromLabel(label: string | null | undefined): ConceptsFacility['type'] {
  const value = String(label ?? '').toLowerCase();
  if (value.includes('pharm')) {
    return 'pharmacy';
  }
  if (value.includes('lab') || value.includes('diagnostic')) {
    return 'diagnostic';
  }
  if (value.includes('clinic')) {
    return 'clinic';
  }
  return 'hospital';
}

export async function searchSignupFacilities(params: {
  query: string;
  countryCode?: string;
  stateCode?: string;
  limit?: number;
}): Promise<ConceptsFacility[]> {
  const countryCode = params.countryCode || 'NG';
  const query = params.query.trim();
  if (countryCode !== 'NG' || query.length < 2) {
    return [];
  }
  const limit = params.limit ?? 12;
  const stateFilter = params.stateCode ? `EQUALS|${params.stateCode}|` : undefined;

  const requests = [
    conceptsApi.get('/v1/facilities', {
      params: {
        search: query,
        limit,
        ...(params.stateCode ? { state: params.stateCode } : {}),
      },
    }),
    conceptsApi.get('/v1/pharmacies', {
      params: {
        search: query,
        limit,
        ...(stateFilter ? { 'state.code': stateFilter } : {}),
      },
    }),
    conceptsApi.get('/v1/diagnostic-centers', {
      params: {
        search: query,
        limit,
        ...(stateFilter ? { 'state.code': stateFilter } : {}),
      },
    }),
  ];

  const settled = await Promise.allSettled(requests);
  const facilities: ConceptsFacility[] = [];
  let fulfilled = 0;

  const [facilityRes, pharmacyRes, diagnosticRes] = settled;

  if (facilityRes.status === 'fulfilled') {
    fulfilled += 1;
    for (const row of unwrapArray<Record<string, unknown>>(facilityRes.value.data)) {
      const id = String(row.facilityId ?? row.id ?? '');
      const name = String(row.facilityName ?? row.alternativeName ?? '').trim();
      if (!id || !name) {
        continue;
      }
      const state = (row.state as { name?: string } | null | undefined)?.name;
      const facilityType = row.facilityType as { name?: string; code?: string } | null | undefined;
      facilities.push({
        id: `facility-${id}`,
        name,
        type: facilityTypeFromLabel(facilityType?.name ?? facilityType?.code),
        country: 'Nigeria',
        state: state ?? '',
        source: 'concepts',
        externalId: id,
      });
    }
  }

  if (pharmacyRes.status === 'fulfilled') {
    fulfilled += 1;
    for (const row of unwrapArray<Record<string, unknown>>(pharmacyRes.value.data)) {
      const id = String(row.premisesId ?? row.id ?? '');
      const name = String(row.premisesName ?? '').trim();
      if (!id || !name) {
        continue;
      }
      const state = (row.state as { name?: string } | null | undefined)?.name;
      facilities.push({
        id: `pharmacy-${id}`,
        name,
        type: 'pharmacy',
        country: 'Nigeria',
        state: String(row.stateName ?? state ?? ''),
        address: row.premisesAddress ? String(row.premisesAddress) : undefined,
        source: 'concepts',
        externalId: id,
      });
    }
  }

  if (diagnosticRes.status === 'fulfilled') {
    fulfilled += 1;
    for (const row of unwrapArray<Record<string, unknown>>(diagnosticRes.value.data)) {
      const id = String(row.id ?? row.code ?? '');
      const name = String(row.name ?? '').trim();
      if (!id || !name) {
        continue;
      }
      const state = (row.state as { name?: string } | null | undefined)?.name;
      facilities.push({
        id: `diagnostic-${id}`,
        name,
        type: 'diagnostic',
        country: 'Nigeria',
        state: String(row.stateName ?? state ?? ''),
        address: row.address ? String(row.address) : undefined,
        source: 'concepts',
        externalId: id,
      });
    }
  }

  if (fulfilled === 0) {
    throw new Error('Could not load facilities from the concepts service.');
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  return facilities.filter((facility) => {
    const nameKey = facility.name.trim().toLowerCase();
    if (seenIds.has(facility.id) || seenNames.has(nameKey)) {
      return false;
    }
    seenIds.add(facility.id);
    seenNames.add(nameKey);
    return true;
  });
}
