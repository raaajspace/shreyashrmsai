import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckSquare,
  Eye,
  EyeOff,
  Pencil,
  Shield,
  Square,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { AdminUser, EntityRecord, PermissionKey } from '../../types/employee';
import { formatDateTime } from '../../utils/hrms';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_GROUPS,
  ROLE_PRESETS,
  hashPassword,
  makeSalt,
} from '../../utils/settingsDefaults';

interface SettingsRolesTabProps {
  admins: AdminUser[];
  entities: EntityRecord[];
  onAddAdmin: (admin: AdminUser) => void;
  onUpdateAdmin: (id: string, patch: Partial<AdminUser>) => void;
  onDeleteAdmin: (id: string) => void;
}

export function SettingsRolesTab({
  admins,
  entities,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
}: SettingsRolesTabProps) {

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roleName, setRoleName] = useState('HR Manager');
  const [entityScope, setEntityScope] = useState('ALL');
  const [permissions, setPermissions] = useState<PermissionKey[]>([]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const openAdd = () => {
    setEditingAdmin(null);
    setName('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setRoleName('HR Manager');
    setEntityScope('ALL');
    const hrPreset = ROLE_PRESETS.find((r) => r.name === 'HR Manager');
    setPermissions(hrPreset ? [...hrPreset.permissions] : []);
    setActive(true);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (adm: AdminUser) => {
    setEditingAdmin(adm);
    setName(adm.name);
    setUsername(adm.username);
    setPassword('');
    setShowPassword(false);
    setRoleName(adm.roleName);
    setEntityScope(adm.entityScope || 'ALL');
    setPermissions([...adm.permissions]);
    setActive(adm.active);
    setError('');
    setModalOpen(true);
  };

  const applyPreset = (presetName: string) => {
    const found = ROLE_PRESETS.find((p) => p.name === presetName);
    if (!found) return;
    setRoleName(found.name);
    setPermissions([...found.permissions]);
  };

  const togglePermission = (key: PermissionKey) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleGroup = (keys: PermissionKey[]) => {
    const allSelected = keys.every((k) => permissions.includes(k));
    if (allSelected) {
      setPermissions((prev) => prev.filter((k) => !keys.includes(k)));
    } else {
      setPermissions((prev) => Array.from(new Set([...prev, ...keys])));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');
    const cleanRole = roleName.trim();

    if (!cleanName) {
      setError('Admin full name is required.');
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (cleanUsername === 'raaaj') {
      setError('Username "raaaj" is reserved for the built-in Super Admin.');
      return;
    }
    const duplicate = admins.some(
      (a) => a.username.toLowerCase() === cleanUsername && a.id !== editingAdmin?.id
    );
    if (duplicate) {
      setError('Another admin already uses this username.');
      return;
    }
    if (!editingAdmin && password.length < 4) {
      setError('Set a password/passcode with at least 4 characters.');
      return;
    }
    if (editingAdmin && password && password.length < 4) {
      setError('New password must be at least 4 characters.');
      return;
    }
    if (!cleanRole) {
      setError('Role name is required.');
      return;
    }
    if (permissions.length === 0) {
      setError('Select at least one feature permission.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = new Date().toISOString();
      if (editingAdmin) {
        const patch: Partial<AdminUser> = {
          name: cleanName,
          username: cleanUsername,
          roleName: cleanRole,
          entityScope,
          permissions,
          active,
          updatedAt: now,
        };
        if (password) {
          const salt = makeSalt();
          patch.passwordSalt = salt;
          patch.passwordHash = await hashPassword(password, salt);
        }
        onUpdateAdmin(editingAdmin.id, patch);
      } else {
        const salt = makeSalt();
        const passwordHash = await hashPassword(password, salt);
        onAddAdmin({
          id: `adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          username: cleanUsername,
          passwordSalt: salt,
          passwordHash,
          roleName: cleanRole,
          entityScope,
          permissions,
          active,
          createdAt: now,
          updatedAt: now,
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
            Roles & Permissions
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
            Only the server-configured Super Admin can sign in. Existing role definitions are retained for future scoped access; they are not active login accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled
          title="Scoped admin sign-ins are not enabled in this release."
          className="inline-flex h-9 items-center gap-1.5 self-start rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] sm:self-auto whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add Admin</span>
        </button>
      </div>

      {/* Admins Table */}
      <div className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-[#eceff3] bg-[#f8fafd] text-[12px] font-medium text-[#5f6368]">
                <th className="px-5 py-3">Admin</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Entity Scope</th>
                <th className="px-4 py-3">Permissions</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5]">
              {/* Built-in Super Admin */}
              <tr className="bg-[#f8fbff]">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0b57d0] text-white">
                      <Shield className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-medium text-[#1f1f1f]">Configured Super Admin</p>
                      <p className="text-[12px] text-[#5f6368]">Primary workspace owner</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5 font-mono text-[13px] text-[#3c4043]">
                  Server environment
                </td>
                <td className="px-4 py-3.5 font-medium text-[#0b57d0]">
                  Super Admin
                </td>
                <td className="px-4 py-3.5 text-[#444746]">All Entities</td>
                <td className="px-4 py-3.5 text-[#444746] tabular-nums">
                  {ALL_PERMISSION_KEYS.length} / {ALL_PERMISSION_KEYS.length} (Full access)
                </td>
                <td className="px-4 py-3.5 font-medium text-[#137333]">Active</td>
                <td className="px-5 py-3.5 text-right text-[12px] text-[#747775]">Protected</td>
              </tr>

              {admins.map((adm) => (
                <tr key={adm.id} className="hover:bg-[#f8fafd]">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-[#1f1f1f]">{adm.name}</p>
                    <p className="text-[12px] text-[#747775] tabular-nums">
                      Updated {formatDateTime(adm.updatedAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[13px] text-[#3c4043]">
                    {adm.username}
                  </td>
                  <td className="px-4 py-3.5 text-[#1f1f1f]">{adm.roleName}</td>
                  <td className="px-4 py-3.5 text-[#5f6368]">
                    {adm.entityScope === 'ALL' ? 'All Entities' : adm.entityScope}
                  </td>
                  <td className="px-4 py-3.5 text-[#444746] tabular-nums">
                    {adm.permissions.length} / {ALL_PERMISSION_KEYS.length}
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAdmin(adm.id, {
                          active: !adm.active,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className={`text-[13px] font-medium hover:underline ${
                        adm.active ? 'text-[#137333]' : 'text-[#b3261e]'
                      }`}
                    >
                      {adm.active ? 'Not enabled on server' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(adm)}
                        aria-label={`Edit ${adm.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#eaedf2] hover:text-[#0b57d0]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(adm)}
                        aria-label={`Delete ${adm.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {admins.length === 0 && (
          <div className="border-t border-[#f0f2f5] px-5 py-6 text-center text-[13.5px] text-[#5f6368]">
            No additional admins added yet. Click <strong>Add Admin</strong> to create custom role accounts with individual permissions.
          </div>
        )}
      </div>

      {/* Add / Edit Admin Modal with Granular Permission Picker */}
      <AnimatePresence>
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-modal-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/40 backdrop-blur-[1px]"
            />
            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-[0_16px_52px_rgba(31,31,31,0.2)]"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-6 py-4">
                <div>
                  <h2
                    id="role-modal-title"
                    className="font-display text-[20px] font-medium text-[#1f1f1f]"
                  >
                    {editingAdmin ? 'Edit Admin & Permissions' : 'Add Admin & Assign Permissions'}
                  </h2>
                  <p className="text-[12.5px] text-[#5f6368]">
                    Passwords are saved using salted SHA-256 hashing. Selected permissions control what this admin sees.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                {/* Identity Fields */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Priya Nair"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      Username *
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g., priya.hr"
                      autoCapitalize="none"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] font-mono outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      {editingAdmin ? 'Reset Password (optional)' : 'Password / Passcode *'}
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={editingAdmin ? 'Leave blank to keep' : 'Min 4 characters'}
                        autoComplete="new-password"
                        className="h-10 w-full rounded-xl border border-[#dce2ea] pl-3.5 pr-10 text-[14px] outline-none focus:border-[#0b57d0]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      Role Name *
                    </label>
                    <input
                      type="text"
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      placeholder="e.g., HR Manager"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      Entity Access Scope
                    </label>
                    <select
                      value={entityScope}
                      onChange={(e) => setEntityScope(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                    >
                      <option value="ALL">All Entities</option>
                      {entities.map((ent) => (
                        <option key={ent.id} value={ent.name}>
                          {ent.name} ({ent.entityId})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="flex h-10 cursor-pointer items-center gap-2.5 text-[13.5px] font-medium text-[#1f1f1f]">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={(e) => setActive(e.target.checked)}
                        className="h-4 w-4 accent-[#0b57d0]"
                      />
                      <span>Account active (can sign in)</span>
                    </label>
                  </div>
                </div>

                {/* Quick Role Presets */}
                <div className="border-t border-[#eceff3] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-medium text-[#444746]">
                      Quick-fill from Role Preset:
                    </p>
                    <span className="text-[12.5px] font-medium text-[#0b57d0] tabular-nums">
                      {permissions.length} of {ALL_PERMISSION_KEYS.length} permissions selected
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {ROLE_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => applyPreset(preset.name)}
                        className="rounded-full border border-[#d6dce4] bg-[#f8fafd] px-3.5 py-1.5 text-[12.5px] font-medium text-[#1f1f1f] transition-colors hover:border-[#0b57d0] hover:bg-[#e8f0fe] hover:text-[#0b57d0]"
                      >
                        {preset.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPermissions([])}
                      className="rounded-full px-3 py-1.5 text-[12.5px] font-medium text-[#5f6368] hover:bg-[#f0f4f9]"
                    >
                      Clear all
                    </button>
                  </div>
                </div>

                {/* Individual Feature Permission Checkboxes */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {PERMISSION_GROUPS.map((group) => {
                    const groupKeys = group.items.map((i) => i.key);
                    const selectedCount = groupKeys.filter((k) => permissions.includes(k)).length;
                    const allSelected = selectedCount === groupKeys.length;

                    return (
                      <div
                        key={group.id}
                        className="rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-[#e5e8ec] pb-2.5">
                          <h3 className="font-display text-[14.5px] font-semibold text-[#1f1f1f]">
                            {group.label}
                          </h3>
                          <button
                            type="button"
                            onClick={() => toggleGroup(groupKeys)}
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0b57d0] hover:underline whitespace-nowrap"
                          >
                            {allSelected ? (
                              <>
                                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Deselect all</span>
                              </>
                            ) : (
                              <>
                                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Select all ({selectedCount}/{groupKeys.length})</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="mt-2.5 space-y-2">
                          {group.items.map((perm) => {
                            const checked = permissions.includes(perm.key);
                            return (
                              <label
                                key={perm.key}
                                className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-white"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(perm.key)}
                                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0b57d0]"
                                />
                                <div className="min-w-0">
                                  <p className="text-[13.5px] font-medium text-[#1f1f1f]">
                                    {perm.label}
                                  </p>
                                  <p className="text-[12px] text-[#5f6368]">{perm.description}</p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {error && <p className="text-[13px] font-medium text-[#b3261e]">{error}</p>}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#eceff3] bg-[#f8fafd] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#eaedf2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-60"
                >
                  {saving ? 'Saving…' : editingAdmin ? 'Save Changes' : 'Create Admin'}
                </button>
              </div>
            </motion.form>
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
                Remove admin "{deleteTarget.name}"?
              </h2>
              <p className="mt-2 text-[13.5px] text-[#5f6368]">
                Username <span className="font-mono">{deleteTarget.username}</span> will no longer be able to sign in.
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
                    onDeleteAdmin(deleteTarget.id);
                    setDeleteTarget(null);
                  }}
                  className="h-9 rounded-full bg-[#b3261e] px-4 text-[13.5px] font-medium text-white hover:bg-[#8c1d18]"
                >
                  Remove
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
