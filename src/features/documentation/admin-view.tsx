import {
  Badge,
  Box,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import type { AdminData, RoleMatrixCell, RoleMatrixRow } from './types';

type AdminViewProps = {
  admin: AdminData | undefined;
  saving: boolean;
  onSave: (matrix: RoleMatrixRow[]) => Promise<void> | void;
  onOpenWord: () => void;
};

const NEXT_STATE: Record<string, { state: string; label: string }> = {
  yes: { state: 'limited', label: '◐' },
  limited: { state: 'no', label: '✕' },
  no: { state: 'yes', label: '✓' },
};

export function AdminView({ admin, saving, onSave, onOpenWord }: AdminViewProps) {
  const [matrix, setMatrix] = useState<RoleMatrixRow[]>([]);

  useEffect(() => {
    if (admin) {
      setMatrix(admin.roleMatrix);
    }
  }, [admin]);

  const cycleCell = (rowIndex: number, colIndex: number) => {
    setMatrix((current) =>
      current.map((row, r) => {
        if (r !== rowIndex) {
          return row;
        }
        return {
          ...row,
          cells: row.cells.map((cell, c) => {
            if (c !== colIndex) {
              return cell;
            }
            const next = NEXT_STATE[cell.state] ?? NEXT_STATE.no;
            return { state: next.state, label: next.label } as RoleMatrixCell;
          }),
        };
      })
    );
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.08em' }}>
            Administration / System controls
          </Text>
          <Title order={2}>Roles, permissions and integration</Title>
        </Box>
        <Group gap="xs" wrap="wrap">
          <Button
            variant="default"
            leftSection={<Icon name="i-word" />}
            onClick={onOpenWord}
            data-testid="admin-word-integration"
          >
            Word integration approach
          </Button>
          <Button
            leftSection={<Icon name="i-lock" />}
            onClick={() => onSave(matrix)}
            loading={saving}
            data-testid="save-permissions"
          >
            Save permission set
          </Button>
        </Group>
      </Group>

      <Box>
        <Title order={3}>Role and permission matrix</Title>
        <Text size="sm" c="dimmed" mt={4}>
          Permissions are enforced at the service layer. The interface disables actions the role
          cannot perform and states the reason; the API rejects them regardless of interface state.
        </Text>
      </Box>

      {admin ? (
        <>
          <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
            <Table.ScrollContainer minWidth={760}>
              <Table fz="sm" verticalSpacing="xs">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Capability</Table.Th>
                    {admin.columns.map((column) => (
                      <Table.Th key={column} ta="center">
                        {column}
                      </Table.Th>
                    ))}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {matrix.map((row, rowIndex) => (
                    <Table.Tr key={row.capability}>
                      <Table.Td>{row.capability}</Table.Td>
                      {row.cells.map((cell, colIndex) => (
                        <Table.Td key={`${row.capability}-${colIndex}`} ta="center">
                          <UnstyledButton
                            onClick={() => cycleCell(rowIndex, colIndex)}
                            title="Toggle capability state"
                            style={{ display: 'inline-flex', cursor: 'pointer' }}
                            data-testid={`matrix-cell-${rowIndex}-${colIndex}`}
                          >
                            <Badge
                              variant="light"
                              color={
                                cell.state === 'yes'
                                  ? 'green'
                                  : cell.state === 'limited'
                                    ? 'yellow'
                                    : 'gray'
                              }
                            >
                              {cell.label}
                            </Badge>
                          </UnstyledButton>
                        </Table.Td>
                      ))}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>

          <Box pt="md" style={{ borderTop: '1px solid var(--app-line)' }}>
            <Title order={3}>Authentication and access controls</Title>
            <Text size="sm" c="dimmed" mt={4}>
              Part 11 identity controls are enforced at authentication and at the moment of
              signature. There is no anonymous approval path in the system.
            </Text>
          </Box>

          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
            <Paper withBorder radius="md" p="md">
              <Title order={5} mb="sm">
                Access control configuration
              </Title>
              <Table fz="xs" verticalSpacing="xs">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Control</Table.Th>
                    <Table.Th>Configuration</Table.Th>
                    <Table.Th>State</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {admin.accessControls.map((row) => (
                    <Table.Tr key={row.control}>
                      <Table.Td>{row.control}</Table.Td>
                      <Table.Td ff="monospace">{row.config}</Table.Td>
                      <Table.Td>
                        <Badge color="green" variant="light" size="xs">
                          {row.state}
                        </Badge>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Paper>

            <Paper withBorder radius="md" p="md">
              <Title order={5} mb="sm">
                Electronic signature configuration
              </Title>
              <Table fz="xs" verticalSpacing="xs">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Signature attribute</Table.Th>
                    <Table.Th>Recorded value</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {admin.signatureConfig.map((row) => (
                    <Table.Tr key={row.attribute}>
                      <Table.Td>{row.attribute}</Table.Td>
                      <Table.Td ff="monospace">{row.value}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Paper>
          </SimpleGrid>
        </>
      ) : (
        <Paper withBorder radius="md" p="lg">
          <Text size="sm" c="dimmed">
            Loading administration settings…
          </Text>
        </Paper>
      )}
    </Stack>
  );
}
