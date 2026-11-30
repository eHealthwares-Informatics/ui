import { Button, Group, Modal } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { CalendarClock } from 'lucide-react';
import { useMemo } from 'react';
import { DataPageShell } from '@/components/page/data-page-shell';
import { AppointmentRowActions } from '../../components/appointments/appointment-actions';
import { AppointmentCallButton } from '../../components/appointments/appointment-call-button';
import { AppointmentForm } from '../../components/appointments/appointment-form';
import { BeginVisitButton } from '../../components/appointments/begin-visit-button';
import { PrintAppointmentButton } from '../../components/appointments/print-appointment';
import { appointmentsConfig } from './schema';

export function AppointmentsPage() {
  const navigate = useNavigate();

  const config = useMemo(
    () => ({
      ...appointmentsConfig,
      renderHeaderActions: () => (
        <Button
          leftSection={<CalendarClock size={16} />}
          variant="light"
          onClick={() => void navigate({ to: '/emr/appointments/book' })}
        >
          Pick from schedule
        </Button>
      ),
      renderCreateModal: ({ onClose }: { onClose: () => void }) => (
        <Modal opened onClose={onClose} title="New Appointment" size="lg">
          <AppointmentForm onClose={onClose} />
        </Modal>
      ),
      columns: [
        ...appointmentsConfig.columns,
        {
          key: 'actions',
          label: '',
          render: (row: Record<string, unknown>) => (
            <Group gap={4} wrap="nowrap">
              {(row.status === 'SCHEDULED' || row.status === 'CHECKED_IN') && (
                <AppointmentCallButton
                  patientMrn={String(row.patientId ?? '')}
                  conversationId={(row as { conversationId?: string | null }).conversationId}
                />
              )}
              {row.status === 'SCHEDULED' && <BeginVisitButton appointmentId={String(row.id)} />}
              <PrintAppointmentButton appointmentId={String(row.id)} />
              <AppointmentRowActions row={row} />
            </Group>
          ),
        },
      ],
    }),
    [navigate]
  );

  return <DataPageShell config={config as typeof appointmentsConfig} />;
}
