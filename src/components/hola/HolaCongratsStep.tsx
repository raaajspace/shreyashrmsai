import { ArrowUpRight, CheckCircle2, Sparkles } from 'lucide-react';
import squadCheerImg from '../../assets/images/hola_squad_cheer_1798536298786.jpg';
import { CONGRATS_MILESTONES } from './holaData';

interface HolaCongratsStepProps {
  displayName: string;
  sessionRef: string;
  onExitPreview?: () => void;
  isAdminPreview?: boolean;
  onRestart?: () => void;
}

export function HolaCongratsStep({
  displayName,
  sessionRef,
  onExitPreview,
  isAdminPreview = false,
  onRestart,
}: HolaCongratsStepProps) {
  return (
    <div>
      {/* Obsidian Celebration Hero */}
      <section className="px-2 sm:px-4 pt-4 pb-8">
        <div className="max-w-[1408px] mx-auto bg-[#050505] text-white rounded-[36px] sm:rounded-[44px] px-6 sm:px-12 lg:px-16 py-12 sm:py-16 lg:py-20 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-20 w-[460px] h-[460px] rounded-full blur-3xl opacity-30"
            style={{
              background:
                'radial-gradient(circle, #00F0B5 0%, rgba(255,210,31,0.38) 52%, rgba(5,5,5,0) 75%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 right-0 w-[480px] h-[480px] rounded-full blur-3xl opacity-30"
            style={{
              background:
                'radial-gradient(circle, #D6155F 0%, rgba(255,210,31,0.3) 55%, rgba(5,5,5,0) 75%)',
            }}
          />

          <div className="relative z-10 max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium text-neutral-400 tabular-nums">
                <span>Step 05 of 05</span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-[#00F0B5]">Onboarding Complete</span>
                <span aria-hidden="true">·</span>
                <span>Ref {sessionRef}</span>
              </div>

              <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[58px] font-extrabold tracking-[-0.03em] leading-[1.04] text-white text-balance">
                Congratulations{displayName ? `, ${displayName}` : ''}! You're Now Part of the Squad.
              </h1>
              <h2 className="mt-4 font-hand text-3xl sm:text-4xl font-bold text-[#FFD21F] leading-tight">
                Welcome to #ShreyasSquad
              </h2>

              <div className="mt-6 space-y-3.5 text-base sm:text-[17px] text-neutral-300 leading-relaxed max-w-2xl">
                <p className="text-white font-semibold">
                  Your joining form has been submitted successfully.
                </p>
                <p>
                  A new journey begins today — a journey of creativity, collaboration, learning,
                  innovation and extraordinary experiences.
                </p>
                <p>
                  We are excited to have you as part of the Shreyas family and look forward to the
                  ideas, energy and talent you bring to our organisation.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-[28px] overflow-hidden border border-white/10 bg-neutral-950 aspect-[4/3] shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
                <img
                  src={squadCheerImg}
                  alt="Shreyas Squad celebrating together"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Milestones & What's Next */}
      <section className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <article className="lg:col-span-7 bg-white rounded-[32px] border border-black/[0.06] p-7 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-sm font-semibold text-[#D6155F]">Milestones Completed</p>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-black">
                Your Onboarding Journey
              </h2>
              <ul className="mt-7 divide-y divide-black/[0.06]">
                {CONGRATS_MILESTONES.map((item) => (
                  <li
                    key={item.step}
                    className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-base sm:text-[17px] font-bold text-black leading-snug">
                        {item.title} —{' '}
                        <span className="text-emerald-700 font-semibold">{item.status}</span>
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-neutral-400 tabular-nums shrink-0">
                      {item.step}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </article>

          <article className="lg:col-span-5 bg-[#C5FFF1] rounded-[32px] border border-black/[0.06] p-7 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-emerald-950">
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <p className="text-sm font-semibold">Next Steps</p>
              </div>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-black">
                What's Next?
              </h2>
              <p className="mt-5 text-base sm:text-[17px] text-neutral-900 leading-relaxed font-medium">
                Our HR and administration team will review your submitted information and
                communicate with you regarding your Squad ID, company email, portal credentials,
                and departmental induction.
              </p>
            </div>
            <div className="mt-8 pt-5 border-t border-black/10 text-xs sm:text-sm font-semibold text-emerald-950/80">
              Shreyas HR & Administration · Departmental Induction
            </div>
          </article>
        </div>
      </section>

      {/* Final Obsidian Radial Glow Card */}
      <section className="px-2 sm:px-4 pt-2 pb-6">
        <div className="max-w-[1408px] mx-auto bg-[#050505] text-white rounded-[36px] sm:rounded-[44px] px-6 sm:px-12 lg:px-16 py-16 sm:py-20 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-36 left-1/2 -translate-x-1/2 w-[115%] max-w-[1200px] h-[360px] rounded-[100%] blur-2xl opacity-90"
            style={{
              background:
                'radial-gradient(ellipse at 50% 95%, #FFF14D 0%, #FFB020 26%, #E11D62 56%, rgba(214,21,95,0.22) 74%, rgba(5,5,5,0) 86%)',
            }}
          />

          <div className="relative z-10 max-w-3xl mx-auto text-center">
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.08] text-white text-balance">
              The Beginning of Something Extraordinary
            </h2>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-5 text-lg sm:text-xl font-bold text-neutral-100">
              <span>Dream Bigger.</span>
              <span aria-hidden="true" className="hidden sm:inline text-neutral-500">
                ·
              </span>
              <span>Think Different.</span>
              <span aria-hidden="true" className="hidden sm:inline text-neutral-500">
                ·
              </span>
              <span>Execute Better.</span>
            </div>

            <div className="mt-9 py-6 px-6 sm:px-10 rounded-[28px] bg-white/[0.06] border border-white/12 max-w-xl mx-auto">
              <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FFD21F] tabular-nums">
                E = MC²
              </p>
              <p className="mt-2 text-sm sm:text-base font-semibold text-neutral-200">
                Experience = Media × Content × Celebrities
              </p>
            </div>

            <p className="mt-8 font-display text-lg sm:text-xl font-extrabold tracking-tight text-white">
              One Culture. One Team. One Shreyas.
            </p>
            <h3 className="mt-3 font-hand text-3xl sm:text-5xl font-bold text-[#FFD21F] leading-tight">
              Welcome Aboard, #ShreyasSquad!
            </h3>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              {isAdminPreview && onExitPreview && (
                <button
                  type="button"
                  onClick={onExitPreview}
                  className="group inline-flex items-center justify-center gap-4 bg-white text-black pl-8 pr-2.5 py-2.5 rounded-2xl text-sm sm:text-base font-extrabold shadow-[0_14px_36px_rgba(0,0,0,0.4)] hover:bg-[#FFD21F] active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFD21F]"
                >
                  <span>View in Drafts / Queue</span>
                  <span
                    aria-hidden="true"
                    className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  >
                    <ArrowUpRight className="w-5 h-5" />
                  </span>
                </button>
              )}
              {(!isAdminPreview || !onExitPreview) && onRestart && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex items-center justify-center bg-white text-black px-7 py-3 rounded-2xl text-sm sm:text-base font-extrabold hover:bg-[#FFD21F] transition-colors whitespace-nowrap"
                >
                  Review Onboarding Summary
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
