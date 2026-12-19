import {
  Box,
  Button,
  Card,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { Icon } from './icons';
import type { ReportsData } from './types';

type ReportsViewProps = {
  reports: ReportsData | undefined;
  generatingId: string | null;
  onGenerateOutput: (outputId: string) => void;
  onPrint: () => void;
  onExportPdf: () => void;
};

function outputIcon(kind: string): string {
  if (kind === 'signatures') {
    return 'i-stamp';
  }
  if (kind === 'audit') {
    return 'i-audit';
  }
  return 'i-reports';
}

export function ReportsView({
  reports,
  generatingId,
  onGenerateOutput,
  onPrint,
  onExportPdf,
}: ReportsViewProps) {
  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.08em' }}>
            Reporting / Controlled output
          </Text>
          <Title order={2}>Validation and compliance reports</Title>
        </Box>
        <Group gap="xs" wrap="wrap">
          <Button
            variant="default"
            leftSection={<Icon name="i-print" />}
            onClick={onPrint}
            data-testid="reports-print"
          >
            Print controlled copy
          </Button>
          <Button
            leftSection={<Icon name="i-download" />}
            onClick={onExportPdf}
            data-testid="reports-export-pdf"
          >
            Export PDF/A
          </Button>
        </Group>
      </Group>

      {reports ? (
        <>
          <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
            {reports.tiles.map((tile) => (
              <Paper key={tile.lines[0]} withBorder radius="md" p="md">
                <Text fw={700} fz="xl">
                  {tile.n}
                </Text>
                <Text size="xs" c="dimmed" tt="uppercase" fw={600} mt={4}>
                  {tile.lines[0]}
                  <br />
                  {tile.lines[1]}
                </Text>
              </Paper>
            ))}
          </SimpleGrid>

          <Box pt="md" style={{ borderTop: '1px solid var(--app-line)' }}>
            <Title order={3}>Generated outputs</Title>
            <Text size="sm" c="dimmed" maw={760} mt={4}>
              Every controlled output is rendered from the current approved version as PDF/A,
              watermarked with the controlled-copy notice, and recorded in the audit trail with the
              requesting user and purpose.
            </Text>
          </Box>

          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
            {reports.outputs.map((output) => (
              <Card
                key={output.id}
                withBorder
                radius="md"
                p="md"
                data-testid={`report-output-${output.id}`}
              >
                <Stack gap="xs">
                  <ThemeIcon size={44} radius="md" variant="light" color="blue">
                    <Icon name={outputIcon(output.kind)} style={{ width: 22, height: 22 }} />
                  </ThemeIcon>
                  <Text fw={600}>{output.title}</Text>
                  <Text size="xs" c="dimmed" style={{ flex: 1 }}>
                    {output.description}
                  </Text>
                  <Text size="xs" c="dimmed">
                    Last generated {output.generatedAt} by {output.generatedBy}.
                  </Text>
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<Icon name="i-download" style={{ width: 13, height: 13 }} />}
                    onClick={() => onGenerateOutput(output.id)}
                    loading={generatingId === output.id}
                    data-testid={`generate-output-${output.id}`}
                  >
                    Generate controlled copy
                  </Button>
                </Stack>
              </Card>
            ))}
          </SimpleGrid>
        </>
      ) : (
        <Paper withBorder radius="md" p="lg">
          <Text size="sm" c="dimmed">
            Loading reports…
          </Text>
        </Paper>
      )}
    </Stack>
  );
}
