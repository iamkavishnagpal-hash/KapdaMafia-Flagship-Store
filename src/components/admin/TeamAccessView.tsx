'use client';

import { useState } from 'react';
import { OS_ROLES, type OsRole } from '@/lib/os-db/permissions';
import type { OsUser } from '@/lib/os-db/types';

export default function TeamAccessView({ users, onRefresh }: { users: OsUser[]; onRefresh: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<OsRole>('cashier');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setStatus('');
    try {
      const response = await fetch('/api/admin/team', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password, role }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not create staff account.');
      setName(''); setEmail(''); setPassword('');
      await onRefresh();
      setStatus('Staff account created. Share sign-in details through a private channel.');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Request failed.'); }
    finally { setBusy(false); }
  }

  async function update(id: string, patch: { role?: OsRole; active?: boolean }) {
    setBusy(true); setStatus('');
    try {
      const response = await fetch('/api/admin/team', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...patch }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update staff access.');
      await onRefresh();
      setStatus('Staff access updated. Existing sessions are rechecked on the next request.');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Request failed.'); }
    finally { setBusy(false); }
  }

  return <div className="max-w-5xl space-y-6">
    <div><h2 className="text-2xl font-bold text-white">Team & roles</h2><p className="text-xs text-[#a1a1aa] mt-1">Owner controls staff permissions. Current accounts apply to this entire legacy store workspace; business-specific membership is pending migration.</p></div>
    {status && <p role="status" className="border border-[#3f3f46] bg-[#111114] p-3 text-xs text-white">{status}</p>}
    <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-3 border border-[#232329] bg-[#111114] p-5 text-xs">
      <h3 className="md:col-span-2 text-sm font-bold text-white">Create staff account</h3>
      <label className="space-y-1 text-[#a1a1aa]">Name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="block w-full bg-[#09090b] border border-[#3f3f46] px-3 py-2 text-white" /></label>
      <label className="space-y-1 text-[#a1a1aa]">Email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="block w-full bg-[#09090b] border border-[#3f3f46] px-3 py-2 text-white" /></label>
      <label className="space-y-1 text-[#a1a1aa]">Role<select value={role} onChange={(event) => setRole(event.target.value as OsRole)} className="block w-full bg-[#09090b] border border-[#3f3f46] px-3 py-2 text-white">{OS_ROLES.filter((item) => item !== 'owner').map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select></label>
      <label className="space-y-1 text-[#a1a1aa]">Initial password<input type="password" required minLength={12} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="block w-full bg-[#09090b] border border-[#3f3f46] px-3 py-2 text-white" /></label>
      <button disabled={busy} className="md:col-span-2 w-fit bg-[#dc2626] px-5 py-2.5 text-white font-bold disabled:opacity-50">Create account</button>
    </form>
    <section className="border border-[#232329] bg-[#111114] p-5 text-xs space-y-3"><h3 className="text-sm font-bold text-white">Accounts</h3>
      {users.map((user) => <div key={user.id} className="flex flex-wrap items-center gap-3 border-t border-[#232329] pt-3">
        <div className="min-w-48 flex-1"><strong className="text-white">{user.name}</strong><p className="text-[#a1a1aa]">{user.email}</p></div>
        {user.role === 'owner' ? <span className="text-[#a1a1aa]">Owner</span> : <>
          <select aria-label={`Role for ${user.name}`} disabled={busy} value={user.role} onChange={(event) => update(user.id, { role: event.target.value as OsRole })} className="bg-[#09090b] border border-[#3f3f46] px-2 py-2 text-white">{OS_ROLES.filter((item) => item !== 'owner').map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select>
          <button disabled={busy} onClick={() => update(user.id, { active: !user.active })} className="border border-[#3f3f46] px-3 py-2 text-white disabled:opacity-50">{user.active ? 'Disable' : 'Enable'}</button>
        </>}
      </div>)}
    </section>
  </div>;
}
