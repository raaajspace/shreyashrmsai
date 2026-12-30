import {useDepartmentSelection} from './DepartmentsContext';
import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileScan,
  Loader2,
  Mail,
  MessageCircle,
  PencilLine,
  Upload,
} from 'lucide-react';
import type {
  BloodGroup,
  DepartmentName,
  Employee,
  Gender,
  InviteRecord,
  MaritalStatus,
} from '../types/employee';
import {

  buildMailtoHref,
  buildWhatsAppHref,

  readFileAsDataUrl,
} from '../utils/hrms';
import { inviteUrl } from '../utils/holaApi';
import { ModalShell } from './profile/ProfileModals';

interface InviteSquadModalProps {
  open: boolean;
  onClose: () => void;
  entities: string[];
  defaultEntity: string;
  onCreateInvite: (invite: {name:string;mobile:string;email:string;entity:string}) => Promise<InviteRecord>;
  onCreateDraft: (
    seed: {
      name: string;
      mobile: string;
      email: string;
      extracted?: Partial<Employee>;
      inviteToken?: string;
      sourceLabel: string;
      entity?:string;
    }
  ) => Promise<void>;
  onPreviewHola: (invite: InviteRecord) => void;
}

export function InviteSquadModal({
  open,
  onClose,
  entities, defaultEntity, onCreateInvite,
  onCreateDraft,
  onPreviewHola,
}: InviteSquadModalProps) {
  const departmentSelection=useDepartmentSelection();
  const [step, setStep] = useState<'details' | 'options' | 'ai-upload'>('details');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [invite, setInvite] = useState<InviteRecord | null>(null);
  const [entity,setEntity]=useState('');
  const chosenEntity=entities.includes(entity)?entity:entities.includes(defaultEntity)?defaultEntity:entities[0]||'';
  const [creating,setCreating]=useState(false);
  const [copied, setCopied] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  const resetAndClose = () => {
    setStep('details');
    setName('');
    setMobile('');
    setEmail('');
    setInvite(null);
    setCopied(false);
    setScanning(false);
    setScanError('');
    onClose();
  };

  const handleProceed = async (e: React.FormEvent) => {
    e.preventDefault(); if(creating)return;
    setCreating(true);setScanError('');
    try{const record=await onCreateInvite({name:name.trim(),mobile:mobile.trim(),email:email.trim(),entity:chosenEntity});setInvite(record);setStep('options');}
    catch(e){setScanError(e instanceof Error?e.message:'Unable to create invite.');}
    finally{setCreating(false);}
  };
  const inviteLink = invite ? inviteUrl(invite.token) : '';
  const firstName = (invite?.name || name).trim().split(/\s+/)[0] || 'there';

  const welcomeMessage = [
    `HOLA ${firstName}!`,
    `Shreyas Squad welcomes you.`,
    `Please review our Squad DNA & Terms and complete your enrollment details here:`,
    inviteLink,
  ].join('\n\n');

  const handleCopy = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleManualFill = async () => {
    setCreating(true);setScanError('');try{await onCreateDraft({
      entity:chosenEntity,
      name: invite?.name || name,
      mobile: invite?.mobile || mobile,
      email: invite?.email || email,
      inviteToken: invite?.token,
      sourceLabel: 'Manual Draft',
    });
    resetAndClose();}catch(e){setScanError(e instanceof Error?e.message:'Unable to create draft.');}finally{setCreating(false);}
  };

  const handleAiFileSelected = async (file?: File) => {
    if (!file) return;
    setScanError('');
    const allowedExt = /\.(jpe?g|png|pdf|docx)$/i;
    if (!allowedExt.test(file.name)) {
      setScanError('Please upload a JPEG, JPG, PNG, PDF, or DOCX file.');
      return;
    }

    setScanning(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const commaIdx = dataUrl.indexOf(',');
      const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';

      const modelChain = (await import('../utils/aiRouter')).getActiveModelChain('scan');
      const response = await fetch('/api/scan-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || (file.name.endsWith('.docx')
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : ''),
          base64Data,
          modelChain,
        }),
      });

      const payload = (await response.json()) as {
        extracted?: Record<string, string>;
        modelUsed?: string;
        fallbackTrail?: Array<{ model: string; status: string; error?: string }>;
        error?: string;
      };
      const { recordAiUsageTelemetry } = await import('../utils/aiRouter');
      recordAiUsageTelemetry({
        modelUsed: payload.modelUsed,
        fallbackTrail: payload.fallbackTrail,
      });

      if (!response.ok || payload.error) {
        setScanError(payload.error || 'Could not scan this document.');
        setScanning(false);
        return;
      }

      const ex = payload.extracted || {};
      const matchedDept = departmentSelection.options(chosenEntity).find(
        (d) => d.toLowerCase() === (ex.department || '').toLowerCase()
      ) as DepartmentName | undefined;

      const patch: Partial<Employee> = {
        ...(ex.firstName ? { firstName: ex.firstName } : {}),
        ...(ex.lastName ? { lastName: ex.lastName } : {}),
        ...(ex.nickname ? { nickname: ex.nickname } : {}),
        ...(ex.fatherName ? { fatherName: ex.fatherName } : {}),
        ...(ex.motherName ? { motherName: ex.motherName } : {}),
        ...(ex.dob ? { dob: ex.dob } : {}),
        ...(ex.gender === 'Male' || ex.gender === 'Female' || ex.gender === 'Other'
          ? { gender: ex.gender as Gender }
          : {}),
        ...(ex.maritalStatus === 'Single' ||
        ex.maritalStatus === 'Married' ||
        ex.maritalStatus === 'Others'
          ? { maritalStatus: ex.maritalStatus as MaritalStatus }
          : {}),
        ...(ex.bloodGroup ? { bloodGroup: ex.bloodGroup as BloodGroup } : {}),
        ...(ex.email ? { email: ex.email } : {}),
        ...(ex.phone ? { phone: ex.phone } : {}),
        ...(ex.altPhone ? { altPhone: ex.altPhone } : {}),
        ...(ex.whatsapp ? { whatsapp: ex.whatsapp } : {}),
        ...(ex.currentAddress ? { currentAddress: ex.currentAddress } : {}),
        ...(ex.permanentAddress ? { permanentAddress: ex.permanentAddress } : {}),
        ...(ex.qualification ? { qualification: ex.qualification } : {}),
        ...(ex.previousCompany ? { previousCompany: ex.previousCompany } : {}),
        ...(ex.previousCtc ? { previousCtc: ex.previousCtc } : {}),
        ...(ex.designation ? { designation: ex.designation } : {}),
        ...(matchedDept ? { department: matchedDept } : {}),
        ...(ex.linkedin ? { linkedin: ex.linkedin } : {}),
        ...(ex.instagram ? { instagram: ex.instagram } : {}),
        ...(ex.facebook ? { facebook: ex.facebook } : {}),
        ...(ex.twitter ? { twitter: ex.twitter } : {}),
        ...(ex.hobbies ? { hobbies: ex.hobbies } : {}),
        ...(ex.languagesKnown ? { languagesKnown: ex.languagesKnown } : {}),
        ...(ex.careerGoal ? { careerGoal: ex.careerGoal } : {}),
        ...(ex.aadharNumber ? { aadharNumber: ex.aadharNumber } : {}),
        ...(ex.panNumber ? { panNumber: ex.panNumber } : {}),
        ...(ex.accountNumber ? { accountNumber: ex.accountNumber } : {}),
        ...(ex.ifscCode ? { ifscCode: ex.ifscCode } : {}),
        ...(ex.bankBranch ? { bankBranch: ex.bankBranch } : {}),
      };

      await onCreateDraft({
        entity:chosenEntity,
        name: invite?.name || name,
        mobile: invite?.mobile || mobile,
        email: invite?.email || email,
        extracted: patch,
        inviteToken: invite?.token,
        sourceLabel: `AI Fill (${file.name})`,
      });
      resetAndClose();
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Network error while scanning document.');
      setScanning(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={resetAndClose}
      title={
        step === 'details'
          ? 'Add / Invite Squad Member'
          : step === 'ai-upload'
            ? 'AI Fill from Resume / Document'
            : `Invite ready for ${firstName}`
      }
      subtitle={
        step === 'details'
          ? 'Enter candidate details and select their entity.'
          : step === 'ai-upload'
            ? 'Upload JPEG, PNG, JPG, PDF, or DOCX — details are scanned into a Draft profile.'
            : 'Copy the secure invitation link or fill the profile internally.'
      }
      maxWidth="max-w-xl"
    >
      {step === 'details' && (
        <form onSubmit={handleProceed} className="space-y-4">
          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Srinivas Rao"
              className="mt-1.5 h-11 w-full rounded-[10px] border border-[#d6dce4] px-3.5 text-[14.5px] outline-none focus:border-[#0b57d0]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Mobile Number *</label>
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="e.g. 9848012345"
                className="mt-1.5 h-11 w-full rounded-[10px] border border-[#d6dce4] px-3.5 text-[14.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Email ID *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. srinivas@gmail.com"
                className="mt-1.5 h-11 w-full rounded-[10px] border border-[#d6dce4] px-3.5 text-[14.5px] outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>

          <label className="block text-[13px]">Entity<select required value={chosenEntity} onChange={e=>setEntity(e.target.value)} className="mt-1 h-11 w-full rounded-xl border px-3">{entities.map(v=><option key={v}>{v}</option>)}</select></label>
          {scanError&&<p role="alert" className="text-red-700 text-sm">{scanError}</p>}
          <div className="flex justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={resetAndClose}
              className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
            >
              Cancel
            </button>
            <button
              type="submit" disabled={creating||!chosenEntity}
              className="h-10 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white hover:bg-[#0842a0]"
            >
              {creating?"Generating…":"Generate Invite Link"}
            </button>
          </div>
        </form>
      )}

      {step === 'options' && invite && (
        <div className="space-y-5">
          <div className="rounded-[16px] border border-[#d6dce4] bg-[#f8fafd] p-4 text-sm text-[#5f6368]">
            <p>Single-use invitation, valid for 7 days. Share only with the intended candidate.</p><input readOnly value={inviteLink} aria-label="Invite link" className="mt-3 w-full rounded-lg border p-2"/><button type="button" onClick={handleCopy} className="mt-2 rounded-full bg-[#0b57d0] px-4 py-2 text-white">{copied?"Copied!":"Copy Link"}</button>
          </div>
          <div className="flex">
            <button
              type="button"
              onClick={() => {
                onPreviewHola(invite);
                resetAndClose();
              }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Preview Hola</span>
            </button>
          </div>

          {scanError&&<p role="alert" className="text-red-700 text-sm">{scanError}</p>}
          <div className="border-t border-[#eceff3] pt-4">
            <p className="mb-3 text-[12.5px] font-medium text-[#5f6368]">Or add directly into Drafts / Queue</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={creating} onClick={handleManualFill}
                className="flex items-center gap-3 rounded-[16px] border border-[#e5e8ec] p-4 text-left transition-colors hover:border-[#0b57d0] hover:bg-[#f8fafd]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f0f4f9] text-[#1f1f1f]">
                  <PencilLine className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[14.5px] font-medium text-[#1f1f1f]">Fill Manually</p>
                  <p className="text-[12px] text-[#5f6368]">Open blank Draft profile</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStep('ai-upload')}
                className="flex items-center gap-3 rounded-[16px] border border-[#c2d7fa] bg-[#f8fbff] p-4 text-left transition-colors hover:border-[#0b57d0] hover:bg-[#e8f0fe]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d3e3fd] text-[#0b57d0]">
                  <FileScan className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[14.5px] font-medium text-[#0b57d0]">AI Fill</p>
                  <p className="text-[12px] text-[#5f6368]">Scan resume or document</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'ai-upload' && (
        <div className="space-y-4">
          <label
            className={`flex flex-col items-center justify-center rounded-[18px] border-2 border-dashed px-6 py-10 text-center transition-colors ${
              scanning
                ? 'border-[#0b57d0] bg-[#f8fbff] cursor-wait'
                : 'border-[#c4c9d0] bg-[#f8fafd] hover:border-[#0b57d0] cursor-pointer'
            }`}
          >
            {scanning ? (
              <>
                <Loader2 className="h-8 w-8 animate-spin text-[#0b57d0]" aria-hidden="true" />
                <p className="mt-3 font-display text-[15px] font-medium text-[#1f1f1f]">
                  Scanning document with AI…
                </p>
                <p className="mt-1 text-[13px] text-[#5f6368]">
                  Extracting contact, education, role, and personal details into Drafts / Queue.
                </p>
              </>
            ) : (
              <>
                <Upload className="h-8 w-8 text-[#0b57d0]" aria-hidden="true" />
                <p className="mt-3 font-display text-[15px] font-medium text-[#1f1f1f]">
                  Upload Resume or ID Document
                </p>
                <p className="mt-1 text-[13px] text-[#5f6368]">
                  Supports JPEG, JPG, PNG, PDF, and DOCX (max 8 MB)
                </p>
              </>
            )}
            <input
              type="file"
              disabled={scanning}
              accept=".jpg,.jpeg,.png,.pdf,.docx,image/jpeg,image/png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => void handleAiFileSelected(e.target.files?.[0])}
            />
          </label>

          {scanError && (
            <p className="rounded-[12px] bg-[#fce8e6] px-4 py-3 text-[13px] text-[#b3261e]">
              {scanError}
            </p>
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              disabled={scanning}
              onClick={() => setStep('options')}
              className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-40"
            >
              Back
            </button>
            <button
              type="button"
              disabled={scanning||creating} onClick={handleManualFill}
              className="h-10 rounded-full px-5 text-[14px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] disabled:opacity-40"
            >
              Fill Manually Instead
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
