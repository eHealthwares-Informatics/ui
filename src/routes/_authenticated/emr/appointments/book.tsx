import { createFileRoute } from '@tanstack/react-router';
import { BookAppointmentPage } from '@/features/emr/pages/appointments/book-page';

export const Route = createFileRoute('/_authenticated/emr/appointments/book')({
  component: BookAppointmentPage,
});
