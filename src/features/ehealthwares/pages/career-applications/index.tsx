import { useMemo, useState } from 'react';
import { DataPageShell } from '@/components/page/data-page-shell';
import { CareerApplicationEmailModal } from './email-modal';
import { buildCareerApplicationsConfig } from './schema';

export function EhealthwaresCareerApplicationsPage() {
  const [selectedApplication, setSelectedApplication] = useState<Record<string, unknown> | null>(
    null
  );
  const config = useMemo(
    () => buildCareerApplicationsConfig({ onSendOnboardingEmail: setSelectedApplication }),
    []
  );

  return (
    <>
      <DataPageShell config={config} />
      <CareerApplicationEmailModal
        application={selectedApplication}
        onClose={() => setSelectedApplication(null)}
      />
    </>
  );
}
