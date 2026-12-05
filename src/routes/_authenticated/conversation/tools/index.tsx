import { createFileRoute } from '@tanstack/react-router';
import { RxToolsPage } from '@/features/conversation';

export const Route = createFileRoute('/_authenticated/conversation/tools/')({
  component: RxToolsPage,
});
