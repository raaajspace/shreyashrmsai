import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { BrandMark } from '../BrandMark';
import { FOOTER_LEGAL_WELCOME, type HolaStepId } from './holaData';

interface HolaChromeProps {
  stepNumber: number;
  totalSteps?: number;
  stepLabel: string;
  activeStep: HolaStepId;
  unlockedSteps: Record<HolaStepId, boolean>;
  onNavigateStep: (step: HolaStepId) => void;
  onExitPreview?: () => void;
  isAdminPreview?: boolean;
  footerNote?: string;
  copyrightNote?: string;
  children: ReactNode;
}

const STEP_SEQUENCE: { id: HolaStepId; code: string; label: string }[] = [
  { id: 'welcome', code: '01', label: 'Welcome' },
  { id: 'dna', code: '02', label: 'DNA' },
  { id: 'policies', code: '03', label: 'Policies' },
  { id: 'joining', code: '04', label: 'Joining Form' },
  { id: 'congrats', code: '05', label: 'Done' },
];

export function HolaChrome({
  stepNumber,
  totalSteps = 5,
  stepLabel,
  activeStep,
  unlockedSteps,
  onNavigateStep,
  onExitPreview,
  isAdminPreview = false,
  footerNote = FOOTER_LEGAL_WELCOME,
  copyrightNote,
  children,
}: HolaChromeProps) {
  const paddedStep = String(stepNumber).padStart(2, '0');
  const paddedTotal = String(totalSteps).padStart(2, '0');
  const progressPct = Math.min(100, Math.round((stepNumber / totalSteps) * 100));

  return (
    <div className="min-h-screen w-full bg-[#F4F4F4] text-[#0A0A0A] flex flex-col font-sans selection:bg-[#D6155F] selection:text-white">
      <header className="sticky top-0 z-40 w-full bg-[#F4F4F4]/92 backdrop-blur-md border-b border-black/[0.06]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-[80px] flex items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onNavigateStep('welcome')}
            aria-label="Shreyas Onboarding Portal — Welcome"
            className="inline-flex items-center gap-2.5 shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6155F]"
          >
            <BrandMark variant="squad" size={50} className="sm:h-14" />
          </button>

          <div className="hidden md:flex items-center gap-2.5 text-sm text-neutral-600 whitespace-nowrap">
            <span className="font-bold text-black tabular-nums">
              Step {paddedStep} of {paddedTotal}
            </span>
            <span aria-hidden="true" className="text-neutral-400">
              ·
            </span>
            <span className="font-medium text-neutral-700">{stepLabel}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isAdminPreview && onExitPreview ? (
              <button
                type="button"
                onClick={onExitPreview}
                className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-700 hover:text-black transition-colors whitespace-nowrap shrink-0 py-2 px-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6155F]"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to HRMS</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-neutral-500 tabular-nums md:hidden whitespace-nowrap">
                {paddedStep}/{paddedTotal}
              </span>
            )}
          </div>
        </div>

        {/* Continuous step trail + progress line */}
        <div className="border-t border-black/[0.04] bg-[#F4F4F4]/70">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center gap-4 overflow-x-auto">
            {STEP_SEQUENCE.map((item, idx) => {
              const isCurrent = item.id === activeStep;
              const isUnlocked = unlockedSteps[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => isUnlocked && onNavigateStep(item.id)}
                  className={`inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap shrink-0 transition-colors ${
                    isCurrent
                      ? 'font-extrabold text-[#D6155F]'
                      : isUnlocked
                        ? 'font-semibold text-neutral-700 hover:text-black cursor-pointer'
                        : 'font-medium text-neutral-400 cursor-not-allowed'
                  }`}
                >
                  <span className="tabular-nums">{item.code}.</span>
                  <span>{item.label}</span>
                  {idx < STEP_SEQUENCE.length - 1 && (
                    <span aria-hidden="true" className="ml-2 text-neutral-300">
                      /
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="h-[2px] w-full bg-black/[0.06]">
            <div
              className="h-full bg-[#D6155F] transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="px-4 sm:px-6 lg:px-8 pt-6 pb-10">
        <div className="max-w-[1160px] mx-auto bg-white rounded-[28px] border border-black/[0.06] px-6 sm:px-10 py-7 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="shrink-0">
            <BrandMark variant="group" size={52} />
          </div>

          <div className="text-center sm:text-right max-w-2xl space-y-1.5">
            <p className="text-xs sm:text-[13px] italic text-neutral-600 leading-relaxed">
              {footerNote}
            </p>
            {copyrightNote && (
              <p className="text-xs font-medium text-neutral-500">{copyrightNote}</p>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
