import {
  ActionIcon,
  Autocomplete,
  Button,
  Card,
  Checkbox,
  Divider,
  Group,
  MultiSelect,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Tabs,
  Text,
  TextInput,
} from '@mantine/core';
import { Plus, Trash2 } from 'lucide-react';
import {
  CERTIFICATION_NAME_OPTIONS,
  CERTIFICATION_TYPE_OPTIONS,
  CLINICAL_PROFESSIONS,
  COUNTRIES,
  DAY_LABELS,
  DAY_OPTIONS,
  ENGAGEMENT_OPTIONS,
  PAYMENT_FREQUENCIES,
  type ClinicianProfileValues,
  type WeeklyScheduleEntry,
} from '../../lib/clinician-profile';
import { FileUploadField, type UploadedFile } from '../shared/file-upload-field';

function ScheduleCalendarPreview({ value }: { value: ClinicianProfileValues }) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const exceptionDates = new Set(value.scheduleExceptions.map((entry) => entry.date));
  const selectedWeekdays = new Set(value.weeklySchedule.flatMap((entry) => entry.days));
  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const monthLabel = today.toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const pad = (n: number) => String(n).padStart(2, '0');
  const isoDate = (day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;

  return (
    <Stack gap="xs" data-testid="clinician-schedule-calendar">
      <Text size="sm" fw={600}>
        {monthLabel}
      </Text>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 4,
        }}
      >
        {DAY_LABELS.map((label) => (
          <Text key={label} size="xs" c="dimmed" ta="center" fw={600}>
            {label}
          </Text>
        ))}
        {cells.map((day, index) => {
          if (day === null) {
            return <div key={`empty-${index}`} />;
          }
          const date = new Date(year, month, day);
          const weekday = date.getDay();
          const exception = exceptionDates.has(isoDate(day));
          const selected = value.hasCalendar && selectedWeekdays.has(weekday);
          return (
            <div
              key={`day-${day}`}
              data-testid={exception ? `calendar-exception-${day}` : `calendar-day-${day}`}
              style={{
                minHeight: 46,
                borderRadius: 6,
                border: '1px solid var(--app-line)',
                padding: 4,
                background: exception
                  ? 'var(--mantine-color-red-0)'
                  : selected
                    ? 'var(--mantine-color-blue-0)'
                    : undefined,
              }}
            >
              <Text size="xs" fw={selected || exception ? 600 : 400}>
                {day}
              </Text>
              {selected && (
                <Text size="10px" c="blue.7" lineClamp={2}>
                  {value.weeklySchedule
                    .filter((entry) => entry.days.includes(weekday))
                    .map((entry) => `${entry.from}-${entry.to}`)
                    .join(', ')}
                </Text>
              )}
              {exception && (
                <Text size="10px" c="red.7">
                  Exception
                </Text>
              )}
            </div>
          );
        })}
      </div>
    </Stack>
  );
}

export function ClinicianProfileFields({
  value,
  onChange,
  disabled = false,
}: {
  value: ClinicianProfileValues;
  onChange: (next: ClinicianProfileValues) => void;
  disabled?: boolean;
}) {
  const setField = <K extends keyof ClinicianProfileValues>(
    key: K,
    fieldValue: ClinicianProfileValues[K]
  ) => onChange({ ...value, [key]: fieldValue });

  const updateCertification = (
    index: number,
    patch: Partial<ClinicianProfileValues['certifications'][number]>
  ) => {
    const next = value.certifications.map((entry, entryIndex) =>
      entryIndex === index ? { ...entry, ...patch } : entry
    );
    setField('certifications', next);
  };

  const updateWeeklySchedule = (index: number, patch: Partial<WeeklyScheduleEntry>) => {
    setField(
      'weeklySchedule',
      value.weeklySchedule.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry
      )
    );
  };

  const updateException = (
    index: number,
    patch: Partial<ClinicianProfileValues['scheduleExceptions'][number]>
  ) => {
    setField(
      'scheduleExceptions',
      value.scheduleExceptions.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry
      )
    );
  };

  return (
    <Stack gap="md" data-testid="clinician-profile-fields">
      <Card withBorder p="md">
        <Text fw={600} mb="sm">
          Profile Introduction
        </Text>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label="Location"
            placeholder="City, country"
            data-testid="clinician-location"
            value={value.location}
            onChange={(event) => setField('location', event.currentTarget.value)}
            disabled={disabled}
          />
          <MultiSelect
            label="Countries worked at"
            placeholder="Select countries"
            data-testid="clinician-countries-worked-at"
            data={COUNTRIES}
            searchable
            clearable
            value={value.countriesWorkedAt}
            onChange={(next) => setField('countriesWorkedAt', next)}
            disabled={disabled}
          />
          <Select
            label="Country of Origin"
            placeholder="Select country"
            data-testid="clinician-country-of-origin"
            data={COUNTRIES}
            searchable
            clearable
            value={value.countryOfOrigin || null}
            onChange={(next) => setField('countryOfOrigin', next ?? '')}
            disabled={disabled}
          />
          <Select
            label="Country of Residence"
            placeholder="Select country"
            data-testid="clinician-country-of-residence"
            data={COUNTRIES}
            searchable
            clearable
            value={value.countryOfResidence || null}
            onChange={(next) => setField('countryOfResidence', next ?? '')}
            disabled={disabled}
          />
        </SimpleGrid>
      </Card>

      <Tabs defaultValue="experience" variant="outline">
        <Tabs.List>
          <Tabs.Tab value="experience">Experience</Tabs.Tab>
          <Tabs.Tab value="schedule">Schedule</Tabs.Tab>
          <Tabs.Tab value="payment">Payment Preference</Tabs.Tab>
          <Tabs.Tab value="engagement">Engagement</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="experience" pt="md">
          <Stack gap="md">
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <Autocomplete
                label="Clinical Profession"
                placeholder="Doctor, Nurse, Pharmacist, …"
                data-testid="clinician-clinical-profession"
                data={[...CLINICAL_PROFESSIONS]}
                value={value.clinicalProfession}
                onChange={(next) => setField('clinicalProfession', next)}
                disabled={disabled}
              />
              <TextInput
                label="Speciality"
                placeholder="e.g. Cardiology"
                data-testid="clinician-speciality"
                value={value.speciality}
                onChange={(event) => setField('speciality', event.currentTarget.value)}
                disabled={disabled}
              />
              <TextInput
                label="Year from Qualification"
                type="number"
                placeholder="e.g. 2015"
                data-testid="clinician-year-from-qualification"
                value={value.yearFromQualification}
                onChange={(event) => setField('yearFromQualification', event.currentTarget.value)}
                disabled={disabled}
              />
              <TextInput
                label="Year from Active experience"
                type="number"
                placeholder="e.g. 2017"
                data-testid="clinician-year-from-active-experience"
                value={value.yearFromActiveExperience}
                onChange={(event) =>
                  setField('yearFromActiveExperience', event.currentTarget.value)
                }
                disabled={disabled}
              />
            </SimpleGrid>

            <Divider label="Certifications" labelPosition="left" />
            {value.certifications.map((certification, index) => (
              <Card key={index} withBorder p="sm" data-testid={`clinician-certification-${index}`}>
                <Stack gap="sm">
                  <Group justify="space-between">
                    <Text size="sm" fw={600}>
                      Certification {index + 1}
                    </Text>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label="Remove certification"
                      data-testid={`clinician-certification-remove-${index}`}
                      disabled={disabled}
                      onClick={() =>
                        setField(
                          'certifications',
                          value.certifications.filter((_, i) => i !== index)
                        )
                      }
                    >
                      <Trash2 size={15} />
                    </ActionIcon>
                  </Group>
                  <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                      label="Certification name"
                      placeholder="Select certification or Other"
                      data-testid={`clinician-certification-name-${index}`}
                      data={[...CERTIFICATION_NAME_OPTIONS]}
                      searchable
                      clearable
                      value={certification.name || null}
                      onChange={(next) =>
                        updateCertification(index, { name: next ?? '', otherName: '' })
                      }
                      disabled={disabled}
                    />
                    <Select
                      label="Certification type"
                      placeholder="Select type"
                      data-testid={`clinician-certification-type-${index}`}
                      data={[...CERTIFICATION_TYPE_OPTIONS]}
                      searchable
                      clearable
                      value={certification.type || null}
                      onChange={(next) => updateCertification(index, { type: next ?? '' })}
                      disabled={disabled}
                    />
                  </SimpleGrid>
                  {certification.name === 'Other' && (
                    <TextInput
                      label="Enter certification name"
                      data-testid={`clinician-certification-other-name-${index}`}
                      value={certification.otherName ?? ''}
                      onChange={(event) =>
                        updateCertification(index, { otherName: event.currentTarget.value })
                      }
                      disabled={disabled}
                    />
                  )}
                  <FileUploadField
                    label="Certification document"
                    accept="image/*,application/pdf"
                    disabled={disabled}
                    value={
                      certification.fileUrl
                        ? {
                            url: certification.fileUrl,
                            name: certification.fileName || 'certification',
                          }
                        : undefined
                    }
                    onChange={(file) => {
                      const uploaded = Array.isArray(file) ? file[0] : file;
                      updateCertification(index, {
                        fileUrl: (uploaded as UploadedFile | undefined)?.url ?? '',
                        fileName: (uploaded as UploadedFile | undefined)?.name ?? '',
                      });
                    }}
                  />
                </Stack>
              </Card>
            ))}
            <Button
              variant="light"
              size="xs"
              leftSection={<Plus size={14} />}
              data-testid="clinician-add-certification"
              disabled={disabled}
              onClick={() =>
                setField('certifications', [...value.certifications, { name: '', type: '' }])
              }
            >
              Add certification
            </Button>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="schedule" pt="md">
          <Stack gap="md">
            <Switch
              label="Has Calendar"
              description="Show the clinician's availability on the calendar."
              data-testid="clinician-has-calendar"
              checked={value.hasCalendar}
              onChange={(event) => setField('hasCalendar', event.currentTarget.checked)}
              disabled={disabled}
            />

            <Divider label="Add Schedule (Weekly)" labelPosition="left" />
            {value.weeklySchedule.map((entry, index) => (
              <Card
                key={index}
                withBorder
                p="sm"
                data-testid={`clinician-weekly-schedule-${index}`}
              >
                <Stack gap="sm">
                  <Group justify="space-between">
                    <Text size="sm" fw={600}>
                      Schedule {index + 1}
                    </Text>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label="Remove schedule"
                      disabled={disabled}
                      onClick={() =>
                        setField(
                          'weeklySchedule',
                          value.weeklySchedule.filter((_, i) => i !== index)
                        )
                      }
                    >
                      <Trash2 size={15} />
                    </ActionIcon>
                  </Group>
                  <MultiSelect
                    label="Days of week"
                    data-testid={`clinician-schedule-days-${index}`}
                    data={DAY_OPTIONS}
                    value={entry.days.map(String)}
                    onChange={(next) =>
                      updateWeeklySchedule(index, {
                        days: next.map((day) => Number(day)),
                      })
                    }
                    disabled={disabled}
                  />
                  <SimpleGrid cols={2}>
                    <TextInput
                      label="From"
                      type="time"
                      data-testid={`clinician-schedule-from-${index}`}
                      value={entry.from}
                      onChange={(event) =>
                        updateWeeklySchedule(index, { from: event.currentTarget.value })
                      }
                      disabled={disabled}
                    />
                    <TextInput
                      label="To"
                      type="time"
                      data-testid={`clinician-schedule-to-${index}`}
                      value={entry.to}
                      onChange={(event) =>
                        updateWeeklySchedule(index, { to: event.currentTarget.value })
                      }
                      disabled={disabled}
                    />
                  </SimpleGrid>
                </Stack>
              </Card>
            ))}
            <Button
              variant="light"
              size="xs"
              leftSection={<Plus size={14} />}
              data-testid="clinician-add-schedule"
              disabled={disabled}
              onClick={() =>
                setField('weeklySchedule', [
                  ...value.weeklySchedule,
                  { days: [], from: '09:00', to: '17:00' },
                ])
              }
            >
              Add Schedule
            </Button>

            <Divider label="Add Exception" labelPosition="left" />
            {value.scheduleExceptions.map((entry, index) => (
              <Card
                key={index}
                withBorder
                p="sm"
                data-testid={`clinician-schedule-exception-${index}`}
              >
                <Stack gap="sm">
                  <Group justify="space-between">
                    <Text size="sm" fw={600}>
                      Exception {index + 1}
                    </Text>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label="Remove exception"
                      disabled={disabled}
                      onClick={() =>
                        setField(
                          'scheduleExceptions',
                          value.scheduleExceptions.filter((_, i) => i !== index)
                        )
                      }
                    >
                      <Trash2 size={15} />
                    </ActionIcon>
                  </Group>
                  <SimpleGrid cols={{ base: 1, sm: 3 }}>
                    <TextInput
                      label="Date"
                      type="date"
                      data-testid={`clinician-exception-date-${index}`}
                      value={entry.date}
                      onChange={(event) =>
                        updateException(index, { date: event.currentTarget.value })
                      }
                      disabled={disabled}
                    />
                    <TextInput
                      label="From"
                      type="time"
                      value={entry.from ?? ''}
                      onChange={(event) =>
                        updateException(index, { from: event.currentTarget.value })
                      }
                      disabled={disabled}
                    />
                    <TextInput
                      label="To"
                      type="time"
                      value={entry.to ?? ''}
                      onChange={(event) =>
                        updateException(index, { to: event.currentTarget.value })
                      }
                      disabled={disabled}
                    />
                  </SimpleGrid>
                  <TextInput
                    label="Note"
                    placeholder="Optional note"
                    value={entry.note ?? ''}
                    onChange={(event) =>
                      updateException(index, { note: event.currentTarget.value })
                    }
                    disabled={disabled}
                  />
                </Stack>
              </Card>
            ))}
            <Button
              variant="light"
              size="xs"
              leftSection={<Plus size={14} />}
              data-testid="clinician-add-exception"
              disabled={disabled}
              onClick={() =>
                setField('scheduleExceptions', [
                  ...value.scheduleExceptions,
                  { date: '', from: '', to: '', note: '' },
                ])
              }
            >
              Add exception
            </Button>

            {value.hasCalendar ? (
              <ScheduleCalendarPreview value={value} />
            ) : (
              <Text size="sm" c="dimmed" data-testid="clinician-calendar-disabled">
                Turn on “Has Calendar” to preview the selected schedule.
              </Text>
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="payment" pt="md">
          <Stack gap="md">
            <Select
              label="Frequency"
              placeholder="Select payment frequency"
              data-testid="clinician-payment-frequency"
              data={[...PAYMENT_FREQUENCIES]}
              value={value.paymentFrequency || null}
              onChange={(next) => setField('paymentFrequency', next ?? '')}
              disabled={disabled}
            />
            <Divider label="Bank Details" labelPosition="left" />
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <Select
                label="Country"
                placeholder="Select bank country"
                data-testid="clinician-bank-country"
                data={COUNTRIES}
                searchable
                clearable
                value={value.bankCountry || null}
                onChange={(next) => setField('bankCountry', next ?? '')}
                disabled={disabled}
              />
              <TextInput
                label="Bank Name"
                placeholder="Bank name"
                data-testid="clinician-bank-name"
                value={value.bankName}
                onChange={(event) => setField('bankName', event.currentTarget.value)}
                disabled={disabled}
              />
              <TextInput
                label="Account Number"
                placeholder="Account number"
                data-testid="clinician-bank-account-number"
                value={value.bankAccountNumber}
                onChange={(event) => setField('bankAccountNumber', event.currentTarget.value)}
                disabled={disabled}
              />
            </SimpleGrid>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="engagement" pt="md">
          <Checkbox.Group
            label="Engagement"
            description="Select the ways this clinician can engage."
            data-testid="clinician-engagements"
            value={value.engagements}
            onChange={(next) => setField('engagements', next)}
          >
            <Stack gap="xs" mt="sm">
              {ENGAGEMENT_OPTIONS.map((option) => (
                <Checkbox
                  key={option}
                  value={option}
                  label={option}
                  disabled={disabled}
                  data-testid={`clinician-engagement-${option
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')}`}
                />
              ))}
            </Stack>
          </Checkbox.Group>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
