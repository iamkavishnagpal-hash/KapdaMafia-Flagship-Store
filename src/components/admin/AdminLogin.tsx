'use client';

import { useState } from 'react';
import { Lock, ArrowRight } from 'lucide-react';

export default function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('owner@kapdamafia.in');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid credentials');
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f4f4f5] flex items-center justify-center p-4">
      <div className="w-full max-w-md border border-[#232329] bg-[#111114] p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 bg-[#9e1010] text-white flex items-center justify-center">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#a1a1aa]">
              Kapda Mafia × Shoes Mafia
            </p>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Retail & Billing OS
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#a1a1aa] mb-1.5">
              Staff Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#dc2626]"
              placeholder="owner@kapdamafia.in"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[#a1a1aa] mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#dc2626]"
              placeholder="Enter password"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-400 bg-red-950/40 border border-red-900/50 px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 text-white font-semibold text-sm py-3 px-4 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {loading ? 'Signing in…' : 'Open Live OS'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#232329] text-xs text-[#71717a] space-y-1">
          <p className="text-[#a1a1aa] font-medium">Default Credentials (change in Settings):</p>
          <p>Owner: <code className="text-[#e4e4e7]">owner@kapdamafia.in</code> / <code className="text-[#e4e4e7]">admin123</code></p>
          <p>Cashier: <code className="text-[#e4e4e7]">cashier@kapdamafia.in</code> / <code className="text-[#e4e4e7]">pos123</code></p>
        </div>

        <div className="mt-4 text-center">
          <a href="/store/clothing" className="text-xs text-[#a1a1aa] hover:text-white underline">
            ← Back to Live Storefront
          </a>
        </div>
      </div>
    </div>
  );
}
