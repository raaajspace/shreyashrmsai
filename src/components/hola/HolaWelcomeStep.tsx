import { ArrowRight } from 'lucide-react';
import squadCheerImg from '../../assets/images/hola_squad_cheer_1798536298786.jpg';
import squadCollabImg from '../../assets/images/hola_squad_collab_1798536298696.jpg';
import {
  CORE_BELIEFS,
  ONBOARDING_ROADMAP,
  type HolaStepId,
} from './holaData';

interface HolaWelcomeStepProps {
  firstName: string;
  sessionRef: string;
  onStartDna: () => void;
  onNavigateStep: (step: HolaStepId) => void;
  unlockedSteps: Record<HolaStepId, boolean>;
}

export function HolaWelcomeStep({
  firstName,
  sessionRef,
  onStartDna,
  onNavigateStep,
  unlockedSteps,
}: HolaWelcomeStepProps) {
  const displayFirst = firstName.trim();

  return (
    <div>
      {/* Obsidian Hero */}
      <section className="px-2 sm:px-4 pt-4 pb-8">
        <div className="max-w-[1408px] mx-auto bg-[#050505] text-white rounded-[36px] sm:rounded-[44px] px-6 sm:px-12 lg:px-16 py-12 sm:py-16 lg:py-20 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 w-[460px] h-[460px] rounded-full blur-3xl opacity-30"
            style={{
              background:
                'radial-gradient(circle, #D6155F 0%, rgba(255,210,31,0.4) 55%, rgba(5,5,5,0) 75%)',
            }}
          />

          <div className="relative z-10 max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between gap-8">
              <div>
                <p className="text-xs sm:text-sm font-medium text-neutral-400 tracking-wide tabular-nums">
                  Shreyas Group Employee Onboarding Portal · Step 01 of 05 · Ref {sessionRef}
                </p>
                <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[62px] font-extrabold tracking-[-0.03em] leading-[1.04] text-white text-balance">
                  {displayFirst
                    ? `Hola ${displayFirst}! Welcome to Shreyas.`
                    : 'Hola! Welcome to Shreyas.'}
                </h1>
                <h2 className="mt-3 font-hand text-3xl sm:text-4xl text-[#FFD21F] font-bold leading-tight">
                  Your Journey Begins Here.
                </h2>
                <div className="mt-7 space-y-4 text-base sm:text-[17px] text-neutral-300 leading-relaxed max-w-2xl">
                  <p>
                    Welcome to the Shreyas family — a collective of creative minds, passionate
                    professionals, strategic thinkers and execution specialists who believe in
                    turning ideas into extraordinary experiences.
                  </p>
                  <p>
                    At Shreyas, we go beyond conventional boundaries. From media and marketing to
                    events, entertainment and brand experiences, we bring creativity, technology,
                    strategy and execution together.
                  </p>
                </div>
              </div>

              <div className="bg-white/[0.06] border border-white/10 rounded-[28px] p-6 sm:p-8">
                <p className="text-sm font-medium text-neutral-300">
                  We believe in a simple philosophy:
                </p>
                <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-2">
                  <span className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FFD21F] tabular-nums">
                    E = MC²
                  </span>
                  <span className="font-display text-base sm:text-lg font-bold text-white">
                    Experience = Media × Content × Celebrities
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col">
              <div className="relative flex-1 min-h-[320px] lg:min-h-full rounded-[28px] overflow-hidden border border-white/10 bg-neutral-900">
                <img
                  src={squadCheerImg}
                  alt="The Shreyas Squad welcoming new team members at Hyderabad HQ"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 z-10">
                  <p className="font-hand text-2xl sm:text-3xl text-[#FFD21F] font-bold">
                    #ShreyasSquad
                  </p>
                  <p className="text-sm text-neutral-200 mt-0.5">
                    One integrated family across Media, Content, Events & Experiences
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Culture & Core Beliefs */}
      <section className="px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-32 space-y-6">
            <div>
              <p className="text-sm font-semibold text-[#D6155F]">Culture & Purpose</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.1] text-black text-balance">
                More Than a Workplace
              </h2>
              <div className="mt-5 space-y-4 text-base text-neutral-700 leading-relaxed">
                <p>
                  Shreyas is a place to learn, explore, collaborate, innovate and grow. We believe
                  in nurturing talent, encouraging ownership, celebrating individuality and
                  creating opportunities for professional growth.
                </p>
                <p className="font-semibold text-black">
                  Every individual brings a unique perspective, and every contribution matters.
                </p>
              </div>
            </div>

            <div className="rounded-[28px] overflow-hidden border border-black/[0.06] aspect-[16/10] bg-neutral-200">
              <img
                src={squadCollabImg}
                alt="Shreyas Squad members collaborating together"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="mb-6">
              <p className="text-sm font-semibold text-neutral-500">Six Core Principles</p>
              <h2 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.1] text-black">
                What We Believe In
              </h2>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {CORE_BELIEFS.map((item) => (
                <li
                  key={item.number}
                  style={{ backgroundColor: item.bgColor }}
                  className="rounded-[26px] p-6 sm:p-7 border border-black/[0.06] flex flex-col justify-between min-h-[144px]"
                >
                  <span className="text-sm font-extrabold text-black/45 tabular-nums">
                    {item.number}.
                  </span>
                  <p className="mt-4 font-display text-lg sm:text-[19px] font-bold text-black leading-snug">
                    {item.statement}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 6-Step Roadmap */}
      <section className="px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="max-w-[1160px] mx-auto bg-white rounded-[36px] border border-black/[0.06] p-7 sm:p-11 lg:p-14">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#D6155F]">6-Step Roadmap</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.1] text-black text-balance">
              Your Onboarding Journey
            </h2>
            <p className="mt-3 text-base text-neutral-600 leading-relaxed">
              To begin your association with Shreyas, you will complete the following steps:
            </p>
          </div>

          <ol className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ONBOARDING_ROADMAP.map((item) => {
              const isCurrent = item.stepNumber === 1;
              const isNext = item.stepNumber === 2;
              const canJump = item.targetStep ? unlockedSteps[item.targetStep] : false;

              return (
                <li
                  key={item.code}
                  onClick={() => canJump && item.targetStep && onNavigateStep(item.targetStep)}
                  className={`rounded-[24px] p-6 border transition-colors flex flex-col justify-between ${
                    isCurrent
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                      : 'bg-[#F8F8F8] text-black border-black/[0.06]'
                  } ${canJump ? 'cursor-pointer hover:border-black/25' : ''}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          isCurrent ? 'text-[#FFD21F]' : 'text-neutral-500'
                        }`}
                      >
                        {item.code}.
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          isCurrent ? 'text-[#00F0B5]' : 'text-neutral-500'
                        }`}
                      >
                        {isCurrent ? 'Current Step' : isNext ? 'Up Next' : 'Upcoming'}
                      </span>
                    </div>
                    <h3
                      className={`mt-3 font-display text-lg font-bold leading-snug ${
                        isCurrent ? 'text-white' : 'text-black'
                      }`}
                    >
                      {item.code}. {item.title}
                    </h3>
                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        isCurrent ? 'text-neutral-300' : 'text-neutral-600'
                      }`}
                    >
                      {item.summary}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          <p className="mt-8 pt-6 border-t border-black/[0.07] text-sm sm:text-[15px] text-neutral-700 leading-relaxed">
            Please read all the information carefully and ensure that the details you provide are
            accurate and complete.
          </p>
        </div>
      </section>

      {/* Obsidian Radial Glow CTA */}
      <section className="px-2 sm:px-4 pt-4 pb-6">
        <div className="max-w-[1408px] mx-auto bg-[#050505] text-white rounded-[36px] sm:rounded-[44px] px-6 sm:px-12 lg:px-16 py-14 sm:py-20 relative overflow-hidden">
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
              A New Beginning. Endless Possibilities.
            </h2>
            <p className="mt-5 text-base sm:text-lg text-neutral-200 leading-relaxed max-w-2xl mx-auto">
              We look forward to your ideas, energy, talent and contributions as we build
              meaningful experiences together.
            </p>

            <div className="mt-8 space-y-2">
              <p className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                Dream Bigger. Think Different. Execute Better.
              </p>
              <p className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-[#FFD21F]">
                One Culture. One Team. One Shreyas.
              </p>
            </div>

            <p className="mt-6 font-hand text-3xl sm:text-4xl font-bold text-white">
              Welcome aboard, #ShreyasSquad!
            </p>

            <div className="mt-10 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={onStartDna}
                className="group inline-flex items-center gap-4 bg-white text-black pl-7 pr-2.5 py-2.5 rounded-2xl text-base font-extrabold shadow-[0_14px_36px_rgba(0,0,0,0.4)] hover:bg-[#FFD21F] active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFD21F]"
              >
                <span>Let's Get Started</span>
                <span
                  aria-hidden="true"
                  className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center transition-transform group-hover:translate-x-0.5"
                >
                  <ArrowRight className="w-5 h-5" />
                </span>
              </button>
              <p className="text-xs sm:text-sm font-medium text-neutral-200">
                Next: Step 02 — Understand the Shreyas DNA
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
