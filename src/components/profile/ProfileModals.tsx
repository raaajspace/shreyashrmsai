import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Mail, MessageCircle, Printer, X } from 'lucide-react';
import type {
  Employee,
  EmployeeDocument,
  EntityRecord,
  PayslipRecord,
  PayslipTemplateConfig,
} from '../../types/employee';
import {
  buildMailtoHref,
  buildWhatsAppHref,
  calculateSalaryBreakdown,
  downloadTextFile,
  escapeCsvCell,
  formatDate,
  formatINR,
  getFullName,
  getMonthlyAdvanceDeduction,
} from '../../utils/hrms';
import { buildPayslipShareMessage } from '../../utils/payslipUtils';
import { printSinglePayslip } from '../../utils/printPayslip';
import { PayslipDocument } from '../PayslipDocument';

interface ModalShellProps {
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function ModalShell({
  open,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  onClose,
  children,
}: ModalShellProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1f1f1f]/35 backdrop-blur-[1px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_12px_40px_rgba(31,31,31,0.18)] ${maxWidth}`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#eceff3] px-6 py-4 shrink-0">
              <div className="min-w-0">
                <h2 className="truncate font-display text-[19px] font-medium text-[#1f1f1f]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 truncate text-[13px] text-[#5f6368]">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

const EXPORT_SECTIONS = [
  { key: 'personal', label: 'Personal Details' },
  { key: 'communication', label: 'Communication Details' },
  { key: 'education', label: 'Education & Previous Employment' },
  { key: 'bank', label: 'Bank & Tax IDs (Aadhar, PAN, UPI)' },
  { key: 'documents', label: 'Documents List' },
  { key: 'social', label: 'Social Handles & Vibe Hub' },
  { key: 'salary', label: 'Salary Configuration' },
  { key: 'advances', label: 'Salary Advances' },
  { key: 'payslips', label: 'Payslips History' },
  { key: 'insurance', label: 'Insurance Details' },
] as const;

type ExportSectionKey = (typeof EXPORT_SECTIONS)[number]['key'];

function buildSelectedPayload(emp: Employee, selected: Record<ExportSectionKey, boolean>) {
  const data: Record<string, unknown> = {
    squadId: emp.squadId,
    name: getFullName(emp),
    nickname: emp.nickname,
    entity: emp.entity,
    department: emp.department,
    designation: emp.designation,
    employmentType: emp.employmentType,
    status: emp.status,
  };

  if (selected.personal) {
    data.personal = {
      firstName: emp.firstName,
      lastName: emp.lastName,
      nickname: emp.nickname,
      fatherName: emp.fatherName,
      motherName: emp.motherName,
      dob: emp.dob,
      gender: emp.gender,
      maritalStatus: emp.maritalStatus,
      bloodGroup: emp.bloodGroup,
    };
  }
  if (selected.communication) {
    data.communication = {
      email: emp.email,
      phone: emp.phone,
      altPhone: emp.altPhone,
      whatsapp: emp.whatsapp,
      emergencyContactName: emp.emergencyContactName,
      emergencyPhone: emp.emergencyPhone,
      permanentAddress: emp.permanentAddress,
      currentAddress: emp.currentAddress,
    };
  }
  if (selected.education) {
    data.educationAndEmployment = {
      qualification: emp.qualification,
      joiningDate: emp.joiningDate,
      previousCompany: emp.previousCompany,
      previousCtc: emp.previousCtc,
    };
  }
  if (selected.bank) {
    data.bankAndIds = {
      accountHolderName: emp.accountHolderName,
      accountNumber: emp.accountNumber,
      ifscCode: emp.ifscCode,
      bankBranch: emp.bankBranch,
      upiId: emp.upiId,
      aadharNumber: emp.aadharNumber,
      panNumber: emp.panNumber,
    };
  }
  if (selected.documents) {
    data.documents = emp.documents.map((d) => ({
      name: d.name,
      docNumber: d.docNumber,
      category: d.category,
      fileName: d.fileName,
      uploadedAt: d.uploadedAt,
    }));
  }
  if (selected.social) {
    data.socialAndVibe = {
      linkedin: emp.linkedin,
      facebook: emp.facebook,
      instagram: emp.instagram,
      twitter: emp.twitter,
      otherSocial: emp.otherSocial,
      hobbies: emp.hobbies,
      languagesKnown: emp.languagesKnown,
      shirtSize: emp.shirtSize,
      careerGoal: emp.careerGoal,
      openBoxNote: emp.openBoxNote,
    };
  }
  if (selected.salary) {
    const adv = getMonthlyAdvanceDeduction(emp);
    const calc = calculateSalaryBreakdown(emp.salaryConfig, adv);
    data.salaryConfiguration = { ...emp.salaryConfig, ...calc };
  }
  if (selected.advances) {
    data.salaryAdvances = emp.salaryAdvances.map((a) => ({
      amount: a.amount,
      monthlyDeduction: a.monthlyDeduction,
      recoveredAmount: a.recoveredAmount,
      dateTime: a.dateTime,
      approvedBy: a.approvedBy,
      transactionDetails: a.transactionDetails,
      active: a.active,
    }));
  }
  if (selected.payslips) {
    data.payslips = emp.payslips;
  }
  if (selected.insurance) {
    data.insurance = {
      provider: emp.insurance.provider,
      policyNumber: emp.insurance.policyNumber,
      memberId: emp.insurance.memberId,
      planType: emp.insurance.planType,
      sumInsured: emp.insurance.sumInsured,
      validFrom: emp.insurance.validFrom,
      validTill: emp.insurance.validTill,
      tpaContact: emp.insurance.tpaContact,
    };
  }

  return data;
}

export function DownloadDataModal({
  open,
  employee,
  onClose,
}: {
  open: boolean;
  employee: Employee;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Record<ExportSectionKey, boolean>>({
    personal: true,
    communication: true,
    education: true,
    bank: false,
    documents: true,
    social: false,
    salary: false,
    advances: false,
    payslips: false,
    insurance: true,
  });

  const selectedCount = Object.values(selected).filter(Boolean).length;

  const handleDownloadJson = () => {
    const payload = buildSelectedPayload(employee, selected);
    downloadTextFile(
      `${employee.squadId}_${employee.firstName}_Profile.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  };

  const handleDownloadCsv = () => {
    const rows: string[] = ['Section,Field,Value'];
    const payload = buildSelectedPayload(employee, selected);
    const pushObj = (section: string, obj: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(obj)) {
        rows.push(
          [section, k, typeof v === 'object' ? JSON.stringify(v) : v]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    };
    pushObj('Summary', {
      SquadID: payload.squadId,
      Name: payload.name,
      Nickname: payload.nickname,
      Entity: payload.entity,
      Department: payload.department,
      Designation: payload.designation,
      Type: payload.employmentType,
      Status: payload.status,
    });
    for (const [key, val] of Object.entries(payload)) {
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        pushObj(key, val as Record<string, unknown>);
      } else if (Array.isArray(val)) {
        val.forEach((item, idx) => {
          if (item && typeof item === 'object') {
            pushObj(`${key} #${idx + 1}`, item as Record<string, unknown>);
          }
        });
      }
    }
    downloadTextFile(
      `${employee.squadId}_${employee.firstName}_Data.csv`,
      rows.join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  const handlePrint = () => {
    onClose();
    window.setTimeout(() => {
      window.print();
    }, 180);
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Download / Print Employee Data"
      subtitle={`${getFullName(employee)} · ${employee.squadId}`}
    >
      <p className="text-[13.5px] text-[#5f6368]">
        Choose which sections to include in your export or print summary.
      </p>

      <div className="mt-4 flex items-center justify-between text-[12.5px]">
        <span className="text-[#5f6368] tabular-nums">{selectedCount} sections selected</span>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() =>
              setSelected(
                Object.fromEntries(EXPORT_SECTIONS.map((s) => [s.key, true])) as Record<
                  ExportSectionKey,
                  boolean
                >
              )
            }
            className="font-medium text-[#0b57d0] hover:underline"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() =>
              setSelected(
                Object.fromEntries(EXPORT_SECTIONS.map((s) => [s.key, false])) as Record<
                  ExportSectionKey,
                  boolean
                >
              )
            }
            className="font-medium text-[#5f6368] hover:underline"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {EXPORT_SECTIONS.map((section) => (
          <label
            key={section.key}
            className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#e5e8ec] px-3 py-2.5 text-[13.5px] text-[#1f1f1f] transition-colors hover:bg-[#f8fafd]"
          >
            <input
              type="checkbox"
              checked={selected[section.key]}
              onChange={(e) =>
                setSelected((prev) => ({ ...prev, [section.key]: e.target.checked }))
              }
              className="h-4 w-4 accent-[#0b57d0]"
            />
            <span>{section.label}</span>
          </label>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#d6dce4] px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>Print</span>
        </button>
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={handleDownloadJson}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#d6dce4] px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] disabled:opacity-40"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>JSON</span>
        </button>
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={handleDownloadCsv}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-40"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download CSV</span>
        </button>
      </div>
    </ModalShell>
  );
}

export function ShareDataModal({
  open,
  employee,
  onClose,
}: {
  open: boolean;
  employee: Employee;
  onClose: () => void;
}) {
  const [includeContact, setIncludeContact] = useState(true);
  const [includeBank, setIncludeBank] = useState(false);
  const [includeInsurance, setIncludeInsurance] = useState(true);

  const lines = [
    `*Shreyas Media HRMS — Profile Summary*`,
    `Squad ID: ${employee.squadId}`,
    `Name: ${getFullName(employee)} (AKA ${employee.nickname})`,
    `Entity: ${employee.entity}`,
    `Role: ${employee.designation} — ${employee.department}`,
    `Type: ${employee.employmentType} | Joined: ${formatDate(employee.joiningDate)}`,
    `DOB: ${formatDate(employee.dob)}`,
  ];
  if (includeContact) {
    lines.push(`Phone: ${employee.phone}`, `Email: ${employee.email}`);
  }
  if (includeBank) {
    lines.push(
      `Bank: ${employee.bankBranch} | IFSC: ${employee.ifscCode}`,
      `UPI: ${employee.upiId} | PAN: ${employee.panNumber}`
    );
  }
  if (includeInsurance) {
    lines.push(
      `Insurance: ${employee.insurance.provider} (${employee.insurance.memberId})`,
      `Policy: ${employee.insurance.policyNumber} | Cover: ${formatINR(employee.insurance.sumInsured)}`
    );
  }

  const shareMessage = lines.join('\n');

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Share Employee Details"
      subtitle={`${getFullName(employee)} · ${employee.squadId}`}
    >
      <div className="space-y-2">
        <label className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#e5e8ec] px-3.5 py-2.5 text-[13.5px]">
          <input
            type="checkbox"
            checked={includeContact}
            onChange={(e) => setIncludeContact(e.target.checked)}
            className="h-4 w-4 accent-[#0b57d0]"
          />
          <span>Include contact details (phone & email)</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#e5e8ec] px-3.5 py-2.5 text-[13.5px]">
          <input
            type="checkbox"
            checked={includeBank}
            onChange={(e) => setIncludeBank(e.target.checked)}
            className="h-4 w-4 accent-[#0b57d0]"
          />
          <span>Include bank / UPI / PAN summary</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#e5e8ec] px-3.5 py-2.5 text-[13.5px]">
          <input
            type="checkbox"
            checked={includeInsurance}
            onChange={(e) => setIncludeInsurance(e.target.checked)}
            className="h-4 w-4 accent-[#0b57d0]"
          />
          <span>Include insurance card details</span>
        </label>
      </div>

      <pre className="mt-4 max-h-44 overflow-auto whitespace-pre-wrap rounded-[14px] border border-[#e5e8ec] bg-[#f8fafd] p-3.5 font-sans text-[12.5px] leading-relaxed text-[#444746]">
        {shareMessage}
      </pre>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
        <a
          href={buildMailtoHref(
            employee.email,
            `Shreyas Media HRMS — ${getFullName(employee)} (${employee.squadId})`,
            shareMessage
          )}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#d6dce4] px-5 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          <span>Share via Email</span>
        </a>
        <a
          href={buildWhatsAppHref(employee.whatsapp, shareMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#188038] px-5 text-[13.5px] font-medium text-white hover:bg-[#137333]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span>Share via WhatsApp</span>
        </a>
      </div>
    </ModalShell>
  );
}

export function DocumentPreviewModal({
  doc,
  onClose,
}: {
  doc: EmployeeDocument | null;
  onClose: () => void;
}) {
  const fileUrl = doc?.fileDataUrl?.trim() || '';
  const lowerType = (doc?.fileType || '').toLowerCase();
  const lowerName = (doc?.fileName || '').toLowerCase();
  const isImage =
    Boolean(fileUrl) &&
    (lowerType.startsWith('image/') ||
      fileUrl.startsWith('data:image/') ||
      /\.(png|jpe?g|webp|gif|bmp|svg)(\?|#|$)/i.test(lowerName));
  const isPdf =
    Boolean(fileUrl) &&
    (lowerType === 'application/pdf' ||
      fileUrl.startsWith('data:application/pdf') ||
      /\.pdf(\?|#|$)/i.test(lowerName));

  return (
    <ModalShell
      open={Boolean(doc)}
      onClose={onClose}
      title={doc?.name || 'Document'}
      subtitle={doc ? `${doc.category} · No: ${doc.docNumber || '—'}` : undefined}
      maxWidth="max-w-3xl"
    >
      {doc && (
        <div className="space-y-4">
          {isImage ? (
            <img
              src={fileUrl}
              alt={doc.name}
              className="mx-auto max-h-[65vh] w-full rounded-[16px] border border-[#e5e8ec] object-contain bg-[#f8fafd]"
            />
          ) : isPdf ? (
            <iframe
              src={fileUrl}
              title={doc.name}
              className="h-[65vh] w-full rounded-[16px] border border-[#e5e8ec] bg-white"
            />
          ) : fileUrl ? (
            <div className="rounded-[16px] border border-[#e5e8ec] bg-[#f8fafd] px-6 py-10 text-center">
              <p className="font-display text-[17px] font-medium text-[#1f1f1f]">{doc.name}</p>
              <p className="mt-1 font-mono text-[13px] text-[#444746] tabular-nums">
                Document Number: {doc.docNumber || '—'}
              </p>
              <p className="mt-2 text-[13px] text-[#5f6368]">
                Preview is not available inline for {doc.fileName}. Use Download file below to open it.
              </p>
            </div>
          ) : (
            <div className="rounded-[16px] border border-[#e5e8ec] bg-[#f8fafd] px-6 py-10 text-center">
              <p className="font-display text-[17px] font-medium text-[#1f1f1f]">{doc.name}</p>
              <p className="mt-1 font-mono text-[13px] text-[#444746] tabular-nums">
                Document Number: {doc.docNumber || '—'}
              </p>
              <p className="mt-2 text-[13px] text-[#5f6368]">
                No file scan is attached to this record yet.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#5f6368]">
            <span>
              Uploaded {formatDate(doc.uploadedAt.slice(0, 10))}
              {doc.fileName ? ` · ${doc.fileName}` : ''}
            </span>
            {fileUrl && (
              <a
                href={fileUrl}
                download={doc.fileName || doc.name}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 font-medium text-white hover:bg-[#0842a0]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download file</span>
              </a>
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
}

export function PayslipPreviewModal({
  payslip,
  employee,
  entity,
  template,
  onClose,
}: {
  payslip: PayslipRecord | null;
  employee: Employee;
  entity?: EntityRecord | null;
  template?: PayslipTemplateConfig;
  onClose: () => void;
}) {
  const shareMessage = payslip ? buildPayslipShareMessage(employee, payslip) : '';

  return (
    <ModalShell
      open={Boolean(payslip)}
      onClose={onClose}
      title={payslip ? `Payslip · ${payslip.month}` : 'Payslip'}
      subtitle={`${getFullName(employee)} (${employee.squadId})`}
      maxWidth="max-w-3xl"
    >
      {payslip && (
        <div className="space-y-4">
          <PayslipDocument
            payslip={payslip}
            employee={employee}
            entity={entity}
            template={template}
          />

          <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
            <a
              href={buildWhatsAppHref(employee.whatsapp || employee.phone, shareMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#e6f4ea] px-4 text-[13.5px] font-medium text-[#137333] hover:bg-[#d2ebd9]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
            <a
              href={buildMailtoHref(
                employee.companyEmail || employee.email,
                `Payslip for ${payslip.month} — ${payslip.entityLegalName || employee.entity}`,
                shareMessage
              )}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>Email</span>
            </a>
            <button
              type="button"
              onClick={() => printSinglePayslip()}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
