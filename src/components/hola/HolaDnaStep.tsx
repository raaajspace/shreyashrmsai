import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import squadCreatorsImg from '../../assets/images/hola_squad_creators_1798536298042.jpg';
import {
  DNA_PRINCIPLES,
  HOLA_POLICY_VERSION,
  type AckRecord,
} from './holaData';

interface HolaDnaStepProps {
  ackRecord: AckRecord | null;
  checked: boolean;
  onToggleChecked: (checked: boolean) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function HolaDnaStep({
  ackRecord,
  checked,
  onToggleChecked,
  onBack,
  onContinue,
}: HolaDnaStepProps) {
  return (
    <div>
      {/* Obsidian Hero */}
      <section className="px-2 sm:px-4 pt-4 pb-8">
        <div className="max-w-[1408px] mx-auto bg-[#050505] text-white rounded-[36px] sm:rounded-[44px] px-6 sm:px-12 lg:px-16 py-12 sm:py-16 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 w-[440px] h-[440px] rounded-full blur-3xl opacity-30"
            style={{
              background:
                'radial-gradient(circle, #D6155F 0%, rgba(255,210,31,0.4) 55%, rgba(5,5,5,0) 75%)',
            }}
          />

          <div className="relative z-10 max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs sm:text-sm font-medium text-neutral-400 tracking-wide tabular-nums">
                Step 02 of 05 · Policy Version {HOLA_POLICY_VERSION}
              </p>
              <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[60px] font-extrabold tracking-[-0.03em] leading-[1.04] text-white">
                SHREYAS DNA
              </h1>
              <h2 className="mt-3 font-hand text-3xl sm:text-4xl font-bold text-[#FFD21F] leading-tight">
                10 Principles. One Culture. One Shreyas.
              </h2>
              <div className="mt-6 space-y-4 text-base sm:text-[17px] text-neutral-300 leading-relaxed max-w-2xl">
                <p>
                  Being a part of Shreyas means embracing a culture of creativity, commitment,
                  discipline, collaboration and execution excellence.
                </p>
                <p>
                  The following ten principles define our workplace culture and the professional
                  expectations of every member of the Shreyas Squad.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-[28px] overflow-hidden border border-white/10 aspect-[16/10] bg-neutral-900">
                <img
                  src={squadCreatorsImg}
                  alt="Shreyas Squad creative production control room"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10 DNA Principle Cards */}
      <section className="px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="max-w-[1160px] mx-auto">
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {DNA_PRINCIPLES.map((principle) => (
              <li
                key={principle.code}
                style={{ backgroundColor: principle.surface }}
                className="rounded-[28px] p-7 sm:p-8 border border-black/[0.06] flex flex-col justify-between"
              >
                <div>
                  <p
                    className="text-xs font-extrabold tracking-wide tabular-nums"
                    style={{ color: principle.accent }}
                  >
                    {principle.code}
                  </p>
                  <h3 className="mt-2 font-display text-xl sm:text-[22px] font-extrabold tracking-[-0.02em] text-black leading-snug">
                    {principle.code} — {principle.title}
                  </h3>
                  <p className="mt-3.5 text-[15px] sm:text-base text-neutral-800 leading-relaxed">
                    {principle.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Commitment Banner */}
      <section className="px-4 sm:px-6 lg:px-8 py-4">
        <div className="max-w-[1160px] mx-auto bg-[#0A0A0A] text-white rounded-[32px] p-8 sm:p-11 flex flex-col md:flex-row items-start md:items-center gap-6">
          <div
            aria-hidden="true"
            className="w-12 h-12 rounded-2xl bg-[#00F0B5]/15 text-[#00F0B5] flex items-center justify-center shrink-0"
          >
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-white">
              Our Commitment to You
            </h2>
            <p className="mt-2.5 text-base text-neutral-300 leading-relaxed max-w-4xl">
              Shreyas is committed to fostering a professional, respectful, inclusive and safe
              working environment in accordance with applicable laws, statutory benefits and
              employee rights.
            </p>
          </div>
        </div>
      </section>

      {/* Acknowledgement Card */}
      <section className="px-4 sm:px-6 lg:px-8 py-8 pb-6">
        <div className="max-w-[1160px] mx-auto bg-white rounded-[36px] border border-black/[0.08] p-7 sm:p-11 lg:p-14 shadow-[0_14px_40px_rgba(0,0,0,0.04)]">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[#D6155F] tabular-nums">
              Mandatory Step · Policy v{HOLA_POLICY_VERSION}
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-black">
              Acknowledgement & Declaration
            </h2>
            <div className="mt-5 space-y-4 text-base text-neutral-700 leading-relaxed">
              <p>
                I confirm that I have read and understood the ten principles of Shreyas DNA. I
                acknowledge the professional expectations and workplace culture communicated above
                and agree to uphold these principles during my association with the organisation,
                subject to applicable laws and the terms of my employment or engagement.
              </p>
              <p>
                I understand that this acknowledgement does not constitute an employment contract or
                a waiver of any statutory or legal rights.
              </p>
            </div>
          </div>

          <div className="mt-7 pt-6 border-t border-black/[0.08]">
            <label
              htmlFor="dna-acknowledgement-checkbox"
              className="flex items-start gap-4 cursor-pointer select-none group"
            >
              <input
                id="dna-acknowledgement-checkbox"
                type="checkbox"
                checked={checked}
                onChange={(e) => onToggleChecked(e.target.checked)}
                className="mt-1 w-5 h-5 rounded border-2 border-neutral-400 accent-[#0A0A0A] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6155F]"
              />
              <span className="text-base sm:text-[17px] font-bold text-black leading-snug group-hover:text-neutral-800 transition-colors">
                I have read, understood and acknowledged the Shreyas DNA principles.
              </span>
            </label>

            {ackRecord && checked && (
              <div className="mt-4 pl-9 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-emerald-800 font-medium">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Acknowledged</span>
                </span>
                <span aria-hidden="true" className="text-emerald-600/60">
                  ·
                </span>
                <span className="tabular-nums">Policy v{ackRecord.policyVersion}</span>
                <span aria-hidden="true" className="text-emerald-600/60">
                  ·
                </span>
                <span className="tabular-nums">
                  {ackRecord.date} at {ackRecord.time}
                </span>
              </div>
            )}
          </div>

          <div className="mt-9 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center gap-2.5 bg-[#F4F4F4] text-black px-6 py-3.5 rounded-2xl text-sm sm:text-[15px] font-bold border border-black/10 hover:bg-neutral-200 active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6155F]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Welcome</span>
            </button>

            <button
              type="button"
              disabled={!checked}
              onClick={onContinue}
              className={`group inline-flex items-center justify-center gap-4 pl-7 pr-2.5 py-2.5 rounded-2xl text-sm sm:text-base font-extrabold transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6155F] ${
                checked
                  ? 'bg-black text-white shadow-[0_12px_28px_rgba(0,0,0,0.2)] hover:bg-neutral-900 active:scale-[0.98]'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }`}
            >
              <span>Acknowledge & Continue</span>
              <span
                aria-hidden="true"
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform ${
                  checked ? 'bg-white text-black group-hover:translate-x-0.5' : 'bg-neutral-300 text-neutral-500'
                }`}
              >
                <ArrowRight className="w-5 h-5" />
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
