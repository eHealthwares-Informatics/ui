import { Alert, Badge } from '@mantine/core';
import DOMPurify from 'dompurify';
import { Icon } from './icons';

export type StatusMessage = {
  text: string;
  kind?: 'warn' | 'err' | '';
};

export function StatusStrip({
  message,
  onClose,
}: {
  message: StatusMessage | null;
  onClose: () => void;
}) {
  if (!message) {
    return null;
  }
  const color = message.kind === 'err' ? 'red' : message.kind === 'warn' ? 'yellow' : 'green';
  return (
    <Alert
      color={color}
      variant="light"
      withCloseButton
      onClose={onClose}
      icon={<Icon name={message.kind === 'err' ? 'i-alert' : 'i-check'} />}
      role="status"
      aria-live="polite"
      data-testid="status-strip"
    >
      {message.text}
    </Alert>
  );
}

const BADGE_MAP: Record<string, { color: string; icon: string }> = {
  Draft: { color: 'blue', icon: 'i-doc' },
  'In review': { color: 'yellow', icon: 'i-clock' },
  Approved: { color: 'green', icon: 'i-check' },
  Effective: { color: 'green', icon: 'i-seal' },
  Superseded: { color: 'gray', icon: 'i-history' },
  Overdue: { color: 'red', icon: 'i-alert' },
};

export function StatusBadge({ status }: { status: string }) {
  const badge = BADGE_MAP[status] ?? BADGE_MAP.Draft;
  return (
    <Badge
      color={badge.color}
      variant="light"
      size="sm"
      leftSection={<Icon name={badge.icon} style={{ width: 12, height: 12 }} />}
    >
      {status}
    </Badge>
  );
}

export function sanitizeHtml(html: string): { __html: string } {
  return {
    __html: DOMPurify.sanitize(html ?? '', {
      ADD_ATTR: ['target', 'tabindex', 'data-chg', 'data-kind'],
    }),
  };
}

export function downloadText(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell === null || cell === undefined ? '' : String(cell);
          return `"${value.replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\n');
}

export function errorMessage(error: unknown): string {
  const maybe = error as {
    response?: { data?: { message?: string | string[] } };
    message?: string;
  };
  const message = maybe?.response?.data?.message;
  if (Array.isArray(message)) {
    return message.join(', ');
  }
  if (typeof message === 'string' && message) {
    return message;
  }
  return maybe?.message ?? 'Request failed';
}
