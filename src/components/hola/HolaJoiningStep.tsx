import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BloodGroup,
  Gender,
  MaritalStatus,
  ShirtSize,
} from '../../types/employee';
import type { HolaSubmissionPayload, HolaUploadedFile } from '../HolaOnboarding';
import {
  IMPORTANT_INSTRUCTIONS,
  JOINING_CHECKLIST,
  PRIVACY_NOTE,
  type HolaStepId,
} from './holaData';

type HolaFileKey =
  | 'qualificationProof'
  | 'aadhaarUpload'
  | 'panUpload'
  | 'passportPhoto'
  | 'regularPhoto';

interface HolaJoiningStepProps {
  form: HolaSubmissionPayload;
  dnaDone: boolean;
  policiesDone: boolean;
  onFieldChange: (key: keyof HolaSubmissionPayload, value: string) => void;
  onFileChange: (key: HolaFileKey, file: HolaUploadedFile | undefined) => void;
  onNavigateStep: (step: HolaStepId) => void;
  onSubmit: () => void;
}

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB limit for browser storage safety

const inputClass =
  'mt-1.5 h-11 w-full rounded-xl border border-black/15 bg-white px-3.5 text-[14px] text-black outline-none transition-colors focus:border-[#D6155F] focus:ring-2 focus:ring-[#D6155F]/15';

const textareaClass =
  'mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-[14px] text-black outline-none transition-colors focus:border-[#D6155F] focus:ring-2 focus:ring-[#D6155F]/15';

const labelClass = 'block text-xs font-bold text-neutral-800';
const helperClass = 'mt-1 text-[11.5px] text-neutral-500 leading-snug';

interface FileUploadFieldProps {
  id: string;
  label: string;
  required?: boolean;
  helper?: string;
  accept: string;
  isImageOnly?: boolean;
  value?: HolaUploadedFile;
  onSelect: (file: HolaUploadedFile | undefined) => void;
  onError: (msg: string) => void;
}

function FileUploadField({
  id,
  label,
  required,
  helper,
  accept,
  isImageOnly,
  value,
  onSelect,
  onError,
}: FileUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      onError(`${label}: file must be 4 MB or smaller.`);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelect({
          fileName: file.name,
          fileType: file.type || 'application/octet-stream',
          fileDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const isImage = value?.fileType.startsWith('image/');

  return (
    <div>
      <span className={labelClass}>
        {label}
        {required ? ' *' : ''}
      </span>
      {helper && <p className={helperClass}>{helper}</p>}

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        onChange={handleChange}
        className="sr-only"
      />

      {value ? (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50/70 px-3.5 py-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {isImage ? (
              <img
                src={value.fileDataUrl}
                alt={label}
                className="h-10 w-10 rounded-lg object-cover border border-black/10 shrink-0 bg-white"
              />
            ) : (
              <div className="h-10 w-10 rounded-lg bg-white border border-black/10 flex items-center justify-center shrink-0">
                <FileText className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-black">{value.fileName}</p>
              <p className="text-[11px] font-medium text-emerald-700">Uploaded</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-[11px] font-bold text-black hover:bg-neutral-100 whitespace-nowrap"
            >
              Replace
            </button>
            <button
              type="button"
              aria-label={`Remove ${label}`}
              onClick={() => onSelect(undefined)}
              className="rounded-lg p-1.5 text-neutral-500 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-2 w-full h-11 rounded-xl border border-dashed border-black/25 bg-[#F8F8F8] hover:border-[#D6155F] hover:bg-[#FFF5F8] transition-colors px-4 flex items-center justify-center gap-2 text-xs font-bold text-neutral-800 whitespace-nowrap"
        >
          <Upload className="h-4 w-4 text-[#D6155F] shrink-0" aria-hidden="true" />
          <span>{isImageOnly ? 'Upload Photo' : 'Upload File'}</span>
        </button>
      )}
    </div>
  );
}

export function HolaJoiningStep({
  form,
  dnaDone,
  policiesDone,
  onFieldChange,
  onFileChange,
  onNavigateStep,
  onSubmit,
}: HolaJoiningStepProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sameAddress, setSameAddress] = useState(false);
  const [confirmedAccurate, setConfirmedAccurate] = useState(false);
  const [aiScanning, setAiScanning] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const aiInputRef = useRef<HTMLInputElement | null>(null);
  const alertRef = useRef<HTMLDivElement | null>(null);
  const readyToSubmit = dnaDone && policiesDone;

  const handleAiFillUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setAiStatus({ type: 'error', message: 'File must be 4 MB or smaller for AI Fill.' });
      return;
    }

    setAiScanning(true);
    setAiStatus(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Could not read file.'));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const commaIdx = dataUrl.indexOf(',');
      const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      const { getActiveModelChain, recordAiUsageTelemetry } = await import('../../utils/aiRouter');
      const response = await fetch('/api/scan-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType:
            file.type ||
            (file.name.toLowerCase().endsWith('.docx')
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              : ''),
          base64Data,
          modelChain: getActiveModelChain('scan'),
        }),
      });
      const payload = (await response.json()) as {
        extracted?: Record<string, string>;
        modelUsed?: string;
        fallbackTrail?: Array<{ model: string; status: string; error?: string }>;
        error?: string;
      };
      recordAiUsageTelemetry({
        modelUsed: payload.modelUsed,
        fallbackTrail: payload.fallbackTrail,
      });
      if (!response.ok || payload.error) {
        setAiStatus({
          type: 'error',
          message: payload.error || 'Could not extract details from this file.',
        });
        return;
      }

      const ex = payload.extracted || {};
      const mappedFields: Array<keyof HolaSubmissionPayload> = [
        'firstName',
        'lastName',
        'nickname',
        'fatherName',
        'motherName',
        'dob',
        'email',
        'phone',
        'altPhone',
        'whatsapp',
        'emergencyContactName',
        'emergencyPhone',
        'permanentAddress',
        'currentAddress',
        'qualification',
        'previousCompany',
        'previousCtc',
        'linkedin',
        'instagram',
        'facebook',
        'twitter',
        'hobbies',
        'languagesKnown',
        'careerGoal',
        'aadharNumber',
        'panNumber',
        'accountNumber',
        'ifscCode',
        'bankBranch',
      ];
      let filledCount = 0;
      for (const field of mappedFields) {
        const val = ex[field];
        if (typeof val === 'string' && val.trim()) {
          onFieldChange(field, val.trim());
          filledCount += 1;
        }
      }
      if (ex.gender === 'Male' || ex.gender === 'Female' || ex.gender === 'Other') {
        onFieldChange('gender', ex.gender);
        filledCount += 1;
      }
      if (
        ex.maritalStatus === 'Single' ||
        ex.maritalStatus === 'Married' ||
        ex.maritalStatus === 'Others'
      ) {
        onFieldChange('maritalStatus', ex.maritalStatus);
        filledCount += 1;
      }
      if (
        ex.bloodGroup &&
        ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].includes(ex.bloodGroup.trim())
      ) {
        onFieldChange('bloodGroup', ex.bloodGroup.trim());
        filledCount += 1;
      }

      setAiStatus({
        type: 'success',
        message:
          filledCount > 0
            ? `Auto-filled ${filledCount} field${filledCount === 1 ? '' : 's'} from ${file.name}. Please review and complete any missing details and uploads.`
            : `Scanned ${file.name}, but no matching fields were found. Please fill in manually.`,
      });
    } catch {
      setAiStatus({
        type: 'error',
        message: 'Could not scan this document right now. You can continue filling manually.',
      });
    } finally {
      setAiScanning(false);
    }
  };

  const reportError = (msg: string) => {
    setErrorMsg(msg);
    requestAnimationFrame(() => {
      alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleToggleSameAddress = (checked: boolean) => {
    setSameAddress(checked);
    if (checked) {
      onFieldChange('currentAddress', form.permanentAddress);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!readyToSubmit) {
      reportError(
        'Please complete both Step 02 (Shreyas DNA) and Step 03 (Workplace Policies) acknowledgements before submitting.'
      );
      return;
    }

    const requiredText: [string, string][] = [
      [form.firstName, 'Name'],
      [form.lastName, 'Surname'],
      [form.fatherName, "Father's Name"],
      [form.motherName, "Mother's Name"],
      [form.dob, 'Date of Birth'],
      [form.email, 'Email Address'],
      [form.phone, 'Phone Number'],
      [form.altPhone, 'Alternative Phone Number'],
      [form.emergencyContactName, 'Emergency Contact Name'],
      [form.emergencyPhone, 'Emergency Contact Number'],
      [form.permanentAddress, 'Permanent Address'],
      [form.currentAddress, 'Current Address'],
      [form.qualification, 'Highest Qualification'],
      [form.joiningDate, 'Joining Date'],
      [form.accountHolderName, 'Account Holder Name'],
      [form.accountNumber, 'Bank Account Number'],
      [form.ifscCode, 'IFSC Code'],
      [form.bankBranch, 'Branch Name'],
      [form.upiId, 'UPI ID'],
      [form.aadharNumber, 'Aadhaar Number'],
      [form.panNumber, 'PAN Number'],
      [form.nickname, 'Preferred Name / Nickname'],
      [form.whatsapp, 'WhatsApp Number'],
    ];

    for (const [val, fieldLabel] of requiredText) {
      if (!String(val || '').trim()) {
        reportError(`Please fill in "${fieldLabel}" before submitting.`);
        return;
      }
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      reportError('Please provide a valid email address.');
      return;
    }
    if (form.phone.replace(/\D/g, '').length < 10) {
      reportError('Please provide a valid 10-digit Phone Number.');
      return;
    }
    if (form.whatsapp.replace(/\D/g, '').length < 10) {
      reportError('Please provide a valid 10-digit WhatsApp Number.');
      return;
    }
    if (!form.qualificationProof) {
      reportError('Please upload your Qualification Proof in Section 03.');
      return;
    }
    if (!form.passportPhoto) {
      reportError('Please upload your Passport Size Photograph in Section 05.');
      return;
    }
    if (!form.regularPhoto) {
      reportError('Please upload your Regular Photograph in Section 05.');
      return;
    }
    if (!confirmedAccurate) {
      reportError('Please confirm that the information provided is true and accurate.');
      return;
    }

    setErrorMsg(null);
    onSubmit();
  };

  return (
    <div>
      {/* Obsidian Hero */}
      <section className="px-2 sm:px-4 pt-4 pb-8">
        <div className="max-w-[1408px] mx-auto bg-[#050505] text-white rounded-[36px] sm:rounded-[44px] px-6 sm:px-12 lg:px-16 py-12 sm:py-16 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 w-[440px] h-[440px] rounded-full blur-3xl opacity-30"
            style={{
              background:
                'radial-gradient(circle, #FFD21F 0%, rgba(214,21,95,0.45) 55%, rgba(5,5,5,0) 75%)',
            }}
          />

          <div className="relative z-10 max-w-[1160px] mx-auto">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium text-neutral-400 tabular-nums">
              <span>Step 04 of 05</span>
              <span aria-hidden="true">·</span>
              <span>MASTER Employee Enrollment</span>
            </div>
            <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[60px] font-extrabold tracking-[-0.03em] leading-[1.05] text-white text-balance">
              Let's Make It Official!
            </h1>
            <h2 className="mt-3 font-hand text-3xl sm:text-4xl font-bold text-[#FFD21F] leading-tight">
              Complete Your Joining Formalities
            </h2>
            <div className="mt-6 space-y-3.5 text-base sm:text-[17px] text-neutral-300 leading-relaxed max-w-3xl">
              <p>
                {readyToSubmit
                  ? 'You have successfully acknowledged the Shreyas DNA and Workplace Policies & Guidelines.'
                  : 'Complete your Shreyas DNA and Workplace Policy acknowledgements to unlock final submission.'}
              </p>
              <p>
                Complete the MASTER Employee Enrollment form below so HR can verify your records and
                welcome you officially to #ShreyasSquad.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Guard Banner if prior steps incomplete */}
      {!readyToSubmit && (
        <section className="px-4 sm:px-6 lg:px-8 pb-4">
          <div
            role="alert"
            className="max-w-[1160px] mx-auto rounded-[28px] bg-[#FFF3B8] border border-amber-400/50 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 text-neutral-900"
          >
            <div className="flex items-start gap-3.5">
              <AlertTriangle
                className="w-5 h-5 text-amber-800 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-lg font-extrabold text-black">
                  Complete Required Acknowledgements Before Submitting
                </h2>
                <p className="mt-1 text-sm text-neutral-800 leading-relaxed">
                  Submission of the MASTER Employee Enrollment form is enabled once both the Shreyas
                  DNA and all three Workplace Policies acknowledgements are completed.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {!dnaDone && (
                <button
                  type="button"
                  onClick={() => onNavigateStep('dna')}
                  className="bg-black text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold hover:bg-neutral-800 whitespace-nowrap"
                >
                  Complete Step 02 — DNA
                </button>
              )}
              {!policiesDone && (
                <button
                  type="button"
                  onClick={() => onNavigateStep('policies')}
                  className="bg-black text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold hover:bg-neutral-800 whitespace-nowrap"
                >
                  Complete Step 03 — Policies
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Checklist + Instructions + Privacy */}
      <section className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <article className="lg:col-span-6 bg-white rounded-[32px] border border-black/[0.06] p-7 sm:p-9">
            <p className="text-sm font-semibold text-[#D6155F]">Checklist</p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-black">
              Before You Proceed
            </h2>
            <p className="mt-3 text-base text-neutral-600 leading-relaxed">
              Keep the following information and files ready (max 4 MB per upload):
            </p>
            <ul className="mt-6 space-y-3">
              {JOINING_CHECKLIST.map((item, idx) => (
                <li
                  key={item}
                  className="flex items-baseline gap-3.5 text-[15px] text-neutral-800 leading-relaxed"
                >
                  <span className="text-xs font-extrabold text-[#D6155F] tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="font-medium">{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <div className="lg:col-span-6 space-y-6">
            <article className="bg-[#FFF3B8] rounded-[32px] border border-black/[0.06] p-7 sm:p-9">
              <p className="text-sm font-semibold text-amber-900">Submission Guidelines</p>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-black">
                Important Instructions
              </h2>
              <ul className="mt-5 list-disc pl-5 space-y-2.5 text-[15px] text-neutral-900 leading-relaxed">
                {IMPORTANT_INSTRUCTIONS.map((item) => (
                  <li key={item} className="font-medium">
                    {item}
                  </li>
                ))}
              </ul>
            </article>

            <article className="bg-[#C5FFF1] rounded-[32px] border border-black/[0.06] p-7 sm:p-9">
              <div className="flex items-center gap-2.5 text-emerald-900">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <p className="text-sm font-semibold">Data Protection</p>
              </div>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-black">
                Your Privacy Matters
              </h2>
              <p className="mt-3.5 text-[15px] text-neutral-900 leading-relaxed">
                {PRIVACY_NOTE}
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Acknowledgement Status Strip */}
      <section className="px-4 sm:px-6 lg:px-8 pb-6">
        <div className="max-w-[1160px] mx-auto bg-white rounded-[28px] border border-black/[0.06] px-6 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                dnaDone ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {dnaDone && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              <span>Shreyas DNA: {dnaDone ? 'Acknowledged' : 'Pending'}</span>
            </span>
            <span aria-hidden="true" className="text-neutral-300 hidden sm:inline">
              |
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                policiesDone ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {policiesDone && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              <span>Workplace Policies (3/3): {policiesDone ? 'Acknowledged' : 'Pending'}</span>
            </span>
          </div>
          <span className="text-xs font-medium text-neutral-500">
            Submits directly to Shreyas HR Drafts Queue
          </span>
        </div>
      </section>

      {/* MASTER Employee Enrollment Form (exact structure from shreyasgroup.net/master) */}
      <section className="px-4 sm:px-6 lg:px-8 pb-8">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="max-w-[1160px] mx-auto bg-white rounded-[36px] border border-black/[0.08] p-7 sm:p-11 lg:p-14 shadow-[0_14px_40px_rgba(0,0,0,0.04)] space-y-10"
        >
          <div>
            <p className="text-sm font-semibold text-[#D6155F]">Shreyas Group Employees</p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-black">
              MASTER Employee Enrollment
            </h2>
            <p className="mt-2 text-base text-neutral-600 leading-relaxed max-w-2xl">
              Fields marked with * are mandatory. Once submitted, your profile and uploaded
              documents go directly into the HR Drafts queue for verification and Squad ID
              assignment.
            </p>
          </div>

          {/* AI Fill from Resume / ID Document */}
          <div className="rounded-2xl border border-[#D6155F]/20 bg-[#FFF5F8] p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D6155F] text-white">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-black">
                    AI Auto-Fill from Resume or Document
                  </h3>
                  <p className="mt-0.5 text-xs sm:text-[13px] text-neutral-700 leading-snug">
                    Upload your resume, CV, Aadhaar, or PAN (PDF, DOCX, JPG, or PNG — max 4 MB) to
                    fill matching fields automatically. You can review and edit everything below.
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <input
                  ref={aiInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,image/*"
                  className="sr-only"
                  onChange={handleAiFillUpload}
                />
                <button
                  type="button"
                  disabled={aiScanning}
                  onClick={() => aiInputRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-black px-5 text-xs sm:text-sm font-bold text-white transition-colors hover:bg-[#D6155F] disabled:opacity-60 whitespace-nowrap"
                >
                  {aiScanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Scanning…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Upload &amp; AI Fill</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            {aiStatus && (
              <p
                role="status"
                className={`mt-3 rounded-xl px-3.5 py-2 text-xs sm:text-[13px] font-semibold ${
                  aiStatus.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {aiStatus.message}
              </p>
            )}
          </div>

          {errorMsg && (
            <div
              ref={alertRef}
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-5 py-4 text-sm font-semibold text-red-800 flex items-start gap-3"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 01. Personal Details */}
          <div className="pt-7 border-t border-black/[0.07]">
            <h3 className="font-display text-xl font-extrabold text-black">
              <span className="text-[#D6155F] tabular-nums mr-2">01.</span>
              Personal Details
            </h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div>
                <label htmlFor="hola-first-name" className={labelClass}>
                  Name *
                </label>
                <input
                  id="hola-first-name"
                  required
                  value={form.firstName}
                  onChange={(e) => onFieldChange('firstName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-last-name" className={labelClass}>
                  Surname *
                </label>
                <input
                  id="hola-last-name"
                  required
                  value={form.lastName}
                  onChange={(e) => onFieldChange('lastName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-father-name" className={labelClass}>
                  Father's Name *
                </label>
                <input
                  id="hola-father-name"
                  required
                  value={form.fatherName}
                  onChange={(e) => onFieldChange('fatherName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-mother-name" className={labelClass}>
                  Mother's Name *
                </label>
                <input
                  id="hola-mother-name"
                  required
                  value={form.motherName}
                  onChange={(e) => onFieldChange('motherName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-dob" className={labelClass}>
                  Date of Birth *
                </label>
                <input
                  id="hola-dob"
                  required
                  type="date"
                  value={form.dob}
                  onChange={(e) => onFieldChange('dob', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-gender" className={labelClass}>
                  Gender *
                </label>
                <select
                  id="hola-gender"
                  required
                  value={form.gender}
                  onChange={(e) => onFieldChange('gender', e.target.value as Gender)}
                  className={inputClass}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="hola-marital" className={labelClass}>
                  Marital Status *
                </label>
                <select
                  id="hola-marital"
                  required
                  value={form.maritalStatus}
                  onChange={(e) => onFieldChange('maritalStatus', e.target.value as MaritalStatus)}
                  className={inputClass}
                >
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Others">Others</option>
                </select>
              </div>
              <div>
                <label htmlFor="hola-blood" className={labelClass}>
                  Blood Group *
                </label>
                <select
                  id="hola-blood"
                  required
                  value={form.bloodGroup}
                  onChange={(e) => onFieldChange('bloodGroup', e.target.value as BloodGroup)}
                  className={inputClass}
                >
                  {(['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'] as BloodGroup[]).map(
                    (bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* 02. Contact Details */}
          <div className="pt-7 border-t border-black/[0.07]">
            <h3 className="font-display text-xl font-extrabold text-black">
              <span className="text-[#D6155F] tabular-nums mr-2">02.</span>
              Contact Details
            </h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div className="sm:col-span-2">
                <label htmlFor="hola-email" className={labelClass}>
                  Email Address *
                </label>
                <input
                  id="hola-email"
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => onFieldChange('email', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-phone" className={labelClass}>
                  Phone Number *
                </label>
                <input
                  id="hola-phone"
                  required
                  type="tel"
                  value={form.phone}
                  onChange={(e) => {
                    onFieldChange('phone', e.target.value);
                    if (!form.whatsapp || form.whatsapp === form.phone) {
                      onFieldChange('whatsapp', e.target.value);
                    }
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-alt-phone" className={labelClass}>
                  Alternative Phone Number *
                </label>
                <input
                  id="hola-alt-phone"
                  required
                  type="tel"
                  value={form.altPhone}
                  onChange={(e) => onFieldChange('altPhone', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-emg-name" className={labelClass}>
                  Emergency Contact Name *
                </label>
                <input
                  id="hola-emg-name"
                  required
                  value={form.emergencyContactName}
                  onChange={(e) => onFieldChange('emergencyContactName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-emg-phone" className={labelClass}>
                  Emergency Contact Number *
                </label>
                <input
                  id="hola-emg-phone"
                  required
                  type="tel"
                  value={form.emergencyPhone}
                  onChange={(e) => onFieldChange('emergencyPhone', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="hola-perm-addr" className={labelClass}>
                  Permanent Address *
                </label>
                <textarea
                  id="hola-perm-addr"
                  required
                  rows={3}
                  value={form.permanentAddress}
                  onChange={(e) => {
                    onFieldChange('permanentAddress', e.target.value);
                    if (sameAddress) onFieldChange('currentAddress', e.target.value);
                  }}
                  className={textareaClass}
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="hola-curr-addr" className={labelClass}>
                    Current Address *
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={sameAddress}
                      onChange={(e) => handleToggleSameAddress(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#D6155F]"
                    />
                    <span>Same as Permanent Address</span>
                  </label>
                </div>
                <textarea
                  id="hola-curr-addr"
                  required
                  rows={3}
                  value={form.currentAddress}
                  onChange={(e) => {
                    if (sameAddress) setSameAddress(false);
                    onFieldChange('currentAddress', e.target.value);
                  }}
                  className={textareaClass}
                />
              </div>
            </div>
          </div>

          {/* 03. Education & Previous Employment */}
          <div className="pt-7 border-t border-black/[0.07]">
            <h3 className="font-display text-xl font-extrabold text-black">
              <span className="text-[#D6155F] tabular-nums mr-2">03.</span>
              Education & Previous Employment
            </h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div>
                <label htmlFor="hola-qual" className={labelClass}>
                  Highest Qualification *
                </label>
                <input
                  id="hola-qual"
                  required
                  value={form.qualification}
                  onChange={(e) => onFieldChange('qualification', e.target.value)}
                  placeholder="e.g., B.Tech, MBA, B.Des"
                  className={inputClass}
                />
              </div>
              <FileUploadField
                id="hola-qual-proof"
                label="Qualification Proof"
                required
                accept="image/*,.pdf,.doc,.docx"
                value={form.qualificationProof}
                onSelect={(file) => onFileChange('qualificationProof', file)}
                onError={reportError}
              />
              <div>
                <label htmlFor="hola-joining-date" className={labelClass}>
                  Joining Date *
                </label>
                <input
                  id="hola-joining-date"
                  required
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => onFieldChange('joiningDate', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-prev-co" className={labelClass}>
                  Previous Company Name
                </label>
                <input
                  id="hola-prev-co"
                  value={form.previousCompany}
                  onChange={(e) => onFieldChange('previousCompany', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2 sm:max-w-[calc(50%-0.625rem)]">
                <label htmlFor="hola-prev-ctc" className={labelClass}>
                  Previous CTC
                </label>
                <input
                  id="hola-prev-ctc"
                  value={form.previousCtc}
                  onChange={(e) => onFieldChange('previousCtc', e.target.value)}
                  placeholder="e.g., 6.5 LPA"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* 04. Bank Details */}
          <div className="pt-7 border-t border-black/[0.07]">
            <h3 className="font-display text-xl font-extrabold text-black">
              <span className="text-[#D6155F] tabular-nums mr-2">04.</span>
              Bank Details
            </h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div>
                <label htmlFor="hola-acc-holder" className={labelClass}>
                  Account Holder Name *
                </label>
                <input
                  id="hola-acc-holder"
                  required
                  value={form.accountHolderName}
                  onChange={(e) => onFieldChange('accountHolderName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-acc-num" className={labelClass}>
                  Bank Account Number *
                </label>
                <input
                  id="hola-acc-num"
                  required
                  inputMode="numeric"
                  value={form.accountNumber}
                  onChange={(e) => onFieldChange('accountNumber', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-ifsc" className={labelClass}>
                  IFSC Code *
                </label>
                <input
                  id="hola-ifsc"
                  required
                  value={form.ifscCode}
                  onChange={(e) => onFieldChange('ifscCode', e.target.value.toUpperCase())}
                  placeholder="e.g., HDFC0001234"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-branch" className={labelClass}>
                  Branch Name *
                </label>
                <input
                  id="hola-branch"
                  required
                  value={form.bankBranch}
                  onChange={(e) => onFieldChange('bankBranch', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2 sm:max-w-[calc(50%-0.625rem)]">
                <label htmlFor="hola-upi" className={labelClass}>
                  UPI ID *
                </label>
                <input
                  id="hola-upi"
                  required
                  value={form.upiId}
                  onChange={(e) => onFieldChange('upiId', e.target.value)}
                  placeholder="name@bank"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* 05. Identity Proofs & Documents */}
          <div className="pt-7 border-t border-black/[0.07]">
            <h3 className="font-display text-xl font-extrabold text-black">
              <span className="text-[#D6155F] tabular-nums mr-2">05.</span>
              Identity Proofs & Documents
            </h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div>
                <label htmlFor="hola-aadhar" className={labelClass}>
                  Aadhaar Number *
                </label>
                <input
                  id="hola-aadhar"
                  required
                  inputMode="numeric"
                  value={form.aadharNumber}
                  onChange={(e) => onFieldChange('aadharNumber', e.target.value)}
                  className={inputClass}
                />
              </div>
              <FileUploadField
                id="hola-aadhaar-upload"
                label="Aadhaar Card Upload"
                accept="image/*,.pdf"
                value={form.aadhaarUpload}
                onSelect={(file) => onFileChange('aadhaarUpload', file)}
                onError={reportError}
              />
              <div>
                <label htmlFor="hola-pan" className={labelClass}>
                  PAN Number *
                </label>
                <input
                  id="hola-pan"
                  required
                  value={form.panNumber}
                  onChange={(e) => onFieldChange('panNumber', e.target.value.toUpperCase())}
                  className={inputClass}
                />
              </div>
              <FileUploadField
                id="hola-pan-upload"
                label="PAN Card Upload"
                accept="image/*,.pdf"
                value={form.panUpload}
                onSelect={(file) => onFileChange('panUpload', file)}
                onError={reportError}
              />
              <FileUploadField
                id="hola-passport-photo"
                label="Passport Size Photograph"
                required
                isImageOnly
                accept="image/*"
                helper="Upload a recent passport-size photograph with a clear face and plain background."
                value={form.passportPhoto}
                onSelect={(file) => onFileChange('passportPhoto', file)}
                onError={reportError}
              />
              <FileUploadField
                id="hola-regular-photo"
                label="Regular Photograph"
                required
                isImageOnly
                accept="image/*"
                helper="Upload a good-quality personal photograph for employee identification and internal records."
                value={form.regularPhoto}
                onSelect={(file) => onFileChange('regularPhoto', file)}
                onError={reportError}
              />
            </div>
          </div>

          {/* 06. Social – Your Vibe Hub */}
          <div className="pt-7 border-t border-black/[0.07]">
            <h3 className="font-display text-xl font-extrabold text-black">
              <span className="text-[#D6155F] tabular-nums mr-2">06.</span>
              Social – Your Vibe Hub
            </h3>
            <p className="mt-1.5 text-sm font-medium text-neutral-600">
              We're not just building a team — we're building a family. Tell us what makes you, YOU!
            </p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div>
                <label htmlFor="hola-nickname" className={labelClass}>
                  Preferred Name / Nickname *
                </label>
                <p className={helperClass}>What do your friends and colleagues usually call you?</p>
                <input
                  id="hola-nickname"
                  required
                  value={form.nickname}
                  onChange={(e) => onFieldChange('nickname', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-whatsapp" className={labelClass}>
                  WhatsApp Number *
                </label>
                <p className={helperClass}>Enter the number you actively use on WhatsApp.</p>
                <input
                  id="hola-whatsapp"
                  required
                  type="tel"
                  value={form.whatsapp}
                  onChange={(e) => onFieldChange('whatsapp', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-linkedin" className={labelClass}>
                  LinkedIn Profile
                </label>
                <p className={helperClass}>Share your LinkedIn profile link, if available.</p>
                <input
                  id="hola-linkedin"
                  value={form.linkedin}
                  onChange={(e) => onFieldChange('linkedin', e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-facebook" className={labelClass}>
                  Facebook Profile
                </label>
                <p className={helperClass}>Share your Facebook profile link, if available.</p>
                <input
                  id="hola-facebook"
                  value={form.facebook}
                  onChange={(e) => onFieldChange('facebook', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-instagram" className={labelClass}>
                  Instagram Profile
                </label>
                <p className={helperClass}>Share your Instagram profile link, if available.</p>
                <input
                  id="hola-instagram"
                  value={form.instagram}
                  onChange={(e) => onFieldChange('instagram', e.target.value)}
                  placeholder="@handle"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-twitter" className={labelClass}>
                  Twitter / X Profile
                </label>
                <p className={helperClass}>Share your Twitter (X) profile link, if available.</p>
                <input
                  id="hola-twitter"
                  value={form.twitter}
                  onChange={(e) => onFieldChange('twitter', e.target.value)}
                  placeholder="@handle"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="hola-other-social" className={labelClass}>
                  Other Social Media
                </label>
                <p className={helperClass}>Share links to any other social media profiles.</p>
                <input
                  id="hola-other-social"
                  value={form.otherSocial}
                  onChange={(e) => onFieldChange('otherSocial', e.target.value)}
                  placeholder="YouTube, Behance, portfolio link..."
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="hola-hobbies" className={labelClass}>
                  Hobbies / Interests
                </label>
                <p className={helperClass}>
                  Tell us about your hobbies, passions and things you enjoy doing.
                </p>
                <textarea
                  id="hola-hobbies"
                  rows={3}
                  value={form.hobbies}
                  onChange={(e) => onFieldChange('hobbies', e.target.value)}
                  className={textareaClass}
                />
              </div>
              <div>
                <label htmlFor="hola-languages" className={labelClass}>
                  Languages Known
                </label>
                <p className={helperClass}>
                  Mention all the languages you can speak, read or write.
                </p>
                <input
                  id="hola-languages"
                  value={form.languagesKnown}
                  onChange={(e) => onFieldChange('languagesKnown', e.target.value)}
                  placeholder="Telugu, English, Hindi..."
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="hola-shirt" className={labelClass}>
                  T-Shirt / Shirt Size *
                </label>
                <p className={helperClass}>
                  Select your preferred clothing size for Shreyas merchandise.
                </p>
                <select
                  id="hola-shirt"
                  required
                  value={form.shirtSize}
                  onChange={(e) => onFieldChange('shirtSize', e.target.value as ShirtSize)}
                  className={inputClass}
                >
                  {(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as ShirtSize[]).map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="hola-goal" className={labelClass}>
                  Personal Vision / Career Goal
                </label>
                <p className={helperClass}>
                  What's one personal or professional goal you're working towards?
                </p>
                <textarea
                  id="hola-goal"
                  rows={3}
                  value={form.careerGoal}
                  onChange={(e) => onFieldChange('careerGoal', e.target.value)}
                  className={textareaClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="hola-open-box" className={labelClass}>
                  Suggestions / Feedback / Thoughts
                </label>
                <p className={helperClass}>
                  Anything you'd like to share with us before becoming part of Shreyas Group?
                </p>
                <textarea
                  id="hola-open-box"
                  rows={3}
                  value={form.openBoxNote}
                  onChange={(e) => onFieldChange('openBoxNote', e.target.value)}
                  className={textareaClass}
                />
              </div>
            </div>
          </div>

          {/* Mandatory Truth & Accuracy Checkbox */}
          <div className="pt-6 border-t border-black/[0.08]">
            <label
              htmlFor="hola-confirm-accurate"
              className="flex items-start gap-3.5 cursor-pointer select-none group"
            >
              <input
                id="hola-confirm-accurate"
                type="checkbox"
                checked={confirmedAccurate}
                onChange={(e) => setConfirmedAccurate(e.target.checked)}
                className="mt-0.5 w-5 h-5 rounded border-2 border-neutral-400 accent-[#0A0A0A] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6155F]"
              />
              <span className="text-sm sm:text-[15px] font-bold text-black leading-snug group-hover:text-neutral-800">
                I confirm that the information provided is true and accurate. *
              </span>
            </label>
          </div>

          <div className="pt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onNavigateStep('policies')}
              className="inline-flex items-center justify-center gap-2.5 bg-[#F4F4F4] text-black px-6 py-3.5 rounded-2xl text-sm sm:text-[15px] font-bold border border-black/10 hover:bg-neutral-200 active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6155F]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Policies</span>
            </button>

            <button
              type="submit"
              disabled={!readyToSubmit}
              className={`group inline-flex items-center justify-center gap-4 pl-7 pr-2.5 py-2.5 rounded-2xl text-sm sm:text-base font-extrabold transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6155F] ${
                readyToSubmit
                  ? 'bg-black text-white shadow-[0_12px_28px_rgba(0,0,0,0.2)] hover:bg-[#D6155F] active:scale-[0.98]'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }`}
            >
              <span>Submit Enrollment</span>
              <span
                aria-hidden="true"
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform ${
                  readyToSubmit
                    ? 'bg-white text-black group-hover:translate-x-0.5'
                    : 'bg-neutral-300 text-neutral-500'
                }`}
              >
                <ArrowRight className="w-5 h-5" />
              </span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
