import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import type { Employee, InviteRecord } from '../types/employee';
import {inviteUrl,shareableInvite} from '../utils/holaApi';
import { AvatarDP } from './AvatarDP';
import {
  buildMailtoHref,
  buildWhatsAppHref,
  formatDateTime,
  getFullName,
} from '../utils/hrms';

interface DraftsQueueViewProps {
  employees: Employee[];
  invites: InviteRecord[];
  onOpenProfile: (employeeId: string) => void;
  onDeleteDraft: (employeeId: string) => void;
  onOpenInviteModal: () => void;
  canInvite:boolean;
  onReissue:(invite:InviteRecord)=>Promise<void>;
  onPreviewHola: (invite: InviteRecord) => void;
}

export function DraftsQueueView({
  employees,
  invites,
  onOpenProfile,
  onDeleteDraft,
  onOpenInviteModal,
  canInvite,onReissue,onPreviewHola,
}: DraftsQueueViewProps) {
  const [error,setError]=useState('');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const drafts = employees.filter((e) => e.status === 'Draft');
  const pendingInvites = invites.filter((inv) => inv.status === 'Sent');

  const copyLink = async (token: string) => {
    const url = inviteUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 1800);
    } catch {
      setCopiedToken(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Squad / Drafts & Queue</p>
          <h1 className="mt-1.5 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Drafts / Queue
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Review Hola submissions, AI-scanned profiles, and manual drafts. Assign role, Squad ID, salary, and click Publish to move them into Active Squad.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenInviteModal}
          className="inline-flex h-10 items-center gap-2 self-start rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap shrink-0 sm:self-auto"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add / Invite Squad</span>
        </button>
      </div>

      {/* Draft Profiles Ready for HR Completion & Publish */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#eceff3] pb-3">
          <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
            Profiles Awaiting Review
          </h2>
          <span className="text-[13px] text-[#5f6368] tabular-nums">{drafts.length} in queue</span>
        </div>

        {drafts.length === 0 ? (
          <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-12 text-center">
            <p className="font-display text-[16px] font-medium text-[#1f1f1f]">
              Drafts queue is empty
            </p>
            <p className="mt-1 text-[14px] text-[#5f6368]">
              Invite a member via link, scan a resume with AI Fill, or create a manual draft.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {drafts.map((emp) => (
              <article
                key={emp.id}
                className="flex flex-col justify-between rounded-[20px] border border-[#e5e8ec] bg-white p-5 transition-colors hover:border-[#c8d4e8]"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <AvatarDP
                      employee={emp}
                      className="h-14 w-14 shrink-0"
                      textClassName="text-[18px]"
                      rounded="rounded-2xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11.5px] font-medium text-[#0b57d0]">
                        {emp.squadId || 'PENDING'} · Draft
                      </p>
                      <h3 className="truncate font-display text-[20px] font-semibold leading-snug text-[#1f1f1f]">
                        {emp.nickname || emp.firstName}
                      </h3>
                      <p className="truncate text-[13px] text-[#444746]">
                        {getFullName(emp)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-1 border-t border-[#f0f2f5] pt-3 text-[13px] text-[#5f6368]">
                    <p className="truncate">{emp.email}</p>
                    <p className="tabular-nums">{emp.phone}</p>
                    <p>
                      {emp.entity} · {emp.department} · {emp.designation || 'Unassigned'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(emp.id)}
                    className="h-9 flex-1 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
                  >
                    Review & Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDraft(emp.id)}
                    title="Move to Trash"
                    aria-label={`Move ${getFullName(emp)} to Trash`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e5e8ec] text-[#b3261e] hover:bg-[#fce8e6]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {drafts.some(e=>e.sourceInviteToken)&&<p className="rounded-xl border bg-[#f8fafd] p-3 text-sm text-[#5f6368]">New online submissions are saved in MySQL. Pull or refresh the workspace before editing and saving if another administrator or candidate has updated it.</p>}
      {/* Sent Invites Pending Submission */}
      {pendingInvites.length > 0 && (
        <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#eceff3] pb-4">
            <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
              Sent Hola Invite Links
            </h2>
            <span className="text-[12.5px] text-[#5f6368] tabular-nums">
              {pendingInvites.length} awaiting response
            </span>
          </div>

          {error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}
          <ul className="divide-y divide-[#f0f2f5]">
            {pendingInvites.map((inv) => {
              const link = inviteUrl(inv.token);
              const firstName = inv.name.split(/\s+/)[0] || 'there';
              const msg = `HOLA ${firstName}! Shreyas Squad welcomes you. Please complete your enrollment here:\n\n${link}`;
              return (
                <li
                  key={inv.token}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#1f1f1f]">{inv.name}</p>
                    <p className="truncate text-[12.5px] text-[#5f6368]">
                      {inv.email} · {inv.mobile} · Created {formatDateTime(inv.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {shareableInvite(inv)?<>
                      <button onClick={()=>void copyLink(inv.token)} className="rounded-full bg-[#0b57d0] px-3 py-2 text-xs text-white">{copiedToken===inv.token?'Copied!':'Copy Link'}</button>
                      <a href={link} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#e8f0fe] px-3 py-2 text-xs text-[#0b57d0]">Open Hola</a>
                      <button onClick={()=>onPreviewHola(inv)} className="rounded-full border px-3 py-2 text-xs">Preview Hola</button>
                    </>:<>{canInvite&&<button onClick={()=>{setError('');void onReissue(inv).catch(e=>setError(e.message));}} className="rounded-full border px-3 py-2 text-xs">Generate Fresh Link</button>}<span className="text-xs text-[#5f6368]">Link unavailable or expired</span></>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
