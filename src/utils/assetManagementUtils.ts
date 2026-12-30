import type {
  AssetCategory,
  AssetCondition,
  Employee,
  ManagedAsset,
} from '../types/employee';
import { escapeCsvCell, formatExcelExactText, getFullName } from './hrms';

export const ASSETS_STORAGE_KEY = 'shreyas_hrms_managed_assets_v1';

export const ASSET_CATEGORIES: AssetCategory[] = [
  'Laptop',
  'Monitor',
  'Mobile Phone',
  'Tablet',
  'SIM Card',
  'Camera & Production',
  'Audio & Headset',
  'Access Card',
  'Furniture',
  'Vehicle',
  'Software License',
  'Other',
];

export const ASSET_CONDITIONS: AssetCondition[] = [
  'New',
  'Good',
  'Fair',
  'Needs Repair',
  'Damaged',
  'Retired',
];

export function generateNextAssetCode(existing: ManagedAsset[]): string {
  let maxNum = 0;
  for (const item of existing) {
    const m = /^AST-(\d+)$/i.exec((item.assetCode || '').trim());
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `AST-${String(maxNum + 1).padStart(3, '0')}`;
}

export function getWarrantyStatus(expiryDate?: string): {
  state: 'none' | 'expired' | 'expiring-soon' | 'active';
  daysLeft: number | null;
  label: string;
} {
  if (!expiryDate) {
    return { state: 'none', daysLeft: null, label: 'No warranty date' };
  }
  const target = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { state: 'none', daysLeft: null, label: 'Invalid date' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return {
      state: 'expired',
      daysLeft: diffDays,
      label: `Expired ${Math.abs(diffDays)}d ago`,
    };
  }
  if (diffDays === 0) {
    return { state: 'expiring-soon', daysLeft: 0, label: 'Expires today' };
  }
  if (diffDays <= 45) {
    return {
      state: 'expiring-soon',
      daysLeft: diffDays,
      label: `Expires in ${diffDays}d`,
    };
  }
  return {
    state: 'active',
    daysLeft: diffDays,
    label: `Valid (${diffDays}d left)`,
  };
}

export function buildAssetsCsv(assets: ManagedAsset[], employees: Employee[]): string {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const headers = [
    'Asset ID',
    'Company / Entity',
    'Category',
    'Asset Name',
    'Brand',
    'Model',
    'Serial / IMEI',
    'Purchase Date',
    'Purchase Price (INR)',
    'Warranty Expiry',
    'Warranty Status',
    'Status',
    'Condition',
    'Assigned Squad ID',
    'Assigned Member',
    'Allocation Date',
    'Return Date',
    'Acknowledged',
    'Repair Count',
    'Total Repair Spend (INR)',
    'Transfer Count',
    'Notes',
  ];

  const rows = assets.map((a) => {
    const emp = a.assignedEmployeeId ? empMap.get(a.assignedEmployeeId) : undefined;
    const warranty = getWarrantyStatus(a.warrantyExpiryDate);
    const totalRepair = a.repairs.reduce((s, r) => s + (r.cost || 0), 0);
    return [
      a.assetCode,
      a.entity,
      a.category,
      a.name,
      a.brand,
      a.model,
      formatExcelExactText(a.serialOrImei),
      a.purchaseDate,
      a.purchasePrice,
      a.warrantyExpiryDate || '',
      warranty.label,
      a.status,
      a.condition,
      emp?.squadId || '',
      emp ? getFullName(emp) : 'Unassigned',
      a.allocationDate || '',
      a.returnDate || '',
      a.acknowledgement.acknowledged ? 'Yes' : 'No',
      a.repairs.length,
      totalRepair,
      a.transfers.length,
      a.notes || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
}
