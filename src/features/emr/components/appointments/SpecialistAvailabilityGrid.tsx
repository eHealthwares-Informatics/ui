import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { CalendarX2, Stethoscope } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  type SpecialistSlot,
  type SpecialistWithSlots,
  useSpecialistsWithSlots,
} from '../../hooks/useSpecialistsWithSlots';
import { getApiErrorMessage } from '../../lib/emr-errors';

export type SpecialistSlotSelection = {
  specialistId: string;
  specialistName: string;
  staffNumber: string;
  specialty: string;
  date: string;
  startTime: string;
  endTime: string;
};

export type SelectedSlot = {
  specialistId: string;
  startTime: string;
};

export function SpecialistAvailabilityGrid({
  date,
  onDateChange,
  onSlotSelect,
  selectedSlot,
}: {
  date: string;
  onDateChange: (date: string) => void;
  onSlotSelect: (selection: SpecialistSlotSelection) => void;
  selectedSlot?: SelectedSlot | null;
}) {
  const [specialty, setSpecialty] = useState('');

  const allQuery = useSpecialistsWithSlots(date);
  const filteredQuery = useSpecialistsWithSlots(date, specialty || undefined);

  const specialtyOptions = useMemo(() => {
    const unique = new Set(
      allQuery.specialists.map((specialist) => specialist.specialty).filter(Boolean)
    );
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [allQuery.specialists]);

  const { specialists, isLoading, error } = filteredQuery;

  const isSelected = (specialist: SpecialistWithSlots, slot: SpecialistSlot) =>
    selectedSlot?.specialistId === specialist.id && selectedSlot?.startTime === slot.start;

  return (
    <Stack gap="sm">
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <DatePickerInput
          label="Available date"
          placeholder="Pick a date"
          value={date || null}
          onChange={(value) => onDateChange(value ?? '')}
          valueFormat="ddd, MMM D, YYYY"
          clearable={false}
        />
        <Select
          label="Specialty"
          placeholder="All specialties"
          data={specialtyOptions}
          value={specialty || null}
          onChange={(value) => setSpecialty(value ?? '')}
          clearable
          searchable
          leftSection={<Stethoscope size={16} />}
        />
      </SimpleGrid>

      {isLoading ? (
        <Group justify="center" py="xl">
          <Loader size="sm" />
          <Text size="sm" c="dimmed">
            Loading specialists…
          </Text>
        </Group>
      ) : error ? (
        <Alert color="red" title="Could not load specialists">
          {getApiErrorMessage(error)}
        </Alert>
      ) : specialists.length === 0 ? (
        <Alert color="gray" icon={<CalendarX2 size={16} />}>
          No specialists have availability on this date.
        </Alert>
      ) : (
        <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }}>
          {specialists.map((specialist) => (
            <Card key={specialist.id} withBorder radius="md" padding="md">
              <Stack gap="xs">
                <Group justify="space-between" align="flex-start" wrap="nowrap">
                  <Stack gap={2}>
                    <Text fw={600}>{specialist.name}</Text>
                    <Text size="xs" c="dimmed">
                      {specialist.staffNumber
                        ? `${specialist.staffNumber} · ${specialist.specialty}`
                        : specialist.specialty}
                    </Text>
                  </Stack>
                  {specialist.department && (
                    <Badge variant="light" size="sm">
                      {specialist.department}
                    </Badge>
                  )}
                </Group>

                {specialist.slots.length === 0 ? (
                  <Text size="xs" c="dimmed">
                    No slots available.
                  </Text>
                ) : (
                  <Group gap={4}>
                    {specialist.slots.map((slot) => (
                      <Button
                        key={`${specialist.id}-${slot.start}`}
                        size="compact-xs"
                        variant={isSelected(specialist, slot) ? 'filled' : 'light'}
                        title={`${slot.start}–${slot.end}`}
                        aria-label={`Book ${specialist.name} at ${slot.start}`}
                        onClick={() =>
                          onSlotSelect({
                            specialistId: specialist.id,
                            specialistName: specialist.name,
                            staffNumber: specialist.staffNumber,
                            specialty: specialist.specialty,
                            date,
                            startTime: slot.start,
                            endTime: slot.end,
                          })
                        }
                      >
                        {slot.start}
                      </Button>
                    ))}
                  </Group>
                )}
              </Stack>
            </Card>
          ))}
        </SimpleGrid>
      )}
    </Stack>
  );
}
