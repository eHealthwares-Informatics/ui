import {
  Button,
  Group,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { emrApi } from '@/lib/emr-api';
import { useAuthStore } from '@/stores/auth-store';
import { ENCOUNTER_TYPES, toSelectData } from '../../lib/emr-constants';
import { getApiErrorMessage } from '../../lib/emr-errors';
import { PatientPicker, type PatientOption } from '../shared/patient-picker';
import { ReasonAutocomplete } from '../shared/reason-autocomplete';
import {
  StaffPicker,
  toStaffOption,
  useStaffByUserId,
  type StaffOption,
} from '../shared/staff-picker';

/** Format a date as the naive wall-clock string a `datetime-local` input wants. */
function toDatetimeLocal(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function EncounterForm({
  opened,
  onClose,
  onCreated,
  visit,
  initialPatient,
  defaultEncounterType = 'CONSULTATION',
}: {
  opened: boolean;
  onClose: () => void;
  onCreated?: (record?: Record<string, unknown>) => void;
  /** When recording against a visit: locks the patient and links the encounter. */
  visit?: { id: string; patientId: string; patientName?: string | null };
  /** Pre-selected patient when the form is opened outside a visit. */
  initialPatient?: PatientOption | null;
  /** Encounter type selected when the form opens (Consultation by default). */
  defaultEncounterType?: string;
}) {
  const queryClient = useQueryClient();
  const authUser = useAuthStore((state) => state.user);
  // Default the provider to the signed-in practitioner; still changeable.
  const currentStaff = useStaffByUserId(authUser?.id);

  const patientFromVisit = visit
    ? { id: '', patientId: visit.patientId, patientName: visit.patientName ?? '' }
    : null;

  const [patient, setPatient] = useState<PatientOption | null>(
    patientFromVisit ?? initialPatient ?? null
  );
  const [patientError, setPatientError] = useState<string | null>(null);
  const [provider, setProvider] = useState<StaffOption | null>(
    currentStaff ? toStaffOption(currentStaff) : null
  );
  // Only auto-fill the provider once per open, so clearing it stays cleared.
  const providerDefaultApplied = useRef(false);

  const form = useForm({
    initialValues: {
      encounterType: defaultEncounterType,
      encounterDatetime: toDatetimeLocal(new Date()),
      reason: '',
      notes: '',
    },
    validate: {
      encounterType: (value) => (value ? null : 'Encounter type is required'),
    },
  });

  // Reset the modal to a clean, pre-filled state every time it opens so a
  // previous session's patient/provider/notes never leak into the next one.
  useEffect(() => {
    if (!opened) {
      return;
    }
    setPatient(patientFromVisit ?? initialPatient ?? null);
    setPatientError(null);
    setProvider(currentStaff ? toStaffOption(currentStaff) : null);
    providerDefaultApplied.current = Boolean(currentStaff);
    form.setValues({
      encounterType: defaultEncounterType,
      encounterDatetime: toDatetimeLocal(new Date()),
      reason: '',
      notes: '',
    });
    form.clearErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  // The signed-in staff record may resolve after the modal first opens (or be
  // cached later); fill the provider as soon as it is available.
  useEffect(() => {
    if (opened && !providerDefaultApplied.current && currentStaff) {
      providerDefaultApplied.current = true;
      setProvider(toStaffOption(currentStaff));
    }
  }, [opened, currentStaff]);

  const mutation = useMutation({
    mutationFn: async (values: typeof form.values) => {
      if (!patient) {
        setPatientError('Select a patient');
        throw new Error('Patient is required');
      }
      const { data } = await emrApi.post('/encounters', {
        patientId: patient.patientId,
        visitId: visit?.id,
        encounterType: values.encounterType,
        providerId: provider?.id ?? undefined,
        providerName: provider?.staffName || undefined,
        // `datetime-local` gives a naive wall-clock string ("2025-10-30T12:41");
        // convert in the browser's timezone to a real UTC instant so the server
        // doesn't reinterpret it in its own zone (the GMT+1 timer bug).
        encounterDatetime: values.encounterDatetime
          ? new Date(values.encounterDatetime).toISOString()
          : undefined,
        reason: values.reason || undefined,
        notes: values.notes || undefined,
      });
      return data;
    },
    onSuccess: (record) => {
      notifications.show({ message: 'Encounter recorded', color: 'teal' });
      queryClient.invalidateQueries({ queryKey: ['emr', 'encounters'] });
      queryClient.invalidateQueries({ queryKey: ['emr', 'visits'] });
      if (visit) {
        void queryClient.invalidateQueries({
          queryKey: ['emr', 'visits', visit.id, 'encounters'],
        });
      }
      onCreated?.({
        ...(record as Record<string, unknown>),
        patientName: patient?.patientName ?? null,
      });
      onClose();
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: getApiErrorMessage(error) });
    },
  });

  return (
    <Modal opened={opened} onClose={onClose} title="Record Encounter" size="lg" centered>
      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack gap="sm">
          <PatientPicker
            value={patient}
            onChange={(next) => {
              setPatient(next);
              if (next) {
                setPatientError(null);
              }
            }}
            required
            disabled={Boolean(visit)}
            error={patientError}
          />

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Select
              label="Encounter type"
              required
              placeholder="Select type"
              data={toSelectData(ENCOUNTER_TYPES)}
              {...form.getInputProps('encounterType')}
            />
            <StaffPicker value={provider} onChange={setProvider} label="Provider" />
          </SimpleGrid>

          <TextInput
            label="Encounter date & time"
            type="datetime-local"
            {...form.getInputProps('encounterDatetime')}
          />

          <ReasonAutocomplete
            label="Reason"
            value={form.values.reason}
            onChange={(next) => form.setFieldValue('reason', next)}
            source={{ queryKey: ['emr', 'encounters', 'reasons'], endpoint: '/encounters' }}
            placeholder="Search previous reasons or type a presenting complaint"
          />
          <Textarea label="Notes" autosize minRows={2} {...form.getInputProps('notes')} />

          {patient && (
            <Text size="xs" c="dimmed">
              Recording encounter for {patient.patientId} — {patient.patientName}
            </Text>
          )}

          <Group justify="flex-end" mt="md">
            <Button variant="light" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Record &amp; Start Timer
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
