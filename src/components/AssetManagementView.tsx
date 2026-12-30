import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Laptop,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetCategory,
  AssetCondition,
  AssetRepairEntry,
  Employee,
  EntityRecord,
  ManagedAsset,
} from '../types/employee';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  buildAssetsCsv,
  generateNextAssetCode,
  getWarrantyStatus,
} from '../utils/assetManagementUtils';
import {
  buildWhatsAppHref,
  downloadTextFile,
  formatDate,
  formatINR,
  getFullName,
  readFileAsDataUrl,
} from '../utils/hrms';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import {
  CustomFieldsInlineSummary,
  CustomFieldsSection,
  CustomizeFieldsButton,
} from './CustomFieldsSection';
import { buildRecordKey } from '../utils/customFields';

interface AssetManagementViewProps {
  assets: ManagedAsset[];
  employees: Employee[];
  entities: EntityRecord[];
  activeCompanyFilter: string;
  actorName: string;
  canManage: boolean;
  onAddAsset: (asset: ManagedAsset) => void;
  onUpdateAsset: (id: string, patch: Partial<ManagedAsset>) => void;
  onDeleteAsset: (id: string) => void;
  onOpenProfile: (employeeId: string) => void;
}

const inputClass =
  'mt-1 h-10 w-full rounded-xl border border-[#d6dce4] bg-white px-3 text-[13.5px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]';

export function AssetManagementView({
  assets,
  employees,
  entities,
  activeCompanyFilter,
  actorName,
  canManage,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
  onOpenProfile,
}: AssetManagementViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AssetCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'Assigned' | 'Available' | 'In Repair' | 'Retired' | 'WarrantyAlert' | 'ExitHold'
  >('ALL');
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [transferModalAsset, setTransferModalAsset] = useState<ManagedAsset | null>(null);
  const [repairModalAsset, setRepairModalAsset] = useState<ManagedAsset | null>(null);
  const [ackModalAsset, setAckModalAsset] = useState<ManagedAsset | null>(null);
  const [invoicePreview, setInvoicePreview] = useState<{
    title: string;
    url: string;
    fileName?: string;
    mimeType?: string;
  } | null>(null);
  const [toast, setToast] = useState('');

  // Form state for Add/Edit Asset
  const [form, setForm] = useState({
    assetCode: '',
    entity: activeCompanyFilter !== 'ALL' ? activeCompanyFilter : entities[0]?.name || 'Shreyas Media',
    category: 'Laptop' as AssetCategory,
    name: '',
    brand: '',
    model: '',
    serialOrImei: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    purchasePrice: '',
    warrantyExpiryDate: '',
    assignedEmployeeId: '',
    allocationDate: '',
    returnDate: '',
    condition: 'New' as AssetCondition,
    status: 'Available' as ManagedAsset['status'],
    invoiceFileName: '',
    invoiceDataUrl: '',
    invoiceMimeType: '',
    notes: '',
  });
  const [formError, setFormError] = useState('');

  // Transfer modal state
  const [transferToId, setTransferToId] = useState('');
  const [transferDate, setTransferDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [transferCondition, setTransferCondition] = useState<AssetCondition>('Good');
  const [transferNotes, setTransferNotes] = useState('');

  // Repair modal state
  const [repairForm, setRepairForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    vendor: '',
    issue: '',
    cost: '',
    status: 'Open' as AssetRepairEntry['status'],
    notes: '',
  });

  // Acknowledgement modal state
  const [ackForm, setAckForm] = useState({
    acknowledged: true,
    acknowledgedAt: new Date().toISOString().slice(0, 10),
    method: 'Signed Form' as NonNullable<ManagedAsset['acknowledgement']['method']>,
    proofFileName: '',
    proofDataUrl: '',
    notes: '',
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFormOpen(false);
        setTransferModalAsset(null);
        setRepairModalAsset(null);
        setAckModalAsset(null);
        setInvoicePreview(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  const isExitHoldAsset = (asset: ManagedAsset) => {
    if (!asset.assignedEmployeeId || asset.status !== 'Assigned') return false;
    const emp = empMap.get(asset.assignedEmployeeId);
    if (!emp) return false;
    return (
      emp.status === 'Exit In Progress' ||
      emp.status === 'Resigned' ||
      emp.status === 'Terminated'
    );
  };

  const stats = useMemo(() => {
    const totalValue = assets.reduce((s, a) => s + (a.purchasePrice || 0), 0);
    const assigned = assets.filter((a) => a.status === 'Assigned').length;
    const available = assets.filter((a) => a.status === 'Available').length;
    const inRepair = assets.filter((a) => a.status === 'In Repair').length;
    const warrantyAlerts = assets.filter((a) => {
      const w = getWarrantyStatus(a.warrantyExpiryDate);
      return w.state === 'expired' || w.state === 'expiring-soon';
    });
    const exitHolds = assets.filter(isExitHoldAsset);
    const unacknowledged = assets.filter(
      (a) => a.status === 'Assigned' && !a.acknowledgement.acknowledged
    ).length;
    return {
      total: assets.length,
      totalValue,
      assigned,
      available,
      inRepair,
      warrantyAlerts,
      exitHolds,
      unacknowledged,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets, empMap]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (statusFilter === 'WarrantyAlert') {
        const w = getWarrantyStatus(a.warrantyExpiryDate);
        if (w.state !== 'expired' && w.state !== 'expiring-soon') return false;
      } else if (statusFilter === 'ExitHold') {
        if (!isExitHoldAsset(a)) return false;
      } else if (statusFilter !== 'ALL' && a.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const emp = a.assignedEmployeeId ? empMap.get(a.assignedEmployeeId) : undefined;
      return [
        a.assetCode,
        a.entity,
        a.category,
        a.name,
        a.brand,
        a.model,
        a.serialOrImei,
        a.condition,
        a.status,
        emp ? getFullName(emp) : '',
        emp?.squadId || '',
        a.notes || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets, categoryFilter, statusFilter, search, empMap]);

  const selectedAsset =
    assets.find((a) => a.id === selectedAssetId) || filteredAssets[0] || null;

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      assetCode: generateNextAssetCode(assets),
      entity:
        activeCompanyFilter !== 'ALL'
          ? activeCompanyFilter
          : entities[0]?.name || 'Shreyas Media',
      category: 'Laptop',
      name: '',
      brand: '',
      model: '',
      serialOrImei: '',
      purchaseDate: new Date().toISOString().slice(0, 10),
      purchasePrice: '',
      warrantyExpiryDate: '',
      assignedEmployeeId: '',
      allocationDate: '',
      returnDate: '',
      condition: 'New',
      status: 'Available',
      invoiceFileName: '',
      invoiceDataUrl: '',
      invoiceMimeType: '',
      notes: '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (asset: ManagedAsset) => {
    setEditingId(asset.id);
    setForm({
      assetCode: asset.assetCode,
      entity: asset.entity,
      category: asset.category,
      name: asset.name,
      brand: asset.brand,
      model: asset.model,
      serialOrImei: asset.serialOrImei,
      purchaseDate: asset.purchaseDate || '',
      purchasePrice: asset.purchasePrice ? String(asset.purchasePrice) : '',
      warrantyExpiryDate: asset.warrantyExpiryDate || '',
      assignedEmployeeId: asset.assignedEmployeeId || '',
      allocationDate: asset.allocationDate || '',
      returnDate: asset.returnDate || '',
      condition: asset.condition,
      status: asset.status,
      invoiceFileName: asset.invoiceFileName || '',
      invoiceDataUrl: asset.invoiceDataUrl || '',
      invoiceMimeType: asset.invoiceMimeType || '',
      notes: asset.notes || '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleInvoiceUpload = async (file: File) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({
        ...prev,
        invoiceFileName: file.name,
        invoiceDataUrl: dataUrl,
        invoiceMimeType: file.type || 'application/pdf',
      }));
    } catch {
      setFormError('Could not read uploaded invoice file.');
    }
  };

  const handleSaveAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.assetCode.trim()) {
      setFormError('Asset ID is required.');
      return;
    }
    if (!form.name.trim()) {
      setFormError('Asset name is required.');
      return;
    }
    const priceNum = Math.max(0, Number(form.purchasePrice) || 0);
    const assignedId = form.assignedEmployeeId || undefined;
    const computedStatus: ManagedAsset['status'] =
      form.condition === 'Retired'
        ? 'Retired'
        : form.status === 'In Repair'
        ? 'In Repair'
        : assignedId
        ? 'Assigned'
        : 'Available';

    const now = new Date().toISOString();

    if (editingId) {
      onUpdateAsset(editingId, {
        assetCode: form.assetCode.trim().toUpperCase(),
        entity: form.entity,
        category: form.category,
        name: form.name.trim(),
        brand: form.brand.trim(),
        model: form.model.trim(),
        serialOrImei: form.serialOrImei.trim(),
        purchaseDate: form.purchaseDate,
        purchasePrice: priceNum,
        warrantyExpiryDate: form.warrantyExpiryDate || undefined,
        assignedEmployeeId: assignedId,
        allocationDate: assignedId ? form.allocationDate || now.slice(0, 10) : form.allocationDate || undefined,
        returnDate: form.returnDate || undefined,
        condition: form.condition,
        status: computedStatus,
        invoiceFileName: form.invoiceFileName || undefined,
        invoiceDataUrl: form.invoiceDataUrl || undefined,
        invoiceMimeType: form.invoiceMimeType || undefined,
        notes: form.notes.trim() || undefined,
        updatedAt: now,
      });
      showToast(`Updated asset ${form.assetCode.trim().toUpperCase()}`);
    } else {
      const created: ManagedAsset = {
        id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        assetCode: form.assetCode.trim().toUpperCase(),
        entity: form.entity,
        category: form.category,
        name: form.name.trim(),
        brand: form.brand.trim(),
        model: form.model.trim(),
        serialOrImei: form.serialOrImei.trim(),
        purchaseDate: form.purchaseDate,
        purchasePrice: priceNum,
        warrantyExpiryDate: form.warrantyExpiryDate || undefined,
        assignedEmployeeId: assignedId,
        allocationDate: assignedId ? form.allocationDate || now.slice(0, 10) : undefined,
        returnDate: form.returnDate || undefined,
        condition: form.condition,
        status: computedStatus,
        invoiceFileName: form.invoiceFileName || undefined,
        invoiceDataUrl: form.invoiceDataUrl || undefined,
        invoiceMimeType: form.invoiceMimeType || undefined,
        repairs: [],
        transfers: [],
        acknowledgement: { acknowledged: false },
        notes: form.notes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      onAddAsset(created);
      setSelectedAssetId(created.id);
      showToast(`Added asset ${created.assetCode}`);
    }
    setFormOpen(false);
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModalAsset) return;
    const fromEmp = transferModalAsset.assignedEmployeeId
      ? empMap.get(transferModalAsset.assignedEmployeeId)
      : undefined;
    const toEmp = transferToId ? empMap.get(transferToId) : undefined;

    const entry = {
      id: `trf-${Date.now()}`,
      date: transferDate || new Date().toISOString().slice(0, 10),
      fromEmployeeId: fromEmp?.id,
      fromEmployeeName: fromEmp ? `${getFullName(fromEmp)} (${fromEmp.squadId})` : 'IT Store / Unassigned',
      toEmployeeId: toEmp?.id,
      toEmployeeName: toEmp ? `${getFullName(toEmp)} (${toEmp.squadId})` : 'IT Store / Returned',
      conditionAtTransfer: transferCondition,
      transferredBy: actorName,
      notes: transferNotes.trim() || undefined,
    };

    onUpdateAsset(transferModalAsset.id, {
      assignedEmployeeId: toEmp?.id,
      entity: toEmp ? toEmp.entity : transferModalAsset.entity,
      allocationDate: toEmp ? entry.date : transferModalAsset.allocationDate,
      returnDate: toEmp ? undefined : entry.date,
      condition: transferCondition,
      status: toEmp ? 'Assigned' : 'Available',
      transfers: [entry, ...transferModalAsset.transfers],
      acknowledgement: toEmp
        ? { acknowledged: false, notes: `Pending acknowledgement after transfer on ${entry.date}` }
        : transferModalAsset.acknowledgement,
      exitClearanceCleared: !toEmp ? true : false,
      updatedAt: new Date().toISOString(),
    });
    showToast(
      toEmp
        ? `Transferred ${transferModalAsset.assetCode} to ${getFullName(toEmp)}`
        : `Returned ${transferModalAsset.assetCode} to available store`
    );
    setTransferModalAsset(null);
    setTransferNotes('');
  };

  const handleAddRepair = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repairModalAsset || !repairForm.issue.trim()) return;
    const entry: AssetRepairEntry = {
      id: `rep-${Date.now()}`,
      date: repairForm.date || new Date().toISOString().slice(0, 10),
      vendor: repairForm.vendor.trim() || 'Internal IT / Service Center',
      issue: repairForm.issue.trim(),
      cost: Math.max(0, Number(repairForm.cost) || 0),
      status: repairForm.status,
      notes: repairForm.notes.trim() || undefined,
    };
    onUpdateAsset(repairModalAsset.id, {
      repairs: [entry, ...repairModalAsset.repairs],
      status: entry.status === 'Open' ? 'In Repair' : repairModalAsset.assignedEmployeeId ? 'Assigned' : 'Available',
      condition: entry.status === 'Open' ? 'Needs Repair' : repairModalAsset.condition,
      updatedAt: new Date().toISOString(),
    });
    showToast(`Logged repair entry for ${repairModalAsset.assetCode}`);
    setRepairModalAsset(null);
    setRepairForm({
      date: new Date().toISOString().slice(0, 10),
      vendor: '',
      issue: '',
      cost: '',
      status: 'Open',
      notes: '',
    });
  };

  const handleToggleRepairStatus = (asset: ManagedAsset, repairId: string) => {
    const nextRepairs = asset.repairs.map((r) =>
      r.id === repairId
        ? { ...r, status: r.status === 'Open' ? ('Completed' as const) : ('Open' as const) }
        : r
    );
    const hasOpen = nextRepairs.some((r) => r.status === 'Open');
    onUpdateAsset(asset.id, {
      repairs: nextRepairs,
      status: hasOpen ? 'In Repair' : asset.assignedEmployeeId ? 'Assigned' : 'Available',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveAcknowledgement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ackModalAsset) return;
    onUpdateAsset(ackModalAsset.id, {
      acknowledgement: {
        acknowledged: ackForm.acknowledged,
        acknowledgedAt: ackForm.acknowledged ? ackForm.acknowledgedAt : undefined,
        method: ackForm.acknowledged ? ackForm.method : undefined,
        proofFileName: ackForm.proofFileName || undefined,
        proofDataUrl: ackForm.proofDataUrl || undefined,
        notes: ackForm.notes.trim() || undefined,
      },
      updatedAt: new Date().toISOString(),
    });
    showToast(`Updated employee acknowledgement for ${ackModalAsset.assetCode}`);
    setAckModalAsset(null);
  };

  const handleMarkReturnedForExit = (asset: ManagedAsset) => {
    const today = new Date().toISOString().slice(0, 10);
    const holder = asset.assignedEmployeeId ? empMap.get(asset.assignedEmployeeId) : undefined;
    const transferEntry = {
      id: `trf-exit-${Date.now()}`,
      date: today,
      fromEmployeeId: holder?.id,
      fromEmployeeName: holder ? `${getFullName(holder)} (${holder.squadId})` : 'Exiting Member',
      toEmployeeName: 'IT Store (Exit Clearance)',
      conditionAtTransfer: asset.condition,
      transferredBy: actorName,
      notes: 'Returned and cleared during Exit Clearance.',
    };
    onUpdateAsset(asset.id, {
      assignedEmployeeId: undefined,
      returnDate: today,
      status: 'Available',
      exitClearanceCleared: true,
      transfers: [transferEntry, ...asset.transfers],
      updatedAt: new Date().toISOString(),
    });
    showToast(`${asset.assetCode} marked returned & cleared for exit`);
  };

  const handleExportCsv = () => {
    const csv = buildAssetsCsv(filteredAssets, employees);
    downloadTextFile('Shreyas_Asset_Register.csv', csv, 'text/csv;charset=utf-8');
    showToast(`Exported ${filteredAssets.length} assets to Excel-ready CSV`);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Operations / Asset Management</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Asset Management
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Track hardware, serial/IMEI numbers, invoices, warranty alerts, repairs, transfers, employee acknowledgements, and exit clearance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CustomizeFieldsButton scope="employee-assets" />
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredAssets.length === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Excel CSV</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Asset</span>
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13.5px] font-medium text-[#0c6b3a]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Warranty & Exit Clearance Alert Banners */}
      {(stats.warrantyAlerts.length > 0 || stats.exitHolds.length > 0) && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {stats.warrantyAlerts.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f5d08a] bg-[#fffbeb] px-4 py-3.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#b45309]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#92400e]">
                    Warranty Expiry Reminders ({stats.warrantyAlerts.length})
                  </p>
                  <p className="text-[12.5px] text-[#92400e]/90 truncate">
                    {stats.warrantyAlerts
                      .slice(0, 3)
                      .map((a) => `${a.assetCode} (${getWarrantyStatus(a.warrantyExpiryDate).label})`)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter('WarrantyAlert')}
                className="h-8 rounded-full border border-[#eab308] bg-white px-3 text-[12px] font-medium text-[#92400e] hover:bg-[#fef3c7] whitespace-nowrap"
              >
                Filter Alerts
              </button>
            </div>
          )}

          {stats.exitHolds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f5b7b1] bg-[#fef3f2] px-4 py-3.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#b3261e]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#b3261e]">
                    Exit Clearance Pending ({stats.exitHolds.length} unreturned asset{stats.exitHolds.length === 1 ? '' : 's'})
                  </p>
                  <p className="text-[12.5px] text-[#7f1d1d] truncate">
                    Held by exiting/past employees — collect before final settlement.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter('ExitHold')}
                className="h-8 rounded-full bg-[#b3261e] px-3 text-[12px] font-medium text-white hover:bg-[#8c1d18] whitespace-nowrap"
              >
                Review Exit Holds
              </button>
            </div>
          )}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">Total Assets</p>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#1f1f1f] tabular-nums">
            {stats.total}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368] tabular-nums">
            Value: {formatINR(stats.totalValue)}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">Assigned</p>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#0b57d0] tabular-nums">
            {stats.assigned}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368] tabular-nums">
            {stats.unacknowledged} pending sign-off
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">Available Store</p>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#188038] tabular-nums">
            {stats.available}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368]">Ready to allocate</p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">In Repair</p>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#b45309] tabular-nums">
            {stats.inRepair}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368]">Active maintenance</p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">Warranty Alerts</p>
          <p className="mt-1 font-display text-[26px] font-semibold text-[#b3261e] tabular-nums">
            {stats.warrantyAlerts.length}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5f6368]">Expired or ≤45 days</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Asset ID, name, brand, serial/IMEI, employee..."
            className="h-10 w-full rounded-full border border-[#d6dce4] bg-white pl-10 pr-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
          />
        </div>

        <select
          aria-label="Filter by asset category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | AssetCategory)}
          className="h-10 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
        >
          <option value="ALL">All Categories</option>
          {ASSET_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by asset status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-10 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
        >
          <option value="ALL">All Statuses</option>
          <option value="Assigned">Assigned</option>
          <option value="Available">Available</option>
          <option value="In Repair">In Repair</option>
          <option value="Retired">Retired</option>
          <option value="WarrantyAlert">Warranty Expiring / Expired</option>
          <option value="ExitHold">Exit Clearance Pending</option>
        </select>
      </div>

      {/* Main Split: Asset Register + Detail Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Asset List */}
        <div className="space-y-3 xl:col-span-5">
          {filteredAssets.length === 0 ? (
            <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-10 text-center">
              <Laptop className="mx-auto h-8 w-8 text-[#9aa0a6]" aria-hidden="true" />
              <p className="mt-3 font-display text-[16px] font-medium text-[#1f1f1f]">
                No assets match your filter
              </p>
              <p className="mt-1 text-[13px] text-[#5f6368]">
                Add a new company asset or clear the current filters.
              </p>
            </div>
          ) : (
            filteredAssets.map((asset) => {
              const holder = asset.assignedEmployeeId ? empMap.get(asset.assignedEmployeeId) : undefined;
              const warranty = getWarrantyStatus(asset.warrantyExpiryDate);
              const exitHold = isExitHoldAsset(asset);
              const isSelected = selectedAsset?.id === asset.id;

              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setSelectedAssetId(asset.id)}
                  className={`block w-full rounded-[20px] border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-[#0b57d0] bg-[#f4f8ff]'
                      : 'border-[#e5e8ec] bg-white hover:border-[#cfd6e0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12px] text-[#5f6368]">
                        <span className="font-mono font-semibold text-[#0b57d0] tabular-nums">
                          {asset.assetCode}
                        </span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{asset.category}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{asset.entity}</span>
                      </p>
                      <h3 className="mt-1 truncate font-display text-[16px] font-semibold text-[#1f1f1f]">
                        {asset.name}
                      </h3>
                      <p className="mt-0.5 truncate text-[12.5px] text-[#5f6368]">
                        {[asset.brand, asset.model].filter(Boolean).join(' ') || 'Standard model'} ·{' '}
                        <span className="font-mono">{asset.serialOrImei || 'No serial'}</span>
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[12px] font-semibold ${
                        exitHold
                          ? 'text-[#b3261e]'
                          : asset.status === 'Assigned'
                          ? 'text-[#0b57d0]'
                          : asset.status === 'Available'
                          ? 'text-[#188038]'
                          : asset.status === 'In Repair'
                          ? 'text-[#b45309]'
                          : 'text-[#5f6368]'
                      }`}
                    >
                      {exitHold ? 'Exit Hold' : asset.status}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#eef1f5] pt-2.5 text-[12px] text-[#5f6368]">
                    <span className="truncate">
                      {holder ? `${getFullName(holder)} (${holder.squadId})` : 'Unassigned'}
                    </span>
                    <span className="tabular-nums font-medium text-[#1f1f1f]">
                      {formatINR(asset.purchasePrice)}
                    </span>
                  </div>

                  {(warranty.state === 'expired' || warranty.state === 'expiring-soon') && (
                    <p className="mt-1.5 text-[11.5px] font-medium text-[#b45309]">
                      Warranty: {warranty.label}
                    </p>
                  )}

                  <CustomFieldsInlineSummary
                    scope="employee-assets"
                    recordKey={buildRecordKey('asset', asset.id)}
                  />
                </button>
              );
            })
          )}
        </div>

        {/* Right: Detailed Asset Inspector */}
        <div className="xl:col-span-7">
          {!selectedAsset ? (
            <div className="rounded-[22px] border border-[#e5e8ec] bg-white p-12 text-center text-[14px] text-[#5f6368]">
              Select an asset from the left to inspect full warranty, invoice, transfers, repairs, and acknowledgement details.
            </div>
          ) : (() => {
            const holder = selectedAsset.assignedEmployeeId
              ? empMap.get(selectedAsset.assignedEmployeeId)
              : undefined;
            const warranty = getWarrantyStatus(selectedAsset.warrantyExpiryDate);
            const exitHold = isExitHoldAsset(selectedAsset);
            const repairTotal = selectedAsset.repairs.reduce((s, r) => s + (r.cost || 0), 0);

            return (
              <section className="rounded-[22px] border border-[#e5e8ec] bg-white p-6 space-y-6">
                {/* Asset Header + Action Bar */}
                <div className="flex flex-col gap-4 border-b border-[#eceff3] pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[12.5px] text-[#5f6368]">
                      <span className="font-mono font-semibold text-[#0b57d0]">{selectedAsset.assetCode}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{selectedAsset.category}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{selectedAsset.entity}</span>
                    </p>
                    <h2 className="mt-1 font-display text-[22px] font-semibold text-[#1f1f1f]">
                      {selectedAsset.name}
                    </h2>
                    <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
                      {[selectedAsset.brand, selectedAsset.model].filter(Boolean).join(' · ')}
                    </p>
                  </div>

                  {canManage && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(selectedAsset)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTransferModalAsset(selectedAsset);
                          setTransferToId('');
                          setTransferCondition(selectedAsset.condition);
                          setTransferDate(new Date().toISOString().slice(0, 10));
                          setTransferNotes('');
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-[#f4f8ff] px-3.5 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Transfer / Return</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteAsset(selectedAsset.id);
                          setSelectedAssetId(null);
                          showToast(`Deleted asset ${selectedAsset.assetCode}`);
                        }}
                        aria-label={`Delete ${selectedAsset.assetCode}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Exit Clearance Banner if assigned to exiting employee */}
                {exitHold && holder && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f5b7b1] bg-[#fef3f2] p-4">
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#b3261e]">
                        Exit Clearance Action Required
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[#7f1d1d]">
                        {getFullName(holder)} ({holder.status}) still holds this asset. Collect it and clear before final settlement.
                      </p>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleMarkReturnedForExit(selectedAsset)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#b3261e] px-4 text-[12.5px] font-medium text-white hover:bg-[#8c1d18] whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mark Returned &amp; Cleared</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Core Details Grid */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 text-[13.5px]">
                  <div>
                    <p className="text-[12px] text-[#5f6368]">Serial / IMEI</p>
                    <p className="mt-0.5 font-mono font-medium text-[#1f1f1f] break-all">
                      {selectedAsset.serialOrImei || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#5f6368]">Purchase Date</p>
                    <p className="mt-0.5 font-medium text-[#1f1f1f] tabular-nums">
                      {selectedAsset.purchaseDate ? formatDate(selectedAsset.purchaseDate) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#5f6368]">Purchase Price</p>
                    <p className="mt-0.5 font-semibold text-[#1f1f1f] tabular-nums">
                      {formatINR(selectedAsset.purchasePrice)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#5f6368]">Condition &amp; Status</p>
                    <p className="mt-0.5 font-medium text-[#1f1f1f]">
                      {selectedAsset.condition} · {selectedAsset.status}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#5f6368]">Warranty Expiry</p>
                    <p
                      className={`mt-0.5 font-medium tabular-nums ${
                        warranty.state === 'expired'
                          ? 'text-[#b3261e]'
                          : warranty.state === 'expiring-soon'
                          ? 'text-[#b45309]'
                          : 'text-[#1f1f1f]'
                      }`}
                    >
                      {selectedAsset.warrantyExpiryDate
                        ? `${formatDate(selectedAsset.warrantyExpiryDate)} (${warranty.label})`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#5f6368]">Allocation / Return</p>
                    <p className="mt-0.5 font-medium text-[#1f1f1f] tabular-nums">
                      {selectedAsset.allocationDate ? formatDate(selectedAsset.allocationDate) : '—'}
                      {selectedAsset.returnDate ? ` → ${formatDate(selectedAsset.returnDate)}` : ''}
                    </p>
                  </div>
                </div>

                {/* Assigned Squad Member + Invoice + Acknowledgement Cards */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Holder & Acknowledgement */}
                  <div className="rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-[#1f1f1f]">
                        Assigned Squad &amp; Acknowledgement
                      </p>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            setAckModalAsset(selectedAsset);
                            setAckForm({
                              acknowledged: selectedAsset.acknowledgement.acknowledged,
                              acknowledgedAt:
                                selectedAsset.acknowledgement.acknowledgedAt ||
                                new Date().toISOString().slice(0, 10),
                              method: selectedAsset.acknowledgement.method || 'Signed Form',
                              proofFileName: selectedAsset.acknowledgement.proofFileName || '',
                              proofDataUrl: selectedAsset.acknowledgement.proofDataUrl || '',
                              notes: selectedAsset.acknowledgement.notes || '',
                            });
                          }}
                          className="text-[12px] font-medium text-[#0b57d0] hover:underline"
                        >
                          Update Sign-off
                        </button>
                      )}
                    </div>

                    {holder ? (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(holder.id)}
                          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0b57d0] hover:underline"
                        >
                          <span>{getFullName(holder)}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <p className="text-[12.5px] text-[#5f6368]">
                          {holder.squadId} · {holder.designation} · {holder.entity}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span
                            className={`text-[12px] font-medium ${
                              selectedAsset.acknowledgement.acknowledged
                                ? 'text-[#188038]'
                                : 'text-[#b45309]'
                            }`}
                          >
                            {selectedAsset.acknowledgement.acknowledged
                              ? `Acknowledged (${selectedAsset.acknowledgement.method || 'Confirmed'} · ${
                                  selectedAsset.acknowledgement.acknowledgedAt
                                    ? formatDate(selectedAsset.acknowledgement.acknowledgedAt)
                                    : ''
                                })`
                              : 'Employee acknowledgement pending'}
                          </span>
                        </div>
                        {!selectedAsset.acknowledgement.acknowledged && holder.whatsapp && (
                          <a
                            href={buildWhatsAppHref(
                              holder.whatsapp,
                              `Hi ${holder.nickname || holder.firstName}, please confirm receipt of company asset ${selectedAsset.assetCode} (${selectedAsset.name}, Serial: ${selectedAsset.serialOrImei || 'N/A'}) assigned on ${selectedAsset.allocationDate || 'today'}. Reply YES to acknowledge.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-full border border-[#b7dfbe] bg-white px-3 text-[12px] font-medium text-[#188038] hover:bg-[#e6f4ea]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Request Acknowledgement on WhatsApp</span>
                          </a>
                        )}
                      </div>
                    ) : (
                      <p className="text-[13px] text-[#5f6368]">
                        Currently in IT Store (Unassigned). Use Transfer to allocate to a squad member.
                      </p>
                    )}
                  </div>

                  {/* Invoice Upload & Preview */}
                  <div className="rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-[#1f1f1f]">Purchase Invoice</p>
                      {canManage && (
                        <label className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-[#0b57d0] hover:underline">
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{selectedAsset.invoiceDataUrl ? 'Replace' : 'Upload'}</span>
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            className="sr-only"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              const url = await readFileAsDataUrl(f);
                              onUpdateAsset(selectedAsset.id, {
                                invoiceFileName: f.name,
                                invoiceDataUrl: url,
                                invoiceMimeType: f.type || 'application/pdf',
                                updatedAt: new Date().toISOString(),
                              });
                              showToast(`Uploaded invoice: ${f.name}`);
                            }}
                          />
                        </label>
                      )}
                    </div>

                    {isSafeImageOrDocUrl(selectedAsset.invoiceDataUrl) ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e5e8ec] bg-white px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-[#0b57d0]" aria-hidden="true" />
                          <span className="truncate text-[12.5px] font-medium text-[#1f1f1f]">
                            {selectedAsset.invoiceFileName || 'Purchase_Invoice.pdf'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setInvoicePreview({
                                title: `${selectedAsset.assetCode} — Purchase Invoice`,
                                url: selectedAsset.invoiceDataUrl!,
                                fileName: selectedAsset.invoiceFileName,
                                mimeType: selectedAsset.invoiceMimeType,
                              })
                            }
                            className="inline-flex h-7 items-center gap-1 rounded-full bg-[#e8f0fe] px-2.5 text-[11.5px] font-medium text-[#0b57d0]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>View</span>
                          </button>
                          <a
                            href={selectedAsset.invoiceDataUrl}
                            download={selectedAsset.invoiceFileName || `${selectedAsset.assetCode}_invoice`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                            aria-label="Download invoice"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#5f6368]">
                        No invoice uploaded yet. Upload a PDF or photo of the GST purchase bill.
                      </p>
                    )}

                    {isSafeImageOrDocUrl(selectedAsset.acknowledgement.proofDataUrl) && (
                      <button
                        type="button"
                        onClick={() =>
                          setInvoicePreview({
                            title: `${selectedAsset.assetCode} — Acknowledgement Proof`,
                            url: selectedAsset.acknowledgement.proofDataUrl!,
                            fileName: selectedAsset.acknowledgement.proofFileName,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0b57d0] hover:underline"
                      >
                        <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View Signed Acknowledgement Proof</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Repair & Maintenance History */}
                <div className="border-t border-[#eceff3] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-[15.5px] font-medium text-[#1f1f1f]">
                        Repair &amp; Maintenance History ({selectedAsset.repairs.length})
                      </h3>
                      <p className="text-[12px] text-[#5f6368] tabular-nums">
                        Total service spend: {formatINR(repairTotal)}
                      </p>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setRepairModalAsset(selectedAsset)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3 text-[12px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                      >
                        <Wrench className="h-3.5 w-3.5 text-[#0b57d0]" aria-hidden="true" />
                        <span>Log Repair</span>
                      </button>
                    )}
                  </div>

                  {selectedAsset.repairs.length === 0 ? (
                    <p className="mt-3 text-[13px] text-[#5f6368]">
                      No repair or maintenance logs recorded for this asset.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-[#f0f2f5] rounded-2xl border border-[#e5e8ec]">
                      {selectedAsset.repairs.map((rep) => (
                        <li key={rep.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-medium text-[#1f1f1f]">{rep.issue}</p>
                            <p className="text-[12px] text-[#5f6368] tabular-nums">
                              {formatDate(rep.date)} · {rep.vendor} · {formatINR(rep.cost)}
                              {rep.notes ? ` · ${rep.notes}` : ''}
                            </p>
                          </div>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => handleToggleRepairStatus(selectedAsset, rep.id)}
                              className={`h-7 rounded-full px-3 text-[11.5px] font-medium ${
                                rep.status === 'Completed'
                                  ? 'bg-[#e6f4ea] text-[#137333]'
                                  : 'bg-[#fef7e0] text-[#b45309]'
                              }`}
                            >
                              {rep.status}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Transfer History */}
                <div className="border-t border-[#eceff3] pt-5">
                  <h3 className="font-display text-[15.5px] font-medium text-[#1f1f1f]">
                    Asset Transfer Trail ({selectedAsset.transfers.length})
                  </h3>
                  {selectedAsset.transfers.length === 0 ? (
                    <p className="mt-2 text-[13px] text-[#5f6368]">
                      No transfers recorded yet. Use Transfer / Return whenever this asset changes hands.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-[#f0f2f5] rounded-2xl border border-[#e5e8ec]">
                      {selectedAsset.transfers.map((tr) => (
                        <li key={tr.id} className="px-4 py-3 text-[13px]">
                          <p className="font-medium text-[#1f1f1f]">
                            {tr.fromEmployeeName} → {tr.toEmployeeName}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#5f6368] tabular-nums">
                            {formatDate(tr.date)} · Condition: {tr.conditionAtTransfer} · By {tr.transferredBy}
                            {tr.notes ? ` · ${tr.notes}` : ''}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Custom Asset Fields */}
                <CustomFieldsSection
                  scope="employee-assets"
                  recordKey={buildRecordKey('asset', selectedAsset.id)}
                  editing={canManage}
                  title="Custom Asset Fields"
                  columns={2}
                  compact
                />
              </section>
            );
          })()}
        </div>
      </div>

      {/* Add / Edit Asset Modal */}
      <AnimatePresence>
        {formOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
            onClick={() => setFormOpen(false)}
          >
            <motion.form
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveAsset}
              className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#e5e8ec] bg-[#f8fafd] px-6 py-4">
                <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                  {editingId ? 'Edit Asset' : 'Register New Asset'}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#e8edf5]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-6">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Asset ID *</label>
                    <input
                      type="text"
                      value={form.assetCode}
                      onChange={(e) => setForm((p) => ({ ...p, assetCode: e.target.value }))}
                      placeholder="AST-005"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Company / Entity</label>
                    <select
                      value={form.entity}
                      onChange={(e) => setForm((p) => ({ ...p, entity: e.target.value }))}
                      className={inputClass}
                    >
                      {entities.map((ent) => (
                        <option key={ent.id} value={ent.name}>
                          {ent.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, category: e.target.value as AssetCategory }))
                      }
                      className={inputClass}
                    >
                      {ASSET_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Asset Name *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder='e.g., MacBook Air 15" M3'
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Brand</label>
                    <input
                      type="text"
                      value={form.brand}
                      onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                      placeholder="Apple, Dell, Sony..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Model</label>
                    <input
                      type="text"
                      value={form.model}
                      onChange={(e) => setForm((p) => ({ ...p, model: e.target.value }))}
                      placeholder="Model number / specs"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Serial Number / IMEI</label>
                    <input
                      type="text"
                      value={form.serialOrImei}
                      onChange={(e) => setForm((p) => ({ ...p, serialOrImei: e.target.value }))}
                      placeholder="Serial or 15-digit IMEI"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Condition</label>
                    <select
                      value={form.condition}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, condition: e.target.value as AssetCondition }))
                      }
                      className={inputClass}
                    >
                      {ASSET_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Purchase Date</label>
                    <input
                      type="date"
                      value={form.purchaseDate}
                      onChange={(e) => setForm((p) => ({ ...p, purchaseDate: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Purchase Price (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.purchasePrice}
                      onChange={(e) => setForm((p) => ({ ...p, purchasePrice: e.target.value }))}
                      placeholder="e.g., 145000"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Warranty Expiry Date</label>
                    <input
                      type="date"
                      value={form.warrantyExpiryDate}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, warrantyExpiryDate: e.target.value }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Assigned Squad Member</label>
                    <select
                      value={form.assignedEmployeeId}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, assignedEmployeeId: e.target.value }))
                      }
                      className={inputClass}
                    >
                      <option value="">Unassigned (IT Store)</option>
                      {employees
                        .filter((e) => e.status === 'Active' || e.id === form.assignedEmployeeId)
                        .map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {getFullName(emp)} ({emp.squadId} · {emp.entity})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Allocation Date</label>
                    <input
                      type="date"
                      value={form.allocationDate}
                      onChange={(e) => setForm((p) => ({ ...p, allocationDate: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Return Date</label>
                    <input
                      type="date"
                      value={form.returnDate}
                      onChange={(e) => setForm((p) => ({ ...p, returnDate: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#444746]">
                    Purchase Invoice (PDF / Image)
                  </label>
                  <div className="mt-1 flex flex-wrap items-center gap-3">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#d6dce4] bg-[#f8fafd] px-4 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#e8f0fe]">
                      <Upload className="h-3.5 w-3.5 text-[#0b57d0]" aria-hidden="true" />
                      <span>{form.invoiceFileName ? 'Replace Invoice' : 'Upload Invoice'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleInvoiceUpload(f);
                        }}
                      />
                    </label>
                    {form.invoiceFileName && (
                      <span className="text-[12.5px] text-[#0b57d0]">{form.invoiceFileName}</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#444746]">Notes</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Accessories included, charger serial, AppleCare note..."
                    className="mt-1 w-full rounded-xl border border-[#d6dce4] px-3 py-2 text-[13.5px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                {formError && <p className="text-[13px] font-medium text-[#b3261e]">{formError}</p>}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e5e8ec] bg-[#f8fafd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-9 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingId ? 'Save Changes' : 'Register Asset'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Transfer Asset Modal */}
      <AnimatePresence>
        {transferModalAsset && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
            onClick={() => setTransferModalAsset(null)}
          >
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleConfirmTransfer}
              className="w-full max-w-lg overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-2xl"
            >
              <div className="border-b border-[#e5e8ec] bg-[#f8fafd] px-6 py-4">
                <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                  Transfer or Return {transferModalAsset.assetCode}
                </h2>
                <p className="text-[12.5px] text-[#5f6368]">{transferModalAsset.name}</p>
              </div>
              <div className="space-y-4 p-6">
                <div>
                  <label className="text-[12px] font-medium text-[#444746]">
                    Transfer To (Leave blank to return to IT Store)
                  </label>
                  <select
                    value={transferToId}
                    onChange={(e) => setTransferToId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Return to IT Store (Unassigned)</option>
                    {employees
                      .filter((e) => e.status === 'Active' && e.id !== transferModalAsset.assignedEmployeeId)
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {getFullName(emp)} ({emp.squadId} · {emp.entity})
                        </option>
                      ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Transfer / Return Date</label>
                    <input
                      type="date"
                      value={transferDate}
                      onChange={(e) => setTransferDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Condition at Handover</label>
                    <select
                      value={transferCondition}
                      onChange={(e) => setTransferCondition(e.target.value as AssetCondition)}
                      className={inputClass}
                    >
                      {ASSET_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-[12px] font-medium text-[#444746]">Handover Remarks</label>
                  <textarea
                    rows={2}
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    placeholder="Charger & bag verified, zero physical damage..."
                    className="mt-1 w-full rounded-xl border border-[#d6dce4] px-3 py-2 text-[13.5px] outline-none focus:border-[#0b57d0]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e8ec] bg-[#f8fafd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setTransferModalAsset(null)}
                  className="h-9 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                >
                  Confirm Transfer
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Log Repair Modal */}
      <AnimatePresence>
        {repairModalAsset && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
            onClick={() => setRepairModalAsset(null)}
          >
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddRepair}
              className="w-full max-w-lg overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-2xl"
            >
              <div className="border-b border-[#e5e8ec] bg-[#f8fafd] px-6 py-4">
                <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                  Log Repair — {repairModalAsset.assetCode}
                </h2>
              </div>
              <div className="space-y-3.5 p-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Service Date</label>
                    <input
                      type="date"
                      value={repairForm.date}
                      onChange={(e) => setRepairForm((p) => ({ ...p, date: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#444746]">Repair Cost (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={repairForm.cost}
                      onChange={(e) => setRepairForm((p) => ({ ...p, cost: e.target.value }))}
                      placeholder="0"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[12px] font-medium text-[#444746]">Service Center / Vendor</label>
                  <input
                    type="text"
                    value={repairForm.vendor}
                    onChange={(e) => setRepairForm((p) => ({ ...p, vendor: e.target.value }))}
                    placeholder="e.g., Apple Authorized Service"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-[#444746]">Issue / Work Performed *</label>
                  <input
                    type="text"
                    required
                    value={repairForm.issue}
                    onChange={(e) => setRepairForm((p) => ({ ...p, issue: e.target.value }))}
                    placeholder="e.g., Battery replacement, screen hinge repair"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-[#444746]">Repair Status</label>
                  <select
                    value={repairForm.status}
                    onChange={(e) =>
                      setRepairForm((p) => ({
                        ...p,
                        status: e.target.value as AssetRepairEntry['status'],
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="Open">Open (In Service)</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e8ec] bg-[#f8fafd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setRepairModalAsset(null)}
                  className="h-9 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                >
                  Save Repair Log
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Employee Acknowledgement Modal */}
      <AnimatePresence>
        {ackModalAsset && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
            onClick={() => setAckModalAsset(null)}
          >
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveAcknowledgement}
              className="w-full max-w-lg overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-2xl"
            >
              <div className="border-b border-[#e5e8ec] bg-[#f8fafd] px-6 py-4">
                <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                  Employee Acknowledgement — {ackModalAsset.assetCode}
                </h2>
              </div>
              <div className="space-y-4 p-6">
                <label className="inline-flex items-center gap-2.5 text-[14px] font-medium text-[#1f1f1f] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ackForm.acknowledged}
                    onChange={(e) => setAckForm((p) => ({ ...p, acknowledged: e.target.checked }))}
                    className="h-4 w-4 rounded border-[#c4c7c5] text-[#0b57d0]"
                  />
                  <span>Employee has acknowledged receipt of this asset</span>
                </label>

                {ackForm.acknowledged && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-[12px] font-medium text-[#444746]">Date</label>
                      <input
                        type="date"
                        value={ackForm.acknowledgedAt}
                        onChange={(e) =>
                          setAckForm((p) => ({ ...p, acknowledgedAt: e.target.value }))
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#444746]">Method</label>
                      <select
                        value={ackForm.method}
                        onChange={(e) =>
                          setAckForm((p) => ({
                            ...p,
                            method: e.target.value as typeof ackForm.method,
                          }))
                        }
                        className={inputClass}
                      >
                        <option value="Signed Form">Signed Form</option>
                        <option value="Email Confirmation">Email Confirmation</option>
                        <option value="WhatsApp Confirmation">WhatsApp Confirmation</option>
                        <option value="In-Person">In-Person</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[12px] font-medium text-[#444746]">
                    Upload Signed Proof (optional PDF / Image)
                  </label>
                  <div className="mt-1 flex items-center gap-3">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#d6dce4] bg-[#f8fafd] px-4 text-[13px] font-medium text-[#1f1f1f]">
                      <Upload className="h-3.5 w-3.5 text-[#0b57d0]" aria-hidden="true" />
                      <span>Choose File</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="sr-only"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await readFileAsDataUrl(f);
                          setAckForm((p) => ({
                            ...p,
                            proofFileName: f.name,
                            proofDataUrl: url,
                          }));
                        }}
                      />
                    </label>
                    {ackForm.proofFileName && (
                      <span className="text-[12px] text-[#0b57d0]">{ackForm.proofFileName}</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#444746]">Notes</label>
                  <textarea
                    rows={2}
                    value={ackForm.notes}
                    onChange={(e) => setAckForm((p) => ({ ...p, notes: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#d6dce4] px-3 py-2 text-[13.5px] outline-none focus:border-[#0b57d0]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e8ec] bg-[#f8fafd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setAckModalAsset(null)}
                  className="h-9 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                >
                  Save Sign-off
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Invoice / Proof Preview Modal */}
      <AnimatePresence>
        {invoicePreview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            onClick={() => setInvoicePreview(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#e5e8ec] px-5 py-3.5">
                <p className="truncate font-display text-[16px] font-medium text-[#1f1f1f]">
                  {invoicePreview.title}
                </p>
                <button
                  type="button"
                  onClick={() => setInvoicePreview(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-[#f8fafd] p-4">
                {invoicePreview.url.startsWith('data:application/pdf') ||
                invoicePreview.mimeType?.includes('pdf') ? (
                  <iframe
                    title={invoicePreview.title}
                    src={invoicePreview.url}
                    className="h-[72vh] w-full rounded-xl border border-[#e5e8ec] bg-white"
                  />
                ) : (
                  <img
                    src={invoicePreview.url}
                    alt={invoicePreview.title}
                    referrerPolicy="no-referrer"
                    className="mx-auto max-h-[72vh] rounded-xl object-contain"
                  />
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
