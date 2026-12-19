import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Icon } from './icons';
import { StatusBadge, sanitizeHtml } from './shared';
import type { Approval, DocumentDetail, DocumentSummary, ReportsData, SignMeaning } from './types';

const STATUS_FILTERS = [
  'all',
  'Draft',
  'In review',
  'Approved',
  'Effective',
  'Superseded',
  'Overdue',
];

type RegisterViewProps = {
  documents: DocumentSummary[];
  stats: ReportsData['stats'] | undefined;
  typeFilter: string | null;
  doc: DocumentDetail | undefined;
  selectedDocId: string;
  onSelectDoc: (id: string) => void;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSaveDraft: () => void;
  docBodyRef: RefObject<HTMLDivElement | null>;
  onSay: (text: string, kind?: 'warn' | 'err' | '') => void;
  onOpenCreate: () => void;
  onOpenSign: (meaning: SignMeaning) => void;
  onViewChange: (view: 'compare') => void;
  onExportRegister: (rows: DocumentSummary[]) => void;
};

function ApprovalSeal({ approval }: { approval: Approval }) {
  if (approval.status === 'reviewed') {
    return (
      <svg className="stamp-seal" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="none" stroke="#2E7D62" strokeWidth="1.4" />
        <path d="M13 20.5l4.6 4.6L27 15" fill="none" stroke="#2E7D62" strokeWidth="1.8" />
      </svg>
    );
  }
  if (approval.status === 'rejected') {
    return (
      <svg className="stamp-seal" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="none" stroke="#B84A3A" strokeWidth="1.4" />
        <path d="M14 14l12 12M26 14L14 26" fill="none" stroke="#B84A3A" strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg className="stamp-seal" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="none" stroke="#C8C3B9" strokeWidth="1.4" />
      <path d="M20 12v9l6 3.6" fill="none" stroke="#C8C3B9" strokeWidth="1.6" />
    </svg>
  );
}

function miniRouteStageIndex(doc: DocumentDetail): number {
  switch (doc.status) {
    case 'Draft':
      return 0;
    case 'In review':
    case 'Overdue':
      return 1;
    case 'Approved':
      return 2;
    case 'Effective':
      return 4;
    default:
      return 1;
  }
}

function MiniRoute({ doc }: { doc: DocumentDetail }) {
  const active = miniRouteStageIndex(doc);
  const stages = ['DRAFT', 'SME REVIEW ×3', 'QA REVIEW', 'REGULATORY', 'EFFECTIVE'];
  const xs = [20, 160, 320, 460, 620];
  const widths = [120, 140, 120, 120, 120];
  return (
    <div className="route-stage" style={{ marginTop: 22 }}>
      <svg
        className="route-svg"
        viewBox="0 0 900 92"
        role="img"
        aria-label="Workflow route: draft, parallel review gate with three reviewers, quality assurance review, regulatory review, final approval, effective"
      >
        <defs>
          <marker
            id="ah1"
            viewBox="0 0 8 8"
            refX="6"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path className="head" d="M0 0l7 4-7 4z" />
          </marker>
        </defs>
        <path className="line" d="M20 20h120" />
        <path className="line" d="M320 20h120" />
        <path className="line" d="M620 20h120" />
        <path className="line" d="M820 20h60" markerEnd="url(#ah1)" />
        <g>
          {stages.map((label, index) => {
            const isActive = index === active;
            return (
              <g key={label}>
                <rect
                  x={xs[index]}
                  y={8}
                  width={widths[index]}
                  height={24}
                  fill={isActive ? '#FFFDF6' : '#F4F1EA'}
                  stroke={isActive ? '#D5A33B' : '#C8C3B9'}
                />
                <text
                  x={xs[index] + 6}
                  y={24}
                  fontFamily="IBM Plex Mono"
                  fontSize="9"
                  fill={isActive ? '#8a6512' : '#17232D'}
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
        {doc.approvals.length > 0 ? (
          <g>
            <path className="line" d="M160 20v34h-60M300 20v34h60" />
            {doc.approvals.slice(0, 2).map((approval, index) => {
              const x = index === 0 ? 40 : 320;
              const reviewed = approval.status === 'reviewed';
              return (
                <g key={approval.id}>
                  <rect
                    x={x}
                    y={54}
                    width={120}
                    height={22}
                    fill="#fff"
                    stroke={reviewed ? '#2E7D62' : '#D5A33B'}
                    strokeDasharray={reviewed ? undefined : '3 3'}
                  />
                  <text
                    x={x + 6}
                    y={69}
                    fontFamily="IBM Plex Mono"
                    fontSize="8.5"
                    fill={reviewed ? '#2E7D62' : '#8a6512'}
                  >
                    {approval.name.toUpperCase()} {reviewed ? '✓' : '…'}
                  </text>
                </g>
              );
            })}
          </g>
        ) : null}
      </svg>
    </div>
  );
}

export function RegisterView({
  documents,
  stats,
  typeFilter,
  doc,
  selectedDocId,
  onSelectDoc,
  editing,
  onEdit,
  onCancelEdit,
  onSaveDraft,
  docBodyRef,
  onSay,
  onOpenCreate,
  onOpenSign,
  onViewChange,
  onExportRegister,
}: RegisterViewProps) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedVersion, setSelectedVersion] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!doc) {
      return;
    }
    setSelectedVersion(`v${doc.version} — current`);
  }, [doc?.documentId, doc?.version]);

  // Bind the controlled HTML once per edit session. While editing the DOM is
  // owned by contentEditable so query refreshes cannot overwrite keystrokes.
  const boundEditKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!editing) {
      boundEditKeyRef.current = null;
      return;
    }
    if (!docBodyRef.current || !doc) {
      return;
    }
    const key = `${doc.documentId}:${doc.version}`;
    if (boundEditKeyRef.current === key) {
      return;
    }
    boundEditKeyRef.current = key;
    docBodyRef.current.innerHTML = sanitizeHtml(doc.content).__html;
  }, [editing, doc, docBodyRef]);

  const visibleDocs = useMemo(() => {
    const query = search.toLowerCase().trim();
    return documents.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) {
        return false;
      }
      if (typeFilter && row.type !== typeFilter) {
        return false;
      }
      if (query) {
        const hay = `${row.id} ${row.title} ${row.owner} ${row.type} ${row.sub}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [documents, statusFilter, typeFilter, search]);

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: documents.length };
    for (const row of documents) {
      base[row.status] = (base[row.status] ?? 0) + 1;
    }
    return base;
  }, [documents]);

  const runCommand = (cmd: string) => {
    if (!docBodyRef.current) {
      return;
    }
    docBodyRef.current.focus();
    if (cmd === 'h3') {
      document.execCommand('formatBlock', false, 'h3');
      return;
    }
    if (cmd === 'insertTable') {
      document.execCommand(
        'insertHTML',
        false,
        '<table class="doc-table"><thead><tr><th>Limit type</th><th>Requirement</th><th>Method</th></tr></thead><tbody><tr><td>New criterion</td><td class="mono">NMT</td><td class="mono">Method</td></tr></tbody></table><p><br></p>'
      );
      return;
    }
    if (cmd === 'comment') {
      const selection = window.getSelection()?.toString().slice(0, 60) || 'Section';
      onSay(`Comment pinned to "${selection}" and queued for the review team.`);
      return;
    }
    document.execCommand(cmd, false);
  };

  return (
    <>
      <div className="command">
        <div>
          <div className="lbl crumb">Document control / Register</div>
          <h1>Controlled documents</h1>
        </div>
        <div className="command-actions">
          <button
            className="btn btn-primary"
            onClick={onOpenCreate}
            type="button"
            data-testid="create-document"
          >
            <Icon name="i-plus" />
            Create document
          </button>
          <button
            className="btn"
            onClick={() =>
              onSay(
                'Import uses the validated import pipeline. Use Create document to start from a controlled template.'
              )
            }
            type="button"
            data-testid="import-register"
          >
            Import
          </button>
          <button
            className="btn"
            onClick={() => onExportRegister(visibleDocs)}
            type="button"
            data-testid="export-register"
          >
            <Icon name="i-download" />
            Export register
          </button>
          <button
            className="btn"
            aria-label="Filter register"
            onClick={() => {
              searchRef.current?.focus();
              onSay(
                'Filter controls focused. Use lifecycle state chips or search to narrow the register.'
              );
            }}
            type="button"
            data-testid="filter-register"
          >
            <Icon name="i-filter" />
            Filter
          </button>
        </div>
      </div>

      <div className="metrics">
        <div className="metric">
          <span className="n">{stats?.controlledRecords ?? documents.length}</span>
          <span className="t">Controlled records</span>
        </div>
        <div className="metric">
          <span className="n amber">{stats?.openReviews ?? 0}</span>
          <span className="t">Open reviews</span>
        </div>
        <div className="metric">
          <span className="n red">{stats?.overdue ?? 0}</span>
          <span className="t">Overdue</span>
        </div>
        <div className="metric">
          <span className="n">{stats?.lastRegisterSync ?? '—'}</span>
          <span className="t">Last register sync</span>
        </div>
      </div>

      <div className="register">
        <div
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
            paddingBottom: 14,
          }}
        >
          <span className="lbl" style={{ marginRight: 4 }}>
            Lifecycle state
          </span>
          {STATUS_FILTERS.map((value) => (
            <button
              key={value}
              className="chip"
              data-filter={value}
              aria-pressed={statusFilter === value}
              onClick={() => setStatusFilter(value)}
              type="button"
              data-testid={`register-filter-${value}`}
            >
              {value === 'all' ? 'All' : value}{' '}
              {value === 'all' ? <span className="n">{counts.all ?? 0}</span> : null}
            </button>
          ))}
          {typeFilter ? (
            <span className="lbl" data-testid="register-type-filter">
              Type: {typeFilter}
            </span>
          ) : null}
          <label className="sr" htmlFor="regSearch">
            Search records
          </label>
          <input
            id="regSearch"
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ID, title, owner…"
            style={{
              marginLeft: 'auto',
              height: 32,
              padding: '0 10px',
              border: '1px solid var(--line)',
              borderRadius: 4,
              fontFamily: 'var(--mono)',
              fontSize: 12,
              minWidth: 220,
              background: 'var(--surface)',
            }}
            data-testid="register-search"
          />
        </div>

        <div className="tablewrap">
          <table className="reg" id="regTable">
            <caption>
              Controlled document register — Building 04, Northbridge Pharmaceutical. Select a row
              to open the record dossier.
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr">Select</span>
                </th>
                <th scope="col">Document ID</th>
                <th scope="col">Title</th>
                <th scope="col">Type</th>
                <th scope="col">Version</th>
                <th scope="col">Owner</th>
                <th scope="col">Status</th>
                <th scope="col">Effective date</th>
                <th scope="col">Last modified</th>
              </tr>
            </thead>
            <tbody id="regBody">
              {visibleDocs.map((row) => (
                <tr
                  key={row.id}
                  className="row"
                  data-id={row.id}
                  tabIndex={0}
                  aria-selected={row.id === selectedDocId}
                  onClick={() => onSelectDoc(row.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelectDoc(row.id);
                    }
                  }}
                  data-testid={`doc-row-${row.id}`}
                >
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.id}`}
                      onClick={(event) => event.stopPropagation()}
                    />
                  </td>
                  <td className="c-id">{row.id}</td>
                  <td className="c-title">
                    {row.title}
                    <small>{row.sub}</small>
                  </td>
                  <td className="c-mono">{row.type}</td>
                  <td className="c-mono">v{row.version}</td>
                  <td className="c-mono">{row.owner}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="c-mono">{row.effectiveDate}</td>
                  <td className="c-mono">{row.lastModified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {doc ? (
        <section className="dossier" aria-label="Selected document dossier">
          <header className="rec-head">
            <div className="rec-id" id="recId">
              {doc.documentId}
            </div>
            <h2 className="rec-title" id="recTitle">
              {doc.title}
            </h2>
            <div className="rec-meta">
              <span>
                Record class <b id="recType">{doc.type}</b>
              </span>
              <span>
                Version <b id="recVer">{doc.version}</b>
              </span>
              <span>
                Owner <b id="recOwner">{doc.owner}</b>
              </span>
              <span>
                Last modified <b id="recMod">{doc.lastModified}</b>
              </span>
              <span>
                Retention <b>{doc.retention}</b>
              </span>
            </div>
          </header>

          {editing ? (
            <div
              className="toolbar"
              id="editToolbar"
              role="toolbar"
              aria-label="Authoring controls"
            >
              <span className="tb-lbl">Authoring</span>
              <button
                data-cmd="bold"
                data-tip="Bold"
                aria-label="Bold"
                onClick={() => runCommand('bold')}
                type="button"
              >
                <b>B</b>
              </button>
              <button
                data-cmd="italic"
                data-tip="Italic"
                aria-label="Italic"
                onClick={() => runCommand('italic')}
                type="button"
              >
                <i>I</i>
              </button>
              <button
                data-cmd="underline"
                data-tip="Underline"
                aria-label="Underline"
                onClick={() => runCommand('underline')}
                type="button"
              >
                <u>U</u>
              </button>
              <span className="sep" aria-hidden="true" />
              <button
                data-cmd="h3"
                data-tip="Section heading"
                aria-label="Section heading"
                onClick={() => runCommand('h3')}
                type="button"
              >
                H3
              </button>
              <button
                data-cmd="insertUnorderedList"
                data-tip="Bulleted list"
                aria-label="Bulleted list"
                onClick={() => runCommand('insertUnorderedList')}
                type="button"
              >
                List
              </button>
              <button
                data-cmd="insertOrderedList"
                data-tip="Numbered procedure"
                aria-label="Numbered procedure"
                onClick={() => runCommand('insertOrderedList')}
                type="button"
              >
                Steps
              </button>
              <button
                data-cmd="insertTable"
                data-tip="Insert acceptance table"
                aria-label="Insert table"
                onClick={() => runCommand('insertTable')}
                type="button"
              >
                Table
              </button>
              <span className="sep" aria-hidden="true" />
              <button
                data-cmd="comment"
                data-tip="Pin comment to section"
                aria-label="Add comment"
                onClick={() => runCommand('comment')}
                type="button"
              >
                Comment
              </button>
              <div className="track">
                <Icon name="i-word" style={{ width: 13, height: 13 }} />
                <span>Bound to document service / autosave 30s</span>
                <button
                  className="btn btn-sm btn-primary"
                  id="saveDraft"
                  style={{ marginLeft: 6 }}
                  onClick={onSaveDraft}
                  type="button"
                  data-testid="save-draft"
                >
                  Save draft
                </button>
                <button
                  className="btn btn-sm"
                  id="cancelEdit"
                  style={{
                    background: 'transparent',
                    borderColor: 'rgba(255,255,255,.32)',
                    color: '#fff',
                  }}
                  onClick={onCancelEdit}
                  type="button"
                  data-testid="cancel-edit"
                >
                  Close
                </button>
              </div>
            </div>
          ) : null}

          <article className="doc-plane" id="docPlane">
            <div className="doc-head">
              <div className="lbl lbl-ink">Northbridge Pharmaceutical / Quality Assurance</div>
              <div className="doc-head-mid">
                <span className="stamp-word">CONTROLLED COPY</span>
                <div className="lbl" style={{ marginTop: 6 }}>
                  Printed copies are uncontrolled
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <label className="lbl" htmlFor="verSelect">
                  Version
                </label>
                <select
                  id="verSelect"
                  value={selectedVersion}
                  onChange={(event) => {
                    setSelectedVersion(event.target.value);
                    onSay(
                      `Version ${event.target.value
                        .split('—')[0]
                        .trim()} rendered. Signed content is immutable; differences are available in Document Compare.`,
                      'warn'
                    );
                  }}
                  data-testid="version-select"
                >
                  <option value={`v${doc.version} — current`}>v{doc.version} — current</option>
                  {doc.versions
                    .filter((version) => version.version !== `v${doc.version}`)
                    .map((version) => (
                      <option key={version.version} value={version.version}>
                        {version.version}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div
              key={`${doc.documentId}-${editing ? 'edit' : 'view'}`}
              className={`doc-body${editing ? ' editing' : ''}${!editing ? ' doc-swap' : ''}`}
              id="docBody"
              ref={docBodyRef}
              contentEditable={editing || undefined}
              suppressContentEditableWarning
              dangerouslySetInnerHTML={
                editing
                  ? undefined
                  : sanitizeHtml(
                      doc.content ||
                        `<h2>${doc.title}</h2><p>No content has been authored for this record yet.</p>`
                    )
              }
              data-testid="document-body"
            />
          </article>

          <div className="evidence">
            <section className="strip">
              <h3>Version history</h3>
              <table className="mini">
                <caption className="sr">Version history</caption>
                <thead>
                  <tr>
                    <th scope="col">Version</th>
                    <th scope="col">State</th>
                    <th scope="col">Effective</th>
                    <th scope="col">Created by</th>
                    <th scope="col">Signature</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.versions.map((version) => (
                    <tr key={version.version}>
                      <td>{version.version}</td>
                      <td>
                        <StatusBadge status={version.state} />
                      </td>
                      <td>{version.effective}</td>
                      <td>{version.createdBy}</td>
                      <td>{version.signature}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="strip">
              <h3>Review and approval — parallel review gate (3 of 3 required)</h3>
              <div className="approvals" id="approvalCards">
                {doc.approvals.map((approval) => {
                  const reviewed = approval.status === 'reviewed';
                  const rejected = approval.status === 'rejected';
                  const meaningClass = reviewed ? 'm-green' : rejected ? 'm-grey' : 'm-amber';
                  return (
                    <div className="approval-card" key={approval.id}>
                      <ApprovalSeal approval={approval} />
                      <div>
                        <div className="who">{approval.name}</div>
                        <div className="role">
                          {approval.role}
                          <br />
                          {approval.userId} / {approval.timestamp}
                        </div>
                        <span className={`meaning ${meaningClass}`}>
                          <Icon
                            name={reviewed ? 'i-check' : rejected ? 'i-x' : 'i-clock'}
                            style={{ width: 11, height: 11 }}
                          />
                          {reviewed ? 'Reviewed' : rejected ? 'Rejected' : 'Review pending'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <MiniRoute doc={doc} />
            </section>

            <section className="strip">
              <h3>Related records</h3>
              <table className="mini">
                <caption className="sr">Related records</caption>
                <thead>
                  <tr>
                    <th scope="col">Record</th>
                    <th scope="col">Relationship</th>
                    <th scope="col">State</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.relatedRecords.length > 0 ? (
                    doc.relatedRecords.map((related) => (
                      <tr key={related.record}>
                        <td className="mono">{related.record}</td>
                        <td className="sans">{related.relationship}</td>
                        <td>{related.state}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="sans" colSpan={3}>
                        No related records linked to this document.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          </div>

          <section className="comments" aria-label="Comment margin">
            <h3 className="lbl" style={{ marginBottom: 6 }}>
              Comment margin — pinned to sections
            </h3>
            {doc.comments.length > 0 ? (
              doc.comments.map((comment) => (
                <div className="comment" key={comment.id}>
                  <span className="anchor">{comment.anchor}</span>
                  <div className="body">
                    <span className="who">
                      {comment.who} / {comment.meta}
                    </span>
                    {comment.body}
                  </div>
                </div>
              ))
            ) : (
              <p className="reason">No reviewer comments are pinned to this record.</p>
            )}
          </section>

          <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              onClick={() => onOpenSign('Reviewed')}
              type="button"
              data-testid="dossier-sign-review"
            >
              <Icon name="i-stamp" />
              Sign review task
            </button>
            <button
              className="btn"
              onClick={() => onViewChange('compare')}
              type="button"
              data-testid="dossier-compare"
            >
              <Icon name="i-compare" />
              Compare versions
            </button>
            <button className="btn" onClick={onEdit} type="button" data-testid="dossier-edit">
              <Icon name="i-edit" />
              Edit content
            </button>
          </div>
        </section>
      ) : (
        <div className="dossier">
          <p className="reason" style={{ marginTop: 24 }}>
            Loading record dossier…
          </p>
        </div>
      )}
    </>
  );
}
