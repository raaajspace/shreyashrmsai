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

export function createDefaultFestivals(): Festival[] {
  const year = new Date().getFullYear();
  const nextYear = year + 1;
  return [
    {
      id: 'fest-christmas',
      name: 'Christmas',
      date: `${year}-12-25`,
      category: 'Public Holiday',
      description: 'Office closed for Christmas celebrations across all Shreyas Group entities.',
      wishMessage: 'Merry Christmas from all of us at Shreyas Media! Wishing you warmth, joy, and festive cheer.',
    },
    {
      id: 'fest-newyear',
      name: "New Year's Day",
      date: `${nextYear}-01-01`,
      category: 'Public Holiday',
      description: 'Welcoming the new year with a refreshed start for the entire squad.',
      wishMessage: `Happy New Year ${nextYear}! Here is to bigger stages, bolder stories, and a brilliant year ahead at Shreyas Media.`,
    },
    {
      id: 'fest-sankranti',
      name: 'Makara Sankranti / Pongal',
      date: `${nextYear}-01-14`,
      category: 'Public Holiday',
      description: 'Harvest festival celebration. Traditional attire day scheduled one day prior.',
      wishMessage: 'Happy Sankranti! May this harvest season bring prosperity, happiness, and new beginnings to you and your family.',
    },
    {
      id: 'fest-republic-day',
      name: 'Republic Day',
      date: `${nextYear}-01-26`,
      category: 'Public Holiday',
      description: 'National holiday commemorating the Constitution of India.',
      wishMessage: 'Happy Republic Day from Shreyas Media! Celebrating the spirit and pride of India.',
    },
    {
      id: 'fest-shivaratri',
      name: 'Maha Shivaratri',
      date: `${nextYear}-03-06`,
      category: 'Optional Holiday',
      description: 'Optional festive leave applicable across Hyderabad & regional teams.',
      wishMessage: 'Wishing you a peaceful and blessed Maha Shivaratri from Shreyas Media.',
    },
    {
      id: 'fest-holi',
      name: 'Holi',
      date: `${nextYear}-03-22`,
      category: 'Cultural Celebration',
      description: 'Festival of colors. Optional courtyard celebration planned for the squad.',
      wishMessage: 'Happy Holi! Wishing you a vibrant year filled with joy, color, and creativity.',
    },
    {
      id: 'fest-ugadi',
      name: 'Ugadi',
      date: `${nextYear}-04-07`,
      category: 'Public Holiday',
      description: 'Telugu New Year celebration. Office closed.',
      wishMessage: 'Happy Ugadi! Wishing you health, success, and sweet moments throughout the new year.',
    },
    {
      id: 'fest-ram-navami',
      name: 'Sri Rama Navami',
      date: `${nextYear}-04-15`,
      category: 'Optional Holiday',
      description: 'Optional holiday for team members observing Sri Rama Navami.',
      wishMessage: 'Warm wishes on Sri Rama Navami from all of us at Shreyas Media.',
    },
    {
      id: 'fest-independence',
      name: 'Independence Day',
      date: `${nextYear}-08-15`,
      category: 'Public Holiday',
      description: 'National holiday celebrating India’s Independence Day.',
      wishMessage: 'Happy Independence Day from Shreyas Media! Proudly celebrating freedom and unity.',
    },
    {
      id: 'fest-vinayaka',
      name: 'Vinayaka Chavithi',
      date: `${nextYear}-09-04`,
      category: 'Public Holiday',
      description: 'Ganesh Chaturthi festival holiday and studio puja.',
      wishMessage: 'Happy Vinayaka Chavithi! May Lord Ganesha bless your work and home with wisdom and success.',
    },
    {
      id: 'fest-gandhi',
      name: 'Gandhi Jayanti',
      date: `${nextYear}-10-02`,
      category: 'Public Holiday',
      description: 'National holiday honoring Mahatma Gandhi.',
      wishMessage: 'Remembering the timeless values of truth and peace this Gandhi Jayanti.',
    },
    {
      id: 'fest-dussehra',
      name: 'Dussehra / Vijayadashami',
      date: `${nextYear}-10-20`,
      category: 'Public Holiday',
      description: 'Major festive break across all Shreyas Group production and events teams.',
      wishMessage: 'Happy Dussehra! Wishing you triumph, energy, and positivity in every endeavor.',
    },
    {
      id: 'fest-diwali',
      name: 'Diwali',
      date: `${nextYear}-11-08`,
      category: 'Public Holiday',
      description: 'Festival of lights. Annual gift hamper distribution during the prior week.',
      wishMessage: 'Happy Diwali! May the festival of lights bring bright milestones and happiness to you and your loved ones.',
    },
    {
      id: 'fest-shreyas-day',
      name: 'Shreyas Media Annual Townhall',
      date: `${nextYear}-02-18`,
      category: 'Company Event',
      description: 'All-hands gathering celebrating wins, film slates, and live event milestones.',
      wishMessage: 'Save the date! Our Shreyas Media Annual Townhall is right around the corner.',
    },
  ];
}

export function createDefaultReminders(): AdminReminder[] {
  const now = new Date();
  const addDays = (days: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  return [
    {
      id: 'rem-1',
      title: 'Finalize year-end gift hampers',
      content: 'Confirm headcount across Shreyas Media & Wassap Media before placing the final vendor order.',
      dueDate: addDays(2),
      tint: 'amber',
      pinned: true,
      done: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'rem-2',
      title: 'Verify salary advances before payroll',
      content: 'Cross-check pending advance deductions and LOP counts ahead of the monthly payroll run.',
      dueDate: addDays(5),
      tint: 'blue',
      pinned: false,
      done: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'rem-3',
      title: 'Collect signed offer letter — Draft Queue',
      content: 'Follow up with new joiners in Drafts / Queue so ID cards and company emails can be issued smoothly.',
      dueDate: addDays(0),
      tint: 'mint',
      pinned: true,
      done: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
}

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

export const DEFAULT_APP_SETTINGS: AppSettings = {
  assetTypes: [
    'Laptop',
    'SIM Card',
    'Mobile Phone',
    'ID Card',
    'Access Badge',
    'Camera / Gimbal',
    'Headphones',
    'Charger / Adapter',
  ],
  entryChecklistTemplate: [
    'Verify Aadhar & PAN documents',
    'Signed Offer Letter received',
    'Company email ID & Workspace created',
    'Assign Squad ID & ID Card',
    'Salary structure & bank account verified',
    'Shreyas Squad orientation & DNA briefing',
    'Assets issued (Laptop / SIM / Badge)',
  ],
  exitChecklistTemplate: [
    'Resignation / termination letter archived',
    'Laptop & company hardware handed over',
    'Company SIM card & mobile handed over',
    'ID Card & access badge returned',
    'Company email & Slack/Drive access revoked',
    'Knowledge transfer & project handover completed',
    'Salary advance balance & final settlement cleared',
    'Exit interview & feedback recorded',
    'Experience / relieving letter issued',
  ],
};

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

export const ENTITIES: readonly string[] = [
  'Shreyas Media',
  'Shreyas Multimedia',
  'Wassap Media',
  'YouWe Media',
  'J Media',
  'Swaas Entertainment',
] as const;

// Legacy defaults for migrating workspaces created before the editable department master.
export const DEPARTMENTS: readonly string[] = [
  'Events & Execution',
  'Digital & Social',
  'Creative & Production',
  'PR & Promotions',
  'Sales & BD',
  'Finance & Accounts',
  'HR & Operations',
] as const;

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
    Math.round(config.employeePf || 0) +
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
    ctcMonthly: Math.round(config.grossSalary + (config.employerPf || 0)),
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

