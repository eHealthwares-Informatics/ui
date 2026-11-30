import { useQuery } from '@tanstack/react-query';
import { emrApi } from '@/lib/emr-api';

export type SpecialistSlot = {
  start: string;
  end: string;
};

export type SpecialistWithSlots = {
  id: string;
  staffNumber: string;
  firstName: string;
  lastName: string;
  name: string;
  department: string | null;
  specialty: string;
  slots: SpecialistSlot[];
};

type RawSlot = string | { start?: string; end?: string } | null;

type RawSpecialist = {
  id: string;
  staffNumber?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  department?: string | null;
  specialty?: string | null;
  slots?: RawSlot[] | null;
};

const DEFAULT_SLOT_MINUTES = 30;

/** Add minutes to an `HH:MM` time, clamping at the end of the day. */
function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(mins)) {
    return time;
  }
  const total = Math.min(hours * 60 + mins + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * The specialists endpoint returns bare start times (e.g. "09:00"), while other
 * consumers may return `{ start, end }`. Normalise both to an explicit window so
 * the UI always has an end time to submit.
 */
function normaliseSlot(raw: RawSlot): SpecialistSlot | null {
  if (!raw) {
    return null;
  }
  if (typeof raw === 'string') {
    return raw ? { start: raw, end: addMinutes(raw, DEFAULT_SLOT_MINUTES) } : null;
  }
  const start = raw.start?.trim();
  if (!start) {
    return null;
  }
  return { start, end: raw.end?.trim() || addMinutes(start, DEFAULT_SLOT_MINUTES) };
}

function normaliseSpecialist(raw: RawSpecialist): SpecialistWithSlots {
  const firstName = raw.firstName?.trim() ?? '';
  const lastName = raw.lastName?.trim() ?? '';
  const name =
    raw.name?.trim() || [firstName, lastName].filter(Boolean).join(' ').trim() || 'Specialist';
  const specialty = raw.specialty?.trim() || raw.department?.trim() || 'General Practice';

  return {
    id: raw.id,
    staffNumber: raw.staffNumber?.trim() ?? '',
    firstName,
    lastName,
    name,
    department: raw.department?.trim() || null,
    specialty,
    slots: (raw.slots ?? [])
      .map(normaliseSlot)
      .filter((slot): slot is SpecialistSlot => slot !== null),
  };
}

/** The endpoint returns either `Specialist[]` or `{ data: Specialist[] }`. */
function extractSpecialists(payload: unknown): SpecialistWithSlots[] {
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown })?.data)
      ? (payload as { data: unknown[] }).data
      : [];

  return (rows as RawSpecialist[]).filter((row) => Boolean(row?.id)).map(normaliseSpecialist);
}

export function useSpecialistsWithSlots(date: string, specialty?: string) {
  const query = useQuery({
    queryKey: ['emr', 'staff', 'specialists', date, specialty ?? ''],
    queryFn: async () => {
      const { data } = await emrApi.get<unknown>('/staff/specialists', {
        params: { date, specialty: specialty || undefined },
      });
      return extractSpecialists(data);
    },
    enabled: Boolean(date),
    staleTime: 30_000,
  });

  return {
    specialists: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
  };
}
