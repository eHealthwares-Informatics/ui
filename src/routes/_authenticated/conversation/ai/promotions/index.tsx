import { createFileRoute } from '@tanstack/react-router';
import { RxAIPromotionsPage } from '@/features/conversation';

export const Route = createFileRoute('/_authenticated/conversation/ai/promotions/')({
  component: RxAIPromotionsPage,
});
