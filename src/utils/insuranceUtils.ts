import type { Employee, InsuranceDetails } from '../types/employee';
import { getActiveModelChain, recordAiUsageTelemetry } from './aiRouter';
import { formatDate, formatINR, getFullName } from './hrms';

export interface ScannedInsuranceResult {
  provider: string;
  policyNumber: string;
  memberId: string;
  insuredName: string;
  age: number;
  gender: string;
  planType: string;
  sumInsured: number;
  validFrom: string;
  validTill: string;
  tpaContact: string;
  supportEmail: string;
}

export type InsuranceExpiryState = 'active' | 'expiring' | 'expired' | 'missing';

export function isPdfAttachment(
  url?: string,
  fileName?: string,
  mimeType?: string
): boolean {
  const mime = (mimeType || '').toLowerCase();
  const name = (fileName || '').toLowerCase();
  const safeUrl = (url || '').toLowerCase();
  return (
    mime === 'application/pdf' ||
    name.endsWith('.pdf') ||
    safeUrl.startsWith('data:application/pdf') ||
    safeUrl.endsWith('.pdf')
  );
}

export function normalizeInsuranceDate(raw?: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

export function getInsuranceExpiryStatus(
  validTill?: string,
  daysThreshold = 60
): { state: InsuranceExpiryState; daysLeft: number | null; label: string } {
  const normalized = normalizeInsuranceDate(validTill);
  if (!normalized) {
    return { state: 'missing', daysLeft: null, label: 'No Expiry Set' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${normalized}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { state: 'missing', daysLeft: null, label: 'Invalid Date' };
  }
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { state: 'expired', daysLeft: diffDays, label: `Expired ${Math.abs(diffDays)}d ago` };
  }
  if (diffDays === 0) {
    return { state: 'expiring', daysLeft: 0, label: 'Expires Today' };
  }
  if (diffDays <= daysThreshold) {
    return { state: 'expiring', daysLeft: diffDays, label: `Expires in ${diffDays}d` };
  }
  return { state: 'active', daysLeft: diffDays, label: 'Active' };
}

export function fileToBase64Payload(file: File): Promise<{
  base64Data: string;
  dataUrl: string;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      const lowerName = file.name.toLowerCase();
      let mimeType = file.type;
      if (!mimeType && lowerName.endsWith('.pdf')) mimeType = 'application/pdf';
      if (!mimeType && lowerName.endsWith('.png')) mimeType = 'image/png';
      if (!mimeType && (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg'))) {
        mimeType = 'image/jpeg';
      }
      resolve({ base64Data, dataUrl, mimeType });
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function scanInsuranceCardFile(payload: {
  fileName: string;
  mimeType: string;
  base64Data: string;
}): Promise<ScannedInsuranceResult> {
  const modelChain = getActiveModelChain('scan');
  const response = await fetch('/api/scan-insurance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS' },
    body: JSON.stringify({ ...payload, modelChain }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    extracted?: Partial<ScannedInsuranceResult>;
    modelUsed?: string;
    fallbackTrail?: Array<{ model: string; status: string; error?: string }>;
    error?: string;
  };
  recordAiUsageTelemetry({
    modelUsed: body.modelUsed,
    fallbackTrail: body.fallbackTrail,
  });
  if (!response.ok) {
    throw new Error(body.error || 'Unable to scan insurance card.');
  }
  const ex = body.extracted || {};
  return {
    provider: String(ex.provider || '').trim(),
    policyNumber: String(ex.policyNumber || '').trim(),
    memberId: String(ex.memberId || '').trim(),
    insuredName: String(ex.insuredName || '').trim(),
    age: Number(ex.age) > 0 ? Math.round(Number(ex.age)) : 0,
    gender: String(ex.gender || '').trim(),
    planType: String(ex.planType || '').trim(),
    sumInsured: Number(ex.sumInsured) > 0 ? Math.round(Number(ex.sumInsured)) : 0,
    validFrom: normalizeInsuranceDate(ex.validFrom),
    validTill: normalizeInsuranceDate(ex.validTill),
    tpaContact: String(ex.tpaContact || ex.supportEmail || '').trim(),
    supportEmail: String(ex.supportEmail || '').trim(),
  };
}

function tokenizeName(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function matchEmployeeFromInsurance(
  employees: Employee[],
  extracted: Partial<ScannedInsuranceResult>,
  fileName: string
): { employeeId: string; confidence: 'high' | 'medium' | 'none'; reason: string } {
  const cleanFile = fileName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanMember = (extracted.memberId || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  // 1. Existing member ID / UHID match
  if (cleanMember.length >= 5) {
    const byUhid = employees.find(
      (e) => (e.insurance.memberId || '').toLowerCase().replace(/[^a-z0-9]/g, '') === cleanMember
    );
    if (byUhid) {
      return { employeeId: byUhid.id, confidence: 'high', reason: `Matched UHID ${extracted.memberId}` };
    }
  }

  // 2. Squad ID inside filename
  const bySquad = employees.find((e) => {
    const sid = e.squadId.toLowerCase().replace(/[^a-z0-9]/g, '');
    return sid.length >= 4 && cleanFile.includes(sid);
  });
  if (bySquad) {
    return { employeeId: bySquad.id, confidence: 'high', reason: `Matched Squad ID ${bySquad.squadId}` };
  }

  // 3. Name matching (card insuredName handles "SURNAME FIRSTNAME" too)
  const nameTokens = tokenizeName(extracted.insuredName || '');
  if (nameTokens.length > 0) {
    let bestEmp: Employee | null = null;
    let bestScore = 0;

    for (const emp of employees) {
      const empTokens = tokenizeName(`${getFullName(emp)} ${emp.nickname}`);
      if (empTokens.length === 0) continue;
      const overlap = nameTokens.filter((t) => empTokens.includes(t)).length;
      const exactSet =
        overlap === nameTokens.length &&
        empTokens.filter((t) => nameTokens.includes(t)).length >= Math.min(2, empTokens.length);
      let score = overlap / Math.max(1, Math.min(nameTokens.length, empTokens.length));
      if (exactSet) score += 0.5;
      if (emp.status === 'Active') score += 0.05;
      if (score > bestScore && overlap >= 1) {
        bestScore = score;
        bestEmp = emp;
      }
    }

    if (bestEmp && bestScore >= 1.2) {
      return {
        employeeId: bestEmp.id,
        confidence: 'high',
        reason: `Matched card name "${extracted.insuredName}"`,
      };
    }
    if (bestEmp && bestScore >= 0.55) {
      return {
        employeeId: bestEmp.id,
        confidence: 'medium',
        reason: `Partial match for "${extracted.insuredName}"`,
      };
    }
  }

  return { employeeId: '', confidence: 'none', reason: 'Select employee to map this card' };
}

export function buildInsuranceShareMessage(
  employee: Employee,
  insurance: InsuranceDetails
): string {
  return [
    `*Shreyas Media — Group Health Insurance Card*`,
    `Employee: ${getFullName(employee)} (${employee.squadId})`,
    insurance.insuredName ? `Name on Card: ${insurance.insuredName}` : '',
    `Provider: ${insurance.provider || '—'}`,
    `Plan: ${insurance.planType || '—'}`,
    `Policy No: ${insurance.policyNumber || '—'}`,
    `UHID / Member ID: ${insurance.memberId || '—'}`,
    insurance.sumInsured > 0 ? `Sum Insured: ${formatINR(insurance.sumInsured)}` : '',
    `Valid Till: ${insurance.validTill ? formatDate(insurance.validTill) : '—'}`,
    insurance.tpaContact ? `TPA / Support: ${insurance.tpaContact}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
