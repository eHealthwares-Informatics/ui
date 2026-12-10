import { createFileRoute } from '@tanstack/react-router';
import { AppointmentDetailPage } from '@/features/emr/pages/appointment-detail-page';

export const Route = createFileRoute('/_authenticated/emr/appointments/$appointmentId')({
  component: AppointmentDetailPage,
});
