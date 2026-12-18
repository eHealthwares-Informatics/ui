import { createFileRoute } from '@tanstack/react-router';
import { SettingsClinician } from '@/features/settings/clinician';

export const Route = createFileRoute('/_authenticated/settings/clinician')({
  component: SettingsClinician,
});
