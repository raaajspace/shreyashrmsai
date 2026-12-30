import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  CheckCircle2,
  Inbox,
  Landmark,
  MessageSquareText,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  EmployeeRequestRecord,
  EmployeeRequestStatus,
  EmployeeRequestTeam,
  EmployeeRequestType,
} from '../types/employee';
import { formatDate } from '../utils/hrms';
import { REQUEST_TEAMS, formatDateTimeReadable } from '../utils/reimbursementsAndRequests';

interface RequestsInboxViewProps {
  requests: EmployeeRequestRecord[];
  reviewerName: string;
  onApproveRequest: (request: EmployeeRequestRecord, remarks: string) => void;
  onRejectRequest: (request: EmployeeRequestRecord, remarks: string) => void;
  onDeleteRequest: (id: string) => void;
}

export function RequestsInboxView({
  requests,
  onApproveRequest,
  onRejectRequest,
  onDeleteRequest,
}: RequestsInboxViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | EmployeeRequestStatus>('Pending');
  const [typeFilter, setTypeFilter] = useState<'all' | EmployeeRequestType>('all');
  const [teamFilter, setTeamFilter] = useState<'ALL' | EmployeeRequestTeam>('ALL');
  const [search, setSearch] = useState('');

  const [reviewModal, setReviewModal] = useState<{
    req: EmployeeRequestRecord;
    action: 'Approved' | 'Rejected';
  } | null>(null);
  const [remarks, setRemarks] = useState('');

  const counts = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'Pending');
    return {
      total: requests.length,
      pending: pending.length,
      bankPending: pending.filter((r) => r.requestType === 'bank-update').length,
      leavePending: pending.filter((r) => r.requestType === 'leave').length,
      generalPending: pending.filter((r) => r.requestType === 'general').length,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (statusFilter !== 'All' && r.status !== statusFilter) return false;
        if (typeFilter !== 'all' && r.requestType !== typeFilter) return false;
        if (teamFilter !== 'ALL' && r.targetTeam !== teamFilter) return false;
        if (q) {
          const hay = `${r.employeeName} ${r.squadId} ${r.subject} ${r.message} ${r.entity} ${r.targetTeam}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [requests, statusFilter, typeFilter, teamFilter, search]);

  const confirmReview = () => {
    if (!reviewModal) return;
    if (reviewModal.action === 'Approved') {
      onApproveRequest(reviewModal.req, remarks.trim());
    } else {
      onRejectRequest(reviewModal.req, remarks.trim());
    }
    setReviewModal(null);
    setRemarks('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[13px] text-[#5f6368]">Employee Portal Queue</p>
        <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
          Requests &amp; Approvals Inbox
        </h1>
        <p className="mt-1 text-[14.5px] text-[#5f6368]">
          Review bank account change requests (auto-applied upon approval), leave applications, and team requests sent to HR, Managers, Accounts, or Admin.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[#f6d99a] bg-[#fef7e0]/60 p-4">
          <p className="text-[12px] font-medium text-[#9a6700]">Pending Total</p>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            {counts.pending}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium text-[#5f6368]">Bank Updates</p>
            <Landmark className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
          </div>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            {counts.bankPending}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium text-[#5f6368]">Leave Requests</p>
            <CalendarDays className="h-4 w-4 text-[#0c6b3a]" aria-hidden="true" />
          </div>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            {counts.leavePending}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium text-[#5f6368]">Team Requests</p>
            <MessageSquareText className="h-4 w-4 text-[#7c3aed]" aria-hidden="true" />
          </div>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            {counts.generalPending}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-8 rounded-full px-3.5 text-[13px] font-medium ${
                statusFilter === st
                  ? 'bg-[#e8f0fe] text-[#0b57d0]'
                  : 'text-[#444746] hover:bg-[#f0f4f9]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member or subject..."
              className="h-9 w-full rounded-full border border-[#dce2ea] bg-[#f8fafd] pl-8 pr-3 text-[13px] outline-none focus:border-[#0b57d0] focus:bg-white"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | EmployeeRequestType)}
            className="h-9 rounded-full border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
          >
            <option value="all">All Types</option>
            <option value="bank-update">Bank Details Update</option>
            <option value="leave">Leave Applications</option>
            <option value="general">General Requests</option>
          </select>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value as 'ALL' | EmployeeRequestTeam)}
            className="h-9 rounded-full border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
          >
            <option value="ALL">All Teams</option>
            {REQUEST_TEAMS.map((t) => (
              <option key={t} value={t}>
                To {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Request Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
          <Inbox className="mx-auto h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
          <p className="mt-3 font-display text-[17px] font-medium text-[#1f1f1f]">
            No requests in this view
          </p>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            Requests submitted by employees from their portal will show up here for approval.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => (
            <article
              key={req.id}
              className="rounded-[20px] border border-[#e5e8ec] bg-white p-5 transition-colors hover:border-[#cfd6df]"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${
                        req.status === 'Approved'
                          ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                          : req.status === 'Rejected'
                          ? 'bg-[#fce8e6] text-[#b3261e]'
                          : 'bg-[#fef7e0] text-[#9a6700]'
                      }`}
                    >
                      {req.status}
                    </span>
                    <span className="rounded-md bg-[#e8f0fe] px-2 py-0.5 text-[11.5px] font-medium text-[#0b57d0]">
                      {req.requestType === 'bank-update'
                        ? 'Bank Details Update'
                        : req.requestType === 'leave'
                        ? 'Leave Application'
                        : 'General Request'}
                    </span>
                    <span className="rounded-md bg-[#f1f3f4] px-2 py-0.5 text-[11.5px] font-medium text-[#3c4043]">
                      Team: {req.targetTeam}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-[17px] font-semibold text-[#1f1f1f]">
                      {req.subject}
                    </h3>
                    <p className="text-[13px] text-[#5f6368]">
                      {req.employeeName} · {req.squadId} · {req.entity} ·{' '}
                      {formatDateTimeReadable(req.createdAt)}
                    </p>
                  </div>

                  {req.message && (
                    <p className="text-[13.5px] text-[#3c4043]">{req.message}</p>
                  )}

                  {/* Bank Details Side-by-Side Diff */}
                  {req.requestType === 'bank-update' && req.requestedBankDetails && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#e5e8ec] bg-[#f8fafd] p-3 text-[12.5px]">
                        <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#5f6368]">
                          Current Bank Details
                        </p>
                        <dl className="mt-2 space-y-1 text-[#3c4043]">
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">Holder</dt>
                            <dd className="font-medium text-right">
                              {req.currentBankDetails?.accountHolderName || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">A/C No.</dt>
                            <dd className="font-mono tabular-nums text-right">
                              {req.currentBankDetails?.accountNumber || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">IFSC</dt>
                            <dd className="font-mono text-right">
                              {req.currentBankDetails?.ifscCode || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">Branch</dt>
                            <dd className="text-right">
                              {req.currentBankDetails?.bankBranch || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">UPI</dt>
                            <dd className="text-right">
                              {req.currentBankDetails?.upiId || '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-xl border border-[#c2d7fa] bg-[#f4f8ff] p-3 text-[12.5px]">
                        <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#0b57d0]">
                          Requested Bank Details (Applied on Approval)
                        </p>
                        <dl className="mt-2 space-y-1 text-[#1f1f1f]">
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">Holder</dt>
                            <dd className="font-semibold text-right">
                              {req.requestedBankDetails.accountHolderName || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">A/C No.</dt>
                            <dd className="font-mono font-semibold tabular-nums text-right">
                              {req.requestedBankDetails.accountNumber || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">IFSC</dt>
                            <dd className="font-mono font-semibold text-right">
                              {req.requestedBankDetails.ifscCode || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">Branch</dt>
                            <dd className="font-medium text-right">
                              {req.requestedBankDetails.bankBranch || '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-[#5f6368]">UPI</dt>
                            <dd className="font-medium text-right">
                              {req.requestedBankDetails.upiId || '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  )}

                  {/* Leave Info */}
                  {req.requestType === 'leave' && (
                    <div className="inline-flex flex-wrap items-center gap-4 rounded-xl border border-[#e5e8ec] bg-[#f8fafd] px-3.5 py-2 text-[12.5px]">
                      <span>
                        Type: <strong className="text-[#1f1f1f]">{req.leaveType}</strong>
                      </span>
                      <span>
                        Dates:{' '}
                        <strong className="text-[#1f1f1f]">
                          {formatDate(req.leaveFromDate || '')} →{' '}
                          {formatDate(req.leaveToDate || '')}
                        </strong>
                      </span>
                      <span>
                        Duration:{' '}
                        <strong className="text-[#0b57d0] tabular-nums">
                          {req.leaveDays || 1} day{(req.leaveDays || 1) === 1 ? '' : 's'}
                        </strong>
                      </span>
                    </div>
                  )}

                  {req.reviewedBy && (
                    <p className="text-[12px] text-[#5f6368]">
                      Reviewed by <strong className="text-[#3c4043]">{req.reviewedBy}</strong>
                      {req.reviewedAt ? ` on ${formatDateTimeReadable(req.reviewedAt)}` : ''}
                      {req.reviewRemarks ? ` — "${req.reviewRemarks}"` : ''}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {req.status === 'Pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewModal({ req, action: 'Approved' });
                          setRemarks('');
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#0c6b3a] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#09532d]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {req.requestType === 'bank-update' ? 'Approve & Update' : 'Approve'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewModal({ req, action: 'Rejected' });
                          setRemarks('');
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#f2c4c0] bg-[#fce8e6] px-3.5 text-[12.5px] font-medium text-[#b3261e] hover:bg-[#f8d7da]"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteRequest(req.id)}
                    aria-label="Delete request"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Review Confirm Modal */}
      <AnimatePresence>
        {reviewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReviewModal(null)}
              className="fixed inset-0 bg-[#1f1f1f]/35"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-md rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                {reviewModal.action === 'Approved' ? 'Approve Request' : 'Reject Request'}
              </h2>
              <p className="mt-1 text-[13px] text-[#5f6368]">
                {reviewModal.req.subject} — {reviewModal.req.employeeName}
                {reviewModal.action === 'Approved' &&
                  reviewModal.req.requestType === 'bank-update' && (
                    <span className="mt-1 block font-medium text-[#0c6b3a]">
                      Approving will immediately update this employee&apos;s bank account details in their profile.
                    </span>
                  )}
              </p>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Add remarks or response for the employee..."
                className="mt-4 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[#0b57d0]"
              />
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewModal(null)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmReview}
                  className={`h-9 rounded-full px-5 text-[13.5px] font-medium text-white ${
                    reviewModal.action === 'Approved'
                      ? 'bg-[#0c6b3a] hover:bg-[#09532d]'
                      : 'bg-[#b3261e] hover:bg-[#8c1d18]'
                  }`}
                >
                  Confirm {reviewModal.action === 'Approved' ? 'Approval' : 'Rejection'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
