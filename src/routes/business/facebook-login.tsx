import { createFileRoute } from '@tanstack/react-router';
import FacebookBusinessLoginPage from '@/features/shop/auth/facebook-business-login';

export const Route = createFileRoute('/business/facebook-login')({
  component: FacebookBusinessLoginPage,
});
