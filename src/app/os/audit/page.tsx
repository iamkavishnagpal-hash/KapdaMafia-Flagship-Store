'use client';

import React, { useEffect, useState } from 'react';
import { OsShell } from '@/components/os-shell';
import { ShieldAlert, Loader2, AlertTriangle } from 'lucide-react';

interface AuditEvent {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: Record<string, unknown>;
  actorName: string;
  actorEmail: string;
  createdAt: string;
}

export default function AuditLogPage() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/business/v1/g6/audit', { cache: 'no-store' });
        if (res.status === 403) {
          setError('Your role does not have audit:read permission.');
          return;
        }
        if (res.ok) {
          const d = await res.json();
          setEvents(d.events || []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <OsShell
      title="Security & Audit Logs"
      subtitle="Append-only trail of logins, workspace switches, invoices, stock movements, backups, and BELLA tool runs."
    >
      <div className="max-w-7xl mx-auto">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
            <span>Loading audit log...</span>
          </div>
        ) : error ? (
          <div className="os-panel p-8 text-center space-y-2">
            <AlertTriangle className="w-6 h-6 text-[#9E6B00] mx-auto" />
            <p className="text-sm font-semibold text-[#1B221E]">{error}</p>
          </div>
        ) : (
          <div className="os-panel p-5">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#EFECE5]">
              <ShieldAlert className="w-4 h-4 text-[#5A7360]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#1B221E]">
                {events.length} Verified Events
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="os-data-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Target</th>
                    <th>Details</th>
                    <th className="text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td><span className="os-pill os-pill-sage text-[10px]">{e.action}</span></td>
                      <td>
                        <div className="text-xs font-semibold text-[#1B221E]">{e.actorName}</div>
                        <div className="font-mono text-[10px] text-[#839188]">{e.actorEmail}</div>
                      </td>
                      <td className="font-mono text-[11px] text-[#525E57]">
                        {e.targetType}: {e.targetId.slice(0, 14)}
                      </td>
                      <td className="font-mono text-[10px] text-[#839188] max-w-xs truncate">
                        {JSON.stringify(e.detail)}
                      </td>
                      <td className="text-right font-mono text-[10.5px] text-[#839188]">
                        {new Date(e.createdAt).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </OsShell>
  );
}
