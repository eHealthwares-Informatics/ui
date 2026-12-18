import {
  Badge,
  Box,
  Button,
  Card,
  Center,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Stepper,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Search,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ClinicianProfileFields } from '@/features/emr/components/staff/clinician-profile-fields';
import { emptyClinicianProfile, hasAnyClinicianData } from '@/features/emr/lib/clinician-profile';
import { identityApi } from '@/lib/identity-api';

type PublicOrganisation = {
  id: string;
  code: string;
  name: string;
};

export function RxClinicianSignup() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [clinicianProfile, setClinicianProfile] = useState(emptyClinicianProfile);

  const query = useQuery({
    queryKey: ['organizations', 'public'],
    queryFn: async () => {
      const { data } = await identityApi.get<{ data?: PublicOrganisation[] }>(
        '/organizations/public'
      );
      return data?.data ?? [];
    },
    staleTime: 60_000,
  });

  const organisations = query.data ?? [];
  const selected = organisations.find((organisation) => organisation.id === selectedId) ?? null;
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return organisations;
    }
    return organisations.filter(
      (organisation) =>
        organisation.name.toLowerCase().includes(term) ||
        organisation.code.toLowerCase().includes(term)
    );
  }, [organisations, search]);

  return (
    <Box
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #F0FDFA 0%, #E0F2FE 50%, #F0F9FF 100%)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box
        component="header"
        style={{
          padding: '20px 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: 1280,
          width: '100%',
          margin: '0 auto',
        }}
      >
        <Group gap="sm">
          <img
            src="/assets/hexagon-logo.png"
            alt="eHealthWares"
            style={{ width: 40, height: 40, objectFit: 'contain' }}
          />
          <Box>
            <Text fw={700} style={{ color: '#0F172A' }} size="sm">
              eHealthWares
            </Text>
            <Text size="xs" style={{ color: '#64748B' }}>
              Clinician Network
            </Text>
          </Box>
        </Group>
        <Button
          component={Link}
          to="/sign-in"
          variant="subtle"
          color="dark"
          leftSection={<ArrowLeft size={16} />}
          data-testid="clinician-signup-back-to-signin"
        >
          Back to sign in
        </Button>
      </Box>

      <Box
        component="main"
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 1080,
          margin: '0 auto',
          padding: '12px 24px 64px',
        }}
      >
        <Stack gap="xl">
          <Stack gap="sm" align="center" ta="center" pt="md">
            <Badge variant="light" color="teal" leftSection={<Stethoscope size={13} />} size="lg">
              For healthcare professionals
            </Badge>
            <Text
              component="h1"
              fw={700}
              style={{
                color: '#0F172A',
                fontSize: 'clamp(30px, 4vw, 44px)',
                lineHeight: 1.15,
                letterSpacing: '-0.02em',
              }}
            >
              Sign up as a clinician
            </Text>
            <Text size="md" style={{ color: '#475569', maxWidth: 640 }}>
              Connect with your organisation on the eHealthwares platform. Choose an organisation
              below to continue your clinician onboarding.
            </Text>
          </Stack>

          <Card withBorder shadow="md" radius="lg" p={0} style={{ overflow: 'hidden' }}>
            <Box p="xl" style={{ borderBottom: '1px solid var(--app-line)' }}>
              <Stepper active={step} color="teal" size="sm" allowNextStepsSelect={false}>
                <Stepper.Step
                  label="Choose organisation"
                  description="Select where you practise"
                  icon={<Building2 size={18} />}
                />
                <Stepper.Step
                  label="Clinician profile"
                  description="Experience, schedule and preferences"
                  icon={<UserRound size={18} />}
                />
                <Stepper.Step
                  label="Review"
                  description="Confirm and continue"
                  icon={<CheckCircle2 size={18} />}
                />
              </Stepper>
            </Box>

            {step === 0 && (
              <Stack gap="lg" p="xl" data-testid="clinician-signup-step-choose">
                <Group justify="space-between" align="flex-end" gap="md" wrap="wrap">
                  <Box>
                    <Text fw={600} size="lg" style={{ color: '#0F172A' }}>
                      Organisations on the platform
                    </Text>
                    <Text size="sm" style={{ color: '#64748B' }}>
                      {organisations.length
                        ? `${organisations.length} organisation${organisations.length === 1 ? '' : 's'} available`
                        : 'Select the organisation you are joining'}
                    </Text>
                  </Box>
                  <TextInput
                    data-testid="clinician-signup-org-search"
                    placeholder="Search by name or code"
                    leftSection={<Search size={16} />}
                    value={search}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                    style={{ width: 'min(320px, 100%)' }}
                  />
                </Group>

                {query.isLoading && (
                  <Center py="xl">
                    <Stack align="center" gap="xs">
                      <Loader color="teal" />
                      <Text size="sm" c="dimmed">
                        Loading organisations…
                      </Text>
                    </Stack>
                  </Center>
                )}

                {query.isError && (
                  <Card withBorder p="lg" data-testid="clinician-signup-org-error">
                    <Stack gap="sm">
                      <Text fw={600} c="red">
                        Could not load organisations
                      </Text>
                      <Text size="sm" c="dimmed">
                        Please check your connection and try again.
                      </Text>
                      <Box>
                        <Button
                          variant="light"
                          color="teal"
                          size="xs"
                          onClick={() => void query.refetch()}
                        >
                          Retry
                        </Button>
                      </Box>
                    </Stack>
                  </Card>
                )}

                {!query.isLoading && !query.isError && filtered.length === 0 && (
                  <Card withBorder p="xl" data-testid="clinician-signup-org-empty">
                    <Stack align="center" gap="xs">
                      <ThemeIcon variant="light" color="gray" size={44} radius="xl">
                        <Building2 size={20} />
                      </ThemeIcon>
                      <Text fw={600}>
                        {search.trim() ? 'No matching organisations' : 'No organisations yet'}
                      </Text>
                      <Text size="sm" c="dimmed" ta="center">
                        {search.trim()
                          ? 'Try a different name or code.'
                          : 'Organisations will appear here once they are onboarded.'}
                      </Text>
                      {search.trim() && (
                        <Button variant="subtle" size="xs" onClick={() => setSearch('')}>
                          Clear search
                        </Button>
                      )}
                    </Stack>
                  </Card>
                )}

                {!query.isLoading && !query.isError && filtered.length > 0 && (
                  <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                    {filtered.map((organisation) => {
                      const active = selectedId === organisation.id;
                      return (
                        <Card
                          key={organisation.id}
                          component="button"
                          type="button"
                          withBorder
                          p="md"
                          radius="md"
                          data-testid={`clinician-signup-org-${organisation.code}`}
                          aria-pressed={active}
                          onClick={() => setSelectedId(organisation.id)}
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            borderColor: active ? '#0D9488' : 'var(--app-line)',
                            background: active ? '#F0FDFA' : undefined,
                            boxShadow: active ? '0 0 0 2px rgba(13, 148, 136, 0.14)' : undefined,
                            transition: 'border-color 120ms ease, background 120ms ease',
                          }}
                        >
                          <Group justify="space-between" align="flex-start" wrap="nowrap">
                            <Group gap="sm" wrap="nowrap" align="flex-start">
                              <ThemeIcon
                                variant="light"
                                color={active ? 'teal' : 'blue'}
                                size={44}
                                radius="md"
                              >
                                <Building2 size={20} />
                              </ThemeIcon>
                              <Box>
                                <Text fw={600} style={{ color: '#0F172A' }} lineClamp={2}>
                                  {organisation.name}
                                </Text>
                                <Text size="xs" c="dimmed" mt={2}>
                                  Code: {organisation.code}
                                </Text>
                              </Box>
                            </Group>
                            <ThemeIcon
                              variant={active ? 'filled' : 'outline'}
                              color={active ? 'teal' : 'gray'}
                              size={24}
                              radius="xl"
                            >
                              <Check size={14} />
                            </ThemeIcon>
                          </Group>
                        </Card>
                      );
                    })}
                  </SimpleGrid>
                )}

                <Group
                  justify="space-between"
                  pt="sm"
                  style={{ borderTop: '1px solid var(--app-line)' }}
                >
                  <Text size="sm" c="dimmed">
                    {selected ? `Selected: ${selected.name}` : 'Select an organisation to continue'}
                  </Text>
                  <Button
                    color="teal"
                    rightSection={<ArrowRight size={16} />}
                    disabled={!selected}
                    data-testid="clinician-signup-continue"
                    onClick={() => setStep(1)}
                  >
                    Continue
                  </Button>
                </Group>
              </Stack>
            )}

            {step === 1 && selected && (
              <Stack gap="lg" p="xl" data-testid="clinician-signup-step-profile">
                <Box>
                  <Text fw={600} size="lg" style={{ color: '#0F172A' }}>
                    Clinician profile
                  </Text>
                  <Text size="sm" style={{ color: '#64748B' }}>
                    Tell us about your professional background, availability and preferences. All
                    fields are optional and can be updated later.
                  </Text>
                </Box>

                <Card withBorder p="md" radius="md" style={{ background: '#F8FAFC' }}>
                  <Group gap="sm" wrap="nowrap" align="center">
                    <ThemeIcon variant="light" color="teal" size={36} radius="md">
                      <Stethoscope size={18} />
                    </ThemeIcon>
                    <Box>
                      <Text size="xs" c="dimmed">
                        Signing up with
                      </Text>
                      <Text fw={600} size="sm" style={{ color: '#0F172A' }}>
                        {selected.name} ({selected.code})
                      </Text>
                    </Box>
                  </Group>
                </Card>

                <ClinicianProfileFields value={clinicianProfile} onChange={setClinicianProfile} />

                <Group
                  justify="space-between"
                  pt="sm"
                  style={{ borderTop: '1px solid var(--app-line)' }}
                >
                  <Button
                    variant="default"
                    leftSection={<ArrowLeft size={16} />}
                    data-testid="clinician-signup-back-to-organisations"
                    onClick={() => setStep(0)}
                  >
                    Choose another organisation
                  </Button>
                  <Group gap="xs">
                    <Button
                      variant="subtle"
                      color="gray"
                      data-testid="clinician-signup-skip-profile"
                      onClick={() => setStep(2)}
                    >
                      Skip
                    </Button>
                    <Button
                      color="teal"
                      rightSection={<ArrowRight size={16} />}
                      data-testid="clinician-signup-continue-review"
                      onClick={() => setStep(2)}
                    >
                      Continue to review
                    </Button>
                  </Group>
                </Group>
              </Stack>
            )}

            {step === 2 && selected && (
              <Stack gap="lg" p="xl" data-testid="clinician-signup-step-review">
                <Card withBorder p="lg" radius="md" style={{ background: '#F8FAFC' }}>
                  <Group gap="md" align="flex-start" wrap="nowrap">
                    <ThemeIcon variant="light" color="teal" size={52} radius="lg">
                      <Building2 size={24} />
                    </ThemeIcon>
                    <Box style={{ flex: 1 }}>
                      <Text
                        size="xs"
                        fw={600}
                        c="teal.7"
                        tt="uppercase"
                        style={{ letterSpacing: 1 }}
                      >
                        Selected organisation
                      </Text>
                      <Text fw={700} size="xl" mt={4} style={{ color: '#0F172A' }}>
                        {selected.name}
                      </Text>
                      <Text size="sm" c="dimmed" mt={2}>
                        Organisation code: {selected.code}
                      </Text>
                    </Box>
                  </Group>
                </Card>

                <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
                  {[
                    {
                      icon: UserRound,
                      title: 'Clinician profile',
                      text: 'Share your introduction, experience, schedule and preferences.',
                    },
                    {
                      icon: ShieldCheck,
                      title: 'Verified access',
                      text: 'Your account is linked securely to your organisation.',
                    },
                    {
                      icon: Stethoscope,
                      title: 'Ready to practise',
                      text: 'Engage through calls, reviews and specialist consultations.',
                    },
                  ].map((item) => (
                    <Card key={item.title} withBorder p="md" radius="md">
                      <ThemeIcon variant="light" color="teal" size={36} radius="md" mb="sm">
                        <item.icon size={18} />
                      </ThemeIcon>
                      <Text fw={600} size="sm">
                        {item.title}
                      </Text>
                      <Text size="xs" c="dimmed" mt={4}>
                        {item.text}
                      </Text>
                    </Card>
                  ))}
                </SimpleGrid>

                <Card withBorder p="md" radius="md" data-testid="clinician-signup-review-profile">
                  <Text fw={600} size="sm" mb="xs">
                    Clinician profile
                  </Text>
                  {hasAnyClinicianData(clinicianProfile) ? (
                    <Stack gap={4}>
                      {[
                        ['Clinical profession', clinicianProfile.clinicalProfession],
                        ['Speciality', clinicianProfile.speciality],
                        ['Location', clinicianProfile.location],
                        ['Country of residence', clinicianProfile.countryOfResidence],
                        ['Payment frequency', clinicianProfile.paymentFrequency],
                        [
                          'Certifications',
                          clinicianProfile.certifications.length
                            ? `${clinicianProfile.certifications.length} added`
                            : '',
                        ],
                        [
                          'Engagement',
                          clinicianProfile.engagements.length
                            ? clinicianProfile.engagements.join(', ')
                            : '',
                        ],
                      ]
                        .filter(([, value]) => Boolean(value))
                        .map(([label, value]) => (
                          <Group key={label} justify="space-between" gap="sm">
                            <Text size="xs" c="dimmed">
                              {label}
                            </Text>
                            <Text size="xs" fw={500} ta="right">
                              {value}
                            </Text>
                          </Group>
                        ))}
                    </Stack>
                  ) : (
                    <Text size="sm" c="dimmed">
                      No clinician profile details added yet — you can complete them later in
                      Settings → Clinician.
                    </Text>
                  )}
                </Card>

                <Card withBorder p="md" radius="md" style={{ background: '#F0FDFA' }}>
                  <Group gap="sm" align="flex-start" wrap="nowrap">
                    <ShieldCheck
                      size={18}
                      color="#0D9488"
                      style={{ marginTop: 2, flexShrink: 0 }}
                    />
                    <Text size="sm" style={{ color: '#134E4A' }}>
                      Your clinician onboarding request will be associated with{' '}
                      <strong>{selected.name}</strong> ({selected.code}). If you already have
                      credentials for this organisation, you can sign in now to finish setting up
                      your clinician profile in Settings.
                    </Text>
                  </Group>
                </Card>

                <Group
                  justify="space-between"
                  pt="sm"
                  style={{ borderTop: '1px solid var(--app-line)' }}
                >
                  <Button
                    variant="default"
                    leftSection={<ArrowLeft size={16} />}
                    data-testid="clinician-signup-back-to-profile"
                    onClick={() => setStep(1)}
                  >
                    Back to clinician profile
                  </Button>
                  <Button
                    color="teal"
                    rightSection={<ArrowRight size={16} />}
                    data-testid="clinician-signup-finish"
                    onClick={() => navigate({ to: '/sign-in' })}
                  >
                    Continue to sign in
                  </Button>
                </Group>
              </Stack>
            )}
          </Card>

          <Group justify="center" gap="xs">
            <ShieldCheck size={15} color="#10B981" />
            <Text size="xs" style={{ color: '#64748B' }}>
              Your data is secure and encrypted
            </Text>
          </Group>
        </Stack>
      </Box>
    </Box>
  );
}
