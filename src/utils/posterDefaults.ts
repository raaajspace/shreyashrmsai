import type {
  Employee,
  PosterAspectRatio,
  PosterOccasion,
  PosterTemplate,
} from '../types/employee';
import { getDaysUntilAnnualEvent, getFullName } from './hrms';

export const POSTER_TEMPLATES_STORAGE_KEY = 'shreyas_hrms_poster_templates_v1';
export const GENERATED_POSTERS_STORAGE_KEY = 'shreyas_hrms_generated_posters_v1';

export const POSTER_OCCASIONS: PosterOccasion[] = [
  'Birthday',
  'Work Anniversary',
  'Festival',
  'Welcome',
  'Custom',
];

export const POSTER_ASPECT_RATIOS: Array<{ id: PosterAspectRatio; label: string; w: number; h: number }> = [
  { id: '1:1', label: '1:1 Square (WhatsApp / IG)', w: 1080, h: 1080 },
  { id: '4:5', label: '4:5 Portrait (Feed Post)', w: 1080, h: 1350 },
  { id: '9:16', label: '9:16 Story (Status / Reel)', w: 1080, h: 1920 },
  { id: '16:9', label: '16:9 Landscape (TV / Mail)', w: 1280, h: 720 },
];

export function interpolatePosterText(
  template: string,
  emp: Employee | null,
  customYears?: number
): string {
  if (!emp) return template;
  const fullName = getFullName(emp);
  const years =
    customYears && customYears > 0
      ? customYears
      : Math.max(1, getDaysUntilAnnualEvent(emp.joiningDate).yearsCompleting || 1);
  const map: Record<string, string> = {
    '{{NAME}}': fullName,
    '{{FIRST_NAME}}': emp.firstName || fullName.split(' ')[0] || fullName,
    '{{NICKNAME}}': emp.nickname || emp.firstName || fullName,
    '{{SQUAD_ID}}': emp.squadId || 'SQUAD',
    '{{DESIGNATION}}': emp.designation || 'Team Member',
    '{{DEPARTMENT}}': emp.department || 'Shreyas Squad',
    '{{ENTITY}}': emp.entity || 'Shreyas Media',
    '{{YEARS}}': String(years),
  };
  let out = template;
  for (const [key, val] of Object.entries(map)) {
    out = out.split(key).join(val);
  }
  return out;
}

export function parsePosterCommand(
  command: string,
  employees: Employee[]
): { employee: Employee | null; occasion: PosterOccasion | null } {
  const lower = command.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, '');

  let occasion: PosterOccasion | null = null;
  if (/birthday|bday|b'day/.test(lower)) occasion = 'Birthday';
  else if (/anniv|milestone|work year/.test(lower)) occasion = 'Work Anniversary';
  else if (/welcome|hola|new joiner|onboarding/.test(lower)) occasion = 'Welcome';
  else if (/festiv|diwali|pongal|ugadi|eid|christmas|new year|holi/.test(lower)) occasion = 'Festival';

  // Try matching by Squad ID first
  let matched =
    employees.find((e) => {
      const sid = e.squadId.toLowerCase().replace(/[^a-z0-9]/g, '');
      return sid.length >= 4 && compact.includes(sid);
    }) || null;

  // Fallback: match by full name or unique first/nickname
  if (!matched) {
    matched =
      employees.find((e) => {
        const full = getFullName(e).toLowerCase();
        return full.length >= 4 && lower.includes(full);
      }) ||
      employees.find((e) => {
        const fn = (e.firstName || '').toLowerCase();
        const nick = (e.nickname || '').toLowerCase();
        return (
          (fn.length >= 4 && new RegExp(`\\b${fn}\\b`).test(lower)) ||
          (nick.length >= 4 && new RegExp(`\\b${nick}\\b`).test(lower))
        );
      }) ||
      null;
  }

  return { employee: matched, occasion };
}
