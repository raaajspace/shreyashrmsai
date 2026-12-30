import type { PermissionKey } from '../types/employee.ts';
import { ALL_PERMISSION_KEYS } from './settingsDefaults.ts';

export const OWNER_ONLY: PermissionKey[] = ['settings.roles', 'settings.database'];
export const DELEGATABLE_PERMISSIONS = ALL_PERMISSION_KEYS.filter(k => !OWNER_ONLY.includes(k));
const known = new Set<string>(DELEGATABLE_PERMISSIONS);
export function parsePermissions(raw: unknown): PermissionKey[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > DELEGATABLE_PERMISSIONS.length ||
      raw.some(k => typeof k !== 'string' || !known.has(k)) || new Set(raw).size !== raw.length) return null;
  return raw as PermissionKey[];
}

// Bulk imports contain personal, banking, salary and insurance columns.
export function canBulkImport(p: PermissionKey[] | null): boolean {
  return !p || (['squad.invite','squad.publishDrafts','profile.editPersonal','payroll.configureSalary','insurances.manage'] as PermissionKey[]).every(k=>p.includes(k));
}
