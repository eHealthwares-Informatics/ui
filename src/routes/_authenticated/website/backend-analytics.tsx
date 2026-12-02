import { createFileRoute } from '@tanstack/react-router';
import { ApiMetricsPage } from '@/features/admin/metrics/pages/api-metrics-page';

export const Route = createFileRoute('/_authenticated/website/backend-analytics')({
  component: ApiMetricsPage,
});
