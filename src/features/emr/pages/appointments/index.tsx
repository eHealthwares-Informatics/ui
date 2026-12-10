import { Button, Group, Modal } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { CalendarClock } from 'lucide-react';
import { useMemo } from 'react';
import { DataPageShell } from '@/components/page/data-page-shell';
import { AppointmentRowActions } from '../../components/appointments/appointment-actions';
import { AppointmentForm } from '../../components/appointments/appointment-form';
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
