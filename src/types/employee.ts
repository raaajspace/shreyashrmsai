export type EmploymentType = 'Full-Time' | 'Freelance' | 'Intern';

export type EmployeeStatus =
  | 'Draft'
  | 'Active'
  | 'Exit In Progress'
  | 'Resigned'
  | 'Terminated';

export type EntityName = string;

export type DepartmentName = string;

export type Gender = 'Male' | 'Female' | 'Other';
export type MaritalStatus = 'Single' | 'Married' | 'Others';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type ShirtSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';

export interface EmployeeDocument {
  id: string;
  name: string;
  docNumber: string;
  category:
    | 'Aadhar Card'
    | 'PAN Card'
    | 'Passport Photo'
    | 'Regular Photo'
    | 'Qualification Proof'
    | 'Offer Letter'
    | 'Resignation Letter'
    | 'Termination Letter'
    | 'Other';
  fileName: string;
  fileType: string;
  fileDataUrl?: string;
  uploadedAt: string;
}

export interface SalaryConfig {
  grossSalary: number;
  basicSalary: number;
  hra: number;
  otherAllowances: number;
  employeePf: number;
  employerPf: number;
  /** Explicit per-employee contribution selection; absent in legacy records. */
  pfEnabled?: boolean;
  pfManual?: boolean;
  ptManual?: boolean;
  tds: number;
  pt: number;
  workingDays: number;
  lopDays: number;
}

export interface AdvanceRecoveryEntry {
  id: string;
  kind: 'payroll' | 'manual';
  amount: number;
  date: string;
  payslipId?: string;
  month?: string;
  reference?: string;
  reversedAt?: string;
}
export interface SalaryAdvance {
  id: string;
  amount: number;
  monthlyDeduction: number;
  recoveredAmount: number;
  recoveryHistory?: AdvanceRecoveryEntry[];
  dateTime: string;
  approvedBy: string;
  transactionDetails: string;
  proofFileName?: string;
  proofDataUrl?: string;
  active: boolean;
}

export interface PayslipLineItem {
  id: string;
  label: string;
  amount: number;
}

export interface PayslipRecord {
  id: string;
  month: string;
  payDate?: string; // YYYY-MM-DD
  generatedAt: string;
  totalDaysInMonth?: number;
  workingDays: number;
  paidDays?: number;
  /** Verified actual attendance for rewards; optional, not inferred from paid days. */
  attendanceDays?: number;
  lopDays: number;
  grossSalary: number;
  basicSalary: number;
  hra: number;
  otherAllowances: number;
  additions?: PayslipLineItem[];
  customDeductions?: PayslipLineItem[];
  employeePf: number;
  employerPf: number;
  tds: number;
  pt: number;
  lopDeduction: number;
  advanceDeduction: number;
  advanceSkipped?: boolean;
  totalDeductions: number;
  netSalary: number;
  transactionId?: string;
  status: 'Paid' | 'Pending' | 'Reversed';
  paymentConfirmedAt?: string;
  paymentConfirmedBy?: string;
  paymentMode?: 'Bank Transfer (NEFT/RTGS)' | 'IMPS' | 'UPI' | 'Cheque' | 'Cash';
  reversedAt?: string;
  reversedBy?: string;
  reversalReason?: string;
  isFinalSettlement?: boolean;
  relievingDate?: string;
  correctsPayslipId?: string;
  correctionReason?: string;
  runId?: string;
  entityName?: string;
  entityLegalName?: string;
  entityAddress?: string;
  entityLogoDataUrl?: string;
  entitySignatoryName?: string;
  entitySignatoryDesignation?: string;
  entitySignatoryEmail?: string;
  entityStampDataUrl?: string;
  entitySignatureDataUrl?: string;
}

export type PayslipAccentTheme = 'emerald' | 'blue' | 'slate' | 'indigo';

export interface PayslipTemplateConfig {
  accentTheme: PayslipAccentTheme;
  earningsHeader: string;
  deductionsHeader: string;
  basicLabel: string;
  hraLabel: string;
  otherAllowancesLabel: string;
  tdsLabel: string;
  pfLabel: string;
  ptLabel: string;
  lopLabel: string;
  advanceLabel: string;
  employerPfLabel: string;
  showDesignation: boolean;
  showDepartment: boolean;
  showBankAccount: boolean;
  showPan: boolean;
  showTransactionId: boolean;
  showTotalDays: boolean;
  showEmployerPf: boolean;
  showAmountInWords: boolean;
  showSignatureBlock: boolean;
  footerNote: string;
}

export interface PayrollRunRecord {
  id: string;
  entityName: string;
  month: string;
  payDate: string;
  totalDaysInMonth: number;
  employeeCount: number;
  totalGross: number;
  totalDeductions: number;
  totalEmployerPf: number;
  totalNet: number;
  createdBy: string;
  createdAt: string;
  status?: 'Pending' | 'Paid' | 'Reversed';
  locked?: boolean;
  lockedAt?: string;
  lockedBy?: string;
  paymentConfirmedAt?: string;
  paymentConfirmedBy?: string;
  paymentMode?: string;
  paymentBatchRef?: string;
  reversedAt?: string;
  reversedBy?: string;
  reversalReason?: string;
  correctsRunId?: string;
  correctionReason?: string;
  isFinalSettlement?: boolean;
  entries: Array<{
    employeeId: string;
    squadId: string;
    employeeName: string;
    payslipId: string;
    netSalary: number;
    grossSalary: number;
    totalDeductions: number;
    transactionId: string;
    advanceSkipped: boolean;
    status: 'Paid' | 'Pending' | 'Reversed';
  }>;
}

export interface InsuranceDetails {
  provider: string;
  policyNumber: string;
  memberId: string;
  planType: string;
  sumInsured: number;
  validFrom: string;
  validTill: string;
  tpaContact: string;
  insuredName?: string;
  age?: number;
  gender?: string;
  supportEmail?: string;
  cardFileName?: string;
  cardDataUrl?: string;
  cardMimeType?: string;
  cardUploadedAt?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  section: string;
  details: string;
}

export interface EmployeeNote {
  id: string;
  content: string;
  createdAt: string;
  author: string;
  pinned?: boolean;
}

export interface SalaryRevision {
  id: string;
  effectiveDate: string;
  previousGross: number;
  newGross: number;
  previousNet: number;
  newNet: number;
  reason: string;
  updatedBy: string;
  salaryConfig: SalaryConfig;
}

export interface DesignationRevision {
  id: string;
  effectiveDate: string;
  previousDesignation: string;
  newDesignation: string;
  previousDepartment: DepartmentName;
  newDepartment: DepartmentName;
  previousEntity: EntityName;
  newEntity: EntityName;
  remarks: string;
  updatedBy: string;
}

export interface AssetPhoto {
  id: string;
  name: string;
  dataUrl: string;
}

export interface EmployeeAsset {
  id: string;
  assetType: string;
  assetName: string;
  serialNumber: string;
  simNumber?: string;
  mobileNumber?: string;
  carrier?: string;
  givenDate: string;
  photos: AssetPhoto[];
  remarks: string;
  status: 'Assigned' | 'Returned';
  handoverDate?: string;
  handoverNotes?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: string;
  completedBy?: string;
  notes?: string;
}

export interface InviteRecord {
  token: string;
  name: string;
  mobile: string;
  email: string;
  createdAt: string;
  status: 'Sent' | 'Submitted' | 'Drafted';
  expiresAt?: string;
  entity?: string;
  submittedAt?: string;
  employeeId?: string;
}

export interface AppSettings {
  assetTypes: string[];
  entryChecklistTemplate: string[];
  exitChecklistTemplate: string[];
}

export type FestivalCategory =
  | 'Public Holiday'
  | 'Optional Holiday'
  | 'Cultural Celebration'
  | 'Company Event';

export interface Festival {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  category: FestivalCategory;
  description: string;
  wishMessage?: string;
}

export type ReminderTint = 'white' | 'amber' | 'blue' | 'mint' | 'rose';

export interface AdminReminder {
  id: string;
  title: string;
  content: string;
  dueDate?: string; // YYYY-MM-DD
  tint: ReminderTint;
  pinned: boolean;
  done: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EntityRecord {
  id: string;
  entityId: string; // e.g., ENT-001
  name: string;
  legalName?: string;
  address?: string;
  logoDataUrl?: string;
  logoFileName?: string;
  phone: string;
  email: string;
  letterheadDataUrl?: string;
  letterheadFileName?: string;
  letterheadMimeType?: string;
  signatoryName?: string;
  signatoryDesignation?: string;
  signatoryEmail?: string;
  stampDataUrl?: string;
  stampFileName?: string;
  signatureDataUrl?: string;
  signatureFileName?: string;
  description: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export type PermissionKey =
  | 'galaxy.view'
  | 'galaxy.reminders'
  | 'squad.view'
  | 'squad.invite'
  | 'squad.edit'
  | 'squad.publishDrafts'
  | 'squad.exitInitiate'
  | 'squad.export'
  | 'employeePortal.configure'
  | 'employeePortal.editUsername'
  | 'employeePortal.resetPassword'
  | 'employeePortal.toggleAccess'
  | 'profile.viewPersonal'
  | 'profile.editPersonal'
  | 'profile.documents'
  | 'profile.assets'
  | 'profile.revisions'
  | 'profile.notes'
  | 'specialDays.view'
  | 'specialDays.manageFestivals'
  | 'payroll.view'
  | 'payroll.configureSalary'
  | 'payroll.manageAdvances'
  | 'payroll.generate'
  | 'formalities.entry'
  | 'formalities.exit'
  | 'letters.manage'
  | 'contentWriter.use'
  | 'insurances.manage'
  | 'assets.manage'
  | 'mediaManager.view'
  | 'app.manage'
  | 'engagement.rewards'
  | 'engagement.events'
  | 'engagement.ideas'
  | 'engagement.jobs'
  | 'engagement.dna'
  | 'engagement.incidents'
  | 'engagement.posh'
  | 'contacts.manage'
  | 'reimbursements.manage'
  | 'requests.manage'
  | 'settings.entities'
  | 'settings.departments'
  | 'settings.roles'
  | 'settings.checklists'
  | 'settings.logs'
  | 'settings.internalNotes'
  | 'settings.kt'
  | 'settings.database'
  | 'settings.customFields';

export type LetterCategory =
  | 'Joining Letter'
  | 'Offer Letter'
  | 'Exit Letter'
  | 'Termination Letter'
  | 'Experience Letter'
  | 'Relieving Letter'
  | 'Promotion Letter'
  | 'Warning Letter'
  | 'Custom';

export interface LetterTemplate {
  id: string;
  title: string;
  category: LetterCategory;
  entityScope: string; // 'ALL' or entity name
  googleDocsUrl: string;
  content: string;
  hrNotes: string;
  updatedBy: string;
  updatedAt: string;
}

export type AiModelId = 'gemini-3.8-flash' | 'gemini-helium' | 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';

export type AiUseCase = 'all' | 'scan' | 'content-writer' | 'messaging';

export type AiQuotaStatus = 'active' | 'quota_limited' | 'error';

export interface AiLlmConfig {
  id: string;
  name: string;
  provider: 'Gemini';
  model: AiModelId;
  priority: number;
  enabled: boolean;
  useCase: AiUseCase;
  dailyLimitHint: number;
  requestsToday: number;
  lastResetDate: string; // YYYY-MM-DD
  quotaStatus: AiQuotaStatus;
  cooldownUntil?: string;
  lastUsedAt?: string;
  lastError?: string;
  notes: string;
}

export type PosterOccasion =
  | 'Birthday'
  | 'Work Anniversary'
  | 'Festival'
  | 'Welcome'
  | 'Custom';

export type PosterAspectRatio = '1:1' | '4:5' | '3:4' | '9:16' | '16:9';

export interface PosterTemplate {
  id: string;
  name: string;
  occasion: PosterOccasion;
  aspectRatio: PosterAspectRatio;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  stylePrompt: string;
  headlineTemplate: string;
  subtextTemplate: string;
  footerText: string;
  referenceImageDataUrl?: string;
  referenceImageName?: string;
  updatedAt: string;
}

export interface GeneratedPosterRecord {
  id: string;
  title: string;
  occasion: PosterOccasion;
  employeeId?: string;
  squadId?: string;
  employeeName?: string;
  templateId?: string;
  aspectRatio: PosterAspectRatio;
  imageUrl: string;
  promptUsed: string;
  mode: 'ai' | 'branded-canvas';
  createdAt: string;
}

export type ContactCategory =
  | 'Vendor'
  | 'Client'
  | 'Agency'
  | 'Candidate'
  | 'Bank'
  | 'Insurance'
  | 'Emergency'
  | 'Legal'
  | 'Government'
  | 'Other';

export interface ContactRecord {
  id: string;
  name: string;
  email: string;
  personalPhone: string;
  altPhone?: string;
  category: ContactCategory;
  company?: string;
  designation?: string;
  location?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  roleName: string;
  entityScope: string; // 'ALL' or entityId/name
  permissions: PermissionKey[];
  active: boolean;
  isSystemOwner?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface WorkspaceLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  section: string;
  action: string;
  details: string;
}

export type InternalNoteCategory =
  | 'Policy'
  | 'Compliance'
  | 'Vendor'
  | 'Management'
  | 'Confidential'
  | 'General';

export interface InternalHrNote {
  id: string;
  title: string;
  category: InternalNoteCategory;
  content: string;
  pinned: boolean;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export type HrKtCategory =
  | 'Onboarding'
  | 'Payroll'
  | 'Statutory & Tax'
  | 'Offboarding & F&F'
  | 'Insurance & Claims'
  | 'Assets & IT'
  | 'Vendors & Contacts'
  | 'Systems & Access'
  | 'General SOP';

export type HrKtStatus = 'Verified' | 'Needs Review' | 'Draft';

export interface HrKtItem {
  id: string;
  title: string;
  category: HrKtCategory;
  owner: string;
  frequency: 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Event-driven';
  status: HrKtStatus;
  sopSteps: string;
  contactsOrLinks: string;
  attachmentFileName?: string;
  attachmentDataUrl?: string;
  attachmentMimeType?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface WorkspaceDefaults {
  organizationName: string;
  hrEmail: string;
  hrPhone: string;
  headquartersAddress: string;
  defaultWorkingDays: number;
  defaultEmployeePf: number;
  defaultEmployerPf: number;
  defaultPt: number;
  salaryBasicPercent?: number;
  salaryHraPercent?: number;
  pfCalculation?: 'fixed' | 'basic-capped' | 'basic-uncapped' | 'basic-da-capped' | 'basic-da-uncapped' | 'manual';
  ptCalculation?: 'telangana' | 'fixed' | 'manual';
  pfRatePercent?: number;
  pfWageCeiling?: number;
  payrollCutoffDay: number;
  payslipFooterNote: string;
  holaWelcomeHeadline: string;
  holaTermsSummary: string;
}

export interface AppSettingsExpanded extends AppSettings {
  defaults: WorkspaceDefaults;
}

export type DatabaseProviderMode = 'mysql' | 'supabase' | 'local-server' | 'custom-rest' | 'browser-only';

export interface DatabaseSyncPreferences {
  preferredMode: DatabaseProviderMode;
  workspaceKey: string;
  tableName: string;
  autoSync: boolean;
  lastSyncedAt?: string;
  lastSyncDirection?: 'push' | 'pull';
}

export type CustomFieldScope =
  | 'employee-personal'
  | 'employee-communication'
  | 'employee-employment'
  | 'employee-bank'
  | 'employee-salary'
  | 'employee-insurance'
  | 'employee-assets'
  | 'employee-formalities'
  | 'employee-social'
  | 'contact'
  | 'entity'
  | 'letter'
  | 'festival'
  | 'payroll'
  | 'media'
  | 'hr-note'
  | 'kt-playbook';

export type CustomFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'currency'
  | 'date'
  | 'select'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'phone';

export interface CustomFieldDefinition {
  id: string;
  scope: CustomFieldScope;
  key: string;
  label: string;
  type: CustomFieldType;
  placeholder?: string;
  options?: string[];
  required?: boolean;
  showInList?: boolean;
  defaultValue?: string;
  enabled: boolean;
  order: number;
  createdAt: string;
}

export type CustomFieldValuesMap = Record<string, Record<string, string>>;

export type AssetCategory =
  | 'Laptop'
  | 'Monitor'
  | 'Mobile Phone'
  | 'Tablet'
  | 'SIM Card'
  | 'Camera & Production'
  | 'Audio & Headset'
  | 'Access Card'
  | 'Furniture'
  | 'Vehicle'
  | 'Software License'
  | 'Other';

export type AssetCondition =
  | 'New'
  | 'Good'
  | 'Fair'
  | 'Needs Repair'
  | 'Damaged'
  | 'Retired';

export interface AssetRepairEntry {
  id: string;
  date: string; // YYYY-MM-DD
  vendor: string;
  issue: string;
  cost: number;
  status: 'Open' | 'Completed';
  notes?: string;
}

export interface AssetTransferEntry {
  id: string;
  date: string; // YYYY-MM-DD
  fromEmployeeId?: string;
  fromEmployeeName: string;
  toEmployeeId?: string;
  toEmployeeName: string;
  conditionAtTransfer: AssetCondition;
  transferredBy: string;
  notes?: string;
}

export interface AssetAcknowledgement {
  acknowledged: boolean;
  acknowledgedAt?: string;
  method?: 'Signed Form' | 'Email Confirmation' | 'WhatsApp Confirmation' | 'In-Person';
  proofFileName?: string;
  proofDataUrl?: string;
  notes?: string;
}

export interface ManagedAsset {
  id: string;
  assetCode: string; // e.g., AST-001
  entity: string; // Company entity separation
  category: AssetCategory;
  name: string;
  brand: string;
  model: string;
  serialOrImei: string;
  purchaseDate: string; // YYYY-MM-DD
  purchasePrice: number;
  invoiceFileName?: string;
  invoiceDataUrl?: string;
  invoiceMimeType?: string;
  warrantyExpiryDate?: string; // YYYY-MM-DD
  assignedEmployeeId?: string;
  allocationDate?: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD
  condition: AssetCondition;
  status: 'Assigned' | 'Available' | 'In Repair' | 'Retired';
  repairs: AssetRepairEntry[];
  transfers: AssetTransferEntry[];
  acknowledgement: AssetAcknowledgement;
  exitClearanceCleared?: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  squadId: string;
  entity: EntityName;
  department: DepartmentName;
  designation: string;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  poc?: string;

  // Draft / Offer
  sourceInviteToken?: string;
  offerLetterFileName?: string;
  offerLetterDataUrl?: string;

  // Exit / Termination workflow
  exitTargetStatus?: 'Resigned' | 'Terminated';
  exitDecisionDate?: string;
  exitDate?: string;
  exitReason?: string;
  exitNotes?: string;
  exitLetterFileName?: string;
  exitLetterDataUrl?: string;

  // Media
  dpDataUrl?: string;
  dpColor: string;
  coverUrl: string;

  // 1. Personal Details (from shreyasgroup.net/master)
  firstName: string;
  lastName: string;
  nickname: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: Gender;
  maritalStatus: MaritalStatus;
  bloodGroup: BloodGroup;

  // 2. Communication Details
  email: string;
  companyEmail?: string;
  phone: string;
  altPhone: string;
  whatsapp: string;
  emergencyContactName: string;
  emergencyPhone: string;
  permanentAddress: string;
  currentAddress: string;

  // 3. Education & Employment Details
  qualification: string;
  joiningDate: string;
  previousCompany: string;
  previousCtc: string;

  // 4. Bank & Tax Details
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankBranch: string;
  upiId: string;
  aadharNumber: string;
  panNumber: string;

  // 5. Social & Vibe Hub (#Social)
  linkedin: string;
  facebook: string;
  instagram: string;
  twitter: string;
  otherSocial: string;
  hobbies: string;
  languagesKnown: string;
  shirtSize: ShirtSize;
  careerGoal: string;
  openBoxNote: string;

  // 6. Sub-modules
  documents: EmployeeDocument[];
  salaryConfig: SalaryConfig;
  salaryAdvances: SalaryAdvance[];
  payslips: PayslipRecord[];
  insurance: InsuranceDetails;
  activityLogs: ActivityLogEntry[];

  // 7. New Modules: Notes, Revisions, Assets, Formalities Checklists
  notes: EmployeeNote[];
  salaryRevisions: SalaryRevision[];
  designationRevisions: DesignationRevision[];
  assets: EmployeeAsset[];
  entryChecklist: ChecklistItem[];
  exitChecklist: ChecklistItem[];

  // 8. Employee Self-Service Portal Access
  portalLoginId?: string;
  portalPassword?: string;
  portalEnabled?: boolean;
}

export type ReimbursementType =
  | 'Travel'
  | 'Stay / Hotel'
  | 'Logistics'
  | 'Food & Per Diem'
  | 'Equipment Rental'
  | 'Local Conveyance'
  | 'Event Expense'
  | 'Other';

export type ReimbursementStatus = 'Pending' | 'Approved' | 'Rejected';

export interface ReimbursementBill {
  id: string;
  fileName: string;
  fileType: string;
  sizeBytes?: number;
  dataUrl: string;
  uploadedAt: string;
}

export interface ReimbursementRecord {
  id: string;
  employeeId: string;
  squadId: string;
  employeeName: string;
  entity: string;
  department: string;
  type: ReimbursementType;
  amount: number;
  description: string;
  eventName: string;
  expenseDateTime: string; // ISO or YYYY-MM-DDTHH:mm
  approvedBy: string;
  bills: ReimbursementBill[];
  status: ReimbursementStatus;
  submittedByRole: 'Employee' | 'HR' | 'Accounts' | 'Manager';
  submittedByName: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdAt: string;
  updatedAt: string;
}

export type EmployeeRequestTeam = 'HR' | 'Manager' | 'Accounts' | 'Admin';

export type EmployeeRequestType = 'bank-update' | 'leave' | 'general';

export type EmployeeRequestStatus = 'Pending' | 'Approved' | 'Rejected';

export type LeaveType =
  | 'Casual Leave'
  | 'Sick Leave'
  | 'Earned Leave'
  | 'Comp-Off'
  | 'Unpaid Leave'
  | 'Other';

export interface BankDetailsPayload {
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankBranch: string;
  upiId: string;
}

export interface EmployeeRequestRecord {
  id: string;
  employeeId: string;
  squadId: string;
  employeeName: string;
  entity: string;
  department: string;
  requestType: EmployeeRequestType;
  targetTeam: EmployeeRequestTeam;
  subject: string;
  message: string;
  status: EmployeeRequestStatus;
  // Bank update details (when requestType === 'bank-update')
  currentBankDetails?: BankDetailsPayload;
  requestedBankDetails?: BankDetailsPayload;
  // Leave details (when requestType === 'leave')
  leaveType?: LeaveType;
  leaveFromDate?: string; // YYYY-MM-DD
  leaveToDate?: string; // YYYY-MM-DD
  leaveDays?: number;
  // Review metadata
  reviewedBy?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdAt: string;
  updatedAt: string;
}
