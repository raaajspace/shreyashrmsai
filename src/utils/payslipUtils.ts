import type { Employee, PayslipRecord, PayslipTemplateConfig } from '../types/employee';
import { getFullName } from './hrms';

export const DEFAULT_PAYSLIP_TEMPLATE: PayslipTemplateConfig = {
  accentTheme: 'emerald',
  earningsHeader: 'EARNINGS',
  deductionsHeader: 'DEDUCTIONS',
  basicLabel: 'Basic',
  hraLabel: 'House Rent Allowance',
  otherAllowancesLabel: 'Special Allowance',
  tdsLabel: 'Income Tax',
  pfLabel: 'Provident Fund',
  ptLabel: 'PT',
  lopLabel: 'LOP Deduction',
  advanceLabel: 'Salary Advance',
  employerPfLabel: 'Employer PF Contribution (Informational)',
  showDesignation: false,
  showDepartment: false,
  showBankAccount: false,
  showPan: false,
  showTransactionId: true,
  showTotalDays: false,
  showEmployerPf: false,
  showAmountInWords: true,
  showSignatureBlock: false,
  footerNote: '',
};

export const PAYSLIP_THEME_STYLES: Record<
  PayslipTemplateConfig['accentTheme'],
  {
    label: string;
    cardBg: string;
    cardBorder: string;
    netText: string;
    barColor: string;
    swatch: string;
  }
> = {
  emerald: {
    label: 'Emerald (Sample)',
    cardBg: 'bg-[#f2fbf5]',
    cardBorder: 'border-[#cdebd6]',
    netText: 'text-[#0c6b3a]',
    barColor: 'bg-[#16a34a]',
    swatch: 'bg-[#16a34a]',
  },
  blue: {
    label: 'Shreyas Blue',
    cardBg: 'bg-[#f1f6fe]',
    cardBorder: 'border-[#c6dbfa]',
    netText: 'text-[#0b57d0]',
    barColor: 'bg-[#0b57d0]',
    swatch: 'bg-[#0b57d0]',
  },
  indigo: {
    label: 'Deep Indigo',
    cardBg: 'bg-[#f3f4fe]',
    cardBorder: 'border-[#cdd2f8]',
    netText: 'text-[#3730a3]',
    barColor: 'bg-[#4f46e5]',
    swatch: 'bg-[#4f46e5]',
  },
  slate: {
    label: 'Charcoal Slate',
    cardBg: 'bg-[#f4f6f8]',
    cardBorder: 'border-[#d3dae3]',
    netText: 'text-[#1e293b]',
    barColor: 'bg-[#334155]',
    swatch: 'bg-[#334155]',
  },
};

export function formatINRWithPaise(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDisplayPayDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatMonthInputToLabel(monthValue: string): string {
  // '2026-11' -> 'November 2026'
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthValue;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  if (Number.isNaN(d.getTime())) return monthValue;
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function getCalendarDaysInMonth(monthValue: string): number {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) return 30;
  return new Date(Number(match[1]), Number(match[2]), 0).getDate();
}

export function numberToIndianWords(rawAmount: number): string {
  const num = Math.max(0, Math.round(rawAmount || 0));
  if (num === 0) return 'Indian Rupee Zero Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];

  const twoDigits = (n: number): string => {
    if (n === 0) return '';
    if (n < 20) return ones[n];
    const t = tens[Math.floor(n / 10)];
    const o = ones[n % 10];
    return o ? `${t}-${o}` : t;
  };

  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const rest = n % 100;
    const parts: string[] = [];
    if (h > 0) parts.push(`${ones[h]} Hundred`);
    if (rest > 0) parts.push(twoDigits(rest));
    return parts.join(' ');
  };

  const parts: string[] = [];
  let rem = num;
  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;

  if (crore > 0) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rem > 0) parts.push(threeDigits(rem));

  return `Indian Rupee ${parts.join(' ')} Only`;
}

export function buildPayslipShareMessage(
  employee: Pick<Employee, 'firstName' | 'lastName' | 'nickname' | 'squadId' | 'entity'>,
  payslip: PayslipRecord
): string {
  const lines = [
    `Hi ${employee.nickname || getFullName(employee)},`,
    ``,
    `Your payslip for *${payslip.month}* from *${payslip.entityLegalName || payslip.entityName || employee.entity}* is ready.`,
    `• Employee ID: ${employee.squadId}`,
    `• Gross Earnings: ${formatINRWithPaise(payslip.grossSalary)}`,
    `• Total Deductions: ${formatINRWithPaise(payslip.totalDeductions)}`,
    `• *Net Payable: ${formatINRWithPaise(payslip.netSalary)}*`,
    `• Paid Days: ${payslip.paidDays ?? payslip.workingDays} | LOP Days: ${payslip.lopDays}`,
  ];
  if (payslip.transactionId) {
    lines.push(`• Transaction ID: ${payslip.transactionId}`);
  }
  if (payslip.payDate) {
    lines.push(`• Pay Date: ${formatDisplayPayDate(payslip.payDate)}`);
  }
  lines.push(``, `Warm regards,`, `HR Team · ${payslip.entityName || employee.entity}`);
  return lines.join('\n');
}

export function getSuggestedPaidDaysForJoiner(
  joiningDate: string,
  monthValue: string,
  totalDaysInMonth: number
): { paidDays: number; isMidMonthJoiner: boolean } {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match || !joiningDate) {
    return { paidDays: totalDaysInMonth, isMidMonthJoiner: false };
  }
  const jDate = new Date(`${joiningDate}T00:00:00`);
  if (Number.isNaN(jDate.getTime())) {
    return { paidDays: totalDaysInMonth, isMidMonthJoiner: false };
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  if (jDate.getFullYear() === year && jDate.getMonth() === monthIdx && jDate.getDate() > 1) {
    const remaining = Math.max(0, totalDaysInMonth - jDate.getDate() + 1);
    return { paidDays: remaining, isMidMonthJoiner: true };
  }
  return { paidDays: totalDaysInMonth, isMidMonthJoiner: false };
}

export const SAMPLE_PAYSLIP_RECORD: PayslipRecord = {
  id: 'sample-ps-nov-2026',
  month: 'November 2026',
  payDate: '2026-11-10',
  generatedAt: '2026-11-10T10:00:00.000Z',
  totalDaysInMonth: 30,
  workingDays: 30,
  paidDays: 30,
  lopDays: 0,
  basicSalary: 75000,
  hra: 45000,
  otherAllowances: 30000,
  additions: [{ id: 'add-diwali', label: 'Diwali Bonus', amount: 3000 }],
  grossSalary: 153000,
  tds: 0,
  employeePf: 0,
  employerPf: 1800,
  pt: 200,
  lopDeduction: 0,
  advanceDeduction: 0,
  totalDeductions: 200,
  netSalary: 152800,
  transactionId: 'HDFCN2026111044821',
  status: 'Paid',
  entityName: 'Wassap Media',
  entityLegalName: 'Wassap Media Private Limited',
  entityAddress: 'Madhuvihar, 5th Floor, Jubilee Hills Road No 7, Hyderabad, India',
};
