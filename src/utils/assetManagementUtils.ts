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

export function createDefaultManagedAssets(employees: Employee[]): ManagedAsset[] {
  const now = new Date();
  const addDaysIso = (days: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const nowIso = now.toISOString();
  const first = employees[0];
  const second = employees[1];
  const third = employees[2];

  const list: ManagedAsset[] = [];

  if (first) {
    list.push({
      id: 'asset-seed-1',
      assetCode: 'AST-001',
      entity: first.entity,
      category: 'Laptop',
      name: 'MacBook Pro 14" M3',
      brand: 'Apple',
      model: 'A2918 (16GB / 512GB)',
      serialOrImei: 'C02YM4K9MD6R',
      purchaseDate: '2024-03-14',
      purchasePrice: 169900,
      warrantyExpiryDate: addDaysIso(18),
      assignedEmployeeId: first.id,
      allocationDate: first.joiningDate || '2024-03-18',
      condition: 'Good',
      status: 'Assigned',
      repairs: [
        {
          id: 'rep-seed-1',
          date: '2025-07-10',
          vendor: 'Aptronix Authorized Service',
          issue: 'USB-C charging port cleaning & thermal check',
          cost: 2400,
          status: 'Completed',
          notes: 'Covered under diagnostics check.',
        },
      ],
      transfers: [],
      acknowledgement: {
        acknowledged: true,
        acknowledgedAt: first.joiningDate || '2024-03-18',
        method: 'Signed Form',
        notes: 'Signed during onboarding handover.',
      },
      notes: 'Primary production & editing workstation.',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  if (second) {
    list.push({
      id: 'asset-seed-2',
      assetCode: 'AST-002',
      entity: second.entity,
      category: 'Mobile Phone',
      name: 'iPhone 15 Pro — Events Line',
      brand: 'Apple',
      model: '256GB Natural Titanium',
      serialOrImei: '358492019482716',
      purchaseDate: '2024-06-01',
      purchasePrice: 134900,
      warrantyExpiryDate: addDaysIso(140),
      assignedEmployeeId: second.id,
      allocationDate: '2024-06-05',
      condition: 'Good',
      status: 'Assigned',
      repairs: [],
      transfers: [],
      acknowledgement: {
        acknowledged: false,
        notes: 'Pending signed confirmation from team member.',
      },
      notes: 'Used for live event coverage & official WhatsApp desk.',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  if (third) {
    list.push({
      id: 'asset-seed-3',
      assetCode: 'AST-003',
      entity: third.entity,
      category: 'Camera & Production',
      name: 'Sony FX3 Full-Frame Cinema Kit',
      brand: 'Sony',
      model: 'ILME-FX3 + 24-70mm GM II',
      serialOrImei: 'SN-FX3-884120',
      purchaseDate: '2023-11-20',
      purchasePrice: 385000,
      warrantyExpiryDate: addDaysIso(-12),
      assignedEmployeeId: third.id,
      allocationDate: '2024-01-10',
      condition: 'Needs Repair',
      status: 'In Repair',
      repairs: [
        {
          id: 'rep-seed-2',
          date: addDaysIso(-5),
          vendor: 'Sony Pro Care Hyderabad',
          issue: 'Gimbal mount bracket & sensor calibration',
          cost: 11500,
          status: 'Open',
          notes: 'Estimated return in 3 business days.',
        },
      ],
      transfers: [],
      acknowledgement: {
        acknowledged: true,
        acknowledgedAt: '2024-01-10',
        method: 'Email Confirmation',
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  list.push({
    id: 'asset-seed-4',
    assetCode: 'AST-004',
    entity: 'Shreyas Media',
    category: 'Monitor',
    name: 'Dell UltraSharp 27" 4K USB-C',
    brand: 'Dell',
    model: 'U2723QE',
    serialOrImei: 'CN-0V8T4P-74261',
    purchaseDate: '2025-02-10',
    purchasePrice: 54500,
    warrantyExpiryDate: addDaysIso(420),
    condition: 'New',
    status: 'Available',
    repairs: [],
    transfers: [],
    acknowledgement: { acknowledged: false },
    notes: 'Ready in IT store room for next creative joiner.',
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return list;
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
