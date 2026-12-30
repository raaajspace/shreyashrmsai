import { workspaceSessionStorage } from '../utils/workspaceStorage';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  BloodGroup,
  Gender,
  InviteRecord,
  MaritalStatus,
  ShirtSize,
} from '../types/employee';
import { HolaChrome } from './hola/HolaChrome';
import { HolaWelcomeStep } from './hola/HolaWelcomeStep';
import { HolaDnaStep } from './hola/HolaDnaStep';
import { HolaPoliciesStep } from './hola/HolaPoliciesStep';
import { HolaJoiningStep } from './hola/HolaJoiningStep';
import { HolaCongratsStep } from './hola/HolaCongratsStep';
import {
  FOOTER_LEGAL_CONGRATS,
  FOOTER_LEGAL_DNA,
  FOOTER_LEGAL_JOINING,
  FOOTER_LEGAL_WELCOME,
  POLICY_ACK_ITEMS,
  createAckRecord,
  generateSessionRef,
  type HolaSessionState,
  type HolaStepId,
  type PolicyAckKey,
} from './hola/holaData';

export interface HolaUploadedFile {
  fileName: string;
  fileType: string;
  fileDataUrl: string;
}

export interface HolaSubmissionPayload {
  inviteToken: string;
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
  linkedin: string;
  instagram: string;
  facebook: string;
  twitter: string;
  otherSocial: string;
  hobbies: string;
  languagesKnown: string;
  shirtSize: ShirtSize;
  careerGoal: string;
  openBoxNote: string;
  qualificationProof?: HolaUploadedFile;
  aadhaarUpload?: HolaUploadedFile;
  panUpload?: HolaUploadedFile;
  passportPhoto?: HolaUploadedFile;
  regularPhoto?: HolaUploadedFile;
}

export function buildDocumentsFromHolaPayload(payload: HolaSubmissionPayload) {
  const uploadedAt = new Date().toISOString();
  const docs: {
    id: string;
    name: string;
    docNumber: string;
    category:
      | 'Aadhar Card'
      | 'PAN Card'
      | 'Passport Photo'
      | 'Regular Photo'
      | 'Qualification Proof';
    fileName: string;
    fileType: string;
    fileDataUrl?: string;
    uploadedAt: string;
  }[] = [];

  if (payload.qualificationProof) {
    docs.push({
      id: `doc-qual-${Date.now()}`,
      name: payload.qualification || 'Qualification Proof',
      docNumber: '',
      category: 'Qualification Proof',
      fileName: payload.qualificationProof.fileName,
      fileType: payload.qualificationProof.fileType,
      fileDataUrl: payload.qualificationProof.fileDataUrl,
      uploadedAt,
    });
  }
  if (payload.aadhaarUpload) {
    docs.push({
      id: `doc-aadhaar-${Date.now()}`,
      name: 'Aadhaar Card',
      docNumber: payload.aadharNumber,
      category: 'Aadhar Card',
      fileName: payload.aadhaarUpload.fileName,
      fileType: payload.aadhaarUpload.fileType,
      fileDataUrl: payload.aadhaarUpload.fileDataUrl,
      uploadedAt,
    });
  }
  if (payload.panUpload) {
    docs.push({
      id: `doc-pan-${Date.now()}`,
      name: 'PAN Card',
      docNumber: payload.panNumber,
      category: 'PAN Card',
      fileName: payload.panUpload.fileName,
      fileType: payload.panUpload.fileType,
      fileDataUrl: payload.panUpload.fileDataUrl,
      uploadedAt,
    });
  }
  if (payload.passportPhoto) {
    docs.push({
      id: `doc-passport-${Date.now()}`,
      name: 'Passport Size Photograph',
      docNumber: '',
      category: 'Passport Photo',
      fileName: payload.passportPhoto.fileName,
      fileType: payload.passportPhoto.fileType,
      fileDataUrl: payload.passportPhoto.fileDataUrl,
      uploadedAt,
    });
  }
  if (payload.regularPhoto) {
    docs.push({
      id: `doc-regular-${Date.now()}`,
      name: 'Regular Photograph',
      docNumber: '',
      category: 'Regular Photo',
      fileName: payload.regularPhoto.fileName,
      fileType: payload.regularPhoto.fileType,
      fileDataUrl: payload.regularPhoto.fileDataUrl,
      uploadedAt,
    });
  }
  return docs;
}

interface HolaOnboardingProps {
  invite: InviteRecord;
  onSubmit: (payload: HolaSubmissionPayload) => void | Promise<void>;
  onExitPreview?: () => void;
  isAdminPreview?: boolean;
}

const STEP_META: Record<
  HolaStepId,
  { number: number; label: string; footerNote: string; copyrightNote?: string }
> = {
  welcome: {
    number: 1,
    label: 'Welcome to Shreyas',
    footerNote: FOOTER_LEGAL_WELCOME,
  },
  dna: {
    number: 2,
    label: 'Shreyas DNA',
    footerNote: FOOTER_LEGAL_DNA,
  },
  policies: {
    number: 3,
    label: 'Workplace Policies & Guidelines',
    footerNote: FOOTER_LEGAL_DNA,
  },
  joining: {
    number: 4,
    label: 'Complete Your Joining Form',
    footerNote: FOOTER_LEGAL_JOINING,
  },
  congrats: {
    number: 5,
    label: 'Welcome to #ShreyasSquad',
    footerNote: FOOTER_LEGAL_CONGRATS,
    copyrightNote: '© 2026 Shreyas Group. All Rights Reserved.',
  },
};

function loadOrCreateSession(inviteToken: string): HolaSessionState {
  const key = `shreyas_hola_session_${inviteToken}`;
  try {
    const raw = workspaceSessionStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as HolaSessionState;
      if (parsed && parsed.sessionRef && parsed.policyAcknowledgements) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    sessionRef: generateSessionRef(),
    dnaAcknowledgement: null,
    policyAcknowledgements: {
      workplacePolicies: null,
      poshPolicy: null,
      privacyNotice: null,
    },
    submittedAt: null,
  };
}

export function HolaOnboarding({
  invite,
  onSubmit,
  onExitPreview,
  isAdminPreview = false,
}: HolaOnboardingProps) {
  const nameParts = invite.name.trim().split(/\s+/);
  const initialFirst = nameParts[0] || '';
  const initialLast = nameParts.slice(1).join(' ');

  const [submitting,setSubmitting]=useState(false);
  const [submitError,setSubmitError]=useState('');
  const [step, setStep] = useState<HolaStepId>('welcome');
  const [session, setSession] = useState<HolaSessionState>(() =>
    loadOrCreateSession(invite.token)
  );
  const [dnaChecked, setDnaChecked] = useState<boolean>(
    () => Boolean(loadOrCreateSession(invite.token).dnaAcknowledgement?.acknowledged)
  );
  const [policyChecks, setPolicyChecks] = useState<Record<PolicyAckKey, boolean>>(() => {
    const initial = loadOrCreateSession(invite.token).policyAcknowledgements;
    return {
      workplacePolicies: Boolean(initial.workplacePolicies?.acknowledged),
      poshPolicy: Boolean(initial.poshPolicy?.acknowledged),
      privacyNotice: Boolean(initial.privacyNotice?.acknowledged),
    };
  });

  const [form, setForm] = useState<HolaSubmissionPayload>({
    inviteToken: invite.token,
    firstName: initialFirst,
    lastName: initialLast,
    nickname: initialFirst,
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male',
    maritalStatus: 'Single',
    bloodGroup: 'O+',
    email: invite.email,
    phone: invite.mobile,
    altPhone: '',
    whatsapp: invite.mobile,
    emergencyContactName: '',
    emergencyPhone: '',
    permanentAddress: '',
    currentAddress: '',
    qualification: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    previousCompany: '',
    previousCtc: '',
    accountHolderName: invite.name,
    accountNumber: '',
    ifscCode: '',
    bankBranch: '',
    upiId: '',
    aadharNumber: '',
    panNumber: '',
    linkedin: '',
    instagram: '',
    facebook: '',
    twitter: '',
    otherSocial: '',
    hobbies: '',
    languagesKnown: '',
    shirtSize: 'M',
    careerGoal: '',
    openBoxNote: '',
  });

  useEffect(() => {
    try {
      workspaceSessionStorage.setItem(
        `shreyas_hola_session_${invite.token}`,
        JSON.stringify(session)
      );
    } catch {
      // Ignore storage write errors
    }
  }, [invite.token, session]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }, [step]);

  const dnaDone = Boolean(dnaChecked && session.dnaAcknowledgement?.acknowledged);
  const policiesDone = POLICY_ACK_ITEMS.every(
    (item) => policyChecks[item.key] && session.policyAcknowledgements[item.key]?.acknowledged
  );

  const unlockedSteps: Record<HolaStepId, boolean> = {
    welcome: true,
    dna: true,
    policies: dnaDone,
    joining: dnaDone && policiesDone,
    congrats: Boolean(session.submittedAt),
  };

  const handleFieldChange = (key: keyof HolaSubmissionPayload, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleFileChange = (
    key:
      | 'qualificationProof'
      | 'aadhaarUpload'
      | 'panUpload'
      | 'passportPhoto'
      | 'regularPhoto',
    file: HolaUploadedFile | undefined
  ) => {
    setForm((prev) => ({ ...prev, [key]: file }));
  };

  const handleToggleDna = (checked: boolean) => {
    setDnaChecked(checked);
    setSession((prev) => ({
      ...prev,
      dnaAcknowledgement: checked
        ? prev.dnaAcknowledgement || createAckRecord(prev.sessionRef)
        : null,
    }));
  };

  const handleTogglePolicy = (key: PolicyAckKey, checked: boolean) => {
    setPolicyChecks((prev) => ({ ...prev, [key]: checked }));
    setSession((prev) => ({
      ...prev,
      policyAcknowledgements: {
        ...prev.policyAcknowledgements,
        [key]: checked
          ? prev.policyAcknowledgements[key] || createAckRecord(prev.sessionRef)
          : null,
      },
    }));
  };

  const handleFinalSubmit = async () => {
    if(submitting||!dnaDone||!policiesDone)return;
    setSubmitting(true);setSubmitError('');
    try{await onSubmit(form);}catch(e){setSubmitError(e instanceof Error?e.message:'Unable to submit. Please retry.');setSubmitting(false);return;}
    setSubmitting(false);
    setSession((prev) => ({
      ...prev,
      submittedAt: new Date().toISOString(),
    }));
    setStep('congrats');
  };

  const meta = STEP_META[step];

  return (
    <HolaChrome
      stepNumber={meta.number}
      totalSteps={5}
      stepLabel={meta.label}
      activeStep={step}
      unlockedSteps={unlockedSteps}
      onNavigateStep={setStep}
      onExitPreview={undefined}
      isAdminPreview={false}
      footerNote={meta.footerNote}
      copyrightNote={meta.copyrightNote}
    >
      <AnimatePresence mode="wait">
        {step === 'welcome' && (
          <motion.div
            key="hola-step-welcome"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <HolaWelcomeStep
              firstName={form.firstName}
              sessionRef={session.sessionRef}
              onStartDna={() => setStep('dna')}
              onNavigateStep={setStep}
              unlockedSteps={unlockedSteps}
            />
          </motion.div>
        )}

        {step === 'dna' && (
          <motion.div
            key="hola-step-dna"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <HolaDnaStep
              ackRecord={session.dnaAcknowledgement}
              checked={dnaChecked}
              onToggleChecked={handleToggleDna}
              onBack={() => setStep('welcome')}
              onContinue={() => {
                if (dnaChecked) setStep('policies');
              }}
            />
          </motion.div>
        )}

        {step === 'policies' && (
          <motion.div
            key="hola-step-policies"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <HolaPoliciesStep
              sessionRef={session.sessionRef}
              dnaAck={session.dnaAcknowledgement}
              policyAcks={session.policyAcknowledgements}
              checkedMap={policyChecks}
              onTogglePolicy={handleTogglePolicy}
              onBack={() => setStep('dna')}
              onContinue={() => {
                if (policiesDone) setStep('joining');
              }}
            />
          </motion.div>
        )}

        {step === 'joining' && (
          <motion.div
            key="hola-step-joining"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <HolaJoiningStep
              form={form}
              dnaDone={dnaDone}
              policiesDone={policiesDone}
              onFieldChange={handleFieldChange}
              onFileChange={handleFileChange}
              onNavigateStep={setStep}
              onSubmit={()=>void handleFinalSubmit()}
              submitting={submitting}
              submitError={submitError}
            />
          </motion.div>
        )}

        {step === 'congrats' && (
          <motion.div
            key="hola-step-congrats"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <HolaCongratsStep
              displayName={form.nickname || form.firstName}
              sessionRef={session.sessionRef}
              onExitPreview={undefined}
              isAdminPreview={false}
              onRestart={() => setStep('welcome')}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </HolaChrome>
  );
}
