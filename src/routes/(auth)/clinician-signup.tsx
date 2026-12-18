import { createFileRoute } from '@tanstack/react-router';
import { RxClinicianSignup } from '@/features/rxsoft/pages/sign-in/clinician-signup';

export const Route = createFileRoute('/(auth)/clinician-signup')({
  component: RxClinicianSignup,
});
