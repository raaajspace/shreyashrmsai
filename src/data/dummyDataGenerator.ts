import { createSeedEmployees } from './seedEmployees';
import type {
  AdminReminder,
  AssetCategory,
  AssetCondition,
  BloodGroup,
  ContactCategory,
  ContactRecord,
  CustomFieldDefinition,
  DepartmentName,
  Employee,
  EmploymentType,
  EntityName,
  EntityRecord,
  Festival,
  Gender,
  HrKtCategory,
  HrKtItem,
  InternalHrNote,
  InternalNoteCategory,
  InviteRecord,
  LetterTemplate,
  ManagedAsset,
  MaritalStatus,
  PayrollRunRecord,
  PayslipRecord,
  PosterTemplate,
  ReminderTint,
  ShirtSize,
} from '../types/employee';
import {
  COVER_IMAGES,
  DEFAULT_APP_SETTINGS,
  DEPARTMENTS,
  ENTITIES,
  FEMALE_DP_IMAGES,
  MALE_DP_IMAGES,
  calculateSalaryBreakdown,
  createDefaultFestivals,
  createDefaultReminders,
} from '../utils/hrms';
import {
  createDefaultEntities,
  createDefaultHrKtItems,
  createDefaultInternalNotes,
} from '../utils/settingsDefaults';
import { createDefaultLetterTemplates } from '../utils/letterDefaults';
import { createDefaultPosterTemplates } from '../utils/posterDefaults';
import { createDefaultCustomFields } from '../utils/customFields';

const MALE_FIRST_NAMES = [
  'Aarav', 'Rohan', 'Karthik', 'Vikram', 'Arjun', 'Nikhil', 'Pranav', 'Siddharth',
  'Tarun', 'Abhishek', 'Deepak', 'Manoj', 'Varun', 'Rahul', 'Kiran', 'Sandeep',
  'Mahesh', 'Naveen', 'Gautam', 'Aditya', 'Harsha', 'Kishore', 'Pavan', 'Rithvik',
  'Akshay', 'Surya', 'Vivek', 'Chetan', 'Raghav', 'Tejas', 'Srinivas', 'Ashwin',
  'Rajesh', 'Venkat', 'Santosh', 'Lokesh', 'Chaitanya', 'Bharath', 'Yashwanth', 'Vamsi',
];

const FEMALE_FIRST_NAMES = [
  'Ananya', 'Priya', 'Divya', 'Meghana', 'Harika', 'Sneha', 'Lakshmi', 'Keerthi',
  'Kavya', 'Pooja', 'Shruti', 'Aishwarya', 'Nandini', 'Swathi', 'Bhavna', 'Tejaswini',
  'Ritu', 'Sindhu', 'Mounika', 'Zoya', 'Sravani', 'Ishita', 'Ramya', 'Tanvi',
  'Neha', 'Charitha', 'Shilpa', 'Pallavi', 'Gitanjali', 'Suhani', 'Madhuri', 'Sirisha',
  'Lavanya', 'Jyothi', 'Kalyani', 'Padma', 'Revathi', 'Akhila', 'Sowmya', 'Deepthi',
];

const LAST_NAMES = [
  'Reddy', 'Rao', 'Naidu', 'Menon', 'Kulkarni', 'Srinivasan', 'Varma', 'Choudhary',
  'Goud', 'Devi', 'Sharma', 'Kapoor', 'Desai', 'Narayanan', 'Joshi', 'Raju',
  'Teja', 'Nair', 'Iyer', 'Hegde', 'Murali', 'Bhat', 'Kumar', 'Krishnan',
  'Chakravarthy', 'Prasad', 'Shetty', 'Yadav', 'Babu', 'Patel', 'Vemuri', 'Gowda',
  'Kancharla', 'Agarwal', 'Pilli', 'Sastry', 'Vardhan', 'Mirza', 'Pothula', 'Kommu',
];

const ROLES_BY_DEPT: Record<DepartmentName, string[]> = {
  'Events & Execution': [
    'Event Operations Executive', 'Stage Production Manager', 'Show Caller',
    'Artist Liaison Lead', 'Logistics Coordinator', 'Venue Permissions Manager',
  ],
  'Digital & Social': [
    'Social Media Manager', 'Digital Campaign Lead', 'YouTube Growth Strategist',
    'SEO & Analytics Specialist', 'Influencer Partnerships Lead', 'Content Producer',
  ],
  'Creative & Production': [
    'Motion Designer', 'Film Editor', 'Art Director', 'DOP & Cinematographer',
    'Graphic Designer', 'DI Colorist', 'Drone Operator',
  ],
  'PR & Promotions': [
    'PR Strategist', 'Cinema PR Executive', 'Media Relations Manager',
    'Press Release Writer', 'Regional PR Coordinator', 'Publicist',
  ],
  'Sales & BD': [
    'Brand Partnerships Manager', 'Client Servicing Manager', 'Sponsorship Lead',
    'Key Account Executive', 'Revenue Executive', 'Business Development Lead',
  ],
  'Finance & Accounts': [
    'Senior Accounts Officer', 'Payroll Executive', 'Vendor Billing Specialist',
    'Tax & Compliance Analyst', 'Accounts Receivable Lead', 'MIS Analyst',
  ],
  'HR & Operations': [
    'People Operations Specialist', 'Talent Acquisition Executive',
    'Admin & Facilities Coordinator', 'HRBP Associate', 'Onboarding Lead',
  ],
};

const ASSET_CATALOG: Array<{
  category: AssetCategory;
  name: string;
  brand: string;
  model: string;
  price: number;
}> = [
  { category: 'Laptop', name: 'MacBook Pro 14" M3', brand: 'Apple', model: 'A2918 (16GB / 512GB)', price: 169900 },
  { category: 'Laptop', name: 'MacBook Air 13" M2', brand: 'Apple', model: 'A2681 (8GB / 256GB)', price: 99900 },
  { category: 'Laptop', name: 'ThinkPad X1 Carbon Gen 11', brand: 'Lenovo', model: 'i7 / 16GB / 512GB', price: 142000 },
  { category: 'Laptop', name: 'Dell Latitude 5440', brand: 'Dell', model: 'i5 / 16GB / 512GB', price: 88500 },
  { category: 'Monitor', name: 'Dell UltraSharp 27" 4K', brand: 'Dell', model: 'U2723QE', price: 54500 },
  { category: 'Monitor', name: 'LG UltraFine 27" QHD', brand: 'LG', model: '27QN880', price: 32500 },
  { category: 'Mobile Phone', name: 'iPhone 15 Pro — Desk Line', brand: 'Apple', model: '256GB Titanium', price: 134900 },
  { category: 'Mobile Phone', name: 'Samsung Galaxy S24', brand: 'Samsung', model: 'SM-S921B 256GB', price: 79999 },
  { category: 'Tablet', name: 'iPad Air M2 11"', brand: 'Apple', model: 'Wi-Fi + Cellular 128GB', price: 74900 },
  { category: 'Camera & Production', name: 'Sony FX3 Cinema Kit', brand: 'Sony', model: 'ILME-FX3 + 24-70mm', price: 385000 },
  { category: 'Camera & Production', name: 'DJI RS 4 Pro Gimbal', brand: 'DJI', model: 'RS4 Pro Combo', price: 89000 },
  { category: 'Audio & Headset', name: 'Sony WH-1000XM5', brand: 'Sony', model: 'Noise Cancelling', price: 29990 },
  { category: 'Audio & Headset', name: 'Rode Wireless PRO Kit', brand: 'Rode', model: 'Dual-Channel Lav', price: 36500 },
  { category: 'SIM Card', name: 'Airtel Corporate Postpaid SIM', brand: 'Airtel', model: 'Infinity 699 Plan', price: 500 },
  { category: 'Access Card', name: 'Office RFID Proximity Card', brand: 'HID', model: 'iClass SE', price: 650 },
  { category: 'Furniture', name: 'Ergonomic Mesh Task Chair', brand: 'Featherlite', model: 'Liberate HB', price: 18500 },
  { category: 'Software License', name: 'Adobe Creative Cloud Seat', brand: 'Adobe', model: 'All Apps Annual', price: 52000 },
  { category: 'Vehicle', name: 'Production Crew Innova Crysta', brand: 'Toyota', model: 'GX 7-Seater', price: 1950000 },
];

const CONTACT_COMPANIES: Record<ContactCategory, string[]> = {
  Vendor: ['PixelPrint Solutions', 'Metro Stage Lights', 'Aura Catering Co.', 'Kala Fabrics & Decor', 'Prime AV Rentals'],
  Client: ['Mythri Movie Makers', 'Sithara Entertainments', 'Geetha Arts Promotions', 'Aha Streaming Desk', 'People Media Factory'],
  Agency: ['Hive Creative Collective', 'Spark Outdoor Media', 'Pulse Influencer Hub', 'Verve Casting Studio', 'FrameX Post Lab'],
  Candidate: ['Independent Portfolio', 'Freelance Cinematography', 'Campus Placement Referral', 'LinkedIn Direct', 'Studio Referral'],
  Bank: ['HDFC Corporate Desk', 'ICICI Commercial Banking', 'Axis Payroll Services', 'Kotak Corporate Hub', 'SBI Film Nagar Branch'],
  Insurance: ['Star Health GMC Desk', 'ICICI Lombard TPA', 'HDFC ERGO Corporate', 'Niva Bupa Claims', 'MediAssist Support'],
  Emergency: ['Apollo Jubilee Hills ER', 'Care Hospitals Banjara', 'KIMS Kondapur Desk', 'Fire & Safety Zone 4', '24x7 Ambulance Hub'],
  Legal: ['Kulkarni & Associates CA', 'Rao Legal Chambers', 'Verma Statutory Advisors', 'Apex Labour Compliance', 'Deccan IP Counsel'],
  Government: ['EPFO Regional Office', 'ESIC Sub-Regional Desk', 'GHMC Event Permissions', 'TS Police NOC Cell', 'Commercial Tax Circle'],
  Other: ['BlueDart Express Hub', 'WeWork Jubilee Concierge', 'Uber For Business Desk', 'Air India Corporate', 'IT Hardware AMC Desk'],
};

const BLOOD_GROUPS: BloodGroup[] = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];
const SHIRT_SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];
const DP_PALETTES = ['#1d4ed8', '#0b57d0', '#0f766e', '#1e40af', '#374151', '#0369a1', '#4338ca', '#047857'];
const AREAS = [
  'Jubilee Hills, Hyderabad',
  'Banjara Hills, Hyderabad',
  'Madhapur, Hyderabad',
  'Kondapur, Hyderabad',
  'Gachibowli, Hyderabad',
  'Filmnagar, Hyderabad',
  'Begumpet, Hyderabad',
  'Andheri West, Mumbai',
];
const INSURERS = [
  'Star Health & Allied Insurance',
  'ICICI Lombard Corporate Care',
  'HDFC ERGO Group Health',
  'Niva Bupa Corporate Shield',
];

function getMaxNumericSuffix(values: string[], regex: RegExp): number {
  let max = 0;
  for (const v of values) {
    const m = regex.exec(v.trim());
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max;
}

function addDaysIso(base: Date, offsetDays: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function formatMonthLabel(monthValue: string): string {
  const [y, m] = monthValue.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function buildAdditionalEmployee(
  seqNum: number,
  seedOffset: number,
  uniqueStamp: string,
  actorName: string
): Employee {
  const isFemale = seedOffset % 2 === 1;
  const firstPool = isFemale ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;
  const first = firstPool[(seedOffset * 3 + Math.floor(seedOffset / 5)) % firstPool.length];
  const last = LAST_NAMES[(seedOffset * 7 + 3) % LAST_NAMES.length];
  const squadId = `SM-${seqNum}`;
  const entity = ENTITIES[seedOffset % ENTITIES.length] as EntityName;
  const department = DEPARTMENTS[(seedOffset * 2 + 1) % DEPARTMENTS.length] as DepartmentName;
  const deptRoles = ROLES_BY_DEPT[department];
  const designation = deptRoles[seedOffset % deptRoles.length];
  const employmentType: EmploymentType =
    seedOffset % 10 === 8 ? 'Intern' : seedOffset % 7 === 5 ? 'Freelance' : 'Full-Time';
  const status: Employee['status'] =
    seedOffset % 25 === 23
      ? 'Draft'
      : seedOffset % 25 === 24
        ? 'Exit In Progress'
        : seedOffset % 14 === 13
          ? 'Resigned'
          : seedOffset % 20 === 19
            ? 'Terminated'
            : 'Active';

  const gross =
    employmentType === 'Intern'
      ? 15000 + (seedOffset % 4) * 2000
      : 42000 + (seedOffset % 12) * 9500;
  const isSalaried = employmentType === 'Full-Time';
  const basicSalary = Math.round(gross * 0.45);
  const hra = Math.round(gross * 0.25);
  const otherAllowances = Math.max(0, gross - basicSalary - hra);
  const employeePf = isSalaried ? Math.min(1800, Math.round(basicSalary * 0.12)) : 0;
  const employerPf = employeePf;
  const tds = gross >= 100000 ? Math.round(gross * 0.1) : gross >= 70000 ? Math.round(gross * 0.05) : 0;
  const pt = isSalaried ? 200 : 0;

  const salaryConfig = {
    grossSalary: gross,
    basicSalary,
    hra,
    otherAllowances,
    employeePf,
    employerPf,
    tds,
    pt,
    workingDays: 26,
    lopDays: 0,
  };

  const slug = `${first.toLowerCase()}.${last.toLowerCase()}.${seqNum}`;
  const phone = `98${String(31000000 + seqNum * 12497).slice(0, 8)}`;
  const area = AREAS[seedOffset % AREAS.length];
  const birthYear = employmentType === 'Intern' ? 2003 + (seedOffset % 2) : 1988 + (seedOffset % 11);
  const dobMonth = String(((seedOffset * 3) % 12) + 1).padStart(2, '0');
  const dobDay = String(((seedOffset * 5) % 27) + 1).padStart(2, '0');
  const dob = `${birthYear}-${dobMonth}-${dobDay}`;

  const joinYear = employmentType === 'Intern' ? 2026 : 2020 + (seedOffset % 6);
  const joinMonth = String(((seedOffset * 2) % 11) + 1).padStart(2, '0');
  const joinDay = String(((seedOffset * 4) % 25) + 1).padStart(2, '0');
  const joiningDate = `${joinYear}-${joinMonth}-${joinDay}`;

  const exited = status === 'Resigned' || status === 'Terminated';
  const exitDate =
    exited || status === 'Exit In Progress'
      ? status === 'Exit In Progress'
        ? '2026-12-31'
        : '2026-10-31'
      : undefined;

  const dpDataUrl = isFemale
    ? FEMALE_DP_IMAGES[seedOffset % FEMALE_DP_IMAGES.length]
    : MALE_DP_IMAGES[seedOffset % MALE_DP_IMAGES.length];

  const aadharNumber = `${4100 + ((seqNum * 71) % 5500)} ${1200 + ((seqNum * 113) % 8500)} ${3000 + ((seqNum * 89) % 6500)}`;
  const panNumber = `${first[0].toUpperCase()}BC${last[0].toUpperCase()}P${String(1000 + (seqNum % 8999))}${String.fromCharCode(65 + (seqNum % 26))}`;

  const calc = calculateSalaryBreakdown(salaryConfig, 0);
  const payslips: PayslipRecord[] =
    status === 'Draft'
      ? []
      : [
          {
            id: `ps-dum-${seqNum}-${uniqueStamp}`,
            month: 'November 2026',
            payDate: '2026-11-30',
            generatedAt: '2026-11-30T10:30:00.000Z',
            totalDaysInMonth: 30,
            workingDays: 26,
            paidDays: 26,
            lopDays: 0,
            grossSalary: gross,
            basicSalary,
            hra,
            otherAllowances,
            employeePf,
            employerPf,
            tds,
            pt,
            lopDeduction: 0,
            advanceDeduction: 0,
            totalDeductions: calc.totalDeductions,
            netSalary: calc.netSalary,
            status: 'Paid',
            paymentMode: 'Bank Transfer (NEFT/RTGS)',
            transactionId: `UTR${seqNum}NOV26`,
            paymentConfirmedAt: '2026-11-30T15:00:00.000Z',
            paymentConfirmedBy: actorName,
            entityName: entity,
            entityLegalName: `${entity} Pvt. Ltd.`,
            entityAddress: 'Jubilee Hills, Hyderabad, Telangana',
          },
        ];

  return {
    id: `emp-dummy-${seqNum}-${uniqueStamp}`,
    squadId: status === 'Draft' ? 'PENDING' : squadId,
    entity,
    department,
    designation,
    employmentType,
    status,
    poc: seedOffset % 2 === 0 ? 'Divya Srinivasan' : 'Rohan Kulkarni',
    exitDate,
    exitTargetStatus: status === 'Exit In Progress' ? 'Resigned' : undefined,
    exitDecisionDate: status === 'Exit In Progress' ? '2026-12-05' : undefined,
    exitReason: exited
      ? status === 'Terminated'
        ? 'Contract concluded after performance review'
        : 'Relocating for career growth'
      : status === 'Exit In Progress'
        ? 'Higher education relocation'
        : undefined,
    dpDataUrl,
    dpColor: DP_PALETTES[seedOffset % DP_PALETTES.length],
    coverUrl: COVER_IMAGES[seedOffset % COVER_IMAGES.length],
    firstName: first,
    lastName: last,
    nickname: first.slice(0, 4),
    fatherName: `Ramesh ${last}`,
    motherName: `Sunitha ${last}`,
    dob,
    gender: (isFemale ? 'Female' : 'Male') as Gender,
    maritalStatus: (seedOffset % 3 === 0 ? 'Married' : 'Single') as MaritalStatus,
    bloodGroup: BLOOD_GROUPS[seedOffset % BLOOD_GROUPS.length],
    email: `${slug}@shreyasmedia.example`,
    companyEmail: `${slug}@shreyasmedia.com`,
    phone,
    altPhone: `90${String(15000000 + seqNum * 8191).slice(0, 8)}`,
    whatsapp: phone,
    emergencyContactName: `Ramesh ${last}`,
    emergencyPhone: `94${String(41000000 + seqNum * 6311).slice(0, 8)}`,
    permanentAddress: `Plot ${15 + (seedOffset % 80)}, ${area}`,
    currentAddress: `Flat ${101 + (seedOffset % 25)}, Road No. ${2 + (seedOffset % 14)}, ${area}`,
    qualification: seedOffset % 2 === 0 ? 'MBA — Media & Entertainment' : 'B.Tech — Computer Science',
    joiningDate,
    previousCompany: employmentType === 'Intern' ? 'Campus Cohort' : 'Aha Media Pvt. Ltd.',
    previousCtc: employmentType === 'Intern' ? 'N/A' : `₹${Math.max(4, Math.round((gross * 11) / 100000))}.0 LPA`,
    accountHolderName: `${first} ${last}`,
    accountNumber: `50100${String(43000000 + seqNum * 7919).slice(0, 9)}`,
    ifscCode: seedOffset % 2 === 0 ? 'HDFC0001204' : 'ICIC0000812',
    bankBranch: seedOffset % 2 === 0 ? 'Jubilee Hills, Hyderabad' : 'Banjara Hills, Hyderabad',
    upiId: `${first.toLowerCase()}${seqNum}@okhdfcbank`,
    aadharNumber,
    panNumber,
    linkedin: `https://linkedin.com/in/${slug}`,
    facebook: '',
    instagram: `https://instagram.com/${first.toLowerCase()}_${seqNum}`,
    twitter: '',
    otherSocial: '',
    hobbies: 'Cinema, photography, travel, indie music',
    languagesKnown: 'Telugu, English, Hindi',
    shirtSize: SHIRT_SIZES[seedOffset % SHIRT_SIZES.length],
    careerGoal: 'Lead flagship media campaigns and live production launches.',
    openBoxNote: 'Happy to contribute to the Shreyas Media team.',
    documents: [
      {
        id: `doc-aadhar-${seqNum}-${uniqueStamp}`,
        name: 'Aadhar Card',
        docNumber: aadharNumber,
        category: 'Aadhar Card',
        fileName: `${squadId}_aadhar.pdf`,
        fileType: 'application/pdf',
        uploadedAt: `${joiningDate}T10:00:00.000Z`,
      },
      {
        id: `doc-pan-${seqNum}-${uniqueStamp}`,
        name: 'PAN Card',
        docNumber: panNumber,
        category: 'PAN Card',
        fileName: `${squadId}_pan.pdf`,
        fileType: 'application/pdf',
        uploadedAt: `${joiningDate}T10:05:00.000Z`,
      },
    ],
    salaryConfig,
    salaryAdvances: [],
    payslips,
    insurance: {
      provider: INSURERS[seedOffset % INSURERS.length],
      policyNumber: `SMG-HLTH-2026-${5000 + seqNum}`,
      memberId: `SHY-${seqNum}-01`,
      planType: seedOffset % 3 === 0 ? 'Family Floater (1+3)' : 'Individual Comprehensive',
      sumInsured: employmentType === 'Intern' ? 200000 : gross >= 100000 ? 1000000 : 500000,
      validFrom: '2026-04-01',
      validTill: '2027-03-31',
      tpaContact: '1800-425-9900',
    },
    activityLogs: [
      {
        id: `log-dum-${seqNum}-${uniqueStamp}`,
        timestamp: new Date().toISOString(),
        actor: actorName,
        action: 'Dummy Record Added',
        section: 'Squad Directory',
        details: `Generated test profile ${squadId} (${entity} · ${department}).`,
      },
    ],
    notes: [],
    salaryRevisions: [],
    designationRevisions: [],
    assets: [],
    entryChecklist:
      status === 'Draft'
        ? []
        : DEFAULT_APP_SETTINGS.entryChecklistTemplate.map((label, idx) => ({
            id: `ent-dum-${seqNum}-${idx}-${uniqueStamp}`,
            label,
            completed: status === 'Active' ? idx < 5 : true,
            completedAt: `${joiningDate}T12:00:00.000Z`,
            completedBy: actorName,
          })),
    exitChecklist:
      exited || status === 'Exit In Progress'
        ? DEFAULT_APP_SETTINGS.exitChecklistTemplate.map((label, idx) => ({
            id: `ext-dum-${seqNum}-${idx}-${uniqueStamp}`,
            label,
            completed: exited ? true : idx < 2,
            completedAt: exitDate ? `${exitDate}T16:00:00.000Z` : undefined,
            completedBy: actorName,
          }))
        : [],
  };
}

export interface DummyWorkspaceBundle {
  employees: Employee[];
  assets: ManagedAsset[];
  contacts: ContactRecord[];
  entities: EntityRecord[];
  payrollRuns: PayrollRunRecord[];
  invites: InviteRecord[];
  reminders: AdminReminder[];
  notes: InternalHrNote[];
  ktItems: HrKtItem[];
  festivals: Festival[];
  letterTemplates: LetterTemplate[];
  posterTemplates: PosterTemplate[];
  customFields: CustomFieldDefinition[];
  addedCounts: {
    employees: number;
    assets: number;
    contacts: number;
    payrollRuns: number;
    invites: number;
    reminders: number;
    notes: number;
    ktItems: number;
  };
}

export function generateDummyWorkspaceBundle(params: {
  existingEmployees: Employee[];
  existingAssets: ManagedAsset[];
  existingContacts: ContactRecord[];
  existingEntities: EntityRecord[];
  existingPayrollRuns: PayrollRunRecord[];
  existingInvites: InviteRecord[];
  existingReminders: AdminReminder[];
  existingNotes: InternalHrNote[];
  existingKtItems: HrKtItem[];
  existingFestivals: Festival[];
  existingLetters: LetterTemplate[];
  existingPosterTemplates: PosterTemplate[];
  existingCustomFields: CustomFieldDefinition[];
  actorName: string;
}): DummyWorkspaceBundle {
  const now = new Date();
  const nowIso = now.toISOString();
  const uniqueStamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

  // 1. Entities & defaults (fill if currently empty)
  const entities =
    params.existingEntities.length > 0 ? params.existingEntities : createDefaultEntities();
  const festivals =
    params.existingFestivals.length > 0 ? params.existingFestivals : createDefaultFestivals();
  const letterTemplates =
    params.existingLetters.length > 0 ? params.existingLetters : createDefaultLetterTemplates();
  const posterTemplates =
    params.existingPosterTemplates.length > 0
      ? params.existingPosterTemplates
      : createDefaultPosterTemplates();
  const customFields =
    params.existingCustomFields.length > 0
      ? params.existingCustomFields
      : createDefaultCustomFields();

  // 2. Employees — at least 50 added (60 if starting empty via seedEmployees, else 50 brand-new unique profiles)
  let addedEmployees: Employee[];
  if (params.existingEmployees.length === 0) {
    addedEmployees = createSeedEmployees();
  } else {
    const maxNum = Math.max(
      1000,
      getMaxNumericSuffix(
        params.existingEmployees.map((e) => e.squadId),
        /^SM-(\d+)$/i
      )
    );
    addedEmployees = Array.from({ length: 50 }, (_, idx) =>
      buildAdditionalEmployee(maxNum + 1 + idx, idx, uniqueStamp, params.actorName)
    );
  }
  const employees = [...params.existingEmployees, ...addedEmployees];

  // 3. Managed Assets — 52 dummy assets assigned across employees + store + repair
  const startAssetNum = getMaxNumericSuffix(
    params.existingAssets.map((a) => a.assetCode),
    /^AST-(\d+)$/i
  );
  const activePool = addedEmployees.filter((e) => e.status === 'Active');
  const addedAssets: ManagedAsset[] = Array.from({ length: 52 }, (_, i) => {
    const spec = ASSET_CATALOG[i % ASSET_CATALOG.length];
    const code = `AST-${String(startAssetNum + 1 + i).padStart(3, '0')}`;
    const isUnassigned = i % 9 === 8;
    const isRepair = i % 13 === 11;
    const isRetired = i % 26 === 25;
    const emp = !isUnassigned && !isRetired && activePool.length > 0
      ? activePool[i % activePool.length]
      : undefined;
    const condition: AssetCondition = isRetired
      ? 'Retired'
      : isRepair
        ? 'Needs Repair'
        : i % 5 === 0
          ? 'New'
          : i % 7 === 0
            ? 'Fair'
            : 'Good';
    const status: ManagedAsset['status'] = isRetired
      ? 'Retired'
      : isRepair
        ? 'In Repair'
        : emp
          ? 'Assigned'
          : 'Available';
    const warrantyOffset = i % 8 === 0 ? -15 - i : i % 6 === 0 ? 12 + (i % 25) : 120 + i * 7;

    return {
      id: `asset-dum-${uniqueStamp}-${i}`,
      assetCode: code,
      entity: emp?.entity || entities[i % entities.length]?.name || 'Shreyas Media',
      category: spec.category,
      name: `${spec.name} #${startAssetNum + 1 + i}`,
      brand: spec.brand,
      model: spec.model,
      serialOrImei:
        spec.category === 'Mobile Phone'
          ? `3584920${String(10000000 + i * 9137).slice(0, 8)}`
          : `SN-${spec.brand.slice(0, 3).toUpperCase()}-${100400 + startAssetNum + i}`,
      purchaseDate: addDaysIso(now, -(90 + i * 11)),
      purchasePrice: spec.price,
      warrantyExpiryDate: addDaysIso(now, warrantyOffset),
      assignedEmployeeId: emp?.id,
      allocationDate: emp ? addDaysIso(now, -(40 + i * 3)) : undefined,
      condition,
      status,
      repairs: isRepair
        ? [
            {
              id: `rep-dum-${uniqueStamp}-${i}`,
              date: addDaysIso(now, -4),
              vendor: 'Authorized Service Desk',
              issue: 'Diagnostics, battery replacement & calibration check',
              cost: 4500 + (i % 4) * 2000,
              status: 'Open',
              notes: 'Dummy service ticket for testing.',
            },
          ]
        : [],
      transfers:
        i % 7 === 0 && activePool.length > 2
          ? [
              {
                id: `tr-dum-${uniqueStamp}-${i}`,
                date: addDaysIso(now, -25),
                fromEmployeeName: 'IT Store Room',
                toEmployeeId: emp?.id,
                toEmployeeName: emp ? `${emp.firstName} ${emp.lastName}`.trim() : 'Unassigned',
                conditionAtTransfer: 'Good',
                transferredBy: params.actorName,
                notes: 'Dummy transfer log.',
              },
            ]
          : [],
      acknowledgement: {
        acknowledged: Boolean(emp && i % 3 !== 0),
        acknowledgedAt: emp && i % 3 !== 0 ? addDaysIso(now, -20) : undefined,
        method: emp && i % 3 !== 0 ? 'Signed Form' : undefined,
      },
      notes: 'Generated dummy asset record for testing.',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });
  const assets = [...params.existingAssets, ...addedAssets];

  // 4. Contacts — 50 realistic external/vendor/agency/client/emergency contacts
  const contactCats = Object.keys(CONTACT_COMPANIES) as ContactCategory[];
  const addedContacts: ContactRecord[] = Array.from({ length: 50 }, (_, i) => {
    const category = contactCats[i % contactCats.length];
    const isFemale = i % 2 === 1;
    const first = (isFemale ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES)[(i * 5 + 2) % 40];
    const last = LAST_NAMES[(i * 3 + 5) % LAST_NAMES.length];
    const company = CONTACT_COMPANIES[category][i % CONTACT_COMPANIES[category].length];
    const emailSlug = `${first.toLowerCase()}.${last.toLowerCase()}.${i + 1}`;
    const phone = `97${String(22000000 + (i + params.existingContacts.length) * 14983).slice(0, 8)}`;
    return {
      id: `cnt-dum-${uniqueStamp}-${i}`,
      name: `${first} ${last}`,
      email: `${emailSlug}@${company.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14)}.example`,
      personalPhone: phone,
      altPhone: i % 3 === 0 ? `040-2355${String(1100 + i).slice(-4)}` : undefined,
      category,
      company,
      designation:
        category === 'Bank'
          ? 'Relationship Manager'
          : category === 'Insurance'
            ? 'Claims Coordinator'
            : category === 'Legal'
              ? 'Compliance Advisor'
              : 'Account Lead',
      location: AREAS[i % AREAS.length],
      notes: `Dummy ${category.toLowerCase()} contact generated for testing directory & search.`,
      createdBy: params.actorName,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });
  const contacts = [...params.existingContacts, ...addedContacts];

  // 5. Payroll Runs — 3 sample runs (2 Paid & Locked + 1 Pending) across entities
  const runMonths = [
    { value: '2026-09', status: 'Paid' as const, locked: true },
    { value: '2026-10', status: 'Paid' as const, locked: true },
    { value: '2026-11', status: 'Pending' as const, locked: false },
  ];
  const addedRuns: PayrollRunRecord[] = [];
  for (let ri = 0; ri < runMonths.length; ri++) {
    const spec = runMonths[ri];
    const targetEntity = entities[ri % entities.length]?.name || 'Shreyas Media';
    const matching = activePool
      .filter((e) => e.entity.toLowerCase() === targetEntity.toLowerCase())
      .slice(0, 8);
    if (matching.length === 0) continue;
    const monthLabel = formatMonthLabel(spec.value);
    const alreadyExists = params.existingPayrollRuns.some(
      (r) =>
        r.entityName.toLowerCase() === targetEntity.toLowerCase() &&
        r.month.toLowerCase() === monthLabel.toLowerCase() &&
        r.status !== 'Reversed'
    );
    if (alreadyExists) continue;

    const runId = `prun-dum-${uniqueStamp}-${ri}`;
    const entries = matching.map((emp) => {
      const calc = calculateSalaryBreakdown(emp.salaryConfig, 0);
      return {
        employeeId: emp.id,
        squadId: emp.squadId,
        employeeName: `${emp.firstName} ${emp.lastName}`.trim(),
        payslipId: emp.payslips[0]?.id || `ps-dum-run-${emp.id}-${ri}`,
        netSalary: calc.netSalary,
        grossSalary: emp.salaryConfig.grossSalary,
        totalDeductions: calc.totalDeductions,
        transactionId: spec.status === 'Paid' ? `UTR${ri}${emp.squadId.replace(/\D/g, '')}` : '',
        advanceSkipped: false,
        status: spec.status,
      };
    });
    addedRuns.push({
      id: runId,
      entityName: targetEntity,
      month: monthLabel,
      payDate: `${spec.value}-28`,
      totalDaysInMonth: 30,
      employeeCount: entries.length,
      totalGross: entries.reduce((s, e) => s + e.grossSalary, 0),
      totalDeductions: entries.reduce((s, e) => s + e.totalDeductions, 0),
      totalEmployerPf: matching.reduce((s, e) => s + e.salaryConfig.employerPf, 0),
      totalNet: entries.reduce((s, e) => s + e.netSalary, 0),
      createdBy: params.actorName,
      createdAt: nowIso,
      status: spec.status,
      locked: spec.locked,
      lockedAt: spec.locked ? nowIso : undefined,
      lockedBy: spec.locked ? params.actorName : undefined,
      paymentConfirmedAt: spec.status === 'Paid' ? nowIso : undefined,
      paymentConfirmedBy: spec.status === 'Paid' ? params.actorName : undefined,
      paymentMode: spec.status === 'Paid' ? 'Bank Transfer (NEFT/RTGS)' : undefined,
      paymentBatchRef: spec.status === 'Paid' ? `BATCH-${spec.value.replace('-', '')}-SM` : undefined,
      entries,
    });
  }
  const payrollRuns = [...addedRuns, ...params.existingPayrollRuns];

  // 6. Invites — 12 dummy onboarding invites
  const addedInvites: InviteRecord[] = Array.from({ length: 12 }, (_, i) => {
    const first = FEMALE_FIRST_NAMES[(i * 4 + 1) % FEMALE_FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 5 + 1) % LAST_NAMES.length];
    const status: InviteRecord['status'] =
      i % 3 === 0 ? 'Sent' : i % 3 === 1 ? 'Submitted' : 'Drafted';
    return {
      token: `inv-dum-${uniqueStamp}-${i}`,
      name: `${first} ${last}`,
      mobile: `96${String(51000000 + i * 7321).slice(0, 8)}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}.cand${i + 1}@example.com`,
      createdAt: new Date(now.getTime() - i * 86400000).toISOString(),
      status,
    };
  });
  const invites = [...addedInvites, ...params.existingInvites];

  // 7. Reminders — default set if empty, plus 10 extra reminders
  const tints: ReminderTint[] = ['white', 'amber', 'blue', 'mint', 'rose'];
  const baseReminders =
    params.existingReminders.length > 0 ? params.existingReminders : createDefaultReminders();
  const extraReminders: AdminReminder[] = [
    'Review November Pending payroll batch & upload bank UTR',
    'Verify expiring MacBook Pro warranty coverage with vendor',
    'Collect signed asset acknowledgement from new interns',
    'Audit Aadhar & PAN vault completeness for Q4 hires',
    'Send December birthday wishes posters to WhatsApp group',
    'Confirm exit clearance checklist for outgoing PR account lead',
    'Reconcile corporate health insurance additions with TPA',
    'Finalize FY26–27 appraisal cycle letter templates',
    'Renew Adobe Creative Cloud team seats before billing date',
    'Export monthly salary sheet backup for finance sign-off',
  ].map((title, i) => ({
    id: `rem-dum-${uniqueStamp}-${i}`,
    title,
    content: 'Auto-generated reminder from Fill Dummy Data to test dashboard & notifications.',
    dueDate: addDaysIso(now, i + 1),
    tint: tints[i % tints.length],
    pinned: i < 2,
    done: i >= 8,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
  const reminders = [...extraReminders, ...baseReminders];

  // 8. Internal HR Notes — default set if empty, plus 8 dummy memos
  const noteCats: InternalNoteCategory[] = ['Policy', 'Management', 'Compliance', 'Vendor', 'Confidential', 'General'];
  const baseNotes =
    params.existingNotes.length > 0 ? params.existingNotes : createDefaultInternalNotes();
  const extraNotes: InternalHrNote[] = Array.from({ length: 8 }, (_, i) => ({
    id: `inote-dum-${uniqueStamp}-${i}`,
    title: [
      'Q4 Bonus & Variable Payout Guidelines',
      'Hybrid Work Attendance Cutoff Policy',
      'Event Shoot Late-Night Cab Reimbursement',
      'Asset Handover Sign-Off Checklist Memo',
      'PF/PT Filing Calendar — FY 2026-27',
      'Intern Conversion Review Rubric',
      'Medical Insurance Cashless Claim Steps',
      'Year-End Holiday Leave Roster Notes',
    ][i],
    category: noteCats[i % noteCats.length],
    content: 'Sample internal HR guidance note generated via Fill Dummy Data for searching, pinning, and reviewing workflows.',
    pinned: i < 2,
    author: params.actorName,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
  const notes = [...extraNotes, ...baseNotes];

  // 9. KT / SOP Playbooks — ensure populated
  const ktCats: HrKtCategory[] = ['Onboarding', 'Payroll', 'Assets & IT', 'Offboarding & F&F', 'Insurance & Claims'];
  const baseKt = params.existingKtItems.length > 0 ? params.existingKtItems : createDefaultHrKtItems();
  const extraKt: HrKtItem[] =
    params.existingKtItems.length >= 6
      ? []
      : Array.from({ length: 5 }, (_, i) => ({
          id: `kt-dum-${uniqueStamp}-${i}`,
          title: [
            'Monthly Payroll Locking & Reversal SOP',
            'Asset Allocation & Warranty Tracking Playbook',
            'Hola Onboarding Link & Draft Publishing Guide',
            'Full & Final Settlement Calculation Steps',
            'Annual Insurance Renewal & E-Card Vault SOP',
          ][i],
          category: ktCats[i % ktCats.length],
          owner: params.actorName,
          frequency: 'Monthly',
          status: i % 2 === 0 ? 'Verified' : 'Needs Review',
          sopSteps: '1. Verify records and company entity scope.\n2. Confirm approvals and supporting documents.\n3. Update status and archive signed PDFs.',
          contactsOrLinks: 'Internal HR Desk · #hr-ops',
          updatedBy: params.actorName,
          updatedAt: nowIso,
        }));
  const ktItems = [...extraKt, ...baseKt];

  return {
    employees,
    assets,
    contacts,
    entities,
    payrollRuns,
    invites,
    reminders,
    notes,
    ktItems,
    festivals,
    letterTemplates,
    posterTemplates,
    customFields,
    addedCounts: {
      employees: addedEmployees.length,
      assets: addedAssets.length,
      contacts: addedContacts.length,
      payrollRuns: addedRuns.length,
      invites: addedInvites.length,
      reminders: extraReminders.length,
      notes: extraNotes.length,
      ktItems: extraKt.length,
    },
  };
}
