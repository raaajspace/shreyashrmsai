import {PayrollPtField} from '../PayrollPtField';
import {OptionalTdsField} from '../OptionalTdsField';
import {NumberInput} from '../NumberInput';
import {withGross,editPf,isPfEnabled,type PayrollPolicy} from '../../utils/payrollDivision';
import {PayrollPfControl} from '../PayrollPfControl';
import {useDepartmentSelection} from '../DepartmentsContext';
import { useState } from 'react';
import {
  ArrowLeftRight,
  Laptop,
  Pin,
  Plus,
  Smartphone,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type {
  AssetPhoto,
  DepartmentName,
  DesignationRevision,
  Employee,
  EmployeeAsset,
  EntityName,
  SalaryRevision,
} from '../../types/employee';
import {

  calculateSalaryBreakdown,
  formatDate,
  formatDateTime,
  formatINR,
  getMonthlyAdvanceDeduction,
  readFileAsDataUrl,
} from '../../utils/hrms';
import { ModalShell } from './ProfileModals';

/* ------------------------- 1. NOTES TAB ------------------------- */
export function ProfileNotesTab({
  employee,
  onAddNote,
  onTogglePinNote,
  onDeleteNote,
}: {
  employee: Employee;
  onAddNote: (content: string) => void;
  onTogglePinNote: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
}) {
  const [content, setContent] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    onAddNote(content.trim());
    setContent('');
  };

  const sorted = [...employee.notes].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return (
    <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6 space-y-6">
      <div>
        <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">Internal Notes</h3>
        <p className="mt-0.5 text-[13px] text-[#5f6368]">
          Timestamped HR notes, feedback, and context for {employee.nickname}.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={`Write a note about ${employee.nickname}…`}
          className="w-full rounded-[12px] border border-[#d6dce4] p-3.5 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!content.trim()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Note</span>
          </button>
        </div>
      </form>

      {sorted.length === 0 ? (
        <p className="py-8 text-center text-[14px] text-[#5f6368]">
          No notes recorded yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#f0f2f5]">
          {sorted.map((note) => (
            <li key={note.id} className="flex items-start justify-between gap-4 py-4">
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-[#1f1f1f]">
                  {note.content}
                </p>
                <p className="mt-1.5 text-[12px] text-[#5f6368] tabular-nums">
                  {note.pinned ? 'Pinned · ' : ''}By {note.author} · {formatDateTime(note.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onTogglePinNote(note.id)}
                  title={note.pinned ? 'Unpin note' : 'Pin note'}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    note.pinned
                      ? 'bg-[#e8f0fe] text-[#0b57d0]'
                      : 'text-[#5f6368] hover:bg-[#f0f4f9]'
                  }`}
                >
                  <Pin className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNote(note.id)}
                  title="Delete note"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------------- 2. REVISIONS TAB ------------------------ */
export function ProfileRevisionsTab({
  employee,
  entityNames,
  payrollDefaults,
  onAddSalaryRevision,
  onAddDesignationRevision,
}: {
  employee: Employee;
  entityNames: string[];
  payrollDefaults: PayrollPolicy;
  onAddSalaryRevision: (rev: Omit<SalaryRevision, 'id' | 'updatedBy'>) => void;
  onAddDesignationRevision: (rev: Omit<DesignationRevision, 'id' | 'updatedBy'>) => void;
}) {
  const departmentSelection=useDepartmentSelection();
  const [salModalOpen, setSalModalOpen] = useState(false);
  const [desModalOpen, setDesModalOpen] = useState(false);

  const [salDate, setSalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newGross, setNewGross] = useState(String(employee.salaryConfig.grossSalary));
  const [revisionConfig,setRevisionConfig]=useState(employee.salaryConfig);
  const [salReason, setSalReason] = useState('');

  const [desDate, setDesDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newDes, setNewDes] = useState(employee.designation);
  const [newDept, setNewDept] = useState<DepartmentName>(employee.department);
  const [newEntity, setNewEntity] = useState<EntityName>(employee.entity);
  const [desRemarks, setDesRemarks] = useState('');

  const adv = getMonthlyAdvanceDeduction(employee);
  const currentNet = calculateSalaryBreakdown(employee.salaryConfig, adv).netSalary;

  const handleSaveSalaryRev = (e: React.FormEvent) => {
    e.preventDefault();
    const grossVal = Math.max(0, Math.round(Number(newGross) || 0));
    if (!grossVal) return;
    const nextCfg = revisionConfig.grossSalary === grossVal ? revisionConfig : withGross(revisionConfig,grossVal,payrollDefaults);
    const nextNet = calculateSalaryBreakdown(nextCfg, adv).netSalary;
    onAddSalaryRevision({
      effectiveDate: salDate,
      previousGross: employee.salaryConfig.grossSalary,
      newGross: grossVal,
      previousNet: currentNet,
      newNet: nextNet,
      reason: salReason.trim() || 'Salary revision',
      salaryConfig: nextCfg,
    });
    setSalReason('');
    setSalModalOpen(false);
  };

  const handleSaveDesRev = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDes.trim()) return;
    if((employee.department!==newDept||employee.entity!==newEntity)&&!departmentSelection.valid(newEntity,newDept)){window.alert('Choose an active department for this entity.');return;}
    onAddDesignationRevision({
      effectiveDate: desDate,
      previousDesignation: employee.designation,
      newDesignation: newDes.trim(),
      previousDepartment: employee.department,
      newDepartment: newDept,
      previousEntity: employee.entity,
      newEntity,
      remarks: desRemarks.trim() || 'Designation revision',
    });
    setDesRemarks('');
    setDesModalOpen(false);
  };

  const inputClass =
    'mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] bg-white px-3 text-[14px] outline-none focus:border-[#0b57d0]';

  return (
    <div className="space-y-6">
      {/* Salary Revisions */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="h-5 w-5 text-[#0b57d0]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                Salary Revisions
              </h3>
              <p className="text-[13px] text-[#5f6368]">
                Track appraisals and revised compensation with effective dates.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewGross(String(employee.salaryConfig.grossSalary));
              setRevisionConfig(employee.salaryConfig);
              setSalModalOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Revise Salary</span>
          </button>
        </div>

        {employee.salaryRevisions.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-[#5f6368]">
            No salary revisions recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#f0f2f5]">
            {[...employee.salaryRevisions]
              .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))
              .map((rev) => {
                const delta = rev.newGross - rev.previousGross;
                return (
                  <li key={rev.id} className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium text-[#1f1f1f] tabular-nums">
                        {formatINR(rev.previousGross)} → <span className="text-[#0b57d0]">{formatINR(rev.newGross)}</span>{' '}
                        <span className={`text-[12.5px] font-normal ${delta >= 0 ? 'text-[#188038]' : 'text-[#b3261e]'}`}>
                          ({delta >= 0 ? '+' : ''}{formatINR(delta)}/mo)
                        </span>
                      </p>
                      <p className="text-[13px] text-[#5f6368]">
                        {rev.reason} · Updated by {rev.updatedBy}
                      </p>
                    </div>
                    <span className="shrink-0 text-[12.5px] font-medium text-[#444746] tabular-nums">
                      Effective {formatDate(rev.effectiveDate)}
                    </span>
                  </li>
                );
              })}
          </ul>
        )}
      </section>

      {/* Designation Revisions */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
          <div>
            <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">
              Designation & Role Revisions
            </h3>
            <p className="text-[13px] text-[#5f6368]">
              Record promotions, department transfers, and entity changes over time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewDes(employee.designation);
              setNewDept(employee.department);
              setNewEntity(employee.entity);
              setDesModalOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Revise Designation</span>
          </button>
        </div>

        {employee.designationRevisions.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-[#5f6368]">
            No designation revisions recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#f0f2f5]">
            {[...employee.designationRevisions]
              .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))
              .map((rev) => (
                <li key={rev.id} className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-[#1f1f1f]">
                      {rev.previousDesignation} → <span className="text-[#0b57d0]">{rev.newDesignation}</span>
                    </p>
                    <p className="text-[13px] text-[#5f6368]">
                      {rev.newDepartment} · {rev.newEntity} · {rev.remarks}
                    </p>
                  </div>
                  <span className="shrink-0 text-[12.5px] font-medium text-[#444746] tabular-nums">
                    Effective {formatDate(rev.effectiveDate)}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>

      {/* Revise Salary Modal */}
      <ModalShell open={salModalOpen} onClose={() => setSalModalOpen(false)} title="Add Salary Revision" subtitle={`Updates active gross salary and logs revision history for ${employee.nickname}.`}>
        <form onSubmit={handleSaveSalaryRev} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Effective Date *</label>
              <input type="date" required value={salDate} onChange={(e) => setSalDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">New Gross Salary (₹) *</label>
              <NumberInput required min={1} value={newGross} onChange={(e) => {setNewGross(e.target.value);setRevisionConfig(p=>withGross(p,Number(e.target.value),payrollDefaults));}} className={`${inputClass} tabular-nums`} />
            </div>
          </div>
          <PayrollPfControl value={revisionConfig} policy={payrollDefaults} onChange={setRevisionConfig}/>
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f8fafd] p-3 text-sm">
            <span>Basic <strong className="block">{formatINR(revisionConfig.basicSalary)}</strong></span>
            <span>HRA <strong className="block">{formatINR(revisionConfig.hra)}</strong></span>
            <span>Other Allowances <strong className="block">{formatINR(revisionConfig.otherAllowances)}</strong></span>
            <span>Estimated Net <strong className="block">{formatINR(calculateSalaryBreakdown(revisionConfig,adv).netSalary)}</strong></span>
            {isPfEnabled(revisionConfig)&&(['employeePf','employerPf'] as const).map(key=><label key={key}>{key==='employeePf'?'Employee PF':'Employer PF'}<NumberInput min={0} className={inputClass} value={revisionConfig[key]} onChange={e=>setRevisionConfig(p=>editPf(p,key,Number(e.target.value)))}/></label>)}
          </div>
          <PayrollPtField value={revisionConfig} onChange={setRevisionConfig} policy={payrollDefaults}/>
          <OptionalTdsField value={revisionConfig.tds} onChange={value=>setRevisionConfig(prev=>({...prev,tds:value}))}/>
          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Reason / Remarks</label>
            <input type="text" value={salReason} onChange={(e) => setSalReason(e.target.value)} placeholder="e.g. Annual appraisal FY 2026–27" className={inputClass} />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setSalModalOpen(false)} className="h-10 rounded-full px-5 text-[14px] text-[#444746] hover:bg-[#f0f4f9]">Cancel</button>
            <button type="submit" className="h-10 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0]">Save Revision</button>
          </div>
        </form>
      </ModalShell>

      {/* Revise Designation Modal */}
      <ModalShell open={desModalOpen} onClose={() => setDesModalOpen(false)} title="Add Designation Revision" subtitle={`Updates active role and logs promotion history for ${employee.nickname}.`}>
        <form onSubmit={handleSaveDesRev} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Effective Date *</label>
              <input type="date" required value={desDate} onChange={(e) => setDesDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">New Designation *</label>
              <input type="text" required value={newDes} onChange={(e) => setNewDes(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Department</label>
              <select value={newDept} onChange={(e) => setNewDept(e.target.value as DepartmentName)} className={inputClass}>
                <option value="">Select department</option>
                {newDept&&!departmentSelection.valid(newEntity,newDept)&&<option value={newDept}>{newDept} (current / unavailable)</option>}
                {departmentSelection.options(newEntity).map(d=><option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Entity</label>
              <select value={newEntity} onChange={(e) => {setNewEntity(e.target.value as EntityName);if(!departmentSelection.valid(e.target.value,newDept))setNewDept('');}} className={inputClass}>
                {entityNames.map((ent) => <option key={ent} value={ent}>{ent}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Remarks</label>
            <input type="text" value={desRemarks} onChange={(e) => setDesRemarks(e.target.value)} placeholder="e.g. Promoted after festival release campaign" className={inputClass} />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setDesModalOpen(false)} className="h-10 rounded-full px-5 text-[14px] text-[#444746] hover:bg-[#f0f4f9]">Cancel</button>
            <button type="submit" className="h-10 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0]">Save Revision</button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}

/* ------------------------ 3. ASSETS TAB ------------------------- */
export function ProfileAssetsTab({
  employee,
  assetTypes,
  onAddAsset,
  onHandoverAsset,
  onDeleteAsset,
  onEnsureAssetType,
}: {
  employee: Employee;
  assetTypes: string[];
  onAddAsset: (asset: Omit<EmployeeAsset, 'id' | 'status'>) => void;
  onHandoverAsset: (assetId: string, handoverDate: string, notes: string) => void;
  onDeleteAsset: (assetId: string) => void;
  onEnsureAssetType: (assetType: string) => void;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [assetType, setAssetType] = useState(assetTypes[0] || 'Laptop');
  const [assetName, setAssetName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [simNumber, setSimNumber] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [carrier, setCarrier] = useState('');
  const [givenDate, setGivenDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState('');
  const [photos, setPhotos] = useState<AssetPhoto[]>([]);

  const [handoverTarget, setHandoverTarget] = useState<EmployeeAsset | null>(null);
  const [handoverDate, setHandoverDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [handoverNotes, setHandoverNotes] = useState('');

  const isSim = assetType.trim().toLowerCase().includes('sim');

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files) return;
    const loaded: AssetPhoto[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      const dataUrl = await readFileAsDataUrl(file);
      loaded.push({ id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: file.name, dataUrl });
    }
    setPhotos((prev) => [...prev, ...loaded]);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedType = assetType.trim() || 'Other';
    onEnsureAssetType(cleanedType);
    onAddAsset({
      assetType: cleanedType,
      assetName: assetName.trim() || cleanedType,
      serialNumber: serialNumber.trim() || simNumber.trim(),
      simNumber: isSim ? simNumber.trim() : undefined,
      mobileNumber: isSim ? mobileNumber.trim() : undefined,
      carrier: isSim ? carrier.trim() : undefined,
      givenDate,
      photos,
      remarks: remarks.trim(),
    });
    setAssetName('');
    setSerialNumber('');
    setSimNumber('');
    setMobileNumber('');
    setCarrier('');
    setRemarks('');
    setPhotos([]);
    setAddOpen(false);
  };

  const handleConfirmHandover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverTarget) return;
    onHandoverAsset(handoverTarget.id, handoverDate, handoverNotes.trim() || 'Asset handed over in good condition.');
    setHandoverTarget(null);
    setHandoverNotes('');
  };

  const inputClass =
    'mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] bg-white px-3 text-[14px] outline-none focus:border-[#0b57d0]';

  return (
    <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
        <div>
          <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">
            Assigned Assets & Handover
          </h3>
          <p className="mt-0.5 text-[13px] text-[#5f6368]">
            Track laptops, SIM cards, cameras, and custom gear. Typing a new asset type adds it to Settings automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Asset</span>
        </button>
      </div>

      {employee.assets.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-[#5f6368]">
          No assets assigned to {employee.nickname} yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {employee.assets.map((asset) => {
            const isSimAsset = asset.assetType.toLowerCase().includes('sim');
            return (
              <article
                key={asset.id}
                className="flex flex-col justify-between rounded-[18px] border border-[#e5e8ec] bg-[#fcfdff] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f0fe] text-[#0b57d0]">
                        {isSimAsset ? (
                          <Smartphone className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Laptop className="h-5 w-5" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-[#5f6368]">{asset.assetType}</p>
                        <h4 className="truncate font-display text-[16px] font-medium text-[#1f1f1f]">
                          {asset.assetName}
                        </h4>
                      </div>
                    </div>
                    <span
                      className={`text-[12px] font-medium whitespace-nowrap ${
                        asset.status === 'Assigned' ? 'text-[#0b57d0]' : 'text-[#188038]'
                      }`}
                    >
                      {asset.status}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
                    <div>
                      <p className="text-[11.5px] text-[#5f6368]">Serial / Asset ID</p>
                      <p className="font-mono text-[12.5px] text-[#1f1f1f] tabular-nums">
                        {asset.serialNumber || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] text-[#5f6368]">Given Date</p>
                      <p className="text-[#1f1f1f] tabular-nums">{formatDate(asset.givenDate)}</p>
                    </div>
                    {isSimAsset && (
                      <>
                        <div>
                          <p className="text-[11.5px] text-[#5f6368]">SIM Number</p>
                          <p className="font-mono text-[12px] text-[#1f1f1f] tabular-nums">{asset.simNumber || '—'}</p>
                        </div>
                        <div>
                          <p className="text-[11.5px] text-[#5f6368]">Mobile / Carrier</p>
                          <p className="text-[#1f1f1f] tabular-nums">
                            {asset.mobileNumber || '—'} {asset.carrier ? `· ${asset.carrier}` : ''}
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {asset.remarks && (
                    <p className="mt-3 text-[13px] text-[#444746]">{asset.remarks}</p>
                  )}

                  {asset.photos.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {asset.photos.map((ph) => (
                        <img
                          key={ph.id}
                          src={ph.dataUrl}
                          alt={ph.name}
                          className="h-16 w-20 rounded-lg border border-[#e5e8ec] object-cover"
                        />
                      ))}
                    </div>
                  )}

                  {asset.status === 'Returned' && (
                    <p className="mt-3 rounded-[10px] bg-[#f4fbf6] px-3 py-2 text-[12.5px] text-[#137333]">
                      Handed over on <span className="tabular-nums font-medium">{formatDate(asset.handoverDate || '')}</span>
                      {asset.handoverNotes ? ` · ${asset.handoverNotes}` : ''}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#eceff3] pt-3">
                  {asset.status === 'Assigned' ? (
                    <button
                      type="button"
                      onClick={() => setHandoverTarget(asset)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-3.5 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Handover / Return</span>
                    </button>
                  ) : (
                    <span className="text-[12px] text-[#5f6368]">Recorded in Activity Log</span>
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteAsset(asset.id)}
                    aria-label="Delete asset"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Asset Modal */}
      <ModalShell
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Asset"
        subtitle="Select an existing asset type or type a new one to auto-create it in Settings."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Asset Type *</label>
              <input
                list="shreyas-asset-types"
                required
                value={assetType}
                onChange={(e) => setAssetType(e.target.value)}
                placeholder="Type or select (Laptop, SIM Card…)"
                className={inputClass}
              />
              <datalist id="shreyas-asset-types">
                {assetTypes.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Asset Name / Model *</label>
              <input
                type="text"
                required
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder={isSim ? 'Corporate Postpaid SIM' : 'MacBook Pro 14"'}
                className={inputClass}
              />
            </div>
          </div>

          {isSim ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="text-[12.5px] font-medium text-[#444746]">SIM Number *</label>
                <input required value={simNumber} onChange={(e) => setSimNumber(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="text-[12.5px] font-medium text-[#444746]">Mobile Number *</label>
                <input required value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="text-[12.5px] font-medium text-[#444746]">Operator</label>
                <input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Airtel / Jio" className={inputClass} />
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Serial Number / ID</label>
              <input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="text-[12.5px] font-medium text-[#444746]">Given / Submitted Date *</label>
              <input type="date" required value={givenDate} onChange={(e) => setGivenDate(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Asset Photos</label>
            <label className="mt-1.5 flex h-11 cursor-pointer items-center gap-2 rounded-[8px] border border-dashed border-[#c4c9d0] px-3.5 text-[13.5px] text-[#444746] hover:bg-[#f8fafd]">
              <Upload className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
              <span>{photos.length > 0 ? `${photos.length} photo(s) attached` : 'Upload laptop / gear photos…'}</span>
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => void handlePhotoUpload(e.target.files)} />
            </label>
          </div>

          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Remarks / Notes</label>
            <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="mt-1.5 w-full rounded-[8px] border border-[#d6dce4] p-3 text-[14px] outline-none focus:border-[#0b57d0]" />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="h-10 rounded-full px-5 text-[14px] text-[#444746] hover:bg-[#f0f4f9]">Cancel</button>
            <button type="submit" className="h-10 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0]">Assign Asset</button>
          </div>
        </form>
      </ModalShell>

      {/* Handover Asset Modal */}
      <ModalShell
        open={Boolean(handoverTarget)}
        onClose={() => setHandoverTarget(null)}
        title="Asset Handover / Return"
        subtitle={handoverTarget ? `${handoverTarget.assetName} (${handoverTarget.serialNumber || handoverTarget.assetType})` : undefined}
      >
        <form onSubmit={handleConfirmHandover} className="space-y-4">
          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Handover Date *</label>
            <input type="date" required value={handoverDate} onChange={(e) => setHandoverDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="text-[12.5px] font-medium text-[#444746]">Condition & Remarks</label>
            <textarea rows={3} value={handoverNotes} onChange={(e) => setHandoverNotes(e.target.value)} placeholder="Condition of asset, accessories returned…" className="mt-1.5 w-full rounded-[8px] border border-[#d6dce4] p-3 text-[14px] outline-none focus:border-[#0b57d0]" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setHandoverTarget(null)} className="h-10 rounded-full px-5 text-[14px] text-[#444746] hover:bg-[#f0f4f9]">Cancel</button>
            <button type="submit" className="h-10 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0]">Confirm Handover</button>
          </div>
        </form>
      </ModalShell>
    </section>
  );
}
