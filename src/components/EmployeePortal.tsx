import {EmployeeEngagement,EngagementShortcuts,engagementLinks,useEmployeeEngagement,ENGAGEMENT_TABS} from './EmployeeEngagement';
import {NotificationDeck} from './NotificationDeck';
import {portalLink,readPortalLink,type LinkedTab} from '../utils/squadLinks';
import {SquadNav,SquadExperience,SquadPopups,useSquad,type ExperienceTab} from './SquadExperience';
import './squad.css';
import {SquadHeader,useAnnouncementBadge} from './SquadHeader';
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

type PortalTab = ExperienceTab
  | 'profile'
  | 'documents'
  | 'payslips'
  | 'insurance'
  | 'bank'
  | 'reimbursements'
  | 'leave'
  | 'requests'
  | 'rewards' | 'speak-up' | 'dna' | 'careers';

function defaultDateTimeLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function EmployeePortal({employeeId,onSignOut}:EmployeePortalProps){
  const [data,setData]=useState<PortalData|null>(null);
  const [error,setError]=useState('');
  const [revoked,setRevoked]=useState(false),[attempt,setAttempt]=useState(0);
  const busy=useRef(false);
  const apply=(value:PortalData)=>setData(old=>!old||value.updatedAt>old.updatedAt?value:old);
  useEffect(()=>{
    const c=new AbortController();
    let refreshing=false;const refresh=async()=>{if(busy.current||refreshing||document.hidden)return;refreshing=true;try{const v=await getEmployeeWorkspace(c.signal);if(!c.signal.aborted&&!busy.current){apply(v);setError('');}}catch(e){if(!c.signal.aborted){setError((e as Error).message);if((e as any).status===401){setRevoked(true);setData(null);}}}finally{refreshing=false;}};
    void refresh();const timer=window.setInterval(refresh,10000);document.addEventListener('visibilitychange',refresh);window.addEventListener('focus',refresh);window.addEventListener('online',refresh);
    return()=>{c.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);};
  },[employeeId,attempt]);
  const mutate=async(body:unknown)=>{
    if(busy.current)throw Error('Another request is saving. Please wait.');
    busy.current=true;try{setData(await mutateEmployeeWorkspace(body));setError('');}catch(e){if((e as any).status===401){setRevoked(true);setData(null);}throw e;}finally{busy.current=false;}
  };
  if(!data||revoked)return <main className="squad-shell squad-hr-theme flex min-h-screen flex-col items-center justify-center gap-5 p-6"><BrandMark variant="squad" size={68}/><p role="status">{error||'Loading your employee records…'}</p>{error&&!revoked&&<button onClick={()=>{setError('');setAttempt(v=>v+1)}} className="rounded-full squad-hr-primary px-5 py-2">Retry</button>}<button onClick={onSignOut} className="rounded-full border px-5 py-2">Back to sign in</button></main>;
  return <>{error&&<p role="alert" className="squad-hr-warning-fill p-3 text-center text-sm">{error} — showing last confirmed data.</p>}<EmployeePortalBody employeeId={employeeId} data={data} mutate={mutate} onSignOut={onSignOut}/></>;
}
function EmployeePortalBody({employeeId,onSignOut,data,mutate}:EmployeePortalProps&{data:PortalData;mutate:(body:unknown)=>Promise<void>}) {
  const employees=[data.employee],entities=data.entities,reimbursements=data.reimbursements,requests=data.employeeRequests;
  const [tab, setTab] = useState<PortalTab>(()=>readPortalLink(location.search).tab);
  const squad=useSquad(employeeId);
  const engagement=useEmployeeEngagement(employeeId);
  const notifications=[...(squad.data?.notifications||squad.data?.announcements||[]),...(engagement.data?.notifications||[]).map((n:any)=>({...n,engagement:true}))].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const unread=notifications.filter(n=>!n.read&&!n.archivedAt).length;
  const [destination,setDestination]=useState(()=>readPortalLink(location.search).target);
  const goTab=(value:PortalTab,target='')=>{
    setDestination(target);
    if(value!==tab||target!==destination){history.pushState(null,'',portalLink(value as LinkedTab,target));setTab(value);window.scrollTo({top:0,behavior:'instant'});}
  };
  useEffect(()=>{const pop=()=>{const link=readPortalLink(location.search);setTab(link.tab);setDestination(link.target);window.scrollTo(0,0)};window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop)},[]);
  useEffect(()=>{if(!destination)return;let frame=0,observer:MutationObserver|undefined;const reveal=()=>{const node=document.getElementById('squad-target-'+destination);if(!node)return false;observer?.disconnect();frame=requestAnimationFrame(()=>{node.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});node.focus({preventScroll:true});});return true;};if(!reveal()){observer=new MutationObserver(reveal);observer.observe(document.querySelector('.squad-main')||document.body,{childList:true,subtree:true});}const timeout=setTimeout(()=>observer?.disconnect(),5000);return()=>{clearTimeout(timeout);cancelAnimationFrame(frame);observer?.disconnect()};},[destination,tab,Boolean(squad.data)]);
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
      <div className="squad-shell squad-hr-theme flex min-h-screen items-center justify-center p-6">
        <div className="max-w-sm rounded-[24px] border squad-hr-border squad-hr-surface p-8 text-center">
          <p className="font-display text-[18px] font-medium squad-hr-text">
            Portal session expired
          </p>
          <p className="mt-2 text-[13.5px] squad-hr-muted">
            Please sign in again using your Employee Portal credentials.
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="mt-5 h-10 rounded-full squad-hr-primary px-6 text-[14px] font-medium text-white squad-hr-primary-hover"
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
    ...engagementLinks.map(l=>({...l,id:l.id as PortalTab})),
  ];

  const initials = `${employee.firstName[0] || ''}${employee.lastName[0] || ''}`.toUpperCase() || 'SM';

  return (
    <div className="squad-shell squad-hr-theme min-h-screen">
      <SquadHeader tab={tab} select={goTab} links={tabs} onSignOut={onSignOut} unread={unread}/>

      <main className={'squad-main mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6'+(tab==='home'?' squad-home-main':'')}>
        {tab==='home'&&<section className="squad-hero print:hidden" aria-label="Your profile">
          <div className="squad-hero-image">{isSafeImageOrDocUrl(employee.dpDataUrl)?<img src={employee.dpDataUrl} alt={getFullName(employee)} fetchPriority="high" decoding="async" className="h-full w-full object-cover"/>:<div className="squad-hero-initials">{initials}</div>}</div>
          <div className="squad-hero-fade" aria-hidden="true"/>
          <label title="Update Profile Photo" className="squad-camera"><Camera size={20}/><input aria-label="Update profile photo" type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoUpload} className="sr-only"/></label>
          <div className="squad-hero-copy"><h1>Hola, {employee.firstName}!</h1><p>{[employee.designation,employee.department].filter(Boolean).join(' · ')}</p></div>
        </section>}
        {tab==='home'&&<EngagementShortcuts state={engagement} select={goTab}/>}
        {(ENGAGEMENT_TABS as readonly string[]).includes(tab)&&<EmployeeEngagement tab={tab} state={engagement} target={destination}/>}
        {tab==='notifications'&&<NotificationDeck notifications={notifications} busy={squad.busy||engagement.busy} historyAction={async(n,action)=>{try{if(n.engagement){await engagement.act({action,id:n.id});return true}return await squad.act({action,id:n.id})}catch{return false}}} mark={async n=>{try{if(n.engagement){await engagement.act({action:'notification-read',id:n.id});return true}return await squad.act({action:'notification-read',id:n.id})}catch{return false}}} open={async n=>{if(n.engagement){goTab(n.route as PortalTab,n.targetId||'');if(!n.read)await engagement.act({action:'notification-read',id:n.id}).catch(()=>{});}else{if(n.route==='announcement'||!n.route){if(n.link)window.open(n.link,'_blank','noopener,noreferrer');else goTab('home',n.targetId||n.id);}else if(['home','directory','feed','profile','documents','payslips','insurance','bank','reimbursements','leave','requests','rewards','speak-up','dna','careers'].includes(n.route))goTab(n.route as PortalTab,n.targetId||'');if(!n.read)await squad.act({action:'notification-read',id:n.id});}}}/>}
        {(['home','directory','feed'] as string[]).includes(tab)?<SquadExperience tab={tab as ExperienceTab} id={employeeId} state={squad} select={goTab} destination={destination} openNotification={async n=>{
          // Navigate immediately; a slow or failed read receipt must not block access.
          if(n.route==='announcement'||!n.route){if(n.link)window.open(n.link,'_blank','noopener,noreferrer');else goTab('home',n.targetId||n.id);}
          else {const allowed=['home','directory','feed','profile','documents','payslips','insurance','bank','reimbursements','leave','requests'];if(allowed.includes(n.route))goTab(n.route as PortalTab,n.targetId||'');}
          if(!n.read&&squad.data?.notifications)await squad.act({action:'notification-read',id:n.id});
        }}/>:tab==='notifications'||(ENGAGEMENT_TABS as readonly string[]).includes(tab)?null:<div className="squad-page-title print:hidden"><h2>{tabs.find(x=>x.id===tab)?.label}</h2></div>}
        {tab==='home'&&<section className="squad-stack print:hidden"><div className="squad-page-title"><h2>Recent HR updates</h2></div>{[...requests.map(r=>({id:r.id,title:r.subject||r.leaveType||'HR request',status:r.status,remarks:r.reviewRemarks||'',date:r.updatedAt||r.createdAt,route:r.requestType==='leave'?'leave':r.requestType==='bank-update'?'bank':'requests'})),...reimbursements.map(r=>({id:r.id,title:r.eventName||'Reimbursement',status:r.status,remarks:r.reviewRemarks||'',date:r.updatedAt||r.createdAt,route:'reimbursements'}))].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5).map(r=><button key={r.id} className="squad-card squad-home-hr-update" onClick={()=>goTab(r.route as PortalTab,r.id)}><div><b>{r.title}</b><small>{r.remarks||'View details'}</small></div><span>{r.status}</span></button>)}{!requests.length&&!reimbursements.length&&<p className="squad-card">No recent HR updates.</p>}</section>}
        {tab==='notifications'&&squad.data?.settings?.version&&<div className="squad-card"><h3>Latest app release · {squad.data.settings.version}</h3><p>{squad.data.settings.notes}</p>{squad.data.settings.url&&<a className="squad-primary" href={squad.data.settings.url} target="_blank" rel="noreferrer">Download update</a>}</div>}
        <SquadNav tab={tab} select={goTab}/>
        <SquadPopups data={squad.data} id={employeeId}/>
        {/* TAB 1: Profile */}
        {tab === 'profile' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-4">
              <h2 className="font-display text-[18px] font-medium squad-hr-text">
                Employment Summary
              </h2>
              <dl className="grid grid-cols-1 gap-3 text-[13.5px] sm:grid-cols-2">
                <div>
                  <dt className="text-[12px] squad-hr-muted">Full Name</dt>
                  <dd className="font-medium squad-hr-text">{getFullName(employee)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] squad-hr-muted">Squad ID</dt>
                  <dd className="font-mono font-medium squad-hr-text">{employee.squadId}</dd>
                </div>
                <div>
                  <dt className="text-[12px] squad-hr-muted">Entity</dt>
                  <dd className="font-medium squad-hr-text">{employee.entity}</dd>
                </div>
                <div>
                  <dt className="text-[12px] squad-hr-muted">Department</dt>
                  <dd className="font-medium squad-hr-text">{employee.department}</dd>
                </div>
                <div>
                  <dt className="text-[12px] squad-hr-muted">Designation</dt>
                  <dd className="font-medium squad-hr-text">{employee.designation}</dd>
                </div>
                <div>
                  <dt className="text-[12px] squad-hr-muted">Joining Date</dt>
                  <dd className="font-medium squad-hr-text">{formatDate(employee.joiningDate)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] squad-hr-muted">Official Email</dt>
                  <dd className="font-medium squad-hr-text break-all">
                    {employee.companyEmail || employee.email || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] squad-hr-muted">Blood Group</dt>
                  <dd className="font-medium squad-hr-text">{employee.bloodGroup || '—'}</dd>
                </div>
              </dl>
            </section>

            <form
              onSubmit={handleSaveBasicContact}
              className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-[18px] font-medium squad-hr-text">
                  Update My Contact Info
                </h2>
                <p className="text-[12.5px] squad-hr-muted">
                  Updates save immediately. Use the camera icon above to update your photo.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={emergencyNameInput}
                    onChange={(e) => setEmergencyNameInput(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Emergency Phone
                  </label>
                  <input
                    type="tel"
                    value={emergencyPhoneInput}
                    onChange={(e) => setEmergencyPhoneInput(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Current Address
                  </label>
                  <textarea
                    rows={2}
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border squad-hr-field px-3 py-2 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="h-9 rounded-full squad-hr-primary px-5 text-[13.5px] font-medium text-white squad-hr-primary-hover"
              >
                Save Contact Info
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: Payslips */}
        {tab === 'documents' && (
          <section className="space-y-5 rounded-2xl border squad-hr-surface p-6">
            <h2 className="text-xl font-medium">My Documents</h2>
            {!employee.documents?.length&&<p className="text-sm squad-hr-muted">No documents yet.</p>}
            {employee.documents?.map(d=><div key={d.id} className="flex items-center justify-between border-b py-3"><span>{d.name||d.category}</span>{d.fileDataUrl&&/^data:(?:application\/pdf|image\/(?:jpeg|png|webp));base64,/.test(d.fileDataUrl)&&<a download={d.fileName||'document'} href={d.fileDataUrl} className="text-sm squad-hr-accent">Download</a>}</div>)}
            <h2 className="text-xl font-medium">My Assets</h2>
            {!employee.assets?.length&&<p className="text-sm squad-hr-muted">No assigned assets.</p>}
            {employee.assets?.map(a=><div key={a.id} className="rounded-xl border p-3"><p className="font-medium">{a.assetName}</p><p className="text-sm squad-hr-muted">{a.assetType} · {a.status}</p></div>)}
          </section>
        )}
        {tab === 'insurance' && <EmployeeInsurance employee={employee}/>}
        {tab === 'payslips' && (
          <section className="rounded-[24px] border squad-hr-border squad-hr-surface p-6">
            <h2 className="font-display text-[19px] font-medium squad-hr-text">
              My Payslips
            </h2>
            <p className="mt-0.5 text-[13px] squad-hr-muted">
              View, print, or save PDF copies of your monthly payslips with official stamp &amp; signature.
            </p>
            {myPayslips.length === 0 ? (
              <p className="py-12 text-center text-[14px] squad-hr-muted">
                No payslips have been issued yet.
              </p>
            ) : (
              <div className="mt-4 divide-y squad-hr-divide">
                {myPayslips.map((ps) => (
                  <div
                    key={ps.id} id={"squad-target-"+ps.id} tabIndex={-1}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-display text-[16px] font-semibold squad-hr-text">
                        {ps.month}
                        {ps.isFinalSettlement ? ' · Final Settlement' : ''}
                      </p>
                      <p className="text-[12.5px] squad-hr-muted tabular-nums">
                        Gross ₹{ps.grossSalary.toLocaleString('en-IN')} · Deductions ₹
                        {ps.totalDeductions.toLocaleString('en-IN')} · Status:{' '}
                        <span
                          className={`font-semibold ${
                            ps.status === 'Paid' ? 'squad-hr-success' : 'squad-hr-warning'
                          }`}
                        >
                          {ps.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="font-display text-[18px] font-bold squad-hr-success tabular-nums">
                        ₹{ps.netSalary.toLocaleString('en-IN')}
                      </p>
                      <button
                        type="button"
                        onClick={() => setPreviewPayslip(ps)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full squad-hr-accent-fill px-3.5 text-[12.5px] font-medium squad-hr-accent squad-hr-hover"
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
              className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-[18px] font-medium squad-hr-text">
                  Request Bank Details Update
                </h2>
                <p className="text-[12.5px] squad-hr-muted">
                  Changes are sent to HR &amp; Finance for verification. Your profile updates only after approval.
                </p>
              </div>
              {hasPendingBankRequest && (
                <div className="rounded-xl border squad-hr-warning-border squad-hr-warning-fill px-3.5 py-2.5 text-[12.5px] squad-hr-warning">
                  You already have a pending bank update request awaiting Finance/HR approval.
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={bankHolder}
                    onChange={(e) => setBankHolder(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    New Account Number *
                  </label>
                  <input
                    type="text"
                    value={bankNumber}
                    onChange={(e) => setBankNumber(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 font-mono text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    IFSC Code *
                  </label>
                  <input
                    type="text"
                    value={bankIfsc}
                    onChange={(e) => setBankIfsc(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 font-mono uppercase text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Bank &amp; Branch
                  </label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    UPI ID
                  </label>
                  <input
                    type="text"
                    value={bankUpi}
                    onChange={(e) => setBankUpi(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Reason / Notes for Finance &amp; HR
                  </label>
                  <textarea
                    rows={2}
                    value={bankReason}
                    onChange={(e) => setBankReason(e.target.value)}
                    placeholder="e.g., Switched salary account to HDFC..."
                    className="mt-1 w-full rounded-xl border squad-hr-field px-3 py-2 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="h-10 rounded-full squad-hr-primary px-5 text-[13.5px] font-medium text-white squad-hr-primary-hover"
              >
                Submit for HR &amp; Finance Approval
              </button>
            </form>

            <section className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-4">
              <h2 className="font-display text-[18px] font-medium squad-hr-text">
                Current On-File Bank Details
              </h2>
              <dl className="space-y-2 rounded-2xl squad-hr-inset p-4 text-[13.5px]">
                <div className="flex justify-between gap-2">
                  <dt className="squad-hr-muted">Account Holder</dt>
                  <dd className="font-medium">{employee.accountHolderName || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="squad-hr-muted">Account Number</dt>
                  <dd className="font-mono font-medium">{employee.accountNumber || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="squad-hr-muted">IFSC Code</dt>
                  <dd className="font-mono font-medium">{employee.ifscCode || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="squad-hr-muted">Branch</dt>
                  <dd className="font-medium">{employee.bankBranch || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="squad-hr-muted">UPI ID</dt>
                  <dd className="font-medium">{employee.upiId || '—'}</dd>
                </div>
              </dl>

              {myBankRequests.length > 0 && (
                <div>
                  <p className="text-[12.5px] font-semibold squad-hr-label">Update History</p>
                  <ul className="mt-2 space-y-2">
                    {myBankRequests.map((r) => (
                      <li
                        key={r.id} id={"squad-target-"+r.id} tabIndex={-1}
                        className="rounded-xl border squad-hr-border p-3 text-[12.5px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono squad-hr-text">
                            {r.requestedBankDetails?.accountNumber} ({r.requestedBankDetails?.ifscCode})
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              r.status === 'Approved'
                                ? 'squad-hr-success-fill squad-hr-success'
                                : r.status === 'Rejected'
                                ? 'squad-hr-danger-fill squad-hr-danger'
                                : 'squad-hr-warning-fill squad-hr-warning'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        {r.reviewRemarks && (
                          <p className="mt-1 squad-hr-muted">Note: {r.reviewRemarks}</p>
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
          <section className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-[19px] font-medium squad-hr-text">
                  My Event Reimbursements
                </h2>
                <p className="text-[13px] squad-hr-muted">
                  Submit travel, stay, logistics &amp; event expense bills directly to HR, Accounts &amp; Managers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReimbError('');
                  setReimbModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full squad-hr-primary px-4 text-[13px] font-medium text-white squad-hr-primary-hover shrink-0"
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
                      ? 'squad-hr-accent-fill squad-hr-accent'
                      : 'squad-hr-label squad-hr-hover'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {visibleReimbursements.length === 0 ? (
              <p className="py-10 text-center text-[14px] squad-hr-muted">
                No reimbursement claims in this category.
              </p>
            ) : (
              <div className="space-y-3">
                {visibleReimbursements.map((r) => (
                  <div
                    key={r.id} id={"squad-target-"+r.id} tabIndex={-1}
                    className="flex flex-col gap-3 rounded-2xl border squad-hr-border p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            r.status === 'Approved'
                              ? 'squad-hr-success-fill squad-hr-success'
                              : r.status === 'Rejected'
                              ? 'squad-hr-danger-fill squad-hr-danger'
                              : 'squad-hr-warning-fill squad-hr-warning'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="text-[12.5px] font-semibold squad-hr-accent">{r.type}</span>
                        <span className="text-[12.5px] squad-hr-text">{r.eventName}</span>
                      </div>
                      <p className="text-[13px] squad-hr-label">{r.description}</p>
                      <p className="text-[12px] squad-hr-muted">
                        {formatDateTimeReadable(r.expenseDateTime)} · {r.bills.length} bill
                        {r.bills.length === 1 ? '' : 's'} attached
                        {r.reviewRemarks ? ` · Remark: ${r.reviewRemarks}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <p className="font-display text-[20px] font-bold squad-hr-text tabular-nums">
                        ₹{r.amount.toLocaleString('en-IN')}
                      </p>
                      {r.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteOwnReimbursement(r.id)}
                          aria-label="Delete claim"
                          className="flex h-8 w-8 items-center justify-center rounded-full squad-hr-label squad-hr-hover hover:text-[#b3261e]"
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
              className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-4"
            >
              <h2 className="font-display text-[18px] font-medium squad-hr-text">
                Apply for Leave
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Leave Type
                  </label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field squad-hr-surface px-3 text-[14px] outline-none squad-hr-focus"
                  >
                    {LEAVE_TYPES.map((lt) => (
                      <option key={lt} value={lt}>
                        {lt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    From Date *
                  </label>
                  <input
                    type="date"
                    value={leaveFrom}
                    onChange={(e) => setLeaveFrom(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    To Date *
                  </label>
                  <input
                    type="date"
                    value={leaveTo}
                    onChange={(e) => setLeaveTo(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Reason / Handover Notes
                  </label>
                  <textarea
                    rows={3}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Reason for leave and who covers your event duties..."
                    className="mt-1 w-full rounded-xl border squad-hr-field px-3 py-2 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
              </div>
              {leaveFrom && leaveTo && computeInclusiveLeaveDays(leaveFrom, leaveTo) > 0 && (
                <p className="text-[12.5px] font-medium squad-hr-accent tabular-nums">
                  Total Duration: {computeInclusiveLeaveDays(leaveFrom, leaveTo)} day(s)
                </p>
              )}
              <button
                type="submit"
                className="h-10 rounded-full squad-hr-primary px-5 text-[13.5px] font-medium text-white squad-hr-primary-hover"
              >
                Submit Leave Application
              </button>
            </form>

            <section className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-3">
              <h2 className="font-display text-[18px] font-medium squad-hr-text">
                My Leave History
              </h2>
              {myLeaveRequests.length === 0 ? (
                <p className="py-10 text-center text-[13.5px] squad-hr-muted">
                  No leave applications yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myLeaveRequests.map((lr) => (
                    <div key={lr.id} id={"squad-target-"+lr.id} tabIndex={-1} className="rounded-xl border squad-hr-border p-3.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold squad-hr-text">{lr.leaveType}</span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            lr.status === 'Approved'
                              ? 'squad-hr-success-fill squad-hr-success'
                              : lr.status === 'Rejected'
                              ? 'squad-hr-danger-fill squad-hr-danger'
                              : 'squad-hr-warning-fill squad-hr-warning'
                          }`}
                        >
                          {lr.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] squad-hr-muted">
                        {formatDate(lr.leaveFromDate || '')} → {formatDate(lr.leaveToDate || '')} (
                        {lr.leaveDays || 1} day{(lr.leaveDays || 1) === 1 ? '' : 's'})
                      </p>
                      <p className="mt-1 squad-hr-label">{lr.message}</p>
                      {lr.reviewRemarks && (
                        <p className="mt-1 text-[12px] squad-hr-accent">HR Note: {lr.reviewRemarks}</p>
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
              className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-4"
            >
              <h2 className="font-display text-[18px] font-medium squad-hr-text">
                Send Request to Team
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Send To Team
                  </label>
                  <select
                    value={reqTeam}
                    onChange={(e) => setReqTeam(e.target.value as EmployeeRequestTeam)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field squad-hr-surface px-3 text-[14px] outline-none squad-hr-focus"
                  >
                    {REQUEST_TEAMS.map((t) => (
                      <option key={t} value={t}>
                        {t} Team
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Subject *
                  </label>
                  <input
                    type="text"
                    value={reqSubject}
                    onChange={(e) => setReqSubject(e.target.value)}
                    placeholder="e.g., Experience letter copy / Laptop repair / Salary query"
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">
                    Message *
                  </label>
                  <textarea
                    rows={4}
                    value={reqMessage}
                    onChange={(e) => setReqMessage(e.target.value)}
                    placeholder="Provide details so the team can respond quickly..."
                    className="mt-1 w-full rounded-xl border squad-hr-field px-3 py-2 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="h-10 rounded-full squad-hr-primary px-5 text-[13.5px] font-medium text-white squad-hr-primary-hover"
              >
                Send Request
              </button>
            </form>

            <section className="rounded-[24px] border squad-hr-border squad-hr-surface p-6 space-y-3">
              <h2 className="font-display text-[18px] font-medium squad-hr-text">
                My Sent Requests
              </h2>
              {myGeneralRequests.length === 0 ? (
                <p className="py-10 text-center text-[13.5px] squad-hr-muted">
                  No requests submitted yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myGeneralRequests.map((gr) => (
                    <div key={gr.id} id={"squad-target-"+gr.id} tabIndex={-1} className="rounded-xl border squad-hr-border p-3.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold squad-hr-text">{gr.subject}</span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                            gr.status === 'Approved'
                              ? 'squad-hr-success-fill squad-hr-success'
                              : gr.status === 'Rejected'
                              ? 'squad-hr-danger-fill squad-hr-danger'
                              : 'squad-hr-warning-fill squad-hr-warning'
                          }`}
                        >
                          {gr.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] squad-hr-muted">
                        To {gr.targetTeam} · {formatDateTimeReadable(gr.createdAt)}
                      </p>
                      <p className="mt-1 squad-hr-label">{gr.message}</p>
                      {gr.reviewRemarks && (
                        <p className="mt-1 text-[12px] squad-hr-accent">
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
          <div className="fixed inset-0 squad-hr-dialog-layer flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Submit Reimbursement Claim">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReimbModalOpen(false)}
              className="fixed inset-0 squad-hr-backdrop"
            />
            <motion.form
              onSubmit={handleSubmitReimbursement}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="squad-hr-dialog relative z-10 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[24px] squad-hr-surface p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[19px] font-medium squad-hr-text">
                  Submit Reimbursement Claim
                </h2>
                <button
                  type="button"
                  onClick={() => setReimbModalOpen(false)} aria-label="Close claim form"
                  className="flex h-8 w-8 items-center justify-center rounded-full squad-hr-hover"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">Type *</label>
                  <select
                    aria-label="Type" value={reimbType}
                    onChange={(e) => setReimbType(e.target.value as ReimbursementType)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field squad-hr-surface px-3 text-[14px] outline-none squad-hr-focus"
                  >
                    {REIMBURSEMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">Amount (₹) *</label>
                  <NumberInput
                    min={1}
                    aria-label="Amount (₹)" value={reimbAmount}
                    onChange={(e) => setReimbAmount(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] tabular-nums outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">Event *</label>
                  <input
                    type="text"
                    aria-label="Event" value={reimbEvent}
                    onChange={(e) => setReimbEvent(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium squad-hr-label">Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    aria-label="Date & Time" value={reimbDateTime}
                    onChange={(e) => setReimbDateTime(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[13px] outline-none squad-hr-focus"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium squad-hr-label">Approved By</label>
                  <input
                    type="text"
                    aria-label="Approved By" value={reimbApprovedBy}
                    onChange={(e) => setReimbApprovedBy(e.target.value)}
                    placeholder="Manager / Event Head name"
                    className="mt-1 h-10 w-full rounded-xl border squad-hr-field px-3 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium squad-hr-label">Description *</label>
                  <textarea
                    rows={3}
                    aria-label="Description" value={reimbDesc}
                    onChange={(e) => setReimbDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border squad-hr-field px-3 py-2 text-[14px] outline-none squad-hr-focus"
                  />
                </div>
                <div className="sm:col-span-2 rounded-2xl border border-dashed squad-hr-border squad-hr-inset p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12.5px] font-medium squad-hr-text">
                      Attach Bills (Multiple files, PDF/Image/Doc/Excel)
                    </span>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border squad-hr-border squad-hr-surface px-3 text-[12px] font-medium squad-hr-accent squad-hr-hover">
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
                        <li key={b.id} className="flex items-center justify-between gap-2 rounded-lg squad-hr-surface px-2.5 py-1.5 text-[12px] border squad-hr-border">
                          <span className="truncate">{b.fileName} ({formatFileSize(b.sizeBytes)})</span>
                          <button
                            type="button"
                            onClick={() => setReimbBills((prev) => prev.filter((x) => x.id !== b.id))}
                            className="squad-hr-muted hover:text-[#b3261e]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {reimbError && <p className="mt-3 text-[12.5px] font-medium squad-hr-danger">{reimbError}</p>}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReimbModalOpen(false)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium squad-hr-label squad-hr-hover"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full squad-hr-primary px-5 text-[13.5px] font-medium text-white squad-hr-primary-hover"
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
          <div className="fixed inset-0 squad-hr-dialog-layer flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewPayslip(null)}
              className="fixed inset-0 squad-hr-backdrop print:hidden"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="squad-hr-dialog relative z-10 max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-[24px] squad-hr-surface p-4 sm:p-6 shadow-[0_16px_48px_rgba(31,31,31,0.22)] print:max-h-none print:rounded-none print:p-0 print:shadow-none"
            >
              <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
                <h2 className="font-display text-[17px] font-medium squad-hr-text">
                  Payslip — {previewPayslip.month}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => printSinglePayslip()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full squad-hr-primary px-3.5 text-[12.5px] font-medium text-white squad-hr-primary-hover"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Print / Save PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewPayslip(null)} aria-label="Close payslip preview"
                    className="flex h-8 w-8 items-center justify-center rounded-full squad-hr-hover"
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
            className="squad-hr-toast fixed right-5 flex items-center gap-2 rounded-full bg-[#1f1f1f] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg print:hidden"
          >
            <CheckCircle2 className="h-4 w-4 text-[#81c995]" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
