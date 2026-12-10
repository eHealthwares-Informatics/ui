import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { RxPage } from '@/components/page/rx-page';
import { emrApi } from '@/lib/emr-api';
import { useHasPermission } from '@/lib/permissions';
import { EncounterForm } from '../components/encounters/encounter-form';
import { RequestForm } from '../components/requests/request-form';
import { PatientLink } from '../components/shared/patient-link';
import { StatusBadge } from '../components/shared/status-badge';
import { AdmitFromVisitModal } from '../components/visits/admit-from-visit-modal';
import { VisitCommentsPanel } from '../components/visits/visit-comments';
import { BedCell } from '../components/wards/bed-cell';
import { WardCell } from '../components/wards/ward-cell';
import { formatEnum } from '../lib/emr-constants';
import type { Admission, Visit } from '../lib/emr-types';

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

export function VisitDetailPage() {
  const navigate = useNavigate();
  const { visitId } = useParams({ from: '/_authenticated/emr/visits/$visitId' });

  const visitQuery = useQuery({
    queryKey: ['emr', 'visits', visitId],
    queryFn: async () => {
      const { data } = await emrApi.get<Visit>(`/visits/${visitId}`);
      return data;
    },
  });

  const encountersQuery = useQuery({
    queryKey: ['emr', 'visits', visitId, 'encounters'],
    queryFn: async () => {
      const res = await emrApi.get<{ data: Array<Record<string, unknown>> }>('/encounters', {
        params: { visitId, limit: 100 },
      });
      return res.data.data;
    },
    enabled: Boolean(visitId),
  });

  const requestsQuery = useQuery({
    queryKey: ['emr', 'visits', visitId, 'requests'],
    queryFn: async () => {
      const res = await emrApi.get<{ data: Array<Record<string, unknown>> }>('/requests', {
        params: { visitId, limit: 100 },
      });
      return res.data.data;
    },
    enabled: Boolean(visitId),
  });

  const admissionQuery = useQuery({
    queryKey: ['emr', 'visits', visitId, 'admission'],
    queryFn: async () => {
      const res = await emrApi.get<{ data: Admission[] }>('/admissions', {
        params: { visitId, limit: 1, sortBy: 'admissionDatetime', sortOrder: 'desc' },
      });
      return res.data.data[0] ?? null;
    },
    enabled: Boolean(visitId),
  });
  const [admitOpened, { open: openAdmit, close: closeAdmit }] = useDisclosure(false);
  const [encounterOpened, { open: openEncounter, close: closeEncounter }] = useDisclosure(false);
  const [encounterType, setEncounterType] = useState<string>('CONSULTATION');
  const [requestOpened, { open: openRequest, close: closeRequest }] = useDisclosure(false);
  const [requestType, setRequestType] = useState<string>('');
  // Consultations are a clinician action — only roles granted emr.encounter.create.
  const canConsult = useHasPermission('emr.encounter.create');

  const openEncounterForm = (type: string = 'CONSULTATION') => {
    setEncounterType(type);
    openEncounter();
  };

  const openRequestForm = (type: string = '') => {
    setRequestType(type);
    openRequest();
  };
  const activeAdmission =
    admissionQuery.data && admissionQuery.data.status === 'ADMITTED' ? admissionQuery.data : null;
  if (visitQuery.isLoading) {
    return (
      <RxPage breadcrumbs={[{ label: 'EMR' }, { label: 'Visits', href: '/emr/visits' }]} title="">
        <Stack gap="md">
          <Skeleton height={140} radius="md" />
          <Skeleton height={200} radius="md" />
        </Stack>
      </RxPage>
    );
  }

  if (visitQuery.isError || !visitQuery.data) {
    return (
      <RxPage
        breadcrumbs={[{ label: 'EMR' }, { label: 'Visits', href: '/emr/visits' }]}
        title="Visit"
      >
        <Alert color="red" icon={<AlertCircle size={16} />} title="Unable to load visit">
          {visitQuery.error instanceof Error ? visitQuery.error.message : 'Visit not found.'}
        </Alert>
      </RxPage>
    );
  }

  const visit = visitQuery.data;
  const encounters = encountersQuery.data ?? [];
  const requests = requestsQuery.data ?? [];

  return (
    <RxPage
      breadcrumbs={[
        { label: 'EMR' },
        { label: 'Visits', href: '/emr/visits' },
        { label: visit.visitNumber },
      ]}
      title={`Visit ${visit.visitNumber}`}
      description={`${formatEnum(visit.visitType)} · ${visit.patientName}`}
    >
      <Stack gap="lg">
        <Card withBorder radius="md" padding="lg">
          <Group gap="xs" wrap="wrap" mb="md">
            <Badge variant="light">{visit.visitNumber}</Badge>
            <Badge variant="light" color="grape">
              {formatEnum(visit.visitType)}
            </Badge>
            <StatusBadge value={visit.status} kind="visit" />
            {visit.status === 'ONGOING' && !activeAdmission && (
              <Button size="compact-xs" variant="light" onClick={openAdmit}>
                Convert to Admission
              </Button>
            )}
          </Group>

          <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
            <DetailRow label="Patient" value={<PatientLink mrn={visit.patientId} />} />
            <DetailRow label="MRN" value={visit.patientId} />
            <DetailRow label="Provider" value={visit.providerName} />
            <DetailRow label="Started" value={new Date(visit.startDatetime).toLocaleString()} />
            <DetailRow
              label="Ended"
              value={visit.stopDatetime ? new Date(visit.stopDatetime).toLocaleString() : undefined}
            />
          </SimpleGrid>
        </Card>

        {admissionQuery.isLoading ? null : activeAdmission ? (
          <Card withBorder radius="md" padding="lg">
            <Group justify="space-between" mb="sm">
              <Title order={4}>Admission</Title>
              <StatusBadge value={activeAdmission.status} kind="admission" />
            </Group>
            <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
              <DetailRow label="Admission #" value={activeAdmission.admissionNumber} />
              <DetailRow label="Ward" value={<WardCell wardId={activeAdmission.wardId} />} />
              <DetailRow label="Bed" value={<BedCell bedId={activeAdmission.bedId} />} />
              <DetailRow
                label="Admitted"
                value={
                  activeAdmission.admissionDatetime
                    ? new Date(activeAdmission.admissionDatetime).toLocaleString()
                    : undefined
                }
              />
            </SimpleGrid>
          </Card>
        ) : null}

        <Card withBorder radius="md" padding="lg">
          <Group justify="space-between" mb="sm">
            <Title order={4}>Encounters ({encounters.length})</Title>
            <Group gap="xs">
              {canConsult && (
                <Button
                  size="compact-xs"
                  variant="light"
                  onClick={() => openEncounterForm('CONSULTATION')}
                >
                  Consultation
                </Button>
              )}
              <Button size="compact-xs" variant="light" onClick={() => openEncounterForm('VITALS')}>
                Vitals
              </Button>
              <Button size="compact-xs" variant="light" onClick={() => openEncounterForm()}>
                Add Encounter
              </Button>
            </Group>
          </Group>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Enc #</Table.Th>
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
                    onClick={() => void navigate({ to: `/emr/encounters/${String(row.id)}` })}
                  >
                    <Table.Td>
                      <Badge variant="light">{String(row.encounterNumber)}</Badge>
                    </Table.Td>
                    <Table.Td>
                      <StatusBadge value={row.encounterType} kind="encounter" />
                    </Table.Td>
                    <Table.Td>
                      {row.encounterDatetime
                        ? new Date(String(row.encounterDatetime)).toLocaleString()
                        : '—'}
                    </Table.Td>
                    <Table.Td>{String(row.providerName ?? '—')}</Table.Td>
                    <Table.Td>{String(row.reason ?? '—')}</Table.Td>
                  </Table.Tr>
                ))
              )}
            </Table.Tbody>
          </Table>
        </Card>

        <Card withBorder radius="md" padding="lg">
          <Group justify="space-between" mb="sm">
            <Title order={4}>Requests ({requests.length})</Title>
            <Group gap="xs">
              <Button
                size="compact-xs"
                variant="light"
                onClick={() => openRequestForm('PRESCRIPTION')}
              >
                Prescription
              </Button>
              <Button size="compact-xs" variant="light" onClick={() => openRequestForm('LAB')}>
                Lab Test
              </Button>
              <Button
                size="compact-xs"
                variant="light"
                onClick={() => openRequestForm('RADIOLOGY')}
              >
                Radiology Test
              </Button>
              <Button size="compact-xs" variant="light" onClick={() => openRequestForm()}>
                New Request
              </Button>
            </Group>
          </Group>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Request #</Table.Th>
                <Table.Th>Type</Table.Th>
                <Table.Th>Priority</Table.Th>
                <Table.Th>Status</Table.Th>
                <Table.Th>Requested</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {requests.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={5}>No clinical requests for this visit.</Table.Td>
                </Table.Tr>
              ) : (
                requests.map((row) => (
                  <Table.Tr
                    key={String(row.id)}
                    style={{ cursor: 'pointer' }}
                    onClick={() => void navigate({ to: `/emr/requests/${String(row.id)}` })}
                  >
                    <Table.Td>
                      <Badge variant="light">{String(row.requestNumber)}</Badge>
                    </Table.Td>
                    <Table.Td>{formatEnum(String(row.requestType))}</Table.Td>
                    <Table.Td>
                      <StatusBadge value={row.priority} kind="priority" />
                    </Table.Td>
                    <Table.Td>
                      <StatusBadge value={row.status} kind="request" />
                    </Table.Td>
                    <Table.Td>
                      {row.requestedAt ? new Date(String(row.requestedAt)).toLocaleString() : '—'}
                    </Table.Td>
                  </Table.Tr>
                ))
              )}
            </Table.Tbody>
          </Table>
        </Card>
        <Card withBorder radius="md" padding="lg">
          <Group justify="space-between" mb="sm">
            <Title order={4}>Comments</Title>
          </Group>
          <VisitCommentsPanel visitId={visitId} />
        </Card>
      </Stack>

      <AdmitFromVisitModal
        opened={admitOpened}
        onClose={closeAdmit}
        visitId={visitId}
        patientLabel={visit.patientName || visit.patientId}
        onAdmitted={() => {
          void admissionQuery.refetch();
        }}
      />

      <EncounterForm
        opened={encounterOpened}
        onClose={closeEncounter}
        onCreated={() => {
          void encountersQuery.refetch();
        }}
        defaultEncounterType={encounterType}
        visit={{
          id: visitId,
          patientId: visit.patientId,
          patientName: visit.patientName,
        }}
      />

      <Modal
        opened={requestOpened}
        onClose={closeRequest}
        title="New Clinical Request"
        size="lg"
        centered
      >
        <RequestForm
          onClose={closeRequest}
          onCreated={() => {
            void requestsQuery.refetch();
          }}
          initialPatient={{
            id: '',
            patientId: visit.patientId,
            patientName: visit.patientName ?? '',
          }}
          lockPatient
          visitId={visitId}
          defaultRequestType={requestType}
        />
      </Modal>
    </RxPage>
  );
}
