'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { OsShell } from '@/components/os-shell';
import { HardDriveDownload, Building2, CheckCircle2, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';

interface BackupManifest {
  fileName: string;
  createdAt: string;
  sizeBytes: number;
  sha256: string;
  counts: Record<string, number>;
}

export default function SettingsPage() {
  const [backups, setBackups] = useState<BackupManifest[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [bizName, setBizName] = useState('');
  const [bizPack, setBizPack] = useState<'retail' | 'coffee_qsr' | 'services'>('coffee_qsr');
  const [bizCity, setBizCity] = useState('Faridabad');
  const [bizGstin, setBizGstin] = useState('');
  const [creatingBiz, setCreatingBiz] = useState(false);

  const loadBackups = useCallback(async () => {
    setLoadingBackups(true);
    try {
      const res = await fetch('/api/business/v1/backups', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setBackups(data.backups || []);
      }
    } finally {
      setLoadingBackups(false);
    }
  }, []);

  useEffect(() => {
    loadBackups();
  }, [loadBackups]);

  const handleBackup = async () => {
    setCreatingBackup(true);
    setStatus(null);
    try {
      const res = await fetch('/api/business/v1/backups', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'err', text: data.error || 'Backup failed' });
        return;
      }
      setStatus({
        type: 'ok',
        text: `Verified backup created: ${data.manifest.fileName} (SHA-256 ${data.manifest.sha256.slice(0, 12)}...)`,
      });
      await loadBackups();
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleCreateBiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBiz(true);
    setStatus(null);
    try {
      const res = await fetch('/api/business/v1/businesses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: bizName,
          industryPack: bizPack,
          city: bizCity,
          gstin: bizGstin || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'err', text: data.error || 'Failed to create business' });
        return;
      }
      setStatus({
        type: 'ok',
        text: `Created isolated workspace "${bizName}". Switch to it from the header menu.`,
      });
      setBizName('');
      setBizGstin('');
    } finally {
      setCreatingBiz(false);
    }
  };

  return (
    <OsShell
      title="System Control, Backups & Workspaces"
      subtitle="Owner-controlled SHA-256 verified SQLite snapshots and multi-business workspace onboarding."
    >
      <div className="space-y-6 max-w-5xl mx-auto">
        {status && (
          <div
            className={`flex items-center gap-2 p-3 rounded-lg text-xs border ${
              status.type === 'ok'
                ? 'bg-[#ECF7F0] border-[#BEE3CD] text-[#266842]'
                : 'bg-[#FDF2F2] border-[#F6CECE] text-[#B44646]'
            }`}
          >
            {status.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{status.text}</span>
          </div>
        )}

        {/* Verified Backup & Restore */}
        <section className="os-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE5] pb-3">
            <div className="flex items-center gap-2">
              <HardDriveDownload className="w-4 h-4 text-[#5A7360]" />
              <div>
                <h3 className="text-sm font-bold text-[#1B221E]">Verified Local Backups</h3>
                <p className="text-[11px] text-[#525E57]">
                  Uses atomic <code className="font-mono">VACUUM INTO</code> snapshot + automatic GL balance &amp; SHA-256 verification.
                </p>
              </div>
            </div>
            <button onClick={handleBackup} disabled={creatingBackup} className="os-btn-primary text-xs">
              {creatingBackup ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating Snapshot...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#7BD499]" />
                  <span>Create Verified Backup</span>
                </>
              )}
            </button>
          </div>

          {loadingBackups ? (
            <div className="py-6 text-xs font-mono text-[#839188]">Loading backup manifests...</div>
          ) : backups.length === 0 ? (
            <div className="p-6 text-center rounded-lg bg-[#FAF9F5] border border-dashed border-[#D2CEBF] text-xs text-[#839188]">
              No backups created yet. Click &ldquo;Create Verified Backup&rdquo; to generate your first snapshot.
            </div>
          ) : (
            <div className="space-y-2">
              {backups.map((b) => (
                <div key={b.fileName} className="p-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-[#1B221E] truncate">{b.fileName}</div>
                    <div className="font-mono text-[10.5px] text-[#839188] truncate">
                      SHA-256: {b.sha256.slice(0, 24)}... • {(b.sizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="os-pill os-pill-success text-[10px]">
                      {b.counts.sales ?? 0} sales • {b.counts.journals ?? 0} journals
                    </span>
                    <span className="font-mono text-[10px] text-[#839188]">
                      {new Date(b.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Create Multi-Business Workspace */}
        <section className="os-panel p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#EFECE5] pb-3">
            <Building2 className="w-4 h-4 text-[#5A7360]" />
            <div>
              <h3 className="text-sm font-bold text-[#1B221E]">Onboard New Business Workspace</h3>
              <p className="text-[11px] text-[#525E57]">
                Creates an isolated legal entity, default location, and standard double-entry Chart of Accounts.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateBiz} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#525E57] block mb-1">Business Name</label>
              <input
                required
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
                placeholder="e.g. Velvet Bean Roasters"
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
              />
            </div>
            <div>
              <label className="font-bold text-[#525E57] block mb-1">Industry Pack</label>
              <select
                value={bizPack}
                onChange={(e) => setBizPack(e.target.value as typeof bizPack)}
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
              >
                <option value="retail">Retail Apparel &amp; Footwear</option>
                <option value="coffee_qsr">Coffee Shop / Food QSR</option>
                <option value="services">Services Studio</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-[#525E57] block mb-1">City</label>
              <input
                value={bizCity}
                onChange={(e) => setBizCity(e.target.value)}
                className="w-full h-10 px-3 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
              />
            </div>
            <div>
              <label className="font-bold text-[#525E57] block mb-1">GSTIN (optional)</label>
              <input
                value={bizGstin}
                onChange={(e) => setBizGstin(e.target.value)}
                placeholder="06ABCDE1234F1Z5"
                className="w-full h-10 px-3 font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2 pt-1">
              <button type="submit" disabled={creatingBiz} className="os-btn-primary">
                {creatingBiz ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Isolated Workspace'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </OsShell>
  );
}
