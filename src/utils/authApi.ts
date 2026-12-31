import { requestSignal } from './requestTimeout';
import type { PermissionKey } from '../types/employee';
export interface ActiveSession {
  username: string;
  displayName: string;
  roleName: string;
  permissions: PermissionKey[] | null;
  kind: 'admin';
}

export const API_HEADERS = { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS' };

export async function readApiJson<T>(response: Response): Promise<T> {
  if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
    throw new Error('The Node.js backend did not return JSON. Deploy the complete HRMS web app, not only its frontend.');
  }
  try { return await response.json() as T; }
  catch { throw new Error('The backend returned an invalid response.'); }
}

export async function getAdminSession(signal?: AbortSignal): Promise<ActiveSession | null> {
  const response = await fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store', signal:requestSignal(signal) });
  if (response.status === 401) return null;
  const result = await readApiJson<{ session?: ActiveSession; error?: string }>(response);
  if (!response.ok) throw new Error(result.error || 'Unable to verify the server session.');
  return result.session?.kind === 'admin' && (result.session.roleName === 'Super Admin' && result.session.permissions === null || Array.isArray(result.session.permissions)) ? result.session : null;
}

export async function signInAdmin(username: string, password: string): Promise<ActiveSession> {
  const response = await fetch('/api/auth/login', {
    method: 'POST', credentials: 'same-origin', headers: API_HEADERS, signal:requestSignal(),
    body: JSON.stringify({ username, password }),
  });
  const result = await readApiJson<{ session?: ActiveSession; error?: string }>(response);
  if (!response.ok || !result.session || result.session.kind !== 'admin') {
    throw new Error(result.error || 'Sign-in failed.');
  }
  return result.session;
}

export async function signOutAdmin(): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST', credentials: 'same-origin', headers: API_HEADERS, signal:requestSignal(),
  });
  const result = await readApiJson<{ ok?: boolean; error?: string }>(response);
  if (!response.ok || !result.ok) throw new Error(result.error || 'Sign-out failed. Try again.');
}
