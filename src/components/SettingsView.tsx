import type {DepartmentRecord} from '../utils/departments';
import {SettingsDepartmentsTab} from './settings/SettingsDepartmentsTab';
import {Users} from 'lucide-react';
import { canBulkImport } from '../utils/rolePermissions';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Building2,
  Database,
  FileSpreadsheet,
  History,
  NotebookPen,
  ReceiptText,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  AdminUser,
  AppSettings,
  DatabaseSyncPreferences,
  Employee,
  EntityRecord,
  HrKtItem,
  InternalHrNote,
  PayslipTemplateConfig,
  PermissionKey,
  WorkspaceDefaults,
  WorkspaceLogEntry,
} from '../types/employee';
import type { BulkImportRowData, StagedImportRow } from '../utils/bulkImportUtils';
import type { WorkspaceSnapshotPayload } from '../utils/databaseSync';
import { hasPermission } from '../utils/settingsDefaults';
import { SettingsAiLlmsTab } from './settings/SettingsAiLlmsTab';
import { SettingsBulkImportTab } from './settings/SettingsBulkImportTab';
import { SettingsCustomFieldsTab } from './settings/SettingsCustomFieldsTab';
import { SettingsDatabaseTab } from './settings/SettingsDatabaseTab';
import { SettingsDefaultsTab } from './settings/SettingsDefaultsTab';
import { SettingsEntitiesTab } from './settings/SettingsEntitiesTab';
import { SettingsKtTab } from './settings/SettingsKtTab';
import { SettingsLogsTab } from './settings/SettingsLogsTab';
import { SettingsNotesTab } from './settings/SettingsNotesTab';
import { SettingsPayslipTab } from './settings/SettingsPayslipTab';
import { SettingsRolesTab } from './settings/SettingsRolesTab';

export type SettingsTabId =
  | 'entities'
  | 'departments'
  | 'custom-fields'
  | 'database'
  | 'bulk-import'
  | 'payslip'
  | 'ai-llms'
  | 'roles'
  | 'logs'
  | 'notes'
  | 'kt'
  | 'defaults';

interface SettingsViewProps {
  initialTab?: SettingsTabId;
  isOwner: boolean;
  permissions: PermissionKey[] | null;
  settings: AppSettings;
  defaults: WorkspaceDefaults;
  entities: EntityRecord[];
  departments:DepartmentRecord[];
  departmentEmployees:Employee[];
  departmentEntities:EntityRecord[];
  onUpdateDepartments:(next:DepartmentRecord[])=>void;
  admins: AdminUser[];
  workspaceLogs: WorkspaceLogEntry[];
  employees: Employee[];
  internalNotes: InternalHrNote[];
  ktItems: HrKtItem[];
  payslipTemplate: PayslipTemplateConfig;
  stagedImports: StagedImportRow[];
  onAddStagedImports: (rows: StagedImportRow[]) => void;
  onUpdateStagedImport: (rowId: string, data: BulkImportRowData) => void;
  onDeleteStagedImport: (rowId: string) => void;
  onClearStagedImports: () => void;
  onPublishStagedImports: (rowIds: string[], autoAssignIds: boolean) => number;
  onUpdatePayslipTemplate: (next: PayslipTemplateConfig) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateDefaults: (next: WorkspaceDefaults) => void;
  onAddEntity: (entity: Omit<EntityRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateEntity: (
    id: string,
    patch: Omit<EntityRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  onDeleteEntity: (id: string) => void;
  onAddAdmin: (admin: AdminUser) => void;
  onUpdateAdmin: (id: string, patch: Partial<AdminUser>) => void;
  onDeleteAdmin: (id: string) => void;
  onAddInternalNote: (
    note: Omit<InternalHrNote, 'id' | 'createdAt' | 'updatedAt' | 'author'>
  ) => void;
  onUpdateInternalNote: (
    id: string,
    patch: Partial<Pick<InternalHrNote, 'title' | 'category' | 'content' | 'pinned'>>
  ) => void;
  onDeleteInternalNote: (id: string) => void;
  onAddKt: (item: Omit<HrKtItem, 'id' | 'updatedBy' | 'updatedAt'>) => void;
  onUpdateKt: (id: string, patch: Omit<HrKtItem, 'id' | 'updatedBy' | 'updatedAt'>) => void;
  onDeleteKt: (id: string) => void;
  onOpenProfile: (employeeId: string) => void;
  onFillDummyData: () => string;
  onResetDemoData: () => void;
  dbSyncPrefs: DatabaseSyncPreferences;
  dbRecordCounts: {
    employees: number;
    assets: number;
    contacts: number;
    entities: number;
    payrollRuns: number;
    invites: number;
    reminders: number;
    letters: number;
    posters: number;
    posterTemplates: number;
    notes: number;
    ktItems: number;
    festivals: number;
    customFields: number;
    stagedImports: number;
  };
  onUpdateDbSyncPrefs: (next: DatabaseSyncPreferences) => void;
  onBuildSnapshot: () => WorkspaceSnapshotPayload;
  onApplySnapshot: (snapshot: WorkspaceSnapshotPayload) => { restoredSummary: string };
  onClearAllWorkspaceData: (options: {
    mode: 'records-only' | 'complete';
    resetAiConfigs?: boolean;
    clearLogs?: boolean;
    suppressAutoSync?: boolean;
  }) => void;
}

type SettingsGroupName = 'Organization & Fields' | 'Data, Payroll & AI' | 'Governance & HR Desk';

interface SettingsTabDef {
  id: SettingsTabId;
  label: string;
  shortDesc: string;
  group: SettingsGroupName;
  icon: typeof Building2;
  permission: PermissionKey;
  altPermission?: PermissionKey;
}

const ALL_TABS: SettingsTabDef[] = [
  {
    id: 'entities',
    label: 'Entities',
    shortDesc: 'Companies & letterheads',
    group: 'Organization & Fields',
    icon: Building2,
    permission: 'settings.entities',
  },
  {id:'departments',label:'Teams & Departments',shortDesc:'Departments & team heads',group:'Organization & Fields',icon:Users,permission:'settings.departments'},
  {
    id: 'custom-fields',
    label: 'Custom Fields',
    shortDesc: 'Customize every module',
    group: 'Organization & Fields',
    icon: Wrench,
    permission: 'settings.customFields',
    altPermission: 'settings.entities',
  },
  {
    id: 'defaults',
    label: 'Defaults & Checklists',
    shortDesc: 'Templates & asset types',
    group: 'Organization & Fields',
    icon: SlidersHorizontal,
    permission: 'settings.checklists',
  },
  {
    id: 'database',
    label: 'Database',
    shortDesc: 'Supabase, backup & reset',
    group: 'Data, Payroll & AI',
    icon: Database,
    permission: 'settings.database',
  },
  {
    id: 'bulk-import',
    label: 'Bulk Import',
    shortDesc: 'Excel staging & publish',
    group: 'Data, Payroll & AI',
    icon: FileSpreadsheet,
    permission: 'squad.invite',
  },
  {
    id: 'payslip',
    label: 'Payslip Format',
    shortDesc: 'Layout & branding',
    group: 'Data, Payroll & AI',
    icon: ReceiptText,
    permission: 'settings.checklists',
    altPermission: 'payroll.configureSalary',
  },
  {
    id: 'ai-llms',
    label: 'AI LLMs',
    shortDesc: 'Models & quota failover',
    group: 'Data, Payroll & AI',
    icon: Sparkles,
    permission: 'settings.checklists',
    altPermission: 'contentWriter.use',
  },
  {
    id: 'roles',
    label: 'Roles & Permissions',
    shortDesc: 'Admin access control',
    group: 'Governance & HR Desk',
    icon: ShieldCheck,
    permission: 'settings.roles',
  },
  {
    id: 'logs',
    label: 'Activity Logs',
    shortDesc: 'Workspace audit trail',
    group: 'Governance & HR Desk',
    icon: History,
    permission: 'settings.logs',
  },
  {
    id: 'notes',
    label: 'Internal Notes',
    shortDesc: 'Confidential HR memos',
    group: 'Governance & HR Desk',
    icon: NotebookPen,
    permission: 'settings.internalNotes',
  },
  {
    id: 'kt',
    label: 'KT of HR',
    shortDesc: 'SOPs & handover guides',
    group: 'Governance & HR Desk',
    icon: BookOpen,
    permission: 'settings.kt',
  },
];

const TAB_GROUPS: SettingsGroupName[] = [
  'Organization & Fields',
  'Data, Payroll & AI',
  'Governance & HR Desk',
];

export function SettingsView({
  initialTab,
  isOwner,
  permissions,
  settings,
  defaults,
  entities,
  departments,onUpdateDepartments,departmentEmployees,departmentEntities,
  admins,
  workspaceLogs,
  employees,
  internalNotes,
  ktItems,
  payslipTemplate,
  stagedImports,
  onAddStagedImports,
  onUpdateStagedImport,
  onDeleteStagedImport,
  onClearStagedImports,
  onPublishStagedImports,
  onUpdatePayslipTemplate,
  onUpdateSettings,
  onUpdateDefaults,
  onAddEntity,
  onUpdateEntity,
  onDeleteEntity,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
  onAddInternalNote,
  onUpdateInternalNote,
  onDeleteInternalNote,
  onAddKt,
  onUpdateKt,
  onDeleteKt,
  onOpenProfile,
  onFillDummyData,
  onResetDemoData,
  dbSyncPrefs,
  dbRecordCounts,
  onUpdateDbSyncPrefs,
  onBuildSnapshot,
  onApplySnapshot,
  onClearAllWorkspaceData,
}: SettingsViewProps) {
  const allowedTabs = ALL_TABS.filter(
    (tab) =>
      (tab.id !== 'bulk-import' || canBulkImport(permissions ?? null)) &&
      (hasPermission(permissions, tab.permission) ||
      (tab.altPermission ? hasPermission(permissions, tab.altPermission) : false))
  );
  const [activeTab, setActiveTab] = useState<SettingsTabId>(
    initialTab && allowedTabs.some((t) => t.id === initialTab)
      ? initialTab
      : allowedTabs[0]?.id || 'entities'
  );

  useEffect(() => {
    if (initialTab && allowedTabs.some((t) => t.id === initialTab)) {
      setActiveTab(initialTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab]);

  const effectiveTab = allowedTabs.some((t) => t.id === activeTab)
    ? activeTab
    : allowedTabs[0]?.id;

  if (!effectiveTab) {
    return (
      <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-10 text-center">
        <h1 className="font-display text-[22px] font-medium text-[#1f1f1f]">
          Settings Access Restricted
        </h1>
        <p className="mt-2 text-[14px] text-[#5f6368]">
          Your role does not have permission to view workspace settings. Contact the Super Admin if you need access.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <p className="text-[13px] text-[#5f6368]">Settings</p>
        <h1 className="mt-1.5 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
          Workspace Settings
        </h1>
        <p className="mt-1 text-[15px] text-[#5f6368]">
          Configure entities, custom fields across every module, database sync, AI models, permissions, and HR playbooks.
        </p>
      </div>

      {/* Responsive Settings Layout: Grouped Vertical Rail on Desktop + Clean Wrapping Grid on Mobile/Tablet (zero horizontal scrolling!) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_minmax(0,1fr)] items-start">
        {/* Mobile & Tablet Wrapping Section Selector */}
        <div className="lg:hidden print:hidden rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-3">
          <div
            role="tablist"
            aria-label="Settings sections"
            className="flex flex-wrap gap-1.5"
          >
            {allowedTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = effectiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0b57d0] text-white shadow-xs'
                      : 'bg-white text-[#3c4043] border border-[#e5e8ec] hover:bg-[#eef3fb]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Vertical Settings Rail */}
        <aside
          aria-label="Settings sections"
          className="hidden lg:block sticky top-20 rounded-[22px] border border-[#e5e8ec] bg-[#f8fafd] p-3.5 print:hidden"
        >
          <div role="tablist" aria-orientation="vertical" className="space-y-4">
            {TAB_GROUPS.map((groupName) => {
              const groupTabs = allowedTabs.filter((t) => t.group === groupName);
              if (groupTabs.length === 0) return null;
              return (
                <div key={groupName}>
                  <p className="px-3 pb-1.5 text-[11.5px] font-medium text-[#5f6368]">
                    {groupName}
                  </p>
                  <div className="space-y-0.5">
                    {groupTabs.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = effectiveTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setActiveTab(tab.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                            isActive
                              ? 'bg-[#d3e3fd] text-[#041e49]'
                              : 'text-[#3c4043] hover:bg-white'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[#0b57d0]' : 'text-[#5f6368]'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-[13.5px] leading-tight ${
                                isActive ? 'font-semibold' : 'font-medium'
                              }`}
                            >
                              {tab.label}
                            </p>
                            <p className="mt-0.5 truncate text-[11.5px] text-[#5f6368]">
                              {tab.shortDesc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Tab Panel Content */}
        <motion.div
          key={effectiveTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="min-w-0"
        >
          {effectiveTab === 'entities' && (
            <SettingsEntitiesTab
              entities={entities}
              onAddEntity={onAddEntity}
              onUpdateEntity={onUpdateEntity}
              onDeleteEntity={onDeleteEntity}
            />
          )}

          {effectiveTab==='departments'&&<SettingsDepartmentsTab departments={departments} entities={departmentEntities} employees={departmentEmployees} onChange={onUpdateDepartments} saveHint={isOwner?'Changes are saved in this workspace. Push to the database in Settings → Database to synchronize them across devices.':'Use Save Changes at the top of the dashboard to commit these updates to MySQL.'}/>}

          {effectiveTab === 'custom-fields' && <SettingsCustomFieldsTab />}

          {effectiveTab === 'database' && (
            <SettingsDatabaseTab
              prefs={dbSyncPrefs}
              counts={dbRecordCounts}
              onUpdatePrefs={onUpdateDbSyncPrefs}
              onBuildSnapshot={onBuildSnapshot}
              onApplySnapshot={onApplySnapshot}
              onFillDummyData={onFillDummyData}
              onResetDemoData={onResetDemoData}
              onClearAllWorkspaceData={onClearAllWorkspaceData}
            />
          )}

          {effectiveTab === 'bulk-import' && (
            <SettingsBulkImportTab
              stagedRows={stagedImports}
              entities={entities}
              defaultWorkingDays={new Date(new Date().getFullYear(),new Date().getMonth()+1,0).getDate()}
              existingEmployees={employees}
              onAddStagedRows={onAddStagedImports}
              onUpdateStagedRow={onUpdateStagedImport}
              onDeleteStagedRow={onDeleteStagedImport}
              onClearStagedRows={onClearStagedImports}
              onPublishRowsToActiveSquad={onPublishStagedImports}
              onOpenProfile={onOpenProfile}
            />
          )}

          {effectiveTab === 'payslip' && (
            <SettingsPayslipTab
              template={payslipTemplate}
              entities={entities}
              onChange={onUpdatePayslipTemplate}
            />
          )}

          {effectiveTab === 'ai-llms' && <SettingsAiLlmsTab />}

          {effectiveTab === 'roles' && (
            <SettingsRolesTab admins={admins} isOwner={isOwner} />
          )}

          {effectiveTab === 'logs' && (
            <SettingsLogsTab
              workspaceLogs={workspaceLogs}
              employees={employees}
              onOpenProfile={onOpenProfile}
            />
          )}

          {effectiveTab === 'notes' && (
            <SettingsNotesTab
              notes={internalNotes}
              onAddNote={onAddInternalNote}
              onUpdateNote={onUpdateInternalNote}
              onDeleteNote={onDeleteInternalNote}
            />
          )}

          {effectiveTab === 'kt' && (
            <SettingsKtTab
              items={ktItems}
              onAddKt={onAddKt}
              onUpdateKt={onUpdateKt}
              onDeleteKt={onDeleteKt}
            />
          )}

          {effectiveTab === 'defaults' && (
            <SettingsDefaultsTab
              settings={settings}
              defaults={defaults}
              onUpdateSettings={onUpdateSettings}
              onUpdateDefaults={onUpdateDefaults}
              onFillDummyData={onFillDummyData}
              onResetDemoData={onResetDemoData}
              onOpenDatabaseTab={
                allowedTabs.some((t) => t.id === 'database')
                  ? () => setActiveTab('database')
                  : undefined
              }
            />
          )}
        </motion.div>
      </div>
    </div>
  );
}
