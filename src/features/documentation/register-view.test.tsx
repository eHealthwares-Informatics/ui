import { render } from '@test-utils';
import { fireEvent, screen } from '@testing-library/react';
import { createRef } from 'react';
import { RegisterView } from './register-view';
import type { DocumentDetail, DocumentSummary } from './types';

const summaries: DocumentSummary[] = [
  {
    id: 'DOC-QA-042',
    documentId: 'DOC-QA-042',
    title: 'Cleaning Validation for Tablet Compression Suite TC-04',
    sub: 'Cleaning validation / suite TC-04',
    type: 'SOP',
    version: '03.1',
    owner: 'Quality Assurance',
    status: 'In review',
    effectiveDate: '18 Feb 2025',
    lastModified: '14 Feb 2025 14:32 UTC',
  },
  {
    id: 'DOC-RA-006',
    documentId: 'DOC-RA-006',
    title: 'Annual Product Quality Review Procedure',
    sub: 'APQR cycle 2025',
    type: 'SOP',
    version: '01.2',
    owner: 'Regulatory Affairs',
    status: 'Draft',
    effectiveDate: '—',
    lastModified: '12 Feb 2025 16:22 UTC',
  },
];

const detail: DocumentDetail = {
  ...summaries[0],
  retention: '10 years',
  template: 'SOP-002',
  changeControl: 'CC-2025-0044',
  content: '<h2>Cleaning Validation</h2><p>Controlled content</p>',
  versions: [
    {
      version: 'v03.1',
      state: 'In review',
      effective: '18 Feb 2025',
      createdBy: 'Maya Chen',
      signature: 'Pending 2 of 3',
    },
  ],
  approvals: [
    {
      id: 'APR-001',
      name: 'A. Rahman',
      role: 'Manufacturing SME',
      userId: 'USR-1188',
      meaning: 'Reviewed',
      timestamp: '14 Feb 2025 13:02 UTC',
      status: 'reviewed',
    },
  ],
  route: {},
  comments: [],
  relatedRecords: [],
  compare: null,
  signatureStatus: {
    authored: 'Signed / M. Chen',
    smeReview: '2 of 3 signed',
    qaReview: 'Not started',
    finalApproval: 'Not started',
    narrative: '2 of 3 parallel reviews signed',
    detail: 'Final approval not yet applied',
  },
  createdBy: 'Maya Chen',
};

function renderRegister(overrides: Partial<Parameters<typeof RegisterView>[0]> = {}) {
  const props: Parameters<typeof RegisterView>[0] = {
    documents: summaries,
    stats: undefined,
    typeFilter: null,
    doc: detail,
    selectedDocId: 'DOC-QA-042',
    onSelectDoc: vi.fn(),
    editing: false,
    onEdit: vi.fn(),
    onCancelEdit: vi.fn(),
    onSaveDraft: vi.fn(),
    docBodyRef: createRef<HTMLDivElement>(),
    onSay: vi.fn(),
    onOpenCreate: vi.fn(),
    onOpenSign: vi.fn(),
    onViewChange: vi.fn(),
    onExportRegister: vi.fn(),
    ...overrides,
  };
  return { ...render(<RegisterView {...props} />), props };
}

describe('RegisterView', () => {
  it('renders the controlled register and filters by lifecycle state', () => {
    renderRegister();
    expect(screen.getByTestId('doc-row-DOC-QA-042')).toBeInTheDocument();
    expect(screen.getByTestId('doc-row-DOC-RA-006')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('register-filter-Draft'));
    expect(screen.queryByTestId('doc-row-DOC-QA-042')).not.toBeInTheDocument();
    expect(screen.getByTestId('doc-row-DOC-RA-006')).toBeInTheDocument();
  });

  it('filters with the search box and selects a record', () => {
    const { props } = renderRegister();
    fireEvent.change(screen.getByTestId('register-search'), {
      target: { value: 'annual product' },
    });
    expect(screen.getByTestId('doc-row-DOC-RA-006')).toBeInTheDocument();
    expect(screen.queryByTestId('doc-row-DOC-QA-042')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('doc-row-DOC-RA-006'));
    expect(props.onSelectDoc).toHaveBeenCalledWith('DOC-RA-006');
  });

  it('opens create and signing flows from the register and dossier', () => {
    const { props } = renderRegister();
    fireEvent.click(screen.getByTestId('create-document'));
    expect(props.onOpenCreate).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('dossier-sign-review'));
    expect(props.onOpenSign).toHaveBeenCalledWith('Reviewed');

    fireEvent.click(screen.getByTestId('dossier-edit'));
    expect(props.onEdit).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('export-register'));
    expect(props.onExportRegister).toHaveBeenCalledWith(summaries);
  });
});
