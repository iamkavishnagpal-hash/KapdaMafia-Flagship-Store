'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck, Lock, ArrowRight, Loader2, AlertCircle } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/os/overview';

  const [email, setEmail] = useState('owner@kapdamafia.local');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/business/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Unable to sign in');
        return;
      }
      router.replace(nextPath.startsWith('/os') ? nextPath : '/os/overview');
    } catch {
      setError('Network error while contacting private OS API');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F4EE] text-[#1B221E] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-[#171E1A] text-[#7BD499] font-mono font-bold text-sm flex items-center justify-center border border-[#2C3932]">
            BE
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#1B221E]">BELLA Business OS</h1>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#525E57]">
              Private Owner &amp; Staff Terminal
            </p>
          </div>
        </div>

        <div className="os-hardware-card">
          <form onSubmit={handleSubmit} className="os-hardware-inner p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#EFECE5]">
              <Lock className="w-4 h-4 text-[#5A7360]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#1B221E]">
                Secure Session Sign-In
              </span>
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF2F2] border border-[#F6CECE] text-[#B44646] text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="bella-email" className="text-[11px] font-bold uppercase tracking-wider text-[#525E57] block">
                Staff Email
              </label>
              <input
                id="bella-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg focus:outline-none focus:border-[#5A7360] text-[#1B221E]"
                placeholder="owner@kapdamafia.local"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bella-password" className="text-[11px] font-bold uppercase tracking-wider text-[#525E57] block">
                Password
              </label>
              <input
                id="bella-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg focus:outline-none focus:border-[#5A7360] text-[#1B221E]"
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="os-btn-primary w-full h-11 text-sm font-semibold"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Enter Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="pt-3 border-t border-[#EFECE5] text-[11px] text-[#525E57] space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-[#1B221E]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#5A7360]" />
                <span>Local Synthetic Demo Credentials</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 font-mono text-[10.5px] bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg p-2.5">
                <div className="flex justify-between">
                  <span className="text-[#839188]">Owner (All Businesses):</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('owner@kapdamafia.local');
                      setPassword('BellaDemo#2026');
                    }}
                    className="text-[#5A7360] font-semibold hover:underline"
                  >
                    Fill Owner
                  </button>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#839188]">Cashier (Kapda Mafia only):</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('cashier@kapdamafia.local');
                      setPassword('BellaDemo#2026');
                    }}
                    className="text-[#5A7360] font-semibold hover:underline"
                  >
                    Fill Cashier
                  </button>
                </div>
              </div>
              <p className="text-[10px] text-[#839188] leading-relaxed">
                Sessions use scrypt password hashing and SHA-256-hashed HTTP-only cookies. Data is stored locally in <code className="font-mono">data/bella_os.db</code>.
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function OsLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F4EE]" />}>
      <LoginForm />
    </Suspense>
  );
}
