import { ExternalLink, SlidersHorizontal } from 'lucide-react';
import type { CustomFieldDefinition, CustomFieldScope } from '../types/employee';
import { useCustomFields } from '../context/CustomFieldsContext';
import { formatCustomFieldDisplayValue } from '../utils/customFields';

interface CustomFieldsSectionProps {
  scope: CustomFieldScope;
  recordKey?: string;
  /** Optional controlled values (e.g. inside an Add/Edit modal before record exists) */
  controlledValues?: Record<string, string>;
  onChangeControlled?: (fieldId: string, value: string) => void;
  editing: boolean;
  title?: string;
  columns?: 2 | 3;
  compact?: boolean;
  hideWhenEmptyReadOnly?: boolean;
}

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] transition-colors focus:border-[#0b57d0] focus:outline-none';

export function CustomFieldsSection({
  scope,
  recordKey,
  controlledValues,
  onChangeControlled,
  editing,
  title = 'Custom Fields',
  columns = 3,
  compact = false,
  hideWhenEmptyReadOnly = false,
}: CustomFieldsSectionProps) {
  const { getFieldsForScope, getValues, setFieldValue, openFieldManager } = useCustomFields();
  const fields = getFieldsForScope(scope);
  const storedValues = recordKey ? getValues(recordKey) : {};
  const activeValues = controlledValues ?? storedValues;

  const handleFieldChange = (fieldId: string, nextVal: string) => {
    if (onChangeControlled) {
      onChangeControlled(fieldId, nextVal);
    } else if (recordKey) {
      setFieldValue(recordKey, fieldId, nextVal);
    }
  };

  if (hideWhenEmptyReadOnly && !editing && fields.length === 0) {
    return null;
  }

  const gridCols =
    columns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div
      className={
        compact
          ? 'mt-4 border-t border-[#eceff3] pt-4'
          : 'mt-6 border-t border-[#eceff3] pt-5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-[13px] font-medium text-[#444746]">{title}</h3>
          {fields.length > 0 && (
            <span className="text-[12px] text-[#5f6368] tabular-nums">· {fields.length}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => openFieldManager(scope)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#d4dae3] bg-white px-3 text-[12px] font-medium text-[#0b57d0] transition-colors hover:border-[#b3ccf5] hover:bg-[#f0f6ff] whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Customize Fields</span>
        </button>
      </div>

      {fields.length === 0 ? (
        <p className="mt-2.5 text-[12.5px] text-[#5f6368]">
          No custom fields added here yet. Click <span className="font-medium text-[#1f1f1f]">Customize Fields</span> to add any extra details you want to track.
        </p>
      ) : (
        <div className={`mt-3.5 grid gap-4 ${gridCols}`}>
          {fields.map((field) => (
            <CustomFieldItem
              key={field.id}
              field={field}
              value={activeValues[field.id] ?? field.defaultValue ?? ''}
              editing={editing}
              onChange={(val) => handleFieldChange(field.id, val)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CustomFieldItem({
  field,
  value,
  editing,
  onChange,
}: {
  field: CustomFieldDefinition;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
}) {
  if (!editing) {
    const display = formatCustomFieldDisplayValue(field, value);
    const isSafeUrl =
      field.type === 'url' &&
      /^https?:\/\//i.test(value.trim());

    return (
      <div className={field.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : ''}>
        <p className="text-[12px] font-medium text-[#5f6368]">{field.label}</p>
        {isSafeUrl ? (
          <a
            href={value.trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-[14px] font-medium text-[#0b57d0] hover:underline break-all"
          >
            <span>{value.trim()}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <p className="mt-1 text-[14.5px] text-[#1f1f1f] whitespace-pre-wrap break-words">
            {display}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={field.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : ''}>
      <label className="block text-[12px] font-medium text-[#5f6368]">
        {field.label}
        {field.required && <span className="ml-0.5 text-[#b3261e]">*</span>}
      </label>

      {field.type === 'textarea' ? (
        <textarea
          rows={2}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
          className="mt-1.5 w-full rounded-xl border border-[#d4dae3] bg-white px-3 py-2 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
        />
      ) : field.type === 'select' ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        >
          <option value="">Select {field.label}</option>
          {(field.options || []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : field.type === 'checkbox' ? (
        <label className="mt-2 inline-flex h-9 items-center gap-2.5 text-[13.5px] text-[#1f1f1f] cursor-pointer">
          <input
            type="checkbox"
            checked={value === 'true' || value === 'Yes'}
            onChange={(e) => onChange(e.target.checked ? 'true' : 'false')}
            className="h-4 w-4 rounded border-[#c4c7c5] text-[#0b57d0]"
          />
          <span>{value === 'true' || value === 'Yes' ? 'Yes' : 'No'}</span>
        </label>
      ) : (
        <input
          type={
            field.type === 'number' || field.type === 'currency'
              ? 'number'
              : field.type === 'date'
              ? 'date'
              : field.type === 'email'
              ? 'email'
              : field.type === 'url'
              ? 'url'
              : field.type === 'phone'
              ? 'tel'
              : 'text'
          }
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
          className={inputClass}
        />
      )}
    </div>
  );
}

/** Compact inline trigger button for toolbars & module headers */
export function CustomizeFieldsButton({
  scope,
  label = 'Customize Fields',
}: {
  scope: CustomFieldScope;
  label?: string;
}) {
  const { getFieldsForScope, openFieldManager } = useCustomFields();
  const count = getFieldsForScope(scope).length;
  return (
    <button
      type="button"
      onClick={() => openFieldManager(scope)}
      className="inline-flex h-10 items-center gap-2 rounded-full border border-[#d4dae3] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] transition-colors hover:border-[#b3ccf5] hover:bg-[#f0f6ff] hover:text-[#0b57d0] whitespace-nowrap shrink-0"
    >
      <SlidersHorizontal className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
      <span>{label}</span>
      {count > 0 && (
        <span className="text-[12px] text-[#5f6368] tabular-nums">({count})</span>
      )}
    </button>
  );
}

/** Quiet inline summary line of list-enabled custom fields for cards & table rows */
export function CustomFieldsInlineSummary({
  scope,
  recordKey,
}: {
  scope: CustomFieldScope;
  recordKey: string;
}) {
  const { getFieldsForScope, getValues } = useCustomFields();
  const listFields = getFieldsForScope(scope).filter((f) => f.showInList);
  if (listFields.length === 0) return null;
  const vals = getValues(recordKey);
  const populated = listFields
    .map((f) => ({
      field: f,
      display: formatCustomFieldDisplayValue(f, vals[f.id]),
    }))
    .filter((entry) => entry.display !== '—');

  if (populated.length === 0) return null;

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#5f6368]">
      {populated.slice(0, 4).map(({ field, display }, idx) => (
        <span key={field.id} className="inline-flex items-center gap-1">
          {idx > 0 && <span aria-hidden="true">·</span>}
          <span className="text-[#5f6368]">{field.label}:</span>
          <span className="font-medium text-[#1f1f1f]">{display}</span>
        </span>
      ))}
    </div>
  );
}
