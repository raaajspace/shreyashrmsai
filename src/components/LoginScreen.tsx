import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import squadCheer from '../assets/images/hola_squad_cheer_1798536298786.jpg';
import squadCreators from '../assets/images/hola_squad_creators_1798536298042.jpg';
import './squad.css';
import squadPhoto from '../assets/images/hola_squad_collab_1798536298696.jpg';
import { BrandMark } from './BrandMark';
import { OutlinedField } from './OutlinedField';

import { signInAdmin, type ActiveSession } from '../utils/authApi';

import {signInEmployee,type EmployeeSession} from '../utils/employeePortalApi';
interface LoginScreenProps { employeeMode?: boolean; onSuccess: (session: ActiveSession | EmployeeSession) => void; }
export const ADMINS_STORAGE_KEY = 'shreyas_hrms_admins_v1';

export function LoginScreen({ onSuccess, employeeMode = false }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [usernameError, setUsernameError] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const shakeControls = useAnimationControls();

  const triggerShake = () => {
    void shakeControls.start({
      x: [0, -7, 6, -4, 2, 0],
      transition: { duration: 0.36, ease: [0.36, 0.07, 0.19, 0.97] },
    });
  };

  const usernameInputRef = useRef<HTMLInputElement>(null);
  const passcodeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusTimer = window.setTimeout(() => {
      usernameInputRef.current?.focus();
    }, 180);
    return () => {
      window.clearTimeout(focusTimer);
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const trimmedUser = username.trim();
    const trimmedCode = passcode;

    let nextUserError = '';
    let nextCodeError = '';

    if (!trimmedUser) {
      nextUserError = 'Enter a username';
    }
    if (employeeMode?trimmedCode.length<4:! /^[0-9]{4}$/.test(trimmedCode)) {
      nextCodeError = employeeMode?'Enter your employee password':'Enter your four-digit passcode';
    }

    if (nextUserError || nextCodeError) {
      setUsernameError(nextUserError);
      setPasscodeError(nextCodeError);
      triggerShake();
      if (nextUserError) {
        usernameInputRef.current?.focus();
      } else {
        passcodeInputRef.current?.focus();
      }
      return;
    }

    setUsernameError('');
    setPasscodeError('');
    setSubmitting(true);

    try {
      const session = await (employeeMode?signInEmployee(trimmedUser,passcode):signInAdmin(trimmedUser, passcode));
      onSuccess(session);
    } catch (err) {
      setPasscodeError(err instanceof Error ? err.message : 'Sign-in failed.');
      passcodeInputRef.current?.focus();
      triggerShake();
    } finally {
      setSubmitting(false);
    }
  };

  const handleClear = () => {
    setUsername('');
    setPasscode('');
    setUsernameError('');
    setPasscodeError('');
    usernameInputRef.current?.focus();
  };

  const hasContent = username.length > 0 || passcode.length > 0 || usernameError || passcodeError;

  if (employeeMode) return (
    <main className="squad-login min-h-screen px-4 py-5 sm:p-8 text-white">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex items-center justify-between px-2 sm:px-4">
          <BrandMark variant="squad" size={48}/>
          <span className="font-display text-sm font-semibold">Employee Portal</span>
        </header>
        <div className="grid overflow-hidden rounded-[32px] bg-[#050505] p-3 sm:p-5 md:grid-cols-2 gap-4">
          <div className="relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[24px] px-6 py-8 sm:p-9 md:min-h-[510px]">
            <div aria-hidden="true" className="absolute inset-0 bg-black">
              <div className="squad-login-collage"><img src={squadPhoto} alt=""/><img src={squadCheer} alt=""/><img src={squadCreators} alt=""/></div>
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/20"/>
            </div>
            <div className="relative z-10">
              <h1 className="mt-6 max-w-md font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.045em] text-white sm:text-5xl md:text-6xl">Hola, <span className="text-[#FFD21F]">Squad!</span></h1>
              <p className="mt-3 max-w-xs text-base text-neutral-200">Your profile, payslips, insurance and requests. All in one place.</p>
            </div>
            <p className="relative z-10 mt-6 font-hand text-2xl font-bold text-[#FFD21F]">#ShreyasSquad</p>
          </div>
          <motion.form noValidate onSubmit={handleSubmit} animate={shakeControls} className="flex min-w-0 flex-col justify-center rounded-[24px] bg-[#171717] px-6 py-9 sm:p-10 lg:p-12">
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Welcome back.</h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-400">Sign in with the username and password provided by HR.</p>
            <label className="mt-8 block text-sm font-semibold" htmlFor="employee-username">Username</label>
            <input id="employee-username" name="username" ref={usernameInputRef} autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={e=>{setUsername(e.target.value);setUsernameError('');}} disabled={submitting} aria-invalid={!!usernameError} aria-describedby={usernameError?'employee-username-error':undefined} className="mt-2 h-13 w-full rounded-xl border border-black/20 bg-[#292929] text-white px-4 outline-none focus:border-[#FFD21F] focus:ring-2 focus:ring-[#FFD21F]/20"/>
            {usernameError&&<p id="employee-username-error" role="alert" className="mt-1 text-sm text-red-700">{usernameError}</p>}
            <label className="mt-5 block text-sm font-semibold" htmlFor="employee-password">Password</label>
            <div className="relative mt-2">
              <input id="employee-password" name="password" ref={passcodeInputRef} type={showPasscode?'text':'password'} autoComplete="current-password" maxLength={128} value={passcode} onChange={e=>{setPasscode(e.target.value);setPasscodeError('');}} disabled={submitting} aria-invalid={!!passcodeError} aria-describedby={passcodeError?'employee-password-error':undefined} className="h-13 w-full rounded-xl border border-black/20 bg-[#292929] text-white px-4 pr-13 outline-none focus:border-[#FFD21F] focus:ring-2 focus:ring-[#FFD21F]/20"/>
              <button type="button" aria-label={showPasscode?'Hide password':'Show password'} disabled={submitting} onClick={()=>setShowPasscode(v=>!v)} className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl hover:bg-neutral-100">{showPasscode?<EyeOff size={18}/>:<Eye size={18}/>}</button>
            </div>
            {passcodeError&&<p id="employee-password-error" role="alert" className="mt-1 text-sm text-red-700">{passcodeError}</p>}
            <button type="submit" disabled={submitting} className="mt-7 flex min-h-13 items-center justify-between gap-3 rounded-[15px] bg-[#FFD21F] px-4 py-3 font-bold text-black transition hover:bg-yellow-300 disabled:opacity-60">
              <span>{submitting?'Signing in…':'Sign in'}</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#FFD21F] text-black"><ArrowRight size={19}/></span>
            </button>
            <p className="mt-5 text-sm text-neutral-400">Need access or forgot your password? Contact HR.</p>
          </motion.form>
        </div>
        <footer className="px-2 py-5 text-center text-xs text-neutral-400">© {new Date().getFullYear()} Shreyas Squad</footer>
      </div>
    </main>
  );

  return (
    <motion.div
      key="login-view"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.985, y: -8 }}
      transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
      className="flex min-h-screen w-full flex-col items-center justify-center bg-[#f0f4f9] px-4 py-10 sm:px-6"
    >
      <div className="w-full max-w-[920px]">
        <motion.main
          initial={{ opacity: 0, y: 20, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-[28px] bg-white px-7 py-9 shadow-[0_1px_2px_rgba(60,64,67,0.06),0_6px_24px_rgba(60,64,67,0.06)] sm:px-10 sm:py-11 lg:px-12 lg:py-12"
        >
          {/* Material 3 top progress indicator during credential verification */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-transparent"
          >
            <AnimatePresence>
              {submitting && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="h-full w-full bg-[#d3e3fd]"
                >
                  <div className="m3-progress-runner h-full w-full bg-[#0b57d0]" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <motion.div
            animate={
              submitting
                ? { opacity: 0.62 }
                : { opacity: 1 }
            }
            transition={{ duration: 0.2 }}
            className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-12"
          >
            {/* Left identity column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-between md:col-span-5 lg:col-span-6"
            >
              <div>
                <motion.div
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28, delay: 0.08 }}
                  className="mb-6 inline-flex items-center gap-3"
                >
                  <BrandMark variant="group" size={68} />
                </motion.div>

                <h1
                  className="font-display text-[32px] font-medium leading-[1.18] tracking-[-0.025em] text-[#1f1f1f] sm:text-[36px]"
                  style={{ textWrap: 'balance' }}
                >
                  {employeeMode?'Employee Portal':'Administrator Sign in'}
                </h1>

                <p className="mt-3 max-w-[32ch] text-[15px] leading-[1.55] text-[#444746]">
                  {employeeMode?'Sign in with the username and password issued by HR.':'Sign in with your administrator username and four-digit passcode.'}
                </p>
                <p className="mt-6 text-[13px] text-[#5f6368]">
                  {employeeMode?'Access your own records and submit requests.':'Administrator access is determined by the assigned role and permissions.'}
                </p>
                <a href="/employee" className="mt-5 inline-block text-sm font-medium text-[#0b57d0] hover:underline">Employee Portal sign in</a>
              </div>
            </motion.div>

            {/* Right form column */}
            <motion.form
              noValidate
              onSubmit={handleSubmit}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="md:col-span-7 lg:col-span-6"
            >
              <motion.div
                animate={shakeControls}
                className="flex h-full flex-col justify-between"
              >
              <div className="flex flex-col gap-5 pt-1 md:pt-2">
                <OutlinedField
                  inputRef={usernameInputRef}
                  label={employeeMode?"Employee username":"Administrator Username"}
                  name="username"
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  value={username}
                  disabled={submitting}
                  error={usernameError}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (usernameError) setUsernameError('');
                  }}
                />

                <OutlinedField
                  inputRef={passcodeInputRef}
                  label={employeeMode?"Password":"4-digit passcode"}
                  name="passcode"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  inputMode={employeeMode?"text":"numeric"}
                  pattern={employeeMode?undefined:"[0-9]{4}"}
                  maxLength={employeeMode?128:4}
                  value={passcode}
                  disabled={submitting}
                  error={passcodeError}
                  className={showPasscode ? 'tabular-nums tracking-[0.08em]' : 'tracking-[0.2em]'}
                  onChange={(e) => {
                    setPasscode(employeeMode?e.target.value:e.target.value.replace(/[^0-9]/g, '').slice(0, 4));
                    if (passcodeError) setPasscodeError('');
                  }}
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPasscode((prev) => !prev)}
                      disabled={submitting}
                      aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[#444746] transition-colors duration-150 hover:bg-[#f0f4f9] hover:text-[#1f1f1f] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0b57d0] disabled:opacity-50"
                    >
                      {showPasscode ? (
                        <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  }
                />

                <p className="text-[13px] leading-[1.45] text-[#5f6368]">
                  Authorized personnel only. Contact your Shreyas Media administrator if you need access.
                </p>
              </div>

              <div className="mt-9 flex items-center justify-end gap-3">
                <AnimatePresence initial={false}>
                  {hasContent && !submitting && (
                    <motion.button
                      type="button"
                      onClick={handleClear}
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 6 }}
                      transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                      className="h-10 rounded-full px-5 text-[14px] font-medium text-[#0b57d0] transition-colors duration-150 hover:bg-[#e8f0fe] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b57d0] whitespace-nowrap shrink-0"
                    >
                      Clear
                    </motion.button>
                  )}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileHover={submitting ? undefined : { scale: 1.015 }}
                  whileTap={submitting ? undefined : { scale: 0.975 }}
                  transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
                  className="inline-flex h-10 min-w-[96px] items-center justify-center rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white shadow-[0_1px_2px_rgba(11,87,208,0.2)] transition-colors duration-150 hover:bg-[#0842a0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b57d0] disabled:cursor-default disabled:bg-[#0b57d0]/85 whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Signing in…' : 'Next'}
                </motion.button>
              </div>
              </motion.div>
            </motion.form>
          </motion.div>
        </motion.main>

        {/* Quiet Google-style metadata row below card */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.22 }}
          className="mt-4 flex flex-wrap items-center justify-between gap-4 px-3 text-[12px] text-[#444746]"
        >
          <span>Shreyas Media · Human Resource Management</span>
          <span>© {new Date().getFullYear()} Shreyas Media</span>
        </motion.footer>
      </div>
    </motion.div>
  );
}
