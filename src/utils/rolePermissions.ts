import type { PermissionKey } from '../types/employee.ts';
import { PERMISSION_GROUPS } from './settingsDefaults.ts';

// Department permissions extend the existing catalogue without changing workspace seed data.
export const ROLE_PERMISSION_GROUPS = PERMISSION_GROUPS.map(group => group.id === 'settings' ? { ...group, items: [{ key: 'settings.departments' as PermissionKey, label: 'Teams & Departments', description: 'Manage department names, scope, heads and availability' }, ...group.items] } : group);

export const EMPLOYEE_PORTAL_PERMISSIONS = ['employeePortal.configure','employeePortal.editUsername','employeePortal.resetPassword','employeePortal.toggleAccess'] as const satisfies readonly PermissionKey[];
export function canManageEmployeePortal(permissions: PermissionKey[] | null | undefined): boolean {
  return permissions === null || !!permissions?.some(k => (EMPLOYEE_PORTAL_PERMISSIONS as readonly PermissionKey[]).includes(k));
}

export const OWNER_ONLY: PermissionKey[] = ['settings.roles', 'settings.database'];
export const DELEGATABLE_PERMISSIONS = ROLE_PERMISSION_GROUPS.flatMap(g => g.items.map(i => i.key)).filter(k => !OWNER_ONLY.includes(k));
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
