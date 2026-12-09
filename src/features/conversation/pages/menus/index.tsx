import { DataPageShell } from '@/components/page/data-page-shell';
import { menusConfig } from './schema';

export function RxMenusPage() {
  return <DataPageShell config={menusConfig} />;
}

export { menusConfig } from './schema';
