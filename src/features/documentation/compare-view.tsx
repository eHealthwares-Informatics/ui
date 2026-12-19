import { useEffect, useMemo, useRef } from 'react';
import { Icon } from './icons';
import { sanitizeHtml } from './shared';
import type { DocumentCompare, DocumentDetail } from './types';

export type CompareTab = 'text' | 'table' | 'format' | 'meta' | 'redline';

const TABS: Array<{ id: CompareTab; label: string }> = [
  { id: 'text', label: 'Text' },
  { id: 'table', label: 'Tables' },
  { id: 'format', label: 'Formatting' },
  { id: 'meta', label: 'Metadata' },
  { id: 'redline', label: 'Redline' },
];

type CompareViewProps = {
  compare: DocumentCompare | undefined;
  doc: DocumentDetail | undefined;
  activeTab: CompareTab;
  onTabChange: (tab: CompareTab) => void;
  selectedChangeId: string | null;
  onSelectChange: (id: string) => void;
  swapped: boolean;
  onSwap: () => void;
  onExport: () => void;
  onApprove: () => void;
};

export function CompareView({
  compare,
  doc,
  activeTab,
  onTabChange,
  selectedChangeId,
  onSelectChange,
  swapped,
  onSwap,
  onExport,
  onApprove,
}: CompareViewProps) {
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  const visibleLedger = useMemo(() => {
    if (!compare) {
      return [];
    }
    if (activeTab === 'redline') {
      return compare.ledger;
    }
    return compare.ledger.filter((entry) => entry.kind === activeTab);
  }, [compare, activeTab]);

  useEffect(() => {
    if (!compare) {
      return;
    }
    const containers = [leftRef.current, rightRef.current];
    const all = activeTab === 'redline';
    containers.forEach((container) => {
      container?.querySelectorAll<HTMLElement>('.chg').forEach((element) => {
        const kind = element.getAttribute('data-kind');
        const dim = !(all || kind === activeTab || activeTab === 'text');
        element.style.opacity = dim ? '.35' : '';
      });
    });
  }, [activeTab, compare, swapped]);

  useEffect(() => {
    if (!selectedChangeId) {
      return;
    }
    const containers = [leftRef.current, rightRef.current];
    let first: HTMLElement | null = null;
    containers.forEach((container) => {
      container?.querySelectorAll<HTMLElement>('.chg').forEach((element) => {
        element.classList.remove('flash');
        if (element.getAttribute('data-chg') === selectedChangeId) {
          // Force reflow so the highlight animation restarts.
          void element.offsetWidth;
          element.classList.add('flash');
          if (!first) {
            first = element;
          }
        }
      });
    });
    if (first) {
      (first as HTMLElement).scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  }, [selectedChangeId, swapped]);

  const firstPane = swapped ? compare?.right : compare?.left;
  const secondPane = swapped ? compare?.left : compare?.right;

  return (
    <>
      <div className="command">
        <div>
          <div className="lbl crumb">Document control / Comparison</div>
          <h1>Compare versions</h1>
        </div>
        <div className="command-actions">
          <button className="btn" onClick={onSwap} type="button" data-testid="compare-swap">
            Swap sides
          </button>
          <button className="btn" onClick={onExport} type="button" data-testid="compare-export">
            <Icon name="i-download" />
            Export comparison report
          </button>
          <button
            className="btn btn-primary"
            onClick={onApprove}
            type="button"
            data-testid="compare-approve"
          >
            <Icon name="i-check" />
            Approve comparison
          </button>
        </div>
      </div>

      <div
        className="nav-tabs"
        role="tablist"
        aria-label="Comparison views"
        style={{ marginTop: 18 }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            data-cmp={tab.id}
            onClick={() => onTabChange(tab.id)}
            type="button"
            data-testid={`compare-tab-${tab.id}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="split-2" style={{ gridTemplateColumns: '320px minmax(0,1fr)' }}>
        <div>
          <div className="cmp-rail">
            <h2 className="lbl" style={{ marginBottom: 10 }}>
              Comparison set — {doc?.documentId ?? '—'}
            </h2>
            <button
              className="ver-opt"
              aria-pressed
              type="button"
              data-testid="compare-left-version"
            >
              <Icon name="i-doc" style={{ marginTop: 2 }} />
              <span>
                <span className="v">Left: {compare?.left.version ?? '—'}</span>
                <span className="d">
                  {compare?.left.state ?? ''} / {doc?.createdBy ?? ''}
                </span>
              </span>
            </button>
            <button
              className="ver-opt"
              aria-pressed
              type="button"
              data-testid="compare-right-version"
            >
              <Icon name="i-doc" style={{ marginTop: 2 }} />
              <span>
                <span className="v">Right: {compare?.right.version ?? '—'}</span>
                <span className="d">
                  {compare?.right.state ?? ''} / {doc?.owner ?? ''}
                </span>
              </span>
            </button>
            <div
              style={{
                borderTop: '1px solid var(--line)',
                margin: '14px 0 0',
                paddingTop: 14,
              }}
            >
              <div className="lbl" style={{ marginBottom: 8 }}>
                Change summary
              </div>
              <div className="kv">
                <dt>Text changes</dt>
                <dd>{compare?.summary.textChanges ?? 0}</dd>
              </div>
              <div className="kv">
                <dt>Table changes</dt>
                <dd>{compare?.summary.tableChanges ?? 0}</dd>
              </div>
              <div className="kv">
                <dt>Formatting changes</dt>
                <dd>{compare?.summary.formattingChanges ?? 0}</dd>
              </div>
              <div className="kv">
                <dt>Metadata changes</dt>
                <dd>{compare?.summary.metadataChanges ?? 0}</dd>
              </div>
              <div className="kv">
                <dt>Total change IDs</dt>
                <dd>{compare?.summary.total ?? 0}</dd>
              </div>
            </div>
            <div
              style={{
                borderTop: '1px solid var(--line)',
                margin: '14px 0 0',
                paddingTop: 14,
              }}
            >
              <div className="lbl" style={{ marginBottom: 8 }}>
                Legend
              </div>
              <div className="kv">
                <dt>
                  <ins>Inserted text</ins>
                </dt>
                <dd />
              </div>
              <div className="kv">
                <dt>
                  <del>Removed text</del>
                </dt>
                <dd />
              </div>
              <div className="kv">
                <dt>
                  <span className="mono" style={{ color: 'var(--red-ink)' }}>
                    Changed paragraph
                  </span>
                </dt>
                <dd />
              </div>
            </div>
          </div>
        </div>

        <div>
          {compare ? (
            <div className="panes">
              <div className="pane">
                <div className="pane-head">
                  <div className="v">
                    {firstPane?.version} — {firstPane?.state}
                  </div>
                  <span className="lbl">{firstPane?.label}</span>
                </div>
                <div
                  className="pane-body"
                  id={swapped ? 'paneRight' : 'paneLeft'}
                  ref={leftRef}
                  dangerouslySetInnerHTML={sanitizeHtml(firstPane?.html ?? '')}
                />
              </div>
              <div className="pane">
                <div className="pane-head">
                  <div className="v">
                    {secondPane?.version} — {secondPane?.state}
                  </div>
                  <span className="lbl">{secondPane?.label}</span>
                </div>
                <div
                  className="pane-body"
                  id={swapped ? 'paneLeft' : 'paneRight'}
                  ref={rightRef}
                  dangerouslySetInnerHTML={sanitizeHtml(secondPane?.html ?? '')}
                />
              </div>
            </div>
          ) : (
            <div className="pane">
              <div className="pane-body">Loading comparison…</div>
            </div>
          )}

          <div className="ledger" style={{ marginTop: 20 }}>
            <h3>Change ledger — every change carries a change ID and an audit annotation</h3>
            {visibleLedger.map((entry) => (
              <button
                key={entry.id}
                className="chg-row"
                data-target={entry.id}
                data-kind={entry.kind}
                aria-current={selectedChangeId === entry.id}
                onClick={() => onSelectChange(entry.id)}
                type="button"
                data-testid={`change-${entry.id}`}
              >
                <span className="cid">{entry.id}</span>{' '}
                <span className="kind">{entry.kindLabel}</span>
                <span className="was">{entry.was}</span>
                <span className="now">{entry.now}</span>
                <span className="note">{entry.note}</span>
              </button>
            ))}
            {visibleLedger.length === 0 ? (
              <div className="reason" style={{ padding: 14 }}>
                No changes of this type between the selected versions.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
