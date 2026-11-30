import { createFileRoute } from '@tanstack/react-router';
import { EhealthwaresAnalyticsPage } from '@/features/ehealthwares/pages';

export const Route = createFileRoute('/_authenticated/website/analytics')({
  component: EhealthwaresAnalyticsPage,
});
