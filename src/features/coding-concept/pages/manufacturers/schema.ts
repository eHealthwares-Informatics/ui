import type { Column, Field } from '@/features/rxsoft/types';
import type { ModelConfig } from '@/features/shared/model-schema';

const columns: Column[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
  { key: 'country', label: 'Country' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'nProducts', label: 'Products' },
  { key: 'isManufacturer', label: 'Manufacturer' },
  { key: 'isApplicant', label: 'Applicant' },
  { key: 'updatedAt', label: 'Updated' },
];

const createFields: Field[] = [
  { name: 'code', label: 'Code', required: true, col: 6 },
  { name: 'name', label: 'Name', required: true, col: 6 },
  { name: 'normalizedName', label: 'Normalized Name', col: 6 },
  { name: 'country', label: 'Country', col: 6 },
  { name: 'phone', label: 'Phone', col: 6 },
  { name: 'email', label: 'Email', col: 6 },
  { name: 'website', label: 'Website', col: 6 },
  { name: 'address', label: 'Address', type: 'textarea', col: 12 },
  { name: 'nProducts', label: 'Product Count', type: 'number', col: 6 },
  { name: 'isManufacturer', label: 'Is Manufacturer', type: 'switch', col: 6 },
  { name: 'isApplicant', label: 'Is Applicant', type: 'switch', col: 6 },
  { name: 'nafdacSources', label: 'NAFDAC Sources', col: 6 },
  { name: 'seedCode', label: 'Seed Code', col: 6 },
  { name: 'seedName', label: 'Seed Name', col: 6 },
  { name: 'seedMatchMethod', label: 'Seed Match Method', col: 6 },
  { name: 'aliases', label: 'Aliases (JSON)', type: 'json', col: 12 },
  { name: 'applicantIds', label: 'Applicant IDs (JSON)', type: 'json', col: 12 },
  { name: 'manufacturerIds', label: 'Manufacturer IDs (JSON)', type: 'json', col: 12 },
  { name: 'mergedCodes', label: 'Merged Codes (JSON)', type: 'json', col: 12 },
  { name: 'distributor', label: 'Distributors (JSON)', type: 'json', col: 12 },
  { name: 'sources', label: 'Sources (JSON)', type: 'json', col: 12 },
];

const NULLABLE_FIELDS = [
  'normalizedName',
  'country',
  'phone',
  'email',
  'website',
  'address',
  'nProducts',
  'isManufacturer',
  'isApplicant',
  'nafdacSources',
  'seedCode',
  'seedName',
  'seedMatchMethod',
  'aliases',
  'applicantIds',
  'manufacturerIds',
  'mergedCodes',
  'distributor',
  'sources',
] as const;

function buildCreatePayload(values: Record<string, unknown>) {
  const payload: Record<string, unknown> = {
    code: values.code,
    name: values.name,
  };
  for (const field of NULLABLE_FIELDS) {
    payload[field] = values[field] ?? undefined;
  }
  return payload;
}

function buildUpdatePayload(values: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};
  for (const field of ['code', 'name', ...NULLABLE_FIELDS]) {
    if (values[field] !== undefined) {
      payload[field] = values[field] ?? undefined;
    }
  }
  return payload;
}

export const manufacturersConfig: ModelConfig = {
  id: 'manufacturers',
  title: 'Manufacturers',
  description: 'Manage drug manufacturers and their contact information.',
  endpoint: '/manufacturers',
  columns,
  createFields,
  buildCreatePayload,
  buildUpdatePayload,
  canDelete: true,
};
