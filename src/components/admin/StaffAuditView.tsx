'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus, Plus, Edit3, Trash2, Check, X } from 'lucide-react';
import type { OsAuditLog } from '@/lib/os-db/audit';
import { PERMISSION_GROUPS } from '@/lib/os-db/permissions';
import type { OsRole, OsUser } from '@/lib/os-db/types';

export default function StaffAuditView({
  currentUserRole,
  roles: initialRoles,
  onRefresh,
}: {
  currentUserRole: string;
  roles: OsRole[];
  onRefresh: () => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'roles' | 'staff' | 'audit'>('roles');
  const [users, setUsers] = useState<OsUser[]>([]);
  const [roles, setRoles] = useState<OsRole[]>(initialRoles);
  const [logs, setLogs] = useState<OsAuditLog[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [roleEditing, setRoleEditing] = useState<Partial<OsRole> | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'cashier' as OsUser['role'],
    role_id: initialRoles[0]?.id || 'role_cashier',
  });
  const [err, setErr] = useState('');

  async function loadAll() {
    const [uRes, rRes, lRes] = await Promise.all([
      currentUserRole === 'owner' ? fetch('/api/admin/staff', { cache: 'no-store' }) : Promise.resolve(null),
      currentUserRole === 'owner' ? fetch('/api/admin/roles', { cache: 'no-store' }) : Promise.resolve(null),
      fetch('/api/admin/audit', { cache: 'no-store' }),
    ]);
    if (uRes?.ok) {
      const uData = await uRes.json();
      setUsers(uData.users || []);
    }
    if (rRes?.ok) {
      const rData = await rRes.json();
      setRoles(rData.roles || []);
    }
    if (lRes.ok) {
      const lData = await lRes.json();
      setLogs(lData.logs || []);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const selectedRole = roles.find((r) => r.id === form.role_id);
    const mappedBaseRole: OsUser['role'] =
      selectedRole?.id === 'role_owner'
        ? 'owner'
        : selectedRole?.id === 'role_manager'
        ? 'manager'
        : 'cashier';

    const res = await fetch('/api/admin/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, role: mappedBaseRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to add staff');
      return;
    }
    setModalOpen(false);
    setForm({ name: '', email: '', password: '', role: 'cashier', role_id: 'role_cashier' });
    await loadAll();
    await onRefresh();
  }

  async function assignStaffRole(userId: string, roleId: string) {
    const mappedBase: OsUser['role'] =
      roleId === 'role_owner' ? 'owner' : roleId === 'role_manager' ? 'manager' : 'cashier';
    await fetch('/api/admin/staff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: userId, role_id: roleId, role: mappedBase }),
    });
    await loadAll();
    await onRefresh();
  }

  async function toggleActive(u: OsUser) {
    await fetch('/api/admin/staff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: u.id, active: !u.active }),
    });
    await loadAll();
  }

  async function saveRole(e: React.FormEvent) {
    e.preventDefault();
    if (!roleEditing?.name) return;
    await fetch('/api/admin/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(roleEditing),
    });
    setRoleEditing(null);
    await loadAll();
    await onRefresh();
  }

  async function deleteCustomRole(id: string) {
    if (!confirm('Delete this custom role?')) return;
    await fetch('/api/admin/roles?id=' + encodeURIComponent(id), { method: 'DELETE' });
    await loadAll();
  }

  function togglePerm(key: string) {
    if (!roleEditing) return;
    const cur = roleEditing.permissions || [];
    setRoleEditing({
      ...roleEditing,
      permissions: cur.includes(key) ? cur.filter((x) => x !== key) : [...cur, key],
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" /> Shopify-Style Roles, Staff & Audit Logs
          </h2>
          <p className="text-xs text-[#a1a1aa]">
            Granular role-based access control (19 permissions), custom staff roles & immutable security audit trail.
          </p>
        </div>
        {currentUserRole === 'owner' && (
          <div className="flex gap-2">
            <button
              onClick={() =>
                setRoleEditing({
                  name: '',
                  description: '',
                  permissions: ['dashboard.view', 'orders.view', 'products.view'],
                })
              }
              className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Create Custom Role
            </button>
            <button
              onClick={() => setModalOpen(true)}
              className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2 flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" /> Add Staff Account
            </button>
          </div>
        )}
      </div>

      <div className="flex gap-2 border-b border-[#232329]">
        {[
          ['roles', `Roles & Permissions (${roles.length})`],
          ['staff', `Staff Accounts (${users.length})`],
          ['audit', `Security Audit Logs (${logs.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setSubTab(k as typeof subTab)}
            className={`px-4 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
              subTab === k ? 'border-[#dc2626] text-white' : 'border-transparent text-[#a1a1aa]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {subTab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <div key={r.id} className="bg-[#111114] border border-[#232329] p-4 space-y-3 text-xs">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">{r.name}</h3>
                  <p className="text-[11px] text-[#a1a1aa] mt-0.5">{r.description}</p>
                </div>
                <div className="flex gap-1.5">
                  {currentUserRole === 'owner' && (
                    <button
                      onClick={() => setRoleEditing(r)}
                      className="p-1.5 border border-[#27272a] text-[#a1a1aa] hover:text-white cursor-pointer"
                      title="Edit permissions"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {!r.is_system && currentUserRole === 'owner' && (
                    <button
                      onClick={() => deleteCustomRole(r.id)}
                      className="p-1.5 border border-[#27272a] text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {r.permissions.map((p) => (
                  <span key={p} className="px-2 py-0.5 bg-[#09090b] border border-[#232329] text-[10px] font-mono text-[#d4d4d8]">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'staff' && currentUserRole === 'owner' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Assigned Shopify Role</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-semibold text-white">{u.name}</td>
                  <td className="p-3 text-[#a1a1aa]">{u.email}</td>
                  <td className="p-3">
                    <select
                      value={u.role_id}
                      onChange={(e) => assignStaffRole(u.id, e.target.value)}
                      className="bg-[#09090b] border border-[#27272a] px-2.5 py-1 text-white text-xs"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <span className={u.active ? 'text-emerald-400' : 'text-red-400'}>
                      {u.active ? 'ACTIVE' : 'DISABLED'}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => toggleActive(u)}
                      className="px-2.5 py-1 border border-[#27272a] text-[10px] text-[#e4e4e7] hover:border-white cursor-pointer"
                    >
                      {u.active ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'audit' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Resource</th>
                <th className="p-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-[#71717a]">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3 text-[#a1a1aa] whitespace-nowrap">
                      {new Date(l.created_at).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-white">
                      {l.actor_email} <span className="text-[10px] text-[#71717a]">({l.actor_role})</span>
                    </td>
                    <td className="p-3 font-mono text-[11px] text-amber-300">{l.action}</td>
                    <td className="p-3 text-[#d4d4d8]">
                      {l.resource} {l.resource_id ? `· ${l.resource_id}` : ''}
                    </td>
                    <td className="p-3 text-[#71717a]">{l.ip_address}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Role Permissions Modal */}
      {roleEditing && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={saveRole} className="w-full max-w-2xl bg-[#111114] border border-[#27272a] p-5 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#232329] pb-2.5">
              <h3 className="text-sm font-bold text-white">
                {roleEditing.id ? `Edit Role: ${roleEditing.name}` : 'Create Custom Shopify Role'}
              </h3>
              <button type="button" onClick={() => setRoleEditing(null)} className="text-[#a1a1aa] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[#a1a1aa] mb-1">Role Name *</label>
                <input
                  required
                  value={roleEditing.name || ''}
                  onChange={(e) => setRoleEditing({ ...roleEditing, name: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Description</label>
                <input
                  value={roleEditing.description || ''}
                  onChange={(e) => setRoleEditing({ ...roleEditing, description: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PERMISSION_GROUPS.map((grp) => (
                <div key={grp.group} className="bg-[#09090b] border border-[#232329] p-3 space-y-2">
                  <p className="font-bold text-white text-[11px] uppercase tracking-wider">{grp.group}</p>
                  {grp.items.map((it) => (
                    <label key={it.key} className="flex items-start gap-2 text-[#d4d4d8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(roleEditing.permissions || []).includes(it.key)}
                        onChange={() => togglePerm(it.key)}
                        className="mt-0.5"
                      />
                      <span>{it.label}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#232329]">
              <button type="button" onClick={() => setRoleEditing(null)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold flex items-center gap-1">
                <Check className="h-3.5 w-3.5" /> Save Role Permissions
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={createUser} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Create Staff Account</h3>
            <input
              required
              placeholder="Full Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              type="email"
              required
              placeholder="Staff Email *"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 chars) *"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <select
              value={form.role_id}
              onChange={(e) => setForm({ ...form, role_id: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            {err && <p className="text-red-400">{err}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Create Staff
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
