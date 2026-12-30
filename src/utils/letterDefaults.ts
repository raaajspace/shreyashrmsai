import type { LetterCategory, LetterTemplate } from '../types/employee';

export const LETTER_CATEGORIES: LetterCategory[] = [
  'Offer Letter',
  'Joining Letter',
  'Exit Letter',
  'Termination Letter',
  'Experience Letter',
  'Relieving Letter',
  'Promotion Letter',
  'Warning Letter',
  'Custom',
];

export const LETTER_PLACEHOLDERS = [
  '{{EMPLOYEE_NAME}}',
  '{{SQUAD_ID}}',
  '{{DESIGNATION}}',
  '{{DEPARTMENT}}',
  '{{ENTITY_NAME}}',
  '{{JOINING_DATE}}',
  '{{EXIT_DATE}}',
  '{{GROSS_SALARY}}',
  '{{COMPANY_EMAIL}}',
  '{{ADDRESS}}',
  '{{TODAY_DATE}}',
] as const;

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createDefaultLetterTemplates(): LetterTemplate[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ltr-offer',
      title: 'Standard Offer Letter',
      category: 'Offer Letter',
      entityScope: 'ALL',
      googleDocsUrl: 'https://docs.google.com/document/u/0/',
      hrNotes:
        'Duplicate the Google Doc onto the entity letterhead, update CTC breakup & joining date, export as PDF, and attach inside Drafts / Queue before clicking Publish.',
      updatedBy: 'HR Admin',
      updatedAt: now,
      content: `Date: {{TODAY_DATE}}

To,
{{EMPLOYEE_NAME}}
{{ADDRESS}}

Subject: Offer of Employment — {{DESIGNATION}}

Dear {{EMPLOYEE_NAME}},

We are delighted to offer you the position of {{DESIGNATION}} in the {{DEPARTMENT}} team at {{ENTITY_NAME}}, with a proposed joining date of {{JOINING_DATE}}.

Your monthly gross compensation will be {{GROSS_SALARY}}, subject to statutory deductions (PF, PT, and TDS) as applicable under company policy. Your official role responsibilities, reporting structure, and standard confidentiality terms will be shared during onboarding.

Please confirm your acceptance of this offer by replying to this letter and submitting your KYC documents via the Shreyas Squad onboarding link.

Welcome aboard — we look forward to building remarkable work together.

Warm regards,
Human Resources
{{ENTITY_NAME}}`,
    },
    {
      id: 'ltr-joining',
      title: 'Joining / Appointment Letter',
      category: 'Joining Letter',
      entityScope: 'ALL',
      googleDocsUrl: 'https://docs.google.com/document/u/0/',
      hrNotes:
        'Issue within 7 days of joining after Entry Checklist verification. Confirm Squad ID and official company email before printing on letterhead.',
      updatedBy: 'HR Admin',
      updatedAt: now,
      content: `Date: {{TODAY_DATE}}

Employee Name: {{EMPLOYEE_NAME}}
Squad ID: {{SQUAD_ID}}
Department: {{DEPARTMENT}}
Entity: {{ENTITY_NAME}}

Subject: Letter of Appointment & Joining Confirmation

Dear {{EMPLOYEE_NAME}},

Further to your acceptance of our offer, we formally welcome you to {{ENTITY_NAME}} as {{DESIGNATION}} effective {{JOINING_DATE}}.

Your official Squad ID is {{SQUAD_ID}} and your workplace email ID is {{COMPANY_EMAIL}}. You will complete your standard probation and onboarding orientation with your department head.

We wish you a fulfilling and impactful journey with Shreyas Media.

Sincerely,
People & Culture Team
{{ENTITY_NAME}}`,
    },
    {
      id: 'ltr-experience',
      title: 'Experience Certificate',
      category: 'Experience Letter',
      entityScope: 'ALL',
      googleDocsUrl: 'https://docs.google.com/document/u/0/',
      hrNotes:
        'Issue only after Exit Checklist clearance and Full & Final settlement sign-off from Finance & Accounts.',
      updatedBy: 'HR Admin',
      updatedAt: now,
      content: `Date: {{TODAY_DATE}}

TO WHOMSOEVER IT MAY CONCERN

This is to certify that {{EMPLOYEE_NAME}} (Squad ID: {{SQUAD_ID}}) was employed with {{ENTITY_NAME}} from {{JOINING_DATE}} to {{EXIT_DATE}}. At the time of relieving, the designation held was {{DESIGNATION}} in the {{DEPARTMENT}} department.

During the tenure with us, {{EMPLOYEE_NAME}} demonstrated professionalism, creativity, and commitment to assigned responsibilities.

We wish {{EMPLOYEE_NAME}} continued success in all future endeavors.

For {{ENTITY_NAME}},
Authorized Signatory
Human Resources`,
    },
    {
      id: 'ltr-exit',
      title: 'Exit / Relieving Letter',
      category: 'Exit Letter',
      entityScope: 'ALL',
      googleDocsUrl: 'https://docs.google.com/document/u/0/',
      hrNotes:
        'Use for voluntary resignations once laptops, SIMs, ID cards, and access credentials are handed over in the Exit Checklist.',
      updatedBy: 'HR Admin',
      updatedAt: now,
      content: `Date: {{TODAY_DATE}}

To,
{{EMPLOYEE_NAME}}
Squad ID: {{SQUAD_ID}}

Subject: Acceptance of Resignation & Relieving Letter

Dear {{EMPLOYEE_NAME}},

With reference to your resignation, we confirm that you have been relieved from your duties as {{DESIGNATION}} ({{DEPARTMENT}}) at {{ENTITY_NAME}} effective from the close of business hours on {{EXIT_DATE}}.

All company assets and exit clearance formalities have been recorded as complete. Your full and final settlement (if pending) will be processed as per the standard payroll cycle.

Thank you for your contributions to {{ENTITY_NAME}}. We wish you the very best ahead.

Sincerely,
Human Resources
{{ENTITY_NAME}}`,
    },
    {
      id: 'ltr-termination',
      title: 'Termination of Employment Letter',
      category: 'Termination Letter',
      entityScope: 'ALL',
      googleDocsUrl: 'https://docs.google.com/document/u/0/',
      hrNotes:
        'Requires written Management approval prior to issuance. Attach the signed copy under Exit Letters in the employee profile and Past Squad.',
      updatedBy: 'HR Admin',
      updatedAt: now,
      content: `Date: {{TODAY_DATE}}

To,
{{EMPLOYEE_NAME}}
Squad ID: {{SQUAD_ID}}
{{ADDRESS}}

Subject: Notice of Termination of Employment

Dear {{EMPLOYEE_NAME}},

This letter serves as formal confirmation that your employment as {{DESIGNATION}} in the {{DEPARTMENT}} department with {{ENTITY_NAME}} is terminated effective {{EXIT_DATE}}, pursuant to company policy and management review.

Please ensure immediate handover of all company assets, devices, credentials, and confidential files to the HR & Operations team. Applicable dues, if any, will be settled as per company policy after asset clearance.

You remain bound by confidentiality and non-disclosure obligations entered into during your employment.

Sincerely,
Human Resources
{{ENTITY_NAME}}`,
    },
  ];
}
