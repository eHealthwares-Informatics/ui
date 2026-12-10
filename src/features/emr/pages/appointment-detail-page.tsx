import {
  Alert,
  Anchor,
  Badge,
  Card,
  Group,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { AlertCircle } from 'lucide-react';
import { RxPage } from '@/components/page/rx-page';
import { emrApi } from '@/lib/emr-api';
import { AppointmentRowActions } from '../components/appointments/appointment-actions';
import { AppointmentCallButton } from '../components/appointments/appointment-call-button';
import { BeginVisitButton } from '../components/appointments/begin-visit-button';
import { PrintAppointmentButton } from '../components/appointments/print-appointment';
import { PatientLink } from '../components/shared/patient-link';
import { StatusBadge } from '../components/shared/status-badge';
import { formatEnum } from '../lib/emr-constants';
import type { Appointment } from '../lib/emr-types';

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Stack gap={2}>
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Text size="sm">{value || '—'}</Text>
    </Stack>
  );
}

const fmt = (value: unknown) => {
  if (!value) {
    return '—';
  }
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString();
};

/** Routed appointment detail — replaces the old read-only view modal. */
export function AppointmentDetailPage() {
  const navigate = useNavigate();
  const { appointmentId } = useParams({
    from: '/_authenticated/emr/appointments/$appointmentId',
  });

  const appointmentQuery = useQuery({
    queryKey: ['emr', 'appointments', appointmentId],
    queryFn: async () => {
      const { data } = await emrApi.get<Appointment>(`/appointments/${appointmentId}`);
      return data;
    },
    enabled: Boolean(appointmentId),
  });

  const appointment = appointmentQuery.data;
  const visitId = appointment?.visitId ?? null;
  const locationId = appointment?.locationId ?? appointment?.scheduleLocation ?? null;

  const locationQuery = useQuery({
    queryKey: ['emr', 'locations', locationId],
    queryFn: async () => {
      const res = await emrApi.get<
        { code?: string; name?: string } | { data?: { code?: string; name?: string } }
      >(`/locations/${locationId}`);
      // The EMR `/locations/:id` proxy returns the location directly; some
      // callers wrap it in `data`.
      const body = res.data as { data?: { code?: string; name?: string } } & {
        code?: string;
        name?: string;
      };
      return body?.data ?? body ?? null;
    },
    enabled: Boolean(locationId),
    staleTime: 60_000,
  });

  const visitQuery = useQuery({
    queryKey: ['emr', 'visits', visitId],
    queryFn: async () => {
      const { data } = await emrApi.get<Record<string, unknown>>(`/visits/${visitId}`);
      const wrapped = data as { data?: Record<string, unknown> };
      return (wrapped?.data ?? data) as Record<string, unknown>;
    },
    enabled: Boolean(visitId),
  });

  const encountersQuery = useQuery({
    queryKey: ['emr', 'encounters', 'by-visit', visitId],
    queryFn: async () => {
      const res = await emrApi.get<{ data: Array<Record<string, unknown>> }>('/encounters', {
        params: { visitId, limit: 50, sortBy: 'createdAt', sortOrder: 'desc' },
      });
      return res.data.data;
    },
    enabled: Boolean(visitId),
  });

  const breadcrumbs = [
    { label: 'EMR' },
    { label: 'Appointments', href: '/emr/appointments' },
    { label: appointment?.appointmentNumber ?? 'Appointment' },
  ];

  if (appointmentQuery.isLoading) {
    return (
      <RxPage breadcrumbs={breadcrumbs} title="">
        <Stack gap="md" data-testid="appointment-detail-loading">
          <Skeleton height={150} radius="md" />
          <Skeleton height={180} radius="md" />
        </Stack>
      </RxPage>
    );
  }

  if (appointmentQuery.isError || !appointment) {
    return (
      <RxPage breadcrumbs={breadcrumbs} title="Appointment">
        <Alert
          color="red"
          icon={<AlertCircle size={16} />}
          title="Unable to load appointment"
          data-testid="appointment-detail-error"
        >
          {appointmentQuery.error instanceof Error
            ? appointmentQuery.error.message
            : 'Appointment not found.'}
        </Alert>
      </RxPage>
    );
  }

  const location = locationQuery.data;
  const locationLabel = location
    ? [location.code, location.name].filter(Boolean).join(' · ')
    : (locationId ?? '—');
  const canCheckIn = appointment.status === 'SCHEDULED' || appointment.status === 'CHECKED_IN';
  const encounters = encountersQuery.data ?? [];
  const visit = visitQuery.data;

  return (
    <RxPage
      breadcrumbs={breadcrumbs}
      title={`Appointment ${appointment.appointmentNumber}`}
      description={`${appointment.patientName} · ${appointment.date} ${appointment.startTime}`}
      actions={
        <Group gap="xs" wrap="wrap" data-testid="appointment-detail-actions">
          <PrintAppointmentButton appointmentId={appointment.id} />
          {canCheckIn && (
            <AppointmentCallButton
              patientMrn={appointment.patientId}
              conversationId={
                (appointment as Appointment & { conversationId?: string | null }).conversationId
              }
            />
          )}
          {canCheckIn && <BeginVisitButton appointmentId={appointment.id} />}
          <AppointmentRowActions row={appointment as unknown as Record<string, unknown>} hideView />
        </Group>
      }
    >
      <Stack gap="lg" data-testid="appointment-detail-page">
        <Card withBorder radius="md" padding="lg">
          <Group gap="xs" wrap="wrap" mb="md">
            <Badge variant="light">{appointment.appointmentNumber}</Badge>
            <Badge variant="light" color="grape">
              {formatEnum(appointment.appointmentType)}
            </Badge>
            <StatusBadge value={appointment.priority} kind="priority" />
            <StatusBadge value={appointment.status} kind="appointment" />
          </Group>

          <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
            <DetailRow
              label="Patient"
              value={<PatientLink mrn={appointment.patientId} label={appointment.patientName} />}
            />
            <DetailRow label="MRN" value={appointment.patientId} />
            <DetailRow label="Type" value={formatEnum(appointment.appointmentType)} />
            <DetailRow label="Date" value={appointment.date} />
            <DetailRow
              label="Time"
              value={`${appointment.startTime}${appointment.endTime ? ` – ${appointment.endTime}` : ''}`}
            />
            <DetailRow label="Provider" value={appointment.providerName} />
            <DetailRow label="Location" value={locationLabel} />
            <DetailRow
              label="Priority"
              value={<StatusBadge value={appointment.priority} kind="priority" />}
            />
            <DetailRow
              label="Status"
              value={<StatusBadge value={appointment.status} kind="appointment" />}
            />
            <DetailRow label="Created" value={fmt(appointment.createdAt)} />
            <DetailRow label="Updated" value={fmt(appointment.updatedAt)} />
          </SimpleGrid>

          {appointment.reason ? (
            <Stack gap={2} mt="md">
              <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                Reason
              </Text>
              <Text size="sm">{appointment.reason}</Text>
            </Stack>
          ) : null}
          {appointment.notes ? (
            <Stack gap={2} mt="md">
              <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                Notes
              </Text>
              <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                {appointment.notes}
              </Text>
            </Stack>
          ) : null}
        </Card>

        <Card withBorder radius="md" padding="lg">
          <Group justify="space-between" mb="sm">
            <Title order={4}>Visit</Title>
            {visitId ? (
              <Anchor
                component="button"
                type="button"
                size="sm"
                onClick={() => void navigate({ to: '/emr/visits/$visitId', params: { visitId } })}
                data-testid="appointment-detail-visit-link"
              >
                Open visit
              </Anchor>
            ) : null}
          </Group>

          {!visitId ? (
            <Text size="sm" c="dimmed">
              No visit started yet. Use Begin Visit to check the patient in.
            </Text>
          ) : visitQuery.isLoading ? (
            <Skeleton height={80} radius="sm" />
          ) : visit ? (
            <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
              <DetailRow label="Visit #" value={String(visit.visitNumber ?? visit.id ?? '—')} />
              <DetailRow label="Visit type" value={formatEnum(String(visit.visitType ?? '—'))} />
              <DetailRow label="Started" value={fmt(visit.startDatetime)} />
              <DetailRow label="Status" value={<StatusBadge value={visit.status} kind="visit" />} />
            </SimpleGrid>
          ) : (
            <Text size="sm" c="red">
              Could not load visit.
            </Text>
          )}
        </Card>

        <Card withBorder radius="md" padding="lg">
          <Group justify="space-between" mb="sm">
            <Title order={4}>Encounters ({encounters.length})</Title>
          </Group>
          {!visitId ? (
            <Text size="sm" c="dimmed">
              Encounters appear once a visit has started.
            </Text>
          ) : encountersQuery.isLoading ? (
            <Skeleton height={80} radius="sm" />
          ) : (
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Encounter #</Table.Th>
                  <Table.Th>Type</Table.Th>
                  <Table.Th>Datetime</Table.Th>
                  <Table.Th>Provider</Table.Th>
                  <Table.Th>Reason</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {encounters.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={5}>No encounters recorded for this visit.</Table.Td>
                  </Table.Tr>
                ) : (
                  encounters.map((row) => (
                    <Table.Tr
                      key={String(row.id)}
                      style={{ cursor: 'pointer' }}
                      data-testid={`appointment-detail-encounter-${String(row.id)}`}
                      onClick={() =>
                        void navigate({
                          to: '/emr/encounters/$encounterId',
                          params: { encounterId: String(row.id) },
                        })
                      }
                    >
                      <Table.Td>
                        <Badge variant="light">{String(row.encounterNumber ?? '—')}</Badge>
                      </Table.Td>
                      <Table.Td>
                        <StatusBadge value={row.encounterType} kind="encounter" />
                      </Table.Td>
                      <Table.Td>{fmt(row.encounterDatetime ?? row.createdAt)}</Table.Td>
                      <Table.Td>{String(row.providerName ?? '—')}</Table.Td>
                      <Table.Td>{String(row.reason ?? '—')}</Table.Td>
                    </Table.Tr>
                  ))
                )}
              </Table.Tbody>
            </Table>
          )}
        </Card>
      </Stack>
    </RxPage>
  );
}
