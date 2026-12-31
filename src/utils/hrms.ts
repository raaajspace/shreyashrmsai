import {isPfEnabled} from './payrollDivision.ts';
import type {
  AdminReminder,
  AppSettings,
  Employee,
  Festival,
  FestivalCategory,
  SalaryConfig,
} from '../types/employee';

export const COVER_IMAGES = [
  '/src/assets/images/cover_shreyas_media_1797615107049.jpg',
  '/src/assets/images/cover_events_stage_1797615107936.jpg',
  '/src/assets/images/cover_digital_studio_1797615105316.jpg',
  '/src/assets/images/cover_production_skyline_1797615109702.jpg',
];

export const MALE_DP_IMAGES = [
  '/src/assets/images/dp_male_director_1797616322532.jpg',
  '/src/assets/images/dp_male_creative_1797616325383.jpg',
  '/src/assets/images/dp_male_ops_1797616323799.jpg',
];

export const FEMALE_DP_IMAGES = [
  '/src/assets/images/dp_female_strategist_1797616323026.jpg',
  '/src/assets/images/dp_female_lead_1797616322853.jpg',
  '/src/assets/images/dp_female_designer_1797616324588.jpg',
];

export const FESTIVAL_CATEGORIES: FestivalCategory[] = [
  'Public Holiday',
  'Optional Holiday',
  'Cultural Celebration',
  'Company Event',
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function getDaysFromToday(dateStr: string): number {
  if (!dateStr) return 9999;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 9999;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatCountdownLabel(days: number): string {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days < -1) return `${Math.abs(days)} days ago`;
  return `In ${days} days`;
}

export function generateNextSquadId(employees: Pick<Employee, 'squadId'>[]): string {
  let maxNum = 1058;
  for (const emp of employees) {
    const match = emp.squadId.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `SM-${maxNum + 1}`;
}

export function makeToken(): string {
  return `sm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const EMPLOYMENT_TYPES = ['Full-Time', 'Freelance', 'Intern'] as const;

export function getFullName(emp: Pick<Employee, 'firstName' | 'lastName'>): string {
  return `${emp.firstName} ${emp.lastName}`.trim();
}

export function getInitials(emp: Pick<Employee, 'firstName' | 'lastName'>): string {
  const f = emp.firstName.charAt(0).toUpperCase();
  const l = emp.lastName.charAt(0).toUpperCase();
  return `${f}${l}` || 'SM';
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoStr: string): string {
  if (!isoStr) return '—';
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDayMonth(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function getDaysUntilAnnualEvent(dateStr: string): {
  daysUntil: number;
  yearsCompleting: number;
  nextDate: Date;
} {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const event = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(event.getTime())) {
    return { daysUntil: 999, yearsCompleting: 0, nextDate: today };
  }

  let next = new Date(today.getFullYear(), event.getMonth(), event.getDate());
  if (next < today) {
    next = new Date(today.getFullYear() + 1, event.getMonth(), event.getDate());
  }
  const diffMs = next.getTime() - today.getTime();
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const yearsCompleting = Math.max(0, next.getFullYear() - event.getFullYear());
  return { daysUntil, yearsCompleting, nextDate: next };
}

export function getTenureString(joiningDate: string): string {
  if (!joiningDate) return '—';
  const start = new Date(`${joiningDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return '—';
  const now = new Date();
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years <= 0 && months <= 0) return 'New joiner';
  if (years <= 0) return `${months} mo${months === 1 ? '' : 's'}`;
  if (months <= 0) return `${years} yr${years === 1 ? '' : 's'}`;
  return `${years} yr${years === 1 ? '' : 's'} ${months} mo${months === 1 ? '' : 's'}`;
}

export function getMonthlyAdvanceDeduction(emp: Pick<Employee, 'salaryAdvances'>): number {
  return emp.salaryAdvances.reduce((sum, adv) => {
    if (!adv.active) return sum;
    const remaining = Math.max(0, adv.amount - adv.recoveredAmount);
    if (remaining <= 0) return sum;
    return sum + Math.min(adv.monthlyDeduction, remaining);
  }, 0);
}

export function getTotalOutstandingAdvance(emp: Pick<Employee, 'salaryAdvances'>): number {
  return emp.salaryAdvances.reduce((sum, adv) => {
    if (!adv.active) return sum;
    return sum + Math.max(0, adv.amount - adv.recoveredAmount);
  }, 0);
}

export function calculateSalaryBreakdown(
  config: SalaryConfig,
  advanceDeduction: number
) {
  const workingDays = Math.max(1, config.workingDays || 30);
  const lopDays = Math.max(0, config.lopDays || 0);
  const perDay = config.grossSalary / workingDays;
  const lopDeduction = Math.round(perDay * lopDays);
  const totalDeductions =
    Math.round(isPfEnabled(config)?config.employeePf || 0:0) +
    Math.round(config.tds || 0) +
    Math.round(config.pt || 0) +
    lopDeduction +
    Math.round(advanceDeduction || 0);
  const netSalary = Math.max(0, Math.round(config.grossSalary - totalDeductions));
  return {
    perDay: Math.round(perDay),
    lopDeduction,
    advanceDeduction: Math.round(advanceDeduction || 0),
    totalDeductions,
    netSalary,
    ctcMonthly: Math.round(config.grossSalary + (isPfEnabled(config)?config.employerPf || 0:0)),
  };
}

export function buildWhatsAppHref(phone: string, message?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const base = `https://wa.me/${normalized}`;
  if (message) {
    return `${base}?text=${encodeURIComponent(message)}`;
  }
  return base;
}

export function buildMailtoHref(email: string, subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const qs = params.toString();
  return `mailto:${email}${qs ? `?${qs}` : ''}`;
}

export function makeLogId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const isCsv =
    mimeType.toLowerCase().includes('text/csv') || filename.toLowerCase().endsWith('.csv');
  const finalContent =
    isCsv && !content.startsWith('\uFEFF') ? `\uFEFF${content}` : content;
  const blob = new Blob([finalContent], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * RFC-4180 CSV cell escaping with formula-injection protection for Excel/Sheets.
 * Preserves signed numeric values (e.g., -1500) while neutralizing leading =, +, -, @ formulas.
 */
export function escapeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  const trimmedStart = str.trimStart();
  const isPureNumber = /^[+-]?\d+(\.\d+)?$/.test(trimmedStart);
  if (
    !isPureNumber &&
    trimmedStart.length > 0 &&
    /^[=+\-@\t\r]/.test(trimmedStart)
  ) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Forces Excel to keep long numeric identifiers (bank accounts, Aadhar, IMEI, phone numbers, UTRs)
 * as exact text instead of rounding them into scientific notation (e.g., 5.01E+13).
 */
export function formatExcelExactText(val: unknown): string {
  const str = String(val ?? '').trim();
  if (!str) return '';
  if (/^\d{10,}$/.test(str) || /^0\d+$/.test(str)) {
    return `="${str.replace(/"/g, '""')}"`;
  }
  return str;
}

