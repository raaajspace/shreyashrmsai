/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import {PublicHola} from './components/PublicHola';
import { ScopedDashboard } from './components/ScopedDashboard';
import { LoginScreen } from './components/LoginScreen';
import { getAdminSession, signOutAdmin, type ActiveSession } from './utils/authApi';

import {EmployeePortal} from './components/EmployeePortal';
import {getEmployeeSession,signOutEmployee,type EmployeeSession} from './utils/employeePortalApi';

export type { ActiveSession } from './utils/authApi';

export default function App() {
  const [session, setSession] = useState<ActiveSession | EmployeeSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    // Never accept the old client-forgeable session as authentication.
    try {
      window.sessionStorage.removeItem('shreyas_hrms_session_v2');
      window.sessionStorage.removeItem('shreyas_hrms_user');
    } catch { /* storage unavailable */ }
    (window.location.pathname==='/employee'?getEmployeeSession(controller.signal):getAdminSession(controller.signal).then<ActiveSession|EmployeeSession|null>(s=>s||getEmployeeSession(controller.signal)))
      .then(value => { if (!controller.signal.aborted) setSession(value); })
      .catch(() => { if (!controller.signal.aborted) setSession(null); })
      .finally(() => { if (!controller.signal.aborted) setCheckingSession(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    const check = () => {
      (session.kind==='employee'?getEmployeeSession(controller.signal):getAdminSession(controller.signal))
        .then(value => { if (!controller.signal.aborted && !value) setSession(null); })
        .catch(() => { /* transient connection error: retain current session */ });
    };
    const interval = window.setInterval(check, 60_000);
    window.addEventListener('focus', check);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', check);
    };
  }, [session]);

  const handleSignOut = async () => {
    try {
      if(session?.kind==='employee')await signOutEmployee();else await signOutAdmin();
      setSession(null);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Sign-out failed. Try again.');
    }
  };

  if(window.location.pathname === '/hola' || window.location.pathname === '/hola/preview' || new URLSearchParams(window.location.search).has('hola')) return <PublicHola/>;

  if (checkingSession) {
    return <main className="flex min-h-screen items-center justify-center bg-[#f0f4f9] text-[#3c4043]" role="status">Checking secure session…</main>;
  }
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {session ? (
          session.kind==='employee'?<EmployeePortal key={session.employeeId} employeeId={session.employeeId} onSignOut={handleSignOut}/>:<ScopedDashboard key={"hosted-"+session.username} session={session} onSignOut={handleSignOut}/>
        ) : (
          <LoginScreen key="login" onSuccess={setSession} />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
