import { useEffect, useState } from 'react';
import { Icon } from './icons';
import type {
  CreateDocumentPayload,
  DocumentationMeta,
  SignatureResult,
  SignMeaning,
} from './types';

/* -------------------------------------------------------------------------- */
/* Sign modal                                                                 */
/* -------------------------------------------------------------------------- */

type SignModalProps = {
  open: boolean;
  documentId: string;
  version: string;
  title: string;
  meta: DocumentationMeta | undefined;
  initialMeaning: SignMeaning;
  error: string | null;
  submitting: boolean;
  receipt: SignatureResult | null;
  onClose: () => void;
  onSubmit: (payload: {
    meaning: SignMeaning;
    comment: string;
    password: string;
    code: string;
  }) => void;
  onViewAudit: () => void;
};

const MEANINGS: Array<{ value: SignMeaning; label: string }> = [
  { value: 'Authored', label: 'Authored — I prepared this content' },
  {
    value: 'Reviewed',
    label: 'Reviewed — I have reviewed the content and find it accurate',
  },
  { value: 'Approved', label: 'Approved — I authorise this version for use' },
  { value: 'Rejected', label: 'Rejected — I do not accept this version' },
  {
    value: 'Effective',
    label: 'Effective — this version becomes the current controlled copy',
  },
];

export function SignModal({
  open,
  documentId,
  version,
  title,
  meta,
  initialMeaning,
  error,
  submitting,
  receipt,
  onClose,
  onSubmit,
  onViewAudit,
}: SignModalProps) {
  const [meaning, setMeaning] = useState<SignMeaning>(initialMeaning);
  const [comment, setComment] = useState('');
  const [password, setPassword] = useState('validated-demo');
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMeaning(initialMeaning);
      setComment('');
      setPassword('validated-demo');
      setCode('');
      setLocalError(null);
    }
  }, [open, initialMeaning, documentId]);

  if (!open) {
    return null;
  }

  const actor = meta?.user;
  const shownError = localError ?? error;

  const submit = () => {
    if (!password.trim()) {
      setLocalError('Password is required to apply an electronic signature.');
      return;
    }
    if (!code.trim()) {
      setLocalError('Verification code is required. Enter the 6-digit code before signing.');
      return;
    }
    setLocalError(null);
    onSubmit({ meaning, comment, password, code });
  };

  return (
    <div
      className="scrim"
      id="modal-sign"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal open" role="dialog" aria-modal="true" aria-labelledby="signTitle">
        <div className="modal-head">
          <svg
            className="seal"
            viewBox="0 0 40 40"
            aria-hidden="true"
            style={{ width: 40, height: 40 }}
          >
            <rect
              x="3"
              y="3"
              width="34"
              height="34"
              fill="none"
              stroke="#D5A33B"
              strokeWidth="1.4"
            />
            <path d="M11 20.5l5 5L29 14" fill="none" stroke="#D5A33B" strokeWidth="2" />
          </svg>
          <div>
            <h2 id="signTitle">Apply electronic signature</h2>
            <span className="mono">
              {documentId} / v{version} / {title}
            </span>
          </div>
        </div>

        {receipt ? (
          <>
            <div className="modal-body receipt" id="signReceipt">
              <svg className="seal-big" viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r="34" stroke="#2E7D62" strokeWidth="1.6" fill="none" />
                <circle cx="40" cy="40" r="27" stroke="#2E7D62" strokeWidth="1" fill="none" />
                <path d="M26 41.5l9 9L56 29" stroke="#2E7D62" strokeWidth="3" fill="none" />
              </svg>
              <h3>Electronic signature recorded</h3>
              <p style={{ color: 'var(--ink-muted)', fontSize: 13, lineHeight: 1.6 }}>
                The signature is bound to {documentId} v{version} and to the immutable content hash
                of the reviewed version. The event is retained in the audit trail and cannot be
                deleted or edited.
              </p>
              <div className="line">
                <span id="receiptLine">{receipt.signature.line}</span>
                <br />
                <span id="receiptEvent">Event ID: {receipt.signature.eventId}</span>
                <br />
                Verification: password + one-time code / Manifest: {receipt.signature.manifestId}
              </div>
            </div>
            <div className="modal-foot" id="receiptFoot">
              <button
                className="btn"
                onClick={() => {
                  onClose();
                  onViewAudit();
                }}
                type="button"
                data-testid="sign-view-audit"
              >
                View audit event
              </button>
              <div className="right">
                <button
                  className="btn btn-primary"
                  onClick={onClose}
                  type="button"
                  data-testid="sign-receipt-close"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="modal-body" id="signForm">
              {shownError ? (
                <div className="err" id="signErr" role="alert">
                  <b>Identity verification failed. Signature was not recorded.</b>
                  <br />
                  {shownError}
                </div>
              ) : null}

              <div className="idblock">
                <div>
                  <div className="k">Signer</div>
                  <div className="v">{actor?.name ?? 'Maya Chen'}</div>
                </div>
                <div>
                  <div className="k">Role</div>
                  <div className="v">{actor?.role ?? 'QA Administrator'}</div>
                </div>
                <div>
                  <div className="k">User ID</div>
                  <div className="v">{actor?.userId ?? 'USR-1042'}</div>
                </div>
                <div>
                  <div className="k">Record</div>
                  <div className="v">
                    {documentId} / v{version}
                  </div>
                </div>
              </div>

              <fieldset>
                <legend>Meaning of signature</legend>
                {MEANINGS.map((item) => (
                  <label className="radio" key={item.value}>
                    <input
                      type="radio"
                      name="meaning"
                      value={item.value}
                      checked={meaning === item.value}
                      onChange={() => setMeaning(item.value)}
                    />{' '}
                    {item.label}
                  </label>
                ))}
              </fieldset>

              <div className="field">
                <label htmlFor="signComment">Comment (optional, retained in audit trail)</label>
                <textarea
                  id="signComment"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Reason for this signature…"
                />
              </div>
              <div className="field">
                <label htmlFor="signPass">Password</label>
                <input
                  id="signPass"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label htmlFor="signCode">Verification code</label>
                <input
                  id="signCode"
                  className="mono-in"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="6-digit code"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                />
                <div className="reason">
                  Demo verification code: <b>{meta?.verificationCode ?? '482913'}</b>. Entering any
                  other code demonstrates a failed verification and records the attempt.
                </div>
              </div>
            </div>

            <div className="modal-foot" id="signFoot">
              <span className="reason" style={{ margin: 0 }}>
                By signing you confirm your identity and the stated meaning. This action is legally
                attributable.
              </span>
              <div className="right">
                <button className="btn" onClick={onClose} type="button" data-testid="sign-cancel">
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  onClick={submit}
                  disabled={submitting}
                  type="button"
                  id="signSubmit"
                  data-testid="sign-submit"
                >
                  <Icon name="i-stamp" />
                  {submitting ? 'Signing…' : 'Sign and record'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Create modal                                                               */
/* -------------------------------------------------------------------------- */

type CreateModalProps = {
  open: boolean;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateDocumentPayload) => void;
};

const TEMPLATES = [
  'SOP-002 — Standard operating procedure',
  'PROT-011 — Validation protocol',
  'BMR-004 — Master batch record',
  'WI-006 — Work instruction',
  'TRN-003 — Training acknowledgement',
];

export function CreateModal({ open, submitting, error, onClose, onSubmit }: CreateModalProps) {
  const [template, setTemplate] = useState(TEMPLATES[0]);
  const [title, setTitle] = useState('Cleaning Validation for Granulation Suite GL-02');
  const [type, setType] = useState('SOP');
  const [owner, setOwner] = useState('Quality Assurance');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTemplate(TEMPLATES[0]);
      setTitle('Cleaning Validation for Granulation Suite GL-02');
      setType('SOP');
      setOwner('Quality Assurance');
      setValidationError(null);
    }
  }, [open]);

  if (!open) {
    return null;
  }

  const submit = () => {
    if (!title.trim()) {
      setValidationError('Document title is required before a draft can be created.');
      return;
    }
    if (!title.trim() || !type.trim() || !owner.trim()) {
      setValidationError('Document title, record class and owner function are required.');
      return;
    }
    setValidationError(null);
    onSubmit({ template, title: title.trim(), type, owner });
  };

  return (
    <div
      className="scrim"
      id="modal-create"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal open" role="dialog" aria-modal="true" aria-labelledby="createTitle">
        <div className="modal-head">
          <svg
            className="seal"
            viewBox="0 0 40 40"
            aria-hidden="true"
            style={{ width: 40, height: 40 }}
          >
            <rect
              x="3"
              y="3"
              width="34"
              height="34"
              fill="none"
              stroke="#17232D"
              strokeWidth="1.4"
            />
            <path d="M20 12v16M12 20h16" stroke="#17232D" strokeWidth="1.6" />
          </svg>
          <div>
            <h2 id="createTitle">Create controlled document</h2>
            <span className="mono">New record / initial version v01.0 / state: Draft</span>
          </div>
        </div>
        <div className="modal-body">
          {error || validationError ? (
            <div className="err" role="alert" data-testid="create-error">
              {validationError ?? error}
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="newTpl">Controlled template</label>
            <select
              id="newTpl"
              value={template}
              onChange={(event) => setTemplate(event.target.value)}
            >
              {TEMPLATES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="newTitle">Document title</label>
            <input
              id="newTitle"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              data-testid="create-title"
            />
          </div>
          <div className="field">
            <label htmlFor="newType">Record class</label>
            <select id="newType" value={type} onChange={(event) => setType(event.target.value)}>
              <option>SOP</option>
              <option>Protocol</option>
              <option>Batch record</option>
              <option>Work instruction</option>
              <option>Training</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="newOwner">Owner function</label>
            <select id="newOwner" value={owner} onChange={(event) => setOwner(event.target.value)}>
              <option>Quality Assurance</option>
              <option>Manufacturing</option>
              <option>Quality Control</option>
              <option>Regulatory Affairs</option>
              <option>Engineering</option>
            </select>
          </div>
          <div className="reason">
            Creating a record allocates a document ID, stores the template hash, and writes an audit
            event. The record is Draft and cannot be distributed until approved.
          </div>
        </div>
        <div className="modal-foot">
          <div className="right">
            <button className="btn" onClick={onClose} type="button" data-testid="create-cancel">
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={submit}
              disabled={submitting}
              type="button"
              id="createSubmit"
              data-testid="create-submit"
            >
              <Icon name="i-plus" />
              {submitting ? 'Creating…' : 'Create draft record'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Effective guard modal                                                      */
/* -------------------------------------------------------------------------- */

type GuardModalProps = {
  open: boolean;
  documentId: string;
  version: string;
  changeControl: string;
  onClose: () => void;
  onCreateChangeRequest: () => void;
};

export function GuardModal({
  open,
  documentId,
  version,
  changeControl,
  onClose,
  onCreateChangeRequest,
}: GuardModalProps) {
  if (!open) {
    return null;
  }
  return (
    <div
      className="scrim"
      id="modal-guard"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal open" role="dialog" aria-modal="true" aria-labelledby="guardTitle">
        <div className="modal-head">
          <svg
            className="seal"
            viewBox="0 0 40 40"
            aria-hidden="true"
            style={{ width: 40, height: 40 }}
          >
            <rect
              x="3"
              y="3"
              width="34"
              height="34"
              fill="none"
              stroke="#B84A3A"
              strokeWidth="1.4"
            />
            <path d="M20 11v11M20 27v2" stroke="#B84A3A" strokeWidth="2.2" />
          </svg>
          <div>
            <h2 id="guardTitle">Document is effective</h2>
            <span className="mono">
              {documentId} / v{version} / state: Effective
            </span>
          </div>
        </div>
        <div className="modal-body">
          <div className="err" style={{ marginBottom: 0 }}>
            This document is effective and cannot be edited without a change request.
            <br />
            <br />
            Effective content is immutable. To modify this procedure, open a change request against
            change control {changeControl || 'the change control register'}; a new version is then
            created and routed for review.
          </div>
        </div>
        <div className="modal-foot">
          <div className="right">
            <button className="btn" onClick={onClose} type="button" data-testid="guard-cancel">
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={onCreateChangeRequest}
              type="button"
              id="guardCC"
              data-testid="guard-create-cc"
            >
              <Icon name="i-arrow" />
              Create change request
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Word integration drawer                                                    */
/* -------------------------------------------------------------------------- */

export function WordDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) {
    return null;
  }
  return (
    <aside
      className="drawer open"
      id="drawer-word"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wordTitle"
    >
      <div className="drawer-head">
        <Icon name="i-word" className="icon icon-20" />
        <h2 id="wordTitle">Microsoft Word integration</h2>
        <button
          className="iconbtn"
          style={{ marginLeft: 'auto' }}
          onClick={onClose}
          aria-label="Close panel"
          type="button"
          data-testid="word-close"
        >
          <Icon name="i-x" />
        </button>
      </div>
      <div className="drawer-body">
        <div className="lbl">Recommended architecture</div>
        <p style={{ marginTop: 10, fontSize: 13, lineHeight: 1.65 }}>
          Do not treat the document as a file that is uploaded, downloaded and edited locally. Bind
          the document to a <b>server-side document service</b> and expose Word through{' '}
          <b>Microsoft Graph + a WOPI host</b>. The Word host renders and edits the checked-out
          copy; the file never leaves controlled storage.
        </p>

        <svg
          className="arch"
          viewBox="0 0 360 150"
          role="img"
          aria-label="Architecture: Microsoft Word connects through WOPI and Microsoft Graph to the document service, which stores versions and renders PDF/A, all recorded by the DMS audit trail"
        >
          <rect x="8" y="12" width="96" height="34" />
          <text x="20" y="33">
            Word
          </text>
          <rect x="132" y="12" width="106" height="34" className="node-live" />
          <text x="142" y="33">
            WOPI + Graph
          </text>
          <rect x="264" y="12" width="88" height="34" />
          <text x="276" y="33">
            Doc svc
          </text>
          <path d="M104 29h28M238 29h26" />
          <rect x="132" y="72" width="106" height="34" />
          <text x="142" y="93">
            Version store
          </text>
          <rect x="264" y="72" width="88" height="34" />
          <text x="276" y="93">
            PDF/A render
          </text>
          <path d="M185 46v26M292 46v26" />
          <rect x="8" y="72" width="96" height="34" />
          <text x="20" y="93">
            DMS audit
          </text>
          <path d="M132 89H104M185 106v18H56v-18" />
        </svg>

        <ul className="bullets">
          <li>
            <b>Check-out / check-in, not file transfer.</b> A single exclusive check-out per
            document prevents conflicting edits. Every save is versioned; every check-in is an audit
            event with user, timestamp and reason.
          </li>
          <li>
            <b>Tracked changes survive the round trip.</b> Word native revision marks are preserved
            and mapped to change IDs in the comparison ledger, so reviewers see{' '}
            <span className="mono">CHG-###</span> against each edit.
          </li>
          <li>
            <b>The effective version is rendered server-side.</b> Controlled copies are produced as
            immutable PDF/A from the current approved version, watermarked{' '}
            <span className="mono">CONTROLLED COPY / PRINTED COPIES ARE UNCONTROLLED</span>.
          </li>
          <li>
            <b>Signatures bind to content, not to the file.</b> The signature manifest stores record
            ID, version and a content hash, so re-saving the file cannot invalidate or silently
            replace a signed version.
          </li>
          <li>
            <b>Validation posture.</b> The WOPI host and document service are validated as
            GxP-relevant interfaces: configuration specification, IQ/OQ test scripts for check-out,
            versioning, conversion and audit logging, plus a periodic review of Graph permission
            scopes.
          </li>
          <li>
            <b>Fallback for offline authors.</b> Export to <span className="mono">.docx</span> with
            an embedded record header is permitted, but re-import requires a diff review and always
            creates a new draft version — never an overwrite.
          </li>
        </ul>

        <div className="reason" style={{ marginTop: 6 }}>
          In this prototype the authoring surface is bound to the document plane so reviewers can
          draft, comment and stage tracked changes without leaving the record. The production build
          routes the same content through the WOPI path.
        </div>
      </div>
    </aside>
  );
}
