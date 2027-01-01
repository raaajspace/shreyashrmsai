/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState,lazy,Suspense,Component,type ReactNode } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
const PublicJobs=lazy(()=>import('./components/PublicJobs'));
const PublicHola=lazy(()=>import('./components/PublicHola').then(m=>({default:m.PublicHola})));
import { ScopedDashboard } from './components/ScopedDashboard';
import { LoginScreen } from './components/LoginScreen';
import { getAdminSession, signOutAdmin, type ActiveSession } from './utils/authApi';

const EmployeePortal=lazy(()=>import('./components/EmployeePortal').then(m=>({default:m.EmployeePortal})));
import {getEmployeeSession,signOutEmployee,type EmployeeSession} from './utils/employeePortalApi';

export type { ActiveSession } from './utils/authApi';

export default function App() {
  const publicMode=window.location.pathname==='/hola'||window.location.pathname==='/hola/preview'||new URLSearchParams(window.location.search).has('hola');
  const jobsMode=/^\/jobs(?:\/[^/]+)?\/?$/.test(window.location.pathname);
  const employeeMode = /^\/employee\/?$/.test(window.location.pathname);
  const [session, setSession] = useState<ActiveSession | EmployeeSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError,setSessionError]=useState(false),[attempt,setAttempt]=useState(0);

  useEffect(() => {
    if(publicMode||jobsMode)return;
    const controller = new AbortController();
    setCheckingSession(true);setSessionError(false);
    // Never accept the old client-forgeable session as authentication.
    try {
      window.sessionStorage.removeItem('shreyas_hrms_session_v2');
      window.sessionStorage.removeItem('shreyas_hrms_user');
    } catch { /* storage unavailable */ }
    (employeeMode ? getEmployeeSession(controller.signal) : getAdminSession(controller.signal))
      .then(value => { if (!controller.signal.aborted) setSession(value); })
      .catch(() => { if (!controller.signal.aborted) setSessionError(true); })
      .finally(() => { if (!controller.signal.aborted) setCheckingSession(false); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    let checking=false;
    const check = () => {
      if(checking||document.hidden)return;checking=true;
      (session.kind==='employee'?getEmployeeSession(controller.signal):getAdminSession(controller.signal))
        .then(value => { if (!controller.signal.aborted && !value) setSession(null); })
        .catch(() => { /* transient connection error: retain current session */ }).finally(()=>{checking=false});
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

  if(jobsMode)return <RouteBoundary><Suspense fallback={<RouteLoading/>}><PublicJobs/></Suspense></RouteBoundary>;
  if(publicMode)return <RouteBoundary><Suspense fallback={<RouteLoading/>}><PublicHola/></Suspense></RouteBoundary>;

  if (checkingSession) {
    return <main className="flex min-h-screen items-center justify-center bg-[#f0f4f9] text-[#3c4043]" role="status">Checking secure session…</main>;
  }
  if(sessionError)return <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f0f4f9] p-6 text-center"><h1 className="text-xl font-semibold">Unable to connect to HRMS</h1><p role="alert">Your session could not be verified. Please check your connection and retry.</p><button className="rounded-full bg-[#0b57d0] px-6 py-3 text-white" onClick={()=>setAttempt(v=>v+1)}>Retry connection</button></main>;
  return (
    <RouteBoundary><Suspense fallback={<RouteLoading/>}><MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {session ? (
          session.kind==='employee'?<EmployeePortal key={session.employeeId} employeeId={session.employeeId} onSignOut={handleSignOut}/>:<ScopedDashboard key={"hosted-"+session.username} session={session} onSignOut={handleSignOut}/>
        ) : (
          <LoginScreen key="login" employeeMode={employeeMode} onSuccess={setSession} />
        )}
      </AnimatePresence>
    </MotionConfig></Suspense></RouteBoundary>
  );
}

function RouteLoading(){return <main role="status" className="min-h-screen grid place-items-center bg-[#101010] text-white">Opening Shreyas…</main>;}
class RouteBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<main className="min-h-screen grid place-content-center gap-3 p-6 text-center"><h1>Unable to open this page</h1><p>Reload to retry. Confirm any unsaved changes before leaving.</p><button className="rounded-full bg-black px-4 py-2 text-white" onClick={()=>{if(confirm('Reload this page? Unsaved changes may be lost.'))location.reload()}}>Reload page</button></main>:this.props.children;}
}
