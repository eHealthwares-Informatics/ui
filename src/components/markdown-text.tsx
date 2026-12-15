import React from 'react';
import type { CSSProperties, ReactNode } from 'react';

/**
 * Lightweight, dependency-free markdown renderer for AI chat messages.
 * Supports headings, paragraphs, unordered/ordered lists, blockquotes,
 * fenced code blocks, horizontal rules, pipe tables and inline
 * bold / italic / strikethrough / code / links. All output is React elements
 * (no dangerouslySetInnerHTML) so AI content cannot inject markup.
 */

type MdListItem = {
  ordered: boolean;
  marker: string;
  text: string;
  level: number;
};

type MdBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: MdListItem[] }
  | { type: 'quote'; blocks: MdBlock[] }
  | { type: 'code'; language: string; text: string }
  | { type: 'hr' }
  | {
      type: 'table';
      header: string[];
      rows: string[][];
      alignments: Array<'left' | 'center' | 'right'>;
    };

const codeStyle: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  fontSize: '0.92em',
  padding: '1px 4px',
  borderRadius: 4,
  background: 'rgba(127,127,127,0.16)',
};

const linkStyle: CSSProperties = {
  color: 'inherit',
  textDecoration: 'underline',
};

const tableCellStyle: CSSProperties = {
  border: '1px solid rgba(127,127,127,0.3)',
  padding: '4px 8px',
  verticalAlign: 'top',
};

function normalizeText(text: string): string {
  return (text ?? '').replace(/\r\n?/g, '\n');
}

function indentLevel(raw: string): number {
  const expanded = raw.replace(/\t/g, '  ');
  const spaces = expanded.length - expanded.trimStart().length;
  return Math.min(3, Math.floor(spaces / 2));
}

function isLegacyHeading(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.length >= 3 &&
    trimmed.length <= 40 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-Z]/.test(trimmed) &&
    !/[a-z]/.test(trimmed) &&
    !trimmed.startsWith('|') &&
    !/^[-*+#>]/.test(trimmed)
  );
}

function isBlockStarter(raw: string): boolean {
  const line = raw.trim();
  if (!line) return true;
  if (/^\s*```/.test(raw)) return true;
  if (/^\s{0,3}#{1,6}\s+/.test(raw)) return true;
  if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(raw)) return true;
  if (/^\s{0,3}>\s?/.test(raw)) return true;
  if (/^\s*[-*+•]\s+/.test(raw)) return true;
  if (/^\s*\d+[.)]\s+/.test(raw)) return true;
  if (line.startsWith('|') && line.length > 1) return true;
  if (isLegacyHeading(raw)) return true;
  return false;
}

function splitTableRow(raw: string): string[] {
  let line = raw.trim();
  if (line.startsWith('|')) line = line.slice(1);
  if (line.endsWith('|')) line = line.slice(0, -1);
  return line.split('|').map((cell) => cell.trim());
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false;
  const header = lines[index].trim();
  const separator = lines[index + 1].trim();
  if (!header.startsWith('|') || !header.includes('|', 1)) return false;
  if (!separator.includes('|') || !separator.includes('-')) return false;
  const sepCells = splitTableRow(separator);
  return (
    sepCells.length > 0 && sepCells.every((cell) => /^:?-{2,}:?$/.test(cell.replace(/\s/g, '')))
  );
}

function tableAlignments(separator: string): Array<'left' | 'center' | 'right'> {
  return splitTableRow(separator).map((cell) => {
    const value = cell.replace(/\s/g, '');
    const left = value.startsWith(':');
    const right = value.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return 'left';
  });
}

function parseListLine(
  raw: string
): { ordered: boolean; marker: string; text: string; level: number } | null {
  const level = indentLevel(raw);
  const bullet = /^(\s*)[-*+•]\s+(.*)$/.exec(raw);
  if (bullet) {
    return { ordered: false, marker: '•', text: bullet[2], level };
  }
  const ordered = /^(\s*)(\d+)[.)]\s+(.*)$/.exec(raw);
  if (ordered) {
    return { ordered: true, marker: `${ordered[2]}.`, text: ordered[3], level };
  }
  return null;
}

function parseBlocks(text: string): MdBlock[] {
  const lines = normalizeText(text).split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) {
      i += 1;
      continue;
    }

    const fence = /^\s*```(.*)$/.exec(raw);
    if (fence) {
      const language = fence[1].trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', language, text: codeLines.join('\n') });
      continue;
    }

    if (isTableStart(lines, i)) {
      const header = splitTableRow(lines[i]);
      const alignments = tableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().length > 1) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', header, rows, alignments });
      continue;
    }

    const heading = /^\s{0,3}(#{1,6})\s+(.*)$/.exec(raw);
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length,
        text: heading[2].replace(/\s+#+\s*$/, '').trim(),
      });
      i += 1;
      continue;
    }

    if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(raw)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    if (/^\s{0,3}>\s?/.test(raw)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', blocks: parseBlocks(quoteLines.join('\n')) });
      continue;
    }

    const firstItem = parseListLine(raw);
    if (firstItem) {
      const items: MdListItem[] = [firstItem];
      i += 1;
      while (i < lines.length) {
        const nextRaw = lines[i];
        if (!nextRaw.trim()) break;
        const nextItem = parseListLine(nextRaw);
        if (nextItem) {
          items.push(nextItem);
          i += 1;
          continue;
        }
        // Indented continuation of the previous list item.
        if (/^\s+/.test(nextRaw) && !isBlockStarter(nextRaw)) {
          items[items.length - 1] = {
            ...items[items.length - 1],
            text: `${items[items.length - 1].text}\n${nextRaw.trim()}`,
          };
          i += 1;
          continue;
        }
        break;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    if (isLegacyHeading(raw)) {
      blocks.push({ type: 'heading', level: 3, text: line });
      i += 1;
      continue;
    }

    const paragraphLines = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !isBlockStarter(lines[i])) {
      paragraphLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paragraphLines.join('\n') });
  }

  return blocks;
}

function isWordChar(ch: string | undefined): boolean {
  return !!ch && /[A-Za-z0-9_]/.test(ch);
}

function findClosingToken(text: string, marker: string, from: number): number {
  let index = text.indexOf(marker, from);
  while (index !== -1) {
    if (index > from) {
      if (marker === '*') {
        const prev = text[index - 1];
        const next = text[index + 1];
        if (prev !== '*' && next !== '*') return index;
        index = text.indexOf(marker, index + 1);
        continue;
      }
      if (marker === '_') {
        if (!isWordChar(text[index - 1]) && !isWordChar(text[index + 1])) return index;
        index = text.indexOf(marker, index + 1);
        continue;
      }
      return index;
    }
    index = text.indexOf(marker, index + 1);
  }
  return -1;
}

function safeHref(raw: string): string {
  const value = raw.trim();
  return /^(https?:|mailto:|\/)/i.test(value) ? value : '#';
}

function parseInline(text: string, prefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let index = 0;
  let counter = 0;
  let buffer = '';

  const flush = () => {
    if (buffer) {
      nodes.push(buffer);
      buffer = '';
    }
  };

  const nextKey = () => `${prefix}-${counter++}`;

  const pushNode = (node: ReactNode) => {
    flush();
    nodes.push(node);
  };

  while (index < text.length) {
    const ch = text[index];

    if (ch === '\\' && index + 1 < text.length) {
      buffer += text[index + 1];
      index += 2;
      continue;
    }

    if (ch === '`') {
      const end = text.indexOf('`', index + 1);
      if (end > index + 1) {
        const code = text.slice(index + 1, end);
        pushNode(
          <code key={nextKey()} style={codeStyle}>
            {code}
          </code>
        );
        index = end + 1;
        continue;
      }
    }

    if (ch === '[') {
      const match = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(text.slice(index));
      if (match) {
        const key = nextKey();
        pushNode(
          <a
            key={key}
            href={safeHref(match[2])}
            target="_blank"
            rel="noopener noreferrer"
            style={linkStyle}
          >
            {parseInline(match[1], key)}
          </a>
        );
        index += match[0].length;
        continue;
      }
    }

    if (
      (text.startsWith('http://', index) || text.startsWith('https://', index)) &&
      (index === 0 || /[\s([{"']/.test(text[index - 1]))
    ) {
      let end = index;
      while (end < text.length && !/[\s<>"'`]/.test(text[end])) end += 1;
      const rawUrl = text.slice(index, end);
      const url = rawUrl.replace(/[).,;:!?]+$/, '');
      const trailing = rawUrl.slice(url.length);
      const key = nextKey();
      pushNode(
        <a
          key={key}
          href={safeHref(url)}
          target="_blank"
          rel="noopener noreferrer"
          style={linkStyle}
        >
          {url}
        </a>
      );
      if (trailing) buffer += trailing;
      index = end;
      continue;
    }

    let matched = false;
    for (const marker of ['***', '___', '**', '__', '~~', '*', '_']) {
      if (!text.startsWith(marker, index)) continue;
      if (marker.startsWith('_') && isWordChar(text[index - 1])) continue;
      const end = findClosingToken(text, marker, index + marker.length);
      if (end <= index + marker.length) continue;
      const inner = text.slice(index + marker.length, end);
      if (!inner.trim()) continue;
      const key = nextKey();
      if (marker === '***' || marker === '___') {
        pushNode(
          <strong key={key} style={{ fontWeight: 700 }}>
            <em style={{ fontStyle: 'italic' }}>{parseInline(inner, key)}</em>
          </strong>
        );
      } else if (marker === '**' || marker === '__') {
        pushNode(
          <strong key={key} style={{ fontWeight: 700 }}>
            {parseInline(inner, key)}
          </strong>
        );
      } else if (marker === '~~') {
        pushNode(
          <del key={key} style={{ textDecoration: 'line-through' }}>
            {parseInline(inner, key)}
          </del>
        );
      } else {
        pushNode(
          <em key={key} style={{ fontStyle: 'italic' }}>
            {parseInline(inner, key)}
          </em>
        );
      }
      index = end + marker.length;
      matched = true;
      break;
    }
    if (matched) continue;

    buffer += ch;
    index += 1;
  }

  flush();
  return nodes;
}

function renderBlock(block: MdBlock, key: string): ReactNode {
  switch (block.type) {
    case 'heading': {
      const size =
        block.level === 1
          ? '1.22em'
          : block.level === 2
            ? '1.13em'
            : block.level === 3
              ? '1.06em'
              : '1em';
      return (
        <div key={key} style={{ fontWeight: 700, fontSize: size, lineHeight: 1.35 }}>
          {parseInline(block.text, key)}
        </div>
      );
    }
    case 'paragraph':
      return (
        <p key={key} style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
          {parseInline(block.text, key)}
        </p>
      );
    case 'list':
      return (
        <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {block.items.map((item, itemIndex) => {
            const itemKey = `${key}-${itemIndex}`;
            return (
              <div
                key={itemKey}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 6,
                  paddingLeft: item.level * 16,
                }}
              >
                <span
                  style={{
                    flex: 'none',
                    minWidth: item.ordered ? '1.5em' : '0.9em',
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {item.marker}
                </span>
                <span style={{ flex: 1, minWidth: 0, whiteSpace: 'pre-wrap' }}>
                  {parseInline(item.text, itemKey)}
                </span>
              </div>
            );
          })}
        </div>
      );
    case 'quote':
      return (
        <div
          key={key}
          style={{
            borderLeft: '3px solid rgba(127,127,127,0.45)',
            paddingLeft: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {block.blocks.map((child, childIndex) => renderBlock(child, `${key}-${childIndex}`))}
        </div>
      );
    case 'code':
      return (
        <pre
          key={key}
          style={{
            margin: 0,
            padding: 10,
            borderRadius: 8,
            background: 'rgba(127,127,127,0.16)',
            overflowX: 'auto',
            maxWidth: '100%',
            boxSizing: 'border-box',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: '0.9em',
            lineHeight: 1.45,
            whiteSpace: 'pre',
          }}
        >
          <code>{block.text}</code>
        </pre>
      );
    case 'hr':
      return (
        <hr
          key={key}
          style={{
            border: 0,
            borderTop: '1px solid rgba(127,127,127,0.35)',
            margin: 0,
            width: '100%',
          }}
        />
      );
    case 'table':
      return (
        <div key={key} style={{ overflowX: 'auto', maxWidth: '100%' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: '0.92em' }}>
            <thead>
              <tr>
                {block.header.map((cell, cellIndex) => (
                  <th
                    key={`${key}-h-${cellIndex}`}
                    style={{
                      ...tableCellStyle,
                      fontWeight: 700,
                      textAlign: block.alignments[cellIndex] ?? 'left',
                    }}
                  >
                    {parseInline(cell, `${key}-h-${cellIndex}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={`${key}-r-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <td
                      key={`${key}-r-${rowIndex}-${cellIndex}`}
                      style={{
                        ...tableCellStyle,
                        textAlign: block.alignments[cellIndex] ?? 'left',
                      }}
                    >
                      {parseInline(cell, `${key}-r-${rowIndex}-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return null;
  }
}

export type MarkdownTextProps = {
  text: string;
  className?: string;
  style?: CSSProperties;
};

export function MarkdownText({ text, className, style }: MarkdownTextProps) {
  const blocks = parseBlocks(text);
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        wordBreak: 'break-word',
        minWidth: 0,
        ...style,
      }}
    >
      {blocks.map((block, index) => renderBlock(block, `md-${index}`))}
    </div>
  );
}

export default MarkdownText;
