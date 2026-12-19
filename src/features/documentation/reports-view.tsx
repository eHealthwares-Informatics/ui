import { Icon } from './icons';
import type { ReportsData } from './types';

type ReportsViewProps = {
  reports: ReportsData | undefined;
  generatingId: string | null;
  onGenerateOutput: (outputId: string) => void;
  onPrint: () => void;
  onExportPdf: () => void;
};

function OutputThumbnail({ kind }: { kind: string }) {
  if (kind === 'signatures') {
    return (
      <svg
        viewBox="0 0 260 180"
        width="100%"
        height="auto"
        role="img"
        aria-label="Thumbnail of the electronic signature summary report"
      >
        <rect x="1" y="1" width="258" height="178" fill="#fff" stroke="#C8C3B9" />
        <rect x="16" y="16" width="120" height="10" fill="#17232D" />
        <g stroke="#C8C3B9" fill="none">
          <rect x="16" y="40" width="228" height="30" />
          <rect x="16" y="78" width="228" height="30" />
          <rect x="16" y="116" width="228" height="30" />
        </g>
        <g fill="#D5A33B">
          <rect x="24" y="50" width="8" height="8" />
          <rect x="24" y="88" width="8" height="8" />
          <rect x="24" y="126" width="8" height="8" />
        </g>
        <g fill="#68727A">
          <rect x="44" y="51" width="120" height="6" />
          <rect x="44" y="89" width="150" height="6" />
          <rect x="44" y="127" width="100" height="6" />
        </g>
        <rect x="16" y="158" width="120" height="6" fill="#2E7D62" />
      </svg>
    );
  }
  if (kind === 'audit') {
    return (
      <svg
        viewBox="0 0 260 180"
        width="100%"
        height="auto"
        role="img"
        aria-label="Thumbnail of the audit trail export"
      >
        <rect x="1" y="1" width="258" height="178" fill="#17232D" stroke="#17232D" />
        <rect x="16" y="16" width="90" height="8" fill="#D5A33B" />
        <g fill="rgba(255,255,255,.32)">
          <rect x="16" y="38" width="228" height="1" />
          <rect x="16" y="70" width="228" height="1" />
          <rect x="16" y="102" width="228" height="1" />
          <rect x="16" y="134" width="228" height="1" />
        </g>
        <g fill="rgba(255,255,255,.55)">
          <rect x="16" y="46" width="46" height="5" />
          <rect x="76" y="46" width="120" height="5" />
          <rect x="16" y="78" width="46" height="5" />
          <rect x="76" y="78" width="150" height="5" />
          <rect x="16" y="110" width="46" height="5" />
          <rect x="76" y="110" width="96" height="5" />
          <rect x="16" y="142" width="46" height="5" />
          <rect x="76" y="142" width="134" height="5" />
        </g>
        <g fill="#D5A33B">
          <rect x="212" y="46" width="32" height="5" />
          <rect x="212" y="110" width="32" height="5" />
        </g>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 260 180"
      width="100%"
      height="auto"
      role="img"
      aria-label="Thumbnail of the controlled document register export"
    >
      <rect x="1" y="1" width="258" height="178" fill="#fff" stroke="#C8C3B9" />
      <rect x="16" y="16" width="228" height="14" fill="#E8E4DB" />
      <rect x="16" y="40" width="228" height="1" fill="#C8C3B9" />
      <g fill="#17232D">
        <rect x="16" y="52" width="60" height="6" />
        <rect x="88" y="52" width="120" height="6" />
        <rect x="216" y="52" width="28" height="6" />
      </g>
      <g fill="#68727A">
        <rect x="16" y="72" width="60" height="5" />
        <rect x="88" y="72" width="140" height="5" />
        <rect x="16" y="90" width="60" height="5" />
        <rect x="88" y="90" width="112" height="5" />
        <rect x="16" y="108" width="60" height="5" />
        <rect x="88" y="108" width="150" height="5" />
        <rect x="16" y="126" width="60" height="5" />
        <rect x="88" y="126" width="96" height="5" />
      </g>
      <rect x="16" y="152" width="80" height="8" fill="#D5A33B" />
    </svg>
  );
}

export function ReportsView({
  reports,
  generatingId,
  onGenerateOutput,
  onPrint,
  onExportPdf,
}: ReportsViewProps) {
  return (
    <>
      <div className="command">
        <div>
          <div className="lbl crumb">Reporting / Controlled output</div>
          <h1>Validation and compliance reports</h1>
        </div>
        <div className="command-actions">
          <button className="btn" onClick={onPrint} type="button" data-testid="reports-print">
            <Icon name="i-print" />
            Print controlled copy
          </button>
          <button
            className="btn btn-primary"
            onClick={onExportPdf}
            type="button"
            data-testid="reports-export-pdf"
          >
            <Icon name="i-download" />
            Export PDF/A
          </button>
        </div>
      </div>

      {reports ? (
        <>
          <div className="tiles">
            {reports.tiles.map((tile) => (
              <div className="tile" key={tile.lines[0]}>
                <div className="n">{tile.n}</div>
                <div className="t">
                  {tile.lines[0]}
                  <br />
                  {tile.lines[1]}
                </div>
              </div>
            ))}
          </div>

          <div className="section-head">
            <h2>Generated outputs</h2>
            <p>
              Every controlled output is rendered from the current approved version as PDF/A,
              watermarked with the controlled-copy notice, and recorded in the audit trail with the
              requesting user and purpose.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',
              gap: 24,
              marginTop: 22,
            }}
          >
            {reports.outputs.map((output) => (
              <div key={output.id} data-testid={`report-output-${output.id}`}>
                <OutputThumbnail kind={output.kind} />
                <div className="lbl lbl-ink" style={{ marginTop: 12 }}>
                  {output.title}
                </div>
                <p className="reason">{output.description}</p>
                <p className="reason">
                  Last generated {output.generatedAt} by {output.generatedBy}.
                </p>
                <button
                  className="btn btn-sm"
                  style={{ marginTop: 10 }}
                  onClick={() => onGenerateOutput(output.id)}
                  disabled={generatingId === output.id}
                  type="button"
                  data-testid={`generate-output-${output.id}`}
                >
                  <Icon name="i-download" style={{ width: 13, height: 13 }} />
                  {generatingId === output.id ? 'Generating…' : 'Generate controlled copy'}
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="reason" style={{ marginTop: 24 }}>
          Loading reports…
        </p>
      )}
    </>
  );
}
