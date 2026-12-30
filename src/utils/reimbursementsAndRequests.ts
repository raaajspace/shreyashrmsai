import { workspaceStorage } from './workspaceStorage';
import type {
  Employee,
  EmployeeRequestRecord,
  EmployeeRequestTeam,
  LeaveType,
  ReimbursementBill,
  ReimbursementRecord,
  ReimbursementType,
} from '../types/employee';
import { escapeCsvCell, getFullName } from './hrms';

export const REIMBURSEMENTS_STORAGE_KEY = 'shreyas_hrms_reimbursements_v1';
export const EMPLOYEE_REQUESTS_STORAGE_KEY = 'shreyas_hrms_employee_requests_v1';

export const REIMBURSEMENT_TYPES: ReimbursementType[] = [
  'Travel',
  'Stay / Hotel',
  'Logistics',
  'Food & Per Diem',
  'Equipment Rental',
  'Local Conveyance',
  'Event Expense',
  'Other',
];

export const REQUEST_TEAMS: EmployeeRequestTeam[] = ['HR', 'Manager', 'Accounts', 'Admin'];

export const LEAVE_TYPES: LeaveType[] = [
  'Casual Leave',
  'Sick Leave',
  'Earned Leave',
  'Comp-Off',
  'Unpaid Leave',
  'Other',
];

export const ACCEPTED_BILL_EXTENSIONS =
  '.pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx,.csv,.txt';

export const MAX_BILL_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB per file

export function isSafeBillDataUrl(url?: string): boolean {
  if (!url) return false;
  if (
    url.startsWith('data:image/') ||
    url.startsWith('data:application/pdf') ||
    url.startsWith('data:text/') ||
    url.startsWith('data:application/msword') ||
    url.startsWith('data:application/vnd.openxmlformats-officedocument') ||
    url.startsWith('data:application/vnd.ms-excel')
  ) {
    return true;
  }
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTimeReadable(isoOrLocal?: string): string {
  if (!isoOrLocal) return '—';
  const d = new Date(isoOrLocal);
  if (Number.isNaN(d.getTime())) return isoOrLocal;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function computeInclusiveLeaveDays(fromDate: string, toDate: string): number {
  if (!fromDate || !toDate) return 0;
  const start = new Date(`${fromDate}T00:00:00`);
  const end = new Date(`${toDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return diff + 1;
}

export function generatePortalPassword(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export async function readFilesAsReimbursementBills(
  fileList: FileList | File[]
): Promise<{ bills: ReimbursementBill[]; errors: string[] }> {
  const files = Array.from(fileList);
  const bills: ReimbursementBill[] = [];
  const errors: string[] = [];

  for (const file of files) {
    if (file.size > MAX_BILL_SIZE_BYTES) {
      errors.push(`${file.name} exceeds 3 MB limit.`);
      continue;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });
      if (!dataUrl) {
        errors.push(`${file.name} could not be read.`);
        continue;
      }
      bills.push({
        id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString(),
      });
    } catch {
      errors.push(`Failed to read ${file.name}.`);
    }
  }

  return { bills, errors };
}

export function buildReimbursementsCsv(records: ReimbursementRecord[]): string {
  const headers = [
    'ID',
    'Squad ID',
    'Employee Name',
    'Entity',
    'Department',
    'Type',
    'Event Name',
    'Amount (INR)',
    'Date & Time',
    'Description',
    'Approved By',
    'Bills Attached',
    'Status',
    'Submitted By',
    'Reviewed By',
    'Review Remarks',
  ];
  const lines = records.map((r) =>
    [
      r.id,
      r.squadId,
      r.employeeName,
      r.entity,
      r.department,
      r.type,
      r.eventName,
      r.amount,
      r.expenseDateTime,
      r.description,
      r.approvedBy,
      r.bills.length,
      r.status,
      `${r.submittedByName} (${r.submittedByRole})`,
      r.reviewedBy || '',
      r.reviewRemarks || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...lines].join('\n')}`;
}

export function loadReimbursementsFromStorage(): ReimbursementRecord[] {
  try {
    const raw = workspaceStorage.getItem(REIMBURSEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ReimbursementRecord[]) : [];
  } catch {
    return [];
  }
}

export function loadEmployeeRequestsFromStorage(): EmployeeRequestRecord[] {
  try {
    const raw = workspaceStorage.getItem(EMPLOYEE_REQUESTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as EmployeeRequestRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveReimbursementsToStorage(items: ReimbursementRecord[]): void {
  try {
    workspaceStorage.setItem(REIMBURSEMENTS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
}

export function saveEmployeeRequestsToStorage(items: EmployeeRequestRecord[]): void {
  try {
    workspaceStorage.setItem(EMPLOYEE_REQUESTS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
}
