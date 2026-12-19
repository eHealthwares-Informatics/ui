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
    <>
      <div className="command">
        <div>
          <div className="lbl crumb">Administration / System controls</div>
          <h1>Roles, permissions and integration</h1>
        </div>
        <div className="command-actions">
          <button
            className="btn"
            onClick={onOpenWord}
            type="button"
            data-testid="admin-word-integration"
          >
            <Icon name="i-word" />
            Word integration approach
          </button>
          <button
            className="btn btn-primary"
            onClick={() => onSave(matrix)}
            disabled={saving}
            type="button"
            data-testid="save-permissions"
          >
            <Icon name="i-lock" />
            {saving ? 'Saving…' : 'Save permission set'}
          </button>
        </div>
      </div>

      <div className="section-head">
        <h2>Role and permission matrix</h2>
        <p>
          Permissions are enforced at the service layer. The interface disables actions the role
          cannot perform and states the reason; the API rejects them regardless of interface state.
        </p>
      </div>

      {admin ? (
        <>
          <div className="tablewrap" style={{ marginTop: 20 }}>
            <table className="matrix">
              <caption className="sr">Role and permission matrix</caption>
              <thead>
                <tr>
                  <th scope="col">Capability</th>
                  {admin.columns.map((column) => (
                    <th scope="col" key={column}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((row, rowIndex) => (
                  <tr key={row.capability}>
                    <td>{row.capability}</td>
                    {row.cells.map((cell, colIndex) => (
                      <td
                        key={`${row.capability}-${admin.columns[colIndex] ?? colIndex}`}
                        className={cell.state}
                      >
                        <button
                          type="button"
                          onClick={() => cycleCell(rowIndex, colIndex)}
                          title="Toggle capability state"
                          style={{
                            background: 'transparent',
                            border: 0,
                            cursor: 'pointer',
                            font: 'inherit',
                            color: 'inherit',
                            padding: 0,
                            width: '100%',
                          }}
                          data-testid={`matrix-cell-${rowIndex}-${colIndex}`}
                        >
                          {cell.label}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="section-head">
            <h2>Authentication and access controls</h2>
            <p>
              Part 11 identity controls are enforced at authentication and at the moment of
              signature. There is no anonymous approval path in the system.
            </p>
          </div>

          <div className="split-2" style={{ marginTop: 20 }}>
            <div>
              <table className="mini">
                <caption className="sr">Access control configuration</caption>
                <thead>
                  <tr>
                    <th scope="col">Control</th>
                    <th scope="col">Configuration</th>
                    <th scope="col">State</th>
                  </tr>
                </thead>
                <tbody>
                  {admin.accessControls.map((row) => (
                    <tr key={row.control}>
                      <td className="sans">{row.control}</td>
                      <td>{row.config}</td>
                      <td className="yes">{row.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <table className="mini">
                <caption className="sr">Electronic signature configuration</caption>
                <thead>
                  <tr>
                    <th scope="col">Signature attribute</th>
                    <th scope="col">Recorded value</th>
                  </tr>
                </thead>
                <tbody>
                  {admin.signatureConfig.map((row) => (
                    <tr key={row.attribute}>
                      <td className="sans">{row.attribute}</td>
                      <td>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <p className="reason" style={{ marginTop: 24 }}>
          Loading administration settings…
        </p>
      )}
    </>
  );
}
