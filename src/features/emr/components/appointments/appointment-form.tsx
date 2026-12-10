import { Button, Group, Select, SimpleGrid, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { emrApi } from '@/lib/emr-api';
import { APPOINTMENT_TYPES, PRIORITIES, toSelectData } from '../../lib/emr-constants';
import { getApiErrorMessage } from '../../lib/emr-errors';
import { LocationPicker } from '../shared/location-picker';
import { PatientPicker, type PatientOption } from '../shared/patient-picker';
import { ReasonAutocomplete } from '../shared/reason-autocomplete';
import { StaffPicker, type StaffOption } from '../shared/staff-picker';
import {
  type SelectedSlot,
  SpecialistAvailabilityGrid,
  type SpecialistSlotSelection,
} from './SpecialistAvailabilityGrid';

export function AppointmentForm({
  onCreated,
  onClose,
  initialPatient,
  initialDate,
  defaultShowSchedule = false,
}: {
  onCreated?: (created?: Record<string, unknown>) => void;
  onClose: () => void;
  initialPatient?: PatientOption | null;
  initialDate?: string;
  defaultShowSchedule?: boolean;
}) {
  const queryClient = useQueryClient();
  const [patient, setPatient] = useState<PatientOption | null>(initialPatient ?? null);
  const [patientError, setPatientError] = useState<string | null>(null);
  const [provider, setProvider] = useState<StaffOption | null>(null);
  const [showSchedule, setShowSchedule] = useState(defaultShowSchedule);
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);

  const form = useForm({
    initialValues: {
      appointmentType: '',
      date: initialDate ?? '',
      startTime: '',
      endTime: '',
      priority: 'ROUTINE',
      reason: '',
      notes: '',
      scheduleLocation: '',
    },
    validate: {
      appointmentType: (value) => (value ? null : 'Appointment type is required'),
      date: (value) => (value ? null : 'Date is required'),
      startTime: (value) => (value ? null : 'Start time is required'),
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: typeof form.values) => {
      if (!patient) {
        setPatientError('Select a patient');
        throw new Error('Patient is required');
      }
      const { data } = await emrApi.post('/appointments', {
        patientId: patient.patientId,
        patientName: patient.patientName || undefined,
        appointmentType: values.appointmentType,
        date: values.date,
        startTime: values.startTime,
        endTime: values.endTime || undefined,
        providerId: provider?.id ?? undefined,
        providerName: provider?.staffName || undefined,
        priority: values.priority,
        reason: values.reason || undefined,
        notes: values.notes || undefined,
        // Same site: `locationId` drives tenant/location filtering, while
        // `scheduleLocation` is kept for the appointment slip/notifications.
        locationId: values.scheduleLocation || undefined,
        scheduleLocation: values.scheduleLocation || undefined,
      });
      return data;
    },
    onSuccess: (created) => {
      notifications.show({ message: 'Appointment scheduled', color: 'teal' });
      queryClient.invalidateQueries({ queryKey: ['emr', 'appointments'] });
      queryClient.invalidateQueries({ queryKey: ['emr', 'dashboard'] });
      onCreated?.(created as Record<string, unknown>);
      onClose();
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: getApiErrorMessage(error) });
    },
  });

  const handleSlotSelect = (slot: SpecialistSlotSelection) => {
    form.setFieldValue('date', slot.date);
    form.setFieldValue('startTime', slot.startTime);
    form.setFieldValue('endTime', slot.endTime);
    setProvider({
      id: slot.specialistId,
      staffId: slot.staffNumber,
      staffName: slot.specialistName,
      roleType: 'Doctor',
    });
    setSelectedSlot({ specialistId: slot.specialistId, startTime: slot.startTime });
  };

  return (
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
          error={patientError}
        />

        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Select
            label="Appointment type"
            required
            placeholder="Select type"
            data={toSelectData(APPOINTMENT_TYPES)}
            {...form.getInputProps('appointmentType')}
          />
          <Select
            label="Priority"
            placeholder="Select priority"
            data={toSelectData(PRIORITIES)}
            {...form.getInputProps('priority')}
          />
        </SimpleGrid>

        <Stack gap="xs">
          <Group justify="space-between" align="center">
            <Text size="sm" fw={500}>
              Provider availability
            </Text>
            <Button
              type="button"
              variant={showSchedule ? 'filled' : 'light'}
              size="compact-sm"
              leftSection={<CalendarClock size={16} />}
              onClick={() => setShowSchedule((open) => !open)}
            >
              {showSchedule ? 'Hide schedule' : 'Pick from schedule'}
            </Button>
          </Group>

          {showSchedule && (
            <SpecialistAvailabilityGrid
              date={form.values.date}
              onDateChange={(next) => {
                form.setFieldValue('date', next);
                setSelectedSlot(null);
              }}
              selectedSlot={selectedSlot}
              onSlotSelect={handleSlotSelect}
            />
          )}

          {selectedSlot && (
            <Text size="xs" c="teal">
              Slot selected — {form.values.date} at {form.values.startTime}
              {form.values.endTime ? `–${form.values.endTime}` : ''}. Adjust below if needed.
            </Text>
          )}
        </Stack>

        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <TextInput
            label="Date"
            required
            type="date"
            {...form.getInputProps('date')}
            onChange={(event) => {
              form.getInputProps('date').onChange(event);
              setSelectedSlot(null);
            }}
          />
          <TextInput label="Start time" required type="time" {...form.getInputProps('startTime')} />
          <TextInput label="End time" type="time" {...form.getInputProps('endTime')} />
        </SimpleGrid>

        <StaffPicker value={provider} onChange={setProvider} label="Provider" />

        <LocationPicker
          value={form.values.scheduleLocation || null}
          onChange={(id) => form.setFieldValue('scheduleLocation', id ?? '')}
          label="Schedule location"
          placeholder="Search a location to schedule at"
        />

        <ReasonAutocomplete
          label="Reason"
          value={form.values.reason}
          onChange={(next) => form.setFieldValue('reason', next)}
          source={{ queryKey: ['emr', 'appointments', 'reasons'], endpoint: '/appointments' }}
        />
        <Textarea label="Notes" autosize minRows={2} {...form.getInputProps('notes')} />

        {patient && (
          <Text size="xs" c="dimmed">
            Scheduling for {patient.patientId} — {patient.patientName}
          </Text>
        )}

        <Group justify="flex-end" mt="md">
          <Button variant="light" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Schedule Appointment
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
