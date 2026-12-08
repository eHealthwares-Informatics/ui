import { createFileRoute } from '@tanstack/react-router';
import { RxMenusPage } from '@/features/conversation';

export const Route = createFileRoute('/_authenticated/conversation/menus/')({
  component: RxMenusPage,
});
