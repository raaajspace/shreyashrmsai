import {NumberInput} from './NumberInput';
import { useEffect, useMemo, useState, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Landmark,
  LogOut,
  MessageSquareText,
  Plus,
  Printer,
  ReceiptIndianRupee,
  ShieldCheck,
  Trash2,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import type {
  Employee,
  EmployeeRequestRecord,
  EmployeeRequestTeam,
  EntityRecord,
  LeaveType,
  PayslipRecord,
  ReimbursementBill,
  ReimbursementRecord,
  ReimbursementType,
} from '../types/employee';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import {getEmployeeWorkspace,mutateEmployeeWorkspace,type PortalData} from '../utils/employeePortalApi';
import { formatDate, getFullName, readFileAsDataUrl } from '../utils/hrms';
import { PayslipDocument } from './PayslipDocument';
import { printSinglePayslip } from '../utils/printPayslip';
import { BrandMark } from './BrandMark';
import { EmployeeInsurance } from './EmployeeInsurance';
import {
  ACCEPTED_BILL_EXTENSIONS,
  LEAVE_TYPES,
  REIMBURSEMENT_TYPES,
  REQUEST_TEAMS,
  computeInclusiveLeaveDays,
  formatDateTimeReadable,
  formatFileSize,
  readFilesAsReimbursementBills,
} from '../utils/reimbursementsAndRequests';

interface EmployeePortalProps {
  employeeId: string;
  onSignOut: () => void;
}

type PortalTab =
  | 'profile'
  | 'documents'
  | 'payslips'
  | 'insurance'
  | 'bank'
  | 'reimbursements'
  | 'leave'
  | 'requests';

function defaultDateTimeLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function EmployeePortal({employeeId,onSignOut}:EmployeePortalProps){
  const [data,setData]=useState<PortalData|null>(null);
  const [error,setError]=useState('');
  const [revoked,setRevoked]=useState(false);
  const busy=useRef(false);
  const apply=(value:PortalData)=>setData(old=>!old||value.updatedAt>=old.updatedAt?value:old);
  useEffect(()=>{
    const c=new AbortController();
    const refresh=async()=>{if(busy.current)return;try{const v=await getEmployeeWorkspace(c.signal);if(!c.signal.aborted){apply(v);setError('');}}catch(e){if(!c.signal.aborted){setError((e as Error).message);if((e as any).status===401){setRevoked(true);setData(null);}}}};
    void refresh();const timer=window.setInterval(refresh,5000);window.addEventListener('focus',refresh);
    return()=>{c.abort();clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[employeeId]);
  const mutate=async(body:unknown)=>{
    if(busy.current)throw Error('Another request is saving. Please wait.');
    busy.current=true;try{apply(await mutateEmployeeWorkspace(body));setError('');}catch(e){if((e as any).status===401){setRevoked(true);setData(null);}throw e;}finally{busy.current=false;}
  };
  if(!data||revoked)return <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#f4f4f4] p-6"><BrandMark variant="squad" size={68}/><p role="status">{error||'Loading your employee records…'}</p><button onClick={onSignOut} className="rounded-full border px-5 py-2">Back to sign in</button></main>;
  return <>{error&&<p role="alert" className="bg-[#fff4e5] p-3 text-center text-sm">{error} — showing last confirmed data.</p>}<EmployeePortalBody employeeId={employeeId} data={data} mutate={mutate} onSignOut={onSignOut}/></>;
}
function EmployeePortalBody({employeeId,onSignOut,data,mutate}:EmployeePortalProps&{data:PortalData;mutate:(body:unknown)=>Promise<void>}) {
  const employees=[data.employee],entities=data.entities,reimbursements=data.reimbursements,requests=data.employeeRequests;
  const [tab, setTab] = useState<PortalTab>('profile');
  const [toast, setToast] = useState('');
  const [previewPayslip, setPreviewPayslip] = useState<PayslipRecord | null>(null);

  const employee = useMemo(
    () => employees.find((e) => e.id === employeeId) || null,
    [employees, employeeId]
  );

  const employeeEntity = useMemo(() => {
    if (!employee) return null;
    return (
      entities.find((ent) => ent.name.toLowerCase() === employee.entity.toLowerCase()) || null
    );
  }, [entities, employee]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  // Profile contact edit state
  const [phoneInput, setPhoneInput] = useState(employee?.phone || '');
  const [addressInput, setAddressInput] = useState(employee?.currentAddress || '');
  const [emergencyNameInput, setEmergencyNameInput] = useState(
    employee?.emergencyContactName || ''
  );
  const [emergencyPhoneInput, setEmergencyPhoneInput] = useState(
    employee?.emergencyPhone || ''
  );

  useEffect(() => {
    if (!employee) return;
    setPhoneInput(employee.phone || '');
    setAddressInput(employee.currentAddress || '');
    setEmergencyNameInput(employee.emergencyContactName || '');
    setEmergencyPhoneInput(employee.emergencyPhone || '');
  }, [employee?.id]);

  // Bank update request state
  const [bankHolder, setBankHolder] = useState(employee?.accountHolderName || '');
  const [bankNumber, setBankNumber] = useState(employee?.accountNumber || '');
  const [bankIfsc, setBankIfsc] = useState(employee?.ifscCode || '');
  const [bankBranch, setBankBranch] = useState(employee?.bankBranch || '');
  const [bankUpi, setBankUpi] = useState(employee?.upiId || '');
  const [bankReason, setBankReason] = useState('');

  // Reimbursement form state
  const [reimbModalOpen, setReimbModalOpen] = useState(false);
  const [reimbType, setReimbType] = useState<ReimbursementType>('Travel');
  const [reimbAmount, setReimbAmount] = useState('');
  const [reimbEvent, setReimbEvent] = useState('');
  const [reimbDateTime, setReimbDateTime] = useState(defaultDateTimeLocal());
  const [reimbApprovedBy, setReimbApprovedBy] = useState('');
  const [reimbDesc, setReimbDesc] = useState('');
  const [reimbBills, setReimbBills] = useState<ReimbursementBill[]>([]);
  const [reimbError, setReimbError] = useState('');
  const [reimbStatusFilter, setReimbStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');

  // Leave form state
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual Leave');
  const [leaveFrom, setLeaveFrom] = useState('');
  const [leaveTo, setLeaveTo] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  // General request state
  const [reqTeam, setReqTeam] = useState<EmployeeRequestTeam>('HR');
  const [reqSubject, setReqSubject] = useState('');
  const [reqMessage, setReqMessage] = useState('');

  if (!employee) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] p-6">
        <div className="max-w-sm rounded-[24px] border border-black/10 bg-white p-8 text-center">
          <p className="font-display text-[18px] font-medium text-black">
            Portal session expired
          </p>
          <p className="mt-2 text-[13.5px] text-neutral-600">
            Please sign in again using your Employee Portal credentials.
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="mt-5 h-10 rounded-full bg-[#050505] px-6 text-[14px] font-medium text-white hover:bg-neutral-800"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  const myPayslips = employee.payslips.filter((p) => p.status !== 'Reversed');
  const myReimbursements = reimbursements
    .filter((r) => r.employeeId === employee.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const visibleReimbursements =
    reimbStatusFilter === 'All'
      ? myReimbursements
      : myReimbursements.filter((r) => r.status === reimbStatusFilter);

  const myRequests = requests
    .filter((r) => r.employeeId === employee.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const myBankRequests = myRequests.filter((r) => r.requestType === 'bank-update');
  const myLeaveRequests = myRequests.filter((r) => r.requestType === 'leave');
  const myGeneralRequests = myRequests.filter((r) => r.requestType === 'general');
  const hasPendingBankRequest = myBankRequests.some((r) => r.status === 'Pending');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file (JPG, PNG, WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Photo must be 2 MB or smaller.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      await mutate({action:'profile',fields:{dpDataUrl:dataUrl}});
      showToast('Profile photo updated.');
    } catch {
      showToast('Unable to update photo.');
    }
  };

  const handleSaveBasicContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields={phone:phoneInput.trim(),currentAddress:addressInput.trim(),emergencyContactName:emergencyNameInput.trim(),emergencyPhone:emergencyPhoneInput.trim()};
    try{await mutate({action:'profile',fields});showToast('Contact details saved.');}catch(e){showToast((e as Error).message);}
  };

  const handleSubmitBankRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankNumber.trim() || !bankIfsc.trim()) {
      showToast('Account number and IFSC code are required.');
      return;
    }
    const now = new Date().toISOString();
    const nextReq: EmployeeRequestRecord = {
      id: `req-bank-${crypto.randomUUID()}`,
      employeeId: employee.id,
      squadId: employee.squadId,
      employeeName: getFullName(employee),
      entity: employee.entity,
      department: employee.department,
      requestType: 'bank-update',
      targetTeam: 'Accounts',
      subject: 'Bank Account Details Update Request',
      message: bankReason.trim() || 'Requested bank details update via Employee Portal.',
      status: 'Pending',
      currentBankDetails: {
        accountHolderName: employee.accountHolderName || '',
        accountNumber: employee.accountNumber || '',
        ifscCode: employee.ifscCode || '',
        bankBranch: employee.bankBranch || '',
        upiId: employee.upiId || '',
      },
      requestedBankDetails: {
        accountHolderName: bankHolder.trim() || getFullName(employee),
        accountNumber: bankNumber.trim(),
        ifscCode: bankIfsc.trim().toUpperCase(),
        bankBranch: bankBranch.trim(),
        upiId: bankUpi.trim(),
      },
      createdAt: now,
      updatedAt: now,
    };
    try{await mutate({action:'request',record:nextReq});}catch(e){showToast((e as Error).message);return;}
    setBankReason('');
    showToast('Bank update request sent to HR & Finance for approval.');
  };

  const handleBillUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const { bills: added, errors } = await readFilesAsReimbursementBills(files);
    e.target.value = '';
    if (added.length > 0) setReimbBills((prev) => [...prev, ...added]);
    if (errors.length > 0) setReimbError(errors.join(' '));
    else setReimbError('');
  };

  const handleSubmitReimbursement = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(reimbAmount) || 0);
    if (amt <= 0) {
      setReimbError('Enter a valid amount greater than ₹0.');
      return;
    }
    if (!reimbEvent.trim() || !reimbDesc.trim()) {
      setReimbError('Event name and description are required.');
      return;
    }
    const now = new Date().toISOString();
    const item: ReimbursementRecord = {
      id: `reimb-${crypto.randomUUID()}`,
      employeeId: employee.id,
      squadId: employee.squadId,
      employeeName: getFullName(employee),
      entity: employee.entity,
      department: employee.department,
      type: reimbType,
      amount: amt,
      eventName: reimbEvent.trim(),
      expenseDateTime: reimbDateTime,
      approvedBy: reimbApprovedBy.trim(),
      description: reimbDesc.trim(),
      bills: reimbBills,
      status: 'Pending',
      submittedByRole: 'Employee',
      submittedByName: getFullName(employee),
      createdAt: now,
      updatedAt: now,
    };
    try{await mutate({action:'reimbursement',record:item});}catch(e){setReimbError((e as Error).message);return;}
    setReimbModalOpen(false);
    setReimbAmount('');
    setReimbEvent('');
    setReimbApprovedBy('');
    setReimbDesc('');
    setReimbBills([]);
    setReimbError('');
    showToast('Reimbursement sent to HR, Accounts & Managers.');
  };

  const handleDeleteOwnReimbursement = async (id: string) => {
    try{await mutate({action:'delete-reimbursement',id});}catch(e){showToast((e as Error).message);return;}
    showToast('Pending claim deleted.');
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    const days = computeInclusiveLeaveDays(leaveFrom, leaveTo);
    if (days <= 0) {
      showToast('Please select valid From and To dates.');
      return;
    }
    const now = new Date().toISOString();
    const nextReq: EmployeeRequestRecord = {
      id: `req-leave-${crypto.randomUUID()}`,
      employeeId: employee.id,
      squadId: employee.squadId,
      employeeName: getFullName(employee),
      entity: employee.entity,
      department: employee.department,
      requestType: 'leave',
      targetTeam: 'HR',
      subject: `${leaveType} (${days} day${days === 1 ? '' : 's'})`,
      message: leaveReason.trim() || 'Leave application submitted via Employee Portal.',
      status: 'Pending',
      leaveType,
      leaveFromDate: leaveFrom,
      leaveToDate: leaveTo,
      leaveDays: days,
      createdAt: now,
      updatedAt: now,
    };
    try{await mutate({action:'request',record:nextReq});}catch(e){showToast((e as Error).message);return;}
    setLeaveFrom('');
    setLeaveTo('');
    setLeaveReason('');
    showToast('Leave application submitted to HR & Manager.');
  };

  const handleSubmitGeneralRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqSubject.trim() || !reqMessage.trim()) {
      showToast('Please enter a subject and message.');
      return;
    }
    const now = new Date().toISOString();
    const nextReq: EmployeeRequestRecord = {
      id: `req-gen-${crypto.randomUUID()}`,
      employeeId: employee.id,
      squadId: employee.squadId,
      employeeName: getFullName(employee),
      entity: employee.entity,
      department: employee.department,
      requestType: 'general',
      targetTeam: reqTeam,
      subject: reqSubject.trim(),
      message: reqMessage.trim(),
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
    };
    try{await mutate({action:'request',record:nextReq});}catch(e){showToast((e as Error).message);return;}
    setReqSubject('');
    setReqMessage('');
    showToast(`Request sent to ${reqTeam} team.`);
  };

  const tabs: Array<{ id: PortalTab; label: string; icon: typeof UserCircle2 }> = [
    { id: 'profile', label: 'My Profile', icon: UserCircle2 },
    { id: 'documents', label: 'My Documents & Assets', icon: FileText },
    { id: 'payslips', label: 'My Payslips', icon: FileText },
    { id: 'insurance', label: 'My Insurance', icon: ShieldCheck },
    { id: 'bank', label: 'Bank Details', icon: Landmark },
    { id: 'reimbursements', label: 'Reimbursements', icon: ReceiptIndianRupee },
    { id: 'leave', label: 'Leave', icon: CalendarDays },
    { id: 'requests', label: 'Team Requests', icon: MessageSquareText },
  ];

  const initials = `${employee.firstName[0] || ''}${employee.lastName[0] || ''}`.toUpperCase() || 'SM';

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-black">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-black/10 bg-white/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark variant="squad" size={48} />
            <div className="min-w-0">
              <p className="truncate font-display text-[16px] font-semibold text-black">
                Employee Portal
              </p>
              <p className="truncate text-[12px] text-neutral-600">
                {employee.entity} · {employee.squadId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 text-[13px] font-medium text-neutral-700 hover:bg-[#f4f4f4]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Welcome Hero */}
        <section className="relative overflow-hidden rounded-[32px] bg-[#050505] p-5 sm:p-8 print:hidden">
          <div aria-hidden="true" className="pointer-events-none absolute -top-20 right-0 h-64 w-64 rounded-full bg-[#D6155F]/20 blur-3xl"/>
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div
                  className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-[22px] border border-black/10 font-display text-[24px] font-bold text-white"
                  style={{ backgroundColor: employee.dpColor || '#D6155F' }}
                >
                  {isSafeImageOrDocUrl(employee.dpDataUrl) ? (
                    <img
                      src={employee.dpDataUrl}
                      alt={getFullName(employee)}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <label
                  title="Update Profile Photo"
                  className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#050505] text-white shadow-sm hover:bg-neutral-800"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-[#FFD21F]">
                  {employee.squadId} · {employee.employmentType}
                </p>
                <h1 className="break-words font-display text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl">
                  Hola {employee.firstName}!
                </h1>
                <p className="break-words text-[13.5px] text-neutral-300">
                  {employee.designation} · {employee.department}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center sm:min-w-[280px]">
              <div className="rounded-2xl border border-white/10 bg-white/10 px-2 py-3">
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {myPayslips.length}
                </p>
                <p className="text-[11px] text-neutral-300">Payslips</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/10 px-2 py-3">
                <p className="font-display text-2xl font-bold text-[#FFD21F] tabular-nums">
                  {myReimbursements.filter((r) => r.status === 'Pending').length}
                </p>
                <p className="text-[11px] text-neutral-300">Pending Claims</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/10 px-2 py-3">
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {myRequests.filter((r) => r.status === 'Pending').length}
                </p>
                <p className="text-[11px] text-neutral-300">Open Requests</p>
              </div>
            </div>
          </div>

        </section>
        <nav className="flex flex-wrap gap-2 rounded-[24px] border border-black/10 bg-white p-3 print:hidden" aria-label="Portal sections">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  aria-current={active?'page':undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-[13.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#050505] text-white'
                      : 'text-neutral-700 hover:bg-[#f4f4f4]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>

        {/* TAB 1: Profile */}
        {tab === 'profile' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-[24px] border border-black/10 bg-white p-6 space-y-4">
              <h2 className="font-display text-[18px] font-medium text-black">
                Employment Summary
              </h2>
              <dl className="grid grid-cols-1 gap-3 text-[13.5px] sm:grid-cols-2">
                <div>
                  <dt className="text-[12px] text-neutral-600">Full Name</dt>
                  <dd className="font-medium text-black">{getFullName(employee)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-neutral-600">Squad ID</dt>
                  <dd className="font-mono font-medium text-black">{employee.squadId}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-neutral-600">Entity</dt>
                  <dd className="font-medium text-black">{employee.entity}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-neutral-600">Department</dt>
                  <dd className="font-medium text-black">{employee.department}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-neutral-600">Designation</dt>
                  <dd className="font-medium text-black">{employee.designation}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-neutral-600">Joining Date</dt>
                  <dd className="font-medium text-black">{formatDate(employee.joiningDate)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-neutral-600">Official Email</dt>
                  <dd className="font-medium text-black break-all">
                    {employee.companyEmail || employee.email || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-neutral-600">Blood Group</dt>
                  <dd className="font-medium text-black">{employee.bloodGroup || '—'}</dd>
                </div>
              </dl>
            </section>

            <form
              onSubmit={handleSaveBasicContact}
              className="rounded-[24px] border border-black/10 bg-white p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-[18px] font-medium text-black">
                  Update My Contact Info
                </h2>
                <p className="text-[12.5px] text-neutral-600">
                  Updates save immediately. Use the camera icon above to update your photo.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={emergencyNameInput}
                    onChange={(e) => setEmergencyNameInput(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Emergency Phone
                  </label>
                  <input
                    type="tel"
                    value={emergencyPhoneInput}
                    onChange={(e) => setEmergencyPhoneInput(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Current Address
                  </label>
                  <textarea
                    rows={2}
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] px-3 py-2 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="h-9 rounded-full bg-[#050505] px-5 text-[13.5px] font-medium text-white hover:bg-neutral-800"
              >
                Save Contact Info
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: Payslips */}
        {tab === 'documents' && (
          <section className="space-y-5 rounded-2xl border bg-white p-6">
            <h2 className="text-xl font-medium">My Documents</h2>
            {!employee.documents?.length&&<p className="text-sm text-neutral-600">No documents yet.</p>}
            {employee.documents?.map(d=><div key={d.id} className="flex items-center justify-between border-b py-3"><span>{d.name||d.category}</span>{d.fileDataUrl&&/^data:(?:application\/pdf|image\/(?:jpeg|png|webp));base64,/.test(d.fileDataUrl)&&<a download={d.fileName||'document'} href={d.fileDataUrl} className="text-sm text-[#A91347]">Download</a>}</div>)}
            <h2 className="text-xl font-medium">My Assets</h2>
            {!employee.assets?.length&&<p className="text-sm text-neutral-600">No assigned assets.</p>}
            {employee.assets?.map(a=><div key={a.id} className="rounded-xl border p-3"><p className="font-medium">{a.assetName}</p><p className="text-sm text-neutral-600">{a.assetType} · {a.status}</p></div>)}
          </section>
        )}
        {tab === 'insurance' && <EmployeeInsurance employee={employee}/>}
        {tab === 'payslips' && (
          <section className="rounded-[24px] border border-black/10 bg-white p-6">
            <h2 className="font-display text-[19px] font-medium text-black">
              My Payslips
            </h2>
            <p className="mt-0.5 text-[13px] text-neutral-600">
              View, print, or save PDF copies of your monthly payslips with official stamp &amp; signature.
            </p>
            {myPayslips.length === 0 ? (
              <p className="py-12 text-center text-[14px] text-neutral-600">
                No payslips have been issued yet.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#f0f2f5]">
                {myPayslips.map((ps) => (
                  <div
                    key={ps.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-display text-[16px] font-semibold text-black">
                        {ps.month}
                        {ps.isFinalSettlement ? ' · Final Settlement' : ''}
                      </p>
                      <p className="text-[12.5px] text-neutral-600 tabular-nums">
                        Gross ₹{ps.grossSalary.toLocaleString('en-IN')} · Deductions ₹
                        {ps.totalDeductions.toLocaleString('en-IN')} · Status:{' '}
                        <span
                          className={`font-semibold ${
                            ps.status === 'Paid' ? 'text-[#0c6b3a]' : 'text-[#9a6700]'
                          }`}
                        >
                          {ps.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="font-display text-[18px] font-bold text-[#0c6b3a] tabular-nums">
                        ₹{ps.netSalary.toLocaleString('en-IN')}
                      </p>
                      <button
                        type="button"
                        onClick={() => setPreviewPayslip(ps)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#FDE9F0] px-3.5 text-[12.5px] font-medium text-[#A91347] hover:bg-[#F9D7E4]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View / PDF</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Bank Details */}
        {tab === 'bank' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handleSubmitBankRequest}
              className="rounded-[24px] border border-black/10 bg-white p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-[18px] font-medium text-black">
                  Request Bank Details Update
                </h2>
                <p className="text-[12.5px] text-neutral-600">
                  Changes are sent to HR &amp; Finance for verification. Your profile updates only after approval.
                </p>
              </div>
              {hasPendingBankRequest && (
                <div className="rounded-xl border border-[#f6d99a] bg-[#fef7e0] px-3.5 py-2.5 text-[12.5px] text-[#9a6700]">
                  You already have a pending bank update request awaiting Finance/HR approval.
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={bankHolder}
                    onChange={(e) => setBankHolder(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    New Account Number *
                  </label>
                  <input
                    type="text"
                    value={bankNumber}
                    onChange={(e) => setBankNumber(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    IFSC Code *
                  </label>
                  <input
                    type="text"
                    value={bankIfsc}
                    onChange={(e) => setBankIfsc(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 font-mono uppercase text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Bank &amp; Branch
                  </label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    UPI ID
                  </label>
                  <input
                    type="text"
                    value={bankUpi}
                    onChange={(e) => setBankUpi(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Reason / Notes for Finance &amp; HR
                  </label>
                  <textarea
                    rows={2}
                    value={bankReason}
                    onChange={(e) => setBankReason(e.target.value)}
                    placeholder="e.g., Switched salary account to HDFC..."
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] px-3 py-2 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="h-10 rounded-full bg-[#050505] px-5 text-[13.5px] font-medium text-white hover:bg-neutral-800"
              >
                Submit for HR &amp; Finance Approval
              </button>
            </form>

            <section className="rounded-[24px] border border-black/10 bg-white p-6 space-y-4">
              <h2 className="font-display text-[18px] font-medium text-black">
                Current On-File Bank Details
              </h2>
              <dl className="space-y-2 rounded-2xl bg-[#f5f5f5] p-4 text-[13.5px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-600">Account Holder</dt>
                  <dd className="font-medium">{employee.accountHolderName || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-600">Account Number</dt>
                  <dd className="font-mono font-medium">{employee.accountNumber || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-600">IFSC Code</dt>
                  <dd className="font-mono font-medium">{employee.ifscCode || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-600">Branch</dt>
                  <dd className="font-medium">{employee.bankBranch || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-neutral-600">UPI ID</dt>
                  <dd className="font-medium">{employee.upiId || '—'}</dd>
                </div>
              </dl>

              {myBankRequests.length > 0 && (
                <div>
                  <p className="text-[12.5px] font-semibold text-neutral-700">Update History</p>
                  <ul className="mt-2 space-y-2">
                    {myBankRequests.map((r) => (
                      <li
                        key={r.id}
                        className="rounded-xl border border-black/10 p-3 text-[12.5px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-black">
                            {r.requestedBankDetails?.accountNumber} ({r.requestedBankDetails?.ifscCode})
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              r.status === 'Approved'
                                ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                                : r.status === 'Rejected'
                                ? 'bg-[#fce8e6] text-[#b3261e]'
                                : 'bg-[#fef7e0] text-[#9a6700]'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        {r.reviewRemarks && (
                          <p className="mt-1 text-neutral-600">Note: {r.reviewRemarks}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: Reimbursements */}
        {tab === 'reimbursements' && (
          <section className="rounded-[24px] border border-black/10 bg-white p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-[19px] font-medium text-black">
                  My Event Reimbursements
                </h2>
                <p className="text-[13px] text-neutral-600">
                  Submit travel, stay, logistics &amp; event expense bills directly to HR, Accounts &amp; Managers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReimbError('');
                  setReimbModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#050505] px-4 text-[13px] font-medium text-white hover:bg-neutral-800 shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Reimbursement</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReimbStatusFilter(st)}
                  className={`h-8 rounded-full px-3.5 text-[12.5px] font-medium ${
                    reimbStatusFilter === st
                      ? 'bg-[#FDE9F0] text-[#A91347]'
                      : 'text-neutral-700 hover:bg-[#f4f4f4]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {visibleReimbursements.length === 0 ? (
              <p className="py-10 text-center text-[14px] text-neutral-600">
                No reimbursement claims in this category.
              </p>
            ) : (
              <div className="space-y-3">
                {visibleReimbursements.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col gap-3 rounded-2xl border border-black/10 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            r.status === 'Approved'
                              ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                              : r.status === 'Rejected'
                              ? 'bg-[#fce8e6] text-[#b3261e]'
                              : 'bg-[#fef7e0] text-[#9a6700]'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="text-[12.5px] font-semibold text-[#A91347]">{r.type}</span>
                        <span className="text-[12.5px] text-black">{r.eventName}</span>
                      </div>
                      <p className="text-[13px] text-[#3c4043]">{r.description}</p>
                      <p className="text-[12px] text-neutral-600">
                        {formatDateTimeReadable(r.expenseDateTime)} · {r.bills.length} bill
                        {r.bills.length === 1 ? '' : 's'} attached
                        {r.reviewRemarks ? ` · Remark: ${r.reviewRemarks}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <p className="font-display text-[20px] font-bold text-black tabular-nums">
                        ₹{r.amount.toLocaleString('en-IN')}
                      </p>
                      {r.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteOwnReimbursement(r.id)}
                          aria-label="Delete claim"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-700 hover:bg-[#fce8e6] hover:text-[#b3261e]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 5: Leave */}
        {tab === 'leave' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handleSubmitLeave}
              className="rounded-[24px] border border-black/10 bg-white p-6 space-y-4"
            >
              <h2 className="font-display text-[18px] font-medium text-black">
                Apply for Leave
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Leave Type
                  </label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  >
                    {LEAVE_TYPES.map((lt) => (
                      <option key={lt} value={lt}>
                        {lt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    From Date *
                  </label>
                  <input
                    type="date"
                    value={leaveFrom}
                    onChange={(e) => setLeaveFrom(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    To Date *
                  </label>
                  <input
                    type="date"
                    value={leaveTo}
                    onChange={(e) => setLeaveTo(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Reason / Handover Notes
                  </label>
                  <textarea
                    rows={3}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Reason for leave and who covers your event duties..."
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] px-3 py-2 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
              </div>
              {leaveFrom && leaveTo && computeInclusiveLeaveDays(leaveFrom, leaveTo) > 0 && (
                <p className="text-[12.5px] font-medium text-[#A91347] tabular-nums">
                  Total Duration: {computeInclusiveLeaveDays(leaveFrom, leaveTo)} day(s)
                </p>
              )}
              <button
                type="submit"
                className="h-10 rounded-full bg-[#050505] px-5 text-[13.5px] font-medium text-white hover:bg-neutral-800"
              >
                Submit Leave Application
              </button>
            </form>

            <section className="rounded-[24px] border border-black/10 bg-white p-6 space-y-3">
              <h2 className="font-display text-[18px] font-medium text-black">
                My Leave History
              </h2>
              {myLeaveRequests.length === 0 ? (
                <p className="py-10 text-center text-[13.5px] text-neutral-600">
                  No leave applications yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myLeaveRequests.map((lr) => (
                    <div key={lr.id} className="rounded-xl border border-black/10 p-3.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-black">{lr.leaveType}</span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            lr.status === 'Approved'
                              ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                              : lr.status === 'Rejected'
                              ? 'bg-[#fce8e6] text-[#b3261e]'
                              : 'bg-[#fef7e0] text-[#9a6700]'
                          }`}
                        >
                          {lr.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-neutral-600">
                        {formatDate(lr.leaveFromDate || '')} → {formatDate(lr.leaveToDate || '')} (
                        {lr.leaveDays || 1} day{(lr.leaveDays || 1) === 1 ? '' : 's'})
                      </p>
                      <p className="mt-1 text-[#3c4043]">{lr.message}</p>
                      {lr.reviewRemarks && (
                        <p className="mt-1 text-[12px] text-[#A91347]">HR Note: {lr.reviewRemarks}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 6: General Team Requests */}
        {tab === 'requests' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handleSubmitGeneralRequest}
              className="rounded-[24px] border border-black/10 bg-white p-6 space-y-4"
            >
              <h2 className="font-display text-[18px] font-medium text-black">
                Send Request to Team
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Send To Team
                  </label>
                  <select
                    value={reqTeam}
                    onChange={(e) => setReqTeam(e.target.value as EmployeeRequestTeam)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  >
                    {REQUEST_TEAMS.map((t) => (
                      <option key={t} value={t}>
                        {t} Team
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Subject *
                  </label>
                  <input
                    type="text"
                    value={reqSubject}
                    onChange={(e) => setReqSubject(e.target.value)}
                    placeholder="e.g., Experience letter copy / Laptop repair / Salary query"
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">
                    Message *
                  </label>
                  <textarea
                    rows={4}
                    value={reqMessage}
                    onChange={(e) => setReqMessage(e.target.value)}
                    placeholder="Provide details so the team can respond quickly..."
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] px-3 py-2 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="h-10 rounded-full bg-[#050505] px-5 text-[13.5px] font-medium text-white hover:bg-neutral-800"
              >
                Send Request
              </button>
            </form>

            <section className="rounded-[24px] border border-black/10 bg-white p-6 space-y-3">
              <h2 className="font-display text-[18px] font-medium text-black">
                My Sent Requests
              </h2>
              {myGeneralRequests.length === 0 ? (
                <p className="py-10 text-center text-[13.5px] text-neutral-600">
                  No requests submitted yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myGeneralRequests.map((gr) => (
                    <div key={gr.id} className="rounded-xl border border-black/10 p-3.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-black">{gr.subject}</span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            gr.status === 'Approved'
                              ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                              : gr.status === 'Rejected'
                              ? 'bg-[#fce8e6] text-[#b3261e]'
                              : 'bg-[#fef7e0] text-[#9a6700]'
                          }`}
                        >
                          {gr.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-neutral-600">
                        To {gr.targetTeam} · {formatDateTimeReadable(gr.createdAt)}
                      </p>
                      <p className="mt-1 text-[#3c4043]">{gr.message}</p>
                      {gr.reviewRemarks && (
                        <p className="mt-1 text-[12px] text-[#A91347]">
                          Reply ({gr.reviewedBy}): {gr.reviewRemarks}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Add Reimbursement Modal */}
      <AnimatePresence>
        {reimbModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReimbModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/35"
            />
            <motion.form
              onSubmit={handleSubmitReimbursement}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[19px] font-medium text-black">
                  Submit Reimbursement Claim
                </h2>
                <button
                  type="button"
                  onClick={() => setReimbModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#f4f4f4]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">Type *</label>
                  <select
                    value={reimbType}
                    onChange={(e) => setReimbType(e.target.value as ReimbursementType)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  >
                    {REIMBURSEMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">Amount (₹) *</label>
                  <NumberInput
                    min={1}
                    value={reimbAmount}
                    onChange={(e) => setReimbAmount(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] tabular-nums outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">Event *</label>
                  <input
                    type="text"
                    value={reimbEvent}
                    onChange={(e) => setReimbEvent(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-neutral-700">Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    value={reimbDateTime}
                    onChange={(e) => setReimbDateTime(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-neutral-700">Approved By</label>
                  <input
                    type="text"
                    value={reimbApprovedBy}
                    onChange={(e) => setReimbApprovedBy(e.target.value)}
                    placeholder="Manager / Event Head name"
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-neutral-700">Description *</label>
                  <textarea
                    rows={3}
                    value={reimbDesc}
                    onChange={(e) => setReimbDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] px-3 py-2 text-[14px] outline-none focus:border-[#D6155F]"
                  />
                </div>
                <div className="sm:col-span-2 rounded-2xl border border-dashed border-[#cfd6df] bg-[#f5f5f5] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12.5px] font-medium text-black">
                      Attach Bills (Multiple files, PDF/Image/Doc/Excel)
                    </span>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#E8C4D0] bg-white px-3 text-[12px] font-medium text-[#A91347] hover:bg-[#FDE9F0]">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload Bills</span>
                      <input
                        type="file"
                        multiple
                        accept={ACCEPTED_BILL_EXTENSIONS}
                        onChange={handleBillUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  {reimbBills.length > 0 && (
                    <ul className="mt-2.5 space-y-1.5">
                      {reimbBills.map((b) => (
                        <li key={b.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[12px] border border-black/10">
                          <span className="truncate">{b.fileName} ({formatFileSize(b.sizeBytes)})</span>
                          <button
                            type="button"
                            onClick={() => setReimbBills((prev) => prev.filter((x) => x.id !== b.id))}
                            className="text-neutral-600 hover:text-[#b3261e]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {reimbError && <p className="mt-3 text-[12.5px] font-medium text-[#b3261e]">{reimbError}</p>}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReimbModalOpen(false)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-neutral-700 hover:bg-[#f4f4f4]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#050505] px-5 text-[13.5px] font-medium text-white hover:bg-neutral-800"
                >
                  Submit Claim
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Payslip Preview / Print Modal */}
      <AnimatePresence>
        {previewPayslip && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewPayslip(null)}
              className="fixed inset-0 bg-[#1f1f1f]/45 print:hidden"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[24px] bg-white p-4 sm:p-6 shadow-[0_16px_48px_rgba(31,31,31,0.22)] print:max-h-none print:rounded-none print:p-0 print:shadow-none"
            >
              <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
                <h2 className="font-display text-[17px] font-medium text-black">
                  Payslip — {previewPayslip.month}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => printSinglePayslip()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#050505] px-3.5 text-[12.5px] font-medium text-white hover:bg-neutral-800"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Print / Save PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewPayslip(null)}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#f4f4f4]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <PayslipDocument
                payslip={previewPayslip}
                employee={employee}
                entity={employeeEntity}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#1f1f1f] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg print:hidden"
          >
            <CheckCircle2 className="h-4 w-4 text-[#81c995]" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
