import { createFileRoute } from '@tanstack/react-router';
import { SignUp } from '@/features/identity/auth/sign-up';

export const Route = createFileRoute('/(auth)/clinician-signup')({
  component: SignUp,
});
