import { createFileRoute } from '@tanstack/react-router';
import { RxAIGoldSetPage } from '@/features/conversation';

export const Route = createFileRoute('/_authenticated/conversation/ai/gold-set/')({
  component: RxAIGoldSetPage,
});
