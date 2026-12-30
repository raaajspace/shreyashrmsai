import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Download,
  Eye,
  FileText,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { EntityRecord } from '../../types/employee';
import { readFileAsDataUrl } from '../../utils/hrms';
import { isSafeImageOrDocUrl } from '../../utils/settingsDefaults';
import { CustomFieldsSection, CustomizeFieldsButton } from '../CustomFieldsSection';
import { buildRecordKey } from '../../utils/customFields';

interface SettingsEntitiesTabProps {
  entities: EntityRecord[];
  onAddEntity: (entity: Omit<EntityRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateEntity: (
    id: string,
    patch: Omit<EntityRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  onDeleteEntity: (id: string) => void;
}

const EMPTY_ENTITY_FORM: Omit<EntityRecord, 'id' | 'createdAt' | 'updatedAt'> = {
  entityId: '',
  name: '',
  legalName: '',
  address: '',
  logoDataUrl: '',
  logoFileName: '',
  phone: '',
  email: '',
  letterheadDataUrl: '',
  letterheadFileName: '',
  letterheadMimeType: '',
  signatoryName: '',
  signatoryDesignation: '',
  signatoryEmail: '',
  stampDataUrl: '',
  stampFileName: '',
  signatureDataUrl: '',
  signatureFileName: '',
  description: '',
  remarks: '',
};

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB limit for browser storage stability

function suggestNextEntityId(entities: EntityRecord[]): string {
  let maxNum = 0;
  for (const ent of entities) {
    const match = ent.entityId.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `ENT-${String(maxNum + 1).padStart(3, '0')}`;
}

export function SettingsEntitiesTab({
  entities,
  onAddEntity,
  onUpdateEntity,
  onDeleteEntity,
}: SettingsEntitiesTabProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_ENTITY_FORM);
  const [error, setError] = useState('');
  const [previewEntity, setPreviewEntity] = useState<EntityRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EntityRecord | null>(null);

  const filtered = entities.filter((ent) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${ent.name} ${ent.legalName || ''} ${ent.address || ''} ${ent.entityId} ${ent.email} ${ent.phone} ${ent.description} ${ent.remarks}`
      .toLowerCase()
      .includes(q);
  });

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_ENTITY_FORM,
      entityId: suggestNextEntityId(entities),
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (ent: EntityRecord) => {
    setEditingId(ent.id);
    setForm({
      entityId: ent.entityId,
      name: ent.name,
      legalName: ent.legalName || '',
      address: ent.address || '',
      logoDataUrl: ent.logoDataUrl || '',
      logoFileName: ent.logoFileName || '',
      phone: ent.phone,
      email: ent.email,
      letterheadDataUrl: ent.letterheadDataUrl || '',
      letterheadFileName: ent.letterheadFileName || '',
      letterheadMimeType: ent.letterheadMimeType || '',
      signatoryName: ent.signatoryName || '',
      signatoryDesignation: ent.signatoryDesignation || '',
      signatoryEmail: ent.signatoryEmail || '',
      stampDataUrl: ent.stampDataUrl || '',
      stampFileName: ent.stampFileName || '',
      signatureDataUrl: ent.signatureDataUrl || '',
      signatureFileName: ent.signatureFileName || '',
      description: ent.description,
      remarks: ent.remarks,
    });
    setError('');
    setModalOpen(true);
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Logo must be an image file (PNG, JPG, JPEG, WebP).');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Logo file must be 2 MB or smaller.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, logoDataUrl: dataUrl, logoFileName: file.name }));
      setError('');
    } catch {
      setError('Unable to read logo image.');
    }
  };

  const handleUploadLetterhead = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isAllowed =
      file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!isAllowed) {
      setError('Letterhead must be a PDF or image (PNG, JPG, JPEG).');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Letterhead file must be 2 MB or smaller.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({
        ...prev,
        letterheadDataUrl: dataUrl,
        letterheadFileName: file.name,
        letterheadMimeType: file.type,
      }));
      setError('');
    } catch {
      setError('Unable to read letterhead file.');
    }
  };

  const handleUploadStamp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Company stamp must be an image file (PNG, JPG, JPEG, WebP).');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Stamp image must be 2 MB or smaller.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, stampDataUrl: dataUrl, stampFileName: file.name }));
      setError('');
    } catch {
      setError('Unable to read stamp image.');
    }
  };

  const handleUploadSignature = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Signature must be an image file (PNG, JPG, JPEG, WebP).');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Signature image must be 2 MB or smaller.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, signatureDataUrl: dataUrl, signatureFileName: file.name }));
      setError('');
    } catch {
      setError('Unable to read signature image.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Entity name is required.');
      return;
    }
    if (!form.entityId.trim()) {
      setError('Entity ID is required.');
      return;
    }
    const payload = {
      ...form,
      name: form.name.trim(),
      legalName: (form.legalName || '').trim(),
      address: (form.address || '').trim(),
      entityId: form.entityId.trim().toUpperCase(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      signatoryName: (form.signatoryName || '').trim(),
      signatoryDesignation: (form.signatoryDesignation || '').trim(),
      signatoryEmail: (form.signatoryEmail || '').trim(),
      description: form.description.trim(),
      remarks: form.remarks.trim(),
    };
    if (editingId) {
      onUpdateEntity(editingId, payload);
    } else {
      onAddEntity(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
            Entities & Letterheads
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
            Manage Shreyas Group companies, official IDs, contact details, logos, and letterheads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entities..."
              className="h-9 w-full rounded-full border border-[#d6dce4] bg-white pl-9 pr-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
            />
          </div>
          <CustomizeFieldsButton scope="entity" />
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Entity</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-12 text-center">
          <p className="font-display text-[16px] font-medium text-[#1f1f1f]">
            No entities found
          </p>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            Add a new group company with logo, letterhead, and contact details.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((ent) => {
            const hasLogo = isSafeImageOrDocUrl(ent.logoDataUrl);
            const hasLetterhead = isSafeImageOrDocUrl(ent.letterheadDataUrl);

            return (
              <article
                key={ent.id}
                className="flex flex-col justify-between rounded-[20px] border border-[#e5e8ec] bg-white p-5 transition-colors hover:border-[#cfd6df]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#e5e8ec] bg-[#f8fafd]">
                        {hasLogo ? (
                          <img
                            src={ent.logoDataUrl}
                            alt={`${ent.name} logo`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain p-1.5"
                          />
                        ) : (
                          <Building2 className="h-6 w-6 text-[#0b57d0]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-[17px] font-semibold text-[#1f1f1f]">
                          {ent.name}
                        </h3>
                        {ent.legalName && ent.legalName !== ent.name && (
                          <p className="truncate text-[12px] text-[#5f6368]">{ent.legalName}</p>
                        )}
                        <p className="mt-0.5 text-[12.5px] font-medium text-[#0b57d0] tabular-nums">
                          {ent.entityId}
                        </p>
                        {ent.address && (
                          <p className="mt-1 line-clamp-2 text-[12px] text-[#5f6368]">
                            {ent.address}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-col gap-1 text-[12.5px] text-[#5f6368]">
                          {ent.phone && (
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{ent.phone}</span>
                            </span>
                          )}
                          {ent.email && (
                            <span className="inline-flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{ent.email}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(ent)}
                        aria-label={`Edit ${ent.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ent)}
                        aria-label={`Delete ${ent.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {ent.description && (
                    <p className="mt-3.5 text-[13.5px] leading-relaxed text-[#3c4043]">
                      {ent.description}
                    </p>
                  )}

                  {ent.remarks && (
                    <p className="mt-2 text-[12.5px] text-[#5f6368]">
                      <span className="font-medium text-[#444746]">Remarks:</span> {ent.remarks}
                    </p>
                  )}

                  {(ent.signatoryName || isSafeImageOrDocUrl(ent.stampDataUrl) || isSafeImageOrDocUrl(ent.signatureDataUrl)) && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5e8ec] bg-[#f8fafd] px-3 py-2 text-[12px]">
                      <div className="min-w-0">
                        <p className="font-medium text-[#1f1f1f] truncate">
                          {ent.signatoryName || 'Authorized Signatory'}
                          {ent.signatoryDesignation ? ` · ${ent.signatoryDesignation}` : ''}
                        </p>
                        {ent.signatoryEmail && (
                          <p className="truncate text-[11.5px] text-[#5f6368]">{ent.signatoryEmail}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] font-medium text-[#0c6b3a]">
                        {isSafeImageOrDocUrl(ent.stampDataUrl) && (
                          <span className="rounded-md bg-[#e6f4ea] px-2 py-0.5">Stamp</span>
                        )}
                        {isSafeImageOrDocUrl(ent.signatureDataUrl) && (
                          <span className="rounded-md bg-[#e8f0fe] px-2 py-0.5 text-[#0b57d0]">Sign</span>
                        )}
                      </div>
                    </div>
                  )}

                  <CustomFieldsSection
                    scope="entity"
                    recordKey={buildRecordKey('entity', ent.id)}
                    editing
                    title="Entity Custom Fields"
                    columns={2}
                    compact
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0f2f5] pt-3.5 text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 text-[#5f6368] min-w-0">
                    <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {hasLetterhead
                        ? ent.letterheadFileName || 'Letterhead uploaded'
                        : 'No letterhead uploaded'}
                    </span>
                  </span>

                  {hasLetterhead && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewEntity(ent)}
                        className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>
                      <a
                        href={ent.letterheadDataUrl}
                        download={ent.letterheadFileName || `${ent.entityId}-letterhead`}
                        className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download</span>
                      </a>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Entity Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="entity-modal-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/35 backdrop-blur-[1px]"
            />
            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-center justify-between gap-4">
                <h2
                  id="entity-modal-title"
                  className="font-display text-[20px] font-medium text-[#1f1f1f]"
                >
                  {editingId ? 'Edit Entity' : 'Add Entity'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Entity Name *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g., Shreyas Media"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Entity ID *
                  </label>
                  <input
                    type="text"
                    value={form.entityId}
                    onChange={(e) => setForm((p) => ({ ...p, entityId: e.target.value }))}
                    placeholder="e.g., ENT-007"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] uppercase outline-none focus:border-[#0b57d0] tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Legal Name (Printed on Payslips)
                  </label>
                  <input
                    type="text"
                    value={form.legalName || ''}
                    onChange={(e) => setForm((p) => ({ ...p, legalName: e.target.value }))}
                    placeholder="e.g., Wassap Media Private Limited"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Registered Address (Printed on Payslips)
                  </label>
                  <input
                    type="text"
                    value={form.address || ''}
                    onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                    placeholder="e.g., Madhuvihar, 5th Floor, Jubilee Hills Road No 7, Hyderabad, India"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Entity Phone Number
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 40 2355 8899"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0] tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Email ID
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="hello@shreyasmedia.com"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                {/* Logo Upload */}
                <div className="rounded-2xl border border-dashed border-[#cfd6df] bg-[#f8fafd] p-4">
                  <p className="text-[13px] font-medium text-[#444746]">Entity Logo</p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e5e8ec] bg-white">
                      {isSafeImageOrDocUrl(form.logoDataUrl) ? (
                        <img
                          src={form.logoDataUrl}
                          alt="Logo preview"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <Building2 className="h-5 w-5 text-[#9aa0a6]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[12.5px] font-medium text-[#0b57d0] border border-[#c2d7fa] hover:bg-[#e8f0fe]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{form.logoDataUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          onChange={handleUploadLogo}
                          className="sr-only"
                        />
                      </label>
                      {form.logoFileName && (
                        <p className="mt-1 truncate text-[11.5px] text-[#5f6368]">
                          {form.logoFileName}
                        </p>
                      )}
                    </div>
                    {form.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, logoDataUrl: '', logoFileName: '' }))}
                        aria-label="Remove logo"
                        className="text-[#5f6368] hover:text-[#b3261e]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Letterhead Upload */}
                <div className="rounded-2xl border border-dashed border-[#cfd6df] bg-[#f8fafd] p-4">
                  <p className="text-[13px] font-medium text-[#444746]">Official Letterhead</p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#e5e8ec] bg-white">
                      <FileText
                        className={`h-5 w-5 ${form.letterheadDataUrl ? 'text-[#0b57d0]' : 'text-[#9aa0a6]'}`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[12.5px] font-medium text-[#0b57d0] border border-[#c2d7fa] hover:bg-[#e8f0fe]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{form.letterheadDataUrl ? 'Replace File' : 'Upload PDF / Image'}</span>
                        <input
                          type="file"
                          accept="application/pdf,image/png,image/jpeg,image/jpg"
                          onChange={handleUploadLetterhead}
                          className="sr-only"
                        />
                      </label>
                      {form.letterheadFileName && (
                        <p className="mt-1 truncate text-[11.5px] text-[#5f6368]">
                          {form.letterheadFileName}
                        </p>
                      )}
                    </div>
                    {form.letterheadDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            letterheadDataUrl: '',
                            letterheadFileName: '',
                            letterheadMimeType: '',
                          }))
                        }
                        aria-label="Remove letterhead"
                        className="text-[#5f6368] hover:text-[#b3261e]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Authorized Signatory, Stamp & Signature for Payroll / Payslips */}
                <div className="sm:col-span-2 rounded-2xl border border-[#dce6f7] bg-[#f8fafd] p-4 space-y-3.5">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#1f1f1f]">
                      Payroll &amp; Payslip Authorized Signatory
                    </p>
                    <p className="text-[12px] text-[#5f6368]">
                      Automatically displayed on generated payslips, F&amp;F settlements, and salary approval sheets.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#444746]">
                        Signatory Name
                      </label>
                      <input
                        type="text"
                        value={form.signatoryName || ''}
                        onChange={(e) => setForm((p) => ({ ...p, signatoryName: e.target.value }))}
                        placeholder="e.g., Srinivas Reddy"
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#444746]">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={form.signatoryDesignation || ''}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, signatoryDesignation: e.target.value }))
                        }
                        placeholder="e.g., Director / HR Head"
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#444746]">
                        Contact Email
                      </label>
                      <input
                        type="email"
                        value={form.signatoryEmail || ''}
                        onChange={(e) => setForm((p) => ({ ...p, signatoryEmail: e.target.value }))}
                        placeholder="payroll@shreyasmedia.com"
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {/* Company Stamp Upload */}
                    <div className="rounded-xl border border-dashed border-[#cfd6df] bg-white p-3">
                      <p className="text-[12.5px] font-medium text-[#444746]">Company Stamp</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e5e8ec] bg-[#f8fafd]">
                          {isSafeImageOrDocUrl(form.stampDataUrl) ? (
                            <img
                              src={form.stampDataUrl}
                              alt="Stamp preview"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain p-0.5"
                            />
                          ) : (
                            <span className="text-[10px] text-[#9aa0a6]">No stamp</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-white px-3 text-[12px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]">
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{form.stampDataUrl ? 'Replace Stamp' : 'Upload Stamp'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/jpg,image/webp"
                              onChange={handleUploadStamp}
                              className="sr-only"
                            />
                          </label>
                          {form.stampFileName && (
                            <p className="mt-1 truncate text-[11px] text-[#5f6368]">
                              {form.stampFileName}
                            </p>
                          )}
                        </div>
                        {form.stampDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({ ...p, stampDataUrl: '', stampFileName: '' }))
                            }
                            aria-label="Remove stamp"
                            className="text-[#5f6368] hover:text-[#b3261e]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Authorized Signature Upload */}
                    <div className="rounded-xl border border-dashed border-[#cfd6df] bg-white p-3">
                      <p className="text-[12.5px] font-medium text-[#444746]">Authorized Signature</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e5e8ec] bg-[#f8fafd]">
                          {isSafeImageOrDocUrl(form.signatureDataUrl) ? (
                            <img
                              src={form.signatureDataUrl}
                              alt="Signature preview"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain p-0.5"
                            />
                          ) : (
                            <span className="text-[10px] text-[#9aa0a6]">No sign</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-white px-3 text-[12px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]">
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {form.signatureDataUrl ? 'Replace Sign' : 'Upload Signature'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/jpg,image/webp"
                              onChange={handleUploadSignature}
                              className="sr-only"
                            />
                          </label>
                          {form.signatureFileName && (
                            <p className="mt-1 truncate text-[11px] text-[#5f6368]">
                              {form.signatureFileName}
                            </p>
                          )}
                        </div>
                        {form.signatureDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                signatureDataUrl: '',
                                signatureFileName: '',
                              }))
                            }
                            aria-label="Remove signature"
                            className="text-[#5f6368] hover:text-[#b3261e]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Business vertical, services, or group focus..."
                    className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={form.remarks}
                    onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                    placeholder="Billing notes, GST reminders, or payroll notes..."
                    className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>
              </div>

              {error && <p className="mt-3 text-[13px] font-medium text-[#b3261e]">{error}</p>}

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingId ? 'Save Entity' : 'Create Entity'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Letterhead Preview Modal */}
      <AnimatePresence>
        {previewEntity && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewEntity(null)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_16px_48px_rgba(31,31,31,0.22)]"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-5 py-3.5">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-[17px] font-medium text-[#1f1f1f]">
                    {previewEntity.name} — Letterhead
                  </h2>
                  <p className="truncate text-[12.5px] text-[#5f6368]">
                    {previewEntity.letterheadFileName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewEntity(null)}
                  aria-label="Close preview"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-[#f0f4f9] p-4 flex items-center justify-center">
                {previewEntity.letterheadDataUrl?.startsWith('data:image/') ? (
                  <img
                    src={previewEntity.letterheadDataUrl}
                    alt={`${previewEntity.name} letterhead`}
                    referrerPolicy="no-referrer"
                    className="max-h-[70vh] rounded-xl bg-white shadow-sm"
                  />
                ) : (
                  <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
                    <FileText className="mx-auto h-10 w-10 text-[#0b57d0]" aria-hidden="true" />
                    <p className="mt-3 font-medium text-[#1f1f1f]">
                      {previewEntity.letterheadFileName}
                    </p>
                    <p className="mt-1 text-[13px] text-[#5f6368]">
                      PDF letterhead ready for download.
                    </p>
                    <a
                      href={previewEntity.letterheadDataUrl}
                      download={previewEntity.letterheadFileName || 'letterhead.pdf'}
                      className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download PDF</span>
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirm */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteTarget(null)}
              className="fixed inset-0 bg-[#1f1f1f]/35"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-sm rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                Delete {deleteTarget.name}?
              </h2>
              <p className="mt-2 text-[13.5px] text-[#5f6368]">
                This removes the entity record, logo, and letterhead from Settings. Existing employee profiles keep their assigned entity name.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEntity(deleteTarget.id);
                    setDeleteTarget(null);
                  }}
                  className="h-9 rounded-full bg-[#b3261e] px-4 text-[13.5px] font-medium text-white hover:bg-[#8c1d18]"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
