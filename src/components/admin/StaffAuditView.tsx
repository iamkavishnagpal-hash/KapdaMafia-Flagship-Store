'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import type { OsAuditLog } from '@/lib/os-db/audit';
import type { OsUser } from '@/lib/os-db/types';

export default function StaffAuditView({ currentUserRole }: { currentUserRole: string }) {
  const [users, setUsers] = useState<OsUser[]>([]);
  const [logs, setLogs] = useState<OsAuditLog[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'cashier' as OsUser['role'] });
  const [err, setErr] = useState('');

  async function loadAll() {
    const [uRes, lRes] = await Promise.all([
      currentUserRole === 'owner' ? fetch('/api/admin/staff', { cache: 'no-store' }) : Promise.resolve(null),
      fetch('/api/admin/audit', { cache: 'no-store' }),
    ]);
    if (uRes?.ok) {
      const uData = await uRes.json();
      setUsers(uData.users || []);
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
    const res = await fetch('/api/admin/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to add staff');
      return;
    }
    setModalOpen(false);
    setForm({ name: '', email: '', password: '', role: 'cashier' });
    await loadAll();
  }

  async function toggleActive(u: OsUser) {
    await fetch('/api/admin/staff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: u.id, active: !u.active }),
    });
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" /> Staff RBAC & Security Audit Logs
          </h2>
          <p className="text-xs text-[#a1a1aa]">
            Role-based access control (Owner / Manager / Cashier) and immutable security audit trail.
          </p>
        </div>
        {currentUserRole === 'owner' && (
          <button
            onClick={() => setModalOpen(true)}
            className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2.5 flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" /> Add Staff Account
          </button>
        )}
      </div>

      {currentUserRole === 'owner' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <div className="p-3 border-b border-[#232329] bg-[#09090b] text-xs font-bold text-white">
            Staff Accounts & Permissions
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-semibold text-white">{u.name}</td>
                  <td className="p-3 text-[#a1a1aa]">{u.email}</td>
                  <td className="p-3 uppercase text-[10px] font-bold text-white">{u.role}</td>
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

      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <div className="p-3 border-b border-[#232329] bg-[#09090b] text-xs font-bold text-white">
          Immutable Security & Operations Audit Log
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] text-[#a1a1aa] uppercase text-[10px]">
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
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as OsUser['role'] })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              <option value="cashier">Cashier (POS & Orders)</option>
              <option value="manager">Manager (Catalog, Inventory, Channels)</option>
              <option value="owner">Owner (Full Control & Settings)</option>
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
