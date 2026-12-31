import {importedEarnings,importedPf,parsePfChoice,isPfEnabled,defaultPt,type PayrollPolicy} from './payrollDivision.ts';
import {departmentOptions,isAssignableDepartment,type DepartmentRecord} from './departments.ts';
import type {
  BloodGroup,
  DepartmentName,
  Employee,
  EmploymentType,
  EntityName,
  Gender,
  MaritalStatus,
  ShirtSize,
} from '../types/employee';
import {
  COVER_IMAGES,

  EMPLOYMENT_TYPES,

  escapeCsvCell,
  makeLogId,
} from './hrms.ts';

export interface BulkImportColumn {
  key: string;
  header: string;
  aliases: string[];
  required?: boolean;
  example1: string;
  example2: string;
}

export const BULK_IMPORT_COLUMNS: BulkImportColumn[] = [
  { key: 'squadId', header: 'Squad ID', aliases: ['employee id', 'emp id', 'id'], example1: '', example2: '' },
  { key: 'entity', header: 'Entity', aliases: ['company', 'entity name'], required: true, example1: '', example2: '' },
  { key: 'department', header: 'Department', aliases: ['dept', 'team'], required: true, example1: '', example2: '' },
  { key: 'designation', header: 'Designation', aliases: ['role', 'job title', 'title'], required: true, example1: '', example2: '' },
  { key: 'employmentType', header: 'Employment Type', aliases: ['type', 'emp type'], example1: '', example2: '' },
  { key: 'poc', header: 'POC / Manager', aliases: ['poc', 'manager', 'reporting manager'], example1: '', example2: '' },
  { key: 'firstName', header: 'First Name', aliases: ['first_name', 'firstname'], required: true, example1: '', example2: '' },
  { key: 'lastName', header: 'Last Name', aliases: ['last_name', 'lastname', 'surname'], example1: '', example2: '' },
  { key: 'nickname', header: 'Nickname / AKA', aliases: ['nickname', 'aka', 'preferred name'], example1: '', example2: '' },
  { key: 'fatherName', header: 'Father Name', aliases: ['father_name'], example1: '', example2: '' },
  { key: 'motherName', header: 'Mother Name', aliases: ['mother_name'], example1: '', example2: '' },
  { key: 'dob', header: 'DOB (YYYY-MM-DD)', aliases: ['dob', 'date of birth', 'birthday'], required: true, example1: '', example2: '' },
  { key: 'gender', header: 'Gender', aliases: ['sex'], example1: '', example2: '' },
  { key: 'maritalStatus', header: 'Marital Status', aliases: ['marital'], example1: '', example2: '' },
  { key: 'bloodGroup', header: 'Blood Group', aliases: ['blood'], example1: '', example2: '' },
  { key: 'email', header: 'Personal Email', aliases: ['email', 'email id', 'personal email id'], required: true, example1: '', example2: '' },
  { key: 'companyEmail', header: 'Company Email', aliases: ['work email', 'official email'], example1: '', example2: '' },
  { key: 'phone', header: 'Phone Number', aliases: ['phone', 'mobile', 'mobile number'], required: true, example1: '', example2: '' },
  { key: 'altPhone', header: 'Alt Phone', aliases: ['alternate phone', 'alt number'], example1: '', example2: '' },
  { key: 'whatsapp', header: 'WhatsApp Number', aliases: ['whatsapp'], example1: '', example2: '' },
  { key: 'emergencyContactName', header: 'Emergency Contact Name', aliases: ['emergency name'], example1: '', example2: '' },
  { key: 'emergencyPhone', header: 'Emergency Phone', aliases: ['emergency number'], example1: '', example2: '' },
  { key: 'permanentAddress', header: 'Permanent Address', aliases: ['perm address'], example1: '', example2: '' },
  { key: 'currentAddress', header: 'Current Address', aliases: ['address', 'present address'], example1: '', example2: '' },
  { key: 'qualification', header: 'Qualification', aliases: ['education', 'degree'], example1: '', example2: '' },
  { key: 'joiningDate', header: 'Joining Date (YYYY-MM-DD)', aliases: ['joining date', 'doj', 'date of joining'], required: true, example1: '', example2: '' },
  { key: 'previousCompany', header: 'Previous Company', aliases: ['last company'], example1: '', example2: '' },
  { key: 'previousCtc', header: 'Previous CTC', aliases: ['last ctc'], example1: '', example2: '' },
  { key: 'accountHolderName', header: 'Account Holder Name', aliases: ['bank holder'], example1: '', example2: '' },
  { key: 'accountNumber', header: 'Bank Account Number', aliases: ['account number', 'bank account'], example1: '', example2: '' },
  { key: 'ifscCode', header: 'IFSC Code', aliases: ['ifsc'], example1: '', example2: '' },
  { key: 'bankBranch', header: 'Bank Branch', aliases: ['branch'], example1: '', example2: '' },
  { key: 'upiId', header: 'UPI ID', aliases: ['upi'], example1: '', example2: '' },
  { key: 'aadharNumber', header: 'Aadhar Number', aliases: ['aadhaar', 'aadhar'], example1: '', example2: '' },
  { key: 'panNumber', header: 'PAN Number', aliases: ['pan'], example1: '', example2: '' },
  { key: 'grossSalary', header: 'Gross Salary', aliases: ['gross', 'monthly gross', 'ctc monthly'], example1: '', example2: '' },
  { key: 'basicSalary', header: 'Basic Salary', aliases: ['basic'], example1: '', example2: '' },
  { key: 'hra', header: 'HRA', aliases: ['house rent allowance'], example1: '', example2: '' },
  { key: 'otherAllowances', header: 'Other / Special Allowances', aliases: ['other allowances', 'special allowance','da','dearness allowance','da other allowances'], example1: '', example2: '' },
  { key: 'pfEnabled', header: 'PF Applicable (Yes/No)', aliases: ['pf applicable', 'pf enabled', 'pf opted', 'pf inclusion','pf opt in','provident fund applicable'], example1: '', example2: '' },
  { key: 'employeePf', header: 'Employee PF', aliases: ['pf', 'emp pf'], example1: '', example2: '' },
  { key: 'employerPf', header: 'Employer PF', aliases: ['empr pf'], example1: '', example2: '' },
  { key: 'tds', header: 'TDS', aliases: ['income tax'], example1: '', example2: '' },
  { key: 'pt', header: 'PT', aliases: ['professional tax'], example1: '', example2: '' },
  { key: 'workingDays', header: 'Working Days', aliases: ['total days'], example1: '', example2: '' },
  { key: 'insuranceProvider', header: 'Insurance Provider', aliases: ['insurer'], example1: '', example2: '' },
  { key: 'insurancePolicyNumber', header: 'Insurance Policy Number', aliases: ['policy number'], example1: '', example2: '' },
  { key: 'insuranceMemberId', header: 'Insurance Member ID', aliases: ['member id'], example1: '', example2: '' },
  { key: 'linkedin', header: 'LinkedIn', aliases: [], example1: '', example2: '' },
  { key: 'instagram', header: 'Instagram', aliases: [], example1: '', example2: '' },
  { key: 'shirtSize', header: 'T-Shirt Size', aliases: ['shirt size'], example1: '', example2: '' },
  { key: 'languagesKnown', header: 'Languages Known', aliases: ['languages'], example1: '', example2: '' },
];

export interface BulkImportRowData {
  squadId: string;
  entity: EntityName;
  department: DepartmentName;
  designation: string;
  employmentType: EmploymentType;
  poc: string;
  firstName: string;
  lastName: string;
  nickname: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: Gender;
  maritalStatus: MaritalStatus;
  bloodGroup: BloodGroup;
  email: string;
  companyEmail: string;
  phone: string;
  altPhone: string;
  whatsapp: string;
  emergencyContactName: string;
  emergencyPhone: string;
  permanentAddress: string;
  currentAddress: string;
  qualification: string;
  joiningDate: string;
  previousCompany: string;
  previousCtc: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankBranch: string;
  upiId: string;
  aadharNumber: string;
  panNumber: string;
  grossSalary: number;
  basicSalary: number;
  hra: number;
  otherAllowances: number;
  employeePf: number;
  employerPf: number;
  pfEnabled?: boolean;
  pfManual?: boolean;
  ptManual?: boolean;
  tds: number;
  pt: number;
  workingDays: number;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insuranceMemberId: string;
  linkedin: string;
  instagram: string;
  shirtSize: ShirtSize;
  languagesKnown: string;
}

export interface StagedImportRow {
  id: string;
  rowNumber: number;
  data: BulkImportRowData;
  status: 'pending' | 'sent';
  sentEmployeeId?: string;
  sentSquadId?: string;
  uploadedAt: string;
}

export function buildSampleTemplateCsv(includeExamples: boolean, departments:DepartmentRecord[]=[], entities:{id:string;name:string}[]=[]): string {
  const headerLine = BULK_IMPORT_COLUMNS.map(c=>escapeCsvCell(c.header)).join(',');
  if(!includeExamples)return '\uFEFF'+headerLine;
  const row=(n:number)=>{
    const entity=entities[(n-1)%Math.max(entities.length,1)]?.name||'';
    const example:Record<string,string>={squadId:'DEMO-'+n,entity,department:departmentOptions(departments,entities,entity)[0]||'',designation:'Sample Coordinator',employmentType:'Full-Time',firstName:'Sample',lastName:n===1?'One':'Two',email:'sample'+n+'@example.test',dob:'2000-01-01',joiningDate:'2026-01-01'};
    return BULK_IMPORT_COLUMNS.map(c=>escapeCsvCell(example[c.key]||'')).join(',');
  };
  return '\uFEFF'+headerLine+'\n'+row(1)+'\n'+row(2);
}

/** Unwraps Excel exact-text notation like ="50100234567891" or leading apostrophe text markers */
export function cleanExcelImportedCell(raw: string): string {
  let v = (raw || '').trim();
  const eqQuoted = v.match(/^="([\s\S]*)"$/);
  if (eqQuoted) {
    v = eqQuoted[1].replace(/""/g, '"').trim();
  }
  if (v.startsWith("'") && v.length > 1) {
    v = v.slice(1).trim();
  }
  return v;
}

/** RFC-4180 compliant CSV parser with BOM stripping, Excel text unwrapping, and quoted-field support */
export function parseCsvMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cleanExcelImportedCell(field));
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cleanExcelImportedCell(field));
      field = '';
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
    } else if (ch === '\n') {
      row.push(cleanExcelImportedCell(field));
      field = '';
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  row.push(cleanExcelImportedCell(field));
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeImportDate(raw: string): string {
  const v = cleanExcelImportedCell(raw);
  if (!v) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  // YYYY/MM/DD
  const ymdSlash = v.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/);
  if (ymdSlash) {
    return `${ymdSlash[1]}-${ymdSlash[2].padStart(2, '0')}-${ymdSlash[3].padStart(2, '0')}`;
  }
  // Excel numeric date serial (e.g., 45658 = 2025-01-01)
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    const serial = Math.floor(Number(v));
    if (serial > 20000 && serial < 70000) {
      const utcMs = Date.UTC(1899, 11, 30) + serial * 86400000;
      const d = new Date(utcMs);
      if (!Number.isNaN(d.getTime())) {
        return d.toISOString().slice(0, 10);
      }
    }
  }
  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmy = v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    // Standard Indian DD/MM/YYYY; fall back to MM/DD/YYYY if second > 12
    const dd = second > 12 ? String(second).padStart(2, '0') : String(first).padStart(2, '0');
    const mm = second > 12 ? String(first).padStart(2, '0') : String(second).padStart(2, '0');
    const yyyy = dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  const parsed = new Date(v);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return v;
}

function parseNumberCell(raw: string, fallback = 0): number {
  const cleaned = cleanExcelImportedCell(raw).replace(/[₹Rs.,\s]/gi, (m) =>
    m === '.' ? '.' : ''
  );
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : fallback;
}

function matchEntity(raw:string,entities:{id:string;name:string}[]):EntityName {
  return entities.find(e=>e.name.toLowerCase()===raw.trim().toLowerCase())?.name||'';
}
function matchDepartment(raw:string,departments:DepartmentRecord[],entities:{id:string;name:string}[],entity:string):DepartmentName{
 return entity?departmentOptions(departments,entities,entity).find(d=>d.toLowerCase()===raw.trim().toLowerCase())||'':'';
}

function matchEmploymentType(raw: string): EmploymentType {
  const lower = (raw || '').trim().toLowerCase();
  const found = EMPLOYMENT_TYPES.find((t) => t.toLowerCase() === lower);
  if (found) return found;
  if (lower.includes('intern')) return 'Intern';
  if (lower.includes('free') || lower.includes('contract')) return 'Freelance';
  return 'Full-Time';
}

function matchGender(raw: string): Gender {
  const l = (raw || '').trim().toLowerCase();
  if (l.startsWith('f')) return 'Female';
  if (l.startsWith('o')) return 'Other';
  return 'Male';
}

function matchMarital(raw: string): MaritalStatus {
  const l = (raw || '').trim().toLowerCase();
  if (l.startsWith('m')) return 'Married';
  if (l.startsWith('o')) return 'Others';
  return 'Single';
}

const VALID_BLOOD: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
function matchBlood(raw: string): BloodGroup {
  const u = (raw || '').trim().toUpperCase() as BloodGroup;
  return VALID_BLOOD.includes(u) ? u : 'O+';
}

const VALID_SHIRTS: ShirtSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
function matchShirt(raw: string): ShirtSize {
  const u = (raw || '').trim().toUpperCase() as ShirtSize;
  return VALID_SHIRTS.includes(u) ? u : 'M';
}

export function parseCsvToStagedRows(
  rawText: string,
  defaultWorkingDays = 30, departments:DepartmentRecord[]=[], entities:{id:string;name:string}[]=[], defaults?:Partial<PayrollPolicy>
): { rows: StagedImportRow[]; error?: string } {
  const matrix = parseCsvMatrix(rawText);
  if (matrix.length < 2) {
    return {
      rows: [],
      error: 'The uploaded CSV must include a header row and at least one employee row.',
    };
  }

  const rawHeaders = matrix[0].map(normalizeHeader);
  const colIndexByKey: Record<string, number> = {};

  for (const col of BULK_IMPORT_COLUMNS) {
    const candidates = [
      normalizeHeader(col.header),
      normalizeHeader(col.key),
      ...col.aliases.map(normalizeHeader),
    ];
    const idx = rawHeaders.findIndex((h) => candidates.includes(h));
    if (idx !== -1) colIndexByKey[col.key] = idx;
  }

  if (
    colIndexByKey.firstName === undefined &&
    colIndexByKey.email === undefined &&
    colIndexByKey.phone === undefined
  ) {
    return {
      rows: [],
      error:
        'Could not recognize column headers. Download the sample template and keep the header row intact.',
    };
  }

  const now = new Date().toISOString();
  const staged: StagedImportRow[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    const get = (key: string): string => {
      const idx = colIndexByKey[key];
      return idx !== undefined ? (r[idx] || '').trim() : '';
    };

    const rawFirst = get('firstName');
    const rawLast = get('lastName');
    const optional=(key:string)=>get(key)===''?undefined:parseNumberCell(get(key),0);
    const salary=importedEarnings(optional('grossSalary'),optional('basicSalary'),optional('hra'),optional('otherAllowances'),defaults);
    const contribution=importedPf({...salary,employeePf:0,employerPf:0},parsePfChoice(get('pfEnabled')),optional('employeePf'),optional('employerPf'),defaults);
    const phone = get('phone');
    const entity=matchEntity(get('entity'),entities);
    const data: BulkImportRowData = {
      squadId: get('squadId').toUpperCase(),
      entity,
      department: matchDepartment(get('department'),departments,entities,entity),
      designation: get('designation'),
      employmentType: matchEmploymentType(get('employmentType')),
      poc: get('poc'),
      firstName: rawFirst,
      lastName: rawLast,
      nickname: get('nickname') || rawFirst,
      fatherName: get('fatherName'),
      motherName: get('motherName'),
      dob: normalizeImportDate(get('dob')),
      gender: matchGender(get('gender')),
      maritalStatus: matchMarital(get('maritalStatus')),
      bloodGroup: matchBlood(get('bloodGroup')),
      email: get('email'),
      companyEmail: get('companyEmail'),
      phone,
      altPhone: get('altPhone'),
      whatsapp: get('whatsapp') || phone,
      emergencyContactName: get('emergencyContactName'),
      emergencyPhone: get('emergencyPhone'),
      permanentAddress: get('permanentAddress'),
      currentAddress: get('currentAddress') || get('permanentAddress'),
      qualification: get('qualification'),
      joiningDate: normalizeImportDate(get('joiningDate')),
      previousCompany: get('previousCompany'),
      previousCtc: get('previousCtc'),
      accountHolderName: get('accountHolderName') || `${rawFirst} ${rawLast}`.trim(),
      accountNumber: get('accountNumber'),
      ifscCode: get('ifscCode').toUpperCase(),
      bankBranch: get('bankBranch'),
      upiId: get('upiId'),
      aadharNumber: get('aadharNumber'),
      panNumber: get('panNumber').toUpperCase(),
      ...contribution,
      tds: parseNumberCell(get('tds'), 0),
      pt: parseNumberCell(get('pt'),defaultPt(salary.grossSalary,defaults)),
      ptManual: get('pt')!=='' ,
      workingDays: Math.max(1, Math.min(31, parseNumberCell(get('workingDays'), defaultWorkingDays))),
      insuranceProvider: get('insuranceProvider'),
      insurancePolicyNumber: get('insurancePolicyNumber'),
      insuranceMemberId: get('insuranceMemberId'),
      linkedin: get('linkedin'),
      instagram: get('instagram'),
      shirtSize: matchShirt(get('shirtSize')),
      languagesKnown: get('languagesKnown'),
    };

    staged.push({
      id: `imp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      rowNumber: i + 1,
      data,
      status: 'pending',
      uploadedAt: now,
    });
  }

  return { rows: staged };
}

export function validateImportRow(row: BulkImportRowData): string[] {
  const issues: string[] = [];
  if (!row.firstName.trim()) issues.push('First Name is required');
  if (!row.designation.trim()) issues.push('Designation is required');
  if (!row.email.trim()) {
    issues.push('Personal Email is required');
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email.trim())) {
    issues.push('Email format looks invalid');
  }
  if (!row.phone.trim()) issues.push('Phone Number is required');
  if (!row.dob || !/^\d{4}-\d{2}-\d{2}$/.test(row.dob)) {
    issues.push('DOB should be YYYY-MM-DD');
  }
  if (!row.joiningDate || !/^\d{4}-\d{2}-\d{2}$/.test(row.joiningDate)) {
    issues.push('Joining Date should be YYYY-MM-DD');
  }
  return issues;
}

const AVATAR_COLORS = ['#0b57d0', '#188038', '#9334e6', '#d93025', '#e37400', '#007b83'];

export function buildActiveEmployeeFromImport(
  row: BulkImportRowData,
  assignedSquadId: string,
  entryChecklistTemplate: string[],
  actor: string
): Employee {
  const now = new Date().toISOString();
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const coverUrl = COVER_IMAGES[Math.floor(Math.random() * COVER_IMAGES.length)];

  return {
    id: `emp-imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    squadId: assignedSquadId,
    entity: row.entity,
    department: row.department,
    designation: row.designation.trim(),
    employmentType: row.employmentType,
    status: 'Active',
    poc: row.poc.trim() || undefined,
    dpColor: color,
    coverUrl,

    firstName: row.firstName.trim(),
    lastName: row.lastName.trim(),
    nickname: row.nickname.trim() || row.firstName.trim(),
    fatherName: row.fatherName.trim(),
    motherName: row.motherName.trim(),
    dob: row.dob,
    gender: row.gender,
    maritalStatus: row.maritalStatus,
    bloodGroup: row.bloodGroup,

    email: row.email.trim(),
    companyEmail: row.companyEmail.trim() || undefined,
    phone: row.phone.trim(),
    altPhone: row.altPhone.trim(),
    whatsapp: row.whatsapp.trim() || row.phone.trim(),
    emergencyContactName: row.emergencyContactName.trim(),
    emergencyPhone: row.emergencyPhone.trim(),
    permanentAddress: row.permanentAddress.trim(),
    currentAddress: row.currentAddress.trim() || row.permanentAddress.trim(),

    qualification: row.qualification.trim(),
    joiningDate: row.joiningDate,
    previousCompany: row.previousCompany.trim(),
    previousCtc: row.previousCtc.trim(),

    accountHolderName:
      row.accountHolderName.trim() || `${row.firstName} ${row.lastName}`.trim(),
    accountNumber: row.accountNumber.trim(),
    ifscCode: row.ifscCode.trim().toUpperCase(),
    bankBranch: row.bankBranch.trim(),
    upiId: row.upiId.trim(),
    aadharNumber: row.aadharNumber.trim(),
    panNumber: row.panNumber.trim().toUpperCase(),

    linkedin: row.linkedin.trim(),
    facebook: '',
    instagram: row.instagram.trim(),
    twitter: '',
    otherSocial: '',
    hobbies: '',
    languagesKnown: row.languagesKnown.trim(),
    shirtSize: row.shirtSize,
    careerGoal: '',
    openBoxNote: '',

    documents: [],
    salaryConfig: {
      grossSalary: Math.max(0, row.grossSalary),
      basicSalary: Math.max(0, row.basicSalary),
      hra: Math.max(0, row.hra),
      otherAllowances: Math.max(0, row.otherAllowances),
      employeePf: isPfEnabled(row) ? Math.max(0,row.employeePf) : 0,
      employerPf: isPfEnabled(row) ? Math.max(0,row.employerPf) : 0,
      ...(row.pfEnabled!==undefined?{pfEnabled:row.pfEnabled}:{}),
      ...(row.pfManual!==undefined?{pfManual:row.pfManual}:{}),
      tds: Math.max(0, row.tds),
      pt: Math.max(0, row.pt),
      ...(row.ptManual!==undefined?{ptManual:row.ptManual}:{}),
      workingDays: Math.max(1, Math.min(31, row.workingDays || 30)),
      lopDays: 0,
    },
    salaryAdvances: [],
    payslips: [],
    insurance: {
      provider: row.insuranceProvider.trim(),
      policyNumber: row.insurancePolicyNumber.trim(),
      memberId: row.insuranceMemberId.trim(),
      planType: '',
      sumInsured: 0,
      validFrom: '',
      validTill: '',
      tpaContact: '',
    },
    activityLogs: [
      {
        id: makeLogId(),
        timestamp: now,
        actor,
        action: 'Imported to Active Squad',
        section: 'Settings / Bulk Import',
        details: `Verified and published via Bulk Import as ${assignedSquadId} (${row.entity} · ${row.department}).`,
      },
    ],
    notes: [],
    salaryRevisions: [],
    designationRevisions: [],
    assets: [],
    entryChecklist: entryChecklistTemplate.map((label, idx) => ({
      id: `ent-${assignedSquadId}-${idx}`,
      label,
      completed: false,
    })),
    exitChecklist: [],
  };
}
