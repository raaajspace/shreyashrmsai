import { RotateCcw, Check } from 'lucide-react';
import type { Employee, EntityRecord, PayslipTemplateConfig } from '../../types/employee';
import {
  DEFAULT_PAYSLIP_TEMPLATE,
  PAYSLIP_THEME_STYLES,
} from '../../utils/payslipUtils';
import { PayslipDocument } from '../PayslipDocument';

interface SettingsPayslipTabProps {
  template: PayslipTemplateConfig;
  entities: EntityRecord[];
  employees: Employee[];
  onChange: (next: PayslipTemplateConfig) => void;
}

const TOGGLE_ITEMS: Array<{
  key: keyof Pick<
    PayslipTemplateConfig,
    | 'showDesignation'
    | 'showDepartment'
    | 'showBankAccount'
    | 'showPan'
    | 'showTransactionId'
    | 'showTotalDays'
    | 'showEmployerPf'
    | 'showAmountInWords'
    | 'showSignatureBlock'
  >;
  label: string;
  desc: string;
}> = [
  { key: 'showTransactionId', label: 'Transaction ID / UTR', desc: 'Show bank payout reference under summary' },
  { key: 'showTotalDays', label: 'Total Days in Month', desc: 'Display total month days alongside Paid & LOP' },
  { key: 'showDesignation', label: 'Designation', desc: 'Include employee designation row' },
  { key: 'showDepartment', label: 'Department', desc: 'Include department row' },
  { key: 'showBankAccount', label: 'Bank Account Number', desc: 'Show account number in Employee Summary' },
  { key: 'showPan', label: 'PAN Number', desc: 'Show tax PAN number in Employee Summary' },
  { key: 'showEmployerPf', label: 'Employer PF Contribution', desc: 'Show informational line below deductions' },
  { key: 'showAmountInWords', label: 'Amount in Words', desc: 'Print net pay spelled out in Indian Rupees' },
  { key: 'showSignatureBlock', label: 'Signature Block', desc: 'Include employee and signatory lines' },
];

export function SettingsPayslipTab({
  template,
  entities,employees,
  onChange,
}: SettingsPayslipTabProps) {
  const previewEmployee=employees.find(e=>Array.isArray(e.payslips)&&e.payslips.some(p=>p.status!=='Reversed'));
  const previewPayslip=previewEmployee?.payslips.find(p=>p.status!=='Reversed');
  const previewEntity=entities.find(e=>e.name===previewEmployee?.entity)||null;

  const update = <K extends keyof PayslipTemplateConfig>(
    key: K,
    value: PayslipTemplateConfig[K]
  ) => {
    onChange({ ...template, [key]: value });
  };

  const themes = Object.entries(PAYSLIP_THEME_STYLES) as Array<
    [PayslipTemplateConfig['accentTheme'], (typeof PAYSLIP_THEME_STYLES)['emerald']]
  >;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
            Payslip Format
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
            Customize accent colors, visible fields, line-item labels, and footer text. Changes apply immediately to every payslip generated across all entities.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange(DEFAULT_PAYSLIP_TEMPLATE)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset to Sample Format</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        {/* Controls Column */}
        <div className="space-y-5 xl:col-span-5">
          {/* Theme Picker */}
          <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <h3 className="font-display text-[15px] font-medium text-[#1f1f1f]">
              Accent Theme
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[#5f6368]">
              Controls the Net Pay highlight card and bottom payable bar tint.
            </p>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              {themes.map(([key, style]) => {
                const selected = template.accentTheme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => update('accentTheme', key)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${
                      selected
                        ? 'border-[#0b57d0] bg-[#f4f8ff] text-[#0b57d0]'
                        : 'border-[#e5e8ec] bg-white text-[#3c4043] hover:bg-[#f8fafd]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-3.5 w-3.5 shrink-0 rounded-full ${style.swatch}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{style.label}</span>
                    </span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Visibility Toggles */}
          <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <h3 className="font-display text-[15px] font-medium text-[#1f1f1f]">
              Visible Sections &amp; Fields
            </h3>
            <div className="mt-3 divide-y divide-[#f0f2f5]">
              {TOGGLE_ITEMS.map((item) => {
                const checked = template[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-[#1f1f1f]">{item.label}</p>
                      <p className="text-[12px] text-[#5f6368]">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => update(item.key, e.target.checked)}
                      className="h-4 w-4 shrink-0 rounded accent-[#0b57d0]"
                    />
                  </label>
                );
              })}
            </div>
          </section>

          {/* Labels & Footer */}
          <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <h3 className="font-display text-[15px] font-medium text-[#1f1f1f]">
              Section &amp; Line-Item Labels
            </h3>
            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">Earnings Header</label>
                <input
                  type="text"
                  value={template.earningsHeader}
                  onChange={(e) => update('earningsHeader', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">Deductions Header</label>
                <input
                  type="text"
                  value={template.deductionsHeader}
                  onChange={(e) => update('deductionsHeader', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">Basic Label</label>
                <input
                  type="text"
                  value={template.basicLabel}
                  onChange={(e) => update('basicLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">HRA Label</label>
                <input
                  type="text"
                  value={template.hraLabel}
                  onChange={(e) => update('hraLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">Other Allowances Label</label>
                <input
                  type="text"
                  value={template.otherAllowancesLabel}
                  onChange={(e) => update('otherAllowancesLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">TDS / Tax Label</label>
                <input
                  type="text"
                  value={template.tdsLabel}
                  onChange={(e) => update('tdsLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">PF Label</label>
                <input
                  type="text"
                  value={template.pfLabel}
                  onChange={(e) => update('pfLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">PT Label</label>
                <input
                  type="text"
                  value={template.ptLabel}
                  onChange={(e) => update('ptLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">LOP Deduction Label</label>
                <input
                  type="text"
                  value={template.lopLabel}
                  onChange={(e) => update('lopLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">Salary Advance Label</label>
                <input
                  type="text"
                  value={template.advanceLabel}
                  onChange={(e) => update('advanceLabel', e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[12px] font-medium text-[#5f6368]">Footer Note</label>
                <input
                  type="text"
                  value={template.footerNote}
                  onChange={(e) => update('footerNote', e.target.value)}
                  placeholder="Optional custom footer note (leave blank to hide)"
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Live Preview Column */}
        <div className="xl:col-span-7 xl:sticky xl:top-20">
          <div className="rounded-[20px] border border-[#e5e8ec] bg-[#f4f6fa] p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-medium text-[#444746]">
                Live Preview
              </p>
              <span className="text-[11.5px] text-[#5f6368]">
                Updates as you edit
              </span>
            </div>
            {previewEmployee&&previewPayslip?<PayslipDocument payslip={previewPayslip} employee={previewEmployee} entity={previewEntity} template={template}/>:<p className="rounded-xl bg-white p-6 text-center text-sm text-[#5f6368]">Generate a payslip to preview your configured format. No example employee or payroll figures are loaded.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
