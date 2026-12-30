import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileBadge2,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  IdCard,
  Image as ImageIcon,
  Landmark,
  ReceiptText,
  Search,
  ShieldCheck,
  Upload,
  UserSquare2,
  X,
} from 'lucide-react';
import type {
  Employee,
  EmployeeDocument,
  EntityRecord,
  PayslipRecord,
} from '../types/employee';
import { formatDate, formatINR, getFullName, readFileAsDataUrl } from '../utils/hrms';
import { isPdfAttachment } from '../utils/insuranceUtils';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import { CustomizeFieldsButton } from './CustomFieldsSection';

interface MediaManagerViewProps {
  employees: Employee[];
  entities: EntityRecord[];
  onOpenProfile: (employeeId: string) => void;
  onUploadDocument?: (
    employeeId: string,
    doc: Omit<EmployeeDocument, 'id' | 'uploadedAt'>
  ) => void;
}

type FolderId =
  | 'aadhar'
  | 'pan'
  | 'bank'
  | 'insurance'
  | 'payslips'
  | 'regular-photos'
  | 'passport-photos'
  | 'offer-letters'
  | 'exit-letters'
  | 'other-docs';

interface MediaItem {
  id: string;
  folderId: FolderId;
  employeeId: string;
  employeeName: string;
  squadId: string;
  entity: string;
  title: string;
  subtitle: string;
  refNumber: string;
  fileName?: string;
  fileUrl?: string;
  fileType?: string;
  date?: string;
  bankDetails?: {
    accountHolder: string;
    accountNumber: string;
    ifscCode: string;
    branch: string;
    upiId: string;
    aadhar: string;
    pan: string;
  };
  payslip?: PayslipRecord;
}

const FOLDERS: Array<{
  id: FolderId;
  label: string;
  description: string;
  icon: typeof Folder;
  accent: string;
  bg: string;
}> = [
  {
    id: 'aadhar',
    label: 'Aadhar Cards',
    description: 'KYC Aadhar numbers & uploaded scans',
    icon: IdCard,
    accent: 'text-[#0b57d0]',
    bg: 'bg-[#e8f0fe]',
  },
  {
    id: 'pan',
    label: 'PAN Cards',
    description: 'PAN card records & verification PDFs',
    icon: CreditCard,
    accent: 'text-[#7627bb]',
    bg: 'bg-[#f3e8fd]',
  },
  {
    id: 'bank',
    label: 'Bank Details',
    description: 'Accounts, IFSC, UPI & advance proofs',
    icon: Landmark,
    accent: 'text-[#0c6b3a]',
    bg: 'bg-[#e6f4ea]',
  },
  {
    id: 'insurance',
    label: 'Insurance Cards',
    description: 'Group health e-cards & UHID numbers',
    icon: ShieldCheck,
    accent: 'text-[#007b83]',
    bg: 'bg-[#e4f7fb]',
  },
  {
    id: 'payslips',
    label: 'Payslips',
    description: 'Generated monthly payslips across entities',
    icon: ReceiptText,
    accent: 'text-[#c5221f]',
    bg: 'bg-[#fce8e6]',
  },
  {
    id: 'regular-photos',
    label: 'Regular Photos',
    description: 'Team display & casual profile photos',
    icon: ImageIcon,
    accent: 'text-[#e37400]',
    bg: 'bg-[#fef7e0]',
  },
  {
    id: 'passport-photos',
    label: 'Passport Photos',
    description: 'Formal ID & passport-size photos',
    icon: UserSquare2,
    accent: 'text-[#185abc]',
    bg: 'bg-[#e8f0fe]',
  },
  {
    id: 'offer-letters',
    label: 'Offer Letters',
    description: 'Signed & issued offer letters',
    icon: FileBadge2,
    accent: 'text-[#137333]',
    bg: 'bg-[#e6f4ea]',
  },
  {
    id: 'exit-letters',
    label: 'Exit & Termination',
    description: 'Resignation, relieving & termination files',
    icon: FileSpreadsheet,
    accent: 'text-[#a50e0e]',
    bg: 'bg-[#fce8e6]',
  },
  {
    id: 'other-docs',
    label: 'Qualification & Other',
    description: 'Degrees, certificates & misc uploads',
    icon: FileText,
    accent: 'text-[#444746]',
    bg: 'bg-[#f1f3f4]',
  },
];

function isImageAttachment(fileUrl?: string, fileName?: string, fileType?: string): boolean {
  if (!isSafeImageOrDocUrl(fileUrl)) return false;
  if (isPdfAttachment(fileUrl, fileName, fileType)) return false;
  const lt = (fileType || '').toLowerCase();
  const ln = (fileName || '').toLowerCase();
  if (lt.startsWith('image/') || fileUrl!.startsWith('data:image/')) return true;
  if (/\.(png|jpe?g|webp|gif|bmp|svg)(\?|#|$)/i.test(ln)) return true;
  if (fileUrl!.startsWith('https://') || fileUrl!.startsWith('http://') || fileUrl!.startsWith('/')) {
    return !/\.(docx?|xlsx?|pptx?|zip|csv|txt)(\?|#|$)/i.test(ln);
  }
  return false;
}

export function MediaManagerView({
  employees,
  entities,
  onOpenProfile,
  onUploadDocument,
}: MediaManagerViewProps) {
  const [activeFolderId, setActiveFolderId] = useState<FolderId | null>(null);
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [uploadingScan, setUploadingScan] = useState(false);

  const allItems = useMemo<MediaItem[]>(() => {
    const items: MediaItem[] = [];

    for (const emp of employees) {
      const empName = getFullName(emp);

      // Profile DP -> Regular Photos
      if (isSafeImageOrDocUrl(emp.dpDataUrl)) {
        items.push({
          id: `dp-${emp.id}`,
          folderId: 'regular-photos',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: `${empName} — Profile Photo`,
          subtitle: emp.designation,
          refNumber: emp.squadId,
          fileName: `${emp.squadId}_profile_photo.jpg`,
          fileUrl: emp.dpDataUrl,
          fileType: 'image/jpeg',
          date: emp.joiningDate,
        });
      }

      // Aadhar record — prefer a doc that actually has an uploaded file scan
      const aadharCandidates = emp.documents.filter(
        (d) => d.category === 'Aadhar Card' || /aadha?r/i.test(d.name) || /aadha?r/i.test(d.fileName)
      );
      const aadharDoc =
        aadharCandidates.find((d) => isSafeImageOrDocUrl(d.fileDataUrl)) || aadharCandidates[0];
      if (emp.aadharNumber || aadharDoc) {
        items.push({
          id: `aadhar-${emp.id}`,
          folderId: 'aadhar',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: aadharDoc?.name || `${empName} — Aadhar Card`,
          subtitle: emp.aadharNumber
            ? `Aadhar: ${emp.aadharNumber}`
            : aadharDoc?.docNumber
              ? `Aadhar: ${aadharDoc.docNumber}`
              : 'Uploaded scan',
          refNumber: emp.aadharNumber || aadharDoc?.docNumber || '',
          fileName: aadharDoc?.fileName,
          fileUrl: aadharDoc?.fileDataUrl,
          fileType: aadharDoc?.fileType,
          date: aadharDoc?.uploadedAt,
        });
      }

      // PAN record — prefer a doc that actually has an uploaded file scan
      const panCandidates = emp.documents.filter(
        (d) => d.category === 'PAN Card' || /\bpan\b/i.test(d.name) || /\bpan\b/i.test(d.fileName)
      );
      const panDoc =
        panCandidates.find((d) => isSafeImageOrDocUrl(d.fileDataUrl)) || panCandidates[0];
      if (emp.panNumber || panDoc) {
        items.push({
          id: `pan-${emp.id}`,
          folderId: 'pan',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: panDoc?.name || `${empName} — PAN Card`,
          subtitle: emp.panNumber
            ? `PAN: ${emp.panNumber}`
            : panDoc?.docNumber
              ? `PAN: ${panDoc.docNumber}`
              : 'Uploaded scan',
          refNumber: emp.panNumber || panDoc?.docNumber || '',
          fileName: panDoc?.fileName,
          fileUrl: panDoc?.fileDataUrl,
          fileType: panDoc?.fileType,
          date: panDoc?.uploadedAt,
        });
      }

      // Bank details
      if (emp.accountNumber || emp.ifscCode || emp.upiId) {
        items.push({
          id: `bank-${emp.id}`,
          folderId: 'bank',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: `${empName} — Bank Account`,
          subtitle: `${emp.bankBranch || 'Bank'} · IFSC ${emp.ifscCode || '—'}`,
          refNumber: emp.accountNumber || emp.upiId || '',
          bankDetails: {
            accountHolder: emp.accountHolderName || empName,
            accountNumber: emp.accountNumber || '—',
            ifscCode: emp.ifscCode || '—',
            branch: emp.bankBranch || '—',
            upiId: emp.upiId || '—',
            aadhar: emp.aadharNumber || '—',
            pan: emp.panNumber || '—',
          },
        });
      }

      // Salary advance proofs inside Bank Details folder
      for (const adv of emp.salaryAdvances) {
        if (isSafeImageOrDocUrl(adv.proofDataUrl)) {
          items.push({
            id: `adv-${adv.id}`,
            folderId: 'bank',
            employeeId: emp.id,
            employeeName: empName,
            squadId: emp.squadId,
            entity: emp.entity,
            title: `${empName} — Advance Proof (${formatINR(adv.amount)})`,
            subtitle: adv.transactionDetails || 'Salary advance transfer proof',
            refNumber: adv.transactionDetails || '',
            fileName: adv.proofFileName,
            fileUrl: adv.proofDataUrl,
            date: adv.dateTime,
          });
        }
      }

      // Insurance card
      if (emp.insurance.cardDataUrl || emp.insurance.memberId || emp.insurance.policyNumber) {
        items.push({
          id: `ins-${emp.id}`,
          folderId: 'insurance',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: emp.insurance.cardFileName || `${empName} — Insurance Card`,
          subtitle: `${emp.insurance.provider || 'Health Policy'} · UHID ${emp.insurance.memberId || '—'}`,
          refNumber: emp.insurance.memberId || emp.insurance.policyNumber || '',
          fileName: emp.insurance.cardFileName,
          fileUrl: emp.insurance.cardDataUrl,
          fileType: emp.insurance.cardMimeType,
          date: emp.insurance.cardUploadedAt || emp.insurance.validTill,
        });
      }

      // Payslips
      for (const ps of emp.payslips) {
        items.push({
          id: `ps-${ps.id}`,
          folderId: 'payslips',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: ps.entityName || emp.entity,
          title: `${empName} — ${ps.month}`,
          subtitle: `Net ${formatINR(ps.netSalary)} · ${ps.status}`,
          refNumber: ps.transactionId || ps.month,
          date: ps.payDate || ps.generatedAt,
          payslip: ps,
        });
      }

      // Offer letter directly on employee
      if (isSafeImageOrDocUrl(emp.offerLetterDataUrl)) {
        items.push({
          id: `offer-direct-${emp.id}`,
          folderId: 'offer-letters',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: emp.offerLetterFileName || `${empName} — Offer Letter`,
          subtitle: `${emp.designation} · ${emp.joiningDate || 'Offer'}`,
          refNumber: emp.squadId,
          fileName: emp.offerLetterFileName,
          fileUrl: emp.offerLetterDataUrl,
          date: emp.joiningDate,
        });
      }

      // Exit letter directly on employee
      if (isSafeImageOrDocUrl(emp.exitLetterDataUrl)) {
        items.push({
          id: `exit-direct-${emp.id}`,
          folderId: 'exit-letters',
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: emp.exitLetterFileName || `${empName} — Exit Letter`,
          subtitle: emp.exitTargetStatus || 'Exit Document',
          refNumber: emp.squadId,
          fileName: emp.exitLetterFileName,
          fileUrl: emp.exitLetterDataUrl,
          date: emp.exitDate || emp.exitDecisionDate,
        });
      }

      // Documents array (avoid duplicating Aadhar/PAN already added if same id)
      for (const doc of emp.documents) {
        if (aadharDoc?.id === doc.id) continue;
        if (panDoc?.id === doc.id) continue;

        let folderId: FolderId = 'other-docs';
        if (doc.category === 'Aadhar Card' || /aadha?r/i.test(doc.name)) folderId = 'aadhar';
        else if (doc.category === 'PAN Card' || /\bpan\b/i.test(doc.name)) folderId = 'pan';
        else if (doc.category === 'Regular Photo') folderId = 'regular-photos';
        else if (doc.category === 'Passport Photo') folderId = 'passport-photos';
        else if (doc.category === 'Offer Letter') folderId = 'offer-letters';
        else if (doc.category === 'Resignation Letter' || doc.category === 'Termination Letter') {
          folderId = 'exit-letters';
        }

        items.push({
          id: `doc-${doc.id}`,
          folderId,
          employeeId: emp.id,
          employeeName: empName,
          squadId: emp.squadId,
          entity: emp.entity,
          title: doc.name,
          subtitle: doc.docNumber ? `Doc No: ${doc.docNumber}` : doc.category,
          refNumber: doc.docNumber || '',
          fileName: doc.fileName,
          fileUrl: doc.fileDataUrl,
          fileType: doc.fileType,
          date: doc.uploadedAt,
        });
      }
    }

    return items;
  }, [employees]);

  const entityScopedItems = useMemo(() => {
    if (entityFilter === 'ALL') return allItems;
    return allItems.filter((it) => it.entity.toLowerCase() === entityFilter.toLowerCase());
  }, [allItems, entityFilter]);

  const folderCounts = useMemo(() => {
    const map: Record<string, { total: number; files: number }> = {};
    for (const f of FOLDERS) map[f.id] = { total: 0, files: 0 };
    for (const it of entityScopedItems) {
      map[it.folderId].total += 1;
      if (isSafeImageOrDocUrl(it.fileUrl)) map[it.folderId].files += 1;
    }
    return map;
  }, [entityScopedItems]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entityScopedItems.filter((it) => {
      if (activeFolderId && it.folderId !== activeFolderId) return false;
      if (!activeFolderId && !q) return false;
      if (!q) return true;
      return `${it.title} ${it.subtitle} ${it.employeeName} ${it.squadId} ${it.entity} ${it.refNumber} ${it.fileName || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [entityScopedItems, activeFolderId, search]);

  const activeFolder = FOLDERS.find((f) => f.id === activeFolderId) || null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Central Document Vault</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Media Manager
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Browse and search Aadhar cards, PAN cards, bank details, insurance e-cards, payslips, photos, and letters across every employee in one organized folder view.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-[13px] text-[#5f6368] tabular-nums">
            <strong className="text-[#1f1f1f]">{entityScopedItems.length}</strong> total records indexed
          </div>
          <CustomizeFieldsButton scope="media" />
        </div>
      </div>

      {/* Search & Entity Filter Bar */}
      <section className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-white p-4 sm:flex-row sm:items-center">
        {activeFolder && (
          <button
            type="button"
            onClick={() => setActiveFolderId(null)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-[#f8fafd] px-4 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#e8f0fe] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All Folders</span>
          </button>
        )}

        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeFolder
                ? `Search inside ${activeFolder.label} (name, ID, number)...`
                : 'Global office search across all folders (name, Squad ID, Aadhar, PAN, UHID, Account)...'
            }
            className="h-10 w-full rounded-xl border border-[#dce2ea] pl-9 pr-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
          />
        </div>

        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="h-10 rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0] shrink-0"
        >
          <option value="ALL">All Entities</option>
          {entities.map((ent) => (
            <option key={ent.id} value={ent.name}>
              {ent.name}
            </option>
          ))}
        </select>
      </section>

      {/* Folder Grid (shown when no folder opened and no global search query) */}
      {!activeFolder && !search.trim() && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {FOLDERS.map((folder) => {
            const Icon = folder.icon;
            const c = folderCounts[folder.id] || { total: 0, files: 0 };
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setActiveFolderId(folder.id)}
                className="group flex flex-col rounded-[20px] border border-[#e5e8ec] bg-white p-5 text-left transition-all hover:border-[#0b57d0] hover:shadow-[0_6px_20px_rgba(11,87,208,0.08)]"
              >
                <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${folder.bg} ${folder.accent}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-[15.5px] font-semibold text-[#1f1f1f] group-hover:text-[#0b57d0]">
                  {folder.label}
                </h3>
                <p className="mt-0.5 text-[12px] text-[#5f6368] line-clamp-2">
                  {folder.description}
                </p>
                <div className="mt-auto pt-4 flex items-center justify-between text-[12px] text-[#5f6368] tabular-nums">
                  <span className="font-semibold text-[#1f1f1f]">{c.total} items</span>
                  {c.files > 0 && <span className="text-[#0c6b3a]">{c.files} files</span>}
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Folder / Search Results */}
      {(activeFolder || search.trim()) && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderOpen className="h-5 w-5 text-[#0b57d0]" aria-hidden="true" />
              <h2 className="font-display text-[18px] font-semibold text-[#1f1f1f]">
                {activeFolder ? activeFolder.label : `Search results for "${search.trim()}"`}
              </h2>
              <span className="text-[13px] text-[#5f6368] tabular-nums">
                ({visibleItems.length})
              </span>
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
              <Folder className="mx-auto h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
              <p className="mt-2 font-display text-[16px] font-medium text-[#1f1f1f]">
                No items found
              </p>
              <p className="mt-1 text-[13px] text-[#5f6368]">
                Try a different search query or upload files from employee profiles or the Insurances tab.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((item) => {
                const hasFile = isSafeImageOrDocUrl(item.fileUrl);
                const isPdf = hasFile && isPdfAttachment(item.fileUrl, item.fileName, item.fileType);
                const isImg = hasFile && isImageAttachment(item.fileUrl, item.fileName, item.fileType);
                return (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-[18px] border border-[#e5e8ec] bg-white hover:border-[#cfd6df] transition-colors"
                  >
                    {/* Clickable thumbnail header for image files */}
                    {isImg ? (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="group relative h-40 w-full overflow-hidden border-b border-[#eceff3] bg-[#f4f6fa] text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0b57d0]"
                        aria-label={`View ${item.title}`}
                      >
                        <img
                          src={item.fileUrl}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#1f1f1f]/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm opacity-90 group-hover:opacity-100">
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>Preview</span>
                        </span>
                      </button>
                    ) : null}

                    <div className="flex flex-1 flex-col p-4">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="text-left group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b57d0] rounded-lg"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[14px] text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors">
                              {item.title}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-[#5f6368] tabular-nums">
                              {item.employeeName} · {item.squadId}
                            </p>
                          </div>
                          {isPdf && (
                            <span className="shrink-0 rounded bg-[#fce8e6] px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-[#b3261e]">
                              PDF
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-[12.5px] text-[#444746] tabular-nums">
                          {item.subtitle}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#5f6368]">
                          {item.entity}
                          {item.date ? ` · ${formatDate(item.date.slice(0, 10))}` : ''}
                        </p>
                      </button>

                      <div className="mt-auto pt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f3f4]">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-[#e8f0fe] px-3 text-[12px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>View</span>
                          </button>
                          {hasFile && (
                            <a
                              href={item.fileUrl}
                              download={item.fileName || item.title}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#dce2ea] text-[#444746] hover:bg-[#f0f4f9]"
                              title="Download file"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenProfile(item.employeeId)}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f6368] hover:text-[#0b57d0]"
                        >
                          <span>Profile</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Preview Modal */}
      <AnimatePresence>
        {previewItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewItem(null)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_24px_64px_rgba(31,31,31,0.22)]"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-5 py-3.5">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-[17px] font-medium text-[#1f1f1f]">
                    {previewItem.title}
                  </h2>
                  <p className="text-[12.5px] text-[#5f6368] tabular-nums">
                    {previewItem.employeeName} ({previewItem.squadId}) · {previewItem.entity}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto bg-[#f4f6fa] p-5">
                {isSafeImageOrDocUrl(previewItem.fileUrl) ? (
                  isPdfAttachment(previewItem.fileUrl, previewItem.fileName, previewItem.fileType) ? (
                    <iframe
                      src={previewItem.fileUrl}
                      title={previewItem.title}
                      className="h-[72vh] w-full rounded-xl border border-[#e5e8ec] bg-white"
                    />
                  ) : isImageAttachment(previewItem.fileUrl, previewItem.fileName, previewItem.fileType) ? (
                    <img
                      src={previewItem.fileUrl}
                      alt={previewItem.title}
                      className="mx-auto max-h-[72vh] w-auto rounded-xl border border-[#e5e8ec] bg-white object-contain"
                    />
                  ) : (
                    <div className="mx-auto max-w-md rounded-2xl border border-[#e5e8ec] bg-white p-8 text-center">
                      <FileText className="mx-auto h-10 w-10 text-[#0b57d0]" aria-hidden="true" />
                      <p className="mt-2 font-medium text-[#1f1f1f]">{previewItem.fileName || previewItem.title}</p>
                      <p className="mt-1 text-[13px] text-[#5f6368]">
                        This file type cannot be previewed inline. Use Download File below to open it.
                      </p>
                    </div>
                  )
                ) : previewItem.bankDetails ? (
                  <dl className="mx-auto max-w-md space-y-3 rounded-2xl border border-[#e5e8ec] bg-white p-6 text-[13.5px]">
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#5f6368]">Account Holder</dt>
                      <dd className="font-semibold text-[#1f1f1f]">{previewItem.bankDetails.accountHolder}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#5f6368]">Account Number</dt>
                      <dd className="font-mono font-semibold text-[#1f1f1f] tabular-nums">{previewItem.bankDetails.accountNumber}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#5f6368]">IFSC Code</dt>
                      <dd className="font-mono font-semibold text-[#1f1f1f]">{previewItem.bankDetails.ifscCode}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#5f6368]">Branch</dt>
                      <dd className="text-[#1f1f1f]">{previewItem.bankDetails.branch}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#5f6368]">UPI ID</dt>
                      <dd className="font-mono text-[#1f1f1f]">{previewItem.bankDetails.upiId}</dd>
                    </div>
                    <div className="border-t border-[#eceff3] pt-3 flex justify-between gap-4">
                      <dt className="text-[#5f6368]">Aadhar Number</dt>
                      <dd className="font-mono text-[#1f1f1f] tabular-nums">{previewItem.bankDetails.aadhar}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#5f6368]">PAN Number</dt>
                      <dd className="font-mono text-[#1f1f1f]">{previewItem.bankDetails.pan}</dd>
                    </div>
                  </dl>
                ) : previewItem.payslip ? (
                  <dl className="mx-auto max-w-md space-y-2.5 rounded-2xl border border-[#e5e8ec] bg-white p-6 text-[13.5px]">
                    <div className="flex justify-between">
                      <dt className="text-[#5f6368]">Month</dt>
                      <dd className="font-semibold text-[#1f1f1f]">{previewItem.payslip.month}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#5f6368]">Gross Earnings</dt>
                      <dd className="tabular-nums">{formatINR(previewItem.payslip.grossSalary)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#5f6368]">Total Deductions</dt>
                      <dd className="text-[#b3261e] tabular-nums">{formatINR(previewItem.payslip.totalDeductions)}</dd>
                    </div>
                    <div className="border-t border-[#eceff3] pt-2.5 flex justify-between">
                      <dt className="font-semibold text-[#1f1f1f]">Net Payable</dt>
                      <dd className="font-display text-[17px] font-bold text-[#0b57d0] tabular-nums">
                        {formatINR(previewItem.payslip.netSalary)}
                      </dd>
                    </div>
                    {previewItem.payslip.transactionId && (
                      <div className="flex justify-between pt-1">
                        <dt className="text-[#5f6368]">UTR / Ref</dt>
                        <dd className="font-mono text-[12.5px]">{previewItem.payslip.transactionId}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <div className="mx-auto max-w-md rounded-2xl border border-[#e5e8ec] bg-white p-8 text-center">
                    <FileText className="mx-auto h-10 w-10 text-[#9aa0a6]" aria-hidden="true" />
                    <p className="mt-2 font-medium text-[#1f1f1f]">{previewItem.subtitle}</p>
                    <p className="mt-1 text-[13px] text-[#5f6368]">
                      No file scan has been uploaded for this record yet. Upload the scan below to preview and download it anytime.
                    </p>
                    {onUploadDocument && (
                      <label className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]">
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>{uploadingScan ? 'Uploading...' : 'Upload Scan'}</span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          disabled={uploadingScan}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file || !previewItem) return;
                            setUploadingScan(true);
                            try {
                              const dataUrl = await readFileAsDataUrl(file);
                              const category: EmployeeDocument['category'] =
                                previewItem.folderId === 'aadhar'
                                  ? 'Aadhar Card'
                                  : previewItem.folderId === 'pan'
                                    ? 'PAN Card'
                                    : previewItem.folderId === 'passport-photos'
                                      ? 'Passport Photo'
                                      : previewItem.folderId === 'regular-photos'
                                        ? 'Regular Photo'
                                        : previewItem.folderId === 'offer-letters'
                                          ? 'Offer Letter'
                                          : 'Other';
                              const fileType =
                                file.type ||
                                (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/jpeg');
                              onUploadDocument(previewItem.employeeId, {
                                name: previewItem.title,
                                docNumber: previewItem.refNumber,
                                category,
                                fileName: file.name,
                                fileType,
                                fileDataUrl: dataUrl,
                              });
                              setPreviewItem({
                                ...previewItem,
                                fileName: file.name,
                                fileType,
                                fileUrl: dataUrl,
                                date: new Date().toISOString(),
                              });
                            } finally {
                              setUploadingScan(false);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eceff3] bg-white px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => {
                    const id = previewItem.employeeId;
                    setPreviewItem(null);
                    onOpenProfile(id);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-4 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Employee Profile</span>
                </button>
                <div className="flex items-center gap-2">
                  {onUploadDocument &&
                    (previewItem.folderId === 'aadhar' || previewItem.folderId === 'pan') &&
                    isSafeImageOrDocUrl(previewItem.fileUrl) && (
                      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Replace Scan</span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file || !previewItem) return;
                            const dataUrl = await readFileAsDataUrl(file);
                            const category: EmployeeDocument['category'] =
                              previewItem.folderId === 'aadhar' ? 'Aadhar Card' : 'PAN Card';
                            const fileType =
                              file.type ||
                              (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/jpeg');
                            onUploadDocument(previewItem.employeeId, {
                              name: previewItem.title,
                              docNumber: previewItem.refNumber,
                              category,
                              fileName: file.name,
                              fileType,
                              fileDataUrl: dataUrl,
                            });
                            setPreviewItem({
                              ...previewItem,
                              fileName: file.name,
                              fileType,
                              fileUrl: dataUrl,
                              date: new Date().toISOString(),
                            });
                          }}
                        />
                      </label>
                    )}
                  {isSafeImageOrDocUrl(previewItem.fileUrl) && (
                    <a
                      href={previewItem.fileUrl}
                      download={previewItem.fileName || previewItem.title}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Download File</span>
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
