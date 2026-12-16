import type { AxiosInstance } from 'axios';
import type { Column, Field, FieldGroup, TabGroup, View } from '@/features/rxsoft/types';

export type MetricsItem = {
  label: string;
  value: string | number;
  icon?: string;
  color?: string;
  format?: 'number' | 'currency';
};

export type MetricsConfig = {
  endpoint: string;
  items: (data: unknown) => MetricsItem[];
};

export type ModelConfig<T = any> = {
  id: string;
  title: string;
  description?: string;
  endpoint: string;
  columns: Column[];
  createFields?: Field[];
  createFieldGroups?: FieldGroup[];
  tabGroups?: TabGroup[];
  modalTitle?: string;
  buildCreatePayload?: (values: Record<string, unknown>) => unknown;
  buildUpdatePayload?: (values: Record<string, unknown>, row?: Record<string, unknown>) => unknown;
  buildFormState?: (row: Record<string, unknown>) => Record<string, unknown>;
  /**
   * Runs after a successful create POST, with the API response and the form
   * values. Use for side-channel writes the create DTO does not accept
   * (e.g. assigning patient tags after POST /patients).
   */
  onCreateSuccess?: (
    created: Record<string, unknown>,
    values: Record<string, unknown>
  ) => Promise<void> | void;
  renderCreateExtras?: (args: {
    formState: Record<string, unknown>;
    updateField: (name: string, value: unknown) => void;
  }) => React.ReactNode;
  renderHeaderActions?: (args: {
    rows: Record<string, unknown>[];
    refresh: () => void;
  }) => React.ReactNode;
  /**
   * Custom create modal rendered by the built-in New button instead of the
   * field-group form. Receives an onClose to close and a refresh to reload
   * the list after creation.
   */
  renderCreateModal?: (args: { onClose: () => void; refresh: () => void }) => React.ReactNode;
  transformRows?: (rows: Record<string, unknown>[]) => Record<string, unknown>[];
  /**
   * Gates the header New/create entry point. Defaults to true when any create
   * config exists (createFields/createFieldGroups/tabGroups/renderCreateModal);
   * set false to retire create while keeping list/view/edit behavior.
   */
  canCreate?: boolean;
  canDelete?: boolean;
  /** Per-row edit gate (e.g. global defaults are read-only for org admins). */
  canEditRow?: (row: Record<string, unknown>) => boolean;
  /** Per-row delete gate. */
  canDeleteRow?: (row: Record<string, unknown>) => boolean;
  canArchive?: boolean;
  canExport?: boolean;
  /**
   * When true (the default), clicking the table SN cell copies the row id and
   * shows a toast. Entity ID columns are intentionally omitted from lists.
   */
  copyRowIdOnSn?: boolean;
  csvEndpoint?: string;
  createPathBuilder?: () => string;
  detailPathBuilder?: (row: T) => string;
  editPathBuilder?: (row: T) => string;
  deletePathBuilder?: (row: T) => string;
  defaultState?: Record<string, unknown>;
  view?: View<T>;
  apiProvider?: AxiosInstance;
  minSearchLength?: number;
  debounceMs?: number;
  /**
   * How list params reach the backend.
   * - `rxsoft` (default): column filters are packed into the rxsoft `search`
   *   DSL bag by `buildRxsoftListParams`.
   * - `plain`: send `search`, `sortBy`, `sortOrder`, `page`, `limit` and each
   *   filter as its own query param (conversation / other services that read
   *   the fields directly).
   */
  listParamStyle?: 'rxsoft' | 'plain';
  metricsEndpoint?: string;
  metricsConfig?: MetricsConfig;
  superAdminOrgFilter?: boolean;
  listParams?: Record<string, unknown>;
  /** Sort applied until the user picks a column sort from a header. */
  defaultSort?: { sortBy: string; sortOrder: 'asc' | 'desc' };
  rowActions?: RowAction[];
  /** Render `rowActions` as inline icon buttons instead of a kebab menu. */
  rowActionsInline?: boolean;
  /** Query-key prefix used by the data page. Defaults to ['rxsoft-data-page', endpoint]. */
  queryKeyBase?: unknown[];
  /**
   * ACTIONS-level permission codes (access-control ladder, phase 2). When a code
   * is set the matching action is hidden unless the user's permissions match it
   * (wildcards apply — see `hasPermission`). An absent code leaves the action
   * exactly as it was, so untagged pages are unaffected.
   */
  permissions?: ActionPermissions;
};

/**
 * Per-page action map: which in-page button maps to which catalog code. Codes
 * mirror the backend catalog (`rxsoft.<module>.<resource>.<action>`).
 */
export type ActionPermissions = {
  create?: string;
  update?: string;
  delete?: string;
  export?: string;
  archive?: string;
  /** Per-row-action codes, keyed by `RowAction.id`. */
  rowActions?: Record<string, string>;
};

export type RowAction = {
  /** Stable key, used to look the action's permission code up in `permissions.rowActions`. */
  id?: string;
  label: string;
  icon?: React.ComponentType<{ size?: number }>;
  /** Navigate to a route when selected. */
  href?: (row: Record<string, unknown>) => string;
  /** Run a handler (e.g. a mutation + modal) when selected. */
  onClick?: (row: Record<string, unknown>) => void;
  /** Hide this action for rows that do not pass the predicate. */
  validate?: (row: Record<string, unknown>) => boolean;
};
