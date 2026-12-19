import { createFileRoute } from '@tanstack/react-router';
import { DocumentationConsole } from '@/features/documentation';

export const Route = createFileRoute('/_authenticated/documentation/configuration')({
  component: () => <DocumentationConsole section="configuration" />,
});
