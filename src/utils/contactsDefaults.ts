import type { ContactCategory, ContactRecord } from '../types/employee';

export const CONTACTS_STORAGE_KEY = 'shreyas_hrms_contacts_v1';

export const CONTACT_CATEGORIES: ContactCategory[] = [
  'Vendor',
  'Client',
  'Agency',
  'Candidate',
  'Bank',
  'Insurance',
  'Emergency',
  'Legal',
  'Government',
  'Other',
];

export const CONTACT_CATEGORY_STYLES: Record<ContactCategory, string> = {
  Vendor: 'bg-[#fef7e0] text-[#9a6700]',
  Client: 'bg-[#e8f0fe] text-[#0b57d0]',
  Agency: 'bg-[#f3e8fd] text-[#7b1fa2]',
  Candidate: 'bg-[#e6f4ea] text-[#0c6b3a]',
  Bank: 'bg-[#e4f7fb] text-[#006a78]',
  Insurance: 'bg-[#e8f0fe] text-[#1a4fa0]',
  Emergency: 'bg-[#fce8e6] text-[#b3261e]',
  Legal: 'bg-[#f1f3f4] text-[#3c4043]',
  Government: 'bg-[#eef2f6] text-[#334155]',
  Other: 'bg-[#f0f4f9] text-[#444746]',
};

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}
