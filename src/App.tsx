/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { ScopedDashboard } from './components/ScopedDashboard';
import { DashboardShell } from './components/DashboardShell';
import { LoginScreen } from './components/LoginScreen';
import { getAdminSession, signOutAdmin, type ActiveSession } from './utils/authApi';

export type { ActiveSession } from './utils/authApi';

export default function App() {
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    // Never accept the old client-forgeable session as authentication.
    try {
      window.sessionStorage.removeItem('shreyas_hrms_session_v2');
      window.sessionStorage.removeItem('shreyas_hrms_user');
    } catch { /* storage unavailable */ }
    getAdminSession(controller.signal)
      .then(value => { if (!controller.signal.aborted) setSession(value); })
      .catch(() => { if (!controller.signal.aborted) setSession(null); })
      .finally(() => { if (!controller.signal.aborted) setCheckingSession(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    const check = () => {
      getAdminSession(controller.signal)
        .then(value => { if (!controller.signal.aborted && !value) setSession(null); })
        .catch(() => { if (!controller.signal.aborted) setSession(null); });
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
      await signOutAdmin();
      setSession(null);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Sign-out failed. Try again.');
    }
  };

  // The legacy public flow trusted arbitrary invite tokens and wrote to browser
  // storage. Keep admin-side preview available, but block public submissions
  // until token validation, scoped storage and expiry are implemented.
  if (new URLSearchParams(window.location.search).has('hola')) {
    return <main className="flex min-h-screen items-center justify-center bg-[#f0f4f9] p-6">
      <div className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-medium">Onboarding temporarily unavailable</h1>
        <p className="mt-3 text-[#5f6368]">Contact your HR team. Public onboarding links are disabled during the secure administrator-only rollout.</p>
        <a href="/" className="mt-6 inline-block rounded-full bg-[#0b57d0] px-5 py-2 text-white">Return to sign in</a>
      </div>
    </main>;
  }

  if (checkingSession) {
    return <main className="flex min-h-screen items-center justify-center bg-[#f0f4f9] text-[#3c4043]" role="status">Checking secure session…</main>;
  }
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {session ? (session.permissions !== null ? (
          <ScopedDashboard key={"scoped-"+session.username} session={session} onSignOut={handleSignOut}/>
        ) : (
          <DashboardShell
            key="dashboard"
            username={session.username}
            displayName={session.displayName}
            roleName={session.roleName}
            permissions={session.permissions}
            onSignOut={handleSignOut}
          />
        )) : (
          <LoginScreen key="login" onSuccess={setSession} />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
