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

export function createSampleReimbursements(employees: Employee[]): ReimbursementRecord[] {
  const active = employees.filter((e) => e.status === 'Active').slice(0, 4);
  if (active.length === 0) return [];
  const now = Date.now();
  const pick = (i: number) => active[i % active.length];
  return [
    {
      id: 'reimb-seed-1',
      employeeId: pick(0).id,
      squadId: pick(0).squadId,
      employeeName: getFullName(pick(0)),
      entity: pick(0).entity,
      department: pick(0).department,
      type: 'Travel',
      amount: 6450,
      description: 'Round-trip flight & airport cab for pre-release event setup in Vizag.',
      eventName: 'Vizag Grand Pre-Release Event',
      expenseDateTime: new Date(now - 3 * 86400000).toISOString().slice(0, 16),
      approvedBy: 'Production Head',
      bills: [],
      status: 'Pending',
      submittedByRole: 'Employee',
      submittedByName: getFullName(pick(0)),
      createdAt: new Date(now - 2 * 86400000).toISOString(),
      updatedAt: new Date(now - 2 * 86400000).toISOString(),
    },
    {
      id: 'reimb-seed-2',
      employeeId: pick(1).id,
      squadId: pick(1).squadId,
      employeeName: getFullName(pick(1)),
      entity: pick(1).entity,
      department: pick(1).department,
      type: 'Stay / Hotel',
      amount: 4200,
      description: '2 nights hotel accommodation during stage rigging & rehearsal.',
      eventName: 'Hyderabad Music Night 2026',
      expenseDateTime: new Date(now - 6 * 86400000).toISOString().slice(0, 16),
      approvedBy: 'Event Manager',
      bills: [],
      status: 'Approved',
      submittedByRole: 'HR',
      submittedByName: 'Raaj',
      reviewedBy: 'Finance Lead',
      reviewedAt: new Date(now - 4 * 86400000).toISOString(),
      reviewRemarks: 'Verified GST invoice and approved for payout.',
      createdAt: new Date(now - 5 * 86400000).toISOString(),
      updatedAt: new Date(now - 4 * 86400000).toISOString(),
    },
    {
      id: 'reimb-seed-3',
      employeeId: pick(2).id,
      squadId: pick(2).squadId,
      employeeName: getFullName(pick(2)),
      entity: pick(2).entity,
      department: pick(2).department,
      type: 'Logistics',
      amount: 2850,
      description: 'Local tempo hire for LED standees, banners & artist welcome kits.',
      eventName: 'Swaas Cultural Fest',
      expenseDateTime: new Date(now - 1 * 86400000).toISOString().slice(0, 16),
      approvedBy: 'Operations Head',
      bills: [],
      status: 'Pending',
      submittedByRole: 'Employee',
      submittedByName: getFullName(pick(2)),
      createdAt: new Date(now - 1 * 86400000).toISOString(),
      updatedAt: new Date(now - 1 * 86400000).toISOString(),
    },
  ];
}

export function createSampleEmployeeRequests(employees: Employee[]): EmployeeRequestRecord[] {
  const active = employees.filter((e) => e.status === 'Active').slice(0, 3);
  if (active.length === 0) return [];
  const now = new Date();
  const iso = (daysOffset: number) => {
    const d = new Date(now.getTime() + daysOffset * 86400000);
    return d.toISOString().slice(0, 10);
  };
  return [
    {
      id: 'req-seed-1',
      employeeId: active[0].id,
      squadId: active[0].squadId,
      employeeName: getFullName(active[0]),
      entity: active[0].entity,
      department: active[0].department,
      requestType: 'leave',
      targetTeam: 'HR',
      subject: 'Casual Leave for Family Function',
      message: 'Requesting 2 days casual leave. Event handover is completed with the team.',
      status: 'Pending',
      leaveType: 'Casual Leave',
      leaveFromDate: iso(4),
      leaveToDate: iso(5),
      leaveDays: 2,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    ...(active[1]
      ? [
          {
            id: 'req-seed-2',
            employeeId: active[1].id,
            squadId: active[1].squadId,
            employeeName: getFullName(active[1]),
            entity: active[1].entity,
            department: active[1].department,
            requestType: 'general' as const,
            targetTeam: 'Accounts' as const,
            subject: 'Form 16 / TDS Summary Copy',
            message: 'Please share the latest TDS deduction summary for my personal tax filing.',
            status: 'Pending' as const,
            createdAt: new Date(now.getTime() - 86400000).toISOString(),
            updatedAt: new Date(now.getTime() - 86400000).toISOString(),
          },
        ]
      : []),
  ];
}
