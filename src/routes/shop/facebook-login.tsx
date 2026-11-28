import { createFileRoute } from '@tanstack/react-router';
import FacebookSdkLoginPage from '@/features/shop/auth/facebook-sdk-login';

export const Route = createFileRoute('/shop/facebook-login')({
  component: FacebookSdkLoginPage,
});
