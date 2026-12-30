import {
  ActionIcon,
  Button,
  Checkbox,
  CheckboxGroup,
  Divider,
  Group,
  NumberInput,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { formatEnum } from '../../lib/emr-constants';
import type {
  FormFieldSchema,
  FormFieldType,
  FormRuntimeContext,
  FormSchema,
} from '../../lib/emr-types';
import { AnnotateField } from '../forms/annotate';
import { VitalsCameraField } from '../forms/vitals/vitals-camera-field';
import { WaveformField, parseStoredWaveform } from '../forms/vitals/waveform-field';
import { AuthPatientPicker, type AuthPatientValue } from '../shared/auth-patient-picker';
import {
  DepartmentSelect,
  toDepartmentOption,
  useDepartmentsForLocation,
  type DepartmentOption,
} from '../shared/department-select';
import { DicomTestSearch, type DicomTest } from '../shared/dicom-test-search';
import { FileUploadField } from '../shared/file-upload-field';
import { FormQrCode } from '../shared/form-qr-code';
import { HtmlField } from '../shared/html-field';
import { LoincTestSearch, type LoincTest } from '../shared/loinc-test-search';
import {
  MasterItemSearch,
  type MasterItem,
  type MasterItemKind,
} from '../shared/master-item-search';
import { PatientPicker, type PatientOption } from '../shared/patient-picker';
import { PrintSendActions } from '../shared/print-send-actions';
import { SendFormCard } from '../shared/send-form-card';
import {
  StaffPicker,
  type StaffOption,
  toStaffOption,
  useStaffByUserId,
  useStaffByUserIdQuery,
} from '../shared/staff-picker';

export type FormData = Record<string, unknown>;

/** Restrict the catalogue picker for the field's control type. */
function pickerKinds(type: FormFieldType): MasterItemKind[] | undefined {
  switch (type) {
    case 'inventory-item':
      return ['STOCK_ITEM'];
    case 'generic-product':
      return ['GENERIC_PRODUCT'];
    case 'generic-drug':
      return ['GENERIC_DRUG'];
    default:
      return undefined;
  }
}

function isLoincTest(value: unknown): value is LoincTest {
  return (
    typeof value === 'object' && value !== null && typeof (value as LoincTest).code === 'string'
  );
}

function isStaffOption(value: unknown): value is StaffOption {
  return (
    typeof value === 'object' && value !== null && typeof (value as StaffOption).id === 'string'
  );
}

function isDepartmentOption(value: unknown): value is DepartmentOption {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as DepartmentOption).id === 'string'
  );
}

function optionsFor(field: FormFieldSchema) {
  return (field.options ?? []).map((option) => ({ value: option, label: formatEnum(option) }));
}

function TableCell({
  column,
  value,
  onChange,
}: {
  column: NonNullable<FormFieldSchema['columns']>[number];
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  switch (column.type) {
    case 'number':
      return (
        <NumberInput
          size="xs"
          value={typeof value === 'number' ? value : ''}
          onChange={(next) => onChange(next === '' ? undefined : Number(next))}
        />
      );
    case 'item':
    case 'inventory-item':
    case 'generic-product':
    case 'generic-drug':
      return (
        <MasterItemSearch
          value={typeof value === 'object' && value !== null ? (value as MasterItem) : null}
          onChange={(next) => onChange(next ?? undefined)}
          kinds={pickerKinds(column.type)}
          limit={10}
        />
      );
    case 'loinc-test':
      return (
        <LoincTestSearch
          value={isLoincTest(value) ? value : null}
          onChange={(next) => onChange(next ?? undefined)}
          limit={10}
        />
      );
    case 'dicom-test':
      return (
        <DicomTestSearch
          value={typeof value === 'object' && value !== null ? (value as DicomTest) : null}
          onChange={(next) => onChange(next ?? undefined)}
          limit={10}
        />
      );
    case 'select':
      return (
        <Select
          size="xs"
          data={optionsFor({ key: column.key, label: column.label, type: 'select' })}
          clearable
          value={typeof value === 'string' ? value : null}
          onChange={(next) => onChange(next ?? undefined)}
        />
      );
    case 'checkbox':
      return (
        <Checkbox checked={Boolean(value)} onChange={(e) => onChange(e.currentTarget.checked)} />
      );
    case 'textarea':
      return (
        <Textarea
          size="xs"
          autosize
          minRows={1}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
        />
      );
    default:
      return (
        <TextInput
          size="xs"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
        />
      );
  }
}

function TableField({
  field,
  value,
  onChange,
}: {
  field: FormFieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const columns = field.columns ?? [];
  const rows = Array.isArray(value) ? (value as Record<string, unknown>[]) : [];

  const updateRow = (rowIndex: number, columnKey: string, cellValue: unknown) => {
    const next = rows.map((row, index) =>
      index === rowIndex ? { ...row, [columnKey]: cellValue } : row
    );
    onChange(next);
  };

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text size="sm" fw={500}>
          {field.label}
        </Text>
        <Button
          size="compact-xs"
          variant="light"
          leftSection={<Plus size={13} />}
          onClick={() => onChange([...rows, {}])}
        >
          Add row
        </Button>
      </Group>
      {rows.length === 0 ? (
        <Text size="xs" c="dimmed">
          No rows yet.
        </Text>
      ) : (
        <Stack gap="xs">
          {rows.map((row, rowIndex) => (
            <Group key={rowIndex} gap="xs" align="flex-start">
              {columns.map((column) => (
                <div key={column.key} style={{ flex: 1, minWidth: 120 }}>
                  <Text size="xs" c="dimmed" mb={2}>
                    {column.label}
                  </Text>
                  <TableCell
                    column={column}
                    value={row[column.key]}
                    onChange={(cellValue) => updateRow(rowIndex, column.key, cellValue)}
                  />
                </div>
              ))}
              <ActionIcon
                variant="subtle"
                color="red"
                mt={20}
                onClick={() => onChange(rows.filter((_, index) => index !== rowIndex))}
                aria-label={`Remove row ${rowIndex + 1}`}
              >
                <Trash2 size={15} />
              </ActionIcon>
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

/**
 * Practitioner control. When the field is empty it defaults to the staff record
 * linked to the signed-in identity user (`staff.userId`), so the practitioner
 * capturing the form does not have to pick themselves. Clearing the field after
 * that does not re-apply the default.
 */
export function PractitionerField({
  field,
  value,
  onChange,
  runtime,
}: {
  field: FormFieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  runtime?: FormRuntimeContext;
}) {
  const authUser = useAuthStore((state) => state.user);
  // Public (token) forms are filled by patients, not staff.
  const userId = runtime?.publicToken ? null : (runtime?.userId ?? authUser?.id ?? null);
  const currentStaff = useStaffByUserId(userId);
  const initialised = useRef(value !== undefined && value !== null);

  useEffect(() => {
    if (initialised.current) {
      return;
    }
    if (currentStaff) {
      initialised.current = true;
      onChange(toStaffOption(currentStaff));
      return;
    }
    if (value !== undefined && value !== null) {
      initialised.current = true;
    }
  }, [currentStaff, onChange, value]);

  return (
    <StaffPicker
      label={field.label}
      required={field.required}
      value={isStaffOption(value) ? value : null}
      onChange={(next) => onChange(next ?? undefined)}
    />
  );
}

/**
 * Department control. Options are the departments of the signed-in user's site
 * (`department.locationId`); an empty field defaults to the current staff
 * member's department, or to the site's only department when the staff record
 * has none.
 */
export function DepartmentField({
  field,
  value,
  onChange,
  runtime,
}: {
  field: FormFieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  runtime?: FormRuntimeContext;
}) {
  const authUser = useAuthStore((state) => state.user);
  const locationId = runtime?.locationId ?? authUser?.locationId ?? null;
  // Public (token) forms are filled by patients, not staff.
  const userId = runtime?.publicToken ? null : (runtime?.userId ?? authUser?.id ?? null);
  const staffQuery = useStaffByUserIdQuery(userId);
  const { departments, isLoading: departmentsLoading } = useDepartmentsForLocation(locationId);
  const initialised = useRef(value !== undefined && value !== null);

  useEffect(() => {
    if (initialised.current) {
      return;
    }
    if (userId && staffQuery.isLoading) {
      return;
    }
    const staff = staffQuery.data ?? null;
    if (staff?.departmentId) {
      if (departmentsLoading) {
        return;
      }
      const current = departments.find((department) => department.id === staff.departmentId);
      initialised.current = true;
      if (current) {
        onChange(toDepartmentOption(current));
      }
      return;
    }
    if (departmentsLoading) {
      return;
    }
    initialised.current = true;
    // Users without a staff record (e.g. an administrator) fall back to the
    // site's single department when there is exactly one.
    if (departments.length === 1 && locationId) {
      onChange(toDepartmentOption(departments[0]));
    }
  }, [
    departments,
    departmentsLoading,
    locationId,
    onChange,
    staffQuery.data,
    staffQuery.isLoading,
    userId,
  ]);

  return (
    <DepartmentSelect
      label={field.label}
      required={field.required}
      value={isDepartmentOption(value) ? value : null}
      departments={departments}
      onChange={(next) => onChange(next ?? undefined)}
    />
  );
}

function DynamicField({
  field,
  value,
  onChange,
  runtime,
  onFieldChange,
  getFieldValue,
  availableFieldKeys,
}: {
  field: FormFieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  runtime?: FormRuntimeContext;
  onFieldChange?: (key: string, value: unknown) => void;
  getFieldValue?: (key: string) => unknown;
  availableFieldKeys?: ReadonlySet<string>;
}) {
  const common = {
    label: field.label,
    required: field.required,
    placeholder: field.placeholder,
  };

  switch (field.type) {
    case 'html':
      return <HtmlField html={field.html} />;
    case 'hidden':
      return null;
    case 'patient':
      return (
        <PatientPicker
          label={field.label}
          required={field.required}
          value={
            value && typeof value === 'object'
              ? (value as PatientOption)
              : runtime?.patient
                ? {
                    id: runtime.patient.patientId,
                    patientId: runtime.patient.patientId,
                    patientName: runtime.patient.patientName ?? '',
                  }
                : null
          }
          onChange={(next) => onChange(next ?? undefined)}
        />
      );
    case 'auth-patient':
      return (
        <AuthPatientPicker
          label={field.label}
          required={field.required}
          publicToken={runtime?.publicToken}
          value={value && typeof value === 'object' ? (value as AuthPatientValue) : null}
          onChange={(next) => onChange(next ?? undefined)}
        />
      );
    case 'dicom-test':
      return (
        <DicomTestSearch
          label={field.label}
          required={field.required}
          placeholder={field.placeholder}
          value={value && typeof value === 'object' ? (value as DicomTest) : null}
          onChange={(next) => onChange(next ?? undefined)}
        />
      );
    case 'file':
      return (
        <FileUploadField
          label={field.label}
          required={field.required}
          value={value}
          onChange={onChange}
          publicToken={runtime?.publicToken}
          accept={field.accept}
          multiple={field.multiple}
          maxSizeMb={field.maxSizeMb}
        />
      );
    case 'practitioner':
      return (
        <PractitionerField field={field} value={value} onChange={onChange} runtime={runtime} />
      );
    case 'department':
      return <DepartmentField field={field} value={value} onChange={onChange} runtime={runtime} />;
    case 'print':
      return runtime?.hideActions ? null : (
        <PrintSendActions
          submissionId={runtime?.submissionId}
          printFormat={field.printFormat ?? 'a4_print'}
          phone={runtime?.patient?.phone}
          email={runtime?.patient?.email}
        />
      );
    case 'send-form':
      return runtime?.hideActions ? null : runtime?.formDefinitionId ? (
        <SendFormCard
          formDefinitionId={runtime.formDefinitionId}
          submissionId={runtime.submissionId}
          patientId={runtime.patient?.patientId}
          phone={runtime.patient?.phone}
          email={runtime.patient?.email}
          label={field.label}
          channels={field.channels}
        />
      ) : null;
    case 'qr-code':
      return runtime?.hideActions ? null : runtime?.formDefinitionId ? (
        <FormQrCode
          formDefinitionId={runtime.formDefinitionId}
          submissionId={runtime.submissionId}
          patientId={runtime.patient?.patientId}
          mode={field.qrMode ?? 'auto'}
          size={field.qrSize ?? 180}
          caption={field.caption}
        />
      ) : null;
    case 'textarea':
      return (
        <Textarea
          {...common}
          autosize
          minRows={field.rows ?? 2}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
        />
      );
    case 'number':
      return (
        <NumberInput
          {...common}
          value={typeof value === 'number' ? value : ''}
          onChange={(next) => onChange(next === '' ? undefined : Number(next))}
        />
      );
    case 'vitals-camera':
      return (
        <VitalsCameraField
          field={field}
          value={value}
          onChange={onChange}
          runtime={runtime}
          onFieldChange={onFieldChange}
          getFieldValue={getFieldValue}
          availableFieldKeys={availableFieldKeys}
        />
      );
    case 'rppg-waveform':
      return <WaveformField field={field} value={value} />;
    case 'date':
      return (
        <TextInput
          {...common}
          type="date"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
        />
      );
    case 'datetime':
      return (
        <TextInput
          {...common}
          type="datetime-local"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
        />
      );
    case 'select':
      return (
        <Select
          {...common}
          data={optionsFor(field)}
          clearable
          value={typeof value === 'string' ? value : null}
          onChange={(next) => onChange(next ?? undefined)}
        />
      );
    case 'radio':
      return (
        <Radio.Group {...common} value={typeof value === 'string' ? value : ''} onChange={onChange}>
          <Stack gap="xs" mt={6}>
            {(field.options ?? []).map((option) => (
              <Radio key={option} value={option} label={formatEnum(option)} />
            ))}
          </Stack>
        </Radio.Group>
      );
    case 'checkbox':
      return (
        <Checkbox
          label={field.label}
          checked={Boolean(value)}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
      );
    case 'checkbox-group':
      return (
        <CheckboxGroup
          label={field.label}
          value={Array.isArray(value) ? (value as string[]) : []}
          onChange={(next) => onChange(next.length > 0 ? next : undefined)}
        >
          <Stack gap="xs" mt={6}>
            {(field.options ?? []).map((option) => (
              <Checkbox key={option} value={option} label={formatEnum(option)} />
            ))}
          </Stack>
        </CheckboxGroup>
      );
    case 'item':
    case 'inventory-item':
    case 'generic-product':
    case 'generic-drug':
      return (
        <MasterItemSearch
          label={field.label}
          required={field.required}
          placeholder={field.placeholder}
          kinds={pickerKinds(field.type)}
          value={typeof value === 'object' && value !== null ? (value as MasterItem) : null}
          onChange={(next) => onChange(next ?? undefined)}
        />
      );
    case 'loinc-test':
      return (
        <LoincTestSearch
          label={field.label}
          required={field.required}
          placeholder={field.placeholder}
          value={isLoincTest(value) ? value : null}
          onChange={(next) => onChange(next ?? undefined)}
        />
      );
    case 'table':
      return <TableField field={field} value={value} onChange={onChange} />;
    case 'section':
      return <Divider label={field.label} labelPosition="left" />;
    case 'annotate':
      return <AnnotateField field={field} value={value} onChange={onChange} />;
    default:
      return (
        <TextInput
          {...common}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
        />
      );
  }
}

/** Clamp a field's grid span to 1–12; containers always span the full row. */
function fieldSpan(field: FormFieldSchema): number {
  if (field.type === 'tab' || field.type === 'col' || field.type === 'section') {
    return 12;
  }
  if (typeof field.col !== 'number' || !Number.isFinite(field.col)) {
    return 12;
  }
  return Math.min(12, Math.max(1, Math.round(field.col)));
}

function FieldStack({
  fields,
  value,
  setField,
  runtime,
  getFieldValue,
  availableFieldKeys,
}: {
  fields: FormFieldSchema[];
  value: FormData;
  setField: (key: string, fieldValue: unknown) => void;
  runtime?: FormRuntimeContext;
  getFieldValue?: (key: string) => unknown;
  availableFieldKeys?: ReadonlySet<string>;
}) {
  const renderField = (field: FormFieldSchema) => {
    if (field.type === 'tab') {
      const children = field.fields ?? [];
      return (
        <Tabs key={field.key} defaultValue={children[0]?.key} keepMounted={false}>
          <Tabs.List mb="md">
            {children.map((child) => (
              <Tabs.Tab key={child.key} value={child.key}>
                {child.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          {children.map((child) => (
            <Tabs.Panel key={child.key} value={child.key} pt="md">
              <FieldStack
                fields={child.fields ?? []}
                value={value}
                setField={setField}
                runtime={runtime}
                getFieldValue={getFieldValue}
                availableFieldKeys={availableFieldKeys}
              />
            </Tabs.Panel>
          ))}
        </Tabs>
      );
    }
    if (field.type === 'col') {
      const children = field.fields ?? [];
      return (
        <SimpleGrid
          key={field.key}
          cols={{ base: 1, sm: Math.min(children.length || 1, 4) }}
          spacing="md"
        >
          {children.map((child) => (
            <div key={child.key}>
              <DynamicField
                field={child}
                value={value[child.key]}
                onChange={(childValue) => setField(child.key, childValue)}
                runtime={runtime}
                onFieldChange={setField}
                getFieldValue={getFieldValue}
                availableFieldKeys={availableFieldKeys}
              />
            </div>
          ))}
        </SimpleGrid>
      );
    }
    return (
      <DynamicField
        key={field.key}
        field={field}
        value={value[field.key]}
        onChange={(fieldValue) => setField(field.key, fieldValue)}
        runtime={runtime}
        onFieldChange={setField}
        getFieldValue={getFieldValue}
        availableFieldKeys={availableFieldKeys}
      />
    );
  };

  // Use a 12-column grid when any control opts into a span (`col`); otherwise
  // keep the vertical stack so existing forms render exactly as before.
  const useGrid = fields.some((field) => fieldSpan(field) < 12);
  if (useGrid) {
    return (
      <SimpleGrid cols={12} spacing="md">
        {fields.map((field) => (
          <div key={field.key} style={{ gridColumn: `span ${fieldSpan(field)}`, minWidth: 0 }}>
            {renderField(field)}
          </div>
        ))}
      </SimpleGrid>
    );
  }
  return <Stack gap="md">{fields.map(renderField)}</Stack>;
}

function collectFieldKeys(fields: FormFieldSchema[], output = new Set<string>()): Set<string> {
  for (const field of fields) {
    output.add(field.key);
    if (field.fields) {
      collectFieldKeys(field.fields, output);
    }
    for (const column of field.columns ?? []) {
      if (column.key) {
        output.add(column.key);
      }
    }
  }
  return output;
}

export function DynamicFormFields({
  schema,
  value,
  onChange,
  runtime,
}: {
  schema: FormSchema;
  value: FormData;
  onChange: (value: FormData) => void;
  runtime?: FormRuntimeContext;
}) {
  // Keep a mutable copy of the latest data so multiple sibling writes from a
  // single measurement tick (e.g. heart rate + HRV) merge instead of clobbering.
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);
  const setField = (key: string, fieldValue: unknown) => {
    const next = { ...valueRef.current, [key]: fieldValue };
    valueRef.current = next;
    onChange(next);
  };
  const getFieldValue = (key: string) => valueRef.current[key];
  const availableFieldKeys = collectFieldKeys(schema.fields);

  return (
    <FieldStack
      fields={schema.fields}
      value={value}
      setField={setField}
      runtime={runtime}
      getFieldValue={getFieldValue}
      availableFieldKeys={availableFieldKeys}
    />
  );
}

/** Resolve `{{patient.mrn}}`-style tokens for hidden values. */
function resolveValueTemplate(template: string, runtime?: FormRuntimeContext): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, token: string) => {
    switch (token) {
      case 'patient.id':
      case 'patient.patientId':
      case 'patient.mrn':
        return runtime?.patient?.patientId ?? '';
      case 'patient.name':
        return runtime?.patient?.patientName ?? '';
      case 'patient.phone':
        return runtime?.patient?.phone ?? '';
      case 'patient.email':
        return runtime?.patient?.email ?? '';
      case 'organization.id':
        return runtime?.organizationId ?? '';
      case 'location.id':
        return runtime?.locationId ?? '';
      case 'user.id':
        return runtime?.userId ?? '';
      case 'today':
        return new Date().toISOString().slice(0, 10);
      default:
        return '';
    }
  });
}

/** Build initial form data from schema defaults (recursing into tabs). */
export function buildInitialFormData(schema: FormSchema, runtime?: FormRuntimeContext): FormData {
  const data: FormData = {};
  const walk = (fields: FormFieldSchema[]): void => {
    for (const field of fields) {
      if (
        field.type === 'section' ||
        field.type === 'html' ||
        field.type === 'print' ||
        field.type === 'send-form' ||
        field.type === 'qr-code'
      ) {
        continue;
      }
      if (field.type === 'tab' || field.type === 'col') {
        walk(field.fields ?? []);
        continue;
      }
      if (field.type === 'table') {
        data[field.key] = [];
        continue;
      }
      if (field.type === 'annotate') {
        data[field.key] =
          field.defaultValue !== undefined
            ? field.defaultValue
            : field.annotate?.target === 'dermatome'
              ? undefined
              : [];
        continue;
      }
      if (field.type === 'hidden' && field.valueTemplate) {
        const value = resolveValueTemplate(field.valueTemplate, runtime);
        if (field.valueType === 'number') {
          data[field.key] = Number(value);
        } else if (field.valueType === 'boolean') {
          data[field.key] = value === 'true' || value === '1';
        } else {
          data[field.key] = value;
        }
        continue;
      }
      if ((field.type === 'patient' || field.type === 'auth-patient') && runtime?.patient) {
        data[field.key] = {
          id: runtime.patient.patientId,
          patientId: runtime.patient.patientId,
          patientName: runtime.patient.patientName ?? '',
          name: runtime.patient.patientName ?? '',
          phone: runtime.patient.phone ?? null,
        };
        continue;
      }
      if (field.defaultValue !== undefined) {
        data[field.key] = field.defaultValue;
      }
    }
  };
  walk(schema.fields);
  return data;
}

/** Lightweight client-side validation mirroring the backend schema validator. */
export function validateFormData(schema: FormSchema, data: FormData): string[] {
  const errors: string[] = [];

  const validateField = (field: FormFieldSchema): void => {
    if (field.type === 'section') {
      return;
    }
    if (field.type === 'tab' || field.type === 'col') {
      for (const child of field.fields ?? []) {
        validateField(child);
      }
      return;
    }
    if (field.type === 'table') {
      return;
    }
    if (
      field.type === 'html' ||
      field.type === 'print' ||
      field.type === 'send-form' ||
      field.type === 'qr-code'
    ) {
      return;
    }
    if (field.type === 'annotate') {
      const fieldValue = data[field.key];
      const target = field.annotate?.target ?? 'body';
      const empty =
        target === 'dermatome'
          ? fieldValue === undefined || fieldValue === null || fieldValue === ''
          : !Array.isArray(fieldValue) || fieldValue.length === 0;
      if (field.required && empty) {
        errors.push(`${field.label} is required`);
        return;
      }
      if (target === 'dermatome') {
        if (
          fieldValue !== undefined &&
          fieldValue !== null &&
          fieldValue !== '' &&
          typeof fieldValue !== 'string'
        ) {
          errors.push(`${field.label} must be a single dermatome level`);
        }
      } else if (fieldValue !== undefined && !Array.isArray(fieldValue)) {
        errors.push(`${field.label} must be a list of selections`);
      } else if (
        Array.isArray(fieldValue) &&
        field.annotate?.multiple === false &&
        fieldValue.length > 1
      ) {
        errors.push(`${field.label} allows a single selection`);
      }
      return;
    }

    const fieldValue = data[field.key];
    if (field.required && (fieldValue === undefined || fieldValue === '' || fieldValue == null)) {
      errors.push(`${field.label} is required`);
      return;
    }
    if (fieldValue === undefined || fieldValue === '') {
      return;
    }
    if (
      (field.type === 'number' || field.type === 'vitals-camera') &&
      (typeof fieldValue !== 'number' || Number.isNaN(fieldValue))
    ) {
      errors.push(`${field.label} must be a number`);
    }
    if (
      (field.type === 'date' || field.type === 'datetime') &&
      (typeof fieldValue !== 'string' || Number.isNaN(Date.parse(fieldValue)))
    ) {
      errors.push(`${field.label} must be a valid date`);
    }
    if (
      (field.type === 'select' || field.type === 'radio') &&
      field.options &&
      !field.options.includes(String(fieldValue))
    ) {
      errors.push(`${field.label} has an invalid option`);
    }
    if (
      field.type === 'checkbox-group' &&
      (!Array.isArray(fieldValue) || fieldValue.some((v) => !field.options?.includes(String(v))))
    ) {
      errors.push(`${field.label} must be a valid selection`);
    }
    if (
      (field.type === 'patient' || field.type === 'auth-patient') &&
      (typeof fieldValue !== 'object' ||
        Array.isArray(fieldValue) ||
        !(fieldValue as Record<string, unknown>).patientId)
    ) {
      errors.push(`${field.label} must be a selected patient`);
    }
    if (
      field.type === 'dicom-test' &&
      (typeof fieldValue !== 'object' ||
        Array.isArray(fieldValue) ||
        !(
          (fieldValue as Record<string, unknown>).name ||
          (fieldValue as Record<string, unknown>).code
        ))
    ) {
      errors.push(`${field.label} must be a selected or typed test`);
    }
    if (
      field.type === 'hidden' &&
      field.valueType === 'number' &&
      (typeof fieldValue !== 'number' || Number.isNaN(fieldValue))
    ) {
      errors.push(`${field.label} must be a number`);
    }
    if (
      field.type === 'hidden' &&
      field.valueType === 'boolean' &&
      typeof fieldValue !== 'boolean'
    ) {
      errors.push(`${field.label} must be a boolean`);
    }
    if (field.type === 'file') {
      const values = Array.isArray(fieldValue) ? fieldValue : [fieldValue];
      const valid = values.every(
        (entry) =>
          typeof entry === 'object' &&
          entry !== null &&
          typeof (entry as Record<string, unknown>).url === 'string'
      );
      if (!valid) {
        errors.push(`${field.label} must contain uploaded file URLs`);
      }
    }
    if (field.type === 'rppg-waveform' && !parseStoredWaveform(fieldValue)) {
      errors.push(`${field.label} must be valid rPPG waveform data`);
    }
    if (
      field.type === 'practitioner' &&
      (typeof fieldValue !== 'object' ||
        Array.isArray(fieldValue) ||
        !(
          (fieldValue as Record<string, unknown>).id ||
          (fieldValue as Record<string, unknown>).staffId
        ))
    ) {
      errors.push(`${field.label} must be a selected practitioner`);
    }
  };

  for (const field of schema.fields) {
    validateField(field);
  }
  return errors;
}
