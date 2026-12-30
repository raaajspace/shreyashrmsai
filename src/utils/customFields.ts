import { workspaceStorage } from './workspaceStorage';
import type {
  CustomFieldDefinition,
  CustomFieldScope,
  CustomFieldType,
  CustomFieldValuesMap,
} from '../types/employee';

export const CUSTOM_FIELDS_STORAGE_KEY = 'shreyas_hrms_custom_fields_v1';
export const CUSTOM_FIELD_VALUES_STORAGE_KEY = 'shreyas_hrms_custom_field_values_v1';

export interface CustomFieldScopeMeta {
  scope: CustomFieldScope;
  label: string;
  group: 'Employee Profile' | 'Workspace Modules' | 'Settings & Governance';
  description: string;
}

export const CUSTOM_FIELD_SCOPES: CustomFieldScopeMeta[] = [
  {
    scope: 'employee-personal',
    label: 'Employee: Personal Details',
    group: 'Employee Profile',
    description: 'Extra identity, hometown, dietary, or personal fields on employee profiles.',
  },
  {
    scope: 'employee-communication',
    label: 'Employee: Communication & Address',
    group: 'Employee Profile',
    description: 'Work location, seating desk, secondary contacts, or address landmarks.',
  },
  {
    scope: 'employee-employment',
    label: 'Employee: Education & Employment',
    group: 'Employee Profile',
    description: 'Reporting manager, probation end date, work shift, notice period, or grade.',
  },
  {
    scope: 'employee-bank',
    label: 'Employee: Bank & Tax Compliance',
    group: 'Employee Profile',
    description: 'UAN, ESIC number, PF regime, tax declaration, or payout preference.',
  },
  {
    scope: 'employee-salary',
    label: 'Employee: Salary & Compensation',
    group: 'Employee Profile',
    description: 'Variable bonus, conveyance cap, appraisal cycle, or reimbursement limit.',
  },
  {
    scope: 'employee-insurance',
    label: 'Insurances & Health Coverage',
    group: 'Workspace Modules',
    description: 'Nominee name, dependent count, room rent limit, or broker contact.',
  },
  {
    scope: 'employee-assets',
    label: 'Employee: Assets & Equipment',
    group: 'Employee Profile',
    description: 'Access card number, parking pass, software license, or asset tag.',
  },
  {
    scope: 'employee-formalities',
    label: 'Entry & Exit Formalities',
    group: 'Workspace Modules',
    description: 'BGV status, induction batch, exit interview owner, or F&F status.',
  },
  {
    scope: 'employee-social',
    label: 'Employee: Social & Vibe Hub',
    group: 'Employee Profile',
    description: 'Portfolio link, favorite snack, coffee preference, or team bio tags.',
  },
  {
    scope: 'payroll',
    label: 'Payroll & Salary Sheet',
    group: 'Workspace Modules',
    description: 'Custom columns/notes on monthly Payroll Generator & Salary Sheet.',
  },
  {
    scope: 'contact',
    label: 'Contacts Directory',
    group: 'Workspace Modules',
    description: 'GSTIN, billing city, vendor rating, referral source, or contract link.',
  },
  {
    scope: 'letter',
    label: 'Letters & Templates',
    group: 'Workspace Modules',
    description: 'Approver name, document code, validity period, or HR sign-off tags.',
  },
  {
    scope: 'festival',
    label: 'Special Days & Festivals',
    group: 'Workspace Modules',
    description: 'Branch applicability, dress code, office closure note, or budget.',
  },
  {
    scope: 'media',
    label: 'Media Manager & KYC Vault',
    group: 'Workspace Modules',
    description: 'Physical file cabinet code, verification status, or expiry reminder.',
  },
  {
    scope: 'entity',
    label: 'Organization Entities',
    group: 'Settings & Governance',
    description: 'CIN number, TAN, PF registration code, or authorized signatory.',
  },
  {
    scope: 'hr-note',
    label: 'Internal HR Notes',
    group: 'Settings & Governance',
    description: 'Owner, review cycle, priority tag, or linked policy reference.',
  },
  {
    scope: 'kt-playbook',
    label: 'KT of HR / SOP Playbooks',
    group: 'Settings & Governance',
    description: 'SOP version, training video URL, target role, or last audited date.',
  },
];

export const CUSTOM_FIELD_TYPES: Array<{ value: CustomFieldType; label: string }> = [
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Text / Notes' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency (₹ INR)' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown Select' },
  { value: 'checkbox', label: 'Yes / No Toggle' },
  { value: 'phone', label: 'Phone / WhatsApp' },
  { value: 'email', label: 'Email Address' },
  { value: 'url', label: 'Web / Document URL' },
];

export function getScopeMeta(scope: CustomFieldScope): CustomFieldScopeMeta {
  return (
    CUSTOM_FIELD_SCOPES.find((item) => item.scope === scope) || {
      scope,
      label: scope,
      group: 'Workspace Modules',
      description: '',
    }
  );
}

export function slugifyFieldKey(label: string): string {
  const base = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 42);
  return base || `field_${Date.now().toString(36)}`;
}

export function makeCustomFieldId(): string {
  return `cf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultCustomFields(): CustomFieldDefinition[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'cf_default_reporting_manager',
      scope: 'employee-employment',
      key: 'reporting_manager',
      label: 'Reporting Manager',
      type: 'text',
      placeholder: 'e.g., Siva Prasad',
      required: false,
      showInList: true,
      enabled: true,
      order: 1,
      createdAt: now,
    },
    {
      id: 'cf_default_work_mode',
      scope: 'employee-employment',
      key: 'work_mode',
      label: 'Work Mode',
      type: 'select',
      options: ['In-Office', 'Hybrid', 'Remote', 'On-Site Events'],
      required: false,
      showInList: true,
      defaultValue: 'In-Office',
      enabled: true,
      order: 2,
      createdAt: now,
    },
    {
      id: 'cf_default_uan',
      scope: 'employee-bank',
      key: 'uan_number',
      label: 'PF UAN Number',
      type: 'text',
      placeholder: '12-digit UAN',
      required: false,
      showInList: false,
      enabled: true,
      order: 1,
      createdAt: now,
    },
    {
      id: 'cf_default_nominee',
      scope: 'employee-insurance',
      key: 'insurance_nominee',
      label: 'Insurance Nominee',
      type: 'text',
      placeholder: 'Full name & relation',
      required: false,
      showInList: true,
      enabled: true,
      order: 1,
      createdAt: now,
    },
    {
      id: 'cf_default_contact_gst',
      scope: 'contact',
      key: 'vendor_gstin',
      label: 'GSTIN / Reference ID',
      type: 'text',
      placeholder: 'Optional GST or reference code',
      required: false,
      showInList: true,
      enabled: true,
      order: 1,
      createdAt: now,
    },
  ];
}

export function formatCustomFieldDisplayValue(
  field: CustomFieldDefinition,
  rawValue: string | undefined
): string {
  const val = (rawValue ?? field.defaultValue ?? '').trim();
  if (!val) return '—';
  if (field.type === 'checkbox') {
    return val === 'true' || val === 'Yes' ? 'Yes' : 'No';
  }
  if (field.type === 'currency') {
    const num = Number(val);
    if (Number.isFinite(num)) {
      return `₹${num.toLocaleString('en-IN')}`;
    }
  }
  return val;
}

export function loadCustomFields(): CustomFieldDefinition[] {
  try {
    const raw = workspaceStorage.getItem(CUSTOM_FIELDS_STORAGE_KEY);
    if (!raw) return createDefaultCustomFields();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as CustomFieldDefinition[];
    return createDefaultCustomFields();
  } catch {
    return createDefaultCustomFields();
  }
}

export function loadCustomFieldValues(): CustomFieldValuesMap {
  try {
    const raw = workspaceStorage.getItem(CUSTOM_FIELD_VALUES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as CustomFieldValuesMap;
    }
    return {};
  } catch {
    return {};
  }
}

export function buildRecordKey(scopePrefix: string, recordId: string): string {
  return `${scopePrefix}:${recordId}`;
}
