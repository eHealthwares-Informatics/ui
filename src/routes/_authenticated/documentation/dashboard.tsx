import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/documentation/dashboard')({
  beforeLoad: () => {
    throw redirect({ to: '/documentation' });
  },
});
