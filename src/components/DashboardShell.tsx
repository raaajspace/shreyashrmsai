import {DepartmentsProvider} from './DepartmentsContext';
import {DEPARTMENTS_STORAGE_KEY,resolveDepartments,validateDepartmentUpdate,renameAssignedDepartments,renameStagedDepartments,isAssignableDepartment,type DepartmentRecord} from '../utils/departments';
import { workspaceStorage } from '../utils/workspaceStorage';
import { createScopedPatch, type ScopePatch } from '../utils/roleScope';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, ChevronRight, Database, Lock, LogOut, Menu, Search } from 'lucide-react';
import { AiQuickWriterDrawer } from './AiQuickWriterDrawer';
import { AssetManagementView } from './AssetManagementView';
import { BrandMark } from './BrandMark';
import { ContactsView } from './ContactsView';
import { ContentImageView } from './ContentImageView';
import { ContentWriterView } from './ContentWriterView';
import { DraftsQueueView } from './DraftsQueueView';
import { EmployeeProfile } from './EmployeeProfile';
import { FormalitiesView } from './FormalitiesView';
import { GalaxyView } from './GalaxyView';
import { holaRequest, inviteUrl, shareableInvite, type InviteVersion, type InviteList } from '../utils/holaApi';
import { blankEmployee } from '../utils/roleScope';
import { InsurancesView } from './InsurancesView';
import { InviteSquadModal } from './InviteSquadModal';
import { LettersView } from './LettersView';
import { LiveHeaderClock } from './LiveHeaderClock';
import { ADMINS_STORAGE_KEY } from './LoginScreen';
import { MediaManagerView } from './MediaManagerView';
import { NotificationPanel } from './NotificationPanel';
import { PayrollGeneratorView } from './PayrollGeneratorView';
import { ReimbursementsView } from './ReimbursementsView';
import { RequestsInboxView } from './RequestsInboxView';
import { SalarySheetGeneratorView } from './SalarySheetGeneratorView';
import { SettingsView, type SettingsTabId } from './SettingsView';
import { Sidebar } from './Sidebar';
import { SpecialDaysView } from './SpecialDaysView';
import { SquadDirectory, type ExitActionPayload } from './SquadDirectory';
import { TrashView, type TrashedEmployeeEntry } from './TrashView';
import { UniversalSearchModal } from './UniversalSearchModal';
import { DEFAULT_VIEW_ID, findParentId, resolveActiveView } from '../config/navigation';
import { CustomFieldsProvider } from '../context/CustomFieldsContext';
import { generateDummyWorkspaceBundle } from '../data/dummyDataGenerator';
import { createSeedEmployees } from '../data/seedEmployees';
import type {
  AdminReminder,
  AdminUser,
  AppSettings,
  ContactRecord,
  CustomFieldDefinition,
  CustomFieldValuesMap,
  DatabaseSyncPreferences,
  DepartmentName,
  DesignationRevision,
  Employee,
  EmployeeAsset,
  EmployeeDocument,
  EmployeeRequestRecord,
  EmploymentType,
  EntityName,
  EntityRecord,
  Festival,
  GeneratedPosterRecord,
  HrKtItem,
  InsuranceDetails,
  InternalHrNote,
  InviteRecord,
  LetterTemplate,
  ManagedAsset,
  PayrollRunRecord,
  PayslipRecord,
  PayslipTemplateConfig,
  PermissionKey,
  PosterTemplate,
  ReimbursementRecord,
  SalaryAdvance,
  SalaryConfig,
  SalaryRevision,
  WorkspaceDefaults,
  WorkspaceLogEntry,
} from '../types/employee';
import {
  COVER_IMAGES,
  DEFAULT_APP_SETTINGS,
  calculateSalaryBreakdown,
  createDefaultFestivals,
  createDefaultReminders,
  generateNextSquadId,
  getFullName,
  getMonthlyAdvanceDeduction,
  makeLogId,
} from '../utils/hrms';
import {
  DEFAULT_WORKSPACE_DEFAULTS,
  createDefaultEntities,
  createDefaultHrKtItems,
  createDefaultInternalNotes,
  createDefaultWorkspaceLogs,
  hasPermission,
} from '../utils/settingsDefaults';
import { DEFAULT_PAYSLIP_TEMPLATE } from '../utils/payslipUtils';
import {
  buildActiveEmployeeFromImport,
  type BulkImportRowData,
  type StagedImportRow,
} from '../utils/bulkImportUtils';
import { createDefaultLetterTemplates } from '../utils/letterDefaults';
import {
  CONTACTS_STORAGE_KEY,
  createDefaultContacts,
} from '../utils/contactsDefaults';
import {
  GENERATED_POSTERS_STORAGE_KEY,
  POSTER_TEMPLATES_STORAGE_KEY,
  createDefaultPosterTemplates,
} from '../utils/posterDefaults';
import {
  hasActivePayslipForMonth,
  type PayrollDraftRow,
} from '../utils/salarySheetUtils';
import {
  CUSTOM_FIELDS_STORAGE_KEY,
  CUSTOM_FIELD_VALUES_STORAGE_KEY,
  createDefaultCustomFields,
  loadCustomFields,
  loadCustomFieldValues,
} from '../utils/customFields';
import {
  ASSETS_STORAGE_KEY,
  createDefaultManagedAssets,
} from '../utils/assetManagementUtils';
import { createDefaultAiLlms, saveAiLlmConfigs } from '../utils/aiRouter';
import {
  loadDatabaseSyncPrefs,
  pushWorkspaceToDatabase,
  saveDatabaseSyncPrefs,
  type WorkspaceSnapshotPayload,
} from '../utils/databaseSync';
import {
  EMPLOYEE_REQUESTS_STORAGE_KEY,
  REIMBURSEMENTS_STORAGE_KEY,
  createSampleEmployeeRequests,
  createSampleReimbursements,
} from '../utils/reimbursementsAndRequests';

export const EMP_STORAGE_KEY = 'shreyas_hrms_employees_v2';
export const INVITES_STORAGE_KEY = 'shreyas_hrms_invites_v1';
export const SETTINGS_STORAGE_KEY = 'shreyas_hrms_settings_v1';
export const FESTIVALS_STORAGE_KEY = 'shreyas_hrms_festivals_v1';
export const REMINDERS_STORAGE_KEY = 'shreyas_hrms_reminders_v1';
export const READ_NOTIFS_STORAGE_KEY = 'shreyas_hrms_read_notifs_v1';
export const ENTITIES_STORAGE_KEY = 'shreyas_hrms_entities_v1';
export const WORKSPACE_LOGS_STORAGE_KEY = 'shreyas_hrms_workspace_logs_v1';
export const INTERNAL_NOTES_STORAGE_KEY = 'shreyas_hrms_internal_notes_v1';
export const HR_KT_STORAGE_KEY = 'shreyas_hrms_kt_v1';
export const WORKSPACE_DEFAULTS_STORAGE_KEY = 'shreyas_hrms_defaults_v1';
export const PAYSLIP_TEMPLATE_STORAGE_KEY = 'shreyas_hrms_payslip_template_v1';
export const PAYROLL_RUNS_STORAGE_KEY = 'shreyas_hrms_payroll_runs_v1';
export const PAYROLL_DRAFTS_STORAGE_KEY = 'shreyas_hrms_payroll_drafts_v1';
export const LETTERS_STORAGE_KEY = 'shreyas_hrms_letters_v1';
export const BULK_IMPORT_STORAGE_KEY = 'shreyas_hrms_bulk_import_v1';
export const ACTIVE_COMPANY_STORAGE_KEY = 'shreyas_hrms_active_company_v1';

interface DashboardShellProps {
  username: string;
  displayName: string;
  roleName: string;
  permissions: PermissionKey[] | null;
  onSignOut: () => void;
  scoped?: {workspaceKey:string;updatedAt:string;save:(patch:ScopePatch)=>Promise<void>;reload:()=>Promise<void>;adoptVersion:(previous:string,next:string)=>void};
}

function loadEmployees(): Employee[] {
  try {
    const raw = workspaceStorage.getItem(EMP_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed as Employee[];
      }
    }
  } catch {
    // Fallback
  }
  return [];
}

function loadInvites(): InviteRecord[] {
  try {
    const raw = workspaceStorage.getItem(INVITES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as InviteRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return [];
}

function loadSettings(): AppSettings {
  try {
    const raw = workspaceStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        assetTypes: Array.isArray(parsed.assetTypes)
          ? parsed.assetTypes
          : DEFAULT_APP_SETTINGS.assetTypes,
        entryChecklistTemplate: Array.isArray(parsed.entryChecklistTemplate)
          ? parsed.entryChecklistTemplate
          : DEFAULT_APP_SETTINGS.entryChecklistTemplate,
        exitChecklistTemplate: Array.isArray(parsed.exitChecklistTemplate)
          ? parsed.exitChecklistTemplate
          : DEFAULT_APP_SETTINGS.exitChecklistTemplate,
      };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_APP_SETTINGS;
}

function loadFestivals(): Festival[] {
  try {
    const raw = workspaceStorage.getItem(FESTIVALS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Festival[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return createDefaultFestivals();
}

function loadReminders(): AdminReminder[] {
  try {
    const raw = workspaceStorage.getItem(REMINDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AdminReminder[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return createDefaultReminders();
}

function loadReadNotifs(): string[] {
  try {
    const raw = workspaceStorage.getItem(READ_NOTIFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return [];
}

function loadJsonArray<T>(key: string, fallback: () => T[]): T[] {
  try {
    const raw = workspaceStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as T[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return fallback();
}

function loadPayrollDrafts(): Record<string, PayrollDraftRow> {
  try {
    const raw = workspaceStorage.getItem(PAYROLL_DRAFTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, PayrollDraftRow>;
      }
    }
  } catch {
    // Fallback
  }
  return {};
}

function loadWorkspaceDefaults(): WorkspaceDefaults {
  try {
    const raw = workspaceStorage.getItem(WORKSPACE_DEFAULTS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_WORKSPACE_DEFAULTS, ...(JSON.parse(raw) as Partial<WorkspaceDefaults>) };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_WORKSPACE_DEFAULTS;
}

function loadPayslipTemplate(): PayslipTemplateConfig {
  try {
    const raw = workspaceStorage.getItem(PAYSLIP_TEMPLATE_STORAGE_KEY);
    if (raw) {
      return {
        ...DEFAULT_PAYSLIP_TEMPLATE,
        ...(JSON.parse(raw) as Partial<PayslipTemplateConfig>),
      };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_PAYSLIP_TEMPLATE;
}

export function buildDraftEmployeeRecord(params: {
  name: string;
  mobile: string;
  email: string;
  extracted?: Partial<Employee>;
  inviteToken?: string;
  sourceLabel: string;
}): Employee {
  const parts = params.name.trim().split(/\s+/);
  const defaultFirst = parts[0] || 'New';
  const defaultLast = parts.slice(1).join(' ');
  const ext = params.extracted || {};

  return {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    squadId: 'PENDING',
    entity: ext.entity || '',
    department: ext.department || '',
    designation: ext.designation || 'Pending Assignment',
    employmentType: ext.employmentType || 'Full-Time',
    status: 'Draft',
    sourceInviteToken: params.inviteToken,
    dpDataUrl: ext.dpDataUrl,
    dpColor: '#0b57d0',
    coverUrl: COVER_IMAGES[Math.floor(Math.random() * COVER_IMAGES.length)],

    firstName: ext.firstName || defaultFirst,
    lastName: ext.lastName || defaultLast,
    nickname: ext.nickname || ext.firstName || defaultFirst,
    fatherName: ext.fatherName || '',
    motherName: ext.motherName || '',
    dob: ext.dob || '',
    gender: ext.gender || 'Male',
    maritalStatus: ext.maritalStatus || 'Single',
    bloodGroup: ext.bloodGroup || 'O+',

    email: ext.email || params.email,
    phone: ext.phone || params.mobile,
    altPhone: ext.altPhone || '',
    whatsapp: ext.whatsapp || params.mobile,
    emergencyContactName: ext.emergencyContactName || '',
    emergencyPhone: ext.emergencyPhone || '',
    permanentAddress: ext.permanentAddress || '',
    currentAddress: ext.currentAddress || '',

    qualification: ext.qualification || '',
    joiningDate: ext.joiningDate || new Date().toISOString().slice(0, 10),
    previousCompany: ext.previousCompany || '',
    previousCtc: ext.previousCtc || '',

    accountHolderName:
      ext.accountHolderName || `${ext.firstName || defaultFirst} ${ext.lastName || defaultLast}`.trim(),
    accountNumber: ext.accountNumber || '',
    ifscCode: ext.ifscCode || '',
    bankBranch: ext.bankBranch || '',
    upiId: ext.upiId || '',
    aadharNumber: ext.aadharNumber || '',
    panNumber: ext.panNumber || '',

    linkedin: ext.linkedin || '',
    facebook: ext.facebook || '',
    instagram: ext.instagram || '',
    twitter: ext.twitter || '',
    otherSocial: ext.otherSocial || '',
    hobbies: ext.hobbies || '',
    languagesKnown: ext.languagesKnown || '',
    shirtSize: ext.shirtSize || 'M',
    careerGoal: ext.careerGoal || '',
    openBoxNote: ext.openBoxNote || '',

    documents: ext.documents || [],
    salaryConfig: {
      grossSalary: 0,
      basicSalary: 0,
      hra: 0,
      otherAllowances: 0,
      employeePf: 0,
      employerPf: 0,
      tds: 0,
      pt: 0,
      workingDays: 26,
      lopDays: 0,
    },
    salaryAdvances: [],
    payslips: [],
    insurance: {
      provider: 'Pending Assignment',
      policyNumber: '',
      memberId: '',
      planType: 'Individual Comprehensive',
      sumInsured: 500000,
      validFrom: new Date().toISOString().slice(0, 10),
      validTill: '',
      tpaContact: '1800-425-9900',
    },
    activityLogs: [
      {
        id: makeLogId(),
        timestamp: new Date().toISOString(),
        actor: params.sourceLabel,
        action: 'Added to Drafts / Queue',
        section: 'Drafts / Queue',
        details: `Created via ${params.sourceLabel}. Ready for HR review & publishing.`,
      },
    ],
    notes: [],
    salaryRevisions: [],
    designationRevisions: [],
    assets: [],
    entryChecklist: [],
    exitChecklist: [],
  };
}

export function DashboardShell({
  username,
  displayName,
  roleName,
  permissions,
  onSignOut,
  scoped,
}: DashboardShellProps) {
  const [employees, setEmployees] = useState<Employee[]>(() => loadEmployees());
  const [invites, setInvites] = useState<InviteRecord[]>(() => loadInvites());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [festivals, setFestivals] = useState<Festival[]>(() => loadFestivals());
  const [reminders, setReminders] = useState<AdminReminder[]>(() => loadReminders());
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => loadReadNotifs());
  const [entities, setEntities] = useState<EntityRecord[]>(() =>
    loadJsonArray(ENTITIES_STORAGE_KEY, createDefaultEntities)
  );
  const [departments,setDepartments]=useState<DepartmentRecord[]>(()=>loadJsonArray(DEPARTMENTS_STORAGE_KEY,()=>resolveDepartments(undefined,employees)));
  const [admins, setAdmins] = useState<AdminUser[]>(() =>
    loadJsonArray(ADMINS_STORAGE_KEY, () => [])
  );
  const [workspaceLogs, setWorkspaceLogs] = useState<WorkspaceLogEntry[]>(() =>
    loadJsonArray(WORKSPACE_LOGS_STORAGE_KEY, createDefaultWorkspaceLogs)
  );
  const [internalNotes, setInternalNotes] = useState<InternalHrNote[]>(() =>
    loadJsonArray(INTERNAL_NOTES_STORAGE_KEY, createDefaultInternalNotes)
  );
  const [ktItems, setKtItems] = useState<HrKtItem[]>(() =>
    loadJsonArray(HR_KT_STORAGE_KEY, createDefaultHrKtItems)
  );
  const [workspaceDefaults, setWorkspaceDefaults] = useState<WorkspaceDefaults>(() =>
    loadWorkspaceDefaults()
  );
  const [payslipTemplate, setPayslipTemplate] = useState<PayslipTemplateConfig>(() =>
    loadPayslipTemplate()
  );
  const [payrollRuns, setPayrollRuns] = useState<PayrollRunRecord[]>(() =>
    loadJsonArray(PAYROLL_RUNS_STORAGE_KEY, () => [])
  );
  const [sharedPayrollDrafts, setSharedPayrollDrafts] = useState<Record<string, PayrollDraftRow>>(
    () => loadPayrollDrafts()
  );
  const [salarySheetSeed, setSalarySheetSeed] = useState<{
    entityName?: string;
    monthValue?: string;
  }>({});
  const [letterTemplates, setLetterTemplates] = useState<LetterTemplate[]>(() =>
    loadJsonArray(LETTERS_STORAGE_KEY, createDefaultLetterTemplates)
  );
  const [stagedImports, setStagedImports] = useState<StagedImportRow[]>(() =>
    loadJsonArray(BULK_IMPORT_STORAGE_KEY, () => [])
  );
  const [posterTemplates, setPosterTemplates] = useState<PosterTemplate[]>(() =>
    loadJsonArray(POSTER_TEMPLATES_STORAGE_KEY, createDefaultPosterTemplates)
  );
  const [generatedPosters, setGeneratedPosters] = useState<GeneratedPosterRecord[]>(() =>
    loadJsonArray(GENERATED_POSTERS_STORAGE_KEY, () => [])
  );
  const [contacts, setContacts] = useState<ContactRecord[]>(() =>
    loadJsonArray(CONTACTS_STORAGE_KEY, createDefaultContacts)
  );
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>(() =>
    loadCustomFields()
  );
  const [customFieldValues, setCustomFieldValues] = useState<CustomFieldValuesMap>(() =>
    loadCustomFieldValues()
  );
  const [managedAssets, setManagedAssets] = useState<ManagedAsset[]>(() =>
    loadJsonArray(ASSETS_STORAGE_KEY, () => createDefaultManagedAssets(employees))
  );
  const [reimbursements, setReimbursements] = useState<ReimbursementRecord[]>(() =>
    loadJsonArray(REIMBURSEMENTS_STORAGE_KEY, () => createSampleReimbursements(employees))
  );
  const [employeeRequests, setEmployeeRequests] = useState<EmployeeRequestRecord[]>(() =>
    loadJsonArray(EMPLOYEE_REQUESTS_STORAGE_KEY, () => createSampleEmployeeRequests(employees))
  );
  const [trashedEmployees, setTrashedEmployees] = useState<TrashedEmployeeEntry[]>(() =>
    loadJsonArray('shreyas_hrms_trash_v1', () => [])
  );
  const [universalSearchOpen, setUniversalSearchOpen] = useState(false);
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState<string>(() => {
    try {
      return workspaceStorage.getItem(ACTIVE_COMPANY_STORAGE_KEY) || 'ALL';
    } catch {
      return 'ALL';
    }
  });
  const [dbSyncPrefs, setDbSyncPrefs] = useState<DatabaseSyncPreferences>(loadDatabaseSyncPrefs);
  const hasMountedAutoSyncRef = useRef(false);
  const suppressNextAutoSyncRef = useRef(false);

  // Both verified hosted roles have full access. Legacy browser admin
  // records never determine server permissions or tenant scope.
  const lockedCompanyName: string | null = null;

  const activeCompany = useMemo(() => {
    if (lockedCompanyName) return lockedCompanyName;
    if (selectedCompanyFilter === 'ALL') return 'ALL';
    const exists = entities.some(
      (e) => e.name.toLowerCase() === selectedCompanyFilter.toLowerCase()
    );
    return exists ? selectedCompanyFilter : 'ALL';
  }, [entities, lockedCompanyName, selectedCompanyFilter]);

  const scopedEmployees = useMemo(() => {
    if (activeCompany === 'ALL') return employees;
    const key = activeCompany.toLowerCase();
    return employees.filter((e) => e.entity.toLowerCase() === key);
  }, [activeCompany, employees]);

  const scopedEntities = useMemo(() => {
    if (activeCompany === 'ALL') return entities;
    const key = activeCompany.toLowerCase();
    const filtered = entities.filter((e) => e.name.toLowerCase() === key);
    return filtered.length > 0 ? filtered : entities;
  }, [activeCompany, entities]);

  const scopedPayrollRuns = useMemo(() => {
    if (activeCompany === 'ALL') return payrollRuns;
    const key = activeCompany.toLowerCase();
    return payrollRuns.filter((r) => r.entityName.toLowerCase() === key);
  }, [activeCompany, payrollRuns]);

  const scopedAssets = useMemo(() => {
    if (activeCompany === 'ALL') return managedAssets;
    const key = activeCompany.toLowerCase();
    return managedAssets.filter((a) => a.entity.toLowerCase() === key);
  }, [activeCompany, managedAssets]);

  const scopedLetters = useMemo(() => {
    if (activeCompany === 'ALL') return letterTemplates;
    const key = activeCompany.toLowerCase();
    return letterTemplates.filter(
      (l) => (l.entityScope === 'ALL' || l.entityScope === 'All Entities') || l.entityScope.toLowerCase() === key
    );
  }, [activeCompany, letterTemplates]);

  const scopedInvites = useMemo(() => {
    if (activeCompany === 'ALL') return invites;
    const empIds = new Set(scopedEmployees.map((e) => e.id));
    return invites.filter((inv) => inv.entity ? inv.entity===activeCompany : !inv.employeeId || empIds.has(inv.employeeId));
  }, [activeCompany, invites, scopedEmployees]);

  const allowedViewIds = permissions
    ? (() => {
        const set = new Set<string>();
        if (hasPermission(permissions, 'galaxy.view') || hasPermission(permissions,'galaxy.reminders')) set.add('galaxy');
        if (['squad.view','squad.edit','squad.export','squad.exitInitiate','profile.viewPersonal','profile.editPersonal','profile.documents','profile.assets','profile.revisions','profile.notes'].some(p => hasPermission(permissions,p as PermissionKey))) {
          set.add('squad-active');
          set.add('squad-interns');
          set.add('squad-past');
        }
        if (hasPermission(permissions, 'squad.publishDrafts') || hasPermission(permissions, 'squad.invite')) {
          set.add('squad-drafts');
        }
        if (hasPermission(permissions, 'specialDays.view')) {
          set.add('special-birthdays');
          set.add('special-anniversaries');
        }
        if (hasPermission(permissions, 'specialDays.manageFestivals') || hasPermission(permissions, 'specialDays.view')) {
          set.add('special-festivals');
        }
        if (hasPermission(permissions, 'payroll.view') || hasPermission(permissions, 'payroll.generate') || hasPermission(permissions, 'payroll.configureSalary') || hasPermission(permissions, 'payroll.manageAdvances')) {
          set.add('payroll-generator');
          set.add('salary-sheet');
        }
        if (hasPermission(permissions, 'formalities.entry')) set.add('formalities-entry');
        if (hasPermission(permissions, 'formalities.exit')) set.add('formalities-exit');
        if (
          hasPermission(permissions, 'settings.entities') ||
          hasPermission(permissions, 'settings.departments') ||
          hasPermission(permissions, 'settings.database') ||
          hasPermission(permissions, 'settings.roles') ||
          hasPermission(permissions, 'settings.checklists') ||
          hasPermission(permissions, 'settings.logs') ||
          hasPermission(permissions, 'settings.internalNotes') ||
          hasPermission(permissions, 'settings.kt') ||
          hasPermission(permissions, 'settings.customFields')
        ) {
          set.add('settings');
        }
        if (hasPermission(permissions, 'letters.manage')) set.add('letters');
        if (hasPermission(permissions, 'contentWriter.use')) {
          set.add('content-writer');
          set.add('content-image');
        }
        if (hasPermission(permissions, 'insurances.manage')) set.add('insurances');
        if (
          hasPermission(permissions, 'assets.manage') ||
          hasPermission(permissions, 'profile.assets')
        ) {
          set.add('assets');
        }
        if (hasPermission(permissions, 'mediaManager.view')) {
          set.add('media-manager');
        }
        if (hasPermission(permissions, 'contacts.manage')) {
          set.add('contacts');
        }
        if (
          hasPermission(permissions, 'reimbursements.manage')
        ) {
          set.add('reimbursements');
        }
        if (
          hasPermission(permissions, 'requests.manage')
        ) {
          set.add('requests');
        }
        return set;
      })()
    : undefined;

  const [activeViewId, setActiveViewId] = useState<string>(() => {
    if (!allowedViewIds || allowedViewIds.has(DEFAULT_VIEW_ID)) return DEFAULT_VIEW_ID;
    return Array.from(allowedViewIds)[0] || DEFAULT_VIEW_ID;
  });
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId | undefined>(undefined);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);


  const [directorySeedFilter, setDirectorySeedFilter] = useState<{
    key: number;
    entity: EntityName | 'ALL';
    department: DepartmentName | 'ALL';
    type: EmploymentType | 'ALL';
  }>({ key: 0, entity: 'ALL', department: 'ALL', type: 'ALL' });

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    squad: true,
    'special-days': false,
    payroll: false,
    formalities: false,
    'content-ai': false,
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(()=>{if(allowedViewIds&&!allowedViewIds.has(activeViewId)){setActiveViewId(Array.from(allowedViewIds)[0]||'galaxy');setSelectedEmployeeId(null);}},[activeViewId,permissions]);
  const activeView = resolveActiveView(activeViewId);
  const selectedEmployee = selectedEmployeeId
    ? employees.find((e) => e.id === selectedEmployeeId) || null
    : null;
  const initial = (displayName || username).charAt(0).toUpperCase() || 'R';
  const nextSquadId = generateNextSquadId(employees);

  useEffect(() => {
    try {
      workspaceStorage.setItem(EMP_STORAGE_KEY, JSON.stringify(employees));
    } catch {
      // Ignore quota errors
    }
  }, [employees]);

  useEffect(() => {
    try {
      workspaceStorage.setItem('shreyas_hrms_trash_v1', JSON.stringify(trashedEmployees));
    } catch {
      // Ignore quota errors
    }
  }, [trashedEmployees]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(INVITES_STORAGE_KEY, JSON.stringify(invites));
    } catch {
      // Ignore quota errors
    }
  }, [invites]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(FESTIVALS_STORAGE_KEY, JSON.stringify(festivals));
    } catch {
      // Ignore quota errors
    }
  }, [festivals]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // Ignore quota errors
    }
  }, [reminders]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(READ_NOTIFS_STORAGE_KEY, JSON.stringify(readNotifIds));
    } catch {
      // Ignore quota errors
    }
  }, [readNotifIds]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(ENTITIES_STORAGE_KEY, JSON.stringify(entities));
    } catch {
      // Ignore quota errors
    }
  }, [entities]);

  useEffect(()=>{try{workspaceStorage.setItem(DEPARTMENTS_STORAGE_KEY,JSON.stringify(departments));}catch{}},[departments]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(ADMINS_STORAGE_KEY, JSON.stringify(admins));
    } catch {
      // Ignore quota errors
    }
  }, [admins]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(WORKSPACE_LOGS_STORAGE_KEY, JSON.stringify(workspaceLogs));
    } catch {
      // Ignore quota errors
    }
  }, [workspaceLogs]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(INTERNAL_NOTES_STORAGE_KEY, JSON.stringify(internalNotes));
    } catch {
      // Ignore quota errors
    }
  }, [internalNotes]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(HR_KT_STORAGE_KEY, JSON.stringify(ktItems));
    } catch {
      // Ignore quota errors
    }
  }, [ktItems]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(WORKSPACE_DEFAULTS_STORAGE_KEY, JSON.stringify(workspaceDefaults));
    } catch {
      // Ignore quota errors
    }
  }, [workspaceDefaults]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(PAYSLIP_TEMPLATE_STORAGE_KEY, JSON.stringify(payslipTemplate));
    } catch {
      // Ignore quota errors
    }
  }, [payslipTemplate]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(PAYROLL_RUNS_STORAGE_KEY, JSON.stringify(payrollRuns));
    } catch {
      // Ignore quota errors
    }
  }, [payrollRuns]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(
        PAYROLL_DRAFTS_STORAGE_KEY,
        JSON.stringify(sharedPayrollDrafts)
      );
    } catch {
      // Ignore quota errors
    }
  }, [sharedPayrollDrafts]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(LETTERS_STORAGE_KEY, JSON.stringify(letterTemplates));
    } catch {
      // Ignore quota errors
    }
  }, [letterTemplates]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(
        POSTER_TEMPLATES_STORAGE_KEY,
        JSON.stringify(posterTemplates)
      );
    } catch {
      // Ignore quota errors
    }
  }, [posterTemplates]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(
        GENERATED_POSTERS_STORAGE_KEY,
        JSON.stringify(generatedPosters.slice(0, 20))
      );
    } catch {
      // Ignore quota errors
    }
  }, [generatedPosters]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
    } catch {
      // Ignore quota errors
    }
  }, [contacts]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(REIMBURSEMENTS_STORAGE_KEY, JSON.stringify(reimbursements));
    } catch {
      // Ignore quota errors
    }
  }, [reimbursements]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(
        EMPLOYEE_REQUESTS_STORAGE_KEY,
        JSON.stringify(employeeRequests)
      );
    } catch {
      // Ignore quota errors
    }
  }, [employeeRequests]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(BULK_IMPORT_STORAGE_KEY, JSON.stringify(stagedImports));
    } catch {
      // Ignore quota errors
    }
  }, [stagedImports]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(CUSTOM_FIELDS_STORAGE_KEY, JSON.stringify(customFields));
    } catch {
      // Ignore quota errors
    }
  }, [customFields]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(
        CUSTOM_FIELD_VALUES_STORAGE_KEY,
        JSON.stringify(customFieldValues)
      );
    } catch {
      // Ignore quota errors
    }
  }, [customFieldValues]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(managedAssets));
    } catch {
      // Ignore quota errors
    }
  }, [managedAssets]);

  useEffect(() => {
    try {
      workspaceStorage.setItem(ACTIVE_COMPANY_STORAGE_KEY, selectedCompanyFilter);
    } catch {
      // Ignore quota errors
    }
  }, [selectedCompanyFilter]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setUniversalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  const appendLog = (
    emp: Employee,
    action: string,
    section: string,
    details: string
  ): Employee['activityLogs'] => [
    {
      id: makeLogId(),
      timestamp: new Date().toISOString(),
      actor: username,
      action,
      section,
      details,
    },
    ...emp.activityLogs,
  ];

  const handleToggleSidebar = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setSidebarCollapsed((prev) => !prev);
    } else {
      setMobileMenuOpen((prev) => !prev);
    }
  };

  const handleToggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleSelectView = (viewId: string) => {
    if (allowedViewIds && !allowedViewIds.has(viewId)) return;
    setSelectedEmployeeId(null);
    setSettingsInitialTab(undefined);
    setActiveViewId(viewId);
    const parentId = findParentId(viewId);
    if (parentId) {
      setExpandedGroups((prev) => ({ ...prev, [parentId]: true }));
    }
    if (viewId === 'squad-active' || viewId === 'squad-interns' || viewId === 'squad-past') {
      setDirectorySeedFilter((prev) => ({
        key: prev.key + 1,
        entity: 'ALL',
        department: 'ALL',
        type: 'ALL',
      }));
    }
  };

  const handleNavigateDirectory = (filters?: {
    targetView?:
      | 'squad-active'
      | 'squad-interns'
      | 'squad-past'
      | 'squad-drafts'
      | 'formalities-exit';
    entity?: EntityName | 'ALL';
    department?: DepartmentName | 'ALL';
    type?: EmploymentType | 'ALL';
  }) => {
    const target = filters?.targetView || 'squad-active';
    if (allowedViewIds && !allowedViewIds.has(target)) return;
    setSelectedEmployeeId(null);
    setActiveViewId(target);
    if (target.startsWith('squad-')) {
      setExpandedGroups((prev) => ({ ...prev, squad: true }));
    } else if (target.startsWith('formalities-')) {
      setExpandedGroups((prev) => ({ ...prev, formalities: true }));
    }
    setDirectorySeedFilter((prev) => ({
      key: prev.key + 1,
      entity: filters?.entity || 'ALL',
      department: filters?.department || 'ALL',
      type: filters?.type || 'ALL',
    }));
  };

  const adoptInviteVersion = (r:InviteVersion) => {
    setDbSyncPrefs(p=>p.lastSyncedAt===r.previousUpdatedAt?{...p,lastSyncedAt:r.updatedAt}:p);
    scoped?.adoptVersion(r.previousUpdatedAt,r.updatedAt);
  };
  const handleCreateInvite = async (details:{name:string;mobile:string;email:string;entity:string;replaceToken?:string}) => {
    const r=await holaRequest<{invite:InviteRecord}&InviteVersion>('invites',details);
    setInvites(prev=>[r.invite,...prev.filter(i=>i.token!==r.invite.token&&i.token!==details.replaceToken)]);
    if(scopedBaseline.current){const old=(scopedBaseline.current.invites||[]) as InviteRecord[];scopedBaseline.current.invites=[r.invite,...old.filter(i=>i.token!==details.replaceToken&&i.token!==r.invite.token)];}
    adoptInviteVersion(r);return r.invite;
  };
  const handleCreateDraft = async (seed: {
    name: string;
    mobile: string;
    email: string;
    extracted?: Partial<Employee>;
    inviteToken?: string;
    sourceLabel: string; entity?:string;
  }) => {
    const invite=invites.find(i=>i.token===seed.inviteToken);
    if(invite&&invite.expiresAt&&invite.status==='Sent'){const r=await holaRequest<InviteVersion>('cancel',{token:invite.token});adoptInviteVersion(r);if(scopedBaseline.current)scopedBaseline.current.invites=((scopedBaseline.current.invites||[]) as InviteRecord[]).map(i=>i.token===invite.token?{...i,status:'Drafted'}:i);}
    const entity=invite?.entity||seed.entity||entities[0]?.name||'';
    const department=seed.extracted?.department&&isAssignableDepartment(departments,entities,entity,seed.extracted.department)?seed.extracted.department:'';
    const newDraft = buildDraftEmployeeRecord({...seed,extracted:{...seed.extracted,entity,department}});
    setEmployees((prev) => [newDraft, ...prev]);
    if (seed.inviteToken) {
      setInvites((prev) =>
        prev.map((inv) =>
          inv.token === seed.inviteToken
            ? { ...inv, status: 'Drafted', employeeId: newDraft.id }
            : inv
        )
      );
    }
    setActiveViewId('squad-drafts');
    setExpandedGroups((prev) => ({ ...prev, squad: true }));
    setSelectedEmployeeId(newDraft.id);
  };

  const handlePublishDraft = (
    employeeId: string,
    publishData: {
      squadId: string;
      designation: string;
      department: DepartmentName;
      entity: EntityName;
      employmentType: EmploymentType;
      poc: string;
      companyEmail: string;
      joiningDate: string;
      offerLetterFileName?: string;
      offerLetterDataUrl?: string;
      portalLoginId?: string;
      portalPassword?: string;
      portalEnabled?: boolean;
    }
  ) => {
    if(!isAssignableDepartment(departments,entities,publishData.entity,publishData.department)){window.alert('Choose an active department for this entity.');return;}
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const docs = [...emp.documents];
        if (publishData.offerLetterFileName) {
          docs.unshift({
            id: `doc-offer-${Date.now()}`,
            name: 'Offer Letter',
            docNumber: publishData.squadId,
            category: 'Offer Letter',
            fileName: publishData.offerLetterFileName,
            fileType: publishData.offerLetterDataUrl?.startsWith('data:image/')
              ? 'image/jpeg'
              : 'application/pdf',
            fileDataUrl: publishData.offerLetterDataUrl,
            uploadedAt: new Date().toISOString(),
          });
        }
        return {
          ...emp,
          status: 'Active',
          squadId: publishData.squadId,
          designation: publishData.designation,
          department: publishData.department,
          entity: publishData.entity,
          employmentType: publishData.employmentType,
          poc: publishData.poc,
          companyEmail: publishData.companyEmail || emp.companyEmail,
          joiningDate: publishData.joiningDate,
          offerLetterFileName: publishData.offerLetterFileName,
          offerLetterDataUrl: publishData.offerLetterDataUrl,
          portalEnabled: publishData.portalEnabled ?? emp.portalEnabled,
          portalLoginId: publishData.portalLoginId ?? emp.portalLoginId,
          portalPassword: publishData.portalPassword ?? emp.portalPassword,
          documents: docs,
          entryChecklist: settings.entryChecklistTemplate.map((label, idx) => ({
            id: `ent-${publishData.squadId}-${idx}`,
            label,
            completed: false,
          })),
          activityLogs: appendLog(
            emp,
            'Published to Active Squad',
            'Drafts / Queue',
            `Assigned ${publishData.squadId} · ${publishData.designation} (${publishData.department}), POC: ${publishData.poc}.`
          ),
        };
      })
    );
    setActiveViewId('squad-active');
  };

  const moveEmployeeToTrash = (employeeId: string) => {
    const target = employees.find((e) => e.id === employeeId);
    if (!target) return;
    setTrashedEmployees((prev) => [
      {
        employee: target,
        deletedAt: new Date().toISOString(),
        previousStatus: target.status,
      },
      ...prev.filter((item) => item.employee.id !== employeeId),
    ]);
    setEmployees((prev) => prev.filter((e) => e.id !== employeeId));
    setInvites((prev) =>
      prev.map((inv) =>
        inv.employeeId === employeeId
          ? { ...inv, status: 'Sent', employeeId: undefined }
          : inv
      )
    );
    if (selectedEmployeeId === employeeId) setSelectedEmployeeId(null);
    appendWorkspaceLog(
      'Squad',
      'Moved to Trash',
      `${target.firstName} ${target.lastName} (${target.squadId || 'Draft'}) moved to Trash.`
    );
  };

  const handleDeleteDraft = (employeeId: string) => {
    moveEmployeeToTrash(employeeId);
  };

  const handleDeleteEmployee = (employeeId: string) => {
    moveEmployeeToTrash(employeeId);
  };

  const handleRestoreFromTrash = (employeeId: string) => {
    const entry = trashedEmployees.find((item) => item.employee.id === employeeId);
    if (!entry) return;
    setEmployees((prev) => [
      { ...entry.employee, status: entry.previousStatus },
      ...prev.filter((e) => e.id !== employeeId),
    ]);
    setTrashedEmployees((prev) => prev.filter((item) => item.employee.id !== employeeId));
    appendWorkspaceLog(
      'Squad',
      'Restored from Trash',
      `${entry.employee.firstName} ${entry.employee.lastName} restored as ${entry.previousStatus}.`
    );
  };

  const handlePermanentDeleteFromTrash = (employeeId: string) => {
    const entry = trashedEmployees.find((item) => item.employee.id === employeeId);
    setTrashedEmployees((prev) => prev.filter((item) => item.employee.id !== employeeId));
    if (entry) {
      appendWorkspaceLog(
        'Squad',
        'Permanently Deleted',
        `${entry.employee.firstName} ${entry.employee.lastName} permanently deleted from Trash.`
      );
    }
  };

  const handleEmptyTrash = () => {
    const count = trashedEmployees.length;
    setTrashedEmployees([]);
    appendWorkspaceLog('Squad', 'Trash Emptied', `Permanently removed ${count} record(s) from Trash.`);
  };

  const handleStatusChange = (payload: ExitActionPayload) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== payload.employeeId) return emp;

        if (payload.targetStatus === 'Active') {
          return {
            ...emp,
            status: 'Active',
            exitTargetStatus: undefined,
            exitDecisionDate: undefined,
            exitDate: undefined,
            exitReason: undefined,
            exitNotes: undefined,
            activityLogs: appendLog(
              emp,
              'Restored to Active Squad',
              'Status',
              payload.reason
            ),
          };
        }

        const docs = [...emp.documents];
        if (payload.letterFileName) {
          docs.unshift({
            id: `doc-exit-${Date.now()}`,
            name:
              payload.targetStatus === 'Terminated'
                ? 'Termination Letter'
                : 'Resignation Letter',
            docNumber: emp.squadId,
            category:
              payload.targetStatus === 'Terminated'
                ? 'Termination Letter'
                : 'Resignation Letter',
            fileName: payload.letterFileName,
            fileType: payload.letterDataUrl?.startsWith('data:image/')
              ? 'image/jpeg'
              : 'application/pdf',
            fileDataUrl: payload.letterDataUrl,
            uploadedAt: new Date().toISOString(),
          });
        }

        return {
          ...emp,
          status: 'Exit In Progress',
          exitTargetStatus: payload.targetStatus,
          exitDecisionDate: payload.decisionDate,
          exitDate: payload.effectiveDate,
          exitReason: payload.reason,
          exitNotes: payload.notes,
          exitLetterFileName: payload.letterFileName,
          exitLetterDataUrl: payload.letterDataUrl,
          documents: docs,
          exitChecklist: settings.exitChecklistTemplate.map((label, idx) => ({
            id: `ext-${emp.squadId}-${Date.now()}-${idx}`,
            label,
            completed: false,
          })),
          activityLogs: appendLog(
            emp,
            `${payload.targetStatus} Initiated`,
            'Formalities',
            `Moved to Exit Checklist. Last working date: ${payload.effectiveDate}. Reason: ${payload.reason}`
          ),
        };
      })
    );

    if (payload.targetStatus !== 'Active') {
      setSelectedEmployeeId(null);
      setActiveViewId('formalities-exit');
      setExpandedGroups((prev) => ({ ...prev, formalities: true }));
    }
  };

  const handleToggleChecklistItem = (
    employeeId: string,
    kind: 'entry' | 'exit',
    itemId: string
  ) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const field = kind === 'exit' ? 'exitChecklist' : 'entryChecklist';
        const updated = emp[field].map((item) =>
          item.id === itemId
            ? {
                ...item,
                completed: !item.completed,
                completedAt: !item.completed ? new Date().toISOString() : undefined,
                completedBy: !item.completed ? username : undefined,
              }
            : item
        );
        return { ...emp, [field]: updated };
      })
    );
  };

  const handleCompleteExitToPastSquad = (employeeId: string) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const finalStatus = emp.exitTargetStatus || 'Resigned';
        return {
          ...emp,
          status: finalStatus,
          activityLogs: appendLog(
            emp,
            `Exit Completed → ${finalStatus}`,
            'Past Squad',
            'All exit checklist formalities completed and employee moved to Past Squad.'
          ),
        };
      })
    );
  };

  const handleUpdateFields = (
    employeeId: string,
    patch: Partial<Employee>,
    section: string,
    summary?: string
  ) => {
    const current=employees.find(e=>e.id===employeeId);
    if(current&&(patch.department!==undefined&&patch.department!==current.department||patch.entity!==undefined&&patch.entity!==current.entity)&&!isAssignableDepartment(departments,entities,patch.entity??current.entity,patch.department??current.department)){window.alert('Choose an active department for this entity.');return;}
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        return {
          ...emp,
          ...patch,
          activityLogs: appendLog(
            emp,
            'Updated Details',
            section,
            summary || `Saved updates in ${section}.`
          ),
        };
      })
    );
  };

  const handleAddDocument = (
    employeeId: string,
    doc: Omit<EmployeeDocument, 'id' | 'uploadedAt'>
  ) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const newDoc: EmployeeDocument = {
          ...doc,
          id: `doc-${Date.now()}`,
          uploadedAt: new Date().toISOString(),
        };
        return {
          ...emp,
          documents: [newDoc, ...emp.documents],
          activityLogs: appendLog(
            emp,
            'Document Uploaded',
            'Documents',
            `Uploaded ${newDoc.name} (${newDoc.docNumber || newDoc.fileName}).`
          ),
        };
      })
    );
  };

  const handleUpdateDocument = (
    employeeId: string,
    docId: string,
    patch: Pick<EmployeeDocument, 'name' | 'docNumber' | 'category'>
  ) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        return {
          ...emp,
          documents: emp.documents.map((d) => (d.id === docId ? { ...d, ...patch } : d)),
          activityLogs: appendLog(
            emp,
            'Document Edited',
            'Documents',
            `Updated ${patch.name} (${patch.docNumber || '—'}).`
          ),
        };
      })
    );
  };

  const handleDeleteDocument = (employeeId: string, docId: string) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const removed = emp.documents.find((d) => d.id === docId);
        return {
          ...emp,
          documents: emp.documents.filter((d) => d.id !== docId),
          activityLogs: appendLog(
            emp,
            'Document Deleted',
            'Documents',
            `Removed ${removed?.name || 'document'}.`
          ),
        };
      })
    );
  };

  const handleSaveSalaryConfig = (employeeId: string, config: SalaryConfig) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        return {
          ...emp,
          salaryConfig: config,
          activityLogs: appendLog(
            emp,
            'Salary Configured',
            'Salary',
            `Gross ₹${config.grossSalary.toLocaleString('en-IN')}, Working days ${config.workingDays}, LOP ${config.lopDays}.`
          ),
        };
      })
    );
  };

  const handleAddAdvance = (employeeId: string, advance: Omit<SalaryAdvance, 'id'>) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const next: SalaryAdvance = { ...advance, id: `adv-${Date.now()}` };
        return {
          ...emp,
          salaryAdvances: [next, ...emp.salaryAdvances],
          activityLogs: appendLog(
            emp,
            'Salary Advance Added',
            'Salary Advances',
            `₹${advance.amount.toLocaleString('en-IN')} advance (₹${advance.monthlyDeduction.toLocaleString('en-IN')}/mo).`
          ),
        };
      })
    );
  };

  const handleToggleAdvance = (employeeId: string, advanceId: string) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              salaryAdvances: emp.salaryAdvances.map((a) =>
                a.id === advanceId ? { ...a, active: !a.active } : a
              ),
            }
      )
    );
  };

  const handleDeleteAdvance = (employeeId: string, advanceId: string) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              salaryAdvances: emp.salaryAdvances.filter((a) => a.id !== advanceId),
              activityLogs: appendLog(
                emp,
                'Salary Advance Deleted',
                'Salary Advances',
                'Removed advance record.'
              ),
            }
      )
    );
  };

  const handleGeneratePayslip = (employeeId: string, monthLabel: string) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        if (hasActivePayslipForMonth(emp, monthLabel)) return emp;
        const ent = entities.find((e) => e.name.toLowerCase() === emp.entity.toLowerCase());
        const advDeduction = getMonthlyAdvanceDeduction(emp);
        const calc = calculateSalaryBreakdown(emp.salaryConfig, advDeduction);
        const paidDays = Math.max(0, emp.salaryConfig.workingDays - emp.salaryConfig.lopDays);
        const newPayslip: PayslipRecord = {
          id: `ps-${emp.squadId}-${Date.now()}`,
          month: monthLabel,
          payDate: new Date().toISOString().slice(0, 10),
          generatedAt: new Date().toISOString(),
          totalDaysInMonth: emp.salaryConfig.workingDays,
          workingDays: emp.salaryConfig.workingDays,
          paidDays,
          lopDays: emp.salaryConfig.lopDays,
          grossSalary: emp.salaryConfig.grossSalary,
          basicSalary: emp.salaryConfig.basicSalary,
          hra: emp.salaryConfig.hra,
          otherAllowances: emp.salaryConfig.otherAllowances,
          employeePf: emp.salaryConfig.employeePf,
          employerPf: emp.salaryConfig.employerPf,
          tds: emp.salaryConfig.tds,
          pt: emp.salaryConfig.pt,
          lopDeduction: calc.lopDeduction,
          advanceDeduction: calc.advanceDeduction,
          totalDeductions: calc.totalDeductions,
          netSalary: calc.netSalary,
          status: 'Pending',
          entityName: ent?.name || emp.entity,
          entityLegalName: ent?.legalName || ent?.name || emp.entity,
          entityAddress: ent?.address || 'Hyderabad, Telangana, India',
          entityLogoDataUrl: ent?.logoDataUrl,
          entitySignatoryName: ent?.signatoryName,
          entitySignatoryDesignation: ent?.signatoryDesignation,
          entitySignatoryEmail: ent?.signatoryEmail,
          entityStampDataUrl: ent?.stampDataUrl,
          entitySignatureDataUrl: ent?.signatureDataUrl,
        };
        const updatedAdvances = applyAdvanceRecovery(emp, newPayslip);
        return {
          ...emp,
          payslips: [newPayslip, ...emp.payslips],
          salaryAdvances: updatedAdvances,
          activityLogs: appendLog(
            emp,
            'Payslip Generated',
            'Payslips',
            `Generated payslip for ${monthLabel} — Net ₹${calc.netSalary.toLocaleString('en-IN')} (Pending payment confirmation).`
          ),
        };
      })
    );
  };

  const applyAdvanceRecovery = (emp: Employee, payslip: PayslipRecord) => {
    if (payslip.advanceSkipped || payslip.advanceDeduction <= 0) return emp.salaryAdvances;
    let remainingToRecover = payslip.advanceDeduction;
    return emp.salaryAdvances.map((adv) => {
      if (!adv.active || remainingToRecover <= 0) return adv;
      const balance = Math.max(0, adv.amount - adv.recoveredAmount);
      const take = Math.min(remainingToRecover, balance);
      remainingToRecover -= take;
      return {
        ...adv,
        recoveredAmount: adv.recoveredAmount + take,
        active: balance - take > 0,
      };
    });
  };

  const rollbackAdvanceRecovery = (emp: Employee, payslip: PayslipRecord) => {
    if (payslip.advanceSkipped || payslip.advanceDeduction <= 0) return emp.salaryAdvances;
    let remainingToRestore = payslip.advanceDeduction;
    return emp.salaryAdvances.map((adv) => {
      if (remainingToRestore <= 0 || adv.recoveredAmount <= 0) return adv;
      const restore = Math.min(remainingToRestore, adv.recoveredAmount);
      remainingToRestore -= restore;
      const nextRecovered = Math.max(0, adv.recoveredAmount - restore);
      return {
        ...adv,
        recoveredAmount: nextRecovered,
        active: adv.amount - nextRecovered > 0,
      };
    });
  };

  const handlePushSinglePayslip = (employeeId: string, payslip: PayslipRecord) => {
    const normalizedPayslip: PayslipRecord = {
      ...payslip,
      status: payslip.status || 'Pending',
    };
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        if (
          !normalizedPayslip.isFinalSettlement &&
          !normalizedPayslip.correctsPayslipId &&
          hasActivePayslipForMonth(emp, normalizedPayslip.month)
        ) {
          return emp;
        }
        return {
          ...emp,
          payslips: [normalizedPayslip, ...emp.payslips],
          salaryAdvances: applyAdvanceRecovery(emp, normalizedPayslip),
          activityLogs: appendLog(
            emp,
            normalizedPayslip.isFinalSettlement ? 'Final Settlement Generated' : 'Payslip Pushed',
            'Payroll Generator',
            `${normalizedPayslip.month} — Net ₹${normalizedPayslip.netSalary.toLocaleString('en-IN')} (${normalizedPayslip.status})${
              normalizedPayslip.advanceSkipped ? ' (Advance held)' : ''
            }${normalizedPayslip.transactionId ? ` · UTR ${normalizedPayslip.transactionId}` : ''}.`
          ),
        };
      })
    );
    appendWorkspaceLog(
      'Payroll',
      normalizedPayslip.isFinalSettlement ? 'Final Settlement Generated' : 'Single Payslip Pushed',
      `${normalizedPayslip.month} payslip pushed for employee ID ${employeeId} (${normalizedPayslip.status})`
    );
  };

  const handlePushPayrollRun = (payload: {
    entityName: string;
    monthLabel: string;
    monthValue: string;
    payDate: string;
    totalDaysInMonth: number;
    entries: Array<{ employeeId: string; payslip: PayslipRecord }>;
  }): PayrollRunRecord | null => {
    const runId = `prun-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entryMap = new Map<string, PayslipRecord>();
    let totalGross = 0;
    let totalDeductions = 0;
    let totalEmployerPf = 0;
    let totalNet = 0;
    const empById = new Map(employees.map((e) => [e.id, e]));

    const runEntries: PayrollRunRecord['entries'] = [];
    for (const item of payload.entries) {
      const emp = empById.get(item.employeeId);
      if (
        emp &&
        !item.payslip.isFinalSettlement &&
        !item.payslip.correctsPayslipId &&
        hasActivePayslipForMonth(emp, payload.monthLabel)
      ) {
        continue;
      }
      const tagged: PayslipRecord = {
        ...item.payslip,
        status: 'Pending',
        runId,
      };
      entryMap.set(item.employeeId, tagged);
      totalGross += tagged.grossSalary;
      totalDeductions += tagged.totalDeductions;
      totalEmployerPf += tagged.employerPf;
      totalNet += tagged.netSalary;
      runEntries.push({
        employeeId: item.employeeId,
        squadId: emp?.squadId || '',
        employeeName: emp ? `${emp.firstName} ${emp.lastName}`.trim() : item.employeeId,
        payslipId: tagged.id,
        netSalary: tagged.netSalary,
        grossSalary: tagged.grossSalary,
        totalDeductions: tagged.totalDeductions,
        transactionId: tagged.transactionId || '',
        advanceSkipped: Boolean(tagged.advanceSkipped),
        status: 'Pending',
      });
    }

    if (runEntries.length === 0) {
      return null;
    }

    setEmployees((prev) =>
      prev.map((emp) => {
        const ps = entryMap.get(emp.id);
        if (!ps) return emp;
        return {
          ...emp,
          payslips: [ps, ...emp.payslips],
          salaryAdvances: applyAdvanceRecovery(emp, ps),
          activityLogs: appendLog(
            emp,
            'Payslip Pushed',
            'Payroll Generator',
            `${ps.month} — Net ₹${ps.netSalary.toLocaleString('en-IN')} (Pending payment confirmation)${
              ps.advanceSkipped ? ' (Advance held)' : ''
            }${ps.transactionId ? ` · UTR ${ps.transactionId}` : ''}.`
          ),
        };
      })
    );

    const runRecord: PayrollRunRecord = {
      id: runId,
      entityName: payload.entityName,
      month: payload.monthLabel,
      payDate: payload.payDate,
      totalDaysInMonth: payload.totalDaysInMonth,
      employeeCount: runEntries.length,
      totalGross,
      totalDeductions,
      totalEmployerPf,
      totalNet,
      createdBy: username,
      createdAt: new Date().toISOString(),
      status: 'Pending',
      locked: false,
      entries: runEntries,
    };
    setPayrollRuns((prev) => [runRecord, ...prev]);
    appendWorkspaceLog(
      'Payroll',
      'Payroll Run Pushed (Pending)',
      `${payload.entityName} · ${payload.monthLabel} (${runEntries.length} employees, Net ₹${totalNet.toLocaleString('en-IN')}) — Awaiting payment confirmation`
    );
    return runRecord;
  };

  const handleConfirmRunPayment = (
    runId: string,
    details: { paymentMode: string; paymentBatchRef: string; payDate: string }
  ) => {
    const now = new Date().toISOString();
    const targetRun = payrollRuns.find((r) => r.id === runId);
    if (!targetRun || targetRun.status === 'Reversed' || targetRun.status === 'Paid') {
      return;
    }
    const validModes: NonNullable<PayslipRecord['paymentMode']>[] = [
      'Bank Transfer (NEFT/RTGS)',
      'IMPS',
      'UPI',
      'Cheque',
      'Cash',
    ];
    const normalizedMode: NonNullable<PayslipRecord['paymentMode']> = validModes.includes(
      details.paymentMode as NonNullable<PayslipRecord['paymentMode']>
    )
      ? (details.paymentMode as NonNullable<PayslipRecord['paymentMode']>)
      : 'Bank Transfer (NEFT/RTGS)';

    setPayrollRuns((prev) =>
      prev.map((run) =>
        run.id !== runId
          ? run
          : {
              ...run,
              status: 'Paid',
              locked: true,
              lockedAt: now,
              lockedBy: displayName || username,
              paymentConfirmedAt: now,
              paymentConfirmedBy: displayName || username,
              paymentMode: normalizedMode,
              paymentBatchRef: details.paymentBatchRef,
              payDate: details.payDate || run.payDate,
              entries: run.entries.map((entry) => ({
                ...entry,
                status: 'Paid',
                transactionId: entry.transactionId || details.paymentBatchRef,
              })),
            }
      )
    );

    setEmployees((prev) =>
      prev.map((emp) => {
        const hasMatch = emp.payslips.some((p) => p.runId === runId && p.status !== 'Reversed');
        if (!hasMatch) return emp;
        return {
          ...emp,
          payslips: emp.payslips.map((p) =>
            p.runId === runId && p.status !== 'Reversed'
              ? {
                  ...p,
                  status: 'Paid',
                  payDate: details.payDate || p.payDate,
                  paymentConfirmedAt: now,
                  paymentConfirmedBy: displayName || username,
                  paymentMode: normalizedMode,
                  transactionId: p.transactionId || details.paymentBatchRef,
                }
              : p
          ),
          activityLogs: appendLog(
            emp,
            'Salary Payment Confirmed',
            'Payroll',
            `${targetRun?.month || 'Payroll'} marked Paid via ${normalizedMode} · Ref ${details.paymentBatchRef}.`
          ),
        };
      })
    );

    appendWorkspaceLog(
      'Payroll',
      'Payment Confirmed & Month Locked',
      `${targetRun?.entityName || ''} · ${targetRun?.month || runId} marked Paid via ${normalizedMode} (Batch/UTR: ${details.paymentBatchRef}).`
    );
  };

  const handleUpdateSinglePayslipPayment = (payload: {
    employeeId: string;
    payslipId: string;
    status: 'Pending' | 'Paid';
    transactionId?: string;
    paymentMode?: string;
    payDate?: string;
  }) => {
    const now = new Date().toISOString();
    const validModes: NonNullable<PayslipRecord['paymentMode']>[] = [
      'Bank Transfer (NEFT/RTGS)',
      'IMPS',
      'UPI',
      'Cheque',
      'Cash',
    ];
    const normalizedMode: NonNullable<PayslipRecord['paymentMode']> = validModes.includes(
      (payload.paymentMode || '') as NonNullable<PayslipRecord['paymentMode']>
    )
      ? (payload.paymentMode as NonNullable<PayslipRecord['paymentMode']>)
      : 'Bank Transfer (NEFT/RTGS)';

    let matchedRunId: string | undefined;
    let empName = '';

    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== payload.employeeId) return emp;
        empName = `${emp.firstName} ${emp.lastName}`.trim();
        return {
          ...emp,
          payslips: emp.payslips.map((p) => {
            if (p.id !== payload.payslipId) return p;
            matchedRunId = p.runId;
            return {
              ...p,
              status: payload.status,
              transactionId: payload.transactionId ?? p.transactionId,
              paymentMode: normalizedMode,
              payDate: payload.payDate || p.payDate,
              paymentConfirmedAt: payload.status === 'Paid' ? now : undefined,
              paymentConfirmedBy: payload.status === 'Paid' ? displayName || username : undefined,
            };
          }),
          activityLogs: appendLog(
            emp,
            payload.status === 'Paid' ? 'Payslip Marked Paid' : 'Payslip Set Pending',
            'Payroll',
            `Payslip ${payload.payslipId} marked ${payload.status}${payload.transactionId ? ` · UTR ${payload.transactionId}` : ''}.`
          ),
        };
      })
    );

    setPayrollRuns((prev) =>
      prev.map((run) => {
        const hasEntry = run.entries.some((e) => e.payslipId === payload.payslipId);
        if (!hasEntry && run.id !== matchedRunId) return run;
        const nextEntries = run.entries.map((entry) =>
          entry.payslipId === payload.payslipId
            ? {
                ...entry,
                status: payload.status,
                transactionId: payload.transactionId ?? entry.transactionId,
              }
            : entry
        );
        const allActivePaid =
          nextEntries.length > 0 &&
          nextEntries.every((e) => e.status === 'Paid' || e.status === 'Reversed');
        return {
          ...run,
          entries: nextEntries,
          status: allActivePaid ? 'Paid' : run.status === 'Reversed' ? 'Reversed' : 'Pending',
          paymentConfirmedAt: allActivePaid ? now : run.paymentConfirmedAt,
          paymentConfirmedBy: allActivePaid ? displayName || username : run.paymentConfirmedBy,
        };
      })
    );

    appendWorkspaceLog(
      'Payroll',
      payload.status === 'Paid' ? 'Single Payslip Marked Paid' : 'Single Payslip Updated',
      `${empName || payload.employeeId} payslip marked ${payload.status}${payload.transactionId ? ` · UTR ${payload.transactionId}` : ''}.`
    );
  };

  const handleReverseRun = (runId: string, reason: string) => {
    const now = new Date().toISOString();
    const targetRun = payrollRuns.find((r) => r.id === runId);
    if (!targetRun || targetRun.status === 'Reversed') {
      return;
    }

    setPayrollRuns((prev) =>
      prev.map((run) =>
        run.id !== runId
          ? run
          : {
              ...run,
              status: 'Reversed',
              locked: false,
              reversedAt: now,
              reversedBy: displayName || username,
              reversalReason: reason,
              entries: run.entries.map((entry) => ({ ...entry, status: 'Reversed' })),
            }
      )
    );

    setEmployees((prev) =>
      prev.map((emp) => {
        const affected = emp.payslips.filter((p) => p.runId === runId && p.status !== 'Reversed');
        if (affected.length === 0) return emp;
        let nextAdvances = emp.salaryAdvances;
        for (const ps of affected) {
          nextAdvances = rollbackAdvanceRecovery({ ...emp, salaryAdvances: nextAdvances }, ps);
        }
        return {
          ...emp,
          salaryAdvances: nextAdvances,
          payslips: emp.payslips.map((p) =>
            p.runId === runId && p.status !== 'Reversed'
              ? {
                  ...p,
                  status: 'Reversed',
                  reversedAt: now,
                  reversedBy: displayName || username,
                  reversalReason: reason,
                }
              : p
          ),
          activityLogs: appendLog(
            emp,
            'Payroll Reversed',
            'Payroll',
            `${targetRun?.month || 'Payroll'} reversed by ${displayName || username}. Reason: ${reason}`
          ),
        };
      })
    );

    appendWorkspaceLog(
      'Payroll',
      'Payroll Run Reversed',
      `${targetRun?.entityName || ''} · ${targetRun?.month || runId} reversed. Reason: ${reason}`
    );
  };

  const handleToggleLockRun = (runId: string, locked: boolean) => {
    const now = new Date().toISOString();
    const targetRun = payrollRuns.find((r) => r.id === runId);
    setPayrollRuns((prev) =>
      prev.map((run) =>
        run.id !== runId
          ? run
          : {
              ...run,
              locked,
              lockedAt: locked ? now : undefined,
              lockedBy: locked ? displayName || username : undefined,
            }
      )
    );
    appendWorkspaceLog(
      'Payroll',
      locked ? 'Payroll Month Locked' : 'Payroll Month Unlocked',
      `${targetRun?.entityName || ''} · ${targetRun?.month || runId} ${locked ? 'locked' : 'unlocked'} by ${displayName || username}.`
    );
  };

  const handleSaveInsurance = (employeeId: string, insurance: InsuranceDetails) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              insurance,
              activityLogs: appendLog(
                emp,
                'Insurance Updated',
                'Insurances',
                `Updated ${insurance.provider} policy (${insurance.memberId}).`
              ),
            }
      )
    );
  };

  const handleAddNote = (employeeId: string, content: string) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              notes: [
                {
                  id: `note-${Date.now()}`,
                  content,
                  createdAt: new Date().toISOString(),
                  author: username,
                  pinned: false,
                },
                ...emp.notes,
              ],
              activityLogs: appendLog(emp, 'Note Added', 'Notes', content.slice(0, 80)),
            }
      )
    );
  };

  const handleTogglePinNote = (employeeId: string, noteId: string) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              notes: emp.notes.map((n) => (n.id === noteId ? { ...n, pinned: !n.pinned } : n)),
            }
      )
    );
  };

  const handleDeleteNote = (employeeId: string, noteId: string) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : { ...emp, notes: emp.notes.filter((n) => n.id !== noteId) }
      )
    );
  };

  const handleAddSalaryRevision = (
    employeeId: string,
    rev: Omit<SalaryRevision, 'id' | 'updatedBy'>
  ) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              salaryConfig: rev.salaryConfig,
              salaryRevisions: [
                { ...rev, id: `srev-${Date.now()}`, updatedBy: username },
                ...emp.salaryRevisions,
              ],
              activityLogs: appendLog(
                emp,
                'Salary Revised',
                'Revisions',
                `Gross ₹${rev.previousGross.toLocaleString('en-IN')} → ₹${rev.newGross.toLocaleString('en-IN')} (eff. ${rev.effectiveDate}).`
              ),
            }
      )
    );
  };

  const handleAddDesignationRevision = (
    employeeId: string,
    rev: Omit<DesignationRevision, 'id' | 'updatedBy'>
  ) => {
    const current=employees.find(e=>e.id===employeeId);
    if((current?.department!==rev.newDepartment||current?.entity!==rev.newEntity)&&!isAssignableDepartment(departments,entities,rev.newEntity,rev.newDepartment)){window.alert('Choose an active department for this entity.');return;}
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              designation: rev.newDesignation,
              department: rev.newDepartment,
              entity: rev.newEntity,
              designationRevisions: [
                { ...rev, id: `drev-${Date.now()}`, updatedBy: username },
                ...emp.designationRevisions,
              ],
              activityLogs: appendLog(
                emp,
                'Designation Revised',
                'Revisions',
                `${rev.previousDesignation} → ${rev.newDesignation} (eff. ${rev.effectiveDate}).`
              ),
            }
      )
    );
  };

  const handleEnsureAssetType = (assetType: string) => {
    const trimmed = assetType.trim();
    if (!trimmed) return;
    setSettings((prev) => {
      if (prev.assetTypes.some((t) => t.toLowerCase() === trimmed.toLowerCase())) return prev;
      return { ...prev, assetTypes: [...prev.assetTypes, trimmed] };
    });
  };

  const handleAddAsset = (
    employeeId: string,
    asset: Omit<EmployeeAsset, 'id' | 'status'>
  ) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              assets: [{ ...asset, id: `ast-${Date.now()}`, status: 'Assigned' }, ...emp.assets],
              activityLogs: appendLog(
                emp,
                'Asset Assigned',
                'Assets',
                `Issued ${asset.assetType}: ${asset.assetName} (${asset.serialNumber || asset.simNumber || '—'}).`
              ),
            }
      )
    );
  };

  const handleHandoverAsset = (
    employeeId: string,
    assetId: string,
    handoverDate: string,
    notes: string
  ) => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const target = emp.assets.find((a) => a.id === assetId);
        return {
          ...emp,
          assets: emp.assets.map((a) =>
            a.id === assetId
              ? { ...a, status: 'Returned', handoverDate, handoverNotes: notes }
              : a
          ),
          activityLogs: appendLog(
            emp,
            'Asset Handover',
            'Assets',
            `Returned ${target?.assetType || 'Asset'} (${target?.assetName || ''}) on ${handoverDate}. ${notes}`
          ),
        };
      })
    );
  };

  const handleDeleteAsset = (employeeId: string, assetId: string) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id !== employeeId
          ? emp
          : {
              ...emp,
              assets: emp.assets.filter((a) => a.id !== assetId),
              activityLogs: appendLog(emp, 'Asset Removed', 'Assets', 'Deleted asset entry.'),
            }
      )
    );
  };

  const handleAddManagedAsset = (asset: ManagedAsset) => {
    setManagedAssets((prev) => [asset, ...prev]);
    appendWorkspaceLog(
      'Asset Management',
      'Asset Registered',
      `${asset.assetCode} — ${asset.name} (${asset.brand} ${asset.model}, ${asset.entity})`
    );
  };

  const handleUpdateManagedAsset = (id: string, patch: Partial<ManagedAsset>) => {
    const target = managedAssets.find((a) => a.id === id);
    setManagedAssets((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a
      )
    );
    if (target) {
      appendWorkspaceLog(
        'Asset Management',
        'Asset Updated',
        `${patch.assetCode || target.assetCode} — ${patch.name || target.name}`
      );
    }
  };

  const handleDeleteManagedAsset = (id: string) => {
    const target = managedAssets.find((a) => a.id === id);
    setManagedAssets((prev) => prev.filter((a) => a.id !== id));
    if (target) {
      appendWorkspaceLog(
        'Asset Management',
        'Asset Deleted',
        `${target.assetCode} — ${target.name}`
      );
    }
  };

  const handleReturnAssetForExit = (assetId: string) => {
    const target = managedAssets.find((a) => a.id === assetId);
    if (!target) return;
    const prevEmp = target.assignedEmployeeId
      ? employees.find((e) => e.id === target.assignedEmployeeId)
      : undefined;
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date().toISOString();
    setManagedAssets((prev) =>
      prev.map((a) =>
        a.id !== assetId
          ? a
          : {
              ...a,
              status: 'Available',
              assignedEmployeeId: undefined,
              returnDate: today,
              exitClearanceCleared: true,
              transfers: [
                {
                  id: `trf-${Date.now()}`,
                  date: today,
                  fromEmployeeId: prevEmp?.id,
                  fromEmployeeName: prevEmp ? getFullName(prevEmp) : 'Assigned Staff',
                  toEmployeeName: 'HR / IT Asset Pool (Exit Clearance)',
                  conditionAtTransfer: a.condition,
                  transferredBy: displayName || username,
                  notes: 'Returned during Exit Clearance formalities.',
                },
                ...a.transfers,
              ],
              updatedAt: now,
            }
      )
    );
    if (prevEmp) {
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id !== prevEmp.id
            ? emp
            : {
                ...emp,
                activityLogs: appendLog(
                  emp,
                  'Asset Returned (Exit Clearance)',
                  'Formalities',
                  `${target.assetCode} (${target.name}) returned and cleared for exit.`
                ),
              }
        )
      );
    }
    appendWorkspaceLog(
      'Exit Clearance',
      'Asset Returned',
      `${target.assetCode} (${target.name}) returned by ${prevEmp ? getFullName(prevEmp) : 'exiting member'}.`
    );
  };

  const handleAddFestival = (festival: Omit<Festival, 'id'>) => {
    setFestivals((prev) => [
      ...prev,
      { ...festival, id: `fest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ]);
  };

  const handleUpdateFestival = (id: string, patch: Omit<Festival, 'id'>) => {
    setFestivals((prev) => prev.map((f) => (f.id === id ? { ...patch, id } : f)));
  };

  const handleDeleteFestival = (id: string) => {
    setFestivals((prev) => prev.filter((f) => f.id !== id));
  };

  const handleAddReminder = (
    item: Omit<AdminReminder, 'id' | 'createdAt' | 'updatedAt' | 'done'>
  ) => {
    const now = new Date().toISOString();
    setReminders((prev) => [
      {
        ...item,
        id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        done: false,
        createdAt: now,
        updatedAt: now,
      },
      ...prev,
    ]);
  };

  const handleUpdateReminder = (
    id: string,
    patch: Partial<Pick<AdminReminder, 'title' | 'content' | 'dueDate' | 'tint' | 'pinned' | 'done'>>
  ) => {
    const now = new Date().toISOString();
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now } : r))
    );
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const handleMarkNotifRead = (id: string) => {
    setReadNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleMarkAllNotifsRead = (allIds: string[]) => {
    setReadNotifIds((prev) => Array.from(new Set([...prev, ...allIds])));
  };

  const appendWorkspaceLog = (section: string, action: string, details: string) => {
    setWorkspaceLogs((prev) => [
      {
        id: `wlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actor: username,
        section,
        action,
        details,
      },
      ...prev,
    ]);
  };

  const handleUpdateDepartments=(raw:DepartmentRecord[])=>{
    if(!hasPermission(permissions,'settings.departments'))throw Error('Department management permission required.');
    const next=validateDepartmentUpdate(departments,raw,employees,entities,stagedImports);
    setEmployees(prev=>renameAssignedDepartments(prev,departments,next));
    setStagedImports(prev=>renameStagedDepartments(prev,departments,next));
    setDepartments(next);
    appendWorkspaceLog('Teams & Departments','Departments Updated','Department directory and current assignments updated.');
  };

  const handleAddEntity = (entity: Omit<EntityRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    setEntities((prev) => [
      ...prev,
      {
        ...entity,
        id: `ent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    appendWorkspaceLog('Entities', 'Entity Added', `${entity.name} (${entity.entityId})`);
  };

  const handleUpdateEntity = (
    id: string,
    patch: Omit<EntityRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const existing = entities.find((e) => e.id === id);
    const oldName = existing?.name?.trim();
    const newName = patch.name.trim();
    const now = new Date().toISOString();
    setEntities((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now } : e))
    );
    if (oldName && newName && oldName.toLowerCase() !== newName.toLowerCase()) {
      const oldLower = oldName.toLowerCase();
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.entity.toLowerCase() === oldLower
            ? { ...emp, entity: newName as EntityName }
            : emp
        )
      );
      setManagedAssets((prev) =>
        prev.map((a) =>
          a.entity.toLowerCase() === oldLower ? { ...a, entity: newName } : a
        )
      );
      setPayrollRuns((prev) =>
        prev.map((r) =>
          r.entityName.toLowerCase() === oldLower ? { ...r, entityName: newName } : r
        )
      );
      setLetterTemplates((prev) =>
        prev.map((l) =>
          l.entityScope.toLowerCase() === oldLower ? { ...l, entityScope: newName } : l
        )
      );
      setAdmins((prev) =>
        prev.map((adm) =>
          adm.entityScope && adm.entityScope.toLowerCase() === oldLower
            ? { ...adm, entityScope: newName }
            : adm
        )
      );
      if (selectedCompanyFilter.toLowerCase() === oldLower) {
        setSelectedCompanyFilter(newName);
      }
      appendWorkspaceLog(
        'Entities',
        'Entity Renamed & Synced',
        `${oldName} → ${newName} (${patch.entityId})`
      );
    } else {
      appendWorkspaceLog('Entities', 'Entity Updated', `${patch.name} (${patch.entityId})`);
    }
  };

  const handleDeleteEntity = (id: string) => {
    const target = entities.find((e) => e.id === id);
    setEntities((prev) => prev.filter((e) => e.id !== id));
    if (target) {
      if (selectedCompanyFilter.toLowerCase() === target.name.toLowerCase()) {
        setSelectedCompanyFilter('ALL');
      }
      appendWorkspaceLog('Entities', 'Entity Deleted', `${target.name} (${target.entityId})`);
    }
  };

  const handleAddAdmin = (admin: AdminUser) => {
    setAdmins((prev) => [...prev, admin]);
    appendWorkspaceLog(
      'Roles & Permissions',
      'Admin Created',
      `${admin.name} (@${admin.username}) — Role: ${admin.roleName} (${admin.permissions.length} permissions)`
    );
  };

  const handleUpdateAdmin = (id: string, patch: Partial<AdminUser>) => {
    const target = admins.find((a) => a.id === id);
    setAdmins((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    if (target) {
      appendWorkspaceLog(
        'Roles & Permissions',
        'Admin Updated',
        `${patch.name || target.name} (@${patch.username || target.username})`
      );
    }
  };

  const handleDeleteAdmin = (id: string) => {
    const target = admins.find((a) => a.id === id);
    setAdmins((prev) => prev.filter((a) => a.id !== id));
    if (target) {
      appendWorkspaceLog(
        'Roles & Permissions',
        'Admin Removed',
        `${target.name} (@${target.username})`
      );
    }
  };

  const handleAddInternalNote = (
    note: Omit<InternalHrNote, 'id' | 'createdAt' | 'updatedAt' | 'author'>
  ) => {
    const now = new Date().toISOString();
    setInternalNotes((prev) => [
      {
        ...note,
        id: `inote-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        author: username,
        createdAt: now,
        updatedAt: now,
      },
      ...prev,
    ]);
    appendWorkspaceLog('Internal Notes', 'Note Added', `${note.title} (${note.category})`);
  };

  const handleUpdateInternalNote = (
    id: string,
    patch: Partial<Pick<InternalHrNote, 'title' | 'category' | 'content' | 'pinned'>>
  ) => {
    const now = new Date().toISOString();
    setInternalNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now } : n))
    );
    if (patch.title) {
      appendWorkspaceLog('Internal Notes', 'Note Updated', patch.title);
    }
  };

  const handleDeleteInternalNote = (id: string) => {
    const target = internalNotes.find((n) => n.id === id);
    setInternalNotes((prev) => prev.filter((n) => n.id !== id));
    if (target) {
      appendWorkspaceLog('Internal Notes', 'Note Deleted', target.title);
    }
  };

  const handleAddKt = (item: Omit<HrKtItem, 'id' | 'updatedBy' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    setKtItems((prev) => [
      {
        ...item,
        id: `kt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        updatedBy: username,
        updatedAt: now,
      },
      ...prev,
    ]);
    appendWorkspaceLog('KT of HR', 'KT Entry Added', `${item.title} (${item.category})`);
  };

  const handleUpdateKt = (id: string, patch: Omit<HrKtItem, 'id' | 'updatedBy' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    setKtItems((prev) =>
      prev.map((k) => (k.id === id ? { ...k, ...patch, updatedBy: username, updatedAt: now } : k))
    );
    appendWorkspaceLog('KT of HR', 'KT Entry Updated', `${patch.title} (${patch.status})`);
  };

  const handleDeleteKt = (id: string) => {
    const target = ktItems.find((k) => k.id === id);
    setKtItems((prev) => prev.filter((k) => k.id !== id));
    if (target) {
      appendWorkspaceLog('KT of HR', 'KT Entry Deleted', target.title);
    }
  };

  const handleUpdateDefaults = (next: WorkspaceDefaults) => {
    setWorkspaceDefaults(next);
    appendWorkspaceLog(
      'Settings',
      'Defaults Updated',
      `Org: ${next.organizationName}`
    );
  };

  const handleAddStagedImports = (rows: StagedImportRow[]) => {
    setStagedImports((prev) => [...rows, ...prev]);
    appendWorkspaceLog(
      'Bulk Import',
      'CSV Uploaded',
      `Staged ${rows.length} employee profile${rows.length === 1 ? '' : 's'} for review.`
    );
  };

  const handleUpdateStagedImport = (rowId: string, data: BulkImportRowData) => {
    setStagedImports((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, data } : row))
    );
  };

  const handleDeleteStagedImport = (rowId: string) => {
    setStagedImports((prev) => prev.filter((row) => row.id !== rowId));
  };

  const handleClearStagedImports = () => {
    setStagedImports([]);
  };

  const handlePublishStagedImports = (rowIds: string[], autoAssignIds: boolean): number => {
    const idSet = new Set(rowIds);
    const toPublish = stagedImports.filter((r) => idSet.has(r.id) && r.status === 'pending');
    if (toPublish.length === 0) return 0;

    const workingEmployeeList = [...employees];
    const newlyCreated: Employee[] = [];
    const sentMeta = new Map<string, { employeeId: string; squadId: string }>();

    for (const row of toPublish) {
      if(!isAssignableDepartment(departments,entities,row.data.entity,row.data.department))continue;
      let squadId = row.data.squadId.trim().toUpperCase();
      if (!squadId && autoAssignIds) {
        squadId = generateNextSquadId(workingEmployeeList);
      }
      if (!squadId) continue;

      const emp = buildActiveEmployeeFromImport(
        row.data,
        squadId,
        settings.entryChecklistTemplate,
        username
      );
      workingEmployeeList.push(emp);
      newlyCreated.push(emp);
      sentMeta.set(row.id, { employeeId: emp.id, squadId });
    }

    if (newlyCreated.length === 0) return 0;

    setEmployees((prev) => [...newlyCreated, ...prev]);
    setStagedImports((prev) =>
      prev.map((row) => {
        const meta = sentMeta.get(row.id);
        if (!meta) return row;
        return {
          ...row,
          status: 'sent',
          sentEmployeeId: meta.employeeId,
          sentSquadId: meta.squadId,
        };
      })
    );
    appendWorkspaceLog(
      'Bulk Import',
      'Published to Active Squad',
      `Added ${newlyCreated.length} verified employee${newlyCreated.length === 1 ? '' : 's'} to Active Squad.`
    );
    return newlyCreated.length;
  };

  const handleUpdateDbSyncPrefs = (next: DatabaseSyncPreferences) => {
    setDbSyncPrefs(next);
    saveDatabaseSyncPrefs(next);
  };

  const buildWorkspaceSnapshot = (): WorkspaceSnapshotPayload => ({
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    workspaceKey: dbSyncPrefs.workspaceKey,
    data: {
      employees,
      invites,
      settings,
      festivals,
      reminders,
      entities,
      departments,
      workspaceLogs,
      internalNotes,
      ktItems,
      workspaceDefaults,
      payslipTemplate,
      payrollRuns,
      sharedPayrollDrafts,
      letterTemplates,
      posterTemplates,
      generatedPosters,
      contacts,
      stagedImports,
      customFields,
      customFieldValues,
      managedAssets,
      reimbursements,
      employeeRequests,
    },
  });

  const scopedBaseline=useRef<Record<string,unknown>|null>(null);
  if(scoped&&!scopedBaseline.current)scopedBaseline.current=structuredClone(buildWorkspaceSnapshot().data);
  useEffect(()=>{
    if(activeViewId!=='squad-drafts'||(!hasPermission(permissions,'squad.invite')&&!hasPermission(permissions,'squad.publishDrafts')))return;
    let live=true;let busy=false;
    const refresh=async()=>{if(busy)return;busy=true;try{const r=await holaRequest<InviteList>('invites');if(!live)return;
      setInvites(prev=>{const remote=new Map(r.invites.map(i=>[i.token,i]));return [...r.invites.map(i=>{const local=prev.find(x=>x.token===i.token);return i.status==='Drafted'&&local?.employeeId?{...i,employeeId:local.employeeId}:i;}),...prev.filter(i=>!remote.has(i.token)&&!i.expiresAt)];});
      setEmployees(prev=>{const ids=new Set(prev.map(e=>e.id));const added=r.employees.filter(e=>!ids.has(e.id)).map(e=>({...blankEmployee(),...e}));if(scopedBaseline.current){const baseline=(scopedBaseline.current.employees||[]) as Employee[];scopedBaseline.current.employees=[...added,...baseline];scopedBaseline.current.invites=[...r.invites,...((scopedBaseline.current.invites||[]) as InviteRecord[]).filter(i=>!i.expiresAt)];}return added.length?[...added,...prev]:prev;});
    }catch{}finally{busy=false;}};
    void refresh();const timer=window.setInterval(refresh,15000);window.addEventListener('focus',refresh);return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[activeViewId,permissions]);
  const [scopeSaving,setScopeSaving]=useState(false);
  const [scopeMessage,setScopeMessage]=useState('');
  const saveScoped=async()=>{
    if(!scoped||!permissions||!scopedBaseline.current||scopeSaving)return;
    setScopeSaving(true);setScopeMessage('');
    try{
      const patch=createScopedPatch(scopedBaseline.current,buildWorkspaceSnapshot().data,permissions);
      if(!Object.keys(patch.modules).length&&!patch.employees.length&&!patch.deletedDraftIds.length){setScopeMessage('No changes to save.');return;}
      await scoped.save(patch);
    }catch(err){setScopeMessage(err instanceof Error?err.message:'Save failed.');}
    finally{setScopeSaving(false);}
  };

  const applyWorkspaceSnapshot = (
    snapshot: WorkspaceSnapshotPayload
  ): { restoredSummary: string } => {
    const d = snapshot.data || {};
    let empCount = employees.length;
    let contactCount = contacts.length;
    let runCount = payrollRuns.length;

    if (Array.isArray(d.employees)) {
      setEmployees(d.employees as Employee[]);
      empCount = d.employees.length;
    }
    if (Array.isArray(d.invites)) setInvites(d.invites as InviteRecord[]);
    if (d.settings && typeof d.settings === 'object') setSettings(d.settings as AppSettings);
    if (Array.isArray(d.festivals)) setFestivals(d.festivals as Festival[]);
    if (Array.isArray(d.reminders)) setReminders(d.reminders as AdminReminder[]);
    if (Array.isArray(d.entities)) setEntities(d.entities as EntityRecord[]);
    setDepartments(resolveDepartments(d.departments,Array.isArray(d.employees)?d.employees as Employee[]:employees));
    if (Array.isArray(d.workspaceLogs)) setWorkspaceLogs(d.workspaceLogs as WorkspaceLogEntry[]);
    if (Array.isArray(d.internalNotes)) setInternalNotes(d.internalNotes as InternalHrNote[]);
    if (Array.isArray(d.ktItems)) setKtItems(d.ktItems as HrKtItem[]);
    if (d.workspaceDefaults && typeof d.workspaceDefaults === 'object') {
      setWorkspaceDefaults(d.workspaceDefaults as WorkspaceDefaults);
    }
    if (d.payslipTemplate && typeof d.payslipTemplate === 'object') {
      setPayslipTemplate(d.payslipTemplate as PayslipTemplateConfig);
    }
    if (Array.isArray(d.payrollRuns)) {
      setPayrollRuns(d.payrollRuns as PayrollRunRecord[]);
      runCount = d.payrollRuns.length;
    }
    if (d.sharedPayrollDrafts && typeof d.sharedPayrollDrafts === 'object') {
      setSharedPayrollDrafts(d.sharedPayrollDrafts as Record<string, PayrollDraftRow>);
    }
    if (Array.isArray(d.letterTemplates)) {
      setLetterTemplates(d.letterTemplates as LetterTemplate[]);
    }
    if (Array.isArray(d.posterTemplates)) {
      setPosterTemplates(d.posterTemplates as PosterTemplate[]);
    }
    if (Array.isArray(d.generatedPosters)) {
      setGeneratedPosters(d.generatedPosters as GeneratedPosterRecord[]);
    }
    if (Array.isArray(d.contacts)) {
      setContacts(d.contacts as ContactRecord[]);
      contactCount = d.contacts.length;
    }
    if (Array.isArray(d.stagedImports)) {
      setStagedImports(d.stagedImports as StagedImportRow[]);
    }
    if (Array.isArray(d.customFields)) {
      setCustomFields(d.customFields as CustomFieldDefinition[]);
    }
    if (d.customFieldValues && typeof d.customFieldValues === 'object') {
      setCustomFieldValues(d.customFieldValues as CustomFieldValuesMap);
    }
    if (Array.isArray(d.managedAssets)) {
      setManagedAssets(d.managedAssets as ManagedAsset[]);
    }
    if (Array.isArray(d.reimbursements)) {
      setReimbursements(d.reimbursements as ReimbursementRecord[]);
    }
    if (Array.isArray(d.employeeRequests)) {
      setEmployeeRequests(d.employeeRequests as EmployeeRequestRecord[]);
    }

    setSelectedEmployeeId(null);
    return {
      restoredSummary: `${empCount} employees, ${contactCount} contacts, ${runCount} payroll runs`,
    };
  };

  const handleClearAllWorkspaceData = (options: {
    mode: 'records-only' | 'complete';
    resetAiConfigs?: boolean;
    clearLogs?: boolean;
    suppressAutoSync?: boolean;
  }) => {
    if (options.suppressAutoSync !== false) {
      suppressNextAutoSyncRef.current = true;
    }

    setEmployees([]);
    setInvites([]);
    setPayrollRuns([]);
    setSharedPayrollDrafts({});
    setSalarySheetSeed({});
    setStagedImports([]);
    setContacts([]);
    setManagedAssets([]);
    setReimbursements([]);
    setEmployeeRequests([]);
    setCustomFieldValues({});
    setReminders([]);
    setReadNotifIds([]);
    setInternalNotes([]);
    setGeneratedPosters([]);
    setSelectedEmployeeId(null);
    setSelectedCompanyFilter('ALL');

    if (options.mode === 'complete') {
      setDepartments([]);
      setEntities([]);
      setFestivals([]);
      setKtItems([]);
      setCustomFields([]);
      setLetterTemplates([]);
      setPosterTemplates([]);
      setPayslipTemplate(DEFAULT_PAYSLIP_TEMPLATE);
      setSettings({
        assetTypes: [],
        entryChecklistTemplate: [],
        exitChecklistTemplate: [],
      });
      setWorkspaceDefaults(DEFAULT_WORKSPACE_DEFAULTS);
    }

    if (options.resetAiConfigs) {
      saveAiLlmConfigs(createDefaultAiLlms());
      window.dispatchEvent(new CustomEvent('shreyas-ai-llms-updated'));
    }

    if (options.clearLogs) {
      setWorkspaceLogs([]);
    } else {
      setWorkspaceLogs([
        {
          id: makeLogId(),
          timestamp: new Date().toISOString(),
          actor: displayName || username,
          section: 'Database',
          action:
            options.mode === 'complete'
              ? 'Complete Data Deleted'
              : 'Operational Data Cleared',
          details:
            options.mode === 'complete'
              ? 'Deleted all workspace data including entities, templates, checklists, custom fields, employees, assets, payroll, contacts, notes, and festivals.'
              : 'Cleared operational records (employees, assets, contacts, payroll, invites, reminders, notes, posters) while preserving entities, templates, checklists, custom fields, and admins.',
        },
      ]);
    }
  };

  useEffect(() => {
    if (!hasMountedAutoSyncRef.current) {
      hasMountedAutoSyncRef.current = true;
      return;
    }
    if (suppressNextAutoSyncRef.current) {
      suppressNextAutoSyncRef.current = false;
      return;
    }
    if (!dbSyncPrefs.autoSync || dbSyncPrefs.preferredMode === 'browser-only' || dbSyncPrefs.preferredMode === 'mysql') {
      return;
    }
    const mode = dbSyncPrefs.preferredMode;
    const timer = window.setTimeout(() => {
      const snapshot = buildWorkspaceSnapshot();
      pushWorkspaceToDatabase({
        provider: mode,
        workspaceKey: dbSyncPrefs.workspaceKey,
        tableName: dbSyncPrefs.tableName,
        snapshot,
      })
        .then((res) => {
          setDbSyncPrefs((prev) => {
            const next = { ...prev, lastSyncedAt: res.updatedAt };
            saveDatabaseSyncPrefs(next);
            return next;
          });
        })
        .catch(() => {
          // Silent background sync fallback; browser storage still holds latest changes.
        });
    }, 2500);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dbSyncPrefs.autoSync,
    dbSyncPrefs.preferredMode,
    dbSyncPrefs.workspaceKey,
    dbSyncPrefs.tableName,
    employees,
    invites,
    settings,
    festivals,
    reminders,
    entities,
    departments,
    internalNotes,
    ktItems,
    workspaceDefaults,
    payslipTemplate,
    payrollRuns,
    sharedPayrollDrafts,
    letterTemplates,
    posterTemplates,
    generatedPosters,
    contacts,
    stagedImports,
    customFields,
    customFieldValues,
    managedAssets,
  ]);

  const handleFillDummyData = (): string => {
    suppressNextAutoSyncRef.current = true;
    const bundle = generateDummyWorkspaceBundle({
      existingEmployees: employees,
      existingAssets: managedAssets,
      existingContacts: contacts,
      existingEntities: entities,
      existingPayrollRuns: payrollRuns,
      existingInvites: invites,
      existingReminders: reminders,
      existingNotes: internalNotes,
      existingKtItems: ktItems,
      existingFestivals: festivals,
      existingLetters: letterTemplates,
      existingPosterTemplates: posterTemplates,
      existingCustomFields: customFields,
      actorName: displayName || username,
    });

    setEmployees(bundle.employees.map(e=>employees.some(old=>old.id===e.id)||isAssignableDepartment(departments,bundle.entities,e.entity,e.department)?e:{...e,department:departments.find(d=>d.active&&(!d.entityId||bundle.entities.some(ent=>ent.id===d.entityId&&ent.name===e.entity)))?.name||''}));
    setManagedAssets(bundle.assets);
    setContacts(bundle.contacts);
    setEntities(bundle.entities);
    setPayrollRuns(bundle.payrollRuns);
    setInvites(bundle.invites);
    setReminders(bundle.reminders);
    setInternalNotes(bundle.notes);
    setKtItems(bundle.ktItems);
    setFestivals(bundle.festivals);
    setLetterTemplates(bundle.letterTemplates);
    setPosterTemplates(bundle.posterTemplates);
    setCustomFields(bundle.customFields);
    if (reimbursements.length === 0) {
      setReimbursements(createSampleReimbursements(bundle.employees));
    }
    if (employeeRequests.length === 0) {
      setEmployeeRequests(createSampleEmployeeRequests(bundle.employees));
    }

    if (
      settings.assetTypes.length === 0 &&
      settings.entryChecklistTemplate.length === 0 &&
      settings.exitChecklistTemplate.length === 0
    ) {
      setSettings(DEFAULT_APP_SETTINGS);
    }

    const summary = `Added ${bundle.addedCounts.employees} employees, ${bundle.addedCounts.assets} assets, ${bundle.addedCounts.contacts} contacts, ${bundle.addedCounts.payrollRuns} payroll runs, ${bundle.addedCounts.invites} invites, ${bundle.addedCounts.reminders} reminders, and ${bundle.addedCounts.notes} HR notes.`;
    appendWorkspaceLog('Database', 'Dummy Data Filled (50+)', summary);
    return summary;
  };

  const handleResetDemoData = () => {
    suppressNextAutoSyncRef.current = true;
    const fresh = createSeedEmployees();
    setEmployees(fresh);
    setInvites([]);
    setPayrollRuns([]);
    setSharedPayrollDrafts({});
    setSalarySheetSeed({});
    setStagedImports([]);
    setSettings(DEFAULT_APP_SETTINGS);
    setFestivals(createDefaultFestivals());
    setReminders(createDefaultReminders());
    setReadNotifIds([]);
    setEntities(createDefaultEntities());
    setDepartments(resolveDepartments(undefined,fresh));
    setInternalNotes(createDefaultInternalNotes());
    setKtItems(createDefaultHrKtItems());
    setWorkspaceDefaults(DEFAULT_WORKSPACE_DEFAULTS);
    setPayslipTemplate(DEFAULT_PAYSLIP_TEMPLATE);
    setLetterTemplates(createDefaultLetterTemplates());
    setPosterTemplates(createDefaultPosterTemplates());
    setGeneratedPosters([]);
    setContacts(createDefaultContacts());
    setCustomFields(createDefaultCustomFields());
    setCustomFieldValues({});
    setManagedAssets(createDefaultManagedAssets(fresh));
    setReimbursements(createSampleReimbursements(fresh));
    setEmployeeRequests(createSampleEmployeeRequests(fresh));
    setSelectedCompanyFilter('ALL');
    setSelectedEmployeeId(null);
    setWorkspaceLogs([
      {
        id: makeLogId(),
        timestamp: new Date().toISOString(),
        actor: displayName || username,
        section: 'Database',
        action: 'Demo / Seed Data Restored',
        details: `Restored ${fresh.length} seeded squad members, default entities, assets, contacts, letters, posters, custom fields, checklists, and AI model configs.`,
      },
      ...createDefaultWorkspaceLogs(),
    ]);
    saveAiLlmConfigs(createDefaultAiLlms());
    window.dispatchEvent(new CustomEvent('shreyas-ai-llms-updated'));
  };

  return (
    <DepartmentsProvider departments={departments} entities={entities}>
    <CustomFieldsProvider
      fields={customFields}
      values={customFieldValues}
      onChangeFields={setCustomFields}
      onChangeValues={setCustomFieldValues}
      canManageFields={!permissions || hasPermission(permissions,'settings.customFields')}
    >
      <motion.div
        key="dashboard-view"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
        className="flex min-h-screen w-full flex-col bg-white"
      >
        <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-2 sm:gap-4 border-b border-[#e8ecf1] bg-[#f8fafd] px-3 sm:px-5 print:hidden">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand navigation menu' : 'Toggle navigation menu'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#444746] transition-colors duration-150 hover:bg-[#eaedf2] hover:text-[#1f1f1f]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleSelectView('galaxy')}
              className="flex shrink-0 items-center gap-2 text-left"
            >
              <BrandMark variant="group" size={40} />
            </button>

            <div className="hidden xl:flex items-center gap-1.5 pl-3 ml-1 border-l border-[#e5e8ec] text-[13px] text-[#5f6368] min-w-0">
              {activeView.parentLabel && (
                <>
                  <span className="whitespace-nowrap">{activeView.parentLabel}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9aa0a6]" aria-hidden="true" />
                </>
              )}
              <span className="truncate font-medium text-[#1f1f1f]">
                {selectedEmployee
                  ? `${selectedEmployee.firstName} ${selectedEmployee.lastName}`.trim()
                  : activeView.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Multi-Company Workspace Switcher / Entity Isolation Indicator */}
            {lockedCompanyName ? (
              <div
                title={`Data isolated to ${lockedCompanyName}`}
                className="hidden md:flex h-9 items-center gap-1.5 rounded-full border border-[#d3e3fd] bg-[#edf4ff] px-3 text-[12px] font-medium text-[#0b57d0]"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{lockedCompanyName}</span>
              </div>
            ) : (
              <div className="relative flex items-center">
                <Building2
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#5f6368]"
                  aria-hidden="true"
                />
                <select
                  aria-label="Filter workspace by company entity"
                  value={activeCompany}
                  onChange={(e) => {
                    setSelectedCompanyFilter(e.target.value);
                    setSelectedEmployeeId(null);
                  }}
                  className="h-9 max-w-[130px] sm:max-w-[175px] cursor-pointer rounded-full border border-[#dde3ec] bg-white pl-8 pr-6 text-[12px] font-medium text-[#1f1f1f] outline-none transition-colors hover:border-[#0b57d0] focus:border-[#0b57d0]"
                >
                  <option value="ALL">All Companies</option>
                  {entities.map((ent) => (
                    <option key={ent.id} value={ent.name}>
                      {ent.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Universal Search Trigger */}
            <button
              type="button"
              onClick={() => setUniversalSearchOpen(true)}
              aria-label="Open universal search"
              className="flex h-9 items-center gap-2 rounded-full border border-[#dde3ec] bg-white px-2.5 sm:px-3.5 text-[12.5px] text-[#5f6368] transition-colors hover:border-[#0b57d0] hover:text-[#1f1f1f]"
            >
              <Search className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden lg:inline-flex items-center rounded border border-[#e0e5ec] bg-[#f8fafd] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#5f6368]">
                Ctrl K
              </kbd>
            </button>

            <div className="hidden sm:flex">
              <LiveHeaderClock />
            </div>

            <NotificationPanel
              employees={scopedEmployees}
              festivals={festivals}
              reminders={reminders}
              managedAssets={scopedAssets}
              readIds={readNotifIds}
              onMarkRead={handleMarkNotifRead}
              onMarkAllRead={handleMarkAllNotifsRead}
              onOpenProfile={(id) => setSelectedEmployeeId(id)}
              onNavigateView={handleSelectView}
            />

            <div ref={menuContainerRef} className="relative shrink-0">
              <motion.button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
                aria-label="Account menu"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0b57d0] font-display text-[14px] font-semibold text-white ring-2 ring-transparent transition-[box-shadow,background-color] duration-150 hover:bg-[#0842a0] hover:ring-[#d3e3fd]"
              >
                {initial}
              </motion.button>

              <AnimatePresence>
                {accountMenuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 mt-2 w-64 origin-top-right overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white p-4 shadow-[0_8px_28px_rgba(60,64,67,0.12)]"
                  >
                    <div className="flex items-center gap-3 border-b border-[#eceff3] pb-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0b57d0] font-display text-[15px] font-semibold text-white">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-[14px] font-semibold text-[#1f1f1f]">
                          {displayName || username}
                        </p>
                        <p className="truncate text-[12px] text-[#5f6368]">
                          @{username} · {roleName}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1 pt-2.5">
                      {!scoped && (!allowedViewIds || allowedViewIds.has('settings')) && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setSelectedEmployeeId(null);
                            setSettingsInitialTab('database');
                            setActiveViewId('settings');
                          }}
                          className="flex h-10 w-full items-center gap-2.5 rounded-full px-3.5 text-[14px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                        >
                          <Database className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                          <span>Database &amp; Backup</span>
                        </button>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onSignOut();
                        }}
                        className="flex h-10 w-full items-center gap-2.5 rounded-full px-3.5 text-[14px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                      >
                        <LogOut className="h-4 w-4 text-[#444746]" aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {scoped&&<div className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b bg-[#e8f0fe] px-4 py-2 text-sm print:hidden"><span className="font-medium">Role-scoped workspace · Changes are saved only when you click Save</span><button type="button" disabled={scopeSaving} onClick={()=>void saveScoped()} className="rounded-full bg-[#0b57d0] px-4 py-2 text-white disabled:opacity-50">{scopeSaving?'Saving…':'Save changes'}</button><button type="button" disabled={scopeSaving} onClick={()=>{if(window.confirm('Refresh from MySQL? Unsaved changes will be lost.'))void scoped.reload();}} className="rounded-full border bg-white px-3 py-2">Refresh workspace</button>{scopeMessage&&<span role="status" className="text-[#b3261e]">{scopeMessage}</span>}</div>}
        <div className="flex min-h-[calc(100vh-4rem)] w-full flex-1">
          <div className="print:hidden">
            <Sidebar
              activeViewId={activeViewId}
              expandedGroups={expandedGroups}
              collapsed={sidebarCollapsed}
              mobileOpen={mobileMenuOpen}
              allowedViewIds={allowedViewIds}
              onSelectView={handleSelectView}
              onToggleGroup={handleToggleGroup}
              onCloseMobile={() => setMobileMenuOpen(false)}
              onExpandDesktop={() => setSidebarCollapsed(false)}
            />
          </div>

          <main className="min-w-0 flex-1 bg-white px-4 py-5 sm:px-6 sm:py-7 lg:px-10 lg:py-8 print:p-0">
            <div className="mx-auto max-w-[1360px]">
              {activeCompany !== 'ALL' &&
                activeViewId !== 'payroll-generator' &&
                activeViewId !== 'salary-sheet' && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d3e3fd] bg-[#f4f8ff] px-4 py-2.5 text-[12.5px] text-[#0842a0] print:hidden">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 shrink-0 text-[#0b57d0]" />
                    <span>
                      Company workspace isolated to{' '}
                      <strong className="font-semibold text-[#1f1f1f]">{activeCompany}</strong> —
                      showing only its squad, payroll runs, assets, letters &amp; media.
                    </span>
                  </div>
                  {!lockedCompanyName && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCompanyFilter('ALL');
                        setSelectedEmployeeId(null);
                      }}
                      className="rounded-full bg-white px-3 py-1 text-[12px] font-medium text-[#0b57d0] border border-[#c5dafc] hover:bg-[#edf4ff]"
                    >
                      Show All Companies
                    </button>
                  )}
                </div>
              )}

              <AnimatePresence mode="wait">
                {selectedEmployee ? (
                  <motion.div
                    key={`profile-${selectedEmployee.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <EmployeeProfile
                      permissions={permissions}
                      employee={selectedEmployee}
                      entities={entities}
                      payslipTemplate={payslipTemplate}
                      assetTypes={settings.assetTypes}
                      nextSquadId={nextSquadId}
                      onBack={() => setSelectedEmployeeId(null)}
                      onUpdateFields={handleUpdateFields}
                      onPublishDraft={handlePublishDraft}
                      onAddDocument={handleAddDocument}
                      onUpdateDocument={handleUpdateDocument}
                      onDeleteDocument={handleDeleteDocument}
                      onSaveSalaryConfig={handleSaveSalaryConfig}
                      onAddAdvance={handleAddAdvance}
                      onToggleAdvance={handleToggleAdvance}
                      onDeleteAdvance={handleDeleteAdvance}
                      onGeneratePayslip={handleGeneratePayslip}
                      onSaveInsurance={handleSaveInsurance}
                      onAddNote={handleAddNote}
                      onTogglePinNote={handleTogglePinNote}
                      onDeleteNote={handleDeleteNote}
                      onAddSalaryRevision={handleAddSalaryRevision}
                      onAddDesignationRevision={handleAddDesignationRevision}
                      onAddAsset={handleAddAsset}
                      onHandoverAsset={handleHandoverAsset}
                      onDeleteAsset={handleDeleteAsset}
                      onEnsureAssetType={handleEnsureAssetType}
                    />
                  </motion.div>
                ) : activeViewId === 'galaxy' ? (
                  <motion.div
                    key="view-galaxy"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <GalaxyView
                      departmentEntity={activeCompany}
                      entityNames={scopedEntities.map(e=>e.name)}
                      username={username}
                      displayName={displayName}
                      roleName={roleName}
                      employees={scopedEmployees}
                      reminders={reminders}
                      onAddReminder={handleAddReminder}
                      onUpdateReminder={handleUpdateReminder}
                      onDeleteReminder={handleDeleteReminder}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                      onOpenInviteModal={() => {if(hasPermission(permissions,'squad.invite'))setInviteModalOpen(true);}}
                      onOpenUniversalSearch={() => setUniversalSearchOpen(true)}
                      onNavigateView={handleSelectView}
                      onNavigateDirectory={handleNavigateDirectory}
                    />
                  </motion.div>
                ) : activeViewId === 'special-birthdays' ||
                  activeViewId === 'special-anniversaries' ||
                  activeViewId === 'special-festivals' ? (
                  <motion.div
                    key={`view-${activeViewId}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <SpecialDaysView
                      mode={
                        activeViewId === 'special-birthdays'
                          ? 'birthdays'
                          : activeViewId === 'special-anniversaries'
                            ? 'anniversaries'
                            : 'festivals'
                      }
                      employees={scopedEmployees}
                      festivals={festivals}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                      onAddFestival={handleAddFestival}
                      onUpdateFestival={handleUpdateFestival}
                      onDeleteFestival={handleDeleteFestival}
                    />
                  </motion.div>
                ) : activeViewId === 'squad-drafts' ? (
                  <motion.div
                    key="view-drafts"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <DraftsQueueView
                      employees={scopedEmployees}
                      invites={scopedInvites}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                      onDeleteDraft={handleDeleteDraft}
                      onOpenInviteModal={() => {if(hasPermission(permissions,'squad.invite'))setInviteModalOpen(true);}}
                      canInvite={hasPermission(permissions,'squad.invite')}
                      onReissue={async inv=>{await handleCreateInvite({...inv,entity:entities.some(e=>e.name===inv.entity)?inv.entity!:entities[0]?.name||'',replaceToken:inv.token});}}
                      onPreviewHola={(inv) => {window.open(inviteUrl(inv.token,true),'_blank','noopener,noreferrer');}}
                    />
                  </motion.div>
                ) : activeViewId === 'squad-active' ||
                  activeViewId === 'squad-interns' ||
                  activeViewId === 'squad-past' ? (
                  <motion.div
                    key={`view-${activeViewId}-${directorySeedFilter.key}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <SquadDirectory
                      entityNames={scopedEntities.map(e=>e.name)}
                      departmentEntity={activeCompany}
                      mode={
                        activeViewId === 'squad-active'
                          ? 'active'
                          : activeViewId === 'squad-interns'
                            ? 'interns'
                            : 'past'
                      }
                      employees={scopedEmployees}
                      initialEntity={directorySeedFilter.entity}
                      initialDepartment={directorySeedFilter.department}
                      initialType={directorySeedFilter.type}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                      onOpenInviteModal={() => {if(hasPermission(permissions,'squad.invite'))setInviteModalOpen(true);}}
                      onStatusChange={payload=>{if(hasPermission(permissions,'squad.exitInitiate'))handleStatusChange(payload);else window.alert('Your role cannot change employment status.');}}
                      onDeleteEmployee={scoped?undefined:handleDeleteEmployee}
                    />
                  </motion.div>
                ) : activeViewId === 'squad-trash' ? (
                  <motion.div
                    key="view-squad-trash"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <TrashView
                      items={trashedEmployees}
                      onRestore={handleRestoreFromTrash}
                      onDeleteForever={handlePermanentDeleteFromTrash}
                      onEmptyTrash={handleEmptyTrash}
                    />
                  </motion.div>
                ) : activeViewId === 'formalities-entry' || activeViewId === 'formalities-exit' ? (
                  <motion.div
                    key={`view-${activeViewId}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <FormalitiesView
                      mode={activeViewId === 'formalities-exit' ? 'exit' : 'entry'}
                      employees={scopedEmployees}
                      managedAssets={scopedAssets}
                      onReturnAssetForExit={handleReturnAssetForExit}
                      onToggleChecklistItem={handleToggleChecklistItem}
                      onCompleteExitToPastSquad={handleCompleteExitToPastSquad}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                    />
                  </motion.div>
                ) : activeViewId === 'payroll-generator' ? (
                  <motion.div
                    key="view-payroll-generator"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <PayrollGeneratorView
                      employees={employees}
                      entities={entities}
                      payslipTemplate={payslipTemplate}
                      payrollRuns={payrollRuns}
                      managedAssets={managedAssets}
                      canGenerate={hasPermission(permissions, 'payroll.generate')}
                      canUnlockPayroll={!permissions || hasPermission(permissions, 'settings.roles')}
                      sharedDraftRows={sharedPayrollDrafts}
                      onUpdateSharedDraftRows={setSharedPayrollDrafts}
                      onOpenSalarySheet={(entityName, monthValue) => {
                        setSalarySheetSeed({ entityName, monthValue });
                        setExpandedGroups((prev) => ({ ...prev, payroll: true }));
                        setSelectedEmployeeId(null);
                        setActiveViewId('salary-sheet');
                      }}
                      onPushPayrollRun={handlePushPayrollRun}
                      onGenerateSinglePayslip={handlePushSinglePayslip}
                      onConfirmRunPayment={handleConfirmRunPayment}
                      onUpdateSinglePayslipPayment={handleUpdateSinglePayslipPayment}
                      onReverseRun={handleReverseRun}
                      onToggleLockRun={handleToggleLockRun}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                      onOpenPayslipSettings={() => {
                        setSettingsInitialTab('payslip');
                        setSelectedEmployeeId(null);
                        setActiveViewId('settings');
                      }}
                    />
                  </motion.div>
                ) : activeViewId === 'salary-sheet' ? (
                  <motion.div
                    key="view-salary-sheet"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <SalarySheetGeneratorView
                      employees={employees}
                      entities={entities}
                      payrollRuns={payrollRuns}
                      sharedDraftRows={sharedPayrollDrafts}
                      onUpdateSharedDraftRows={setSharedPayrollDrafts}
                      defaultEntityName={salarySheetSeed.entityName}
                      defaultMonthValue={salarySheetSeed.monthValue}
                    />
                  </motion.div>
                ) : activeViewId === 'letters' ? (
                  <motion.div
                    key="view-letters"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <LettersView
                      templates={scopedLetters}
                      employees={scopedEmployees}
                      entities={scopedEntities}
                      actorName={displayName}
                      onAddTemplate={(tpl) => {
                        const created: LetterTemplate = {
                          ...tpl,
                          id: `ltr-${Date.now()}`,
                          updatedBy: displayName,
                          updatedAt: new Date().toISOString(),
                        };
                        setLetterTemplates((prev) => [created, ...prev]);
                        appendWorkspaceLog('Letters', 'Template Added', `${created.category}: ${created.title}`);
                      }}
                      onUpdateTemplate={(id, patch) => {
                        setLetterTemplates((prev) =>
                          prev.map((item) =>
                            item.id === id
                              ? {
                                  ...item,
                                  ...patch,
                                  updatedBy: displayName,
                                  updatedAt: new Date().toISOString(),
                                }
                              : item
                          )
                        );
                        appendWorkspaceLog('Letters', 'Template Updated', `${patch.category}: ${patch.title}`);
                      }}
                      onDeleteTemplate={(id) => {
                        setLetterTemplates((prev) => prev.filter((item) => item.id !== id));
                      }}
                    />
                  </motion.div>
                ) : activeViewId === 'content-writer' ? (
                  <motion.div
                    key="view-content-writer"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ContentWriterView employees={scopedEmployees} />
                  </motion.div>
                ) : activeViewId === 'content-image' ? (
                  <motion.div
                    key="view-content-image"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ContentImageView
                      employees={scopedEmployees}
                      templates={posterTemplates}
                      gallery={generatedPosters}
                      onAddTemplate={(tpl) => {
                        const created: PosterTemplate = {
                          ...tpl,
                          id: `ptpl-${Date.now()}`,
                          updatedAt: new Date().toISOString(),
                        };
                        setPosterTemplates((prev) => [created, ...prev]);
                        appendWorkspaceLog(
                          'Content AI',
                          'Poster Template Added',
                          `${created.occasion}: ${created.name}`
                        );
                      }}
                      onUpdateTemplate={(id, patch) => {
                        setPosterTemplates((prev) =>
                          prev.map((item) =>
                            item.id === id
                              ? {
                                  ...item,
                                  ...patch,
                                  updatedAt: new Date().toISOString(),
                                }
                              : item
                          )
                        );
                        appendWorkspaceLog(
                          'Content AI',
                          'Poster Template Updated',
                          `${patch.occasion}: ${patch.name}`
                        );
                      }}
                      onDeleteTemplate={(id) => {
                        setPosterTemplates((prev) => prev.filter((item) => item.id !== id));
                      }}
                      onSavePoster={(poster) => {
                        const created: GeneratedPosterRecord = {
                          ...poster,
                          id: `pimg-${Date.now()}`,
                          createdAt: new Date().toISOString(),
                        };
                        setGeneratedPosters((prev) => [created, ...prev].slice(0, 20));
                        appendWorkspaceLog(
                          'Content AI',
                          'Poster Generated',
                          `${created.occasion}${created.squadId ? ` for ${created.squadId}` : ''}`
                        );
                      }}
                      onDeletePoster={(id) => {
                        setGeneratedPosters((prev) => prev.filter((item) => item.id !== id));
                      }}
                    />
                  </motion.div>
                ) : activeViewId === 'insurances' ? (
                  <motion.div
                    key="view-insurances"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <InsurancesView
                      employees={scopedEmployees}
                      entities={scopedEntities}
                      canManage={hasPermission(permissions, 'insurances.manage')}
                      onSaveInsurance={handleSaveInsurance}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                    />
                  </motion.div>
                ) : activeViewId === 'assets' ? (
                  <motion.div
                    key="view-assets"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <AssetManagementView
                      assets={scopedAssets}
                      employees={scopedEmployees}
                      entities={scopedEntities}
                      activeCompanyFilter={activeCompany}
                      actorName={displayName || username}
                      canManage={
                        !permissions ||
                        hasPermission(permissions, 'assets.manage') ||
                        hasPermission(permissions, 'profile.assets')
                      }
                      onAddAsset={handleAddManagedAsset}
                      onUpdateAsset={handleUpdateManagedAsset}
                      onDeleteAsset={handleDeleteManagedAsset}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                    />
                  </motion.div>
                ) : activeViewId === 'media-manager' ? (
                  <motion.div
                    key="view-media-manager"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <MediaManagerView
                      employees={scopedEmployees}
                      entities={scopedEntities}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                      onUploadDocument={handleAddDocument}
                    />
                  </motion.div>
                ) : activeViewId === 'reimbursements' ? (
                  <motion.div
                    key="view-reimbursements"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ReimbursementsView
                      employees={scopedEmployees}
                      entities={scopedEntities}
                      reimbursements={reimbursements}
                      reviewerName={displayName || username}
                      onAddReimbursement={(item) => {
                        const now = new Date().toISOString();
                        const created: ReimbursementRecord = {
                          ...item,
                          id: `reimb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          createdAt: now,
                          updatedAt: now,
                        };
                        setReimbursements((prev) => [created, ...prev]);
                        appendWorkspaceLog(
                          'Reimbursements',
                          'Claim Added',
                          `${created.employeeName} — ₹${created.amount.toLocaleString('en-IN')} (${created.type} · ${created.eventName})`
                        );
                      }}
                      onUpdateReimbursement={(id, patch) => {
                        setReimbursements((prev) =>
                          prev.map((r) =>
                            r.id === id
                              ? { ...r, ...patch, updatedAt: new Date().toISOString() }
                              : r
                          )
                        );
                        if (patch.status) {
                          appendWorkspaceLog(
                            'Reimbursements',
                            `Claim ${patch.status}`,
                            `Claim ${id} marked ${patch.status}${patch.reviewRemarks ? ` — ${patch.reviewRemarks}` : ''}`
                          );
                        }
                      }}
                      onDeleteReimbursement={(id) => {
                        const target = reimbursements.find((r) => r.id === id);
                        setReimbursements((prev) => prev.filter((r) => r.id !== id));
                        if (target) {
                          appendWorkspaceLog(
                            'Reimbursements',
                            'Claim Deleted',
                            `${target.employeeName} — ₹${target.amount.toLocaleString('en-IN')} (${target.eventName})`
                          );
                        }
                      }}
                    />
                  </motion.div>
                ) : activeViewId === 'requests' ? (
                  <motion.div
                    key="view-requests"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <RequestsInboxView
                      requests={employeeRequests}
                      reviewerName={displayName || username}
                      onApproveRequest={(req, reviewRemarks) => {
                        const now = new Date().toISOString();
                        setEmployeeRequests((prev) =>
                          prev.map((r) =>
                            r.id === req.id
                              ? {
                                  ...r,
                                  status: 'Approved',
                                  reviewedBy: displayName || username,
                                  reviewedAt: now,
                                  reviewRemarks: reviewRemarks || undefined,
                                  updatedAt: now,
                                }
                              : r
                          )
                        );
                        if (req.requestType === 'bank-update' && req.requestedBankDetails) {
                          const nextBank = req.requestedBankDetails;
                          setEmployees((prev) =>
                            prev.map((emp) =>
                              emp.id === req.employeeId
                                ? {
                                    ...emp,
                                    accountHolderName: nextBank.accountHolderName,
                                    accountNumber: nextBank.accountNumber,
                                    ifscCode: nextBank.ifscCode,
                                    bankBranch: nextBank.bankBranch,
                                    upiId: nextBank.upiId,
                                    activityLogs: appendLog(
                                      emp,
                                      'Bank Details Updated (Approved)',
                                      'Bank',
                                      `Approved portal bank update request (A/C ${nextBank.accountNumber}, IFSC ${nextBank.ifscCode}) by ${displayName || username}.`
                                    ),
                                  }
                                : emp
                            )
                          );
                        }
                        appendWorkspaceLog(
                          'Requests',
                          'Request Approved',
                          `${req.subject} for ${req.employeeName} (${req.targetTeam})`
                        );
                      }}
                      onRejectRequest={(req, reviewRemarks) => {
                        const now = new Date().toISOString();
                        setEmployeeRequests((prev) =>
                          prev.map((r) =>
                            r.id === req.id
                              ? {
                                  ...r,
                                  status: 'Rejected',
                                  reviewedBy: displayName || username,
                                  reviewedAt: now,
                                  reviewRemarks: reviewRemarks || undefined,
                                  updatedAt: now,
                                }
                              : r
                          )
                        );
                        appendWorkspaceLog(
                          'Requests',
                          'Request Rejected',
                          `${req.subject} for ${req.employeeName}`
                        );
                      }}
                      onDeleteRequest={(id) => {
                        setEmployeeRequests((prev) => prev.filter((r) => r.id !== id));
                      }}
                    />
                  </motion.div>
                ) : activeViewId === 'contacts' ? (
                  <motion.div
                    key="view-contacts"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ContactsView
                      contacts={contacts}
                      canManage={
                        hasPermission(permissions, 'contacts.manage') ||
                        hasPermission(permissions, 'squad.invite')
                      }
                      onAddContact={(data) => {
                        const now = new Date().toISOString();
                        const created: ContactRecord = {
                          ...data,
                          id: `cnt-${Date.now()}`,
                          createdBy: displayName,
                          createdAt: now,
                          updatedAt: now,
                        };
                        setContacts((prev) => [created, ...prev]);
                        appendWorkspaceLog(
                          'Contacts',
                          'Contact Added',
                          `${created.name} (${created.category}) — ${created.personalPhone}`
                        );
                        return created.id;
                      }}
                      onUpdateContact={(id, patch) => {
                        setContacts((prev) =>
                          prev.map((c) =>
                            c.id === id
                              ? {
                                  ...c,
                                  ...patch,
                                  updatedAt: new Date().toISOString(),
                                }
                              : c
                          )
                        );
                        appendWorkspaceLog(
                          'Contacts',
                          'Contact Updated',
                          `${patch.name} (${patch.category})`
                        );
                      }}
                      onDeleteContact={(id) => {
                        const target = contacts.find((c) => c.id === id);
                        setContacts((prev) => prev.filter((c) => c.id !== id));
                        if (target) {
                          appendWorkspaceLog('Contacts', 'Contact Deleted', target.name);
                        }
                      }}
                    />
                  </motion.div>
                ) : activeViewId === 'settings' ? (
                  <motion.div
                    key={`view-settings-${settingsInitialTab || 'default'}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <SettingsView
                      departments={departments} onUpdateDepartments={handleUpdateDepartments}
                      departmentEmployees={employees} departmentEntities={entities}
                      isOwner={roleName === 'Super Admin'}
                      initialTab={settingsInitialTab}
                      permissions={permissions}
                      settings={settings}
                      defaults={workspaceDefaults}
                      entities={lockedCompanyName ? scopedEntities : entities}
                      admins={admins}
                      workspaceLogs={workspaceLogs}
                      employees={scopedEmployees}
                      internalNotes={internalNotes}
                      ktItems={ktItems}
                      payslipTemplate={payslipTemplate}
                      stagedImports={stagedImports}
                      onAddStagedImports={handleAddStagedImports}
                      onUpdateStagedImport={handleUpdateStagedImport}
                      onDeleteStagedImport={handleDeleteStagedImport}
                      onClearStagedImports={handleClearStagedImports}
                      onPublishStagedImports={handlePublishStagedImports}
                      onUpdatePayslipTemplate={(next) => {
                        setPayslipTemplate(next);
                        appendWorkspaceLog(
                          'Settings',
                          'Payslip Format Updated',
                          `Theme: ${next.accentTheme}`
                        );
                      }}
                      onUpdateSettings={setSettings}
                      onUpdateDefaults={handleUpdateDefaults}
                      onAddEntity={handleAddEntity}
                      onUpdateEntity={handleUpdateEntity}
                      onDeleteEntity={handleDeleteEntity}
                      onAddAdmin={handleAddAdmin}
                      onUpdateAdmin={handleUpdateAdmin}
                      onDeleteAdmin={handleDeleteAdmin}
                      onAddInternalNote={handleAddInternalNote}
                      onUpdateInternalNote={handleUpdateInternalNote}
                      onDeleteInternalNote={handleDeleteInternalNote}
                      onAddKt={handleAddKt}
                      onUpdateKt={handleUpdateKt}
                      onDeleteKt={handleDeleteKt}
                      onOpenProfile={(id) => setSelectedEmployeeId(id)}
                      onFillDummyData={handleFillDummyData}
                      onResetDemoData={handleResetDemoData}
                      dbSyncPrefs={dbSyncPrefs}
                      dbRecordCounts={{
                        employees: employees.length,
                        assets: managedAssets.length,
                        contacts: contacts.length,
                        entities: entities.length,
                        payrollRuns: payrollRuns.length,
                        invites: invites.length,
                        reminders: reminders.length,
                        letters: letterTemplates.length,
                        posters: generatedPosters.length,
                        posterTemplates: posterTemplates.length,
                        notes: internalNotes.length,
                        ktItems: ktItems.length,
                        festivals: festivals.length,
                        customFields: customFields.length,
                        stagedImports: stagedImports.length,
                      }}
                      onUpdateDbSyncPrefs={handleUpdateDbSyncPrefs}
                      onBuildSnapshot={buildWorkspaceSnapshot}
                      onApplySnapshot={applyWorkspaceSnapshot}
                      onClearAllWorkspaceData={handleClearAllWorkspaceData}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key={activeView.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="max-w-[900px]"
                  >
                    <div className="flex items-center gap-2 text-[13px] text-[#5f6368]">
                      {activeView.parentLabel && (
                        <>
                          <span>{activeView.parentLabel}</span>
                          <span aria-hidden="true">/</span>
                        </>
                      )}
                      <span className="text-[#444746]">{activeView.label}</span>
                    </div>
                    <h1 className="mt-2 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
                      {activeView.label}
                    </h1>
                    <p className="mt-1.5 text-[15px] leading-[1.55] text-[#5f6368]">
                      {activeView.description}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </main>
        </div>

        <InviteSquadModal
          open={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
          entities={entities.map(e=>e.name)} defaultEntity={activeCompany}
          onCreateInvite={handleCreateInvite}
          onCreateDraft={handleCreateDraft}
          onPreviewHola={(inv) => {window.open(inviteUrl(inv.token,true),'_blank','noopener,noreferrer');}}
        />

        <UniversalSearchModal
          open={universalSearchOpen}
          onClose={() => setUniversalSearchOpen(false)}
          employees={scopedEmployees}
          contacts={contacts}
          entities={scopedEntities}
          letters={scopedLetters}
          festivals={festivals}
          internalNotes={internalNotes}
          ktItems={ktItems}
          managedAssets={scopedAssets}
          allowedViewIds={allowedViewIds}
          onOpenProfile={(id) => {
            setSelectedEmployeeId(id);
            setUniversalSearchOpen(false);
          }}
          onNavigateView={(viewId) => {
            handleSelectView(viewId);
            setUniversalSearchOpen(false);
          }}
          onNavigateSettingsTab={(tab) => {
            setSelectedEmployeeId(null);
            setSettingsInitialTab(tab);
            setActiveViewId('settings');
            setUniversalSearchOpen(false);
          }}
        />

        {hasPermission(permissions, 'contentWriter.use') &&
          activeViewId !== 'content-writer' &&
          activeViewId !== 'content-image' && (
            <AiQuickWriterDrawer employees={scopedEmployees} />
          )}
      </motion.div>
    </CustomFieldsProvider>
    </DepartmentsProvider>
  );
}
