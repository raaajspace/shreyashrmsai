import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CustomFieldDefinition,
  CustomFieldScope,
  CustomFieldType,
  CustomFieldValuesMap,
} from '../types/employee';
import {
  CUSTOM_FIELD_TYPES,
  getScopeMeta,
  makeCustomFieldId,
  slugifyFieldKey,
} from '../utils/customFields';

interface CustomFieldsContextValue {
  fields: CustomFieldDefinition[];
  values: CustomFieldValuesMap;
  getFieldsForScope: (scope: CustomFieldScope, includeDisabled?: boolean) => CustomFieldDefinition[];
  getValues: (recordKey: string) => Record<string, string>;
  setFieldValue: (recordKey: string, fieldId: string, value: string) => void;
  setRecordValues: (recordKey: string, nextValues: Record<string, string>) => void;
  addField: (
    field: Omit<CustomFieldDefinition, 'id' | 'key' | 'order' | 'createdAt'>
  ) => CustomFieldDefinition;
  updateField: (
    id: string,
    patch: Partial<Omit<CustomFieldDefinition, 'id' | 'createdAt'>>
  ) => void;
  deleteField: (id: string) => void;
  moveField: (id: string, direction: 'up' | 'down') => void;
  openFieldManager: (scope: CustomFieldScope) => void;
}

const CustomFieldsContext = createContext<CustomFieldsContextValue | null>(null);

interface CustomFieldsProviderProps {
  fields: CustomFieldDefinition[];
  values: CustomFieldValuesMap;
  onChangeFields: (updater: (prev: CustomFieldDefinition[]) => CustomFieldDefinition[]) => void;
  onChangeValues: (updater: (prev: CustomFieldValuesMap) => CustomFieldValuesMap) => void;
  canManageFields?: boolean;
  children: ReactNode;
}

export function CustomFieldsProvider({
  fields,
  values,
  onChangeFields,
  onChangeValues,
  canManageFields = true,
  children,
}: CustomFieldsProviderProps) {
  const [managerScope, setManagerScope] = useState<CustomFieldScope | null>(null);

  const getFieldsForScope = (scope: CustomFieldScope, includeDisabled = false) =>
    fields
      .filter((f) => f.scope === scope && (includeDisabled || f.enabled))
      .sort((a, b) => a.order - b.order);

  const getValues = (recordKey: string) => values[recordKey] || {};

  const setFieldValue = (recordKey: string, fieldId: string, value: string) => {
    onChangeValues((prev) => ({
      ...prev,
      [recordKey]: {
        ...(prev[recordKey] || {}),
        [fieldId]: value,
      },
    }));
  };

  const setRecordValues = (recordKey: string, nextValues: Record<string, string>) => {
    onChangeValues((prev) => ({
      ...prev,
      [recordKey]: {
        ...(prev[recordKey] || {}),
        ...nextValues,
      },
    }));
  };

  const addField = (
    input: Omit<CustomFieldDefinition, 'id' | 'key' | 'order' | 'createdAt'>
  ): CustomFieldDefinition => {
    const scopeItems = fields.filter((f) => f.scope === input.scope);
    const maxOrder = scopeItems.reduce((max, item) => Math.max(max, item.order), 0);
    const created: CustomFieldDefinition = {
      ...input,
      id: makeCustomFieldId(),
      key: slugifyFieldKey(input.label),
      order: maxOrder + 1,
      createdAt: new Date().toISOString(),
    };
    onChangeFields((prev) => [...prev, created]);
    return created;
  };

  const updateField = (
    id: string,
    patch: Partial<Omit<CustomFieldDefinition, 'id' | 'createdAt'>>
  ) => {
    onChangeFields((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          ...patch,
          key: patch.label ? slugifyFieldKey(patch.label) : item.key,
        };
      })
    );
  };

  const deleteField = (id: string) => {
    onChangeFields((prev) => prev.filter((item) => item.id !== id));
  };

  const moveField = (id: string, direction: 'up' | 'down') => {
    onChangeFields((prev) => {
      const target = prev.find((f) => f.id === id);
      if (!target) return prev;
      const scoped = prev
        .filter((f) => f.scope === target.scope)
        .sort((a, b) => a.order - b.order);
      const idx = scoped.findIndex((f) => f.id === id);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= scoped.length) return prev;
      const reordered = [...scoped];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(swapIdx, 0, moved);
      const orderMap = new Map<string, number>();
      reordered.forEach((f, i) => orderMap.set(f.id, i + 1));
      return prev.map((f) => (orderMap.has(f.id) ? { ...f, order: orderMap.get(f.id)! } : f));
    });
  };

  const openFieldManager = (scope: CustomFieldScope) => {
    if (!canManageFields) return;
    setManagerScope(scope);
  };

  return (
    <CustomFieldsContext.Provider
      value={{
        fields,
        values,
        getFieldsForScope,
        getValues,
        setFieldValue,
        setRecordValues,
        addField,
        updateField,
        deleteField,
        moveField,
        openFieldManager,
      }}
    >
      {children}

      <QuickFieldManagerModal
        scope={managerScope}
        onClose={() => setManagerScope(null)}
        fields={managerScope ? getFieldsForScope(managerScope, true) : []}
        onAddField={addField}
        onUpdateField={updateField}
        onDeleteField={deleteField}
        onMoveField={moveField}
      />
    </CustomFieldsContext.Provider>
  );
}

export function useCustomFields(): CustomFieldsContextValue {
  const ctx = useContext(CustomFieldsContext);
  if (!ctx) {
    throw new Error('useCustomFields must be used within a CustomFieldsProvider');
  }
  return ctx;
}

interface QuickFieldManagerModalProps {
  scope: CustomFieldScope | null;
  fields: CustomFieldDefinition[];
  onClose: () => void;
  onAddField: CustomFieldsContextValue['addField'];
  onUpdateField: CustomFieldsContextValue['updateField'];
  onDeleteField: CustomFieldsContextValue['deleteField'];
  onMoveField: CustomFieldsContextValue['moveField'];
}

function QuickFieldManagerModal({
  scope,
  fields,
  onClose,
  onAddField,
  onUpdateField,
  onDeleteField,
  onMoveField,
}: QuickFieldManagerModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<CustomFieldType>('text');
  const [placeholder, setPlaceholder] = useState('');
  const [optionsText, setOptionsText] = useState('');
  const [defaultValue, setDefaultValue] = useState('');
  const [required, setRequired] = useState(false);
  const [showInList, setShowInList] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!scope) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [scope, onClose]);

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
    if (!scope) return;
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      setError('Enter a field label.');
      return;
    }
    const parsedOptions =
      type === 'select'
        ? optionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    if (type === 'select' && (!parsedOptions || parsedOptions.length === 0)) {
      setError('Add at least one dropdown option separated by commas.');
      return;
    }

    if (editingId) {
      onUpdateField(editingId, {
        label: cleanLabel,
        type,
        placeholder: placeholder.trim() || undefined,
        options: parsedOptions,
        defaultValue: defaultValue.trim() || undefined,
        required,
        showInList,
      });
    } else {
      onAddField({
        scope,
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

  const meta = scope ? getScopeMeta(scope) : null;

  return (
    <AnimatePresence>
      {scope && meta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-[0_24px_64px_rgba(31,31,31,0.18)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#e5e8ec] bg-[#f8fafd] px-6 py-4">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[#0b57d0]">Customize Module Fields</p>
                <h2 className="mt-0.5 font-display text-[19px] font-medium text-[#1f1f1f]">
                  {meta.label}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#5f6368]">{meta.description}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close custom fields manager"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#e8edf5] hover:text-[#1f1f1f]"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Add / Edit Field Form */}
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13.5px] font-medium text-[#1f1f1f]">
                    <SlidersHorizontal className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                    <span>{editingId ? 'Edit Custom Field' : 'Add New Custom Field'}</span>
                  </div>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-[12px] font-medium text-[#5f6368] hover:text-[#1f1f1f]"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12px] font-medium text-[#444746]">
                      Field Label <span className="text-[#b3261e]">*</span>
                    </label>
                    <input
                      type="text"
                      value={label}
                      onChange={(e) => {
                        setLabel(e.target.value);
                        setError('');
                      }}
                      placeholder="e.g., Shift Timing, Probation End, Vehicle No."
                      className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#444746]">
                      Field Type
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
                    <label className="block text-[12px] font-medium text-[#444746]">
                      Placeholder / Helper Hint
                    </label>
                    <input
                      type="text"
                      value={placeholder}
                      onChange={(e) => setPlaceholder(e.target.value)}
                      placeholder="Optional input hint"
                      className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#444746]">
                      Default Value
                    </label>
                    <input
                      type="text"
                      value={defaultValue}
                      onChange={(e) => setDefaultValue(e.target.value)}
                      placeholder="Optional default"
                      className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                    />
                  </div>
                </div>

                {type === 'select' && (
                  <div>
                    <label className="block text-[12px] font-medium text-[#444746]">
                      Dropdown Options (comma-separated) <span className="text-[#b3261e]">*</span>
                    </label>
                    <input
                      type="text"
                      value={optionsText}
                      onChange={(e) => setOptionsText(e.target.value)}
                      placeholder="e.g., Day Shift, Night Shift, Flexible"
                      className="mt-1 h-10 w-full rounded-xl border border-[#d4dae3] bg-white px-3 text-[13.5px] text-[#1f1f1f] focus:border-[#0b57d0] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#444746]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={required}
                        onChange={(e) => setRequired(e.target.checked)}
                        className="h-4 w-4 rounded border-[#c4c7c5] text-[#0b57d0]"
                      />
                      <span>Required field</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showInList}
                        onChange={(e) => setShowInList(e.target.checked)}
                        className="h-4 w-4 rounded border-[#c4c7c5] text-[#0b57d0]"
                      />
                      <span>Show in summary cards / lists</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                  >
                    {editingId ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save Field</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Field</span>
                      </>
                    )}
                  </button>
                </div>

                {error && <p className="text-[12.5px] font-medium text-[#b3261e]">{error}</p>}
              </form>

              {/* Existing Fields List */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-medium text-[#1f1f1f]">
                    Configured Fields ({fields.length})
                  </h3>
                  <span className="text-[12px] text-[#5f6368]">
                    Changes apply live everywhere in this module
                  </span>
                </div>

                {fields.length === 0 ? (
                  <p className="mt-3 rounded-2xl border border-dashed border-[#d4dae3] py-6 text-center text-[13.5px] text-[#5f6368]">
                    No custom fields configured for this section yet. Add your first field above.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#eef1f5] rounded-2xl border border-[#e5e8ec] bg-white">
                    {fields.map((field, idx) => (
                      <li
                        key={field.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[14px] font-medium ${
                                field.enabled ? 'text-[#1f1f1f]' : 'text-[#8e918f] line-through'
                              }`}
                            >
                              {field.label}
                            </span>
                            {field.required && (
                              <span className="text-[11.5px] font-medium text-[#b3261e]">
                                Required
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[12px] text-[#5f6368]">
                            {CUSTOM_FIELD_TYPES.find((t) => t.value === field.type)?.label ||
                              field.type}
                            {field.options?.length ? ` · ${field.options.join(', ')}` : ''}
                            {field.showInList ? ' · Shown in lists' : ''}
                            {!field.enabled ? ' · Hidden' : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveField(field.id, 'up')}
                            aria-label={`Move ${field.label} up`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === fields.length - 1}
                            onClick={() => onMoveField(field.id, 'down')}
                            aria-label={`Move ${field.label} down`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateField(field.id, { enabled: !field.enabled })}
                            aria-label={field.enabled ? `Hide ${field.label}` : `Show ${field.label}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                          >
                            {field.enabled ? (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(field)}
                            aria-label={`Edit ${field.label}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#0b57d0] hover:bg-[#e8f0fe]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteField(field.id)}
                            aria-label={`Delete ${field.label}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-[#e5e8ec] bg-[#f8fafd] px-6 py-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center rounded-full bg-[#1f1f1f] px-5 text-[13px] font-medium text-white hover:bg-[#333]"
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
