import {NumberInput} from '../NumberInput';
import {payrollPolicy} from '../../utils/payrollDivision';
import { useState } from 'react';
import { Check, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { AppSettings, WorkspaceDefaults } from '../../types/employee';

interface SettingsDefaultsTabProps {
  settings: AppSettings;
  defaults: WorkspaceDefaults;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateDefaults: (next: WorkspaceDefaults) => void;
  onOpenDatabaseTab?: () => void;
}

export function SettingsDefaultsTab({
  settings,
  defaults,
  onUpdateSettings,
  onUpdateDefaults,
  onOpenDatabaseTab,
}: SettingsDefaultsTabProps) {
  const [newAssetType, setNewAssetType] = useState('');
  const [newEntryItem, setNewEntryItem] = useState('');
  const [newExitItem, setNewExitItem] = useState('');

  const [draftDefaults, setDraftDefaults] = useState<WorkspaceDefaults>(defaults);
  const [savedFlag, setSavedFlag] = useState(false);
  const policy=payrollPolicy(draftDefaults);

  const handleSaveDefaults = (e: React.FormEvent) => {
    e.preventDefault();
    const policy=payrollPolicy(draftDefaults);
    if((draftDefaults.salaryBasicPercent??50)+(draftDefaults.salaryHraPercent??40)>100){window.alert('Basic + HRA must not exceed 100%.');return;}
    onUpdateDefaults({
      ...draftDefaults,
      salaryBasicPercent:policy.basicPercent,salaryHraPercent:policy.hraPercent,
      ptCalculation:policy.ptCalculation,pfCalculation:policy.pfCalculation,pfRatePercent:policy.pfRatePercent,pfWageCeiling:policy.pfWageCeiling,
      defaultEmployeePf: Math.max(0, Number(draftDefaults.defaultEmployeePf) || 0),
      defaultEmployerPf: Math.max(0, Number(draftDefaults.defaultEmployerPf) || 0),
      defaultPt: Math.max(0, Number(draftDefaults.defaultPt) || 0),
    });
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2000);
  };

  const addAssetType = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAssetType.trim();
    if (!trimmed) return;
    if (settings.assetTypes.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setNewAssetType('');
      return;
    }
    onUpdateSettings({
      ...settings,
      assetTypes: [...settings.assetTypes, trimmed],
    });
    setNewAssetType('');
  };

  const addChecklist = (kind: 'entry' | 'exit', e: React.FormEvent) => {
    e.preventDefault();
    const raw = kind === 'entry' ? newEntryItem : newExitItem;
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (kind === 'entry') {
      onUpdateSettings({
        ...settings,
        entryChecklistTemplate: [...settings.entryChecklistTemplate, trimmed],
      });
      setNewEntryItem('');
    } else {
      onUpdateSettings({
        ...settings,
        exitChecklistTemplate: [...settings.exitChecklistTemplate, trimmed],
      });
      setNewExitItem('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Organization, Payroll & Hola Onboarding Defaults */}
      <form
        onSubmit={handleSaveDefaults}
        className="rounded-[20px] border border-[#e5e8ec] bg-white p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#eceff3] pb-4">
          <div>
            <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
              Organization, Payroll & Onboarding Defaults
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5f6368]">
              Shared contact info, standard salary deductions, payslip footer, and Hola onboarding headline.
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 self-start rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] sm:self-auto whitespace-nowrap"
          >
            {savedFlag ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save Defaults</span>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-[13px] font-medium text-[#444746]">
              Group / Organization Name
            </label>
            <input
              type="text"
              value={draftDefaults.organizationName}
              onChange={(e) =>
                setDraftDefaults((p) => ({ ...p, organizationName: e.target.value }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#444746]">
              Primary HR Email
            </label>
            <input
              type="email"
              value={draftDefaults.hrEmail}
              onChange={(e) => setDraftDefaults((p) => ({ ...p, hrEmail: e.target.value }))}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#444746]">
              Primary HR Phone
            </label>
            <input
              type="tel"
              value={draftDefaults.hrPhone}
              onChange={(e) => setDraftDefaults((p) => ({ ...p, hrPhone: e.target.value }))}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0] tabular-nums"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[13px] font-medium text-[#444746]">
              Headquarters Address
            </label>
            <input
              type="text"
              value={draftDefaults.headquartersAddress}
              onChange={(e) =>
                setDraftDefaults((p) => ({ ...p, headquartersAddress: e.target.value }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-[#e5e8ec] p-4">
            <h3 className="text-[15px] font-medium">Automatic payroll division</h3>
            <p className="mt-1 text-sm text-[#5f6368]">Applies when a gross salary is entered or changed. Existing saved salary configurations and payslips are not changed.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm">Basic (%)<NumberInput min={0} max={100} step="0.01" value={draftDefaults.salaryBasicPercent??50} onChange={e=>setDraftDefaults(p=>({...p,salaryBasicPercent:Number(e.target.value)}))} className="mt-1 h-10 w-full rounded-xl border px-3"/></label>
              <label className="text-sm">HRA (%)<NumberInput min={0} max={100} step="0.01" value={draftDefaults.salaryHraPercent??40} onChange={e=>setDraftDefaults(p=>({...p,salaryHraPercent:Number(e.target.value)}))} className="mt-1 h-10 w-full rounded-xl border px-3"/></label>
              <label className="text-sm">Other Allowances (%)<output className="mt-1 flex h-10 w-full items-center rounded-xl border bg-[#f8fafd] px-3">{100-policy.basicPercent-policy.hraPercent}</output></label>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="text-sm">PF contribution method<select value={policy.pfCalculation} onChange={e=>setDraftDefaults(p=>({...p,pfCalculation:e.target.value as WorkspaceDefaults['pfCalculation']}))} className="mt-1 h-10 w-full rounded-xl border px-3"><option value="fixed">Fixed workspace amounts</option><option value="basic-da-capped">Basic + DA / Other, capped</option><option value="basic-da-uncapped">Basic + DA / Other, uncapped</option><option value="basic-capped">Basic only, capped</option><option value="basic-uncapped">Basic only, uncapped</option><option value="manual">Manual amounts per employee</option></select></label>
              {(policy.pfCalculation.startsWith('basic-'))&&<label className="text-sm">PF rate (%) each<NumberInput min={0} max={100} step="0.01" value={policy.pfRatePercent} onChange={e=>setDraftDefaults(p=>({...p,pfRatePercent:Number(e.target.value)}))} className="mt-1 h-10 w-full rounded-xl border px-3"/></label>}
              {policy.pfCalculation.endsWith('-capped')&&<label className="text-sm">PF wage ceiling (₹)<NumberInput min={1} value={policy.pfWageCeiling} onChange={e=>setDraftDefaults(p=>({...p,pfWageCeiling:Number(e.target.value)}))} className="mt-1 h-10 w-full rounded-xl border px-3"/></label>}
            </div>
            <p className="mt-2 text-xs text-[#5f6368]">The Basic + DA method treats the 10% Other Allowances component as DA. Set PF applicability only in accordance with employee eligibility. Existing salary records retain their amounts until explicitly updated.</p>
          </div>
          <label className="block text-[13px] font-medium text-[#444746]">
            PT calculation method
            <select value={policy.ptCalculation} onChange={e=>setDraftDefaults(p=>({...p,ptCalculation:e.target.value as WorkspaceDefaults['ptCalculation']}))} className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5">
              <option value="telangana">Telangana salary slabs</option><option value="fixed">Fixed workspace amount</option><option value="manual">Manual amount</option>
            </select>
          </label>
          {policy.ptCalculation==='fixed'&&<div>
            <label className="block text-[13px] font-medium text-[#444746]">
              Default Professional Tax (₹)
            </label>
            <NumberInput
              min={0}
              value={draftDefaults.defaultPt}
              onChange={(e) =>
                setDraftDefaults((p) => ({ ...p, defaultPt: Number(e.target.value) }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0] tabular-nums"
            />
          </div>}
          {policy.pfCalculation==='fixed'&&<><div>
            <label className="block text-[13px] font-medium text-[#444746]">
              Default Employee PF (₹)
            </label>
            <NumberInput
              min={0}
              value={draftDefaults.defaultEmployeePf}
              onChange={(e) =>
                setDraftDefaults((p) => ({
                  ...p,
                  defaultEmployeePf: Number(e.target.value),
                }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#444746]">
              Default Employer PF (₹)
            </label>
            <NumberInput
              min={0}
              value={draftDefaults.defaultEmployerPf}
              onChange={(e) =>
                setDraftDefaults((p) => ({
                  ...p,
                  defaultEmployerPf: Number(e.target.value),
                }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0] tabular-nums"
            />
          </div></>}
          <div>
            <label className="block text-[13px] font-medium text-[#444746]">
              Hola Welcome Headline
            </label>
            <input
              type="text"
              value={draftDefaults.holaWelcomeHeadline}
              onChange={(e) =>
                setDraftDefaults((p) => ({ ...p, holaWelcomeHeadline: e.target.value }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[13px] font-medium text-[#444746]">
              Payslip Footer Disclaimer
            </label>
            <input
              type="text"
              value={draftDefaults.payslipFooterNote}
              onChange={(e) =>
                setDraftDefaults((p) => ({ ...p, payslipFooterNote: e.target.value }))
              }
              className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[13px] font-medium text-[#444746]">
              Hola Terms & Shreyas DNA Summary
            </label>
            <textarea
              rows={2}
              value={draftDefaults.holaTermsSummary}
              onChange={(e) =>
                setDraftDefaults((p) => ({ ...p, holaTermsSummary: e.target.value }))
              }
              className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0b57d0]"
            />
          </div>
        </div>
      </form>

      {/* Asset Types Configuration */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
        <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
          Asset Types Configuration
        </h2>
        <p className="mt-1 text-[13px] text-[#5f6368]">
          Powers the Asset Type dropdown inside every employee profile. Custom types typed during asset assignment are automatically saved here too.
        </p>

        <form onSubmit={addAssetType} className="mt-4 flex flex-wrap gap-2.5">
          <input
            type="text"
            value={newAssetType}
            onChange={(e) => setNewAssetType(e.target.value)}
            placeholder="Add new asset type (e.g. Drone, Tripod, Monitor)…"
            className="h-10 flex-1 min-w-[220px] rounded-full border border-[#d6dce4] px-4 text-[14px] outline-none focus:border-[#0b57d0]"
          />
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Type</span>
          </button>
        </form>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {settings.assetTypes.map((type) => (
            <div
              key={type}
              className="flex items-center justify-between rounded-[12px] border border-[#e5e8ec] bg-[#f8fafd] px-3.5 py-2.5 text-[13.5px]"
            >
              <span className="truncate font-medium text-[#1f1f1f]">{type}</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    assetTypes: settings.assetTypes.filter((t) => t !== type),
                  })
                }
                aria-label={`Remove ${type}`}
                className="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Entry & Exit Checklist Templates */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
          <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
            Entry Checklist Template
          </h2>
          <p className="mt-1 text-[13px] text-[#5f6368]">
            Assigned automatically when a Draft profile is published to Active Squad.
          </p>

          <form onSubmit={(e) => addChecklist('entry', e)} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newEntryItem}
              onChange={(e) => setNewEntryItem(e.target.value)}
              placeholder="Add onboarding step…"
              className="h-10 flex-1 rounded-full border border-[#d6dce4] px-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
            />
            <button
              type="submit"
              className="h-10 rounded-full bg-[#e8f0fe] px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
            >
              Add
            </button>
          </form>

          <ul className="mt-4 divide-y divide-[#f0f2f5]">
            {settings.entryChecklistTemplate.map((item, idx) => (
              <li
                key={`${item}-${idx}`}
                className="flex items-center justify-between gap-2 py-2.5 text-[13.5px]"
              >
                <span className="text-[#1f1f1f]">
                  {idx + 1}. {item}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      entryChecklistTemplate: settings.entryChecklistTemplate.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  aria-label={`Remove ${item}`}
                  className="text-[#5f6368] hover:text-[#b3261e]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
          <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
            Exit Checklist Template
          </h2>
          <p className="mt-1 text-[13px] text-[#5f6368]">
            Assigned automatically whenever an employee is marked Resigned or Terminated.
          </p>

          <form onSubmit={(e) => addChecklist('exit', e)} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newExitItem}
              onChange={(e) => setNewExitItem(e.target.value)}
              placeholder="Add exit clearance step…"
              className="h-10 flex-1 rounded-full border border-[#d6dce4] px-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
            />
            <button
              type="submit"
              className="h-10 rounded-full bg-[#e8f0fe] px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
            >
              Add
            </button>
          </form>

          <ul className="mt-4 divide-y divide-[#f0f2f5]">
            {settings.exitChecklistTemplate.map((item, idx) => (
              <li
                key={`${item}-${idx}`}
                className="flex items-center justify-between gap-2 py-2.5 text-[13.5px]"
              >
                <span className="text-[#1f1f1f]">
                  {idx + 1}. {item}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      exitChecklistTemplate: settings.exitChecklistTemplate.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  aria-label={`Remove ${item}`}
                  className="text-[#5f6368] hover:text-[#b3261e]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

    </div>
  );
}
