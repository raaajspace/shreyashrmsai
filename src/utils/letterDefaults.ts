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
