import DOMPurify from 'dompurify';
import type { CSSProperties } from 'react';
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
  return (
    <div
      className={`status-strip${message.kind ? ` ${message.kind}` : ''}`}
      role="status"
      aria-live="polite"
      data-testid="status-strip"
    >
      <Icon name={message.kind === 'err' ? 'i-alert' : 'i-check'} />
      <span>{message.text}</span>
      <button
        className="iconbtn close"
        aria-label="Dismiss message"
        onClick={onClose}
        type="button"
        data-testid="status-close"
      >
        <Icon name="i-x" />
      </button>
    </div>
  );
}

const BADGE_MAP: Record<string, { cls: string; icon: string }> = {
  Draft: { cls: 'b-draft', icon: 'i-doc' },
  'In review': { cls: 'b-review', icon: 'i-clock' },
  Approved: { cls: 'b-approved', icon: 'i-check' },
  Effective: { cls: 'b-effective', icon: 'i-seal' },
  Superseded: { cls: 'b-superseded', icon: 'i-history' },
  Overdue: { cls: 'b-overdue', icon: 'i-alert' },
};

export function StatusBadge({ status }: { status: string }) {
  const badge = BADGE_MAP[status] ?? BADGE_MAP.Draft;
  return (
    <span className={`badge ${badge.cls}`}>
      <Icon name={badge.icon} />
      {status}
    </span>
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

export function panelStyle(left: number, top: number, width?: number): CSSProperties {
  return width ? { left, top, width } : { left, top };
}
