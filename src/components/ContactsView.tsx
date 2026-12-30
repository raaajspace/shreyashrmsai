import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookUser,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ContactCategory, ContactRecord } from '../types/employee';
import {
  CONTACT_CATEGORIES,
  CONTACT_CATEGORY_STYLES,
  isValidEmail,
  isValidPhone,
} from '../utils/contactsDefaults';
import {
  buildMailtoHref,
  buildWhatsAppHref,
  downloadTextFile,
  escapeCsvCell,
} from '../utils/hrms';
import {
  CustomFieldsInlineSummary,
  CustomFieldsSection,
  CustomizeFieldsButton,
} from './CustomFieldsSection';
import { useCustomFields } from '../context/CustomFieldsContext';
import { buildRecordKey } from '../utils/customFields';

interface ContactsViewProps {
  contacts: ContactRecord[];
  canManage: boolean;
  onAddContact: (
    contact: Omit<ContactRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => string | void;
  onUpdateContact: (
    id: string,
    patch: Omit<ContactRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => void;
  onDeleteContact: (id: string) => void;
}

interface ContactFormState {
  name: string;
  email: string;
  personalPhone: string;
  altPhone: string;
  category: ContactCategory;
  company: string;
  designation: string;
  location: string;
  notes: string;
}

const EMPTY_FORM: ContactFormState = {
  name: '',
  email: '',
  personalPhone: '',
  altPhone: '',
  category: 'Vendor',
  company: '',
  designation: '',
  location: '',
  notes: '',
};

const AVATAR_TONES = [
  'bg-[#e8f0fe] text-[#0b57d0]',
  'bg-[#e6f4ea] text-[#0c6b3a]',
  'bg-[#fef7e0] text-[#9a6700]',
  'bg-[#f3e8fd] text-[#7b1fa2]',
  'bg-[#e4f7fb] text-[#006a78]',
  'bg-[#fce8e6] text-[#b3261e]',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getTone(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

export function ContactsView({
  contacts,
  canManage,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
}: ContactsViewProps) {
  const { getValues, setRecordValues } = useCustomFields();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ContactCategory>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ContactFormState>(EMPTY_FORM);
  const [draftCustomValues, setDraftCustomValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    personalPhone?: string;
  }>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: contacts.length };
    for (const c of contacts) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    return counts;
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.email} ${c.personalPhone} ${c.altPhone || ''} ${c.company || ''} ${c.designation || ''} ${c.category} ${c.location || ''} ${c.notes || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [contacts, search, categoryFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDraftCustomValues({});
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (contact: ContactRecord) => {
    setEditingId(contact.id);
    setForm({
      name: contact.name,
      email: contact.email,
      personalPhone: contact.personalPhone,
      altPhone: contact.altPhone || '',
      category: contact.category,
      company: contact.company || '',
      designation: contact.designation || '',
      location: contact.location || '',
      notes: contact.notes || '',
    });
    setDraftCustomValues(getValues(buildRecordKey('contact', contact.id)));
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; email?: string; personalPhone?: string } = {};
    if (!form.name.trim()) {
      nextErrors.name = 'Name is required.';
    }
    if (!form.email.trim()) {
      nextErrors.email = 'Email ID is required.';
    } else if (!isValidEmail(form.email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.personalPhone.trim()) {
      nextErrors.personalPhone = 'Personal number is required.';
    } else if (!isValidPhone(form.personalPhone)) {
      nextErrors.personalPhone = 'Enter a valid phone number (7–15 digits).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      personalPhone: form.personalPhone.trim(),
      altPhone: form.altPhone.trim() || undefined,
      category: form.category,
      company: form.company.trim() || undefined,
      designation: form.designation.trim() || undefined,
      location: form.location.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };

    if (editingId) {
      onUpdateContact(editingId, payload);
      setRecordValues(buildRecordKey('contact', editingId), draftCustomValues);
      showToast(`Updated contact: ${payload.name}`);
    } else {
      const createdId = onAddContact(payload);
      if (createdId && Object.keys(draftCustomValues).length > 0) {
        setRecordValues(buildRecordKey('contact', createdId), draftCustomValues);
      }
      showToast(`Added contact: ${payload.name}`);
    }
    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDraftCustomValues({});
    setErrors({});
  };

  const handleCopy = async (contact: ContactRecord) => {
    const text = [
      contact.name,
      contact.designation && contact.company
        ? `${contact.designation}, ${contact.company}`
        : contact.company || contact.designation,
      `Email: ${contact.email}`,
      `Personal Phone: ${contact.personalPhone}`,
      contact.altPhone ? `Alt Phone: ${contact.altPhone}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(contact.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === contact.id ? null : cur)), 1800);
      showToast('Contact details copied');
    } catch {
      showToast('Could not copy to clipboard');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Name',
      'Email ID',
      'Personal Number',
      'Alt / Work Phone',
      'Category',
      'Company / Organization',
      'Designation / Role',
      'Location',
      'Notes',
    ];
    const rows = filtered.map((c) =>
      [
        c.name,
        c.email,
        c.personalPhone,
        c.altPhone || '',
        c.category,
        c.company || '',
        c.designation || '',
        c.location || '',
        c.notes || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadTextFile(
      `Shreyas_Contacts_${new Date().toISOString().slice(0, 10)}.csv`,
      `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`,
      'text/csv;charset=utf-8'
    );
    showToast(`Exported ${filtered.length} contact${filtered.length === 1 ? '' : 's'}`);
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Contacts / Directory</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Contacts
          </h1>
          <p className="mt-1 text-[14.5px] text-[#5f6368]">
            Manage vendors, clients, agencies, candidates, banks, and emergency contacts. Name, Email ID, and Personal Number are mandatory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CustomizeFieldsButton scope="contact" />
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Contact</span>
            </button>
          )}
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white px-4 py-3.5">
          <p className="text-[12px] font-medium text-[#5f6368]">Total Contacts</p>
          <p className="mt-0.5 font-display text-[24px] font-semibold text-[#1f1f1f] tabular-nums">
            {contacts.length}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white px-4 py-3.5">
          <p className="text-[12px] font-medium text-[#5f6368]">Vendors &amp; Agencies</p>
          <p className="mt-0.5 font-display text-[24px] font-semibold text-[#1f1f1f] tabular-nums">
            {(categoryCounts.Vendor || 0) + (categoryCounts.Agency || 0)}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white px-4 py-3.5">
          <p className="text-[12px] font-medium text-[#5f6368]">Banks, Legal &amp; Ins.</p>
          <p className="mt-0.5 font-display text-[24px] font-semibold text-[#0b57d0] tabular-nums">
            {(categoryCounts.Bank || 0) +
              (categoryCounts.Insurance || 0) +
              (categoryCounts.Legal || 0)}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white px-4 py-3.5">
          <p className="text-[12px] font-medium text-[#5f6368]">Clients &amp; Candidates</p>
          <p className="mt-0.5 font-display text-[24px] font-semibold text-[#0c6b3a] tabular-nums">
            {(categoryCounts.Client || 0) + (categoryCounts.Candidate || 0)}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone, company..."
              aria-label="Search contacts"
              className="h-10 w-full rounded-full border border-[#d6dce4] bg-white pl-10 pr-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
            />
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ContactCategory)}
              aria-label="Filter contacts by category"
              className="h-10 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746] outline-none focus:border-[#0b57d0]"
            >
              <option value="ALL">All Categories ({contacts.length})</option>
              {CONTACT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat} ({categoryCounts[cat] || 0})
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-full border border-[#d6dce4] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[#e8f0fe] text-[#0b57d0]'
                    : 'text-[#5f6368] hover:bg-[#f0f4f9]'
                }`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#e8f0fe] text-[#0b57d0]'
                    : 'text-[#5f6368] hover:bg-[#f0f4f9]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Contacts List / Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#cfd6e0] bg-white px-6 py-16 text-center">
          <BookUser className="mx-auto h-10 w-10 text-[#9aa0a6]" aria-hidden="true" />
          <p className="mt-3 font-display text-[17px] font-medium text-[#1f1f1f]">
            {contacts.length === 0 ? 'No contacts added yet' : 'No matching contacts found'}
          </p>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            {contacts.length === 0
              ? 'Save vendor, client, bank, insurance, or candidate contacts with name, email ID, and personal number.'
              : 'Try a different search query or reset the category filter.'}
          </p>
          {canManage && contacts.length === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add First Contact</span>
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13.5px]">
              <thead className="bg-[#f8fafd] text-[12px] font-medium text-[#5f6368]">
                <tr className="border-b border-[#e5e8ec]">
                  <th className="px-5 py-3">Name &amp; Role</th>
                  <th className="px-4 py-3">Email ID</th>
                  <th className="px-4 py-3">Personal Number</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {filtered.map((contact) => (
                  <tr key={contact.id} className="hover:bg-[#fafbfd] transition-colors">
                    <td className="px-5 py-3.5 align-middle">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${getTone(
                            contact.id
                          )}`}
                        >
                          {getInitials(contact.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-[#1f1f1f] truncate">{contact.name}</p>
                          {(contact.designation || contact.company) && (
                            <p className="text-[12px] text-[#5f6368] truncate">
                              {[contact.designation, contact.company].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <a
                        href={buildMailtoHref(contact.email, `Hello ${contact.name}`, '')}
                        className="text-[#0b57d0] hover:underline break-all"
                      >
                        {contact.email}
                      </a>
                    </td>
                    <td className="px-4 py-3.5 align-middle tabular-nums">
                      <a
                        href={`tel:${contact.personalPhone.replace(/[^\d+]/g, '')}`}
                        className="font-medium text-[#1f1f1f] hover:text-[#0b57d0]"
                      >
                        {contact.personalPhone}
                      </a>
                      {contact.altPhone && (
                        <p className="text-[11.5px] text-[#5f6368]">Alt: {contact.altPhone}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11.5px] font-medium ${
                          CONTACT_CATEGORY_STYLES[contact.category]
                        }`}
                      >
                        {contact.category}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-middle max-w-[200px]">
                      <p className="truncate text-[12.5px] text-[#5f6368]" title={contact.notes || ''}>
                        {contact.notes || contact.location || '—'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-right align-middle">
                      <div className="flex items-center justify-end gap-1">
                        <a
                          href={`tel:${contact.personalPhone.replace(/[^\d+]/g, '')}`}
                          title="Call personal number"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                        >
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <a
                          href={buildWhatsAppHref(
                            contact.personalPhone,
                            `Hi ${contact.name}, reaching out from Shreyas Media.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Message on WhatsApp"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#137333] hover:bg-[#e6f4ea]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <a
                          href={buildMailtoHref(contact.email, `Hello ${contact.name}`, '')}
                          title="Send email"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#0b57d0] hover:bg-[#e8f0fe]"
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(contact)}
                          title="Copy contact info"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                        >
                          {copiedId === contact.id ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#0c6b3a]" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(contact)}
                              title="Edit contact"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            {confirmDeleteId === contact.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteContact(contact.id);
                                  setConfirmDeleteId(null);
                                  showToast(`Deleted ${contact.name}`);
                                }}
                                className="h-7 rounded-full bg-[#b3261e] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#8c1d18]"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(contact.id)}
                                title="Delete contact"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((contact) => (
            <article
              key={contact.id}
              className="flex flex-col justify-between rounded-[20px] border border-[#e5e8ec] bg-white p-5 transition-colors hover:border-[#c8d4e6]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13.5px] font-semibold ${getTone(
                        contact.id
                      )}`}
                    >
                      {getInitials(contact.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-[17px] font-semibold text-[#1f1f1f] truncate">
                        {contact.name}
                      </h3>
                      <span
                        className={`mt-0.5 inline-block rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          CONTACT_CATEGORY_STYLES[contact.category]
                        }`}
                      >
                        {contact.category}
                      </span>
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(contact)}
                        title="Edit contact"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteId === contact.id) {
                            onDeleteContact(contact.id);
                            setConfirmDeleteId(null);
                            showToast(`Deleted ${contact.name}`);
                          } else {
                            setConfirmDeleteId(contact.id);
                          }
                        }}
                        title={confirmDeleteId === contact.id ? 'Click again to delete' : 'Delete contact'}
                        className={`flex h-8 items-center justify-center rounded-full px-2 ${
                          confirmDeleteId === contact.id
                            ? 'bg-[#b3261e] text-[11px] font-medium text-white'
                            : 'w-8 text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]'
                        }`}
                      >
                        {confirmDeleteId === contact.id ? (
                          'Delete?'
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2 text-[13px] text-[#444746]">
                  {(contact.company || contact.designation) && (
                    <div className="flex items-center gap-2 min-w-0">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#5f6368]" aria-hidden="true" />
                      <span className="truncate">
                        {[contact.designation, contact.company].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#5f6368]" aria-hidden="true" />
                    <a
                      href={buildMailtoHref(contact.email, `Hello ${contact.name}`, '')}
                      className="truncate text-[#0b57d0] hover:underline"
                    >
                      {contact.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#5f6368]" aria-hidden="true" />
                    <span className="font-medium text-[#1f1f1f] tabular-nums">
                      {contact.personalPhone}
                    </span>
                    {contact.altPhone && (
                      <span className="text-[12px] text-[#5f6368] tabular-nums">
                        · {contact.altPhone}
                      </span>
                    )}
                  </div>
                  {contact.location && (
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#5f6368]" aria-hidden="true" />
                      <span className="truncate text-[#5f6368]">{contact.location}</span>
                    </div>
                  )}
                  {contact.notes && (
                    <p className="rounded-xl bg-[#f8fafd] px-3 py-2 text-[12.5px] leading-snug text-[#5f6368]">
                      {contact.notes}
                    </p>
                  )}
                  <CustomFieldsInlineSummary
                    scope="contact"
                    recordKey={buildRecordKey('contact', contact.id)}
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-[#f0f2f5] pt-3">
                <a
                  href={`tel:${contact.personalPhone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#f0f4f9] text-[12px] font-medium text-[#1f1f1f] hover:bg-[#e2e8f0]"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Call</span>
                </a>
                <a
                  href={buildWhatsAppHref(
                    contact.personalPhone,
                    `Hi ${contact.name}, reaching out from Shreyas Media.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#e6f4ea] text-[12px] font-medium text-[#137333] hover:bg-[#d2ebd9]"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={buildMailtoHref(contact.email, `Hello ${contact.name}`, '')}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#e8f0fe] text-[12px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email</span>
                </a>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Contact Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          >
            <motion.form
              onSubmit={handleSubmit}
              noValidate
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-[540px] overflow-hidden rounded-[24px] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#e5e8ec] px-6 py-4">
                <div>
                  <h2 className="font-display text-[19px] font-semibold text-[#1f1f1f]">
                    {editingId ? 'Edit Contact' : 'Add New Contact'}
                  </h2>
                  <p className="text-[12.5px] text-[#5f6368]">
                    Fields marked with <span className="text-[#b3261e]">*</span> are mandatory.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4.5 w-4.5" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
                {/* Mandatory fields */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[12.5px] font-medium text-[#1f1f1f]">
                      Full Name <span className="text-[#b3261e]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, name: e.target.value }));
                        if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                      }}
                      placeholder="e.g., Ramesh Nair"
                      className={`mt-1 h-10 w-full rounded-xl border px-3.5 text-[14px] outline-none focus:border-[#0b57d0] ${
                        errors.name ? 'border-[#b3261e] bg-[#fff8f7]' : 'border-[#d6dce4]'
                      }`}
                    />
                    {errors.name && (
                      <p className="mt-1 text-[12px] text-[#b3261e]">{errors.name}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#1f1f1f]">
                      Email ID <span className="text-[#b3261e]">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, email: e.target.value }));
                        if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                      }}
                      placeholder="name@company.com"
                      className={`mt-1 h-10 w-full rounded-xl border px-3.5 text-[14px] outline-none focus:border-[#0b57d0] ${
                        errors.email ? 'border-[#b3261e] bg-[#fff8f7]' : 'border-[#d6dce4]'
                      }`}
                    />
                    {errors.email && (
                      <p className="mt-1 text-[12px] text-[#b3261e]">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#1f1f1f]">
                      Personal Number <span className="text-[#b3261e]">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={form.personalPhone}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, personalPhone: e.target.value }));
                        if (errors.personalPhone) {
                          setErrors((p) => ({ ...p, personalPhone: undefined }));
                        }
                      }}
                      placeholder="9848012345"
                      className={`mt-1 h-10 w-full rounded-xl border px-3.5 text-[14px] tabular-nums outline-none focus:border-[#0b57d0] ${
                        errors.personalPhone ? 'border-[#b3261e] bg-[#fff8f7]' : 'border-[#d6dce4]'
                      }`}
                    />
                    {errors.personalPhone && (
                      <p className="mt-1 text-[12px] text-[#b3261e]">{errors.personalPhone}</p>
                    )}
                  </div>
                </div>

                {/* Optional details */}
                <div className="grid grid-cols-1 gap-4 border-t border-[#f0f2f5] pt-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, category: e.target.value as ContactCategory }))
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-[#d6dce4] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    >
                      {CONTACT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      Alt / Office Number
                    </label>
                    <input
                      type="tel"
                      value={form.altPhone}
                      onChange={(e) => setForm((p) => ({ ...p, altPhone: e.target.value }))}
                      placeholder="Optional"
                      className="mt-1 h-10 w-full rounded-xl border border-[#d6dce4] px-3.5 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      Company / Organization
                    </label>
                    <input
                      type="text"
                      value={form.company}
                      onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
                      placeholder="e.g., HDFC Bank"
                      className="mt-1 h-10 w-full rounded-xl border border-[#d6dce4] px-3.5 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      Designation / Role
                    </label>
                    <input
                      type="text"
                      value={form.designation}
                      onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                      placeholder="e.g., Account Manager"
                      className="mt-1 h-10 w-full rounded-xl border border-[#d6dce4] px-3.5 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      Location / City
                    </label>
                    <input
                      type="text"
                      value={form.location}
                      onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                      placeholder="e.g., Jubilee Hills, Hyderabad"
                      className="mt-1 h-10 w-full rounded-xl border border-[#d6dce4] px-3.5 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      Notes
                    </label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Context, escalation purpose, timings..."
                      className="mt-1 w-full rounded-xl border border-[#d6dce4] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                </div>

                <CustomFieldsSection
                  scope="contact"
                  controlledValues={draftCustomValues}
                  onChangeControlled={(fieldId, val) =>
                    setDraftCustomValues((prev) => ({ ...prev, [fieldId]: val }))
                  }
                  editing
                  title="Custom Contact Fields"
                  columns={2}
                  compact
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e5e8ec] bg-[#f8fafd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingId ? 'Save Changes' : 'Save Contact'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1f1f1f] px-5 py-2.5 text-[13px] font-medium text-white shadow-lg sm:bottom-6"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
