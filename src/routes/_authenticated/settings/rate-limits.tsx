import { createFileRoute } from '@tanstack/react-router';
import { RateLimitsPage } from '@/features/settings';

export const Route = createFileRoute('/_authenticated/settings/rate-limits')({
  component: RateLimitsPage,
});
