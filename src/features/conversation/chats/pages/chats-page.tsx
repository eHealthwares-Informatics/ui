import { ChatUiPage } from '@/modules/chat-ui/pages/chat-ui-page';
import { useAuthStore } from '@/stores/auth-store';

const CONVERSATION_ADMIN_ROLES = new Set([
  'super_admin',
  'admin',
  'conversation_admin',
  'conversation_operator',
]);

export function Chats() {
  const roles = useAuthStore((state) => state.user?.roles ?? []);
  const isAdmin = roles.some((role) => CONVERSATION_ADMIN_ROLES.has(role));
  return <ChatUiPage mode={isAdmin ? 'admin' : 'user'} />;
}
