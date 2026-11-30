import { Card } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import dayjs from 'dayjs';
import { RxPage } from '@/components/page/rx-page';
import { AppointmentForm } from '../../components/appointments/appointment-form';

export function BookAppointmentPage() {
  const navigate = useNavigate();

  const goToAppointments = () => void navigate({ to: '/emr/appointments' });

  return (
    <RxPage
      breadcrumbs={[
        { label: 'EMR' },
        { label: 'Appointments', href: '/emr/appointments' },
        { label: 'Book' },
      ]}
      onBack={goToAppointments}
      title="Book appointment"
      description="Pick an available specialist slot or enter the appointment details manually."
    >
      <Card withBorder radius="md" padding="lg" maw={960} mx="auto">
        <AppointmentForm
          defaultShowSchedule
          initialDate={dayjs().format('YYYY-MM-DD')}
          onClose={goToAppointments}
          onCreated={goToAppointments}
        />
      </Card>
    </RxPage>
  );
}
