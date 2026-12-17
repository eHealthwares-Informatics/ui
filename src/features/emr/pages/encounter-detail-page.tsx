import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  SimpleGrid,
  Skeleton,
  Stack,
  Tabs,
  Text,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { AlertCircle, FileText, Share2, Stethoscope } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { RxPage } from '@/components/page/rx-page';
import { CallPanel } from '@/components/rtc/call-panel';
import { emrApi } from '@/lib/emr-api';
import {
  DocumentationModal,
  type ActiveEncounter,
} from '../components/documentation/documentation-modal';
import { SubmissionAmendModal } from '../components/documentation/submission-amend-modal';
import { SubmissionViewModal } from '../components/documentation/submission-view-modal';
import {
  DocumentsAccordion,
  RequestsAccordion,
} from '../components/encounters/encounter-activity-accordion';
import { EncounterConversationTab } from '../components/encounters/encounter-conversation-tab';
import { CreateReferralModal } from '../components/referrals/create-referral-modal';
import { RequestForm } from '../components/requests/request-form';
import { PatientLink } from '../components/shared/patient-link';
import { StatusBadge } from '../components/shared/status-badge';
import { useElapsedTimer } from '../hooks/use-elapsed-timer';
import { usePatientByMrn } from '../hooks/use-patient-by-mrn';
import { formatEnum } from '../lib/emr-constants';
import type { Encounter, FormSubmission, Visit } from '../lib/emr-types';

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

/**
 * Live elapsed timer for an ACTIVE encounter. Auto-ends the encounter via
 * [onAutoEnd] once [autoEndAfterHours] have elapsed.
 */
function LiveEncounterTimer({
  startedAt,
  endedAt,
  fallbackStartedAt,
  autoEndAfterHours,
  onAutoEnd,
}: {
  startedAt: string;
  endedAt: string | null;
  fallbackStartedAt?: string | null;
  autoEndAfterHours: number;
  onAutoEnd?: () => void;
}) {
  const { formatted, elapsedMs, isRunning } = useElapsedTimer(startedAt, 1000, fallbackStartedAt);
  const autoEndedRef = useRef(false);

  useEffect(() => {
    if (endedAt || !onAutoEnd || !isRunning) {
      return;
    }
    if (elapsedMs >= autoEndAfterHours * 3_600_000 && !autoEndedRef.current) {
      autoEndedRef.current = true;
      onAutoEnd();
    }
  }, [elapsedMs, endedAt, autoEndAfterHours, onAutoEnd, isRunning]);

  if (endedAt) {
    return null;
  }

  return (
    <Card
      withBorder
      radius="md"
      padding="sm"
      mb="md"
      style={{ borderColor: 'var(--mantine-color-blue-3)' }}
    >
      <Group gap="xs" justify="center">
        <Text size="sm" fw={700} ff="monospace">
          {formatted}
        </Text>
        <Text size="xs" c="dimmed">
          elapsed · auto-ends after {autoEndAfterHours}h
        </Text>
      </Group>
    </Card>
  );
}

export function EncounterDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { encounterId } = useParams({ from: '/_authenticated/emr/encounters/$encounterId' });
  const [docOpened, { open: openDoc, close: closeDoc }] = useDisclosure(false);
  const [requestOpened, { open: openRequest, close: closeRequest }] = useDisclosure(false);
  const [requestType, setRequestType] = useState<string>('');
  const [referralOpened, { open: openReferral, close: closeReferral }] = useDisclosure(false);
  const [viewSubmission, setViewSubmission] = useState<FormSubmission | null>(null);
  const [amendSubmission, setAmendSubmission] = useState<FormSubmission | null>(null);
  const [endConfirmOpen, setEndConfirmOpen] = useState(false);

  const openRequestForm = (type: string = '') => {
    setRequestType(type);
    openRequest();
  };

  const encounterQuery = useQuery({
    queryKey: ['emr', 'encounters', encounterId],
    queryFn: async () => {
      const { data } = await emrApi.get<Encounter>(`/encounters/${encounterId}`);
      return data;
    },
  });

  const encounter = encounterQuery.data;
  const patientQuery = usePatientByMrn(encounter?.patientId);

  // Resolve the teleconsultation room for this encounter. The room id is the
  // appointment's conversation id (the room the patient joins from chat), with
  // a phone-derived fallback for appointments booked before that link existed.
  const appointmentsQuery = useQuery({
    queryKey: ['emr', 'appointments', 'patient', encounter?.patientId],
    queryFn: async () => {
      const { data } = await emrApi.get<{ data: Array<Record<string, unknown>> }>('/appointments', {
        params: { patientId: encounter!.patientId, limit: 50 },
      });
      return data.data ?? [];
    },
    enabled: Boolean(encounter?.patientId),
  });

  const encounterConversationId = useMemo(() => {
    const withConversation = (appointmentsQuery.data ?? []).filter((row) =>
      Boolean(row.conversationId)
    );
    const matched = encounter?.visitId
      ? withConversation.find((row) => String(row.visitId ?? '') === String(encounter.visitId))
      : undefined;
    const conversationId = (matched ?? withConversation[0])?.conversationId;
    return typeof conversationId === 'string' && conversationId ? conversationId : null;
  }, [appointmentsQuery.data, encounter?.visitId]);

  const callRoomId = useMemo(() => {
    if (encounterConversationId) {
      return encounterConversationId;
    }
    const digits = (patientQuery.data?.phone ?? '').replace(/\D/g, '');
    return digits.length >= 7 ? `appt-${digits}` : null;
  }, [encounterConversationId, patientQuery.data?.phone]);

  const visitQuery = useQuery({
    queryKey: ['emr', 'visits', encounter?.visitId],
    queryFn: async () => {
      const { data } = await emrApi.get<Visit>(`/visits/${encounter!.visitId}`);
      return data;
    },
    enabled: Boolean(encounter?.visitId),
  });

  const submissionsQuery = useQuery({
    queryKey: ['emr', 'form-submissions', 'encounter', encounterId],
    queryFn: async () => {
      const res = await emrApi.get<{ data: FormSubmission[] }>('/form-submissions', {
        params: { encounterId, limit: 100 },
      });
      return res.data.data ?? [];
    },
    enabled: Boolean(encounterId),
  });

  // Vitals recorded outside this encounter (nurse mobile flow) — keyed by MRN.
  const patientVitalsQuery = useQuery({
    queryKey: ['emr', 'form-submissions', 'patient-vitals', encounter?.patientId],
    queryFn: async () => {
      const res = await emrApi.get<{ data: FormSubmission[] }>('/form-submissions', {
        params: { patientId: encounter!.patientId, limit: 50 },
      });
      return (res.data.data ?? []).filter((s) =>
        String(s.formName ?? '')
          .toLowerCase()
          .includes('vital')
      );
    },
    enabled: Boolean(encounter?.patientId),
  });

  const requestsQuery = useQuery({
    queryKey: ['emr', 'encounters', encounterId, 'requests'],
    queryFn: async () => {
      // Requests of the encounter AND its whole visit.
      const [byEncounter, byVisit] = await Promise.all([
        emrApi.get<{ data: Array<Record<string, unknown>> }>('/requests', {
          params: { encounterId, limit: 100 },
        }),
        encounter?.visitId
          ? emrApi.get<{ data: Array<Record<string, unknown>> }>('/requests', {
              params: { visitId: encounter.visitId, limit: 100 },
            })
          : Promise.resolve({ data: { data: [] as Array<Record<string, unknown>> } }),
      ]);
      const merged = new Map<string, Record<string, unknown>>();
      for (const row of [...byEncounter.data.data, ...byVisit.data.data]) {
        if (row && typeof row === 'object' && typeof row.id === 'string') {
          merged.set(row.id, row);
        }
      }
      return Array.from(merged.values());
    },
    enabled: Boolean(encounterId),
  });

  const encounterMutationInProgress = encounter?.status === 'ACTIVE';

  const endEncounterMutation = useMutation({
    mutationFn: async () => {
      const { data } = await emrApi.patch(`/encounters/${encounterId}`, {
        status: 'COMPLETED',
        endedAt: new Date().toISOString(),
      });
      return data;
    },
  });
  const endEncounterPending = endEncounterMutation.isPending;

  const activeEncounter: ActiveEncounter | null = encounter
    ? {
        id: encounter.id,
        encounterNumber: encounter.encounterNumber,
        patientId: encounter.patientId,
        patientName: patientQuery.data
          ? `${patientQuery.data.firstName} ${patientQuery.data.lastName}`
          : null,
        encounterType: encounter.encounterType,
        providerName: encounter.providerName,
        encounterDatetime: encounter.encounterDatetime,
      }
    : null;

  if (encounterQuery.isLoading) {
    return (
      <RxPage
        breadcrumbs={[{ label: 'EMR' }, { label: 'Encounters', href: '/emr/encounters' }]}
        title=""
      >
        <Skeleton height={200} radius="md" />
      </RxPage>
    );
  }

  if (encounterQuery.isError || !encounter) {
    return (
      <RxPage
        breadcrumbs={[{ label: 'EMR' }, { label: 'Encounters', href: '/emr/encounters' }]}
        title="Encounter"
      >
        <Alert color="red" icon={<AlertCircle size={16} />} title="Unable to load encounter">
          {encounterQuery.error instanceof Error
            ? encounterQuery.error.message
            : 'Encounter not found.'}
        </Alert>
      </RxPage>
    );
  }

  return (
    <RxPage
      breadcrumbs={[
        { label: 'EMR' },
        { label: 'Encounters', href: '/emr/encounters' },
        { label: encounter.encounterNumber },
      ]}
      title={`Encounter ${encounter.encounterNumber}`}
      description={encounter.reason ?? formatEnum(encounter.encounterType)}
      actions={
        <Group gap="sm">
          {encounter.status !== 'COMPLETED' && (
            <Button
              variant="outline"
              color="red"
              loading={endEncounterPending}
              onClick={() => setEndConfirmOpen(true)}
            >
              End Encounter
            </Button>
          )}
          <Button
            variant="light"
            leftSection={<Stethoscope size={16} />}
            onClick={() => openRequestForm('PRESCRIPTION')}
          >
            Prescription
          </Button>
          <Button variant="light" onClick={() => openRequestForm('LAB')}>
            Lab Test
          </Button>
          <Button variant="light" onClick={() => openRequestForm('RADIOLOGY')}>
            Radiology Test
          </Button>
          <Button
            variant="light"
            leftSection={<Stethoscope size={16} />}
            onClick={() => openRequestForm()}
          >
            Create Request
          </Button>
          <Button variant="light" leftSection={<Share2 size={16} />} onClick={openReferral}>
            Refer to Specialist
          </Button>
          <Button leftSection={<FileText size={16} />} onClick={openDoc}>
            Create Documentation
          </Button>
        </Group>
      }
    >
      <LiveEncounterTimer
        startedAt={encounter.encounterDatetime}
        endedAt={encounter.endedAt ?? null}
        fallbackStartedAt={encounter.createdAt ?? null}
        autoEndAfterHours={8}
        onAutoEnd={
          encounterMutationInProgress
            ? () => {
                endEncounterMutation.mutate(undefined, {
                  onSuccess: () => {
                    void queryClient.invalidateQueries({
                      queryKey: ['emr', 'encounters', encounterId],
                    });
                  },
                });
              }
            : undefined
        }
      />

      <Tabs defaultValue="details">
        <Tabs.List mb="md">
          <Tabs.Tab value="details">Details</Tabs.Tab>
          <Tabs.Tab value="documentation">
            Documentation (
            {(submissionsQuery.data?.length ?? 0) + (patientVitalsQuery.data?.length ?? 0)})
          </Tabs.Tab>
          <Tabs.Tab value="requests">Requests ({requestsQuery.data?.length ?? 0})</Tabs.Tab>
          <Tabs.Tab value="conversation" data-testid="encounter-conversation-tab">
            Conversation
          </Tabs.Tab>
          <Tabs.Tab value="video">Video</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="details">
          <Card withBorder radius="md" padding="lg">
            <Group gap="xs" wrap="wrap" mb="md">
              <Badge variant="light">{encounter.encounterNumber}</Badge>
              <Badge
                variant="filled"
                color={
                  encounter.status === 'COMPLETED'
                    ? 'gray'
                    : encounter.status === 'CANCELLED'
                      ? 'red'
                      : 'blue'
                }
              >
                {encounter.status ?? 'ACTIVE'}
              </Badge>
              <StatusBadge value={encounter.encounterType} kind="encounter" />
            </Group>

            <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="md">
              <DetailRow label="Patient" value={<PatientLink mrn={encounter.patientId} />} />
              <DetailRow label="MRN" value={encounter.patientId} />
              {encounter.visitId && (
                <DetailRow
                  label="Visit"
                  value={
                    <Anchor
                      component="button"
                      type="button"
                      size="sm"
                      fw={500}
                      onClick={() => void navigate({ to: `/emr/visits/${encounter.visitId}` })}
                    >
                      {visitQuery.data?.visitNumber ?? 'View visit'}
                    </Anchor>
                  }
                />
              )}
              <DetailRow label="Provider" value={encounter.providerName} />
              <DetailRow
                label="Start"
                value={new Date(encounter.encounterDatetime).toLocaleString()}
              />
              <DetailRow
                label="End"
                value={
                  encounter.endedAt
                    ? new Date(encounter.endedAt).toLocaleString()
                    : encounter.status === 'ACTIVE'
                      ? 'In progress'
                      : '—'
                }
              />
              <DetailRow
                label="Created"
                value={
                  (encounter as unknown as { createdAt?: string }).createdAt
                    ? new Date(
                        (encounter as unknown as { createdAt?: string }).createdAt!
                      ).toLocaleString()
                    : '—'
                }
              />
            </SimpleGrid>

            {encounter.reason && <DetailRow label="Reason" value={encounter.reason} />}
            {encounter.notes && <DetailRow label="Notes" value={encounter.notes} />}
          </Card>
        </Tabs.Panel>

        <Tabs.Panel value="documentation">
          <Card withBorder radius="md" padding="lg">
            <DocumentsAccordion
              submissions={[
                ...(submissionsQuery.data ?? []),
                ...(patientVitalsQuery.data ?? []),
              ].filter(
                (row, index, all) => all.findIndex((r) => String(r.id) === String(row.id)) === index
              )}
              isLoading={submissionsQuery.isLoading || patientVitalsQuery.isLoading}
              onView={setViewSubmission}
              onAmend={setAmendSubmission}
            />
          </Card>
        </Tabs.Panel>

        <Tabs.Panel value="requests">
          <Card withBorder radius="md" padding="lg">
            <RequestsAccordion
              requests={requestsQuery.data ?? []}
              isLoading={requestsQuery.isLoading}
            />
          </Card>
        </Tabs.Panel>

        <Tabs.Panel value="conversation">
          <EncounterConversationTab
            conversationId={encounterConversationId}
            isLoading={appointmentsQuery.isLoading}
          />
        </Tabs.Panel>

        <Tabs.Panel value="video">
          <CallPanel
            callId={callRoomId}
            description="Join the consultation room for this encounter to see and hear the patient."
          />
        </Tabs.Panel>
      </Tabs>

      <DocumentationModal opened={docOpened} onClose={closeDoc} activeEncounter={activeEncounter} />

      {activeEncounter && (
        <CreateReferralModal
          opened={referralOpened}
          onClose={closeReferral}
          encounter={{
            id: activeEncounter.id,
            patientId: activeEncounter.patientId,
            patientName: activeEncounter.patientName,
          }}
        />
      )}

      <Modal
        opened={requestOpened}
        onClose={closeRequest}
        title="New Clinical Request"
        size="lg"
        centered
      >
        <RequestForm
          initialPatient={
            patientQuery.data
              ? {
                  id: patientQuery.data.id,
                  patientId: patientQuery.data.patientId,
                  patientName: `${patientQuery.data.firstName} ${patientQuery.data.lastName}`,
                }
              : null
          }
          lockPatient
          submitUrl={`/encounters/${encounter.id}/requests`}
          defaultRequestType={requestType}
          onCreated={() => {
            queryClient.invalidateQueries({ queryKey: ['emr', 'requests'] });
            queryClient.invalidateQueries({
              queryKey: ['emr', 'encounters', encounter.id, 'requests'],
            });
            closeRequest();
          }}
          onClose={closeRequest}
        />
      </Modal>

      <SubmissionViewModal
        opened={Boolean(viewSubmission)}
        onClose={() => setViewSubmission(null)}
        submission={viewSubmission}
        onJump={setViewSubmission}
      />

      <SubmissionAmendModal
        opened={Boolean(amendSubmission)}
        onClose={() => setAmendSubmission(null)}
        submission={amendSubmission}
      />

      <ConfirmDialog
        open={endConfirmOpen}
        onOpenChange={setEndConfirmOpen}
        title="End encounter?"
        description="This completes the encounter and stops the timer. Documentation and submissions remain available afterwards."
        confirmText="End Encounter"
        destructive
        isLoading={endEncounterPending}
        onConfirm={() => {
          endEncounterMutation.mutate(undefined, {
            onSuccess: () => {
              void queryClient.invalidateQueries({
                queryKey: ['emr', 'encounters', encounterId],
              });
              setEndConfirmOpen(false);
            },
          });
        }}
      />
    </RxPage>
  );
}
