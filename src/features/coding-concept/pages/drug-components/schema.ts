import type { Column, Field } from '@/features/rxsoft/types';
import type { ModelConfig } from '@/features/shared/model-schema';

const columns: Column[] = [
  { key: 'name', label: 'Name' },
  { key: 'unii', label: 'UNII' },
  { key: 'cas', label: 'CAS' },
  { key: 'pubchemCid', label: 'PubChem CID' },
  { key: 'substanceType', label: 'Type' },
  { key: 'updatedAt', label: 'Updated' },
];

const createFields: Field[] = [
  { name: 'name', label: 'Name', required: true, col: 6 },
  { name: 'substanceType', label: 'Substance Type', col: 6 },
  { name: 'unii', label: 'UNII', col: 4 },
  { name: 'cas', label: 'CAS Number', col: 4 },
  { name: 'inchikey', label: 'InChIKey', col: 4 },
  { name: 'pubchemCid', label: 'PubChem CID', col: 4 },
  { name: 'molecularFormula', label: 'Molecular Formula', col: 4 },
  { name: 'molecularWeight', label: 'Molecular Weight', col: 4 },
  { name: 'iupacName', label: 'IUPAC Name', type: 'textarea', col: 12 },
  { name: 'canonicalSmiles', label: 'Canonical SMILES', type: 'textarea', col: 12 },
  { name: 'synonyms', label: 'Synonyms (JSON)', type: 'json', col: 12 },
  { name: 'taxonomy', label: 'Taxonomy (JSON)', type: 'json', col: 12 },
  { name: 'provenanceSource', label: 'Provenance Sources (JSON)', type: 'json', col: 12 },
  { name: 'provenance', label: 'Provenance (JSON)', type: 'json', col: 12 },
];

const NULLABLE_FIELDS = [
  'unii',
  'cas',
  'inchikey',
  'pubchemCid',
  'molecularFormula',
  'molecularWeight',
  'iupacName',
  'canonicalSmiles',
  'substanceType',
  'synonyms',
  'taxonomy',
  'provenanceSource',
  'provenance',
] as const;

function buildCreatePayload(values: Record<string, unknown>) {
  const payload: Record<string, unknown> = { name: values.name };
  for (const field of NULLABLE_FIELDS) {
    payload[field] = values[field] ?? undefined;
  }
  return payload;
}

function buildUpdatePayload(values: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};
  if (values.name !== undefined) {
    payload.name = values.name;
  }
  for (const field of NULLABLE_FIELDS) {
    if (values[field] !== undefined) {
      payload[field] = values[field] ?? null;
    }
  }
  return payload;
}

export const codedDrugComponentsConfig: ModelConfig = {
  id: 'coded-drug-components',
  title: 'Drug Components',
  description: 'Manage active ingredients and component lookup values.',
  endpoint: '/drug-components',
  columns,
  createFields,
  buildCreatePayload,
  buildUpdatePayload,
  canDelete: true,
};
