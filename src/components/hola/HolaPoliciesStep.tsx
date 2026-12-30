import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  POLICY_ACK_ITEMS,
  REFERENCE_DOCUMENTS,
  WORKPLACE_POLICIES,
  downloadPolicyDocument,
  type AckRecord,
  type PolicyAckKey,
  type PolicyDocumentItem,
} from './holaData';

interface HolaPoliciesStepProps {
  sessionRef: string;
  dnaAck: AckRecord | null;
  policyAcks: Record<PolicyAckKey, AckRecord | null>;
  checkedMap: Record<PolicyAckKey, boolean>;
  onTogglePolicy: (key: PolicyAckKey, checked: boolean) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function HolaPoliciesStep({
  sessionRef,
  dnaAck,
  policyAcks,
  checkedMap,
  onTogglePolicy,
  onBack,
  onContinue,
}: HolaPoliciesStepProps) {
  const [previewDoc, setPreviewDoc] = useState<PolicyDocumentItem | null>(null);

  const allChecked = POLICY_ACK_ITEMS.every((item) => checkedMap[item.key]);

  const openDocument = (docId: string) => {
    const found = REFERENCE_DOCUMENTS.find((d) => d.id === docId);
    if (found) setPreviewDoc(found);
  };

  return (
    <div>
      {/* Obsidian Hero */}
      <section className="px-2 sm:px-4 pt-4 pb-8">
        <div className="max-w-[1408px] mx-auto bg-[#050505] text-white rounded-[36px] sm:rounded-[44px] px-6 sm:px-12 lg:px-16 py-12 sm:py-16 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 w-[440px] h-[440px] rounded-full blur-3xl opacity-28"
            style={{
              background:
                'radial-gradient(circle, #00F0B5 0%, rgba(214,21,95,0.45) 55%, rgba(5,5,5,0) 75%)',
            }}
          />

          <div className="relative z-10 max-w-[1160px] mx-auto">
            <p className="text-xs sm:text-sm font-medium text-neutral-400 tracking-wide tabular-nums">
              Step 03 of 05 · Session Ref: {sessionRef}
            </p>
            <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[58px] font-extrabold tracking-[-0.03em] leading-[1.05] text-white text-balance">
              Workplace Policies & Guidelines
            </h1>
            <h2 className="mt-3 font-hand text-3xl sm:text-4xl font-bold text-[#FFD21F] leading-tight">
              Professional Standards. Mutual Respect. Responsible Conduct.
            </h2>
            <div className="mt-6 space-y-3.5 text-base sm:text-[17px] text-neutral-300 leading-relaxed max-w-3xl">
              <p>
                At Shreyas, we believe that a successful workplace is built on trust, transparency,
                discipline, integrity and mutual respect.
              </p>
              <p>
                Please carefully review the following workplace policies and guidelines before
                proceeding with your joining formalities.
              </p>
            </div>

            {dnaAck && (
              <div className="mt-7 pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-neutral-300">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#00F0B5]">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Step 02 Shreyas DNA Acknowledged</span>
                </span>
                <span aria-hidden="true" className="text-neutral-500">
                  ·
                </span>
                <span className="tabular-nums">Policy v{dnaAck.policyVersion}</span>
                <span aria-hidden="true" className="text-neutral-500">
                  ·
                </span>
                <span className="tabular-nums">
                  {dnaAck.date} at {dnaAck.time}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sticky Index + 16 Policy Cards */}
      <section className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-32">
            <nav
              aria-label="Policy sections"
              className="bg-white rounded-[26px] border border-black/[0.06] p-5"
            >
              <p className="text-xs font-extrabold text-neutral-500 tracking-wide mb-3">
                Policy Index
              </p>
              <ul className="space-y-1.5 text-xs">
                {WORKPLACE_POLICIES.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="flex items-baseline gap-2 py-1 text-neutral-600 hover:text-black font-medium transition-colors"
                    >
                      <span className="text-[11px] font-bold text-neutral-400 tabular-nums shrink-0">
                        {section.code}.
                      </span>
                      <span className="truncate">{section.title}</span>
                    </a>
                  </li>
                ))}
                <li className="pt-2 mt-2 border-t border-black/[0.06]">
                  <a
                    href="#important-documents"
                    className="block py-1 font-bold text-black hover:text-[#D6155F] transition-colors"
                  >
                    Important Documents & Policies
                  </a>
                </li>
                <li>
                  <a
                    href="#policies-acknowledgement"
                    className="block py-1 font-bold text-[#D6155F] hover:text-black transition-colors"
                  >
                    Acknowledgement & Declaration
                  </a>
                </li>
              </ul>
            </nav>
          </aside>

          <div className="lg:col-span-9 space-y-5">
            {WORKPLACE_POLICIES.map((section) => {
              const isPosh = section.code === '10';
              const isPrivacy = section.code === '13';

              return (
                <article
                  key={section.id}
                  id={section.id}
                  style={{ backgroundColor: section.accentSurface || '#FFFFFF' }}
                  className="scroll-mt-32 rounded-[28px] border border-black/[0.06] p-6 sm:p-8"
                >
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-black leading-snug">
                    <span className="text-[#D6155F] tabular-nums mr-2">{section.code}.</span>
                    {section.title}
                  </h2>

                  {section.leadParagraphs && (
                    <div className="mt-4 space-y-3 text-[15px] sm:text-base text-neutral-700 leading-relaxed">
                      {section.leadParagraphs.map((para) => (
                        <p key={para}>{para}</p>
                      ))}
                    </div>
                  )}

                  {section.bullets && (
                    <ul className="mt-4 list-disc pl-5 space-y-2 text-[15px] sm:text-base text-neutral-700 leading-relaxed">
                      {section.bullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  )}

                  {section.closingParagraphs && (
                    <div className="mt-4 space-y-3 text-[15px] sm:text-base text-neutral-700 leading-relaxed">
                      {section.closingParagraphs.map((para) => (
                        <p key={para}>{para}</p>
                      ))}
                    </div>
                  )}

                  {isPosh && (
                    <div className="mt-6 pt-5 border-t border-black/[0.08] flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openDocument('posh-policy')}
                        className="inline-flex items-center gap-2 bg-black text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap"
                      >
                        <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                        <span>Read Complete PoSH Policy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openDocument('grievance-reporting-details')}
                        className="inline-flex items-center gap-2 bg-white text-black px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-black/15 hover:bg-neutral-100 transition-colors whitespace-nowrap"
                      >
                        <span>Internal Committee Details</span>
                      </button>
                    </div>
                  )}

                  {isPrivacy && (
                    <div className="mt-6 pt-5 border-t border-black/[0.08] flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openDocument('employee-privacy-notice')}
                        className="inline-flex items-center gap-2 bg-black text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap"
                      >
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        <span>Read Employee Privacy Notice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const doc = REFERENCE_DOCUMENTS.find(
                            (d) => d.id === 'employee-privacy-notice'
                          );
                          if (doc) downloadPolicyDocument(doc);
                        }}
                        className="inline-flex items-center gap-2 bg-white text-black px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-black/15 hover:bg-neutral-100 transition-colors whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Download Privacy Notice</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Reference Library */}
      <section
        id="important-documents"
        className="scroll-mt-32 px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
      >
        <div className="max-w-[1160px] mx-auto bg-white rounded-[36px] border border-black/[0.06] p-7 sm:p-11">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[#D6155F]">Approved Reference Library</p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-black">
              Important Documents & Policies
            </h2>
            <p className="mt-2.5 text-base text-neutral-600 leading-relaxed">
              Review or download the approved organisational policy documents below before
              completing your acknowledgements.
            </p>
          </div>

          <ul className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {REFERENCE_DOCUMENTS.map((doc) => (
              <li
                key={doc.id}
                className="rounded-[24px] bg-[#F8F8F8] border border-black/[0.06] p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[#D6155F]">{doc.category}</span>
                    <span className="font-semibold text-neutral-500 tabular-nums">
                      v{doc.version}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-extrabold text-black flex items-center gap-2">
                    <FileText className="w-4 h-4 text-neutral-500 shrink-0" aria-hidden="true" />
                    <span>{doc.title}</span>
                  </h3>
                  <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">{doc.summary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="inline-flex items-center gap-1.5 bg-black text-white px-3.5 py-2 rounded-xl text-xs font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Read Summary</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadPolicyDocument(doc)}
                    className="inline-flex items-center gap-1.5 bg-white text-black px-3.5 py-2 rounded-xl text-xs font-semibold border border-black/15 hover:bg-neutral-100 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Mandatory Acknowledgements */}
      <section
        id="policies-acknowledgement"
        className="scroll-mt-32 px-4 sm:px-6 lg:px-8 py-4 pb-6"
      >
        <div className="max-w-[1160px] mx-auto bg-white rounded-[36px] border border-black/[0.08] p-7 sm:p-11 lg:p-14 shadow-[0_14px_40px_rgba(0,0,0,0.04)]">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[#D6155F] tabular-nums">
              Mandatory Acknowledgements · Session Ref: {sessionRef}
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-black">
              Acknowledgement & Declaration
            </h2>
            <div className="mt-5 space-y-4 text-base text-neutral-700 leading-relaxed">
              <p>
                I confirm that I have read and understood the Workplace Policies & Guidelines
                presented to me and have been provided access to the applicable organisational
                policies.
              </p>
              <p>
                I acknowledge my responsibility to follow lawful and reasonable workplace policies
                during my employment or engagement.
              </p>
              <p>
                I understand that this acknowledgement does not waive any statutory rights,
                constitute blanket consent for personal data processing or independently modify my
                employment terms.
              </p>
            </div>
          </div>

          <div className="mt-7 pt-6 border-t border-black/[0.08] space-y-5">
            {POLICY_ACK_ITEMS.map((item) => {
              const ack = policyAcks[item.key];
              const isChecked = checkedMap[item.key];
              return (
                <div key={item.key} className="space-y-1.5">
                  <label
                    htmlFor={item.id}
                    className="flex items-start gap-4 cursor-pointer select-none group"
                  >
                    <input
                      id={item.id}
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => onTogglePolicy(item.key, e.target.checked)}
                      className="mt-1 w-5 h-5 rounded border-2 border-neutral-400 accent-[#0A0A0A] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6155F]"
                    />
                    <span className="text-base sm:text-[17px] font-bold text-black leading-snug group-hover:text-neutral-800 transition-colors">
                      {item.label}
                    </span>
                  </label>

                  {isChecked && ack && (
                    <div className="pl-9 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-emerald-800 font-medium">
                      <span className="inline-flex items-center gap-1 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Recorded</span>
                      </span>
                      <span aria-hidden="true" className="text-emerald-600/60">
                        ·
                      </span>
                      <span className="tabular-nums">Policy v{ack.policyVersion}</span>
                      <span aria-hidden="true" className="text-emerald-600/60">
                        ·
                      </span>
                      <span className="tabular-nums">
                        {ack.date} at {ack.time}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-9 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center gap-2.5 bg-[#F4F4F4] text-black px-6 py-3.5 rounded-2xl text-sm sm:text-[15px] font-bold border border-black/10 hover:bg-neutral-200 active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6155F]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Shreyas DNA</span>
            </button>

            <button
              type="button"
              disabled={!allChecked}
              onClick={onContinue}
              className={`group inline-flex items-center justify-center gap-4 pl-7 pr-2.5 py-2.5 rounded-2xl text-sm sm:text-base font-extrabold transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D6155F] ${
                allChecked
                  ? 'bg-black text-white shadow-[0_12px_28px_rgba(0,0,0,0.2)] hover:bg-neutral-900 active:scale-[0.98]'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }`}
            >
              <span>Acknowledge & Continue</span>
              <span
                aria-hidden="true"
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform ${
                  allChecked
                    ? 'bg-white text-black group-hover:translate-x-0.5'
                    : 'bg-neutral-300 text-neutral-500'
                }`}
              >
                <ArrowRight className="w-5 h-5" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Policy Preview Modal */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hola-doc-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-white rounded-[32px] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#050505] text-white px-6 sm:px-8 py-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#FFD21F] tabular-nums">
                  {previewDoc.category} · Version {previewDoc.version}
                </p>
                <h3
                  id="hola-doc-modal-title"
                  className="mt-1 font-display text-xl sm:text-2xl font-extrabold tracking-tight"
                >
                  {previewDoc.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close document preview"
                onClick={() => setPreviewDoc(null)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-5">
              <p className="text-sm sm:text-base font-medium text-neutral-700 leading-relaxed">
                {previewDoc.summary}
              </p>
              {previewDoc.sections.map((sec) => (
                <div key={sec.heading} className="pt-4 border-t border-black/[0.06] space-y-2">
                  <h4 className="font-display text-base font-extrabold text-black">
                    {sec.heading}
                  </h4>
                  {sec.paragraphs.map((p) => (
                    <p key={p} className="text-sm text-neutral-700 leading-relaxed">
                      {p}
                    </p>
                  ))}
                </div>
              ))}
            </div>

            <div className="px-6 sm:px-8 py-4 bg-[#F8F8F8] border-t border-black/[0.06] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => downloadPolicyDocument(previewDoc)}
                className="inline-flex items-center gap-2 bg-white text-black px-4 py-2.5 rounded-xl text-sm font-semibold border border-black/15 hover:bg-neutral-100 whitespace-nowrap"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download Copy</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="bg-black text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-neutral-800 whitespace-nowrap"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
