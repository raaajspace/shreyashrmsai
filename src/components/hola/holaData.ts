export const HOLA_POLICY_VERSION = '2026.1';

export type HolaStepId = 'welcome' | 'dna' | 'policies' | 'joining' | 'congrats';

export type PolicyAckKey = 'workplacePolicies' | 'poshPolicy' | 'privacyNotice';

export interface AckRecord {
  acknowledged: boolean;
  acknowledgedAt: string;
  date: string;
  time: string;
  policyVersion: string;
  sessionRef: string;
}

export interface HolaSessionState {
  sessionRef: string;
  dnaAcknowledgement: AckRecord | null;
  policyAcknowledgements: Record<PolicyAckKey, AckRecord | null>;
  submittedAt: string | null;
}

export interface CoreBeliefItem {
  number: string;
  statement: string;
  bgColor: string;
}

export interface RoadmapItem {
  stepNumber: number;
  code: string;
  title: string;
  summary: string;
  targetStep?: HolaStepId;
}

export interface DnaPrinciple {
  code: string;
  title: string;
  description: string;
  surface: string;
  accent: string;
}

export interface PolicySectionItem {
  id: string;
  code: string;
  title: string;
  accentSurface?: string;
  leadParagraphs?: string[];
  bullets?: string[];
  closingParagraphs?: string[];
}

export interface PolicyDocumentItem {
  id: string;
  title: string;
  version: string;
  category: string;
  requiredForAcknowledgement: boolean;
  filename: string;
  summary: string;
  sections: { heading: string; paragraphs: string[] }[];
}

export const CORE_BELIEFS: CoreBeliefItem[] = [
  { number: '01', statement: 'Creativity without boundaries.', bgColor: '#FFD6E6' },
  { number: '02', statement: 'Commitment with accountability.', bgColor: '#FFFFFF' },
  { number: '03', statement: 'Teamwork beyond departments.', bgColor: '#FFF3B8' },
  { number: '04', statement: 'Integrity in every action.', bgColor: '#FFFFFF' },
  { number: '05', statement: 'Excellence in every execution.', bgColor: '#C5FFF1' },
  { number: '06', statement: 'Continuous learning and growth.', bgColor: '#FFFFFF' },
];

export const ONBOARDING_ROADMAP: RoadmapItem[] = [
  {
    stepNumber: 1,
    code: '01',
    title: 'Welcome to Shreyas',
    summary: 'Your introduction to the Shreyas family, our E = MC² philosophy, and core beliefs.',
    targetStep: 'welcome',
  },
  {
    stepNumber: 2,
    code: '02',
    title: 'Understand the Shreyas DNA',
    summary: 'Review the ten workplace culture principles and complete your DNA acknowledgement.',
    targetStep: 'dna',
  },
  {
    stepNumber: 3,
    code: '03',
    title: 'Review Workplace Policies & Guidelines',
    summary: 'Read through workplace standards, collaboration practices, and employee guidelines.',
    targetStep: 'policies',
  },
  {
    stepNumber: 4,
    code: '04',
    title: 'Complete Your Joining Form',
    summary: 'Share your personal, emergency contact, bank, statutory, and profile details accurately.',
    targetStep: 'joining',
  },
  {
    stepNumber: 5,
    code: '05',
    title: 'HR Verification & Documents',
    summary: 'HR reviews your submitted profile alongside identity, academic, and employment records.',
  },
  {
    stepNumber: 6,
    code: '06',
    title: 'Welcome to #ShreyasSquad',
    summary: 'Receive your official Squad ID, company email, portal access, and departmental induction.',
    targetStep: 'congrats',
  },
];

export const DNA_PRINCIPLES: DnaPrinciple[] = [
  {
    code: 'DNA 01',
    title: 'Adaptability & Commitment',
    description:
      'The events and media industry operates beyond conventional business hours. Team members are expected to adapt to project-based schedules, travel, late-night assignments, weekends and holidays, subject to applicable labour laws, statutory entitlements and safety requirements.',
    surface: '#FFFFFF',
    accent: '#D6155F',
  },
  {
    code: 'DNA 02',
    title: 'One Team. No Boundaries.',
    description:
      'Collaboration goes beyond departmental boundaries. Support fellow team members and other departments whenever reasonably required to achieve organisational objectives.',
    surface: '#FFF3B8',
    accent: '#A16207',
  },
  {
    code: 'DNA 03',
    title: 'Speed & Execution',
    description:
      'Time is critical in our industry. Maintain a 24-hour turnaround target for routine assignments wherever reasonably feasible, unless an alternative deadline is communicated.',
    surface: '#FFFFFF',
    accent: '#D6155F',
  },
  {
    code: 'DNA 04',
    title: 'Communication & Reporting',
    description:
      'Respond promptly to official communications during assigned working hours and scheduled duties. Keep your reporting manager informed about assignments, work progress, official movements and challenges.',
    surface: '#FFD6E6',
    accent: '#BE123C',
  },
  {
    code: 'DNA 05',
    title: 'Confidentiality & Data Protection',
    description:
      'Protect confidential business information, client details, financial records, creative concepts, internal communications and intellectual property. Unauthorised disclosure or misuse is prohibited, except where legally permitted or required.',
    surface: '#FFFFFF',
    accent: '#0A0A0A',
  },
  {
    code: 'DNA 06',
    title: 'Professional Integrity & Business Relationships',
    description:
      'Respect company-generated contacts, celebrity connections, client relationships, vendor networks and business opportunities. Do not misuse these relationships or company resources for unauthorised personal or commercial benefit.',
    surface: '#C5FFF1',
    accent: '#047857',
  },
  {
    code: 'DNA 07',
    title: 'Dress to Represent',
    description:
      'Maintain appropriate professional attire, grooming and personal hygiene based on workplace, client and event requirements, respecting individual dignity, religious practices, disability-related needs and safety standards.',
    surface: '#FFFFFF',
    accent: '#D6155F',
  },
  {
    code: 'DNA 08',
    title: 'Respect & Professional Decorum',
    description:
      'Treat colleagues, management, clients, celebrities, vendors and stakeholders with dignity and respect. Maintain a safe and inclusive workplace free from harassment, discrimination, bullying, intimidation and retaliation.',
    surface: '#FFF3B8',
    accent: '#A16207',
  },
  {
    code: 'DNA 09',
    title: 'Positive Workplace Culture',
    description:
      'Avoid malicious gossip, deliberate misinformation, personal attacks and behaviour that disrupts workplace harmony. Constructive feedback, professional disagreements, legitimate grievances and lawful reporting of concerns are encouraged.',
    surface: '#FFD6E6',
    accent: '#BE123C',
  },
  {
    code: 'DNA 10',
    title: 'Own It. Execute It. Deliver It.',
    description:
      'Take ownership of assigned responsibilities. Be accountable, transparent, solution-oriented and committed to delivering quality work while following lawful and reasonable organisational policies.',
    surface: '#C5FFF1',
    accent: '#047857',
  },
];

export const WORKPLACE_POLICIES: PolicySectionItem[] = [
  {
    id: 'policy-01',
    code: '01',
    title: 'Employment & Engagement',
    bullets: [
      'Employment or engagement shall be governed by the applicable offer letter, appointment letter or engagement agreement.',
      'Designation, compensation, probation, reporting structure, notice period and employment benefits shall be governed by the applicable employment terms.',
      'Employees are expected to follow lawful and reasonable organisational policies and instructions.',
    ],
  },
  {
    id: 'policy-02',
    code: '02',
    title: 'Working Hours & Attendance',
    bullets: [
      'Maintain punctuality, regular attendance and professional discipline.',
      'Working schedules may vary depending on departmental, client and event requirements.',
      'Extended working hours, weekend duties, holiday assignments and overtime shall be governed by applicable laws and statutory entitlements.',
      'Attendance, absence and official movements must be communicated through designated reporting channels.',
      'Applicable rest periods and weekly holidays shall be respected.',
    ],
  },
  {
    id: 'policy-03',
    code: '03',
    title: 'Leave & Holidays',
    bullets: [
      'Leave requests must be submitted through the designated reporting or HR channels.',
      'Planned leave should be communicated sufficiently in advance.',
      'Emergency and medical leave should be communicated as soon as reasonably possible.',
      'Leave eligibility, holidays and statutory leave benefits shall be governed by applicable laws and company policies.',
    ],
  },
  {
    id: 'policy-04',
    code: '04',
    title: 'Reporting Structure & Communication',
    bullets: [
      'Follow the designated organisational hierarchy and reporting structure.',
      'Keep your immediate reporting manager informed about official assignments, movements and work commitments, including assignments received from other departments or senior management.',
      'Maintain professional communication across official channels.',
      'Escalate unresolved concerns through appropriate reporting or grievance channels.',
      'Nothing in the reporting structure shall restrict lawful complaints or protected disclosures.',
    ],
  },
  {
    id: 'policy-05',
    code: '05',
    title: 'Professional Conduct & Ethics',
    bullets: [
      'Maintain honesty, integrity, accountability and transparency.',
      'Avoid conflicts of interest, fraudulent activities, bribery and unauthorised financial transactions.',
      'Do not engage in behaviour that compromises workplace safety, professional relationships or legitimate business interests.',
      'Treat all colleagues and stakeholders with dignity and respect.',
    ],
  },
  {
    id: 'policy-06',
    code: '06',
    title: 'Confidentiality & Intellectual Property',
    bullets: [
      'Protect confidential company information, business strategies, proposals, quotations, client information, financial records and unpublished content.',
      'Do not share confidential information with unauthorised individuals.',
      'Use company documents, creative assets and intellectual property only for authorised purposes.',
      'Ownership and usage of work-related intellectual property shall be governed by applicable agreements and laws.',
      'Confidentiality obligations shall not restrict legally protected disclosures or reporting to competent authorities.',
    ],
  },
  {
    id: 'policy-07',
    code: '07',
    title: 'Company Assets & Digital Security',
    bullets: [
      'Use company-provided equipment, software, email accounts, credentials and digital resources responsibly.',
      'Do not share passwords, OTPs or confidential access credentials with unauthorised individuals.',
      'Report loss, theft, security incidents or suspected unauthorised access promptly.',
      'Return company-owned assets and official records upon completion of employment or engagement, as applicable.',
    ],
  },
  {
    id: 'policy-08',
    code: '08',
    title: 'Client, Celebrity & Vendor Relationships',
    bullets: [
      'Maintain professional boundaries with clients, celebrities, artists, vendors, sponsors and business associates.',
      'Do not misuse company-generated contacts or confidential business opportunities for unauthorised personal benefit.',
      'Do not make unauthorised commitments, financial arrangements or representations on behalf of the organisation.',
      'Disclose actual or potential conflicts of interest through designated channels.',
    ],
  },
  {
    id: 'policy-09',
    code: '09',
    title: 'Social Media & Public Communication',
    bullets: [
      'Only authorised personnel may issue official statements or communicate on behalf of the organisation.',
      'Obtain appropriate approval before publishing confidential, unpublished or restricted event-related content.',
      'Respect client confidentiality, copyright, privacy and contractual obligations.',
      'Personal social media usage shall not be restricted beyond lawful and reasonable requirements concerning confidentiality, professional conduct and legitimate business interests.',
    ],
  },
  {
    id: 'policy-10',
    code: '10',
    title: 'Prevention of Sexual Harassment (PoSH)',
    accentSurface: '#FFF5F8',
    leadParagraphs: [
      'Shreyas is committed to providing a safe and respectful workplace free from sexual harassment.',
      'Sexual harassment, including unwelcome physical contact, sexually coloured remarks, inappropriate messages, requests for sexual favours and other unwelcome conduct of a sexual nature, is prohibited.',
      'Workplace protection extends to applicable offices, event venues, work-related travel, official gatherings and digital communications.',
    ],
    bullets: [
      'Complaints may be raised through the designated Internal Committee (IC), where applicable, or other competent statutory mechanisms.',
      'Complaints shall be handled in accordance with applicable law and prescribed procedures.',
      'Confidentiality, procedural fairness and protection against retaliation shall be maintained as required by law.',
      'Employees are encouraged to report inappropriate conduct without fear of retaliation.',
    ],
    closingParagraphs: [
      "This section shall be read alongside the organisation's detailed PoSH Policy and the Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013, and applicable rules.",
    ],
  },
  {
    id: 'policy-11',
    code: '11',
    title: 'Equal Opportunity & Workplace Safety',
    bullets: [
      'Maintain an inclusive workplace that respects individual dignity and diversity.',
      'Unlawful discrimination, harassment, bullying, intimidation and retaliation are prohibited.',
      'Follow applicable workplace and event-site safety procedures.',
      'Report unsafe working conditions, accidents and emergencies promptly.',
      'Reasonable accommodations shall be considered in accordance with applicable laws.',
    ],
  },
  {
    id: 'policy-12',
    code: '12',
    title: 'Compensation & Statutory Benefits',
    bullets: [
      'Salary, stipends, reimbursements, incentives and other compensation shall be governed by applicable employment or engagement terms.',
      'Statutory deductions and contributions shall be made in accordance with applicable laws.',
      'Eligible employees shall receive applicable statutory benefits.',
      'Unauthorised deductions, penalties or withholding of statutory entitlements shall not be permitted.',
    ],
  },
  {
    id: 'policy-13',
    code: '13',
    title: 'Employee Data & Privacy',
    accentSurface: '#F3FFFC',
    leadParagraphs: [
      'During onboarding and employment, the organisation may collect and process personal information and supporting documents for legitimate employment-related purposes, including:',
    ],
    bullets: [
      'Identity and employment verification.',
      'Employee records and administration.',
      'Payroll and statutory compliance.',
      'Emergency contact management.',
      'IT access and workplace security.',
      'Employment-related communication.',
    ],
    closingParagraphs: [
      'Personal information shall be handled in accordance with applicable data protection and privacy laws.',
      'Acknowledgement of the Employee Privacy Notice is separate from consent and shall not be treated as blanket consent for unrelated data processing.',
    ],
  },
  {
    id: 'policy-14',
    code: '14',
    title: 'Grievance & Concern Reporting',
    leadParagraphs: [
      'Employees may raise workplace concerns, complaints, grievances or suspected violations through designated management, HR, statutory or other appropriate channels.',
      'Good-faith reporting, lawful complaints and participation in legally authorised investigations shall not attract retaliation.',
    ],
  },
  {
    id: 'policy-15',
    code: '15',
    title: 'Separation & Exit Formalities',
    bullets: [
      'Resignation, notice periods, termination and separation shall be governed by applicable employment terms and laws.',
      'Employees are expected to complete reasonable handover and exit formalities.',
      'Company-owned assets and confidential records must be returned as applicable.',
      'Full and final settlement, statutory payments and applicable employment documents shall be processed in accordance with applicable laws.',
    ],
  },
  {
    id: 'policy-16',
    code: '16',
    title: 'Policy Updates & Legal Applicability',
    leadParagraphs: [
      'The organisation may update its policies from time to time based on operational requirements and changes in applicable laws.',
      'Material changes shall be communicated through appropriate official channels. Where required, fresh acknowledgement or consent shall be obtained.',
      'Nothing in these policies shall override applicable laws, statutory employee rights or legally binding employment terms.',
    ],
  },
];

export const REFERENCE_DOCUMENTS: PolicyDocumentItem[] = [
  {
    id: 'employee-handbook',
    title: 'Employee Handbook',
    version: '2026.1',
    category: 'Workplace Guidelines',
    requiredForAcknowledgement: true,
    filename: 'Shreyas-Employee-Handbook-v2026.1.txt',
    summary:
      'Overview of workplace standards, onboarding principles, reporting structure, and employment terms governed by your appointment letter and applicable laws.',
    sections: [
      {
        heading: '1. Purpose & Applicability',
        paragraphs: [
          'This Employee Handbook consolidates the approved Shreyas Group onboarding workplace guidelines covering employment terms, attendance, communication, workplace safety, and separation.',
          'Nothing in this handbook overrides applicable laws, statutory employee rights, or the terms of your offer or appointment letter.',
        ],
      },
      {
        heading: '2. Day-to-Day Standards',
        paragraphs: [
          'Team members collaborate across Media, Content, Events, and Brand Experiences with clear reporting lines, punctual communication, and respectful conduct across offices and live venues.',
        ],
      },
    ],
  },
  {
    id: 'code-of-conduct',
    title: 'Code of Conduct',
    version: '2026.1',
    category: 'Ethics & Integrity',
    requiredForAcknowledgement: true,
    filename: 'Shreyas-Code-of-Conduct-v2026.1.txt',
    summary:
      'Professional ethics, conflict-of-interest disclosure, confidentiality, intellectual property protection, and respectful stakeholder conduct.',
    sections: [
      {
        heading: '1. Integrity & Fairness',
        paragraphs: [
          'Employees act with honesty, transparency, and accountability in financial approvals, vendor selections, client commitments, and internal collaborations.',
        ],
      },
      {
        heading: '2. Confidential Assets',
        paragraphs: [
          'Unpublished campaign concepts, celebrity schedules, client budgets, and creative footage must only be accessed and shared for authorised project purposes.',
        ],
      },
    ],
  },
  {
    id: 'hr-employment-policies',
    title: 'HR & Employment Policies',
    version: '2026.1',
    category: 'Employment Terms',
    requiredForAcknowledgement: true,
    filename: 'Shreyas-HR-Employment-Policies-v2026.1.txt',
    summary:
      'Key standards governing compensation, statutory benefits, reimbursements, asset allocation, probation, and exit formalities.',
    sections: [
      {
        heading: '1. Compensation & Reimbursements',
        paragraphs: [
          'Salaries, stipends, and statutory deductions follow applicable employment terms. Authorised travel, stay, and event-site reimbursements are submitted with supporting bills for HR and Finance review.',
        ],
      },
      {
        heading: '2. Exit Clearance',
        paragraphs: [
          'Full and final settlement is processed after handover confirmation and return of assigned company assets and records.',
        ],
      },
    ],
  },
  {
    id: 'attendance-leave-policy',
    title: 'Attendance & Leave Policy',
    version: '2026.1',
    category: 'Schedules & Leave',
    requiredForAcknowledgement: true,
    filename: 'Shreyas-Attendance-Leave-Policy-v2026.1.txt',
    summary:
      'Attendance expectations, event-cycle flexibility, planned and emergency leave communication, and statutory rest periods.',
    sections: [
      {
        heading: '1. Flexible Event Schedules',
        paragraphs: [
          'Because film releases and live shows operate beyond standard office hours, team schedules may shift around event commitments while respecting statutory rest days and leave entitlements.',
        ],
      },
      {
        heading: '2. Applying for Leave',
        paragraphs: [
          'Planned leave should be requested via the employee portal or reporting manager in advance. Medical or emergency leave should be intimated promptly.',
        ],
      },
    ],
  },
  {
    id: 'posh-policy',
    title: 'Prevention of Sexual Harassment (PoSH) Policy',
    version: '2026.1',
    category: 'Statutory Safety',
    requiredForAcknowledgement: true,
    filename: 'Shreyas-PoSH-Policy-v2026.1.txt',
    summary:
      'Zero-tolerance commitment against sexual harassment across offices, event venues, travel, and digital spaces in line with the PoSH Act, 2013.',
    sections: [
      {
        heading: '1. Scope of Protection',
        paragraphs: [
          'Protection applies across all Shreyas workplaces, shoot locations, event venues, official travel, gatherings, and work-related digital communications.',
        ],
      },
      {
        heading: '2. Redressal & Confidentiality',
        paragraphs: [
          'Complaints may be submitted confidentially to the Internal Committee (IC), where applicable, or competent statutory authorities. Retaliation against good-faith complainants or witnesses is strictly prohibited.',
        ],
      },
    ],
  },
  {
    id: 'employee-privacy-notice',
    title: 'Employee Privacy Notice',
    version: '2026.1',
    category: 'Data & Privacy',
    requiredForAcknowledgement: true,
    filename: 'Shreyas-Employee-Privacy-Notice-v2026.1.txt',
    summary:
      'Explains what personal, statutory, and bank data Shreyas collects during onboarding, why it is processed, and how employee privacy rights are protected.',
    sections: [
      {
        heading: '1. Purpose of Processing',
        paragraphs: [
          'Personal details, KYC documents, emergency contacts, and bank information are processed solely for identity verification, employment administration, payroll, statutory compliance, IT access, and workplace safety.',
        ],
      },
      {
        heading: '2. Safeguards',
        paragraphs: [
          'Access to sensitive records is restricted to authorised HR, Finance, and Administration personnel. Acknowledgement of this notice does not constitute blanket consent for unrelated processing.',
        ],
      },
    ],
  },
  {
    id: 'grievance-reporting-details',
    title: 'Grievance & Complaint Reporting Details',
    version: '2026.1',
    category: 'Redressal Channels',
    requiredForAcknowledgement: true,
    filename: 'Shreyas-Grievance-Reporting-Details-v2026.1.txt',
    summary:
      'Designated internal reporting channels for workplace concerns, safety issues, ethics questions, and Internal Committee escalation.',
    sections: [
      {
        heading: '1. Internal Channels',
        paragraphs: [
          'Employees may raise concerns directly with their Reporting Manager, HR Administration, or the Internal Committee (for PoSH-related matters) through official email or portal requests.',
        ],
      },
      {
        heading: '2. Non-Retaliation',
        paragraphs: [
          'All good-faith reports are handled discreetly, fairly, and without retaliation against the reporting individual.',
        ],
      },
    ],
  },
];

export const POLICY_ACK_ITEMS: {
  key: PolicyAckKey;
  id: string;
  label: string;
  policyTitle: string;
}[] = [
  {
    key: 'workplacePolicies',
    id: 'ack-workplace-policies',
    label: 'I have read and understood the Workplace Policies & Guidelines.',
    policyTitle: 'Workplace Policies & Guidelines',
  },
  {
    key: 'poshPolicy',
    id: 'ack-posh-policy',
    label:
      'I acknowledge that I have been provided access to the applicable PoSH Policy and complaint reporting mechanisms.',
    policyTitle: 'PoSH Policy & Reporting Mechanisms',
  },
  {
    key: 'privacyNotice',
    id: 'ack-privacy-notice',
    label: 'I acknowledge that I have read the Employee Privacy Notice.',
    policyTitle: 'Employee Privacy Notice',
  },
];

export const JOINING_CHECKLIST: string[] = [
  'Personal and contact information.',
  'Emergency contact details.',
  'Educational qualifications.',
  'Previous employment details.',
  'Identity and address proof (Aadhar).',
  'PAN card.',
  'Bank account details for payroll.',
  'UPI ID and preferred T-shirt size.',
  'Social handles, hobbies, and career goals.',
];

export const IMPORTANT_INSTRUCTIONS: string[] = [
  'Ensure that all information provided is accurate and up to date.',
  'Review spelling of legal name, PAN, Aadhar, and IFSC before submitting.',
  'Provide only information requested for legitimate onboarding purposes.',
  'Double-check your mobile number and emergency contact details.',
  'Submit the joining form only once — HR will notify you of next steps.',
];

export const PRIVACY_NOTE =
  'Your personal information and supporting documents will be processed for legitimate onboarding, employment administration, payroll, verification and statutory compliance purposes, in accordance with the applicable Employee Privacy Notice and data protection laws.';

export const CONGRATS_MILESTONES = [
  { step: '01', title: 'Welcome to Shreyas', status: 'Completed' },
  { step: '02', title: 'Shreyas DNA', status: 'Acknowledged' },
  { step: '03', title: 'Workplace Policies & Guidelines', status: 'Acknowledged' },
  { step: '04', title: 'Employee Joining Form', status: 'Submitted' },
];

export const FOOTER_LEGAL_WELCOME =
  'This onboarding process is intended to facilitate joining formalities. Employment or engagement shall be governed by the applicable offer or appointment letter, organisational policies and applicable laws.';

export const FOOTER_LEGAL_DNA =
  'Shreyas DNA shall be read alongside the applicable employment agreement, HR policies, Code of Conduct and Prevention of Sexual Harassment (PoSH) Policy. Nothing contained herein shall override applicable laws or statutory employee rights.';

export const FOOTER_LEGAL_JOINING =
  'Completion of the joining form facilitates employee onboarding and does not independently constitute confirmation of employment. Employment or engagement remains subject to the applicable appointment terms, verification requirements and laws.';

export const FOOTER_LEGAL_CONGRATS =
  'Successful submission of the joining form is subject to document verification and applicable employment terms. It does not independently constitute confirmation of employment.';

export function generateSessionRef(now = new Date()): string {
  const ts = now.getTime().toString(36).toUpperCase().slice(-6);
  const rand = Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, '0');
  return `SHR-ONB-${now.getFullYear()}-${ts}${rand}`;
}

export function createAckRecord(sessionRef: string, now = new Date()): AckRecord {
  return {
    acknowledged: true,
    acknowledgedAt: now.toISOString(),
    date: new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(now),
    time: new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(now),
    policyVersion: HOLA_POLICY_VERSION,
    sessionRef,
  };
}

export function downloadPolicyDocument(doc: PolicyDocumentItem): void {
  const lines = [
    `${doc.title.toUpperCase()}`,
    `Shreyas Group — Version ${doc.version} | Category: ${doc.category}`,
    `------------------------------------------------------------`,
    '',
    doc.summary,
    '',
    ...doc.sections.flatMap((section) => [section.heading, ...section.paragraphs, '']),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = doc.filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
