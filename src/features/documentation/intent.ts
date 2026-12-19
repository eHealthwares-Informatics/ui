/**
 * Lightweight cross-route hand-offs inside the Documentation module.
 * Keeps selected document and tab intent when navigation crosses the four
 * sidebar sub-menu routes.
 */
let pendingCompareDocId: string | null = null;
let pendingReviewsTab: 'queue' | 'workflow' | null = null;
let pendingReportsTab: 'reports' | 'audit' | null = null;
let lastSelectedDocId = 'DOC-QA-042';

export function requestDocumentCompare(documentId: string): void {
  pendingCompareDocId = documentId;
}

export function consumeCompareIntent(): string | null {
  const id = pendingCompareDocId;
  pendingCompareDocId = null;
  return id;
}

export function requestReviewsTab(tab: 'queue' | 'workflow'): void {
  pendingReviewsTab = tab;
}

export function consumeReviewsTab(): 'queue' | 'workflow' | null {
  const tab = pendingReviewsTab;
  pendingReviewsTab = null;
  return tab;
}

export function requestReportsTab(tab: 'reports' | 'audit'): void {
  pendingReportsTab = tab;
}

export function consumeReportsTab(): 'reports' | 'audit' | null {
  const tab = pendingReportsTab;
  pendingReportsTab = null;
  return tab;
}

export function getLastSelectedDocId(): string {
  return lastSelectedDocId;
}

export function setLastSelectedDocId(documentId: string): void {
  lastSelectedDocId = documentId;
}
