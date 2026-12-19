import type { AuditQuery } from './api';
import { Icon } from './icons';
import { sanitizeHtml } from './shared';
import type { AuditEvent, ReportsData } from './types';

type AuditViewProps = {
  events: AuditEvent[];
  filters: AuditQuery;
  onFiltersChange: (next: AuditQuery) => void;
  stats: ReportsData['stats'] | undefined;
  onExport: () => void;
  loading?: boolean;
};

export function AuditView({
  events,
  filters,
  onFiltersChange,
  stats,
  onExport,
  loading,
}: AuditViewProps) {
  const update = (patch: Partial<AuditQuery>) => onFiltersChange({ ...filters, ...patch });

  return (
    <div className="audit-plane">
      <div className="lbl">System of record</div>
      <h2>Audit trail</h2>
      <p className="lede">
        Every action is attributable, time-stamped, and retained. Audit records are immutable;
        corrections are recorded as additional events and cannot overwrite prior entries.
      </p>

      <div className="telemetry">
        <div className="tel">
          <div className="n">{stats?.controlledRecords ?? 0}</div>
          <div className="t">
            Controlled records
            <br />
            in Building 04
          </div>
        </div>
        <div className="tel">
          <div className="n">{(stats?.auditActionsThisMonth ?? 0).toLocaleString('en-US')}</div>
          <div className="t">
            Actions this month
            <br />
            February 2025
          </div>
        </div>
        <div className="tel">
          <div className="n">{stats?.pendingSignatures ?? 0}</div>
          <div className="t">
            Pending signatures
            <br />
            across 7 workflows
          </div>
        </div>
        <div className="tel">
          <div className="n red">{stats?.overdueReviews ?? 0}</div>
          <div className="t">
            Overdue reviews
            <br />
            escalation notified
          </div>
        </div>
      </div>

      <div className="filters">
        <label className="sr" htmlFor="fRange">
          Date range
        </label>
        <select
          id="fRange"
          value={filters.range ?? 'february-2025'}
          onChange={(event) => update({ range: event.target.value })}
          data-testid="audit-range"
        >
          <option value="february-2025">Range: February 2025</option>
          <option value="last-7-days">Range: last 7 days</option>
          <option value="last-24-hours">Range: last 24 hours</option>
          <option value="all">Range: all dates</option>
        </select>
        <label className="sr" htmlFor="fUser">
          User
        </label>
        <select
          id="fUser"
          value={filters.user ?? 'all'}
          onChange={(event) => update({ user: event.target.value })}
          data-testid="audit-user"
        >
          <option value="all">User: all</option>
          <option value="Maya Chen">Maya Chen</option>
          <option value="Luis Novak">Luis Novak</option>
          <option value="L. Novak">L. Novak</option>
          <option value="D. Okoye">D. Okoye</option>
          <option value="A. Rahman">A. Rahman</option>
          <option value="R. Patel">R. Patel</option>
          <option value="System">System</option>
        </select>
        <label className="sr" htmlFor="fRole">
          Role
        </label>
        <select
          id="fRole"
          value={filters.role ?? 'all'}
          onChange={(event) => update({ role: event.target.value })}
          data-testid="audit-role"
        >
          <option value="all">Role: all</option>
          <option value="QA Administrator">QA Administrator</option>
          <option value="Manufacturing SME">Manufacturing SME</option>
          <option value="Engineering SME">Engineering SME</option>
          <option value="QA Director">QA Director</option>
          <option value="Workflow engine">Workflow engine</option>
          <option value="Scheduler">Scheduler</option>
        </select>
        <label className="sr" htmlFor="fAction">
          Action type
        </label>
        <select
          id="fAction"
          value={filters.action ?? 'all'}
          onChange={(event) => update({ action: event.target.value })}
          data-testid="audit-action"
        >
          <option value="all">Action: all</option>
          <option value="Electronic signature applied">Electronic signature applied</option>
          <option value="Electronic signature attempt failed">
            Electronic signature attempt failed
          </option>
          <option value="Version created">Version created</option>
          <option value="Draft content modified">Draft content modified</option>
          <option value="Comment added">Comment added</option>
          <option value="Parallel review gate opened">Parallel review gate opened</option>
          <option value="Review request sent">Review request sent</option>
          <option value="Review escalated">Review escalated</option>
          <option value="Record created">Record created</option>
        </select>
        <label className="sr" htmlFor="fRecord">
          Record ID
        </label>
        <input
          id="fRecord"
          placeholder="Record ID…"
          value={filters.recordId ?? ''}
          onChange={(event) => update({ recordId: event.target.value })}
          data-testid="audit-record"
        />
        <button
          className="chip"
          id="sigOnly"
          aria-pressed={filters.signatureOnly === 'true'}
          onClick={() =>
            update({
              signatureOnly: filters.signatureOnly === 'true' ? 'false' : 'true',
            })
          }
          type="button"
          data-testid="audit-signature-only"
        >
          <Icon name="i-stamp" style={{ width: 12, height: 12 }} />
          Electronic signature events only
        </button>
        <button
          className="btn"
          style={{ marginLeft: 'auto' }}
          onClick={onExport}
          type="button"
          data-testid="audit-export"
        >
          <Icon name="i-download" />
          Export audit report
        </button>
      </div>

      <div id="auditList" aria-live="polite" aria-busy={loading}>
        {loading ? (
          <div className="reason" style={{ color: 'rgba(255,255,255,.6)', padding: 16 }}>
            Loading audit events…
          </div>
        ) : null}
        {!loading && events.length === 0 ? (
          <div className="reason" style={{ color: 'rgba(255,255,255,.6)', padding: 16 }}>
            No audit events match the selected filters.
          </div>
        ) : null}
        {events.map((event) => (
          <div className="audit-row" key={event.id} data-testid={`audit-event-${event.id}`}>
            <div className="ts">
              <b>{event.ts}</b>
              {event.user}
              <br />
              {event.role}
            </div>
            <div>
              <div className="act">{event.action}</div>
              <div
                className="detail"
                dangerouslySetInnerHTML={sanitizeHtml(
                  `<span class="was">${event.detail}</span><br>Record: ${event.record}<br>Reason: ${event.reason}`
                )}
              />
            </div>
            <div className="ev">
              {event.id}
              {event.signature ? (
                <>
                  <br />
                  <span className="sig">
                    <Icon name="i-stamp" style={{ width: 11, height: 11 }} />
                    Signed
                  </span>
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
