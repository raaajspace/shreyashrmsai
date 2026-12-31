import {canManageEmployeePortal} from '../utils/rolePermissions';
import {NumberInput} from './NumberInput';
import type {PayrollPolicy} from '../utils/payrollDivision';
import {useDepartmentSelection} from './DepartmentsContext';
import type { PermissionKey } from '../types/employee';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Award,
  Cake,
  Camera,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Laptop,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BloodGroup,
  DepartmentName,
  DesignationRevision,
  Employee,
  EmployeeAsset,
  EmployeeDocument,
  EmploymentType,
  EntityName,
  EntityRecord,
  Gender,
  InsuranceDetails,
  MaritalStatus,
  PayslipRecord,
  PayslipTemplateConfig,
  SalaryAdvance,
  SalaryConfig,
  SalaryRevision,
  ShirtSize,
} from '../types/employee';
import { AvatarDP } from './AvatarDP';
import { CustomFieldsSection } from './CustomFieldsSection';
import { buildRecordKey } from '../utils/customFields';
import { EmployeePortalAccountPanel } from './EmployeePortalAccountPanel';
import {
  ProfileAssetsTab,
  ProfileNotesTab,
  ProfileRevisionsTab,
} from './profile/ProfileExtrasTabs';
import {
  DocumentPreviewModal,
  DownloadDataModal,
  ModalShell,
  PayslipPreviewModal,
  ShareDataModal,
} from './profile/ProfileModals';
import { ProfileSalaryTab } from './profile/ProfileSalaryTab';
import {
  buildInsuranceShareMessage,
  fileToBase64Payload,
  isPdfAttachment,
  scanInsuranceCardFile,
} from '../utils/insuranceUtils';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import {

  EMPLOYMENT_TYPES,
  buildMailtoHref,
  buildWhatsAppHref,
  calculateSalaryBreakdown,
  formatDate,
  formatDateTime,
  formatINR,
  getFullName,
  getMonthlyAdvanceDeduction,
  getTenureString,
  readFileAsDataUrl,
} from '../utils/hrms';
import { buildPayslipShareMessage } from '../utils/payslipUtils';

type ProfileTab =
  | 'personal'
  | 'communication'
  | 'education'
  | 'bank'
  | 'documents'
  | 'social'
  | 'salary'
  | 'revisions'
  | 'payslips'
  | 'insurances'
  | 'assets'
  | 'notes'
  | 'logs';

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'personal', label: 'Personal Details' },
  { id: 'communication', label: 'Communication' },
  { id: 'education', label: 'Education & Career' },
  { id: 'bank', label: 'Bank & IDs' },
  { id: 'documents', label: 'Documents' },
  { id: 'social', label: 'Social & Vibe' },
  { id: 'salary', label: 'Salary & Advances' },
  { id: 'revisions', label: 'Revisions' },
  { id: 'payslips', label: 'Payslips' },
  { id: 'insurances', label: 'Insurances' },
  { id: 'assets', label: 'Assets' },
  { id: 'notes', label: 'Notes' },
  { id: 'logs', label: 'Activity Log' },
];

interface EmployeeProfileProps {
  permissions?: PermissionKey[] | null;
  employee: Employee;
  pocCandidates: Employee[];
  payrollDefaults: PayrollPolicy;
  onRestore?: () => void;
  entities: EntityRecord[];
  payslipTemplate: PayslipTemplateConfig;
  assetTypes: string[];
  nextSquadId: string;
  onBack: () => void;
  onUpdateFields: (
    employeeId: string,
    patch: Partial<Employee>,
    section: string,
    summary?: string
  ) => void;
  onPublishDraft: (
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
  ) => void;
  onAddDocument: (employeeId: string, doc: Omit<EmployeeDocument, 'id' | 'uploadedAt'>) => void;
  onUpdateDocument: (
    employeeId: string,
    docId: string,
    patch: Pick<EmployeeDocument, 'name' | 'docNumber' | 'category'>
  ) => void;
  onDeleteDocument: (employeeId: string, docId: string) => void;
  onSaveSalaryConfig: (employeeId: string, config: SalaryConfig) => void;
  onAddAdvance: (employeeId: string, advance: Omit<SalaryAdvance, 'id'>) => void;
  onToggleAdvance: (employeeId: string, advanceId: string) => void;
  onRecordAdvanceRepayment: (employeeId: string, advanceId: string, entry: import('../types/employee').AdvanceRecoveryEntry) => boolean;
  onGeneratePayslip: (employeeId: string, monthLabel: string) => void;
  onSaveInsurance: (employeeId: string, insurance: InsuranceDetails) => void;
  onAddNote: (employeeId: string, content: string) => void;
  onTogglePinNote: (employeeId: string, noteId: string) => void;
  onDeleteNote: (employeeId: string, noteId: string) => void;
  onAddSalaryRevision: (employeeId: string, rev: Omit<SalaryRevision, 'id' | 'updatedBy'>) => void;
  onAddDesignationRevision: (employeeId: string, rev: Omit<DesignationRevision, 'id' | 'updatedBy'>) => void;
  onAddAsset: (employeeId: string, asset: Omit<EmployeeAsset, 'id' | 'status'>) => void;
  onHandoverAsset: (employeeId: string, assetId: string, handoverDate: string, notes: string) => void;
  onDeleteAsset: (employeeId: string, assetId: string) => void;
  onEnsureAssetType: (assetType: string) => void;
}

export function EmployeeProfile({
  permissions,
  employee,
  pocCandidates,
  payrollDefaults,
  onRestore,
  entities,
  payslipTemplate,
  assetTypes,
  nextSquadId,
  onBack,
  onUpdateFields,
  onPublishDraft,
  onAddDocument,
  onUpdateDocument,
  onDeleteDocument,
  onSaveSalaryConfig,
  onAddAdvance,
  onToggleAdvance,
  onRecordAdvanceRepayment,
  onGeneratePayslip: _onGeneratePayslip,
  onSaveInsurance,
  onAddNote,
  onTogglePinNote,
  onDeleteNote,
  onAddSalaryRevision,
  onAddDesignationRevision,
  onAddAsset,
  onHandoverAsset,
  onDeleteAsset,
  onEnsureAssetType,
}: EmployeeProfileProps) {
  const can=(...keys:PermissionKey[])=>!permissions||keys.some(k=>permissions.includes(k));
  const tabKeys:Record<ProfileTab,PermissionKey[]>={
    personal:['profile.viewPersonal','profile.editPersonal'],communication:['profile.viewPersonal','profile.editPersonal'],education:['profile.viewPersonal','profile.editPersonal'],bank:['profile.viewPersonal','profile.editPersonal'],
    social:['profile.viewPersonal','profile.editPersonal'],documents:['profile.documents','mediaManager.view'],salary:['payroll.view','payroll.configureSalary','payroll.manageAdvances','payroll.generate'],revisions:['profile.revisions'],payslips:['payroll.view','payroll.generate'],insurances:['insurances.manage'],assets:['profile.assets','assets.manage'],notes:['profile.notes'],logs:['settings.logs'],
  };
  const pocNames = [...new Set(pocCandidates.filter(e=>e.status==='Active' && e.id!==employee.id).map(e=>getFullName(e)).filter(Boolean))].sort();
  const visibleTabs=TABS.filter(t=>can(...tabKeys[t.id]));
  const [activeTab, setActiveTab] = useState<ProfileTab>(visibleTabs[0]?.id || 'personal');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Employee>(employee);
  const [insuranceDraft, setInsuranceDraft] = useState<InsuranceDetails>(employee.insurance);
  const [insuranceScanning, setInsuranceScanning] = useState(false);
  const [insuranceScanError, setInsuranceScanError] = useState('');
  const [showAccountNo, setShowAccountNo] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  // Draft HR Completion state
  const [pubSquadId, setPubSquadId] = useState(
    employee.squadId && employee.squadId !== 'PENDING' ? employee.squadId : nextSquadId
  );
  const [pubDes, setPubDes] = useState(
    employee.designation === 'Pending Assignment' ? '' : employee.designation
  );
  const departmentSelection=useDepartmentSelection();
  const [pubDept, setPubDept] = useState<DepartmentName>(employee.department);
  const [pubEntity, setPubEntity] = useState<EntityName>(entities.find(e=>e.name===employee.entity)?.name || entities[0]?.name || "");
  const [pubType, setPubType] = useState<EmploymentType>(employee.employmentType);
  const [pubPoc, setPubPoc] = useState(employee.poc || '');
  const [pubCompanyEmail, setPubCompanyEmail] = useState(employee.companyEmail || '');
  const [pubJoining, setPubJoining] = useState(
    employee.joiningDate || new Date().toISOString().slice(0, 10)
  );
  const [offerName, setOfferName] = useState(employee.offerLetterFileName || '');
  const [offerUrl, setOfferUrl] = useState(employee.offerLetterDataUrl || '');
  // Modals
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<EmployeeDocument | null>(null);
  const [previewPayslip, setPreviewPayslip] = useState<PayslipRecord | null>(null);

  // Document add/edit modal
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<EmployeeDocument | null>(null);
  const [docName, setDocName] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [docCategory, setDocCategory] = useState<EmployeeDocument['category']>('Other');
  const [docFileName, setDocFileName] = useState('');
  const [docFileType, setDocFileType] = useState('');
  const [docDataUrl, setDocDataUrl] = useState('');

  // Payslip month selector


  useEffect(() => {
    setDraft(employee);
    setInsuranceDraft(employee.insurance);
    setCoverFailed(false);
    setPubSquadId(employee.squadId && employee.squadId !== 'PENDING' ? employee.squadId : nextSquadId);
    setPubDes(employee.designation === 'Pending Assignment' ? '' : employee.designation);
    setPubDept(employee.department);
    setPubEntity(employee.entity);
    setPubType(employee.employmentType);
    setPubPoc(employee.poc || '');
    setPubCompanyEmail(employee.companyEmail || '');
    setPubJoining(employee.joiningDate || new Date().toISOString().slice(0, 10));
    setOfferName(employee.offerLetterFileName || '');
    setOfferUrl(employee.offerLetterDataUrl || '');
  }, [employee, nextSquadId]);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(''), 2200);
  };

  const handleTabChange = (tab: ProfileTab) => {
    if(!can(...tabKeys[tab])) return;
    setActiveTab(tab);
    setEditing(false);
    setDraft(employee);
    setInsuranceDraft(employee.insurance);
  };

  const handleSaveSection = (sectionName: string) => {
    if(!can('profile.editPersonal')) return;
    if((draft.department!==employee.department||draft.entity!==employee.entity)&&!departmentSelection.valid(draft.entity,draft.department)){showToast('Choose an active department for this entity.');return;}
    onUpdateFields(employee.id, draft, sectionName);
    setEditing(false);
    showToast(`${sectionName} saved`);
  };

  const handleCoverUpload = async (file?: File) => {
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    onUpdateFields(employee.id, { coverUrl: url }, 'Profile Media', 'Updated cover photo.');
    showToast('Cover photo updated');
  };

  const handleDpUpload = async (file?: File) => {
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    onUpdateFields(employee.id, { dpDataUrl: url }, 'Profile Media', 'Updated display picture.');
    showToast('Display picture updated');
  };

  const openAddDoc = () => {
    setEditingDoc(null);
    setDocName('');
    setDocNumber('');
    setDocCategory('Other');
    setDocFileName('');
    setDocFileType('');
    setDocDataUrl('');
    setDocModalOpen(true);
  };

  const openEditDoc = (doc: EmployeeDocument) => {
    setEditingDoc(doc);
    setDocName(doc.name);
    setDocNumber(doc.docNumber);
    setDocCategory(doc.category);
    setDocFileName(doc.fileName);
    setDocFileType(doc.fileType);
    setDocDataUrl(doc.fileDataUrl || '');
    setDocModalOpen(true);
  };

  const handleDocFileChange = async (file?: File) => {
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    setDocFileName(file.name);
    setDocFileType(file.type || 'application/octet-stream');
    setDocDataUrl(url);
  };

  const handleDocSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    if (editingDoc) {
      onUpdateDocument(employee.id, editingDoc.id, {
        name: docName.trim(),
        docNumber: docNumber.trim(),
        category: docCategory,
      });
      showToast('Document updated');
    } else {
      onAddDocument(employee.id, {
        name: docName.trim(),
        docNumber: docNumber.trim(),
        category: docCategory,
        fileName: docFileName || `${docName.trim().replace(/\s+/g, '_')}.pdf`,
        fileType: docFileType || 'application/pdf',
        fileDataUrl: docDataUrl || undefined,
      });
      showToast('Document uploaded');
    }
    setDocModalOpen(false);
  };

  const handleInsuranceCardUpload = async (file?: File) => {
    if (!file) return;
    setInsuranceScanError('');
    setInsuranceScanning(true);
    try {
      const payload = await fileToBase64Payload(file);
      const attached: InsuranceDetails = {
        ...insuranceDraft,
        cardFileName: file.name,
        cardDataUrl: payload.dataUrl,
        cardMimeType: payload.mimeType || file.type || 'application/pdf',
        cardUploadedAt: new Date().toISOString(),
      };
      setInsuranceDraft(attached);
      onSaveInsurance(employee.id, attached);

      if (
        payload.mimeType === 'application/pdf' ||
        payload.mimeType.startsWith('image/')
      ) {
        try {
          const extracted = await scanInsuranceCardFile({
            fileName: file.name,
            mimeType: payload.mimeType,
            base64Data: payload.base64Data,
          });
          const merged: InsuranceDetails = {
            ...attached,
            provider: extracted.provider || attached.provider,
            policyNumber: extracted.policyNumber || attached.policyNumber,
            memberId: extracted.memberId || attached.memberId,
            planType: extracted.planType || attached.planType,
            sumInsured: extracted.sumInsured > 0 ? extracted.sumInsured : attached.sumInsured,
            validFrom: extracted.validFrom || attached.validFrom,
            validTill: extracted.validTill || attached.validTill,
            tpaContact: extracted.tpaContact || attached.tpaContact,
            insuredName: extracted.insuredName || attached.insuredName,
            age: extracted.age > 0 ? extracted.age : attached.age,
            gender: extracted.gender || attached.gender,
            supportEmail: extracted.supportEmail || attached.supportEmail,
          };
          setInsuranceDraft(merged);
          onSaveInsurance(employee.id, merged);
          showToast('Insurance card attached & fields autofilled');
        } catch (err) {
          setInsuranceScanError(
            err instanceof Error
              ? err.message
              : 'Card attached, but AI extraction was unavailable.'
          );
          showToast('Insurance ID card uploaded');
        }
      } else {
        showToast('Insurance ID card uploaded');
      }
    } catch {
      showToast('Could not read the insurance card file.');
    } finally {
      setInsuranceScanning(false);
    }
  };

  const insuranceShareMessage = buildInsuranceShareMessage(employee, employee.insurance);

  const inputClass =
    'mt-1 h-10 w-full rounded-[8px] border border-[#d6dce4] bg-white px-3 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]';

  const renderEditBar = (sectionName: string) => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
      <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">{sectionName}</h3>
      <div className="flex items-center gap-2">
        {!can('profile.editPersonal') ? null : editing ? (
          <>
            <button
              type="button"
              onClick={() => {
                setDraft(employee);
                setEditing(false);
              }}
              className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSaveSection(sectionName)}
              className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
            >
              Save Changes
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderTextField = (
    label: string,
    key: keyof Employee,
    options?: { type?: string; mono?: boolean }
  ) => (
    <div>
      <p className="text-[12px] font-medium text-[#5f6368]">{label}</p>
      {editing ? (
        <input
          type={options?.type || 'text'}
          value={String(draft[key] ?? '')}
          onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
          className={inputClass}
        />
      ) : (
        <p
          className={`mt-1 text-[14.5px] text-[#1f1f1f] ${
            options?.mono ? 'font-mono text-[13.5px] tabular-nums' : ''
          }`}
        >
          {options?.type === 'date'
            ? formatDate(String(employee[key] ?? ''))
            : String(employee[key] || '—')}
        </p>
      )}
    </div>
  );

  const renderTextArea = (label: string, key: keyof Employee) => (
    <div className="sm:col-span-2">
      <p className="text-[12px] font-medium text-[#5f6368]">{label}</p>
      {editing ? (
        <textarea
          rows={2}
          value={String(draft[key] ?? '')}
          onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
          className="mt-1 w-full rounded-[8px] border border-[#d6dce4] bg-white p-3 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
        />
      ) : (
        <p className="mt-1 text-[14.5px] leading-relaxed text-[#1f1f1f]">
          {String(employee[key] || '—')}
        </p>
      )}
    </div>
  );

  const liveMonthlyAdv = getMonthlyAdvanceDeduction(employee);
  const liveSalary = calculateSalaryBreakdown(employee.salaryConfig, liveMonthlyAdv);

  return (
    <div className="space-y-6">
      {/* Top Return & Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-[14px] font-medium text-[#444746] transition-colors hover:bg-[#f0f4f9] hover:text-[#1f1f1f]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Squad</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <AnimatePresence>
            {savedToast && (
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mr-2 text-[13px] font-medium text-[#188038]"
              >
                {savedToast}
              </motion.span>
            )}
          </AnimatePresence>

          {can('profile.notes') && (<button
            type="button"
            onClick={() => handleTabChange('notes')}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Notes ({employee.notes.length})</span>
          </button>)}

          {can('profile.assets','assets.manage') && (<button
            type="button"
            onClick={() => handleTabChange('assets')}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <Laptop className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Assets ({employee.assets.filter((a) => a.status === 'Assigned').length})</span>
          </button>)}

          {can('squad.export') && (<button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Share</span>
          </button>)}

          {can('squad.export') && (<button
            type="button"
            onClick={() => setDownloadOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download / Print</span>
          </button>)}
        </div>
      </div>

      {/* HR Review & Publish Banner for Draft Profiles */}
      {employee.status === 'Draft' && can('squad.publishDrafts') && (
        <section className="rounded-[22px] border border-[#c2d7fa] bg-[#f4f8ff] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[#0b57d0]">
                Draft Profile — Complete & Publish to Active Squad
              </h2>
              <p className="mt-0.5 text-[13px] text-[#444746]">
                Assign role, department, POC, Squad ID, company email, offer letter, and configure salary before publishing.
              </p>
            </div>
            <button
              type="button"
              disabled={!departmentSelection.valid(pubEntity,pubDept)}
              onClick={() => {
                onPublishDraft(employee.id, {
                  squadId: pubSquadId.trim() || nextSquadId,
                  designation: pubDes.trim() || 'Squad Member',
                  department: pubDept,
                  entity: pubEntity,
                  employmentType: pubType,
                  poc: pocNames.includes(pubPoc) ? pubPoc : '',
                  companyEmail: pubCompanyEmail.trim(),
                  joiningDate: pubJoining,
                  offerLetterFileName: offerName || undefined,
                  offerLetterDataUrl: offerUrl || undefined,
                  portalEnabled: false,
                });
                showToast('Published to Active Squad');
              }}
              className="h-10 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
            >
              Publish to Active Squad
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Assign Squad ID</label>
              <input value={pubSquadId} onChange={(e) => setPubSquadId(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Designation</label>
              <input value={pubDes} onChange={(e) => setPubDes(e.target.value)} placeholder="e.g. Executive Producer" className={inputClass} />
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Department</label>
              <select value={pubDept} onChange={(e) => setPubDept(e.target.value as DepartmentName)} className={inputClass}>
                <option value="">Select department</option>
                {departmentSelection.options(pubEntity).map(d=><option key={d} value={d}>{d}</option>)}
                {pubDept&&!departmentSelection.valid(pubEntity,pubDept)&&<option value={pubDept} disabled>{pubDept} (unavailable)</option>}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Entity</label>
              <select value={pubEntity} onChange={(e) => {setPubEntity(e.target.value as EntityName);if(!departmentSelection.valid(e.target.value,pubDept))setPubDept('');}} className={inputClass}>
                {Array.from(
                  new Set([
                    ...entities.map((ent) => ent.name),
                    ...(pubEntity &&
                    !entities.some((ent) => ent.name.toLowerCase() === pubEntity.toLowerCase())
                      ? [pubEntity]
                      : []),
                  ])
                ).map((entName) => (
                  <option key={entName} value={entName}>
                    {entName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Employment Type</label>
              <select value={pubType} onChange={(e) => setPubType(e.target.value as EmploymentType)} className={inputClass}>
                {EMPLOYMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Assign POC</label>
              <select aria-label="Assign POC" value={pocNames.includes(pubPoc)?pubPoc:""} onChange={(e) => setPubPoc(e.target.value)} className={inputClass}><option value="">Select POC</option>{pocNames.map(name=><option key={name} value={name}>{name}</option>)}</select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Company Email ID</label>
              <input type="email" value={pubCompanyEmail} onChange={(e) => setPubCompanyEmail(e.target.value)} placeholder="name@shreyasmedia.com" className={inputClass} />
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#444746]">Joining Date</label>
              <input type="date" value={pubJoining} onChange={(e) => setPubJoining(e.target.value)} className={inputClass} />
            </div>


            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[#c2d7fa] bg-white px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{offerName || 'Upload Offer Letter'}</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const u = await readFileAsDataUrl(f);
                    setOfferName(f.name);
                    setOfferUrl(u);
                  }}
                />
              </label>
              {can('payroll.configureSalary') && (<button
                type="button"
                onClick={() => handleTabChange('salary')}
                className="text-[13px] font-medium text-[#0b57d0] hover:underline"
              >
                Configure Salary in Salary & Advances tab →
              </button>)}
            </div>
          </div>
        </section>
      )}

      {/* Big Cover Photo + DP Hero Header */}
      <section className="overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white">
        <div className="relative h-52 w-full overflow-hidden bg-[#dde5f0] sm:h-64">
          {!coverFailed ? (
            <img
              src={employee.coverUrl}
              alt={`${getFullName(employee)} profile cover`}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#0b57d0] via-[#1a73e8] to-[#0f172a]" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />

          {can('profile.editPersonal','squad.edit') && (<label className="absolute right-4 top-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/90 px-3.5 text-[12.5px] font-medium text-[#1f1f1f] backdrop-blur-sm transition-colors hover:bg-white">
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Change Cover</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleCoverUpload(e.target.files?.[0])}
            />
          </label>)}
        </div>

        <div className="px-6 pb-6 sm:px-8">
          <div className="flex flex-col gap-4 pt-3 sm:flex-row sm:items-start sm:justify-between sm:pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5 min-w-0">
              {/* Big DP overlapping cover banner cleanly without dragging text onto the dark cover */}
              <div className="relative -mt-16 h-28 w-28 shrink-0 rounded-[24px] border-4 border-white bg-white shadow-md sm:-mt-20 sm:h-32 sm:w-32">
                <AvatarDP
                  employee={employee}
                  className="h-full w-full"
                  textClassName="text-[40px]"
                  rounded="rounded-[20px]"
                />
                {can('profile.editPersonal','squad.edit') && (<label
                  title="Upload Display Picture"
                  className="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#0b57d0] text-white shadow-sm transition-transform hover:scale-105"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleDpUpload(e.target.files?.[0])}
                  />
                </label>)}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#5f6368]">
                  <span className="font-mono font-semibold text-[#0b57d0] tabular-nums">
                    {employee.squadId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{employee.entity}</span>
                  <span aria-hidden="true">·</span>
                  <span>{employee.employmentType}</span>
                  {employee.status !== 'Active' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#b3261e]">{employee.status}</span>
                    </>
                  )}
                </div>

                <h1 className="mt-1 font-display text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#1f1f1f] sm:text-[36px] break-words">
                  {employee.nickname}{' '}
                  <span className="text-[20px] font-medium text-[#3c4043] sm:text-[24px]">
                    · {getFullName(employee)}
                  </span>
                </h1>
                <p className="mt-1 text-[13.5px] text-[#5f6368]">
                  {employee.designation} · {employee.department}{employee.poc ? ` · POC: ${employee.poc}` : ''}
                </p>
              </div>
            </div>

            {/* Quick contact buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden shrink-0">
              <a
                href={buildWhatsAppHref(employee.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-3.5 text-[13px] font-medium text-[#188038] hover:bg-[#e6f4ea] whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
              <a
                href={buildMailtoHref(employee.email)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-3.5 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] whitespace-nowrap shrink-0"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Email</span>
              </a>
            </div>
          </div>

          {/* Birthday & Joining/Anniversary Row */}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#eceff3] pt-4 text-[13.5px] text-[#444746]">
            <div className="flex items-center gap-2">
              <Cake className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
              <span>
                Birthday: <strong className="font-medium text-[#1f1f1f] tabular-nums">{formatDate(employee.dob)}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
              <span>
                Joined: <strong className="font-medium text-[#1f1f1f] tabular-nums">{formatDate(employee.joiningDate)}</strong>{' '}
                <span className="text-[#5f6368]">({getTenureString(employee.joiningDate)})</span>
              </span>
            </div>
            {can('payroll.view','payroll.configureSalary','payroll.generate') && (<div className="text-[#5f6368]">
              Net Pay Est.: <strong className="font-medium text-[#1f1f1f] tabular-nums">{formatINR(liveSalary.netSalary)}</strong>
            </div>)}
          </div>

          {onRestore&&['Exit In Progress','Resigned','Terminated'].includes(employee.status)&&<button type="button" onClick={onRestore} className="mt-4 rounded-full border px-4 py-2 text-sm font-medium text-[#0b57d0]">Restore to Active Squad</button>}
          {employee.status === 'Active' && canManageEmployeePortal(permissions) && <EmployeePortalAccountPanel key={employee.id} employeeId={employee.id} squadId={employee.squadId} permissions={permissions ?? null}/>}
        </div>
      </section>

      {/* Clean Multi-Row Wrapping Section Navigation (No Horizontal Scrolling) */}
      <div
        role="tablist"
        aria-label="Employee profile sections"
        className="flex flex-wrap items-center gap-1.5 rounded-[18px] border border-[#e5e8ec] bg-[#f8fafd] p-1.5 print:hidden"
      >
        {visibleTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tab.id)}
              className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#0b57d0] text-white shadow-xs'
                  : 'text-[#444746] hover:bg-white hover:text-[#1f1f1f]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Area */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeTab === 'personal' && can(...tabKeys.personal) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              {renderEditBar('Personal Details')}
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {renderTextField('First Name', 'firstName')}
                {renderTextField('Last Name', 'lastName')}
                {renderTextField('Preferred Name / Nickname', 'nickname')}
                {renderTextField("Father's Name", 'fatherName')}
                {renderTextField("Mother's Name", 'motherName')}
                {renderTextField('Birthday', 'dob', { type: 'date' })}

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Gender</p>
                  {editing ? (
                    <select
                      value={draft.gender}
                      onChange={(e) => setDraft((p) => ({ ...p, gender: e.target.value as Gender }))}
                      className={inputClass}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  ) : (
                    <p className="mt-1 text-[14.5px] text-[#1f1f1f]">{employee.gender}</p>
                  )}
                </div>

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Marital Status</p>
                  {editing ? (
                    <select
                      value={draft.maritalStatus}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, maritalStatus: e.target.value as MaritalStatus }))
                      }
                      className={inputClass}
                    >
                      <option value="Single">Single</option>
                      <option value="Married">Married</option>
                      <option value="Others">Others</option>
                    </select>
                  ) : (
                    <p className="mt-1 text-[14.5px] text-[#1f1f1f]">{employee.maritalStatus}</p>
                  )}
                </div>

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Blood Group</p>
                  {editing ? (
                    <select
                      value={draft.bloodGroup}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, bloodGroup: e.target.value as BloodGroup }))
                      }
                      className={inputClass}
                    >
                      {(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as BloodGroup[]).map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1 text-[14.5px] text-[#1f1f1f]">{employee.bloodGroup}</p>
                  )}
                </div>

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Entity</p>
                  {editing ? (
                    <select
                      value={draft.entity}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, entity: e.target.value as EntityName,department:departmentSelection.valid(e.target.value,p.department)?p.department:'' }))
                      }
                      className={inputClass}
                    >
                      {Array.from(
                        new Set([
                          ...entities.map((ent) => ent.name),
                          ...(draft.entity &&
                          !entities.some((ent) => ent.name.toLowerCase() === draft.entity.toLowerCase())
                            ? [draft.entity]
                            : []),
                        ])
                      ).map((entName) => (
                        <option key={entName} value={entName}>
                          {entName}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1 text-[14.5px] text-[#1f1f1f]">{employee.entity}</p>
                  )}
                </div>

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Department</p>
                  {editing ? (
                    <select
                      value={draft.department}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, department: e.target.value as DepartmentName }))
                      }
                      className={inputClass}
                    >
                      <option value="">Select department</option>
                      {draft.department&&!departmentSelection.valid(draft.entity,draft.department)&&<option value={draft.department}>{draft.department} (current / unavailable)</option>}
                      {departmentSelection.options(draft.entity).map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1 text-[14.5px] text-[#1f1f1f]">{employee.department}</p>
                  )}
                </div>

                {renderTextField('Designation', 'designation')}

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Employment Type</p>
                  {editing ? (
                    <select
                      value={draft.employmentType}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          employmentType: e.target.value as EmploymentType,
                        }))
                      }
                      className={inputClass}
                    >
                      {EMPLOYMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1 text-[14.5px] text-[#1f1f1f]">{employee.employmentType}</p>
                  )}
                </div>

                {renderTextField('Squad ID', 'squadId', { mono: true })}
              </div>
              <CustomFieldsSection
                scope="employee-personal"
                recordKey={buildRecordKey('employee', employee.id)}
                editing={editing}
                title="Custom Personal Fields"
              />
            </section>
          )}

          {activeTab === 'communication' && can(...tabKeys.communication) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              {renderEditBar('Communication Details')}
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                {renderTextField('Email Address', 'email', { type: 'email' })}
                {renderTextField('Phone Number', 'phone', { mono: true })}
                {renderTextField('Alternative Phone Number', 'altPhone', { mono: true })}
                {renderTextField('WhatsApp Number', 'whatsapp', { mono: true })}
                {renderTextField('Emergency Contact Name', 'emergencyContactName')}
                {renderTextField('Emergency Phone Number', 'emergencyPhone', { mono: true })}
                {renderTextArea('Permanent Address', 'permanentAddress')}
                {renderTextArea('Current Address', 'currentAddress')}
              </div>
              <CustomFieldsSection
                scope="employee-communication"
                recordKey={buildRecordKey('employee', employee.id)}
                editing={editing}
                title="Custom Communication Fields"
                columns={2}
              />
            </section>
          )}

          {activeTab === 'education' && can(...tabKeys.education) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              {renderEditBar('Education & Previous Employment')}
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                {renderTextField('Qualification', 'qualification')}
                {renderTextField('Joining Date', 'joiningDate', { type: 'date' })}
                {renderTextField('Previous Company Name', 'previousCompany')}
                {renderTextField('Previous CTC', 'previousCtc', { mono: true })}
                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Tenure at Shreyas Media</p>
                  <p className="mt-1 text-[14.5px] font-medium text-[#1f1f1f]">
                    {getTenureString(employee.joiningDate)}
                  </p>
                </div>
              </div>
              <CustomFieldsSection
                scope="employee-employment"
                recordKey={buildRecordKey('employee', employee.id)}
                editing={editing}
                title="Custom Employment & Education Fields"
                columns={2}
              />
            </section>
          )}

          {activeTab === 'bank' && can(...tabKeys.bank) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              {renderEditBar('Bank & Tax Details')}
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {renderTextField('Account Holder Name', 'accountHolderName')}

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">Account Number</p>
                  {editing ? (
                    <input
                      type="text"
                      value={draft.accountNumber}
                      onChange={(e) => setDraft((p) => ({ ...p, accountNumber: e.target.value }))}
                      className={inputClass}
                    />
                  ) : (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="font-mono text-[14px] text-[#1f1f1f] tabular-nums">
                        {showAccountNo
                          ? employee.accountNumber
                          : `•••• •••• ${employee.accountNumber.slice(-4)}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAccountNo((v) => !v)}
                        aria-label={showAccountNo ? 'Hide account number' : 'Show account number'}
                        className="text-[#5f6368] hover:text-[#1f1f1f]"
                      >
                        {showAccountNo ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {renderTextField('IFSC Code', 'ifscCode', { mono: true })}
                {renderTextField('Bank Branch', 'bankBranch')}
                {renderTextField('UPI ID', 'upiId', { mono: true })}
                {renderTextField('Aadhar Number', 'aadharNumber', { mono: true })}
                {renderTextField('PAN Card Number', 'panNumber', { mono: true })}
              </div>
              <CustomFieldsSection
                scope="employee-bank"
                recordKey={buildRecordKey('employee', employee.id)}
                editing={editing}
                title="Custom Bank & Compliance Fields"
              />
            </section>
          )}

          {activeTab === 'documents' && can(...tabKeys.documents) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
                <div>
                  <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">Documents</h3>
                  <p className="mt-0.5 text-[13px] text-[#5f6368]">
                    Upload, edit, preview, and manage ID proofs and certificates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openAddDoc}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Upload Document</span>
                </button>
              </div>

              {employee.documents.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-[#5f6368]">
                  No documents uploaded yet.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#f0f2f5]">
                  {employee.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f0f4f9] text-[#0b57d0]">
                          <FileText className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#1f1f1f]">{doc.name}</p>
                          <p className="truncate text-[12.5px] text-[#5f6368]">
                            {doc.category} · No: <span className="font-mono tabular-nums">{doc.docNumber || '—'}</span> · {doc.fileName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#e8f0fe] px-3 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDoc(doc)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                          title="Edit document details"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDocument(employee.id, doc.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                          title="Delete document"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <CustomFieldsSection
                scope="media"
                recordKey={buildRecordKey('media', employee.id)}
                editing
                title="Custom Document & KYC Tracking Fields"
              />
            </section>
          )}

          {activeTab === 'social' && can(...tabKeys.social) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              {renderEditBar('Social Handles & Vibe Hub')}

              {/* Clickable Social Handles Strip */}
              {!editing && (
                <div className="mt-5 flex flex-wrap gap-2.5 border-b border-[#f0f2f5] pb-5">
                  {[
                    { label: 'LinkedIn', url: employee.linkedin },
                    { label: 'Instagram', url: employee.instagram },
                    { label: 'Facebook', url: employee.facebook },
                    { label: 'Twitter / X', url: employee.twitter },
                    { label: 'WhatsApp', url: buildWhatsAppHref(employee.whatsapp) },
                    ...(employee.otherSocial ? [{ label: 'Other', url: employee.otherSocial }] : []),
                  ].map((s) => (
                    <a
                      key={s.label}
                      href={s.url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-4 text-[13px] font-medium text-[#1f1f1f] transition-colors hover:border-[#0b57d0] hover:bg-[#e8f0fe] hover:text-[#0b57d0]"
                    >
                      <span>{s.label}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                {editing && (
                  <>
                    {renderTextField('LinkedIn URL', 'linkedin')}
                    {renderTextField('Instagram URL', 'instagram')}
                    {renderTextField('Facebook URL', 'facebook')}
                    {renderTextField('Twitter / X URL', 'twitter')}
                    {renderTextField('Any Other Handle / Link', 'otherSocial')}
                  </>
                )}

                <div>
                  <p className="text-[12px] font-medium text-[#5f6368]">T-Shirt / Shirt Size</p>
                  {editing ? (
                    <select
                      value={draft.shirtSize}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, shirtSize: e.target.value as ShirtSize }))
                      }
                      className={inputClass}
                    >
                      {(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as ShirtSize[]).map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1 text-[14.5px] font-medium text-[#1f1f1f]">
                      {employee.shirtSize}
                    </p>
                  )}
                </div>

                {renderTextField('Languages Known', 'languagesKnown')}
                {renderTextArea('Hobbies / Interests', 'hobbies')}
                {renderTextArea('Personal Vision / Career Goal', 'careerGoal')}
                {renderTextArea('Open Box — Share Your Thoughts', 'openBoxNote')}
              </div>
              <CustomFieldsSection
                scope="employee-social"
                recordKey={buildRecordKey('employee', employee.id)}
                editing={editing}
                title="Custom Social & Vibe Fields"
                columns={2}
              />
            </section>
          )}

          {activeTab === 'salary' && can(...tabKeys.salary) && (
            <div className="space-y-6">
              <ProfileSalaryTab
                employee={employee}
                payrollDefaults={payrollDefaults}
                canConfigure={can('payroll.configureSalary')}
                canManageAdvances={can('payroll.manageAdvances')}
                onSaveSalaryConfig={(cfg) => {
                  onSaveSalaryConfig(employee.id, cfg);
                  showToast('Salary configuration saved');
                }}
                onAddAdvance={(adv) => {
                  onAddAdvance(employee.id, adv);
                  showToast('Salary advance added');
                }}
                onToggleAdvance={(advId) => onToggleAdvance(employee.id, advId)}
                onRecordRepayment={(advId, entry) => onRecordAdvanceRepayment(employee.id,advId,entry)}
              />
              <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
                <CustomFieldsSection
                  scope="employee-salary"
                  recordKey={buildRecordKey('employee', employee.id)}
                  editing={can('payroll.configureSalary','payroll.generate')}
                  title="Custom Salary & Compensation Fields"
                  compact
                />
              </section>
            </div>
          )}

          {activeTab === 'payslips' && can(...tabKeys.payslips) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
                <div>
                  <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">Payslips</h3>
                  <p className="mt-0.5 text-[13px] text-[#5f6368]">
                    Stored monthly payslips generated from salary configuration and active advance deductions.
                  </p>
                </div>

                <p className="rounded-xl border border-[#e5e8ec] bg-[#f8fafd] px-3.5 py-2 text-[12.5px] text-[#444746]">
                  Payslips are generated centrally in <strong className="font-semibold text-[#1f1f1f]">Payroll → Payroll Generator</strong>.
                </p>
              </div>

              {employee.payslips.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-[#5f6368]">
                  No payslips generated yet for {employee.nickname}.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse text-left text-[13.5px]">
                    <thead>
                      <tr className="border-b border-[#eceff3] text-[12px] font-medium text-[#5f6368]">
                        <th className="py-2.5 pr-4">Month</th>
                        <th className="py-2.5 pr-4">Gross</th>
                        <th className="py-2.5 pr-4">Advance Ded.</th>
                        <th className="py-2.5 pr-4">Total Deductions</th>
                        <th className="py-2.5 pr-4">Net Payable</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0f2f5]">
                      {employee.payslips.map((ps) => {
                        const psMsg = buildPayslipShareMessage(employee, ps);
                        return (
                          <tr key={ps.id} className={ps.status === 'Reversed' ? 'opacity-65' : ''}>
                            <td className="py-3 pr-4 font-medium text-[#1f1f1f]">
                              {ps.month}
                              {ps.isFinalSettlement && (
                                <span className="ml-1.5 rounded bg-[#e8f0fe] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#0b57d0]">
                                  F&amp;F
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-4 tabular-nums">{formatINR(ps.grossSalary)}</td>
                            <td className="py-3 pr-4 tabular-nums">
                              {ps.advanceSkipped ? (
                                <span className="text-[#9a6700]">Held</span>
                              ) : (
                                formatINR(ps.advanceDeduction)
                              )}
                            </td>
                            <td className="py-3 pr-4 text-[#b3261e] tabular-nums">
                              {formatINR(ps.totalDeductions)}
                            </td>
                            <td className="py-3 pr-4 font-semibold text-[#0b57d0] tabular-nums">
                              {formatINR(ps.netSalary)}
                            </td>
                            <td className="py-3 pr-4">
                              <span
                                className={`inline-block rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${
                                  ps.status === 'Paid'
                                    ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                                    : ps.status === 'Reversed'
                                    ? 'bg-[#fce8e6] text-[#b3261e]'
                                    : 'bg-[#fef7e0] text-[#9a6700]'
                                }`}
                              >
                                {ps.status}
                              </span>
                              {ps.transactionId && (
                                <span className="mt-0.5 block font-mono text-[11px] text-[#5f6368]">
                                  {ps.transactionId}
                                </span>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <a
                                  href={buildWhatsAppHref(employee.whatsapp || employee.phone, psMsg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Send on WhatsApp"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#e6f4ea] text-[#137333] hover:bg-[#d2ebd9]"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                                <a
                                  href={buildMailtoHref(
                                    employee.companyEmail || employee.email,
                                    `Payslip for ${ps.month} — ${ps.entityLegalName || employee.entity}`,
                                    psMsg
                                  )}
                                  title="Send via Email"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#e8f0fe] text-[#0b57d0] hover:bg-[#d3e3fd]"
                                >
                                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setPreviewPayslip(ps)}
                                  className="h-8 rounded-full bg-[#e8f0fe] px-3.5 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
                                >
                                  View / Print
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'insurances' && can(...tabKeys.insurances) && (
            <section className="space-y-6 rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-[#0b57d0]" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                      Insurance ID & Coverage
                    </h3>
                    <p className="text-[13px] text-[#5f6368]">
                      Upload the employee insurance card and share policy details instantly.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildWhatsAppHref(employee.whatsapp, insuranceShareMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-3.5 text-[13px] font-medium text-[#188038] hover:bg-[#e6f4ea]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={buildMailtoHref(
                      employee.email,
                      `Insurance Card Details — ${getFullName(employee)}`,
                      insuranceShareMessage
                    )}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-3.5 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>Email</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Digital Insurance Card Visual / Uploaded Card */}
                <div className="lg:col-span-5">
                  {isSafeImageOrDocUrl(employee.insurance.cardDataUrl) ? (
                    isPdfAttachment(
                      employee.insurance.cardDataUrl,
                      employee.insurance.cardFileName,
                      employee.insurance.cardMimeType
                    ) ? (
                      <div className="overflow-hidden rounded-[18px] border border-[#e5e8ec] bg-[#f4f6fa]">
                        <iframe
                          src={employee.insurance.cardDataUrl}
                          title="Uploaded insurance ID card PDF"
                          className="h-[260px] w-full bg-white"
                        />
                        <div className="flex items-center justify-between gap-2 border-t border-[#e5e8ec] bg-white px-3.5 py-2 text-[12px]">
                          <span className="truncate font-medium text-[#1f1f1f]">
                            {employee.insurance.cardFileName || 'Insurance Card PDF'}
                          </span>
                          <a
                            href={employee.insurance.cardDataUrl}
                            download={employee.insurance.cardFileName || `${employee.squadId}_Insurance.pdf`}
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-[#0b57d0] hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Download</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <img
                        src={employee.insurance.cardDataUrl}
                        alt="Uploaded insurance ID card"
                        className="aspect-[1.6/1] w-full rounded-[18px] border border-[#e5e8ec] object-cover"
                      />
                    )
                  ) : (
                    <div className="flex aspect-[1.6/1] w-full flex-col justify-between rounded-[18px] bg-gradient-to-br from-[#0b57d0] via-[#1a73e8] to-[#0842a0] p-5 text-white">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-white/75">
                            Group Health Card
                          </p>
                          <p className="mt-0.5 font-display text-[17px] font-semibold">
                            {employee.insurance.provider}
                          </p>
                        </div>
                        <ShieldCheck className="h-6 w-6 text-white/85" aria-hidden="true" />
                      </div>

                      <div>
                        <p className="font-mono text-[13px] tracking-wider text-white/90 tabular-nums">
                          {employee.insurance.memberId}
                        </p>
                        <p className="mt-1 font-display text-[18px] font-medium">
                          {getFullName(employee)}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[12px] text-white/80 tabular-nums">
                          <span>Cover: {formatINR(employee.insurance.sumInsured)}</span>
                          <span>Till {formatDate(employee.insurance.validTill)}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <label className="mt-3 flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-[#c4c9d0] text-[13px] font-medium text-[#0b57d0] hover:bg-[#f8fafd]">
                    {insuranceScanning ? (
                      <>
                        <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
                        <span>Scanning &amp; autofilling card…</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span className="truncate px-2">
                          {employee.insurance.cardFileName || 'Upload Card & AI Autofill'}
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      disabled={insuranceScanning}
                      onChange={(e) => {
                        void handleInsuranceCardUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {insuranceScanError && (
                    <p className="mt-2 text-[12px] text-[#b3261e]">{insuranceScanError}</p>
                  )}
                </div>

                {/* Editable Insurance Fields */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Provider</label>
                    <input
                      type="text"
                      value={insuranceDraft.provider}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({ ...p, provider: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Policy Number</label>
                    <input
                      type="text"
                      value={insuranceDraft.policyNumber}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({ ...p, policyNumber: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Member / Card ID</label>
                    <input
                      type="text"
                      value={insuranceDraft.memberId}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({ ...p, memberId: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Plan Type</label>
                    <input
                      type="text"
                      value={insuranceDraft.planType}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({ ...p, planType: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Sum Insured (₹)</label>
                    <NumberInput
                      min={0}
                      value={insuranceDraft.sumInsured}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({
                          ...p,
                          sumInsured: Number(e.target.value) || 0,
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">TPA Contact</label>
                    <input
                      type="text"
                      value={insuranceDraft.tpaContact}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({ ...p, tpaContact: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Valid From</label>
                    <input
                      type="date"
                      value={insuranceDraft.validFrom}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({ ...p, validFrom: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Valid Till</label>
                    <input
                      type="date"
                      value={insuranceDraft.validTill}
                      onChange={(e) =>
                        setInsuranceDraft((p) => ({ ...p, validTill: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>

                  <div className="sm:col-span-2 flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSaveInsurance(employee.id, insuranceDraft);
                        showToast('Insurance details saved');
                      }}
                      className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                    >
                      Save Insurance Details
                    </button>
                  </div>
                </div>
              </div>
              <CustomFieldsSection
                scope="employee-insurance"
                recordKey={buildRecordKey('insurance', employee.id)}
                editing
                title="Custom Insurance Fields"
                columns={2}
              />
            </section>
          )}

          {activeTab === 'revisions' && can(...tabKeys.revisions) && (
            <ProfileRevisionsTab
              employee={employee}
              payrollDefaults={payrollDefaults}
              entityNames={entities.map(e=>e.name)}
              onAddSalaryRevision={(rev) => {
                onAddSalaryRevision(employee.id, rev);
                showToast('Salary revision saved');
              }}
              onAddDesignationRevision={(rev) => {
                onAddDesignationRevision(employee.id, rev);
                showToast('Designation revision saved');
              }}
            />
          )}

          {activeTab === 'assets' && can(...tabKeys.assets) && (
            <div className="space-y-6">
              <ProfileAssetsTab
                employee={employee}
                assetTypes={assetTypes}
                onAddAsset={(asset) => {
                  onAddAsset(employee.id, asset);
                  showToast('Asset assigned');
                }}
                onHandoverAsset={(assetId, dt, notes) => {
                  onHandoverAsset(employee.id, assetId, dt, notes);
                  showToast('Asset handover recorded');
                }}
                onDeleteAsset={(assetId) => {
                  onDeleteAsset(employee.id, assetId);
                  showToast('Asset removed');
                }}
                onEnsureAssetType={onEnsureAssetType}
              />
              <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
                <CustomFieldsSection
                  scope="employee-assets"
                  recordKey={buildRecordKey('employee', employee.id)}
                  editing
                  title="Custom Asset & Access Fields"
                  compact
                />
              </section>
            </div>
          )}

          {activeTab === 'notes' && can(...tabKeys.notes) && (
            <ProfileNotesTab
              employee={employee}
              onAddNote={(c) => {
                onAddNote(employee.id, c);
                showToast('Note added');
              }}
              onTogglePinNote={(nid) => onTogglePinNote(employee.id, nid)}
              onDeleteNote={(nid) => {
                onDeleteNote(employee.id, nid);
                showToast('Note deleted');
              }}
            />
          )}

          {activeTab === 'logs' && can(...tabKeys.logs) && (
            <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
              <div className="border-b border-[#eceff3] pb-4">
                <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                  Data Change Logs
                </h3>
                <p className="mt-0.5 text-[13px] text-[#5f6368]">
                  Complete audit trail of profile edits, uploads, salary updates, and status changes.
                </p>
              </div>

              <ul className="divide-y divide-[#f0f2f5]">
                {[...employee.activityLogs]
                  .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
                  .map((log) => (
                    <li
                      key={log.id}
                      className="flex flex-col gap-1 py-4 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-[#1f1f1f]">
                          {log.action}{' '}
                          <span className="font-normal text-[#5f6368]">· {log.section}</span>
                        </p>
                        <p className="mt-0.5 text-[13px] text-[#444746]">{log.details}</p>
                        <p className="mt-0.5 text-[12px] text-[#5f6368]">By {log.actor}</p>
                      </div>
                      <span className="shrink-0 text-[12px] text-[#5f6368] tabular-nums">
                        {formatDateTime(log.timestamp)}
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Modals */}
      <DownloadDataModal
        open={downloadOpen}
        employee={employee}
        onClose={() => setDownloadOpen(false)}
      />
      <ShareDataModal
        open={shareOpen}
        employee={employee}
        onClose={() => setShareOpen(false)}
      />
      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      <PayslipPreviewModal
        payslip={previewPayslip}
        employee={employee}
        entity={
          entities.find((e) => e.name.toLowerCase() === employee.entity.toLowerCase()) || null
        }
        template={payslipTemplate}
        onClose={() => setPreviewPayslip(null)}
      />

      {/* Upload / Edit Document Modal */}
      <ModalShell
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title={editingDoc ? 'Edit Document' : 'Upload Document'}
        subtitle={getFullName(employee)}
      >
        <form onSubmit={handleDocSubmit} className="space-y-4">
          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Document Name *</label>
            <input
              type="text"
              required
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              placeholder="e.g. Aadhar Card, PAN Card, Passport"
              className={inputClass}
            />
          </div>

          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Document Number</label>
            <input
              type="text"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              placeholder="e.g. 4231 8812 9012"
              className={inputClass}
            />
          </div>

          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Category</label>
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value as EmployeeDocument['category'])}
              className={inputClass}
            >
              <option value="Aadhar Card">Aadhar Card</option>
              <option value="PAN Card">PAN Card</option>
              <option value="Passport Photo">Passport Photo</option>
              <option value="Regular Photo">Regular Photo</option>
              <option value="Qualification Proof">Qualification Proof</option>
              <option value="Offer Letter">Offer Letter</option>
              <option value="Resignation Letter">Resignation Letter</option>
              <option value="Termination Letter">Termination Letter</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {!editingDoc && (
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Upload File</label>
              <label className="mt-1.5 flex h-11 cursor-pointer items-center gap-2 rounded-[8px] border border-dashed border-[#c4c9d0] px-3.5 text-[13.5px] text-[#444746] hover:bg-[#f8fafd]">
                <Upload className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                <span className="truncate">{docFileName || 'Choose PDF or image…'}</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => void handleDocFileChange(e.target.files?.[0])}
                />
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setDocModalOpen(false)}
              className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0]"
            >
              {editingDoc ? 'Save Document' : 'Upload Document'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
