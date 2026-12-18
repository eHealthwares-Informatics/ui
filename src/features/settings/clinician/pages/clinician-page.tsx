import { Button, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ClinicianProfileFields } from '@/features/emr/components/staff/clinician-profile-fields';
import {
  buildClinicianProfilePayload,
  clinicianProfileFromRow,
  emptyClinicianProfile,
  type ClinicianProfileValues,
} from '@/features/emr/lib/clinician-profile';
import { emrApi } from '@/lib/emr-api';
import { getApiErrorMessage } from '@/lib/get-api-error-message';
import { ContentSection } from '../../components/content-section';

function ClinicianProfileEditor({ initial }: { initial: Record<string, unknown> | null }) {
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<ClinicianProfileValues>(() =>
    initial ? clinicianProfileFromRow(initial) : emptyClinicianProfile()
  );

  const saveMutation = useMutation({
    mutationFn: async (values: ClinicianProfileValues) => {
      const { data } = await emrApi.put('/staff/me', buildClinicianProfilePayload(values));
      return data;
    },
    onSuccess: () => {
      notifications.show({
        color: 'green',
        title: 'Clinician profile saved',
        message: 'Your clinician profile has been updated.',
      });
      void queryClient.invalidateQueries({ queryKey: ['emr', 'staff', 'me'] });
      void queryClient.invalidateQueries({ queryKey: ['emr', 'staff'] });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Save failed',
        message: getApiErrorMessage(error),
      });
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        saveMutation.mutate(profile);
      }}
      data-testid="settings-clinician-form"
    >
      <ClinicianProfileFields
        value={profile}
        onChange={setProfile}
        disabled={saveMutation.isPending}
      />
      <Group justify="flex-end" mt="md">
        <Button type="submit" loading={saveMutation.isPending} data-testid="clinician-save">
          Save Clinician Profile
        </Button>
      </Group>
    </form>
  );
}

export function SettingsClinician() {
  const query = useQuery({
    queryKey: ['emr', 'staff', 'me'],
    queryFn: async () => {
      const { data } = await emrApi.get<Record<string, unknown> | null>('/staff/me');
      return data ?? null;
    },
  });

  return (
    <ContentSection
      title="Clinician"
      desc="Your professional profile, schedule, payment preference and engagement modes."
    >
      {query.isLoading && (
        <Text size="sm" c="dimmed">
          Loading clinician profile…
        </Text>
      )}
      {query.isError && (
        <Text size="sm" c="red" data-testid="settings-clinician-error">
          Could not load your clinician profile. Please try again.
        </Text>
      )}
      {!query.isLoading && !query.isError && (
        <ClinicianProfileEditor initial={query.data ?? null} />
      )}
    </ContentSection>
  );
}
