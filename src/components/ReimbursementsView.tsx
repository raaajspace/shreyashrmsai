import {NumberInput} from './NumberInput';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Employee,
  EntityRecord,
  ReimbursementBill,
  ReimbursementRecord,
  ReimbursementStatus,
  ReimbursementType,
} from '../types/employee';
import { downloadTextFile, getFullName } from '../utils/hrms';
import {
  ACCEPTED_BILL_EXTENSIONS,
  REIMBURSEMENT_TYPES,
  buildReimbursementsCsv,
  formatDateTimeReadable,
  formatFileSize,
  isSafeBillDataUrl,
  readFilesAsReimbursementBills,
} from '../utils/reimbursementsAndRequests';

interface ReimbursementsViewProps {
  employees: Employee[];
  entities: EntityRecord[];
  reimbursements: ReimbursementRecord[];
  reviewerName: string;
  onAddReimbursement: (
    item: Omit<ReimbursementRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  onUpdateReimbursement: (
    id: string,
    patch: Partial<Omit<ReimbursementRecord, 'id' | 'createdAt'>>
  ) => void;
  onDeleteReimbursement: (id: string) => void;
}

type StatusTab = 'All' | ReimbursementStatus;

function defaultDateTimeLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function ReimbursementsView({
  employees,
  entities,
  reimbursements,
  reviewerName,
  onAddReimbursement,
  onUpdateReimbursement,
  onDeleteReimbursement,
}: ReimbursementsViewProps) {
  const [statusTab, setStatusTab] = useState<StatusTab>('Pending');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState('');
  const [type, setType] = useState<ReimbursementType>('Travel');
  const [amount, setAmount] = useState('');
  const [eventName, setEventName] = useState('');
  const [expenseDateTime, setExpenseDateTime] = useState(defaultDateTimeLocal());
  const [approvedBy, setApprovedBy] = useState('');
  const [description, setDescription] = useState('');
  const [bills, setBills] = useState<ReimbursementBill[]>([]);
  const [formError, setFormError] = useState('');

  // Review / Reject modal
  const [reviewTarget, setReviewTarget] = useState<{
    record: ReimbursementRecord;
    action: 'Approved' | 'Rejected';
  } | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState('');

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<ReimbursementRecord | null>(null);

  // Bill viewer modal
  const [viewBillsRecord, setViewBillsRecord] = useState<ReimbursementRecord | null>(null);

  const selectableEmployees = useMemo(
    () => employees.filter((e) => e.status !== 'Draft'),
    [employees]
  );

  const counts = useMemo(() => {
    const pending = reimbursements.filter((r) => r.status === 'Pending');
    const approved = reimbursements.filter((r) => r.status === 'Approved');
    const rejected = reimbursements.filter((r) => r.status === 'Rejected');
    return {
      allCount: reimbursements.length,
      pendingCount: pending.length,
      pendingTotal: pending.reduce((s, r) => s + r.amount, 0),
      approvedCount: approved.length,
      approvedTotal: approved.reduce((s, r) => s + r.amount, 0),
      rejectedCount: rejected.length,
    };
  }, [reimbursements]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reimbursements
      .filter((r) => {
        if (statusTab !== 'All' && r.status !== statusTab) return false;
        if (entityFilter !== 'ALL' && r.entity !== entityFilter) return false;
        if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
        if (q) {
          const hay = `${r.employeeName} ${r.squadId} ${r.eventName} ${r.type} ${r.description} ${r.approvedBy} ${r.entity}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [reimbursements, statusTab, entityFilter, typeFilter, search]);

  const openAdd = () => {
    setEditingId(null);
    setEmployeeId(selectableEmployees[0]?.id || '');
    setType('Travel');
    setAmount('');
    setEventName('');
    setExpenseDateTime(defaultDateTimeLocal());
    setApprovedBy('');
    setDescription('');
    setBills([]);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (rec: ReimbursementRecord) => {
    setEditingId(rec.id);
    setEmployeeId(rec.employeeId);
    setType(rec.type);
    setAmount(String(rec.amount));
    setEventName(rec.eventName);
    setExpenseDateTime(rec.expenseDateTime || defaultDateTimeLocal());
    setApprovedBy(rec.approvedBy);
    setDescription(rec.description);
    setBills(rec.bills || []);
    setFormError('');
    setModalOpen(true);
  };

  const handleBillUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const { bills: added, errors } = await readFilesAsReimbursementBills(files);
    e.target.value = '';
    if (added.length > 0) setBills((prev) => [...prev, ...added]);
    if (errors.length > 0) setFormError(errors.join(' '));
    else setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === employeeId);
    if (!emp) {
      setFormError('Please select a squad member.');
      return;
    }
    const parsedAmount = Math.round(Number(amount) || 0);
    if (parsedAmount <= 0) {
      setFormError('Please enter a valid reimbursement amount greater than ₹0.');
      return;
    }
    if (!eventName.trim()) {
      setFormError('Please enter the event name.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please add a brief description of the expense.');
      return;
    }

    if (editingId) {
      onUpdateReimbursement(editingId, {
        employeeId: emp.id,
        squadId: emp.squadId,
        employeeName: getFullName(emp),
        entity: emp.entity,
        department: emp.department,
        type,
        amount: parsedAmount,
        eventName: eventName.trim(),
        expenseDateTime,
        approvedBy: approvedBy.trim(),
        description: description.trim(),
        bills,
      });
    } else {
      onAddReimbursement({
        employeeId: emp.id,
        squadId: emp.squadId,
        employeeName: getFullName(emp),
        entity: emp.entity,
        department: emp.department,
        type,
        amount: parsedAmount,
        eventName: eventName.trim(),
        expenseDateTime,
        approvedBy: approvedBy.trim(),
        description: description.trim(),
        bills,
        status: 'Pending',
        submittedByRole: 'HR',
        submittedByName: reviewerName,
      });
    }
    setModalOpen(false);
  };

  const handleConfirmReview = () => {
    if (!reviewTarget) return;
    onUpdateReimbursement(reviewTarget.record.id, {
      status: reviewTarget.action,
      reviewedBy: reviewerName,
      reviewedAt: new Date().toISOString(),
      reviewRemarks: reviewRemarks.trim() || undefined,
      approvedBy:
        reviewTarget.action === 'Approved'
          ? reviewTarget.record.approvedBy || reviewerName
          : reviewTarget.record.approvedBy,
    });
    setReviewTarget(null);
    setReviewRemarks('');
  };

  const handleExportCsv = () => {
    const csv = buildReimbursementsCsv(filtered);
    downloadTextFile(
      `Shreyas_Reimbursements_${statusTab.toLowerCase()}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Finance &amp; Events</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Event Reimbursements
          </h1>
          <p className="mt-1 text-[14.5px] text-[#5f6368]">
            Track employee travel, stay, logistics &amp; out-of-pocket event claims with multi-bill uploads and HR/Accounts approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Reimbursement</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[20px] border border-[#f6d99a] bg-[#fef7e0]/60 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[12.5px] font-medium text-[#9a6700]">Pending Approval</p>
            <Clock className="h-4 w-4 text-[#9a6700]" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            ₹{counts.pendingTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-[12px] text-[#5f6368] tabular-nums">
            {counts.pendingCount} claims waiting for HR / Accounts
          </p>
        </div>

        <div className="rounded-[20px] border border-[#cdebd6] bg-[#f2fbf5] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[12.5px] font-medium text-[#0c6b3a]">Approved Claims</p>
            <CheckCircle2 className="h-4 w-4 text-[#0c6b3a]" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            ₹{counts.approvedTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-[12px] text-[#5f6368] tabular-nums">
            {counts.approvedCount} approved for settlement
          </p>
        </div>

        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[12.5px] font-medium text-[#5f6368]">Total Submissions</p>
            <ReceiptIndianRupee className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            {counts.allCount}
          </p>
          <p className="text-[12px] text-[#5f6368] tabular-nums">
            {counts.rejectedCount} rejected
          </p>
        </div>
      </div>

      {/* Category Tabs + Filters */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(['Pending', 'Approved', 'Rejected', 'All'] as StatusTab[]).map((tab) => {
            const active = statusTab === tab;
            const badge =
              tab === 'Pending'
                ? counts.pendingCount
                : tab === 'Approved'
                ? counts.approvedCount
                : tab === 'Rejected'
                ? counts.rejectedCount
                : counts.allCount;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[#e8f0fe] text-[#0b57d0]'
                    : 'text-[#444746] hover:bg-[#f0f4f9]'
                }`}
              >
                <span>{tab}</span>
                <span className="text-[11.5px] opacity-80 tabular-nums">{badge}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event, member..."
              className="h-9 w-full rounded-full border border-[#dce2ea] bg-[#f8fafd] pl-8 pr-3 text-[13px] outline-none focus:border-[#0b57d0] focus:bg-white"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-full border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
          >
            <option value="ALL">All Types</option>
            {REIMBURSEMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="h-9 rounded-full border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
          >
            <option value="ALL">All Entities</option>
            {entities.map((ent) => (
              <option key={ent.id} value={ent.name}>
                {ent.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Claims List */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
          <ReceiptIndianRupee className="mx-auto h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
          <p className="mt-3 font-display text-[17px] font-medium text-[#1f1f1f]">
            No {statusTab !== 'All' ? statusTab.toLowerCase() : ''} reimbursements found
          </p>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            Employees can submit claims from their Employee Portal, or HR can click Add Reimbursement above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((rec) => (
            <article
              key={rec.id}
              className="rounded-[20px] border border-[#e5e8ec] bg-white p-5 transition-colors hover:border-[#cfd6df]"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${
                        rec.status === 'Approved'
                          ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                          : rec.status === 'Rejected'
                          ? 'bg-[#fce8e6] text-[#b3261e]'
                          : 'bg-[#fef7e0] text-[#9a6700]'
                      }`}
                    >
                      {rec.status}
                    </span>
                    <span className="rounded-md bg-[#e8f0fe] px-2 py-0.5 text-[11.5px] font-medium text-[#0b57d0]">
                      {rec.type}
                    </span>
                    <span className="text-[12px] text-[#5f6368]">
                      Event: <span className="font-medium text-[#1f1f1f]">{rec.eventName}</span>
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-[17px] font-semibold text-[#1f1f1f]">
                      {rec.employeeName}{' '}
                      <span className="text-[13px] font-normal text-[#5f6368]">
                        · {rec.squadId} · {rec.entity}
                      </span>
                    </h3>
                    <p className="mt-1 text-[13.5px] text-[#3c4043]">{rec.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px] text-[#5f6368]">
                    <span>Date: {formatDateTimeReadable(rec.expenseDateTime)}</span>
                    {rec.approvedBy && <span>Approved By: {rec.approvedBy}</span>}
                    <span>
                      Submitted by {rec.submittedByName} ({rec.submittedByRole})
                    </span>
                    {rec.reviewedBy && (
                      <span>
                        Reviewed by {rec.reviewedBy}
                        {rec.reviewRemarks ? ` — "${rec.reviewRemarks}"` : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-start gap-3 lg:items-end shrink-0">
                  <p className="font-display text-[24px] font-bold text-[#1f1f1f] tabular-nums">
                    ₹{rec.amount.toLocaleString('en-IN')}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewBillsRecord(rec)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-[#f8fafd] px-3 text-[12.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                    >
                      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bills ({rec.bills.length})</span>
                    </button>

                    {rec.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget({ record: rec, action: 'Approved' });
                            setReviewRemarks('');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#0c6b3a] px-3 text-[12.5px] font-medium text-white hover:bg-[#09532d]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget({ record: rec, action: 'Rejected' });
                            setReviewRemarks('');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-[#f2c4c0] bg-[#fce8e6] px-3 text-[12.5px] font-medium text-[#b3261e] hover:bg-[#f8d7da]"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => openEdit(rec)}
                      aria-label="Edit reimbursement"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      aria-label="Delete reimbursement"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Reimbursement Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/35 backdrop-blur-[1px]"
            />
            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[20px] font-medium text-[#1f1f1f]">
                  {editingId ? 'Edit Reimbursement Claim' : 'Add Event Reimbursement'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Squad Member *
                  </label>
                  <select
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[14px] outline-none focus:border-[#0b57d0]"
                  >
                    {selectableEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {getFullName(emp)} ({emp.squadId} · {emp.entity})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Reimbursement Type *
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as ReimbursementType)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[14px] outline-none focus:border-[#0b57d0]"
                  >
                    {REIMBURSEMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Amount (₹) *
                  </label>
                  <NumberInput
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g., 4500"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] tabular-nums outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Event Name *
                  </label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="e.g., Hyderabad Audio Launch"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Expense Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    value={expenseDateTime}
                    onChange={(e) => setExpenseDateTime(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Approved By (Manager / Head Name)
                  </label>
                  <input
                    type="text"
                    value={approvedBy}
                    onChange={(e) => setApprovedBy(e.target.value)}
                    placeholder="e.g., Event Producer / Operations Head"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Description *
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe travel route, hotel nights, logistics details..."
                    className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                {/* Multiple Bill Upload */}
                <div className="sm:col-span-2 rounded-2xl border border-dashed border-[#cfd6df] bg-[#f8fafd] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-[#1f1f1f]">
                        Bills &amp; Supporting Documents (Multiple Allowed)
                      </p>
                      <p className="text-[12px] text-[#5f6368]">
                        Supports PDF, JPG, PNG, WebP, DOC, XLS, CSV, TXT (max 3 MB each).
                      </p>
                    </div>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-white px-3.5 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload Bills</span>
                      <input
                        type="file"
                        multiple
                        accept={ACCEPTED_BILL_EXTENSIONS}
                        onChange={handleBillUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {bills.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {bills.map((b) => (
                        <li
                          key={b.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#e5e8ec] bg-white px-3 py-2 text-[12.5px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-4 w-4 shrink-0 text-[#0b57d0]" aria-hidden="true" />
                            <span className="truncate font-medium text-[#1f1f1f]">{b.fileName}</span>
                            <span className="shrink-0 text-[11px] text-[#5f6368]">
                              {formatFileSize(b.sizeBytes)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBills((prev) => prev.filter((x) => x.id !== b.id))}
                            className="text-[#5f6368] hover:text-[#b3261e]"
                            aria-label={`Remove ${b.fileName}`}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {formError && <p className="mt-3 text-[13px] font-medium text-[#b3261e]">{formError}</p>}

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingId ? 'Save Changes' : 'Submit Claim'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Approve / Reject Modal */}
      <AnimatePresence>
        {reviewTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReviewTarget(null)}
              className="fixed inset-0 bg-[#1f1f1f]/35"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-md rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                {reviewTarget.action === 'Approved' ? 'Approve' : 'Reject'} Reimbursement?
              </h2>
              <p className="mt-1 text-[13.5px] text-[#5f6368]">
                {reviewTarget.record.employeeName} · ₹
                {reviewTarget.record.amount.toLocaleString('en-IN')} ({reviewTarget.record.eventName})
              </p>
              <textarea
                rows={3}
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder={
                  reviewTarget.action === 'Approved'
                    ? 'Optional verification note (e.g., Bills verified, queued for payout)...'
                    : 'Reason for rejection...'
                }
                className="mt-4 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[#0b57d0]"
              />
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReview}
                  className={`h-9 rounded-full px-5 text-[13.5px] font-medium text-white ${
                    reviewTarget.action === 'Approved'
                      ? 'bg-[#0c6b3a] hover:bg-[#09532d]'
                      : 'bg-[#b3261e] hover:bg-[#8c1d18]'
                  }`}
                >
                  Confirm {reviewTarget.action === 'Approved' ? 'Approval' : 'Rejection'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bills Preview Modal */}
      <AnimatePresence>
        {viewBillsRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewBillsRecord(null)}
              className="fixed inset-0 bg-[#1f1f1f]/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.2)]"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                    Attached Bills ({viewBillsRecord.bills.length})
                  </h2>
                  <p className="text-[12.5px] text-[#5f6368]">
                    {viewBillsRecord.employeeName} · {viewBillsRecord.eventName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewBillsRecord(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {viewBillsRecord.bills.length === 0 ? (
                <p className="mt-6 text-center text-[13.5px] text-[#5f6368]">
                  No bills or receipts were attached to this claim.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {viewBillsRecord.bills.map((bill) => {
                    const safe = isSafeBillDataUrl(bill.dataUrl);
                    const isImage = bill.fileType.startsWith('image/') && safe;
                    return (
                      <div
                        key={bill.id}
                        className="rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#1f1f1f]">
                              {bill.fileName}
                            </p>
                            <p className="text-[11.5px] text-[#5f6368]">
                              {formatFileSize(bill.sizeBytes)}
                            </p>
                          </div>
                          {safe && (
                            <a
                              href={bill.dataUrl}
                              download={bill.fileName}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#c2d7fa] bg-white px-3 text-[12px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Download</span>
                            </a>
                          )}
                        </div>
                        {isImage && (
                          <img
                            src={bill.dataUrl}
                            alt={bill.fileName}
                            referrerPolicy="no-referrer"
                            className="mt-3 max-h-60 rounded-xl border border-[#e5e8ec] bg-white object-contain"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirm */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteTarget(null)}
              className="fixed inset-0 bg-[#1f1f1f]/35"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-sm rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                Delete Reimbursement?
              </h2>
              <p className="mt-2 text-[13.5px] text-[#5f6368]">
                Remove ₹{deleteTarget.amount.toLocaleString('en-IN')} claim for {deleteTarget.employeeName} ({deleteTarget.eventName})?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteReimbursement(deleteTarget.id);
                    setDeleteTarget(null);
                  }}
                  className="h-9 rounded-full bg-[#b3261e] px-4 text-[13.5px] font-medium text-white hover:bg-[#8c1d18]"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
