import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Mail,
  MessageCircle,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Employee, EntityRecord, InsuranceDetails } from '../types/employee';
import {
  buildMailtoHref,
  buildWhatsAppHref,
  downloadTextFile,
  escapeCsvCell,
  formatDate,
  formatINR,
  getFullName,
} from '../utils/hrms';
import {
  buildInsuranceShareMessage,
  fileToBase64Payload,
  getInsuranceExpiryStatus,
  isPdfAttachment,
  matchEmployeeFromInsurance,
  scanInsuranceCardFile,
} from '../utils/insuranceUtils';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import { CustomizeFieldsButton } from './CustomFieldsSection';

const SAMPLE_GMC_CARD_PATH = '/assets/aistudio/sample-gmc-card.pdf';

interface InsurancesViewProps {
  employees: Employee[];
  entities: EntityRecord[];
  canManage: boolean;
  onSaveInsurance: (employeeId: string, insurance: InsuranceDetails) => void;
  onOpenProfile: (employeeId: string) => void;
}

interface MappingDraftItem {
  id: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  scanning: boolean;
  scanError?: string;
  saved: boolean;
  targetEmployeeId: string;
  matchConfidence: 'high' | 'medium' | 'none';
  matchReason: string;
  draft: InsuranceDetails;
}

function emptyInsuranceDraft(): InsuranceDetails {
  return {
    provider: '',
    policyNumber: '',
    memberId: '',
    planType: '',
    sumInsured: 0,
    validFrom: '',
    validTill: '',
    tpaContact: '',
    insuredName: '',
    age: undefined,
    gender: '',
    supportEmail: '',
  };
}

export function InsurancesView({
  employees,
  entities,
  canManage,
  onSaveInsurance,
  onOpenProfile,
}: InsurancesViewProps) {
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'attached' | 'missing' | 'expiring' | 'expired'
  >('ALL');
  const [scopeFilter, setScopeFilter] = useState<'active' | 'all'>('active');

  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [queue, setQueue] = useState<MappingDraftItem[]>([]);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [viewCardEmployee, setViewCardEmployee] = useState<Employee | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3400);
  };

  const mappableEmployees = useMemo(() => {
    return employees.filter(
      (e) => e.status === 'Active' || e.status === 'Draft' || e.status === 'Exit In Progress'
    );
  }, [employees]);

  const scopedEmployees = useMemo(() => {
    return employees.filter((e) =>
      scopeFilter === 'active' ? e.status === 'Active' : e.status !== 'Resigned' && e.status !== 'Terminated'
    );
  }, [employees, scopeFilter]);

  const stats = useMemo(() => {
    let cardsAttached = 0;
    let expiringSoon = 0;
    let expired = 0;
    let totalSumInsured = 0;
    for (const emp of scopedEmployees) {
      if (emp.insurance.cardDataUrl) cardsAttached += 1;
      totalSumInsured += Math.max(0, emp.insurance.sumInsured || 0);
      const exp = getInsuranceExpiryStatus(emp.insurance.validTill);
      if (exp.state === 'expiring') expiringSoon += 1;
      if (exp.state === 'expired') expired += 1;
    }
    return {
      total: scopedEmployees.length,
      cardsAttached,
      missingCards: Math.max(0, scopedEmployees.length - cardsAttached),
      expiringSoon,
      expired,
      totalSumInsured,
    };
  }, [scopedEmployees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedEmployees.filter((emp) => {
      if (entityFilter !== 'ALL' && emp.entity.toLowerCase() !== entityFilter.toLowerCase()) {
        return false;
      }
      const hasCard = Boolean(emp.insurance.cardDataUrl);
      const exp = getInsuranceExpiryStatus(emp.insurance.validTill);
      if (statusFilter === 'attached' && !hasCard) return false;
      if (statusFilter === 'missing' && hasCard) return false;
      if (statusFilter === 'expiring' && exp.state !== 'expiring') return false;
      if (statusFilter === 'expired' && exp.state !== 'expired') return false;
      if (!q) return true;
      return `${getFullName(emp)} ${emp.nickname} ${emp.squadId} ${emp.entity} ${emp.insurance.provider} ${emp.insurance.policyNumber} ${emp.insurance.memberId} ${emp.insurance.insuredName || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedEmployees, search, entityFilter, statusFilter]);

  const activeItem = useMemo(
    () => queue.find((item) => item.id === activeQueueId) || queue[0] || null,
    [queue, activeQueueId]
  );

  const updateQueueItem = (id: string, updater: (item: MappingDraftItem) => MappingDraftItem) => {
    setQueue((prev) => prev.map((it) => (it.id === id ? updater(it) : it)));
  };

  const processFiles = async (files: FileList | File[], presetEmployeeId?: string) => {
    const list = Array.from(files).filter((f) => {
      const lower = f.name.toLowerCase();
      return (
        f.type === 'application/pdf' ||
        f.type === 'image/jpeg' ||
        f.type === 'image/jpg' ||
        f.type === 'image/png' ||
        lower.endsWith('.pdf') ||
        lower.endsWith('.png') ||
        lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg')
      );
    });

    if (list.length === 0) {
      showToast('Please select PDF, JPG, JPEG, or PNG insurance card files.');
      return;
    }

    const newItems: MappingDraftItem[] = [];
    for (const file of list) {
      if (file.size > 8 * 1024 * 1024) {
        showToast(`${file.name} exceeds 8 MB limit and was skipped.`);
        continue;
      }
      const id = `ins-q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      let payload: { base64Data: string; dataUrl: string; mimeType: string };
      try {
        payload = await fileToBase64Payload(file);
      } catch {
        showToast(`Could not read ${file.name}.`);
        continue;
      }

      const targetEmp = presetEmployeeId
        ? employees.find((e) => e.id === presetEmployeeId) || null
        : null;

      newItems.push({
        id,
        fileName: file.name,
        mimeType: payload.mimeType || 'application/pdf',
        dataUrl: payload.dataUrl,
        scanning: true,
        saved: false,
        targetEmployeeId: targetEmp?.id || '',
        matchConfidence: targetEmp ? 'high' : 'none',
        matchReason: targetEmp
          ? `Selected ${getFullName(targetEmp)}`
          : 'Scanning card details…',
        draft: {
          ...(targetEmp ? targetEmp.insurance : emptyInsuranceDraft()),
          cardFileName: file.name,
          cardDataUrl: payload.dataUrl,
          cardMimeType: payload.mimeType || 'application/pdf',
          cardUploadedAt: new Date().toISOString(),
        },
      });

      // Kick off scan immediately
      void (async () => {
        try {
          const extracted = await scanInsuranceCardFile({
            fileName: file.name,
            mimeType: payload.mimeType || 'application/pdf',
            base64Data: payload.base64Data,
          });
          const match = targetEmp
            ? {
                employeeId: targetEmp.id,
                confidence: 'high' as const,
                reason: `Pre-selected ${getFullName(targetEmp)}`,
              }
            : matchEmployeeFromInsurance(mappableEmployees, extracted, file.name);

          const matchedEmp = match.employeeId
            ? employees.find((e) => e.id === match.employeeId) || null
            : null;

          updateQueueItem(id, (cur) => ({
            ...cur,
            scanning: false,
            targetEmployeeId: match.employeeId || cur.targetEmployeeId,
            matchConfidence: match.confidence,
            matchReason: match.reason,
            draft: {
              ...(matchedEmp ? matchedEmp.insurance : cur.draft),
              provider: extracted.provider || matchedEmp?.insurance.provider || cur.draft.provider,
              policyNumber:
                extracted.policyNumber ||
                matchedEmp?.insurance.policyNumber ||
                cur.draft.policyNumber,
              memberId: extracted.memberId || matchedEmp?.insurance.memberId || cur.draft.memberId,
              planType: extracted.planType || matchedEmp?.insurance.planType || cur.draft.planType,
              sumInsured:
                extracted.sumInsured > 0
                  ? extracted.sumInsured
                  : matchedEmp?.insurance.sumInsured || cur.draft.sumInsured,
              validFrom:
                extracted.validFrom || matchedEmp?.insurance.validFrom || cur.draft.validFrom,
              validTill:
                extracted.validTill || matchedEmp?.insurance.validTill || cur.draft.validTill,
              tpaContact:
                extracted.tpaContact || matchedEmp?.insurance.tpaContact || cur.draft.tpaContact,
              insuredName: extracted.insuredName || cur.draft.insuredName || '',
              age: extracted.age > 0 ? extracted.age : cur.draft.age,
              gender: extracted.gender || cur.draft.gender || '',
              supportEmail: extracted.supportEmail || cur.draft.supportEmail || '',
              cardFileName: file.name,
              cardDataUrl: payload.dataUrl,
              cardMimeType: payload.mimeType || 'application/pdf',
              cardUploadedAt: new Date().toISOString(),
            },
          }));
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unable to scan insurance card.';
          updateQueueItem(id, (cur) => ({
            ...cur,
            scanning: false,
            scanError: message,
            matchReason: targetEmp
              ? `Pre-selected ${getFullName(targetEmp)}`
              : 'Auto-scan failed — map manually below',
          }));
        }
      })();
    }

    if (newItems.length > 0) {
      setQueue((prev) => [...prev, ...newItems]);
      setActiveQueueId(newItems[0].id);
      setMapModalOpen(true);
    }
  };

  const handleLoadSampleCard = async () => {
    setLoadingSample(true);
    try {
      const res = await fetch(SAMPLE_GMC_CARD_PATH);
      if (!res.ok) throw new Error('Could not load sample PDF.');
      const blob = await res.blob();
      const file = new File([blob], 'sample-gmc-card.pdf', { type: 'application/pdf' });
      await processFiles([file]);
    } catch {
      showToast('Could not load the sample GMC card PDF.');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleOpenUploadModal = (presetEmployeeId?: string) => {
    if (presetEmployeeId) {
      const emp = employees.find((e) => e.id === presetEmployeeId);
      if (emp) {
        const existingId = `ins-edit-${emp.id}`;
        setQueue((prev) => {
          const already = prev.find((it) => it.id === existingId);
          if (already) return prev;
          return [
            {
              id: existingId,
              fileName: emp.insurance.cardFileName || '',
              mimeType: emp.insurance.cardMimeType || '',
              dataUrl: emp.insurance.cardDataUrl || '',
              scanning: false,
              saved: false,
              targetEmployeeId: emp.id,
              matchConfidence: 'high',
              matchReason: `Editing ${getFullName(emp)}`,
              draft: { ...emp.insurance },
            },
            ...prev,
          ];
        });
        setActiveQueueId(existingId);
      }
    }
    setMapModalOpen(true);
  };

  const handleSaveQueueItem = (item: MappingDraftItem) => {
    if (!item.targetEmployeeId) {
      showToast('Please select an employee before saving.');
      return;
    }
    const targetEmp = employees.find((e) => e.id === item.targetEmployeeId);
    if (!targetEmp) return;

    const finalInsurance: InsuranceDetails = {
      ...item.draft,
      cardFileName: item.fileName || item.draft.cardFileName,
      cardDataUrl: item.dataUrl || item.draft.cardDataUrl,
      cardMimeType: item.mimeType || item.draft.cardMimeType,
      cardUploadedAt: item.draft.cardUploadedAt || new Date().toISOString(),
    };

    onSaveInsurance(targetEmp.id, finalInsurance);
    updateQueueItem(item.id, (cur) => ({ ...cur, saved: true }));
    showToast(`Mapped & attached insurance card to ${getFullName(targetEmp)}`);

    const remaining = queue.find((q) => q.id !== item.id && !q.saved);
    if (remaining) {
      setActiveQueueId(remaining.id);
    }
  };

  const handleSaveAllMapped = () => {
    const ready = queue.filter((item) => !item.saved && !item.scanning && item.targetEmployeeId);
    if (ready.length === 0) {
      showToast('No ready mapped cards to save.');
      return;
    }
    for (const item of ready) {
      const targetEmp = employees.find((e) => e.id === item.targetEmployeeId);
      if (!targetEmp) continue;
      onSaveInsurance(targetEmp.id, {
        ...item.draft,
        cardFileName: item.fileName || item.draft.cardFileName,
        cardDataUrl: item.dataUrl || item.draft.cardDataUrl,
        cardMimeType: item.mimeType || item.draft.cardMimeType,
        cardUploadedAt: item.draft.cardUploadedAt || new Date().toISOString(),
      });
    }
    const readyIds = new Set(ready.map((r) => r.id));
    setQueue((prev) => prev.map((it) => (readyIds.has(it.id) ? { ...it, saved: true } : it)));
    showToast(`Saved ${ready.length} mapped insurance record${ready.length === 1 ? '' : 's'}`);
  };

  const handleExportCsv = () => {
    const headers = [
      'Squad ID',
      'Employee Name',
      'Entity',
      'Department',
      'Provider',
      'Plan Type',
      'Policy Number',
      'UHID / Member ID',
      'Insured Name (Card)',
      'Sum Insured (INR)',
      'Valid From',
      'Valid Till',
      'Expiry Status',
      'TPA / Support Contact',
      'Support Email',
      'Card Attached',
    ];
    const rows = filteredEmployees.map((emp) => {
      const exp = getInsuranceExpiryStatus(emp.insurance.validTill);
      return [
        emp.squadId,
        getFullName(emp),
        emp.entity,
        emp.department,
        emp.insurance.provider,
        emp.insurance.planType,
        emp.insurance.policyNumber,
        emp.insurance.memberId,
        emp.insurance.insuredName || '',
        emp.insurance.sumInsured || 0,
        emp.insurance.validFrom || '',
        emp.insurance.validTill || '',
        exp.label,
        emp.insurance.tpaContact || '',
        emp.insurance.supportEmail || '',
        emp.insurance.cardFileName ? emp.insurance.cardFileName : emp.insurance.cardDataUrl ? 'Yes' : 'No',
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csv = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
    downloadTextFile('Shreyas_Squad_Insurances.csv', csv, 'text/csv;charset=utf-8');
    showToast(`Exported ${filteredEmployees.length} insurance rows`);
  };

  const readyUnsavedCount = queue.filter((q) => !q.saved && !q.scanning && q.targetEmployeeId).length;
  const coveragePct = stats.total > 0 ? Math.round((stats.cardsAttached / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Benefits &amp; Coverage</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Insurances
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Upload group health e-cards (PDF or image) to auto-extract details, map employees, attach cards, and track coverage across the squad.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CustomizeFieldsButton scope="employee-insurance" />
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => handleOpenUploadModal()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload &amp; Map Card</span>
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13.5px] font-medium text-[#0c6b3a]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
          <p className="text-[12.5px] font-medium text-[#5f6368]">Total Squad Covered</p>
          <p className="mt-1.5 font-display text-[28px] font-semibold text-[#1f1f1f] tabular-nums">
            {stats.total}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368]">
            {scopeFilter === 'active' ? 'Active employees' : 'Active, interns & drafts'}
          </p>
        </div>

        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
          <p className="text-[12.5px] font-medium text-[#5f6368]">E-Cards Attached</p>
          <p className="mt-1.5 font-display text-[28px] font-semibold text-[#0b57d0] tabular-nums">
            {stats.cardsAttached}
            <span className="ml-1.5 text-[14px] font-normal text-[#5f6368]">
              ({coveragePct}%)
            </span>
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368] tabular-nums">
            {stats.missingCards} pending upload
          </p>
        </div>

        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
          <p className="text-[12.5px] font-medium text-[#5f6368]">Renewals Due (60d)</p>
          <p
            className={`mt-1.5 font-display text-[28px] font-semibold tabular-nums ${
              stats.expired > 0
                ? 'text-[#b3261e]'
                : stats.expiringSoon > 0
                ? 'text-[#9a6700]'
                : 'text-[#0c6b3a]'
            }`}
          >
            {stats.expiringSoon + stats.expired}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368] tabular-nums">
            {stats.expired} expired · {stats.expiringSoon} expiring soon
          </p>
        </div>

        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
          <p className="text-[12.5px] font-medium text-[#5f6368]">Total Sum Insured</p>
          <p className="mt-1.5 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            {formatINR(stats.totalSumInsured)}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368]">Combined policy cover</p>
        </div>
      </section>

      {/* Filters */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Search Directory</label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, Squad ID, UHID, Policy..."
                className="h-10 w-full rounded-xl border border-[#dce2ea] pl-9 pr-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Entity</label>
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
            >
              <option value="ALL">All Entities</option>
              {entities.map((ent) => (
                <option key={ent.id} value={ent.name}>
                  {ent.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Coverage Filter</label>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'ALL' | 'attached' | 'missing' | 'expiring' | 'expired'
                )
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
            >
              <option value="ALL">All Records ({stats.total})</option>
              <option value="attached">Card Uploaded ({stats.cardsAttached})</option>
              <option value="missing">Card Missing ({stats.missingCards})</option>
              <option value="expiring">Expiring in 60d ({stats.expiringSoon})</option>
              <option value="expired">Expired ({stats.expired})</option>
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Member Scope</label>
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as 'active' | 'all')}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
            >
              <option value="active">Active Squad Only</option>
              <option value="all">Include Drafts &amp; Exit Queue</option>
            </select>
          </div>
        </div>
      </section>

      {/* Employee Insurance Directory Table */}
      <section className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white">
        {filteredEmployees.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <ShieldCheck className="mx-auto h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
            <p className="mt-2 font-display text-[17px] font-medium text-[#1f1f1f]">
              No matching employee insurance records
            </p>
            <p className="mt-1 text-[13.5px] text-[#5f6368]">
              Try adjusting your filters or upload a new insurance card PDF above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1140px] border-collapse text-left text-[13px]">
              <thead className="bg-[#f8fafd] text-[12px] font-medium text-[#5f6368]">
                <tr className="border-b border-[#e5e8ec]">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-3 py-3">Entity</th>
                  <th className="px-3 py-3">Provider &amp; Plan</th>
                  <th className="px-3 py-3">UHID / Member ID</th>
                  <th className="px-3 py-3">Policy No.</th>
                  <th className="px-3 py-3 text-right">Sum Insured</th>
                  <th className="px-3 py-3">Valid Till</th>
                  <th className="px-3 py-3">Attachment</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {filteredEmployees.map((emp) => {
                  const ins = emp.insurance;
                  const exp = getInsuranceExpiryStatus(ins.validTill);
                  const hasCard = isSafeImageOrDocUrl(ins.cardDataUrl);
                  const shareMsg = buildInsuranceShareMessage(emp, ins);

                  return (
                    <tr key={emp.id} className="hover:bg-[#fafbfd] transition-colors">
                      <td className="px-4 py-3.5 align-middle">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(emp.id)}
                          className="text-left group"
                        >
                          <p className="font-medium text-[#1f1f1f] group-hover:text-[#0b57d0]">
                            {getFullName(emp)}
                          </p>
                          <p className="text-[12px] text-[#5f6368] tabular-nums">
                            {emp.squadId} · {emp.department}
                          </p>
                        </button>
                      </td>

                      <td className="px-3 py-3.5 align-middle text-[#444746]">
                        {emp.entity}
                      </td>

                      <td className="px-3 py-3.5 align-middle">
                        <p className="font-medium text-[#1f1f1f]">
                          {ins.provider || 'Not configured'}
                        </p>
                        <p className="text-[12px] text-[#5f6368]">
                          {ins.planType || '—'}
                          {ins.insuredName &&
                          ins.insuredName.toLowerCase() !== getFullName(emp).toLowerCase()
                            ? ` · Card: ${ins.insuredName}`
                            : ''}
                        </p>
                      </td>

                      <td className="px-3 py-3.5 align-middle font-mono text-[12px] text-[#1f1f1f] tabular-nums">
                        {ins.memberId || <span className="text-[#9aa0a6]">—</span>}
                      </td>

                      <td className="px-3 py-3.5 align-middle font-mono text-[12px] text-[#444746] tabular-nums">
                        {ins.policyNumber || <span className="text-[#9aa0a6]">—</span>}
                      </td>

                      <td className="px-3 py-3.5 text-right align-middle font-medium text-[#1f1f1f] tabular-nums">
                        {ins.sumInsured > 0 ? formatINR(ins.sumInsured) : '—'}
                      </td>

                      <td className="px-3 py-3.5 align-middle tabular-nums">
                        <p className="text-[#1f1f1f]">
                          {ins.validTill ? formatDate(ins.validTill) : '—'}
                        </p>
                        <p
                          className={`text-[11.5px] font-medium ${
                            exp.state === 'expired'
                              ? 'text-[#b3261e]'
                              : exp.state === 'expiring'
                              ? 'text-[#9a6700]'
                              : exp.state === 'active'
                              ? 'text-[#0c6b3a]'
                              : 'text-[#9aa0a6]'
                          }`}
                        >
                          {exp.label}
                        </p>
                      </td>

                      <td className="px-3 py-3.5 align-middle">
                        {hasCard ? (
                          <button
                            type="button"
                            onClick={() => setViewCardEmployee(emp)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0fe] px-2.5 py-1 text-[11.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {isPdfAttachment(ins.cardDataUrl, ins.cardFileName, ins.cardMimeType)
                                ? 'View PDF'
                                : 'View Card'}
                            </span>
                          </button>
                        ) : (
                          <span className="text-[12px] text-[#9aa0a6]">No card</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right align-middle">
                        <div className="flex items-center justify-end gap-1">
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => handleOpenUploadModal(emp.id)}
                              title="Upload / Edit insurance card"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <a
                            href={buildWhatsAppHref(emp.whatsapp || emp.phone, shareMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Share details on WhatsApp"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#137333] hover:bg-[#e6f4ea]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                          <a
                            href={buildMailtoHref(
                              emp.companyEmail || emp.email,
                              `Group Health Insurance Card — ${getFullName(emp)}`,
                              shareMsg
                            )}
                            title="Email insurance details"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#0b57d0] hover:bg-[#e8f0fe]"
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => onOpenProfile(emp.id)}
                            title="Open employee profile"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#1f1f1f]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Upload & Map Modal */}
      <AnimatePresence>
        {mapModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Upload and Map Insurance Card"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMapModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-[0_24px_64px_rgba(31,31,31,0.22)]"
            >
              {/* Modal Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-5 w-5 text-[#0b57d0]" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                      Upload &amp; Map Insurance Cards
                    </h2>
                    <p className="text-[12.5px] text-[#5f6368]">
                      Upload one or more PDF/image e-cards — fields are extracted automatically and matched to employees.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,image/jpeg,image/jpg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        void processFiles(
                          e.target.files,
                          activeItem && !activeItem.dataUrl ? activeItem.targetEmployeeId : undefined
                        );
                      }
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#0b57d0] bg-[#f4f8ff] px-3.5 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapModalOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                    aria-label="Close modal"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
                {/* Queue Sidebar (visible when multiple or any files added) */}
                {queue.length > 0 && (
                  <aside className="w-full shrink-0 border-b border-[#eceff3] bg-[#f8fafd] p-3 lg:w-60 lg:overflow-y-auto lg:border-b-0 lg:border-r">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#5f6368]">
                        Queue ({queue.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setQueue([]);
                          setActiveQueueId(null);
                        }}
                        className="text-[11.5px] text-[#5f6368] hover:text-[#b3261e]"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {queue.map((item) => {
                        const selected = activeItem?.id === item.id;
                        const mappedEmp = item.targetEmployeeId
                          ? employees.find((e) => e.id === item.targetEmployeeId) || null
                          : null;
                        return (
                          <div
                            key={item.id}
                            className={`group flex items-start gap-2 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                              selected
                                ? 'border-[#0b57d0] bg-white'
                                : 'border-transparent hover:border-[#dce2ea] hover:bg-white/70'
                            }`}
                            onClick={() => setActiveQueueId(item.id)}
                          >
                            <FileText
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                item.saved
                                  ? 'text-[#0c6b3a]'
                                  : item.scanError
                                  ? 'text-[#b3261e]'
                                  : 'text-[#0b57d0]'
                              }`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-medium text-[#1f1f1f]">
                                {item.fileName || (mappedEmp ? getFullName(mappedEmp) : 'Manual Record')}
                              </p>
                              <p className="truncate text-[11px] text-[#5f6368]">
                                {item.scanning
                                  ? 'Extracting fields…'
                                  : item.saved
                                  ? 'Saved & attached'
                                  : mappedEmp
                                  ? `→ ${getFullName(mappedEmp)}`
                                  : 'Unmapped'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setQueue((prev) => prev.filter((q) => q.id !== item.id));
                                if (activeQueueId === item.id) setActiveQueueId(null);
                              }}
                              className="opacity-0 group-hover:opacity-100 text-[#9aa0a6] hover:text-[#b3261e]"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </aside>
                )}

                {/* Active Item Workbench or Empty Dropzone */}
                {!activeItem ? (
                  <div className="flex flex-1 flex-col items-center justify-center p-8 sm:p-12">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        if (e.dataTransfer.files?.length) {
                          void processFiles(e.dataTransfer.files);
                        }
                      }}
                      className={`w-full max-w-lg rounded-[24px] border-2 border-dashed p-10 text-center transition-colors ${
                        isDragging
                          ? 'border-[#0b57d0] bg-[#f4f8ff]'
                          : 'border-[#cfd6df] bg-[#fafbfd]'
                      }`}
                    >
                      <Upload className="mx-auto h-10 w-10 text-[#0b57d0]" aria-hidden="true" />
                      <h3 className="mt-3 font-display text-[18px] font-medium text-[#1f1f1f]">
                        Drop Insurance E-Cards Here
                      </h3>
                      <p className="mt-1 text-[13.5px] text-[#5f6368]">
                        Supports PDF, JPG, JPEG, and PNG (up to 8 MB each). Upload multiple cards together to batch-map employees.
                      </p>
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                        >
                          <Upload className="h-4 w-4" aria-hidden="true" />
                          <span>Choose Card Files</span>
                        </button>
                        <button
                          type="button"
                          disabled={loadingSample}
                          onClick={() => void handleLoadSampleCard()}
                          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#0b57d0]" aria-hidden="true" />
                          <span>{loadingSample ? 'Loading…' : 'Try Sample GMC Card'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid flex-1 grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-12 lg:overflow-y-auto">
                    {/* Attachment Preview */}
                    <div className="space-y-3 lg:col-span-5">
                      <div className="relative overflow-hidden rounded-[18px] border border-[#e5e8ec] bg-[#f4f6fa]">
                        {activeItem.scanning && (
                          <div className="h-1 w-full overflow-hidden bg-[#d3e3fd]">
                            <div className="m3-progress-runner h-full w-1/2 bg-[#0b57d0]" />
                          </div>
                        )}
                        {isSafeImageOrDocUrl(activeItem.dataUrl) ? (
                          isPdfAttachment(
                            activeItem.dataUrl,
                            activeItem.fileName,
                            activeItem.mimeType
                          ) ? (
                            <iframe
                              src={activeItem.dataUrl}
                              title={`Preview of ${activeItem.fileName || 'Insurance Card PDF'}`}
                              className="h-[340px] w-full bg-white lg:h-[420px]"
                            />
                          ) : (
                            <img
                              src={activeItem.dataUrl}
                              alt={activeItem.fileName || 'Insurance card preview'}
                              className="max-h-[420px] w-full object-contain bg-white"
                            />
                          )
                        ) : (
                          <div className="flex h-64 flex-col items-center justify-center p-6 text-center">
                            <FileText className="h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
                            <p className="mt-2 text-[13.5px] font-medium text-[#444746]">
                              No card file attached yet
                            </p>
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#0b57d0] bg-white px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Upload &amp; Auto-Extract</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {activeItem.fileName && (
                        <p className="truncate text-[12px] text-[#5f6368]">
                          Attached file: <span className="font-medium text-[#1f1f1f]">{activeItem.fileName}</span>
                        </p>
                      )}
                    </div>

                    {/* Mapped Form */}
                    <div className="space-y-4 lg:col-span-7">
                      {activeItem.scanning && (
                        <div className="flex items-center gap-2 rounded-xl border border-[#c2d7fa] bg-[#f4f8ff] px-3.5 py-2.5 text-[13px] font-medium text-[#0b57d0]">
                          <Sparkles className="h-4 w-4 shrink-0 animate-pulse" aria-hidden="true" />
                          <span>Reading card with AI and autofilling fields…</span>
                        </div>
                      )}

                      {activeItem.scanError && (
                        <div className="flex items-start gap-2 rounded-xl border border-[#f4c7c3] bg-[#fef7f6] px-3.5 py-2.5 text-[12.5px] text-[#7c231c]">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b3261e]" aria-hidden="true" />
                          <span>{activeItem.scanError} You can still fill and attach this card manually below.</span>
                        </div>
                      )}

                      {activeItem.saved && (
                        <div className="flex items-center gap-2 rounded-xl border border-[#cdebd6] bg-[#f2fbf5] px-3.5 py-2.5 text-[13px] font-medium text-[#0c6b3a]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Saved and attached to employee profile.</span>
                        </div>
                      )}

                      {/* Target Employee Mapping */}
                      <div className="rounded-2xl border border-[#d6e2f5] bg-[#f4f8ff] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[12.5px] font-semibold text-[#1f1f1f]">
                            Map to Employee *
                          </label>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              activeItem.matchConfidence === 'high'
                                ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                                : activeItem.matchConfidence === 'medium'
                                ? 'bg-[#fef7e0] text-[#9a6700]'
                                : 'bg-white text-[#5f6368] border border-[#dce2ea]'
                            }`}
                          >
                            {activeItem.matchReason}
                          </span>
                        </div>
                        <select
                          value={activeItem.targetEmployeeId}
                          onChange={(e) => {
                            const empId = e.target.value;
                            const emp = employees.find((x) => x.id === empId);
                            updateQueueItem(activeItem.id, (cur) => ({
                              ...cur,
                              targetEmployeeId: empId,
                              saved: false,
                              matchConfidence: emp ? 'high' : 'none',
                              matchReason: emp ? `Selected ${getFullName(emp)}` : 'Select employee to map this card',
                              draft: {
                                ...cur.draft,
                                sumInsured: cur.draft.sumInsured || emp?.insurance.sumInsured || 0,
                                validFrom: cur.draft.validFrom || emp?.insurance.validFrom || '',
                              },
                            }));
                          }}
                          className="mt-2 h-10 w-full rounded-xl border border-[#c2d7fa] bg-white px-3 text-[13.5px] font-medium text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                        >
                          <option value="">— Select an employee —</option>
                          {mappableEmployees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {getFullName(emp)} ({emp.squadId} · {emp.entity})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Extracted Fields Grid */}
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">Provider</label>
                          <input
                            type="text"
                            value={activeItem.draft.provider}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, provider: e.target.value },
                              }))
                            }
                            placeholder="e.g. IndusInd General Insurance"
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">Plan / Card Type</label>
                          <input
                            type="text"
                            value={activeItem.draft.planType}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, planType: e.target.value },
                              }))
                            }
                            placeholder="e.g. HealthCare GMC"
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">UHID / Member ID</label>
                          <input
                            type="text"
                            value={activeItem.draft.memberId}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, memberId: e.target.value },
                              }))
                            }
                            placeholder="e.g. DEMO-POLICY-001"
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">Policy Number</label>
                          <input
                            type="text"
                            value={activeItem.draft.policyNumber}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, policyNumber: e.target.value },
                              }))
                            }
                            placeholder="e.g. 180132628430000015"
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">Name on Card</label>
                          <input
                            type="text"
                            value={activeItem.draft.insuredName || ''}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, insuredName: e.target.value },
                              }))
                            }
                            placeholder="e.g. PAPANI JHANSI"
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[12px] font-medium text-[#5f6368]">Age</label>
                            <input
                              type="number"
                              min={0}
                              value={activeItem.draft.age ?? ''}
                              onChange={(e) =>
                                updateQueueItem(activeItem.id, (cur) => ({
                                  ...cur,
                                  saved: false,
                                  draft: {
                                    ...cur.draft,
                                    age: e.target.value ? Number(e.target.value) : undefined,
                                  },
                                }))
                              }
                              className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                            />
                          </div>
                          <div>
                            <label className="text-[12px] font-medium text-[#5f6368]">Gender</label>
                            <input
                              type="text"
                              value={activeItem.draft.gender || ''}
                              onChange={(e) =>
                                updateQueueItem(activeItem.id, (cur) => ({
                                  ...cur,
                                  saved: false,
                                  draft: { ...cur.draft, gender: e.target.value },
                                }))
                              }
                              placeholder="Female / Male"
                              className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">Sum Insured (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={activeItem.draft.sumInsured}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, sumInsured: Number(e.target.value) || 0 },
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">TPA / Helpline Contact</label>
                          <input
                            type="text"
                            value={activeItem.draft.tpaContact}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, tpaContact: e.target.value },
                              }))
                            }
                            placeholder="Phone or email"
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">Valid From</label>
                          <input
                            type="date"
                            value={activeItem.draft.validFrom}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, validFrom: e.target.value },
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                          />
                        </div>

                        <div>
                          <label className="text-[12px] font-medium text-[#5f6368]">Valid Till</label>
                          <input
                            type="date"
                            value={activeItem.draft.validTill}
                            onChange={(e) =>
                              updateQueueItem(activeItem.id, (cur) => ({
                                ...cur,
                                saved: false,
                                draft: { ...cur.draft, validTill: e.target.value },
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eceff3] bg-[#fafbfd] px-6 py-3.5">
                <p className="text-[12.5px] text-[#5f6368]">
                  {queue.length > 0
                    ? `${queue.filter((q) => q.saved).length} of ${queue.length} saved`
                    : 'PDF, JPG, JPEG, and PNG supported'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMapModalOpen(false)}
                    className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#e8edf3]"
                  >
                    Close
                  </button>
                  {readyUnsavedCount > 1 && (
                    <button
                      type="button"
                      onClick={handleSaveAllMapped}
                      className="h-9 rounded-full border border-[#0b57d0] bg-white px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                    >
                      Save All Mapped ({readyUnsavedCount})
                    </button>
                  )}
                  {activeItem && (
                    <button
                      type="button"
                      disabled={activeItem.scanning || !activeItem.targetEmployeeId}
                      onClick={() => handleSaveQueueItem(activeItem)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{activeItem.saved ? 'Update & Re-Save' : 'Save & Attach Card'}</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* View Insurance Card Modal */}
      <AnimatePresence>
        {viewCardEmployee && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="View Insurance Card"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewCardEmployee(null)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_24px_64px_rgba(31,31,31,0.22)]"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-5 py-3.5">
                <div>
                  <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                    Insurance E-Card · {getFullName(viewCardEmployee)}
                  </h2>
                  <p className="text-[12.5px] text-[#5f6368] tabular-nums">
                    {viewCardEmployee.squadId} · {viewCardEmployee.insurance.provider} · UHID{' '}
                    {viewCardEmployee.insurance.memberId || '—'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewCardEmployee(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  aria-label="Close card preview"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto bg-[#f4f6fa] p-4 sm:p-5">
                {isSafeImageOrDocUrl(viewCardEmployee.insurance.cardDataUrl) &&
                  (isPdfAttachment(
                    viewCardEmployee.insurance.cardDataUrl,
                    viewCardEmployee.insurance.cardFileName,
                    viewCardEmployee.insurance.cardMimeType
                  ) ? (
                    <iframe
                      src={viewCardEmployee.insurance.cardDataUrl}
                      title="Insurance PDF"
                      className="h-[520px] w-full rounded-xl border border-[#e5e8ec] bg-white"
                    />
                  ) : (
                    <img
                      src={viewCardEmployee.insurance.cardDataUrl}
                      alt="Employee Insurance Card"
                      className="mx-auto max-h-[520px] rounded-xl border border-[#e5e8ec] bg-white object-contain"
                    />
                  ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eceff3] bg-white px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildWhatsAppHref(
                      viewCardEmployee.whatsapp || viewCardEmployee.phone,
                      buildInsuranceShareMessage(viewCardEmployee, viewCardEmployee.insurance)
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e6f4ea] px-4 text-[13px] font-medium text-[#137333] hover:bg-[#d2ebd9]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={buildMailtoHref(
                      viewCardEmployee.companyEmail || viewCardEmployee.email,
                      `Insurance Card — ${getFullName(viewCardEmployee)}`,
                      buildInsuranceShareMessage(viewCardEmployee, viewCardEmployee.insurance)
                    )}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>Email</span>
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  {isSafeImageOrDocUrl(viewCardEmployee.insurance.cardDataUrl) && (
                    <a
                      href={viewCardEmployee.insurance.cardDataUrl}
                      download={viewCardEmployee.insurance.cardFileName || `${viewCardEmployee.squadId}_Insurance_Card`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Download Card</span>
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
