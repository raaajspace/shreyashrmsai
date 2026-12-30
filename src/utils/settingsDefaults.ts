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
      { key: 'contacts.manage', label: 'Contacts Directory', description: 'Add, edit, search & manage external and HR contacts' },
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

export const DEFAULT_WORKSPACE_DEFAULTS: WorkspaceDefaults = {
  organizationName: 'Shreyas Media Group',
  hrEmail: 'hr@shreyasmedia.com',
  hrPhone: '+91 98480 12345',
  headquartersAddress: 'Plot 42, Jubilee Hills, Road No. 36, Hyderabad, Telangana 500033',
  defaultWorkingDays: 26,
  defaultEmployeePf: 1800,
  defaultEmployerPf: 1800,
  defaultPt: 200,
  payrollCutoffDay: 26,
  payslipFooterNote: 'This is a computer-generated payslip issued by Shreyas Media HRMS and does not require a physical signature.',
  holaWelcomeHeadline: 'Shreyas Squad Welcomes You',
  holaTermsSummary: 'By completing onboarding, you confirm that all submitted details and proofs are authentic and agree to Shreyas Media workplace guidelines and confidentiality standards.',
};

export function createDefaultEntities(): EntityRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ent-1',
      entityId: 'ENT-001',
      name: 'Shreyas Media',
      legalName: 'Shreyas Media Private Limited',
      address: 'Plot 42, Jubilee Hills, Road No. 36, Hyderabad, Telangana 500033',
      phone: '+91 40 2355 8899',
      email: 'connect@shreyasmedia.com',
      description: 'Flagship live events, celebrity management, audio launches, and entertainment production house.',
      remarks: 'Primary entity for event ops & core leadership payroll.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ent-2',
      entityId: 'ENT-002',
      name: 'Shreyas Multimedia',
      legalName: 'Shreyas Multimedia Private Limited',
      address: 'Plot 42, Jubilee Hills, Road No. 36, Hyderabad, Telangana 500033',
      phone: '+91 40 2355 8810',
      email: 'multimedia@shreyasmedia.com',
      description: 'Content production, post-production studio, and film marketing creative services.',
      remarks: 'Studio gear and camera assets mapped primarily here.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ent-3',
      entityId: 'ENT-003',
      name: 'Wassap Media',
      legalName: 'Wassap Media Private Limited',
      address: 'Madhuvihar, 5th Floor, Jubilee Hills Road No 7, Hyderabad, India',
      phone: '+91 98490 44112',
      email: 'hello@wassapmedia.com',
      description: 'Digital marketing, meme networks, social campaigns, and viral creator partnerships.',
      remarks: 'High-volume freelance and intern cohorts.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ent-4',
      entityId: 'ENT-004',
      name: 'YouWe Media',
      legalName: 'YouWe Media Private Limited',
      address: 'Jubilee Hills, Road No. 7, Hyderabad, Telangana 500033',
      phone: '+91 98490 44115',
      email: 'team@youwemedia.com',
      description: 'Influencer management, YouTube channel monetization, and brand integrations.',
      remarks: 'Separate GST billing series maintained by finance.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ent-5',
      entityId: 'ENT-005',
      name: 'J Media',
      legalName: 'J Media Entertainment LLP',
      address: 'Banjara Hills, Road No. 12, Hyderabad, Telangana 500034',
      phone: '+91 40 2355 8822',
      email: 'pr@jmedia.in',
      description: 'PR, press conferences, theatrical promotions, and pan-India media relations.',
      remarks: 'Travel & media kit reimbursements handled monthly.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ent-6',
      entityId: 'ENT-006',
      name: 'Swaas Entertainment',
      legalName: 'Swaas Entertainment Private Limited',
      address: 'Plot 42, Jubilee Hills, Road No. 36, Hyderabad, Telangana 500033',
      phone: '+91 40 2355 8830',
      email: 'info@swaasentertainment.com',
      description: 'Concerts, IP festivals, touring shows, and international stage productions.',
      remarks: 'Overseas event crew contracts require passport copies in vault.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultInternalNotes(): InternalHrNote[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'inote-1',
      title: 'FY 2026–27 Holiday & Optional Leave Policy',
      category: 'Policy',
      content: 'All full-time squad members receive public holidays listed in Special Days > Festivals plus 2 optional holidays with 3 days prior intimation to their POC.',
      pinned: true,
      author: 'raaaj',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'inote-2',
      title: 'Group Medical Insurance TPA Escalation',
      category: 'Vendor',
      content: 'For urgent cashless hospitalization queries outside working hours, keep employee policy number & member ID handy from their profile Insurances tab before calling the TPA desk.',
      pinned: false,
      author: 'raaaj',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'inote-3',
      title: 'Salary Advance Approval Guardrail',
      category: 'Management',
      content: 'Advances above ₹25,000 require management approval note and proof of transaction uploaded inside Salary > Advances before payroll cutoff.',
      pinned: true,
      author: 'raaaj',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultHrKtItems(): HrKtItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'kt-1',
      title: 'End-to-End Onboarding & Hola Link Review',
      category: 'Onboarding',
      owner: 'HR Operations',
      frequency: 'Event-driven',
      status: 'Verified',
      sopSteps:
        '1. Click Add / Invite Squad Member and enter Name, Mobile & Email.\n2. Share the generated Hola link via WhatsApp/Email (or use AI Fill to scan resume).\n3. Review submitted data inside Squad > Drafts / Queue.\n4. Assign Squad ID, Entity, Department, Designation, POC, Company Email, Joining Date & upload signed Offer Letter.\n5. Configure initial salary structure and click Publish to Active Squad.\n6. Complete Entry Checklist steps in Formalities > Entry Checklist.',
      contactsOrLinks: 'Hola URL pattern: /?hola=<token>\nAsset handover desk: Admin Team (Floor 2)',
      updatedBy: 'raaaj',
      updatedAt: now,
    },
    {
      id: 'kt-2',
      title: 'Monthly Payroll & Advance Recovery Cycle',
      category: 'Payroll',
      owner: 'Payroll Officer',
      frequency: 'Monthly',
      status: 'Verified',
      sopSteps:
        '1. Freeze LOP days and new salary revisions by the 26th of each month.\n2. Verify active Salary Advances and confirm monthly deduction amount matches signed approval.\n3. Confirm PF (Employee/Employer), TDS, and PT figures on each profile.\n4. Generate monthly payslips and verify net salary total against bank batch sheet.\n5. Release payslips on the 1st working day of the following month.',
      contactsOrLinks: 'Finance escalation: accounts@shreyasmedia.com',
      updatedBy: 'raaaj',
      updatedAt: now,
    },
    {
      id: 'kt-3',
      title: 'Exit Formalities, Asset Handover & F&F Settlement',
      category: 'Offboarding & F&F',
      owner: 'HR Manager',
      frequency: 'Event-driven',
      status: 'Verified',
      sopSteps:
        '1. Open employee card/profile and click Mark Resigned or Terminate.\n2. Record decision date, last working date, reason, internal notes & upload letter.\n3. Employee automatically moves to Formalities > Exit Checklist.\n4. Record return of Laptop, SIM Card, Mobile & ID Badge under Profile > Assets (Handover button).\n5. Revoke company email, Drive & Slack access.\n6. Once all checklist items are marked done, click Move to Past Squad.',
      contactsOrLinks: 'IT revocation contact: it@shreyasmedia.com',
      updatedBy: 'raaaj',
      updatedAt: now,
    },
    {
      id: 'kt-4',
      title: 'Annual Group Insurance Renewal & Card Upload',
      category: 'Insurance & Claims',
      owner: 'HR Operations',
      frequency: 'Quarterly',
      status: 'Needs Review',
      sopSteps:
        '1. Export Active Squad roster excluding Interns/Freelance unless explicitly covered.\n2. Submit additions/deletions to the broker on the 5th of every month.\n3. Upload updated member ID cards inside each employee profile > Insurances tab.\n4. Track policy expiry date in Galaxy Reminders 30 days ahead of renewal.',
      contactsOrLinks: 'Broker TPA Helpline: 1800-425-9900',
      updatedBy: 'raaaj',
      updatedAt: now,
    },
  ];
}

export function createDefaultWorkspaceLogs(): WorkspaceLogEntry[] {
  return [
    {
      id: 'wlog-init-1',
      timestamp: new Date().toISOString(),
      actor: 'raaaj',
      section: 'Settings',
      action: 'Workspace Initialized',
      details: 'Loaded 6 Shreyas Group entities, default role presets, HR KT SOPs, and checklist templates.',
    },
  ];
}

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

export function createBuiltinOwnerSummary(): Omit<AdminUser, 'passwordSalt' | 'passwordHash'> {
  return {
    id: 'admin-owner-raaaj',
    name: 'Raaj (Super Admin)',
    username: 'raaaj',
    roleName: 'Super Admin',
    entityScope: 'ALL',
    permissions: ALL_PERMISSION_KEYS,
    active: true,
    isSystemOwner: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
  };
}
