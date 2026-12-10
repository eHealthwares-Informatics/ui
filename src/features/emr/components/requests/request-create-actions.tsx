import { Button, Group, Modal } from '@mantine/core';
import { useState } from 'react';
import { RequestForm } from './request-form';

const QUICK_TYPES = [
  { value: 'PRESCRIPTION', label: 'Prescription' },
  { value: 'LAB', label: 'Lab Test' },
  { value: 'RADIOLOGY', label: 'Radiology Test' },
] as const;

/**
 * Header actions for the requests list: one generic create button plus a button
 * per common request type (Prescription / Lab Test / Radiology Test) that opens
 * the form with that type pre-selected.
 */
export function RequestCreateActions({ refresh }: { refresh: () => void }) {
  const [openedType, setOpenedType] = useState<string | null>(null);

  const close = () => setOpenedType(null);
  const title =
    QUICK_TYPES.find((type) => type.value === openedType)?.label ?? 'New Clinical Request';

  return (
    <Group gap="xs">
      {QUICK_TYPES.map((type) => (
        <Button
          key={type.value}
          variant="subtle"
          data-testid={`header-new-${type.value.toLowerCase()}`}
          onClick={() => setOpenedType(type.value)}
        >
          {type.label}
        </Button>
      ))}
      <Button variant="subtle" data-testid="header-new" onClick={() => setOpenedType('')}>
        New Request
      </Button>

      <Modal opened={openedType !== null} onClose={close} title={title} size="lg" centered>
        {openedType !== null && (
          <RequestForm
            onClose={close}
            defaultRequestType={openedType}
            onCreated={() => {
              close();
              refresh();
            }}
          />
        )}
      </Modal>
    </Group>
  );
}
