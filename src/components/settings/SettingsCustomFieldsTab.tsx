import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  CustomFieldDefinition,
  CustomFieldScope,
  CustomFieldType,
} from '../../types/employee';
import { useCustomFields } from '../../context/CustomFieldsContext';
import { CUSTOM_FIELD_SCOPES, CUSTOM_FIELD_TYPES } from '../../utils/customFields';

export function SettingsCustomFieldsTab() {
  const { fields, addField, updateField, deleteField, moveField } = useCustomFields();
  const [selectedScope, setSelectedScope] = useState<CustomFieldScope>('employee-personal');
  const [scopeQuery, setScopeQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<CustomFieldType>('text');
  const [placeholder, setPlaceholder] = useState('');
  const [optionsText, setOptionsText] = useState('');
  const [defaultValue, setDefaultValue] = useState('');
  const [required, setRequired] = useState(false);
  const [showInList, setShowInList] = useState(true);
  const [error, setError] = useState('');

  const filteredScopes = CUSTOM_FIELD_SCOPES.filter((s) => {
    const q = scopeQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.group.toLowerCase().includes(q)
    );
  });

  const activeScopeMeta =
    CUSTOM_FIELD_SCOPES.find((s) => s.scope === selectedScope) || CUSTOM_FIELD_SCOPES[0];

  const scopedFields = fields
    .filter((f) => f.scope === selectedScope)
    .sort((a, b) => a.order - b.order);

  const resetForm = () => {
    setEditingId(null);
    setLabel('');
    setType('text');
    setPlaceholder('');
    setOptionsText('');
    setDefaultValue('');
    setRequired(false);
    setShowInList(true);
    setError('');
  };

  const handleStartEdit = (field: CustomFieldDefinition) => {
    setEditingId(field.id);
    setLabel(field.label);
    setType(field.type);
    setPlaceholder(field.placeholder || '');
    setOptionsText((field.options || []).join(', '));
    setDefaultValue(field.defaultValue || '');
    setRequired(Boolean(field.required));
    setShowInList(Boolean(field.showInList));
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      setError('Field label is required.');
      return;
    }
    const parsedOptions =
      type === 'select'
        ? optionsText
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : undefined;
    if (type === 'select' && (!parsedOptions || parsedOptions.length === 0)) {
      setError('Provide at least one dropdown option separated by commas.');
      return;
    }

    if (editingId) {
      updateField(editingId, {
        label: cleanLabel,
        type,
        placeholder: placeholder.trim() || undefined,
        options: parsedOptions,
        defaultValue: defaultValue.trim() || undefined,
        required,
        showInList,
      });
    } else {
      addField({
        scope: selectedScope,
        label: cleanLabel,
        type,
        placeholder: placeholder.trim() || undefined,
        options: parsedOptions,
        defaultValue: defaultValue.trim() || undefined,
        required,
        showInList,
        enabled: true,
      });
    }
    resetForm();
  };

  const groups: Array<'Employee Profile' | 'Workspace Modules' | 'Settings & Governance'> = [
    'Employee Profile',
    'Workspace Modules',
    'Settings & Governance',
  ];

  return (
    <div className="space-y-6">
      {/* Overview Header */}
      <div className="rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
              Custom Fields Studio
            </h2>
            <p className="mt-1 text-[13.5px] text-[#5f6368]">
              Add custom fields to every section of Shreyas Media HRMS — profiles, contacts, payroll, insurances, letters, festivals, formalities, media, and settings. Every custom field is searchable and included in database backups.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[13px] text-[#5f6368] shrink-0">
            <div>
              <span className="font-display text-[22px] font-semibold text-[#1f1f1f] tabular-nums">
                {fields.length}
              </span>
              <span className="ml-1.5">total fields</span>
            </div>
            <span aria-hidden="true">·</span>
            <div>
              <span className="font-display text-[22px] font-semibold text-[#0b57d0] tabular-nums">
                {CUSTOM_FIELD_SCOPES.length}
              </span>
              <span className="ml-1.5">modules</span>
            </div>
          </div>
        </div>
      </div>

      {/* Master 2-Column Studio */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        {/* Left: Module Selector */}
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={scopeQuery}
              onChange={(e) => setScopeQuery(e.target.value)}
              placeholder="Filter modules..."
              className="h-9 w-full rounded-full border border-[#d4dae3] bg-[#f8fafd] pl-9 pr-3 text-[13px] text-[#1f1f1f] focus:border-[#0b57d0] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="mt-4 max-h-[540px] space-y-4 overflow-y-auto pr-1">
            {groups.map((groupName) => {
              const items = filteredScopes.filter((s) => s.group === groupName);
              if (items.length === 0) return null;
              return (
                <div key={groupName}>
                  <p className="px-2.5 text-[11.5px] font-medium text-[#5f6368]">
                    {groupName}
                  </p>
                  <div className="mt-1.5 space-y-0.5">
                    {items.map((item) => {
                      const count = fields.filter((f) => f.scope === item.scope).length;
                      const active = selectedScope === item.scope;
                      return (
                        <button
                          key={item.scope}
                          type="button"
                          onClick={() => {
                            setSelectedScope(item.scope);
                            resetForm();
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[13px] transition-colors ${
                            active
                              ? 'bg-[#e8f0fe] font-medium text-[#0b57d0]'
                              : 'text-[#3c4043] hover:bg-[#f4f6fa]'
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          <span
                            className={`shrink-0 text-[12px] tabular-nums ${
                              active ? 'text-[#0b57d0]' : 'text-[#5f6368]'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Field Builder + Configured List */}
        <div className="space-y-5">
          <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#eceff3] pb-4">
              <div>
                <p className="text-[12px] font-medium text-[#0b57d0]">{activeScopeMeta.group}</p>
                <h3 className="mt-0.5 font-display text-[18px] font-medium text-[#1f1f1f]">
                  {activeScopeMeta.label}
                </h3>
                <p className="mt-0.5 text-[13px] text-[#5f6368]">{activeScopeMeta.description}</p>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[12.5px] font-medium text-[#5f6368] hover:text-[#1f1f1f]"
                >
                  Cancel editing
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Field Label <span className="text-[#b3261e]">*</span>
                  </label>
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => {
                      setLabel(e.target.value);
                      setError('');
                    }}
                    placeholder="e.g., Probation End Date, Parking Slot, Approver"
                    className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Input Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as CustomFieldType)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                  >
                    {CUSTOM_FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Placeholder Hint
                  </label>
                  <input
                    type="text"
                    value={placeholder}
                    onChange={(e) => setPlaceholder(e.target.value)}
                    placeholder="Optional guidance text"
                    className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Default Value
                  </label>
                  <input
                    type="text"
                    value={defaultValue}
                    onChange={(e) => setDefaultValue(e.target.value)}
                    placeholder="Pre-filled value (optional)"
                    className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                  />
                </div>
              </div>

              {type === 'select' && (
                <div>
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Dropdown Choices (comma-separated) <span className="text-[#b3261e]">*</span>
                  </label>
                  <input
                    type="text"
                    value={optionsText}
                    onChange={(e) => setOptionsText(e.target.value)}
                    placeholder="Option 1, Option 2, Option 3"
                    className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-5 text-[13px] text-[#444746]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={required}
                      onChange={(e) => setRequired(e.target.checked)}
                      className="h-4 w-4 rounded border-[#c4c7c5] text-[#0b57d0]"
                    />
                    <span>Mark as required</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showInList}
                      onChange={(e) => setShowInList(e.target.checked)}
                      className="h-4 w-4 rounded border-[#c4c7c5] text-[#0b57d0]"
                    />
                    <span>Display in cards &amp; summary rows</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingId ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Update Field</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add Custom Field</span>
                    </>
                  )}
                </button>
              </div>

              {error && <p className="text-[12.5px] font-medium text-[#b3261e]">{error}</p>}
            </form>
          </div>

          {/* Configured Fields for Selected Module */}
          <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#eceff3]">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                <h4 className="font-display text-[15.5px] font-medium text-[#1f1f1f]">
                  Active Fields in {activeScopeMeta.label} ({scopedFields.length})
                </h4>
              </div>
            </div>

            {scopedFields.length === 0 ? (
              <p className="py-8 text-center text-[13.5px] text-[#5f6368]">
                No custom fields added to this module yet. Use the form above to create one.
              </p>
            ) : (
              <ul className="divide-y divide-[#eef1f5]">
                {scopedFields.map((field, idx) => (
                  <li
                    key={field.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[14px] font-medium ${
                            field.enabled ? 'text-[#1f1f1f]' : 'text-[#8e918f] line-through'
                          }`}
                        >
                          {field.label}
                        </span>
                        {field.required && (
                          <span className="text-[11.5px] font-medium text-[#b3261e]">Required</span>
                        )}
                        {!field.enabled && (
                          <span className="text-[11.5px] text-[#5f6368]">Hidden</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-[#5f6368]">
                        {CUSTOM_FIELD_TYPES.find((t) => t.value === field.type)?.label || field.type}
                        {field.options?.length ? ` · Options: ${field.options.join(', ')}` : ''}
                        {field.defaultValue ? ` · Default: ${field.defaultValue}` : ''}
                        {field.showInList ? ' · Shown in lists' : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveField(field.id, 'up')}
                        aria-label={`Move ${field.label} up`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9] disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === scopedFields.length - 1}
                        onClick={() => moveField(field.id, 'down')}
                        aria-label={`Move ${field.label} down`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9] disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateField(field.id, { enabled: !field.enabled })}
                        aria-label={field.enabled ? `Hide ${field.label}` : `Enable ${field.label}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                      >
                        {field.enabled ? (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(field)}
                        aria-label={`Edit ${field.label}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#0b57d0] hover:bg-[#e8f0fe]"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteField(field.id)}
                        aria-label={`Delete ${field.label}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
