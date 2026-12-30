import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  BookUser,
  Building2,
  CalendarHeart,
  FileText,
  Laptop,
  NotebookPen,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import type {
  ContactRecord,
  Employee,
  EntityRecord,
  Festival,
  HrKtItem,
  InternalHrNote,
  LetterTemplate,
  ManagedAsset,
} from '../types/employee';
import type { SettingsTabId } from './SettingsView';
import { NAV_ITEMS } from '../config/navigation';
import { useCustomFields } from '../context/CustomFieldsContext';
import { getFullName } from '../utils/hrms';

interface UniversalSearchModalProps {
  open: boolean;
  onClose: () => void;
  employees: Employee[];
  contacts: ContactRecord[];
  entities: EntityRecord[];
  letters: LetterTemplate[];
  festivals: Festival[];
  internalNotes: InternalHrNote[];
  ktItems: HrKtItem[];
  managedAssets?: ManagedAsset[];
  allowedViewIds?: Set<string>;
  onOpenProfile: (employeeId: string) => void;
  onNavigateView: (viewId: string) => void;
  onNavigateSettingsTab: (tab: SettingsTabId) => void;
}

type SearchFilter = 'all' | 'people' | 'contacts' | 'modules' | 'records';

interface SearchResultItem {
  id: string;
  category: Exclude<SearchFilter, 'all'>;
  categoryLabel: string;
  title: string;
  subtitle: string;
  keywords: string;
  icon: typeof Users;
  onSelect: () => void;
}

const SETTINGS_QUICK_LINKS: Array<{ tab: SettingsTabId; label: string; desc: string }> = [
  { tab: 'entities', label: 'Settings: Entities & Letterheads', desc: 'Company entities, logos, GSTIN, letterheads' },
  { tab: 'custom-fields', label: 'Settings: Custom Fields Studio', desc: 'Customize fields across every workspace module' },
  { tab: 'database', label: 'Settings: Database Connection & Backup', desc: 'Supabase, Hostinger server storage, JSON export/import, fresh clear' },
  { tab: 'bulk-import', label: 'Settings: Bulk Employee Import', desc: 'Download Excel template, review staged rows, publish to squad' },
  { tab: 'payslip', label: 'Settings: Payslip Format', desc: 'Configure payslip template, columns, theme, signature' },
  { tab: 'ai-llms', label: 'Settings: AI LLMs & Quota Routing', desc: 'Manage Gemini models and automatic quota failover' },
  { tab: 'roles', label: 'Settings: Roles & Permissions', desc: 'Manage HR admins and role-based permissions' },
  { tab: 'logs', label: 'Settings: Activity Logs', desc: 'Workspace audit trail and history' },
  { tab: 'notes', label: 'Settings: Internal HR Notes', desc: 'Confidential HR policies and internal notes' },
  { tab: 'kt', label: 'Settings: KT of HR', desc: 'HR SOP playbooks and handover guides' },
  { tab: 'defaults', label: 'Settings: Defaults & Checklists', desc: 'Asset types, entry/exit templates, payroll defaults' },
];

export function UniversalSearchModal({
  open,
  onClose,
  employees,
  contacts,
  entities,
  letters,
  festivals,
  internalNotes,
  ktItems,
  managedAssets = [],
  allowedViewIds,
  onOpenProfile,
  onNavigateView,
  onNavigateSettingsTab,
}: UniversalSearchModalProps) {
  const { values: customValues } = useCustomFields();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setFilter('all');
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  const allItems = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = [];
    const canView = (id: string) => !allowedViewIds || allowedViewIds.has(id);

    // 1. Employees (including their custom field values!)
    if (canView('squad-active') || canView('squad-interns') || canView('squad-past')) {
      for (const emp of employees) {
        const empCustom = Object.values(customValues[`employee:${emp.id}`] || {}).join(' ');
        const fullName = getFullName(emp);
        items.push({
          id: `emp-${emp.id}`,
          category: 'people',
          categoryLabel: emp.status === 'Active' ? 'Squad' : emp.status,
          title: `${fullName}${emp.nickname ? ` (${emp.nickname})` : ''}`,
          subtitle: `${emp.squadId} · ${emp.designation} · ${emp.department} · ${emp.entity}`,
          keywords: [
            fullName,
            emp.nickname,
            emp.squadId,
            emp.email,
            emp.companyEmail || '',
            emp.phone,
            emp.whatsapp,
            emp.designation,
            emp.department,
            emp.entity,
            emp.status,
            emp.insurance?.policyNumber || '',
            emp.insurance?.memberId || '',
            emp.insurance?.provider || '',
            empCustom,
          ]
            .join(' ')
            .toLowerCase(),
          icon: Users,
          onSelect: () => {
            onOpenProfile(emp.id);
            onClose();
          },
        });
      }
    }

    // 2. Contacts (including custom field values)
    if (canView('contacts')) {
      for (const contact of contacts) {
        const contactCustom = Object.values(customValues[`contact:${contact.id}`] || {}).join(' ');
        items.push({
          id: `contact-${contact.id}`,
          category: 'contacts',
          categoryLabel: `Contact · ${contact.category}`,
          title: contact.name,
          subtitle: `${contact.email} · ${contact.personalPhone}${contact.company ? ` · ${contact.company}` : ''}`,
          keywords: [
            contact.name,
            contact.email,
            contact.personalPhone,
            contact.altPhone || '',
            contact.category,
            contact.company || '',
            contact.designation || '',
            contact.location || '',
            contact.notes || '',
            contactCustom,
          ]
            .join(' ')
            .toLowerCase(),
          icon: BookUser,
          onSelect: () => {
            onNavigateView('contacts');
            onClose();
          },
        });
      }
    }

    // 3. Navigation Pages & Submenus
    for (const nav of NAV_ITEMS) {
      if (nav.children) {
        for (const sub of nav.children) {
          if (!canView(sub.id)) continue;
          items.push({
            id: `nav-${sub.id}`,
            category: 'modules',
            categoryLabel: nav.label,
            title: `${nav.label} → ${sub.label}`,
            subtitle: sub.description,
            keywords: `${nav.label} ${sub.label} ${sub.description}`.toLowerCase(),
            icon: nav.icon,
            onSelect: () => {
              onNavigateView(sub.id);
              onClose();
            },
          });
        }
      } else if (canView(nav.id)) {
        items.push({
          id: `nav-${nav.id}`,
          category: 'modules',
          categoryLabel: 'Menu',
          title: nav.label,
          subtitle: nav.description || '',
          keywords: `${nav.label} ${nav.description || ''}`.toLowerCase(),
          icon: nav.icon,
          onSelect: () => {
            onNavigateView(nav.id);
            onClose();
          },
        });
      }
    }

    // 4. Settings Quick Links
    if (canView('settings')) {
      for (const s of SETTINGS_QUICK_LINKS) {
        items.push({
          id: `settings-${s.tab}`,
          category: 'modules',
          categoryLabel: 'Settings',
          title: s.label,
          subtitle: s.desc,
          keywords: `${s.label} ${s.desc}`.toLowerCase(),
          icon: s.tab === 'custom-fields' ? SlidersHorizontal : Settings,
          onSelect: () => {
            onNavigateSettingsTab(s.tab);
            onClose();
          },
        });
      }
    }

    // 5. Letters
    if (canView('letters')) {
      for (const letter of letters) {
        const letterCustom = Object.values(customValues[`letter:${letter.id}`] || {}).join(' ');
        items.push({
          id: `letter-${letter.id}`,
          category: 'records',
          categoryLabel: letter.category,
          title: letter.title,
          subtitle: `${letter.entityScope} · ${letter.googleDocsUrl ? 'Google Docs linked' : 'Built-in template'}`,
          keywords: `${letter.title} ${letter.category} ${letter.entityScope} ${letter.hrNotes} ${letterCustom}`.toLowerCase(),
          icon: FileText,
          onSelect: () => {
            onNavigateView('letters');
            onClose();
          },
        });
      }
    }

    // 6. Festivals
    if (canView('special-festivals')) {
      for (const fest of festivals) {
        const festCustom = Object.values(customValues[`festival:${fest.id}`] || {}).join(' ');
        items.push({
          id: `fest-${fest.id}`,
          category: 'records',
          categoryLabel: fest.category,
          title: fest.name,
          subtitle: `${fest.date} · ${fest.description}`,
          keywords: `${fest.name} ${fest.date} ${fest.category} ${fest.description} ${festCustom}`.toLowerCase(),
          icon: CalendarHeart,
          onSelect: () => {
            onNavigateView('special-festivals');
            onClose();
          },
        });
      }
    }

    // 7. Entities
    if (canView('settings')) {
      for (const ent of entities) {
        const entCustom = Object.values(customValues[`entity:${ent.id}`] || {}).join(' ');
        items.push({
          id: `entity-${ent.id}`,
          category: 'records',
          categoryLabel: 'Entity',
          title: ent.name,
          subtitle: `${ent.entityId}${ent.legalName ? ` · ${ent.legalName}` : ''}${ent.address ? ` · ${ent.address}` : ''}`,
          keywords: `${ent.name} ${ent.entityId} ${ent.legalName || ''} ${ent.address || ''} ${ent.email || ''} ${entCustom}`.toLowerCase(),
          icon: Building2,
          onSelect: () => {
            onNavigateSettingsTab('entities');
            onClose();
          },
        });
      }
    }

    // 8. Insurance Quick Records (active employees with policy details)
    if (canView('insurances')) {
      for (const emp of employees) {
        if (!emp.insurance?.policyNumber && !emp.insurance?.memberId) continue;
        const insCustom = Object.values(customValues[`insurance:${emp.id}`] || {}).join(' ');
        items.push({
          id: `ins-${emp.id}`,
          category: 'records',
          categoryLabel: 'Insurance',
          title: `${getFullName(emp)} — ${emp.insurance.provider || 'Health Insurance'}`,
          subtitle: `UHID: ${emp.insurance.memberId || '—'} · Policy: ${emp.insurance.policyNumber || '—'}`,
          keywords: `${getFullName(emp)} ${emp.squadId} ${emp.insurance.provider} ${emp.insurance.policyNumber} ${emp.insurance.memberId} ${insCustom}`.toLowerCase(),
          icon: ShieldCheck,
          onSelect: () => {
            onNavigateView('insurances');
            onClose();
          },
        });
      }
    }

    // 9. HR Notes & KT Playbooks
    if (canView('settings')) {
      for (const note of internalNotes) {
        items.push({
          id: `note-${note.id}`,
          category: 'records',
          categoryLabel: 'HR Note',
          title: note.title,
          subtitle: `${note.category} · ${note.content.slice(0, 75)}`,
          keywords: `${note.title} ${note.category} ${note.content}`.toLowerCase(),
          icon: NotebookPen,
          onSelect: () => {
            onNavigateSettingsTab('notes');
            onClose();
          },
        });
      }
      for (const kt of ktItems) {
        items.push({
          id: `kt-${kt.id}`,
          category: 'records',
          categoryLabel: 'KT Playbook',
          title: kt.title,
          subtitle: `${kt.category} · ${kt.sopSteps.slice(0, 75)}`,
          keywords: `${kt.title} ${kt.category} ${kt.owner} ${kt.sopSteps}`.toLowerCase(),
          icon: BookOpen,
          onSelect: () => {
            onNavigateSettingsTab('kt');
            onClose();
          },
        });
      }
    }

    // 10. Company Assets (Asset Management)
    if (canView('assets')) {
      const empById = new Map(employees.map((e) => [e.id, e]));
      for (const asset of managedAssets) {
        const assetCustom = Object.values(customValues[`asset:${asset.id}`] || {}).join(' ');
        const assignee = asset.assignedEmployeeId ? empById.get(asset.assignedEmployeeId) : undefined;
        const assigneeName = assignee ? getFullName(assignee) : '';
        items.push({
          id: `asset-${asset.id}`,
          category: 'records',
          categoryLabel: `Asset · ${asset.category}`,
          title: `${asset.name} (${asset.assetCode})`,
          subtitle: `${asset.brand} ${asset.model}${asset.serialOrImei ? ` · S/N ${asset.serialOrImei}` : ''}${assigneeName ? ` · Assigned to ${assigneeName}` : ` · ${asset.status}`}`,
          keywords: [
            asset.assetCode,
            asset.name,
            asset.brand,
            asset.model,
            asset.category,
            asset.serialOrImei,
            asset.entity,
            asset.status,
            asset.condition,
            assigneeName,
            assignee?.squadId || '',
            assetCustom,
          ]
            .join(' ')
            .toLowerCase(),
          icon: Laptop,
          onSelect: () => {
            onNavigateView('assets');
            onClose();
          },
        });
      }
    }

    return items;
  }, [
    employees,
    contacts,
    entities,
    letters,
    festivals,
    internalNotes,
    ktItems,
    managedAssets,
    allowedViewIds,
    customValues,
    onOpenProfile,
    onNavigateView,
    onNavigateSettingsTab,
    onClose,
  ]);

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const matched = allItems.filter((item) => {
      if (filter !== 'all' && item.category !== filter) return false;
      if (tokens.length === 0) return true;
      return tokens.every((tok) => item.keywords.includes(tok));
    });
    return q ? matched.slice(0, 24) : matched.slice(0, 12);
  }, [allItems, query, filter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, filter]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredResults.length === 0 ? 0 : (prev + 1) % filteredResults.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredResults.length === 0
            ? 0
            : (prev - 1 + filteredResults.length) % filteredResults.length
        );
      } else if (e.key === 'Enter' && filteredResults[activeIndex]) {
        e.preventDefault();
        filteredResults[activeIndex].onSelect();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, filteredResults, activeIndex, onClose]);

  const filters: Array<{ id: SearchFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'people', label: 'Squad' },
    { id: 'contacts', label: 'Contacts' },
    { id: 'modules', label: 'Menus & Settings' },
    { id: 'records', label: 'Docs & Records' },
  ];

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 px-4 pt-[10vh] backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Universal workspace search"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-[24px] border border-[#dce3ee] bg-white shadow-[0_24px_64px_rgba(31,31,31,0.2)]"
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-3 border-b border-[#eceff3] px-5 py-3.5">
              <Search className="h-5 w-5 shrink-0 text-[#0b57d0]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search employees, Squad IDs, contacts, insurance, letters, custom fields, settings..."
                className="w-full bg-transparent text-[15px] text-[#1f1f1f] placeholder-[#747775] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="hidden sm:inline-flex shrink-0 rounded-md border border-[#e5e8ec] px-2 py-0.5 font-mono text-[11px] text-[#5f6368] hover:bg-[#f8fafd]"
              >
                ESC
              </button>
            </div>

            {/* Category Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f0f2f5] bg-[#f8fafd] px-5 py-2.5">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                    filter === f.id
                      ? 'bg-[#0b57d0] text-white'
                      : 'text-[#444746] hover:bg-[#e8edf5]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Results List */}
            <div className="max-h-[54vh] overflow-y-auto p-2">
              {filteredResults.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-[14.5px] font-medium text-[#1f1f1f]">
                    No matches for &ldquo;{query}&rdquo;
                  </p>
                  <p className="mt-1 text-[13px] text-[#5f6368]">
                    Try a Squad ID, employee name, phone number, contact, letter, or settings section.
                  </p>
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {filteredResults.map((item, idx) => {
                    const Icon = item.icon;
                    const active = idx === activeIndex;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={item.onSelect}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors ${
                            active ? 'bg-[#e8f0fe]' : 'hover:bg-[#f8fafd]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                active
                                  ? 'bg-[#0b57d0] text-white'
                                  : 'bg-[#f1f5fb] text-[#444746]'
                              }`}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-medium text-[#1f1f1f]">
                                {item.title}
                              </p>
                              <p className="truncate text-[12.5px] text-[#5f6368]">
                                {item.categoryLabel} · {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <ArrowRight
                            className={`h-4 w-4 shrink-0 transition-opacity ${
                              active ? 'text-[#0b57d0] opacity-100' : 'opacity-0'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Footer Hints */}
            <div className="flex items-center justify-between border-t border-[#eceff3] bg-[#f8fafd] px-5 py-2.5 text-[11.5px] text-[#5f6368]">
              <span>Use ↑ ↓ arrows to navigate · Enter to open</span>
              <span className="tabular-nums">{filteredResults.length} results</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
