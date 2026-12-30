import type { Employee, EntityRecord, PayslipRecord, PayslipTemplateConfig } from '../types/employee';
import { getFullName } from '../utils/hrms';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import {
  DEFAULT_PAYSLIP_TEMPLATE,
  PAYSLIP_THEME_STYLES,
  formatDisplayPayDate,
  formatINRWithPaise,
  numberToIndianWords,
} from '../utils/payslipUtils';

interface PayslipDocumentProps {
  payslip: PayslipRecord;
  employee: Pick<
    Employee,
    | 'firstName'
    | 'lastName'
    | 'squadId'
    | 'entity'
    | 'designation'
    | 'department'
    | 'accountNumber'
    | 'panNumber'
  >;
  entity?: Pick<
    EntityRecord,
    | 'name'
    | 'legalName'
    | 'address'
    | 'logoDataUrl'
    | 'signatoryName'
    | 'signatoryDesignation'
    | 'signatoryEmail'
    | 'stampDataUrl'
    | 'signatureDataUrl'
  > | null;
  template?: PayslipTemplateConfig;
  className?: string;
}

function EntityMonogram({ name }: { name: string }) {
  const clean = (name || 'SM').trim();
  const isWassap = clean.toLowerCase().includes('wassap');

  if (isWassap) {
    // Crisp geometric monogram inspired by the attached Wassap Media sample header
    return (
      <div
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-sm bg-[#0f1115] p-2.5 print:border print:border-[#0f1115]"
        aria-hidden="true"
      >
        <div className="flex h-full w-full items-end gap-[3px]">
          <span className="h-[88%] w-[6px] rounded-[1px] bg-[#b9bec7]" />
          <span className="h-[88%] w-[6px] rounded-[1px] bg-[#b9bec7]" />
          <span className="h-[70%] w-[6px] rounded-[1px] bg-[#b9bec7]" />
          <span className="mb-[1px] ml-[1px] h-[7px] w-[7px] rounded-full bg-[#facc15]" />
        </div>
      </div>
    );
  }

  const words = clean.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();

  return (
    <div
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#0f172a] font-display text-[19px] font-bold tracking-tight text-white"
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

export function PayslipDocument({
  payslip,
  employee,
  entity,
  template = DEFAULT_PAYSLIP_TEMPLATE,
  className = '',
}: PayslipDocumentProps) {
  const theme = PAYSLIP_THEME_STYLES[template.accentTheme] || PAYSLIP_THEME_STYLES.emerald;

  const legalName =
    payslip.entityLegalName ||
    entity?.legalName ||
    entity?.name ||
    payslip.entityName ||
    employee.entity;

  const entityAddress =
    payslip.entityAddress ||
    entity?.address ||
    'Hyderabad, Telangana, India';

  const logoSrc =
    (isSafeImageOrDocUrl(payslip.entityLogoDataUrl) && payslip.entityLogoDataUrl) ||
    (isSafeImageOrDocUrl(entity?.logoDataUrl) && entity?.logoDataUrl) ||
    '';

  const signatoryName = payslip.entitySignatoryName || entity?.signatoryName || '';
  const signatoryDesignation =
    payslip.entitySignatoryDesignation || entity?.signatoryDesignation || '';
  const signatoryEmail = payslip.entitySignatoryEmail || entity?.signatoryEmail || '';
  const stampSrc =
    (isSafeImageOrDocUrl(payslip.entityStampDataUrl) && payslip.entityStampDataUrl) ||
    (isSafeImageOrDocUrl(entity?.stampDataUrl) && entity?.stampDataUrl) ||
    '';
  const signatureSrc =
    (isSafeImageOrDocUrl(payslip.entitySignatureDataUrl) && payslip.entitySignatureDataUrl) ||
    (isSafeImageOrDocUrl(entity?.signatureDataUrl) && entity?.signatureDataUrl) ||
    '';
  const hasSignatoryAssets = Boolean(
    signatoryName || signatoryDesignation || signatoryEmail || stampSrc || signatureSrc
  );

  const paidDays = payslip.paidDays ?? Math.max(0, payslip.workingDays - payslip.lopDays);
  const totalDays = payslip.totalDaysInMonth ?? payslip.workingDays;

  const earningsRows: Array<{ label: string; amount: number }> = [
    { label: template.basicLabel || 'Basic', amount: payslip.basicSalary },
    { label: template.hraLabel || 'House Rent Allowance', amount: payslip.hra },
    { label: template.otherAllowancesLabel || 'Special Allowance', amount: payslip.otherAllowances },
    ...(payslip.additions || []).map((item) => ({
      label: item.label,
      amount: item.amount,
    })),
  ];

  const deductionRows: Array<{ label: string; amount: number }> = [
    { label: template.tdsLabel || 'Income Tax', amount: payslip.tds },
    { label: template.pfLabel || 'Provident Fund', amount: payslip.employeePf },
    { label: template.ptLabel || 'PT', amount: payslip.pt },
  ];

  if (payslip.lopDeduction > 0) {
    deductionRows.push({
      label: template.lopLabel || 'LOP Deduction',
      amount: payslip.lopDeduction,
    });
  }
  if (payslip.advanceDeduction > 0) {
    deductionRows.push({
      label: template.advanceLabel || 'Salary Advance',
      amount: payslip.advanceDeduction,
    });
  }
  for (const item of payslip.customDeductions || []) {
    deductionRows.push({ label: item.label, amount: item.amount });
  }

  const maxRows = Math.max(earningsRows.length, deductionRows.length);

  const summaryRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Employee Name', value: getFullName(employee) },
    { label: 'Employee ID', value: employee.squadId, mono: true },
    { label: 'Pay Period', value: payslip.month },
    { label: 'Pay Date', value: formatDisplayPayDate(payslip.payDate || payslip.generatedAt.slice(0, 10)) },
  ];

  if (template.showDesignation && employee.designation) {
    summaryRows.push({ label: 'Designation', value: employee.designation });
  }
  if (template.showDepartment && employee.department) {
    summaryRows.push({ label: 'Department', value: employee.department });
  }
  if (template.showBankAccount && employee.accountNumber) {
    summaryRows.push({ label: 'Bank Account', value: employee.accountNumber, mono: true });
  }
  if (template.showPan && employee.panNumber) {
    summaryRows.push({ label: 'PAN Number', value: employee.panNumber, mono: true });
  }
  if (template.showTransactionId && payslip.transactionId) {
    summaryRows.push({ label: 'Transaction ID', value: payslip.transactionId, mono: true });
  }
  if (payslip.paymentMode) {
    summaryRows.push({ label: 'Payment Mode', value: payslip.paymentMode });
  }
  if (payslip.isFinalSettlement && payslip.relievingDate) {
    summaryRows.push({ label: 'Relieving Date', value: formatDisplayPayDate(payslip.relievingDate) });
  }

  const amountWords = numberToIndianWords(payslip.netSalary);
  const isReversed = payslip.status === 'Reversed';
  const isPending = payslip.status === 'Pending';

  const customFooterNote = (template.footerNote || '').trim();
  const showFooterNote =
    Boolean(customFooterNote) &&
    customFooterNote.toLowerCase() !== 'this is a system-generated document.';

  return (
    <article
      className={`payslip-print-root relative w-full rounded-[14px] border border-[#e5e8ec] bg-white p-4 text-[#1f1f1f] sm:p-7 print:rounded-none print:border-0 print:p-0 print:shadow-none ${className}`}
    >
      {/* Reversed / Pending Status Strip */}
      {isReversed && (
        <div className="mb-4 print:mb-2.5 rounded-xl border border-[#f2c4c0] bg-[#fce8e6] px-4 py-2 text-[12px] font-semibold text-[#8c1d18] break-inside-avoid">
          REVERSED / VOIDED PAYSLIP
          {payslip.reversalReason ? ` — Reason: ${payslip.reversalReason}` : ''}
        </div>
      )}
      {isPending && (
        <div className="mb-4 print:mb-2.5 rounded-xl border border-[#f6d99a] bg-[#fef7e0] px-4 py-2 text-[12px] font-semibold text-[#9a6700] break-inside-avoid">
          Payment Status: Pending Confirmation
          {payslip.transactionId ? ` · UTR recorded (${payslip.transactionId}) — click Confirm / Mark Paid to finalize` : ' · Awaiting payment confirmation'}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e5e7eb] pb-4 print:pb-3 sm:flex-row sm:items-center print:flex-row print:items-center">
        <div className="flex items-center gap-3.5 min-w-0">
          {logoSrc ? (
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e5e8ec] bg-white p-1">
              <img
                src={logoSrc}
                alt={`${legalName} logo`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
          ) : (
            <EntityMonogram name={legalName} />
          )}
          <div className="min-w-0">
            <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#111827] sm:text-[22px] print:text-[19px]">
              {legalName}
            </h2>
            <p className="mt-0.5 text-[12px] leading-snug text-[#4b5563] sm:text-[12.5px]">
              {entityAddress}
            </p>
          </div>
        </div>

        <div className="shrink-0 sm:text-right print:text-right">
          <p className="text-[12px] font-medium text-[#4b5563]">
            {payslip.isFinalSettlement ? 'Full & Final Settlement' : 'Payslip For the Month'}
          </p>
          <p className="mt-0.5 font-display text-[17px] font-bold text-[#111827] sm:text-[18px]">
            {payslip.month}
          </p>
          <p
            className={`mt-0.5 text-[11.5px] font-semibold ${
              isReversed
                ? 'text-[#b3261e]'
                : isPending
                ? 'text-[#9a6700]'
                : 'text-[#0c6b3a]'
            }`}
          >
            Status: {payslip.status}
            {payslip.status === 'Paid' && payslip.paymentConfirmedAt
              ? ` · Confirmed ${formatDisplayPayDate(payslip.paymentConfirmedAt.slice(0, 10))}`
              : ''}
          </p>
        </div>
      </div>

      {/* Employee Summary + Net Pay Card */}
      <div className="mt-5 print:mt-3.5 grid grid-cols-1 gap-5 print:gap-4 sm:grid-cols-12 sm:items-start print:grid-cols-12 break-inside-avoid">
        <div className="sm:col-span-7 print:col-span-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6b7280]">
            Employee Summary
          </p>
          <dl className="mt-3 print:mt-2 space-y-1.5 print:space-y-1 text-[12.5px] sm:text-[13px] print:text-[12px]">
            {summaryRows.map((row) => (
              <div key={row.label} className="grid grid-cols-[112px_10px_1fr] sm:grid-cols-[124px_12px_1fr] items-baseline">
                <dt className="text-[#4b5563]">{row.label}</dt>
                <dd className="text-[#6b7280]">:</dd>
                <dd
                  className={`font-semibold text-[#111827] break-words ${
                    row.mono ? 'font-mono text-[12px] sm:text-[12.5px] tabular-nums' : ''
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="sm:col-span-5 print:col-span-5">
          <div className={`overflow-hidden rounded-[12px] border ${theme.cardBorder} bg-white`}>
            <div className={`${theme.cardBg} px-4 py-4`}>
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 h-10 w-[3px] shrink-0 rounded-full ${theme.barColor}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-display text-[21px] sm:text-[23px] font-bold leading-tight tracking-[-0.02em] text-[#111827] tabular-nums">
                    {formatINRWithPaise(payslip.netSalary)}
                  </p>
                  <p className={`mt-0.5 text-[12px] font-medium ${theme.netText}`}>
                    {payslip.isFinalSettlement ? 'Net Final Settlement' : 'Total Net Pay'}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-dashed border-[#d1d5db] px-4 py-3 text-[12.5px] sm:text-[13px]">
              <dl className="space-y-1.5">
                {template.showTotalDays && (
                  <div className="grid grid-cols-[88px_12px_1fr]">
                    <dt className="text-[#4b5563]">Total Days</dt>
                    <dd className="text-[#6b7280]">:</dd>
                    <dd className="font-semibold text-[#111827] tabular-nums">{totalDays}</dd>
                  </div>
                )}
                <div className="grid grid-cols-[88px_12px_1fr]">
                  <dt className="text-[#4b5563]">Paid Days</dt>
                  <dd className="text-[#6b7280]">:</dd>
                  <dd className="font-semibold text-[#111827] tabular-nums">{paidDays}</dd>
                </div>
                <div className="grid grid-cols-[88px_12px_1fr]">
                  <dt className="text-[#4b5563]">LOP Days</dt>
                  <dd className="text-[#6b7280]">:</dd>
                  <dd className="font-semibold text-[#111827] tabular-nums">{payslip.lopDays}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Earnings & Deductions Table */}
      <div className="mt-6 print:mt-4 overflow-hidden rounded-[12px] border border-[#e5e7eb] break-inside-avoid">
        <div className="grid grid-cols-1 divide-y divide-[#e5e7eb] sm:grid-cols-2 sm:divide-x sm:divide-y-0 print:grid-cols-2 print:divide-x print:divide-y-0">
          {/* Earnings Column */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-dashed border-[#cbd5e1] px-4 py-2.5 print:py-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[#111827]">
              <span>{template.earningsHeader || 'EARNINGS'}</span>
              <span>AMOUNT</span>
            </div>
            <div className="flex-1 px-4 py-2">
              {Array.from({ length: maxRows }).map((_, idx) => {
                const row = earningsRows[idx];
                return (
                  <div
                    key={`e-${idx}`}
                    className="flex min-h-[28px] items-center justify-between gap-3 py-1 text-[12.5px] sm:text-[13px]"
                  >
                    {row ? (
                      <>
                        <span className="text-[#374151]">{row.label}</span>
                        <span className="font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                          {formatINRWithPaise(row.amount)}
                        </span>
                      </>
                    ) : (
                      <span aria-hidden="true">&nbsp;</span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-[#e5e7eb] bg-[#f9fafb] px-4 py-2.5 text-[13px] font-bold text-[#111827]">
              <span>Gross Earnings</span>
              <span className="tabular-nums whitespace-nowrap">{formatINRWithPaise(payslip.grossSalary)}</span>
            </div>
          </div>

          {/* Deductions Column */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-dashed border-[#cbd5e1] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#111827]">
              <span>{template.deductionsHeader || 'DEDUCTIONS'}</span>
              <span>AMOUNT</span>
            </div>
            <div className="flex-1 px-4 py-2">
              {Array.from({ length: maxRows }).map((_, idx) => {
                const row = deductionRows[idx];
                return (
                  <div
                    key={`d-${idx}`}
                    className="flex min-h-[28px] items-center justify-between gap-3 py-1 text-[12.5px] sm:text-[13px]"
                  >
                    {row ? (
                      <>
                        <span className="text-[#374151]">{row.label}</span>
                        <span className="font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                          {formatINRWithPaise(row.amount)}
                        </span>
                      </>
                    ) : (
                      <span aria-hidden="true">&nbsp;</span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-[#e5e7eb] bg-[#f9fafb] px-4 py-2.5 text-[13px] font-bold text-[#111827]">
              <span>Total Deductions</span>
              <span className="tabular-nums whitespace-nowrap">{formatINRWithPaise(payslip.totalDeductions)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Employer PF informational line (optional) */}
      {template.showEmployerPf && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-dashed border-[#d1d5db] px-4 py-2 text-[12.5px] text-[#4b5563] break-inside-avoid">
          <span>{template.employerPfLabel || 'Employer PF Contribution (Informational)'}</span>
          <span className="font-semibold text-[#111827] tabular-nums">
            {formatINRWithPaise(payslip.employerPf)}
          </span>
        </div>
      )}

      {/* Total Net Payable Highlight Bar */}
      <div className="mt-5 print:mt-3.5 flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[12px] border border-[#e5e7eb] break-inside-avoid">
        <div className="px-4 py-3 print:py-2.5">
          <p className="text-[12.5px] font-bold uppercase tracking-[0.03em] text-[#111827]">
            {payslip.isFinalSettlement ? 'Total Net Final Settlement' : 'Total Net Payable'}
          </p>
          <p className="text-[12px] text-[#6b7280]">Gross Earnings - Total Deductions</p>
        </div>
        <div
          className={`${theme.cardBg} flex h-full items-center self-stretch px-5 py-3 print:py-2.5 font-display text-[18px] font-bold text-[#111827] tabular-nums`}
        >
          {formatINRWithPaise(payslip.netSalary)}
        </div>
      </div>

      {/* Amount in Words */}
      {template.showAmountInWords && (
        <p className="mt-4 print:mt-2.5 text-right text-[12.5px] print:text-[12px] text-[#4b5563] break-inside-avoid">
          Amount In Words :{' '}
          <span className="font-semibold text-[#111827]">{amountWords}</span>
        </p>
      )}

      {/* Authorised Signatory, Stamp & Signature Block */}
      {(template.showSignatureBlock || hasSignatoryAssets) && (
        <div className="mt-7 print:mt-4 flex flex-col items-end justify-end border-t border-[#f0f2f5] pt-5 print:pt-3 text-[12px] text-[#4b5563] break-inside-avoid">
          <div className="text-right">
            <p className="font-medium text-[#111827]">Authorised Signatory</p>
            {(stampSrc || signatureSrc) && (
              <div className="mt-2 print:mt-1.5 flex items-end justify-end gap-3">
                {stampSrc && (
                  <img
                    src={stampSrc}
                    alt="Company stamp"
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 print:h-12 print:w-12 object-contain opacity-95"
                  />
                )}
                {signatureSrc && (
                  <img
                    src={signatureSrc}
                    alt="Authorized signature"
                    referrerPolicy="no-referrer"
                    className="h-12 print:h-10 max-w-[140px] object-contain"
                  />
                )}
              </div>
            )}
            <div className={`${stampSrc || signatureSrc ? 'mt-1.5' : 'mt-10 print:mt-8'} ml-auto w-56 border-t border-dashed border-[#9ca3af] pt-1.5`}>
              <p className="font-semibold text-[#111827]">
                {signatoryName || `HR & Payroll · ${legalName}`}
              </p>
              {signatoryDesignation && (
                <p className="text-[11.5px] text-[#4b5563]">{signatoryDesignation}</p>
              )}
              {signatoryEmail && (
                <p className="text-[11px] text-[#6b7280]">{signatoryEmail}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Optional Custom Footer Note */}
      {showFooterNote && (
        <div className="mt-6 print:mt-3 border-t border-[#e5e7eb] pt-3 print:pt-2 text-center break-inside-avoid">
          <p className="text-[12px] print:text-[11px] text-[#6b7280]">
            -- {customFooterNote} --
          </p>
        </div>
      )}
    </article>
  );
}
