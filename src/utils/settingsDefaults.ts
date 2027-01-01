import type {
  AdminUser,
  EntityRecord,
  HrKtCategory,
  HrKtItem,
  InternalHrNote,
  InternalNoteCategory,
  PermissionKey,
  WorkspaceDefaults,
  WorkspaceLogEntry,
} from '../types/employee';

export interface PermissionMeta {
  key: PermissionKey;
  label: string;
  description: string;
}

export interface PermissionGroup {
  id: string;
  label: string;
  items: PermissionMeta[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'galaxy',
    label: 'Galaxy Dashboard',
    items: [
      { key: 'galaxy.view', label: 'View Galaxy', description: 'Access live snapshots & headcount metrics' },
      { key: 'galaxy.reminders', label: 'Sticky Notes & Reminders', description: 'Create, edit, pin & delete internal reminders' },
    ],
  },
  {
    id: 'squad',
    label: 'Squad & Onboarding',
    items: [
      { key: 'squad.view', label: 'View Squad Directory', description: 'Browse Active Squad, Interns & Past Squad' },
      { key: 'squad.invite', label: 'Add / Invite Member', description: 'Send Hola links & run AI resume scan' },
      { key: 'squad.edit', label: 'Edit Squad Details', description: 'Modify general employee records & status' },
      { key: 'squad.publishDrafts', label: 'Review & Publish Drafts', description: 'Open Drafts / Queue and publish to Active' },
      { key: 'squad.exitInitiate', label: 'Mark Resigned / Terminate', description: 'Initiate exit workflow and upload letters' },
      { key: 'squad.export', label: 'Export / Print / Share Data', description: 'Download CSV/JSON or print employee files' },
    ],
  },
  {
    id: 'employee-portal',
    label: 'Employee Portal Access',
    items: [
      { key: 'employeePortal.configure', label: 'Configure Employee Login', description: 'Create login credentials for active employees' },
      { key: 'employeePortal.editUsername', label: 'Edit Employee Username', description: 'Change an existing employee portal username' },
      { key: 'employeePortal.resetPassword', label: 'Reset Employee Password', description: 'Set a new password; grants sensitive access to employee accounts' },
      { key: 'employeePortal.toggleAccess', label: 'Enable / Disable Portal Access', description: 'Allow or block employee sign-in' },
    ],
  },
  {
    id: 'profile',
    label: 'Employee Profile Modules',
    items: [
      { key: 'profile.viewPersonal', label: 'View Personal & Bank', description: 'View personal, contact, IDs & bank details' },
      { key: 'profile.editPersonal', label: 'Edit Personal & Bank', description: 'Update personal, contact, IDs & bank details' },
      { key: 'profile.documents', label: 'Documents Vault', description: 'Upload, edit, view & delete employee docs' },
      { key: 'profile.assets', label: 'Assets & Handover', description: 'Assign laptops/SIMs, photos & mark handovers' },
      { key: 'profile.revisions', label: 'Salary & Role Revisions', description: 'Record salary & designation revision history' },
      { key: 'profile.notes', label: 'Employee Notes', description: 'Read, add, pin & delete profile notes' },
    ],
  },
  {
    id: 'specialDays',
    label: 'Special Days',
    items: [
      { key: 'specialDays.view', label: 'View Birthdays & Anniversaries', description: 'Browse grids and send wishes' },
      { key: 'specialDays.manageFestivals', label: 'Configure Festivals', description: 'Add, edit & delete company festivals' },
    ],
  },
  {
    id: 'payroll',
    label: 'Payroll & Advances',
    items: [
      { key: 'payroll.view', label: 'View Payroll & Payslips', description: 'View salary breakdowns & saved payslips' },
      { key: 'payroll.configureSalary', label: 'Configure Salary', description: 'Edit gross, basic, HRA, PF, TDS, PT & LOP' },
      { key: 'payroll.manageAdvances', label: 'Manage Salary Advances', description: 'Add advances, proofs & recovery schedules' },
      { key: 'payroll.generate', label: 'Generate Payroll / Payslips', description: 'Run monthly payroll generator' },
    ],
  },
  {
    id: 'formalities',
    label: 'Formalities Checklists',
    items: [
      { key: 'formalities.entry', label: 'Entry Checklist', description: 'Track & complete new joiner onboarding steps' },
      { key: 'formalities.exit', label: 'Exit Checklist', description: 'Track clearance steps & move to Past Squad' },
    ],
  },
  {
    id: 'workspaceTools',
    label: 'Letters, Content & Insurance',
    items: [
      { key: 'letters.manage', label: 'Letters', description: 'Access offer, relieving & official letter templates' },
      { key: 'contentWriter.use', label: 'Content Writer', description: 'Draft announcements, policies & HR copy' },
      { key: 'insurances.manage', label: 'Insurances', description: 'Update insurance policies & upload ID cards' },
      { key: 'assets.manage', label: 'Asset Management', description: 'Manage company assets, invoices, warranty alerts, repairs, transfers & exit clearance' },
      { key: 'mediaManager.view', label: 'Media Manager', description: 'Browse & search centralized KYC, bank, photo & letter folders' },
      { key: 'app.manage', label: 'App Management', description: 'Manage app announcements, banners, updates, and Feed moderation' },
      { key: 'engagement.rewards', label: 'Rewards', description: 'Manage reward ledger, adjustments and store' },
      { key: 'engagement.events', label: 'Event participation', description: 'Verify and approve event contributions' },
      { key: 'engagement.ideas', label: 'Ideas', description: 'Review employee ideas' },
      { key: 'engagement.jobs', label: 'Jobs and referrals', description: 'Publish vacancies and review applications' },
      { key: 'engagement.dna', label: 'Shreyas DNA', description: 'Manage policies and acknowledgements' },
      { key: 'engagement.incidents', label: 'Speak Up', description: 'Review non-PoSH incident cases' },
      { key: 'engagement.posh', label: 'Confidential PoSH review', description: 'Review restricted PoSH cases' },
      { key: 'contacts.manage', label: 'Contacts Directory', description: 'Browse published employee contacts (personal details require separate permission)' },
      { key: 'reimbursements.manage', label: 'Event Reimbursements', description: 'Add, verify, approve & delete employee event expense reimbursements' },
      { key: 'requests.manage', label: 'Requests & Approvals Inbox', description: 'Approve bank updates, leave applications & employee team requests' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings & Governance',
    items: [
      { key: 'settings.entities', label: 'Entities & Letterheads', description: 'Manage entities, logos, letterheads & IDs' },
      { key: 'settings.roles', label: 'Roles & Permissions', description: 'Create/edit admin accounts & permissions' },
      { key: 'settings.checklists', label: 'Asset Types & Templates', description: 'Edit asset types, checklists & defaults' },
      { key: 'settings.logs', label: 'Activity Logs', description: 'View & export workspace audit logs' },
      { key: 'settings.internalNotes', label: 'Internal HR Notes', description: 'Access confidential HR internal notes' },
      { key: 'settings.kt', label: 'KT of HR / SOPs', description: 'Manage HR knowledge transfer & SOP playbooks' },
      { key: 'settings.database', label: 'Database Connection & Backup', description: 'Configure Supabase/server DB sync, backups & fresh reset' },
      { key: 'settings.customFields', label: 'Custom Fields & Feature Customizer', description: 'Create and manage custom fields across all workspace modules' },
    ],
  },
];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_GROUPS.flatMap((g) =>
  g.items.map((item) => item.key)
);

export const ROLE_PRESETS: Array<{ name: string; permissions: PermissionKey[] }> = [
  {
    name: 'Super Admin',
    permissions: ALL_PERMISSION_KEYS,
  },
  {
    name: 'HR Manager',
    permissions: [
      'galaxy.view',
      'galaxy.reminders',
      'squad.view',
      'squad.invite',
      'squad.edit',
      'squad.publishDrafts',
      'squad.exitInitiate',
      'squad.export',
      'profile.viewPersonal',
      'profile.editPersonal',
      'profile.documents',
      'profile.assets',
      'profile.revisions',
      'profile.notes',
      'specialDays.view',
      'specialDays.manageFestivals',
      'payroll.view',
      'formalities.entry',
      'formalities.exit',
      'letters.manage',
      'contentWriter.use',
      'insurances.manage',
      'mediaManager.view',
      'contacts.manage',
      'reimbursements.manage',
      'requests.manage',
      'settings.checklists',
      'settings.internalNotes',
      'settings.kt',
    ],
  },
  {
    name: 'Payroll Officer',
    permissions: [
      'galaxy.view',
      'squad.view',
      'squad.export',
      'profile.viewPersonal',
      'profile.revisions',
      'payroll.view',
      'payroll.configureSalary',
      'payroll.manageAdvances',
      'payroll.generate',
      'insurances.manage',
      'reimbursements.manage',
      'requests.manage',
      'mediaManager.view',
      'settings.logs',
    ],
  },
  {
    name: 'Recruiter / Onboarding',
    permissions: [
      'galaxy.view',
      'galaxy.reminders',
      'squad.view',
      'squad.invite',
      'squad.publishDrafts',
      'profile.viewPersonal',
      'profile.documents',
      'profile.assets',
      'specialDays.view',
      'formalities.entry',
      'contentWriter.use',
      'contacts.manage',
      'settings.kt',
    ],
  },
  {
    name: 'Viewer (Read-Only)',
    permissions: [
      'galaxy.view',
      'squad.view',
      'specialDays.view',
      'profile.viewPersonal',
    ],
  },
];

export const INTERNAL_NOTE_CATEGORIES: InternalNoteCategory[] = [
  'Policy',
  'Compliance',
  'Vendor',
  'Management',
  'Confidential',
  'General',
];

export const HR_KT_CATEGORIES: HrKtCategory[] = [
  'Onboarding',
  'Payroll',
  'Statutory & Tax',
  'Offboarding & F&F',
  'Insurance & Claims',
  'Assets & IT',
  'Vendors & Contacts',
  'Systems & Access',
  'General SOP',
];

export function makeSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback non-empty deterministic digest only for environments without SubtleCrypto
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function hasPermission(
  permissions: PermissionKey[] | null | undefined,
  key: PermissionKey
): boolean {
  if (!permissions) return true; // System owner full access
  return permissions.includes(key);
}

export function isSafeImageOrDocUrl(url?: string): boolean {
  if (!url) return false;
  if (
    url.startsWith('data:image/') ||
    url.startsWith('data:application/pdf') ||
    url.startsWith('data:text/') ||
    url.startsWith('blob:')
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
