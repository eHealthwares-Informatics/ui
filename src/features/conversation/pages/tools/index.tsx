import { DataPageShell } from '@/components/page/data-page-shell';
import { toolsConfig } from './schema';

export function RxToolsPage() {
  return <DataPageShell config={toolsConfig} />;
}

export { toolsConfig } from './schema';
