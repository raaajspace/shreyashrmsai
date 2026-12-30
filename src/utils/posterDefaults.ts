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

export function createDefaultPosterTemplates(): PosterTemplate[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tpl-bday-midnight-gold',
      name: 'Shreyas Royal Gold Birthday',
      occasion: 'Birthday',
      aspectRatio: '1:1',
      primaryColor: '#0b1933',
      accentColor: '#f4b400',
      textColor: '#ffffff',
      stylePrompt:
        'Luxury modern editorial corporate birthday celebration poster for Shreyas Media. Deep midnight navy background with subtle warm champagne gold bokeh lights, geometric starburst ribbons, crisp balanced composition, clean open space for headline and circular portrait frame, high-end agency aesthetic, no messy clipart.',
      headlineTemplate: 'Happy Birthday, {{FIRST_NAME}}!',
      subtextTemplate:
        'Wishing you a year filled with bold creativity, joy, and unstoppable wins! Cheers from the entire {{ENTITY}} Squad.',
      footerText: 'SHREYAS MEDIA SQUAD CELEBRATIONS',
      updatedAt: now,
    },
    {
      id: 'tpl-bday-bright-m3',
      name: 'Bright Studio Confetti Birthday',
      occasion: 'Birthday',
      aspectRatio: '4:5',
      primaryColor: '#0b57d0',
      accentColor: '#ff7043',
      textColor: '#ffffff',
      stylePrompt:
        'Vibrant joyful modern graphic studio birthday poster with cobalt blue gradient background, colorful minimalist confetti shapes, warm sunlight glow, sleek media agency design language, crisp clean margins.',
      headlineTemplate: 'Cheers to You, {{NAME}}!',
      subtextTemplate:
        'May your special day be as awesome as the energy you bring to {{DEPARTMENT}} every single day!',
      footerText: 'WITH LOVE FROM SHREYAS SQUAD',
      updatedAt: now,
    },
    {
      id: 'tpl-anniv-emerald',
      name: 'Work Anniversary Milestone',
      occasion: 'Work Anniversary',
      aspectRatio: '1:1',
      primaryColor: '#064e3b',
      accentColor: '#d4af37',
      textColor: '#ffffff',
      stylePrompt:
        'Prestigious modern corporate work anniversary milestone poster. Rich emerald green background with refined brushed gold geometric arcs and soft celebratory shimmer, sleek executive agency design, balanced negative space for employee portrait and tenure number.',
      headlineTemplate: 'Happy {{YEARS}} Year Anniversary!',
      subtextTemplate:
        'Thank you {{NAME}} ({{DESIGNATION}}) for your dedication, leadership, and impact at {{ENTITY}}. Here is to many more milestones ahead!',
      footerText: 'SHREYAS MEDIA · MILESTONE CELEBRATION',
      updatedAt: now,
    },
    {
      id: 'tpl-welcome-clean',
      name: 'Hola New Squad Member',
      occasion: 'Welcome',
      aspectRatio: '4:5',
      primaryColor: '#1f2937',
      accentColor: '#38bdf8',
      textColor: '#ffffff',
      stylePrompt:
        'Trendy modern agency welcome aboard poster. Sleek charcoal gradient backdrop with electric sky-blue dynamic swoosh lines and subtle halftone glow, crisp minimalist layout leaving room for a circular portrait and bold welcome title.',
      headlineTemplate: 'Welcome Aboard, {{FIRST_NAME}}!',
      subtextTemplate:
        'Thrilled to have {{NAME}} join {{ENTITY}} as {{DESIGNATION}} in {{DEPARTMENT}}.',
      footerText: 'HOLA! WELCOME TO SHREYAS SQUAD',
      updatedAt: now,
    },
    {
      id: 'tpl-festival-warm',
      name: 'Festive Squad Greetings',
      occasion: 'Festival',
      aspectRatio: '1:1',
      primaryColor: '#5c1414',
      accentColor: '#f59e0b',
      textColor: '#fffbeb',
      stylePrompt:
        'Warm elegant Indian festival greeting poster for a modern media agency. Deep maroon velvet gradient with subtle golden mandala patterns and glowing warm diya lights, clean refined borders, editorial celebration aesthetic.',
      headlineTemplate: 'Warm Festive Wishes!',
      subtextTemplate:
        'Wishing you and your loved ones peace, prosperity, and endless celebration from the entire Shreyas Media family.',
      footerText: 'SHREYAS MEDIA GROUP',
      updatedAt: now,
    },
  ];
}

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
