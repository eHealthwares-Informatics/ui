import { ActionIcon, Button, Group, Menu, Modal, Stack, TextInput, Tooltip } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  CalendarClock,
  Eye,
  MessageSquare,
  MoreHorizontal,
  Printer,
  UserCheck,
  Video,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CallOverlay } from '@/components/rtc/call-overlay';
import { emrApi } from '@/lib/emr-api';
import { useCall } from '@/lib/rtc/use-call';
import { getApiErrorMessage } from '../../lib/emr-errors';
import { AppointmentChatDialog } from './appointment-chat-dialog';
import { RescheduleAppointmentModal } from './reschedule-appointment-modal';

function useAppointmentMutation(
  successMessage: string,
  endpoint: string,
  body?: Record<string, unknown>
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = body
        ? await emrApi.post(`/appointments/${endpoint}`, body)
        : await emrApi.post(`/appointments/${endpoint}`);
      return data;
    },
    onSuccess: () => {
      notifications.show({ message: successMessage, color: 'teal' });
      queryClient.invalidateQueries({ queryKey: ['emr', 'appointments'] });
      queryClient.invalidateQueries({ queryKey: ['emr', 'dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['emr', 'visits'] });
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: getApiErrorMessage(error) });
    },
  });
}

type ConfirmState = 'checkIn' | 'complete' | 'noShow' | null;

/** Teleconsultation entry + overlay, rendered only when a conversation exists. */
function VideoCallMenuItem({ conversationId }: { conversationId: string }) {
  const call = useCall({});
  const inThisCall = call.callId === conversationId && call.status !== 'idle';
  return (
    <>
      <Menu.Item leftSection={<Video size={14} />} onClick={() => call.start(conversationId, {})}>
        {call.active && call.callId === conversationId ? 'In call — open' : 'Video call'}
      </Menu.Item>
      <CallOverlay
        opened={inThisCall}
        status={call.status}
        error={call.error}
        peerPresent={call.peerPresent}
        muted={call.muted}
        cameraOff={call.cameraOff}
        audioOnly={call.audioOnly}
        localStream={call.localStream}
        remoteStream={call.remoteStream}
        joinedAt={call.joinedAt}
        peerJoinedAt={call.peerJoinedAt}
        onClose={call.reset}
        onHangUp={call.leave}
        onToggleMute={call.toggleMute}
        onToggleCamera={call.toggleCamera}
      />
    </>
  );
}

/**
 * Quick controls + overflow menu for one appointment row.
 *
 * View and Check in are exposed as icon-only buttons; video call, Begin Visit,
 * print, reschedule and the status transitions live in the "…" menu.
 */
export function AppointmentRowActions({
  row,
  hideView = false,
  showCheckInButton = true,
}: {
  row: Record<string, unknown>;
  /** Omit the standalone View icon when already on the appointment detail page. */
  hideView?: boolean;
  /** Render the standalone Check in icon (menu item is hidden when true). */
  showCheckInButton?: boolean;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const status = String(row.status ?? 'SCHEDULED');
  const id = String(row.id ?? '');
  const conversationId = row.conversationId ? String(row.conversationId) : null;
  const [pending, setPending] = useState<ConfirmState>(null);
  const [cancelOpened, { open: openCancel, close: closeCancel }] = useDisclosure(false);
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleOpened, { open: openReschedule, close: closeReschedule }] = useDisclosure(false);
  const [chatOpened, { open: openChat, close: closeChat }] = useDisclosure(false);
  const [printing, setPrinting] = useState(false);

  const openDetail = () =>
    void navigate({
      to: '/emr/appointments/$appointmentId',
      params: { appointmentId: id },
    });

  const checkIn = useAppointmentMutation('Appointment checked in', `${id}/check-in`, {});
  const complete = useAppointmentMutation('Appointment completed', `${id}/complete`);
  const noShow = useAppointmentMutation('Appointment marked as no-show', `${id}/no-show`);
  const cancel = useAppointmentMutation('Appointment cancelled', `${id}/cancel`, {
    reason: cancelReason || undefined,
  });
  const beginVisit = useMutation({
    mutationFn: async () => {
      const { data } = await emrApi.post<{
        appointment: Record<string, unknown>;
        visit: Record<string, unknown>;
      }>(`/appointments/${id}/check-in`, {});
      return data;
    },
    onSuccess: (data) => {
      notifications.show({ message: 'Patient checked in', color: 'teal' });
      queryClient.invalidateQueries({ queryKey: ['emr', 'appointments'] });
      queryClient.invalidateQueries({ queryKey: ['emr', 'visits'] });
      queryClient.invalidateQueries({ queryKey: ['emr', 'dashboard'] });
      const visitId = String(data.visit?.id ?? '');
      if (visitId) {
        void navigate({ to: '/emr/visits/$visitId', params: { visitId } });
      }
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: getApiErrorMessage(error) });
    },
  });

  const printAppointment = async () => {
    setPrinting(true);
    try {
      const res = await emrApi.get<Blob>(`/appointments/${id}/pdf`, { responseType: 'blob' });
      const pdf = new Blob([res.data as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(pdf);
      const win = window.open(url, '_blank');
      if (win) {
        win.onload = () => win.print();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      notifications.show({ color: 'red', message: 'Failed to generate appointment PDF.' });
    } finally {
      setPrinting(false);
    }
  };

  const run = (status: ConfirmState) => {
    if (status === 'checkIn') {
      checkIn.mutate();
    } else if (status === 'complete') {
      complete.mutate();
    } else if (status === 'noShow') {
      noShow.mutate();
    }
    setPending(null);
  };

  const closed =
    status === 'COMPLETED' || status === 'CANCELLED' || status === 'NO_SHOW' || status === 'MISSED';
  const canCheckIn = status === 'SCHEDULED' || status === 'CHECKED_IN';
  const patientLabel = String(row.patientName ?? row.patientId ?? 'this appointment');

  if (closed) {
    if (hideView && !conversationId) {
      return null;
    }
    return (
      <Group gap={4} wrap="nowrap">
        {!hideView && (
          <Tooltip label="View appointment" withArrow>
            <ActionIcon
              variant="subtle"
              aria-label="View appointment"
              data-testid={`appointment-view-${id}`}
              onClick={openDetail}
            >
              <Eye size={16} />
            </ActionIcon>
          </Tooltip>
        )}
        {conversationId && (
          <Tooltip label="Open conversation" withArrow>
            <ActionIcon
              variant="subtle"
              aria-label="Message conversation"
              data-testid={`appointment-chat-${id}`}
              onClick={openChat}
            >
              <MessageSquare size={16} />
            </ActionIcon>
          </Tooltip>
        )}
        {conversationId && (
          <AppointmentChatDialog
            conversationId={conversationId}
            opened={chatOpened}
            onClose={closeChat}
            title={`Conversation · ${patientLabel}`}
          />
        )}
      </Group>
    );
  }

  return (
    <>
      <Group gap={4} wrap="nowrap">
        {!hideView && (
          <Tooltip label="View appointment" withArrow>
            <ActionIcon
              variant="subtle"
              aria-label="View appointment"
              data-testid={`appointment-view-${id}`}
              onClick={openDetail}
            >
              <Eye size={16} />
            </ActionIcon>
          </Tooltip>
        )}
        {conversationId && (
          <Tooltip label="Open conversation" withArrow>
            <ActionIcon
              variant="subtle"
              aria-label="Message conversation"
              data-testid={`appointment-chat-${id}`}
              onClick={openChat}
            >
              <MessageSquare size={16} />
            </ActionIcon>
          </Tooltip>
        )}
        {showCheckInButton && canCheckIn && (
          <Tooltip label="Check in" withArrow>
            <ActionIcon
              variant="subtle"
              aria-label="Check in appointment"
              data-testid={`appointment-check-in-${id}`}
              loading={checkIn.isPending}
              onClick={() => setPending('checkIn')}
            >
              <UserCheck size={16} />
            </ActionIcon>
          </Tooltip>
        )}
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <Tooltip label="More actions" withArrow>
              <ActionIcon
                variant="subtle"
                aria-label="Appointment actions"
                data-testid={`appointment-actions-${id}`}
              >
                <MoreHorizontal size={16} />
              </ActionIcon>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown>
            {conversationId && <VideoCallMenuItem conversationId={conversationId} />}
            {canCheckIn && <Menu.Item onClick={() => beginVisit.mutate()}>Begin Visit</Menu.Item>}
            <Menu.Item
              leftSection={<Printer size={14} />}
              disabled={printing}
              onClick={() => void printAppointment()}
            >
              Print appointment
            </Menu.Item>
            <Menu.Divider />
            {!showCheckInButton && canCheckIn && (
              <Menu.Item onClick={() => setPending('checkIn')}>Check in</Menu.Item>
            )}
            {canCheckIn && (
              <Menu.Item leftSection={<CalendarClock size={14} />} onClick={openReschedule}>
                Reschedule
              </Menu.Item>
            )}
            {status === 'IN_PROGRESS' && (
              <Menu.Item onClick={() => setPending('complete')}>Complete</Menu.Item>
            )}
            {status === 'SCHEDULED' && (
              <Menu.Item onClick={() => setPending('noShow')}>Mark no-show</Menu.Item>
            )}
            {status !== 'IN_PROGRESS' && (
              <Menu.Item color="red" onClick={openCancel}>
                Cancel appointment
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      </Group>

      {conversationId && (
        <AppointmentChatDialog
          conversationId={conversationId}
          opened={chatOpened}
          onClose={closeChat}
          title={`Conversation · ${patientLabel}`}
        />
      )}

      <ConfirmDialog
        open={pending === 'checkIn'}
        onOpenChange={(open) => !open && setPending(null)}
        title="Check in patient"
        description={`Check in ${patientLabel}? This starts an outpatient visit.`}
        confirmText="Check in"
        isLoading={checkIn.isPending}
        onConfirm={() => run('checkIn')}
      />
      <ConfirmDialog
        open={pending === 'complete'}
        onOpenChange={(open) => !open && setPending(null)}
        title="Complete appointment"
        description={`Mark ${patientLabel}'s appointment as completed?`}
        confirmText="Complete"
        isLoading={complete.isPending}
        onConfirm={() => run('complete')}
      />
      <ConfirmDialog
        open={pending === 'noShow'}
        onOpenChange={(open) => !open && setPending(null)}
        title="Mark no-show"
        description={`Mark ${patientLabel}'s appointment as a no-show?`}
        confirmText="Mark no-show"
        destructive
        isLoading={noShow.isPending}
        onConfirm={() => run('noShow')}
      />

      <Modal opened={cancelOpened} onClose={closeCancel} title="Cancel appointment" centered>
        <Stack gap="sm">
          <TextInput
            label="Reason (optional)"
            placeholder="Why is this appointment being cancelled?"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.currentTarget.value)}
          />
          <Group justify="flex-end">
            <Button variant="light" onClick={closeCancel} disabled={cancel.isPending}>
              Keep appointment
            </Button>
            <Button
              color="red"
              loading={cancel.isPending}
              onClick={() => cancel.mutate(undefined, { onSuccess: closeCancel })}
            >
              Cancel appointment
            </Button>
          </Group>
        </Stack>
      </Modal>

      {rescheduleOpened && (
        <RescheduleAppointmentModal row={row} opened={rescheduleOpened} onClose={closeReschedule} />
      )}
    </>
  );
}
