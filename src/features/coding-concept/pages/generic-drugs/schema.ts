import {
  ColumnDataType,
  ColumnTypeFilters,
  type Column,
  type Field,
} from '@/features/rxsoft/types';
import type { ModelConfig } from '@/features/shared/model-schema';

const columns: Column[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
  { key: 'atcCode', label: 'ATC Code' },
  { key: 'profileType', label: 'Profile Type' },
  {
    key: 'updatedAt',
    label: 'Updated',
    dataType: ColumnDataType.DATE,
    filters: ColumnTypeFilters.DATE,
  },
];

const createFields: Field[] = [
  { name: 'code', label: 'Code', required: true, col: 4 },
  { name: 'name', label: 'Name', required: true, col: 8 },
  { name: 'atcCode', label: 'ATC Code', col: 6 },
  {
    name: 'profileType',
    label: 'Profile Type',
    col: 6,
    options: [
      { value: 'plants', label: 'Plants' },
      { value: 'minerals', label: 'Minerals' },
      { value: 'other', label: 'Other' },
      { value: 'biologics', label: 'Biologics' },
      { value: 'vaccines', label: 'Vaccines' },
      { value: 'oils_animals', label: 'Oils / Animals' },
      { value: 'others', label: 'Others' },
    ],
  },
  { name: 'provenanceSource', label: 'Provenance Source (JSON)', type: 'json', col: 12 },
];

function buildCreatePayload(values: Record<string, unknown>) {
  return {
    code: values.code,
    name: values.name,
    atcCode: values.atcCode || undefined,
    profileType: values.profileType || undefined,
    provenanceSource: values.provenanceSource ?? undefined,
  };
}

export const genericDrugsConfig: ModelConfig = {
  id: 'generic-drugs',
  title: 'Generic Drugs',
  description: 'Manage generic drug reference records.',
  endpoint: '/generic-drugs',
  columns,
  createFields,
  buildCreatePayload,
  buildUpdatePayload: buildCreatePayload,
  canDelete: true,
};
