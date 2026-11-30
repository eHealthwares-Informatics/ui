import { createFileRoute } from '@tanstack/react-router';
import OAuthCallbackPage from '@/features/shop/auth/oauth-callback';

export const Route = createFileRoute('/auth/callback/$provider')({
  component: OAuthCallbackRoute,
});

function OAuthCallbackRoute() {
  const { provider } = Route.useParams();
  return <OAuthCallbackPage provider={provider === 'facebook' ? 'facebook' : 'google'} />;
}
