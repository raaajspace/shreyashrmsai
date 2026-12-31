import {withGross,editEarnings,editPf,isPfEnabled,type PayrollPolicy} from '../../utils/payrollDivision';
import {PayrollPfControl} from '../PayrollPfControl';
import {useDepartments,useDepartmentSelection} from '../DepartmentsContext';
import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BloodGroup,
  DepartmentName,
  Employee,
  EmploymentType,
  EntityName,
  EntityRecord,
  Gender,
  MaritalStatus,
  ShirtSize,
} from '../../types/employee';
import {

  EMPLOYMENT_TYPES,

  downloadTextFile,
  formatINR,
} from '../../utils/hrms';
import {
  BULK_IMPORT_COLUMNS,
  buildSampleTemplateCsv,
  parseCsvToStagedRows,
  validateImportRow,
  type BulkImportRowData,
  type StagedImportRow,
} from '../../utils/bulkImportUtils';

interface SettingsBulkImportTabProps {
  stagedRows: StagedImportRow[];
  entities: EntityRecord[];
  defaultWorkingDays: number;
  payrollDefaults: PayrollPolicy;
  onAddStagedRows: (rows: StagedImportRow[]) => void;
  onUpdateStagedRow: (rowId: string, data: BulkImportRowData) => void;
  onDeleteStagedRow: (rowId: string) => void;
  onClearStagedRows: () => void;
  onPublishRowsToActiveSquad: (rowIds: string[], autoAssignIds: boolean) => number;
  onOpenProfile: (employeeId: string) => void;
  existingEmployees: Employee[];
}

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS: Gender[] = ['Male', 'Female', 'Other'];
const MARITAL_LIST: MaritalStatus[] = ['Single', 'Married', 'Others'];
const SHIRT_SIZES: ShirtSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

export function SettingsBulkImportTab({
  stagedRows,
  entities,
  defaultWorkingDays,
  payrollDefaults,
  onAddStagedRows,
  onUpdateStagedRow,
  onDeleteStagedRow,
  onClearStagedRows,
  onPublishRowsToActiveSquad,
  onOpenProfile,
  existingEmployees,
}: SettingsBulkImportTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'issues' | 'sent'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [autoAssignIds, setAutoAssignIds] = useState(true);
  const [uploadError, setUploadError] = useState('');
  const [toast, setToast] = useState('');
  const [dragging, setDragging] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<BulkImportRowData | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {departments}=useDepartments();
  const departmentSelection=useDepartmentSelection();
  const entityChoices=useMemo(()=>entities.map(e=>e.name),[entities]);
  const validateConfigured=(data:BulkImportRowData)=>[...validateImportRow(data),...(!entityChoices.includes(data.entity)?['Select a configured entity']:[]),...(!departmentSelection.valid(data.entity,data.department)?['Select an active department for this entity']:[])];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? '' : c)), 3500);
  };

  const handleDownloadSample = (withExamples: boolean) => {
    const csv = buildSampleTemplateCsv(withExamples,departments,entities);
    downloadTextFile(
      withExamples
        ? 'Shreyas_Squad_Bulk_Import_Sample.csv'
        : 'Shreyas_Squad_Bulk_Import_Blank.csv',
      csv,
      'text/csv;charset=utf-8'
    );
    showToast(withExamples ? 'Sample template downloaded' : 'Blank template downloaded');
  };

  const processCsvFile = async (file: File) => {
    setUploadError('');
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setUploadError(
        'Please upload a .csv file. If you edited in Excel or Google Sheets, use File → Save As / Download → CSV.'
      );
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setUploadError('CSV file must be 2 MB or smaller.');
      return;
    }
    try {
      const text = await file.text();
      const { rows, error } = parseCsvToStagedRows(text,defaultWorkingDays,departments,entities,payrollDefaults);
      if (error) {
        setUploadError(error);
        return;
      }
      onAddStagedRows(rows);
      setStatusFilter('all');
      showToast(
        `Imported ${rows.length} profile${rows.length === 1 ? '' : 's'} into the review list`
      );
    } catch {
      setUploadError('Could not read the uploaded file. Please try again.');
    }
  };

  const evaluatedRows = useMemo(() => {
    return stagedRows.map((row) => {
      const issues = row.status === 'sent' ? [] : validateConfigured(row.data);
      const duplicateId =
        row.status !== 'sent' &&
        row.data.squadId.trim() !== '' &&
        existingEmployees.some(
          (e) => e.squadId.toLowerCase() === row.data.squadId.trim().toLowerCase()
        );
      const allIssues = duplicateId
        ? [...issues, `Squad ID ${row.data.squadId} already exists`]
        : issues;
      return { row, issues: allIssues, isReady: row.status === 'pending' && allIssues.length === 0 };
    });
  }, [stagedRows, existingEmployees,departments,entities]);

  const counts = useMemo(() => {
    let ready = 0;
    let issues = 0;
    let sent = 0;
    for (const item of evaluatedRows) {
      if (item.row.status === 'sent') sent += 1;
      else if (item.issues.length > 0) issues += 1;
      else ready += 1;
    }
    return { total: evaluatedRows.length, ready, issues, sent };
  }, [evaluatedRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluatedRows.filter(({ row, isReady, issues }) => {
      if (statusFilter === 'ready' && !isReady) return false;
      if (statusFilter === 'issues' && (row.status === 'sent' || issues.length === 0)) return false;
      if (statusFilter === 'sent' && row.status !== 'sent') return false;
      if (!q) return true;
      const d = row.data;
      return `${d.firstName} ${d.lastName} ${d.nickname} ${d.squadId} ${d.email} ${d.phone} ${d.entity} ${d.department} ${d.designation}`
        .toLowerCase()
        .includes(q);
    });
  }, [evaluatedRows, search, statusFilter]);

  const selectableFilteredIds = filtered
    .filter((item) => item.isReady)
    .map((item) => item.row.id);

  const allReadySelected =
    selectableFilteredIds.length > 0 &&
    selectableFilteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllReady = () => {
    if (allReadySelected) {
      setSelectedIds((prev) => prev.filter((id) => !selectableFilteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...selectableFilteredIds])));
    }
  };

  const openEditor = (row: StagedImportRow) => {
    setEditingRowId(row.id);
    setEditDraft({ ...row.data });
  };

  const handleSaveDraft = (andSend: boolean) => {
    if (!editingRowId || !editDraft) return;
    onUpdateStagedRow(editingRowId, editDraft);
    if (andSend) {
      const issues = validateConfigured(editDraft);
      if (issues.length > 0) {
        return;
      }
      const pushed = onPublishRowsToActiveSquad([editingRowId], autoAssignIds);
      if (pushed > 0) {
        setEditingRowId(null);
        setEditDraft(null);
        setSelectedIds((prev) => prev.filter((id) => id !== editingRowId));
        showToast(`${editDraft.firstName} sent to Active Squad`);
      }
      return;
    }
    setEditingRowId(null);
    setEditDraft(null);
    showToast('Profile corrections saved');
  };

  const handleSendSelected = () => {
    const validSelected = selectedIds.filter((id) =>
      evaluatedRows.some((r) => r.row.id === id && r.isReady)
    );
    if (validSelected.length === 0) return;
    const count = onPublishRowsToActiveSquad(validSelected, autoAssignIds);
    setSelectedIds([]);
    showToast(
      `Sent ${count} employee${count === 1 ? '' : 's'} to Active Squad`
    );
  };

  const handleSendAllReady = () => {
    const ids = evaluatedRows.filter((r) => r.isReady).map((r) => r.row.id);
    if (ids.length === 0) return;
    const count = onPublishRowsToActiveSquad(ids, autoAssignIds);
    setSelectedIds([]);
    showToast(`Sent ${count} ready employee${count === 1 ? '' : 's'} to Active Squad`);
  };

  const editingRow = editingRowId
    ? stagedRows.find((r) => r.id === editingRowId) || null
    : null;
  const editIssues = editDraft ? validateConfigured(editDraft) : [];

  return (
    <div className="space-y-6">
      {/* Header & Template Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
            Employee Bulk Import
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
            Download the sample template ({BULK_IMPORT_COLUMNS.length} fields), fill employee details, upload the CSV to review every profile in a list, fix any missing fields, and send directly to Active Squad.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleDownloadSample(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Sample Template</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownloadSample(false)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Blank CSV</span>
          </button>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13.5px] font-medium text-[#0c6b3a]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload Dropzone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void processCsvFile(f);
        }}
        className={`flex flex-col items-center justify-center rounded-[20px] border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragging
            ? 'border-[#0b57d0] bg-[#f0f6ff]'
            : 'border-[#cfd6df] bg-[#f8fafd] hover:border-[#0b57d0]/60'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-[#e5e8ec] text-[#0b57d0]">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-3 font-display text-[16px] font-medium text-[#1f1f1f]">
          Upload filled employee CSV
        </p>
        <p className="mt-1 max-w-lg text-[13px] text-[#5f6368]">
          Drag and drop your file here, or browse from your computer. Rows are staged for your review first — nothing enters Active Squad until you approve it.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white border border-[#c2d7fa] px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Choose CSV File</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void processCsvFile(f);
            }}
          />
        </div>
        {uploadError && (
          <p className="mt-3 text-[13px] font-medium text-[#b3261e]">{uploadError}</p>
        )}
      </section>

      {/* Staged List */}
      {stagedRows.length > 0 && (
        <div className="space-y-4">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
              <p className="text-[12.5px] text-[#5f6368]">Uploaded Profiles</p>
              <p className="mt-1 font-display text-[26px] font-medium text-[#1f1f1f] tabular-nums">
                {counts.total}
              </p>
            </div>
            <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
              <p className="text-[12.5px] text-[#5f6368]">Ready to Send</p>
              <p className="mt-1 font-display text-[26px] font-medium text-[#0c6b3a] tabular-nums">
                {counts.ready}
              </p>
            </div>
            <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
              <p className="text-[12.5px] text-[#5f6368]">Needs Attention</p>
              <p className="mt-1 font-display text-[26px] font-medium text-[#b3261e] tabular-nums">
                {counts.issues}
              </p>
            </div>
            <div className="rounded-[18px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
              <p className="text-[12.5px] text-[#5f6368]">Sent to Active Squad</p>
              <p className="mt-1 font-display text-[26px] font-medium text-[#0b57d0] tabular-nums">
                {counts.sent}
              </p>
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-col gap-3 rounded-[18px] border border-[#e5e8ec] bg-[#f8fafd] p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-full border border-[#e5e8ec] bg-white p-1">
                {([
                  ['all', `All (${counts.total})`],
                  ['ready', `Ready (${counts.ready})`],
                  ['issues', `Issues (${counts.issues})`],
                  ['sent', `Sent (${counts.sent})`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`rounded-full px-3 py-1 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                      statusFilter === key
                        ? 'bg-[#0b57d0] text-white'
                        : 'text-[#444746] hover:bg-[#f0f4f9]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5f6368]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search imported..."
                  className="h-9 w-full rounded-full border border-[#dce2ea] bg-white pl-8 pr-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-[#444746]">
                <input
                  type="checkbox"
                  checked={autoAssignIds}
                  onChange={(e) => setAutoAssignIds(e.target.checked)}
                  className="h-4 w-4 accent-[#0b57d0]"
                />
                <span>Auto-assign blank Squad IDs</span>
              </label>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleSendSelected}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[12.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send Selected ({selectedIds.length})</span>
                </button>
              )}

              {counts.ready > 0 && (
                <button
                  type="button"
                  onClick={handleSendAllReady}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#137333] px-4 text-[12.5px] font-medium text-white hover:bg-[#0e5a27] whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send All Ready ({counts.ready})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-[#f2c4c0] bg-white px-3.5 text-[12.5px] font-medium text-[#b3261e] hover:bg-[#fce8e6] whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear List</span>
              </button>
            </div>
          </div>

          {/* Review Table */}
          <div className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-[13px]">
                <thead className="bg-[#f8fafd] text-[12px] font-medium text-[#5f6368]">
                  <tr className="border-b border-[#e5e8ec]">
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allReadySelected}
                        onChange={toggleSelectAllReady}
                        aria-label="Select all ready profiles"
                        className="h-4 w-4 accent-[#0b57d0]"
                      />
                    </th>
                    <th className="px-3 py-3">Profile</th>
                    <th className="px-3 py-3">Squad ID</th>
                    <th className="px-3 py-3">Entity &amp; Role</th>
                    <th className="px-3 py-3">Contact</th>
                    <th className="px-3 py-3">DOB / Joining</th>
                    <th className="px-3 py-3 text-right">Gross</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f2f5]">
                  {filtered.map(({ row, issues, isReady }) => {
                    const d = row.data;
                    const fullName = `${d.firstName} ${d.lastName}`.trim() || '(Missing name)';
                    const isSent = row.status === 'sent';
                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isSent
                            ? 'bg-[#f8fafd]'
                            : issues.length > 0
                              ? 'bg-[#fff8f7] hover:bg-[#fff2f0]'
                              : 'bg-white hover:bg-[#fafbfd]'
                        }`}
                      >
                        <td className="px-4 py-3.5 align-middle">
                          <input
                            type="checkbox"
                            disabled={!isReady}
                            checked={selectedIds.includes(row.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedIds((p) => [...p, row.id]);
                              } else {
                                setSelectedIds((p) => p.filter((id) => id !== row.id));
                              }
                            }}
                            aria-label={`Select ${fullName}`}
                            className="h-4 w-4 accent-[#0b57d0] disabled:opacity-40"
                          />
                        </td>

                        <td className="px-3 py-3.5 align-middle">
                          <button
                            type="button"
                            onClick={() =>
                              isSent && row.sentEmployeeId
                                ? onOpenProfile(row.sentEmployeeId)
                                : openEditor(row)
                            }
                            className="text-left group"
                          >
                            <p className="font-semibold text-[#1f1f1f] group-hover:text-[#0b57d0]">
                              {fullName}
                            </p>
                            <p className="text-[12px] text-[#5f6368]">
                              AKA {d.nickname || '—'} · Row #{row.rowNumber}
                            </p>
                          </button>
                        </td>

                        <td className="px-3 py-3.5 align-middle font-mono text-[12.5px] tabular-nums">
                          {isSent ? (
                            <span className="font-semibold text-[#0b57d0]">
                              {row.sentSquadId || d.squadId}
                            </span>
                          ) : d.squadId ? (
                            <span className="text-[#1f1f1f]">{d.squadId}</span>
                          ) : (
                            <span className="text-[#5f6368]">Auto-assign</span>
                          )}
                        </td>

                        <td className="px-3 py-3.5 align-middle">
                          <p className="font-medium text-[#1f1f1f]">{d.designation || '—'}</p>
                          <p className="text-[12px] text-[#5f6368]">
                            {d.entity} · {d.department}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-middle text-[12.5px]">
                          <p className="text-[#1f1f1f] tabular-nums">{d.phone || '—'}</p>
                          <p className="truncate max-w-[180px] text-[#5f6368]">{d.email || '—'}</p>
                        </td>

                        <td className="px-3 py-3.5 align-middle text-[12.5px] tabular-nums">
                          <p className="text-[#1f1f1f]">DOB: {d.dob || '—'}</p>
                          <p className="text-[#5f6368]">DOJ: {d.joiningDate || '—'}</p>
                        </td>

                        <td className="px-3 py-3.5 text-right align-middle font-medium text-[#1f1f1f] tabular-nums">
                          {formatINR(d.grossSalary)}
                        </td>

                        <td className="px-3 py-3.5 align-middle">
                          {isSent ? (
                            <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0b57d0]">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>In Active Squad</span>
                            </span>
                          ) : issues.length > 0 ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#b3261e]">
                                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{issues.length} issue{issues.length === 1 ? '' : 's'}</span>
                              </span>
                              <p className="text-[11px] text-[#8c1d18] max-w-[170px] truncate" title={issues.join(', ')}>
                                {issues[0]}
                              </p>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0c6b3a]">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Ready</span>
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right align-middle">
                          <div className="flex items-center justify-end gap-1.5">
                            {isSent ? (
                              row.sentEmployeeId && (
                                <button
                                  type="button"
                                  onClick={() => onOpenProfile(row.sentEmployeeId!)}
                                  className="h-8 rounded-full bg-[#e8f0fe] px-3.5 text-[12px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
                                >
                                  Open Profile
                                </button>
                              )
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditor(row)}
                                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#d6dce4] bg-white px-3 text-[12px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                  <span>Review &amp; Edit</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!isReady}
                                  onClick={() => {
                                    const pushed = onPublishRowsToActiveSquad(
                                      [row.id],
                                      autoAssignIds
                                    );
                                    if (pushed > 0) {
                                      setSelectedIds((p) => p.filter((id) => id !== row.id));
                                      showToast(`${fullName} sent to Active Squad`);
                                    }
                                  }}
                                  className="h-8 rounded-full bg-[#0b57d0] px-3 text-[12px] font-medium text-white hover:bg-[#0842a0] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                                >
                                  Send
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteStagedRow(row.id)}
                                  aria-label={`Remove ${fullName}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Full Profile Review & Edit Modal */}
      <AnimatePresence>
        {editDraft && editingRow && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingRowId(null)}
              className="fixed inset-0 bg-[#1f1f1f]/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-[0_20px_56px_rgba(31,31,31,0.2)]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#eceff3] px-6 py-4">
                <div>
                  <h2 className="font-display text-[20px] font-medium text-[#1f1f1f]">
                    Review Imported Profile · Row #{editingRow.rowNumber}
                  </h2>
                  <p className="text-[13px] text-[#5f6368]">
                    Correct any fields below, save your edits, or send straight to Active Squad.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRowId(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                {editIssues.length > 0 && (
                  <div className="rounded-2xl border border-[#f2c4c0] bg-[#fce8e6]/60 px-4 py-3 text-[13px] text-[#8c1d18]">
                    <p className="font-semibold">Fix these before sending to Active Squad:</p>
                    <p className="mt-0.5">{editIssues.join(' · ')}</p>
                  </div>
                )}

                {/* Role & Entity */}
                <section>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5f6368]">
                    Role &amp; Organization
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Squad ID (blank = auto)</label>
                      <input
                        type="text"
                        value={editDraft.squadId}
                        onChange={(e) => setEditDraft({ ...editDraft, squadId: e.target.value.toUpperCase() })}
                        placeholder="Auto-assign"
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Entity *</label>
                      <select
                        value={editDraft.entity}
                        onChange={(e) => setEditDraft({...editDraft,entity:e.target.value as EntityName,department:departmentSelection.valid(e.target.value,editDraft.department)?editDraft.department:''})}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      >
                        <option value="">Select entity</option>
                        {entityChoices.map((ent) => (
                          <option key={ent} value={ent}>{ent}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Department *</label>
                      <select
                        value={editDraft.department}
                        onChange={(e) => setEditDraft({ ...editDraft, department: e.target.value as DepartmentName })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      >
                        <option value="">Select department</option>
                        {departmentSelection.options(editDraft.entity).map((dept) => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Designation *</label>
                      <input
                        type="text"
                        value={editDraft.designation}
                        onChange={(e) => setEditDraft({ ...editDraft, designation: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Employment Type</label>
                      <select
                        value={editDraft.employmentType}
                        onChange={(e) => setEditDraft({ ...editDraft, employmentType: e.target.value as EmploymentType })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      >
                        {EMPLOYMENT_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Joining Date *</label>
                      <input
                        type="date"
                        value={editDraft.joiningDate}
                        onChange={(e) => setEditDraft({ ...editDraft, joiningDate: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  </div>
                </section>

                {/* Personal */}
                <section>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5f6368]">
                    Personal Details
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">First Name *</label>
                      <input
                        type="text"
                        value={editDraft.firstName}
                        onChange={(e) => setEditDraft({ ...editDraft, firstName: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Last Name</label>
                      <input
                        type="text"
                        value={editDraft.lastName}
                        onChange={(e) => setEditDraft({ ...editDraft, lastName: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Nickname / AKA</label>
                      <input
                        type="text"
                        value={editDraft.nickname}
                        onChange={(e) => setEditDraft({ ...editDraft, nickname: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Date of Birth *</label>
                      <input
                        type="date"
                        value={editDraft.dob}
                        onChange={(e) => setEditDraft({ ...editDraft, dob: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Gender</label>
                      <select
                        value={editDraft.gender}
                        onChange={(e) => setEditDraft({ ...editDraft, gender: e.target.value as Gender })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      >
                        {GENDERS.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Blood Group</label>
                      <select
                        value={editDraft.bloodGroup}
                        onChange={(e) => setEditDraft({ ...editDraft, bloodGroup: e.target.value as BloodGroup })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      >
                        {BLOOD_GROUPS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Marital Status</label>
                      <select
                        value={editDraft.maritalStatus}
                        onChange={(e) => setEditDraft({ ...editDraft, maritalStatus: e.target.value as MaritalStatus })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      >
                        {MARITAL_LIST.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Father Name</label>
                      <input
                        type="text"
                        value={editDraft.fatherName}
                        onChange={(e) => setEditDraft({ ...editDraft, fatherName: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Mother Name</label>
                      <input
                        type="text"
                        value={editDraft.motherName}
                        onChange={(e) => setEditDraft({ ...editDraft, motherName: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  </div>
                </section>

                {/* Communication */}
                <section>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5f6368]">
                    Communication &amp; Address
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Personal Email *</label>
                      <input
                        type="email"
                        value={editDraft.email}
                        onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Company Email</label>
                      <input
                        type="email"
                        value={editDraft.companyEmail}
                        onChange={(e) => setEditDraft({ ...editDraft, companyEmail: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Phone Number *</label>
                      <input
                        type="tel"
                        value={editDraft.phone}
                        onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">WhatsApp</label>
                      <input
                        type="tel"
                        value={editDraft.whatsapp}
                        onChange={(e) => setEditDraft({ ...editDraft, whatsapp: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Emergency Contact</label>
                      <input
                        type="text"
                        value={editDraft.emergencyContactName}
                        onChange={(e) => setEditDraft({ ...editDraft, emergencyContactName: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Emergency Phone</label>
                      <input
                        type="tel"
                        value={editDraft.emergencyPhone}
                        onChange={(e) => setEditDraft({ ...editDraft, emergencyPhone: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-[12px] font-medium text-[#5f6368]">Current Address</label>
                      <input
                        type="text"
                        value={editDraft.currentAddress}
                        onChange={(e) => setEditDraft({ ...editDraft, currentAddress: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  </div>
                </section>

                {/* Bank & IDs */}
                <section>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5f6368]">
                    Bank, Tax IDs &amp; Salary
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Account Number</label>
                      <input
                        type="text"
                        value={editDraft.accountNumber}
                        onChange={(e) => setEditDraft({ ...editDraft, accountNumber: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">IFSC Code</label>
                      <input
                        type="text"
                        value={editDraft.ifscCode}
                        onChange={(e) => setEditDraft({ ...editDraft, ifscCode: e.target.value.toUpperCase() })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">PAN Number</label>
                      <input
                        type="text"
                        value={editDraft.panNumber}
                        onChange={(e) => setEditDraft({ ...editDraft, panNumber: e.target.value.toUpperCase() })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Aadhar Number</label>
                      <input
                        type="text"
                        value={editDraft.aadharNumber}
                        onChange={(e) => setEditDraft({ ...editDraft, aadharNumber: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Gross Salary (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.grossSalary}
                        onChange={(e) => setEditDraft(withGross(editDraft,Number(e.target.value),payrollDefaults))}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Basic (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.basicSalary}
                        onChange={(e) => setEditDraft(editEarnings(editDraft,"basicSalary",Number(e.target.value),payrollDefaults))}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">HRA (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.hra}
                        onChange={(e) => setEditDraft(editEarnings(editDraft,"hra",Number(e.target.value),payrollDefaults))}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">DA / Other Allowances (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.otherAllowances}
                        onChange={(e) => setEditDraft(editEarnings(editDraft,"otherAllowances",Number(e.target.value),payrollDefaults))}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-3"><PayrollPfControl value={editDraft} policy={payrollDefaults} onChange={setEditDraft}/></div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Employee PF (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.employeePf}
                        disabled={!isPfEnabled(editDraft)}
                        onChange={(e) => setEditDraft(editPf(editDraft,"employeePf",Number(e.target.value)))}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Employer PF (₹)</label>
                      <input type="number" min={0} value={editDraft.employerPf} disabled={!isPfEnabled(editDraft)} onChange={e=>setEditDraft(editPf(editDraft,"employerPf",Number(e.target.value)))} className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"/>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">PT (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.pt}
                        onChange={(e) => setEditDraft({ ...editDraft, pt: Number(e.target.value) || 0 })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">T-Shirt Size</label>
                      <select
                        value={editDraft.shirtSize}
                        onChange={(e) => setEditDraft({ ...editDraft, shirtSize: e.target.value as ShirtSize })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      >
                        {SHIRT_SIZES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Qualification</label>
                      <input
                        type="text"
                        value={editDraft.qualification}
                        onChange={(e) => setEditDraft({ ...editDraft, qualification: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  </div>
                </section>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#eceff3] bg-[#fafbfd] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setEditingRowId(null)}
                  className="h-10 rounded-full px-5 text-[13.5px] font-medium text-[#444746] hover:bg-[#eaedf2]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveDraft(false)}
                  className="h-10 rounded-full border border-[#d6dce4] bg-white px-5 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  disabled={editIssues.length > 0}
                  onClick={() => handleSaveDraft(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save &amp; Send to Active Squad</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clear Queue Confirm */}
      <AnimatePresence>
        {confirmClearOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmClearOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/35"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-sm rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                Clear import list?
              </h2>
              <p className="mt-2 text-[13.5px] text-[#5f6368]">
                This removes all staged rows from the review list. Employees already sent to Active Squad remain safe in your directory.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(false)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearStagedRows();
                    setSelectedIds([]);
                    setConfirmClearOpen(false);
                  }}
                  className="h-9 rounded-full bg-[#b3261e] px-4 text-[13.5px] font-medium text-white hover:bg-[#8c1d18]"
                >
                  Clear List
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
