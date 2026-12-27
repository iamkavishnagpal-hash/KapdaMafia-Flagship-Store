'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { OsShell } from '@/components/os-shell';
import { BellaCatAvatar, type BellaMood } from '@/components/bella/BellaCatAvatar';
import {
  Send,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  Terminal,
  Sparkles,
} from 'lucide-react';

interface ToolRun {
  tool: string;
  status: 'EXECUTED' | 'DENIED_RBAC' | 'STAGED_APPROVAL';
  summary: string;
}

interface ChatMsg {
  role: 'user' | 'bella';
  text: string;
  mood?: BellaMood;
  tools?: ToolRun[];
  suggestions?: string[];
  timestamp: string;
}

interface Proposal {
  id: string;
  proposalType: string;
  title: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

export default function BellaChiefPage() {
  const [mood, setMood] = useState<BellaMood>('idle');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'bella',
      text: 'Meow, boss. I am BELLA — your black Persian Chief of Staff. I read your live SQLite ledger, audit stock, stage restock approvals, and never touch real money without your sign-off. What should we check?',
      mood: 'happy',
      suggestions: [
        'Give me my daily briefing',
        'Check low stock',
        'Draft a restock proposal',
        'Check trial balance',
        'Summarize expenses',
      ],
      timestamp: new Date().toISOString(),
    },
  ]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [deciding, setDeciding] = useState<string | null>(null);

  const loadProposals = useCallback(async () => {
    const res = await fetch('/api/business/v1/bella', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setProposals(data.proposals || []);
    }
  }, []);

  useEffect(() => {
    loadProposals();
  }, [loadProposals]);

  const askBella = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || sending) return;
    setSending(true);
    setMood('thinking');
    setInput('');
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: clean, timestamp: new Date().toISOString() },
    ]);

    try {
      const res = await fetch('/api/business/v1/bella', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMood('mischief');
        setMessages((prev) => [
          ...prev,
          { role: 'bella', text: data.error || 'Something hissed inside the engine.', mood: 'mischief', timestamp: new Date().toISOString() },
        ]);
        return;
      }
      setMood(data.mood || 'speaking');
      setMessages((prev) => [
        ...prev,
        {
          role: 'bella',
          text: data.reply,
          mood: data.mood,
          tools: data.tools,
          suggestions: data.suggestions,
          timestamp: data.timestamp || new Date().toISOString(),
        },
      ]);
      await loadProposals();
      setTimeout(() => setMood('idle'), 3500);
    } catch {
      setMood('mischief');
      setMessages((prev) => [
        ...prev,
        { role: 'bella', text: 'Network hiccup talking to local engine.', mood: 'mischief', timestamp: new Date().toISOString() },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleDecision = async (proposalId: string, decision: 'APPROVED' | 'REJECTED') => {
    setDeciding(proposalId);
    try {
      const res = await fetch('/api/business/v1/bella', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DECIDE', proposalId, decision }),
      });
      if (res.ok) {
        setMood(decision === 'APPROVED' ? 'happy' : 'mischief');
        await loadProposals();
      }
    } finally {
      setDeciding(null);
    }
  };

  const moodLabel: Record<BellaMood, string> = {
    idle: 'Relaxed & Watching',
    listening: 'Ears Perk — Listening',
    thinking: 'Narrowed Eyes — Analyzing',
    speaking: 'Briefing Boss',
    working: 'Running Typed Tool',
    happy: 'Purring — Balanced',
    mischief: 'Naughty Boss Mode',
  };

  return (
    <OsShell
      title="BELLA — Chief of Staff"
      subtitle="Expressive black Persian AI intelligence with ACL-scoped typed tools, audit logging, and owner approval control."
      actions={
        <div className="flex items-center gap-2">
          <span className="os-pill os-pill-sage text-[10px] whitespace-nowrap shrink-0">
            <ShieldCheck className="w-3 h-3 shrink-0" />
            LOCAL ENGINE • ZERO CLOUD LLM
          </span>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl mx-auto">
        {/* Left: Interactive BELLA Character & Approval Desk */}
        <div className="lg:col-span-4 space-y-5">
          <div className="os-hardware-card">
            <div className="os-hardware-inner p-6 flex flex-col items-center text-center space-y-3">
              <BellaCatAvatar mood={mood} size="xl" />
              <div>
                <h2 className="text-base font-bold text-[#1B221E]">BELLA</h2>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#5A7360] mt-0.5">
                  {moodLabel[mood]}
                </p>
              </div>
              <p className="text-xs text-[#525E57] leading-relaxed max-w-xs">
                Click BELLA to poke the boss. All business commands execute through audited, role-scoped server tools inside your active workspace.
              </p>
              <div className="grid grid-cols-2 gap-2 w-full pt-2">
                {(['happy', 'thinking', 'listening', 'mischief'] as BellaMood[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`os-btn-secondary text-[11px] py-1.5 capitalize ${
                      mood === m ? 'border-[#5A7360]' : ''
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="os-panel p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#EFECE5] pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1B221E]">
                Owner Approval Desk
              </span>
              <span className="os-pill os-pill-neutral text-[10px]">
                {proposals.filter((p) => p.status === 'PENDING').length} pending
              </span>
            </div>

            {proposals.length === 0 ? (
              <p className="text-xs text-[#839188] py-3">
                No staged proposals yet. Ask BELLA to &ldquo;Draft a restock proposal&rdquo;.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto">
                {proposals.map((p) => (
                  <div key={p.id} className="p-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#1B221E] leading-snug">{p.title}</span>
                      <span
                        className={`os-pill text-[9px] shrink-0 ${
                          p.status === 'APPROVED'
                            ? 'os-pill-success'
                            : p.status === 'REJECTED'
                            ? 'os-pill-danger'
                            : 'os-pill-warning'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[#839188]">{p.id}</div>
                    {p.status === 'PENDING' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          disabled={deciding === p.id}
                          onClick={() => handleDecision(p.id, 'APPROVED')}
                          className="os-btn-primary text-[11px] py-1 flex-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          disabled={deciding === p.id}
                          onClick={() => handleDecision(p.id, 'REJECTED')}
                          className="os-btn-secondary text-[11px] py-1 flex-1"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Governed Command Thread */}
        <div className="lg:col-span-8 os-hardware-card flex flex-col min-h-[580px]">
          <div className="os-hardware-inner p-4 flex flex-col h-full justify-between space-y-4">
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 max-h-[470px]">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'bella' && (
                    <BellaCatAvatar mood={m.mood || 'idle'} size="sm" interactive={false} className="shrink-0 mt-0.5" />
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed space-y-2.5 ${
                      m.role === 'user'
                        ? 'bg-[#171E1A] text-white border border-[#2C3932]'
                        : 'bg-[#FAF9F5] text-[#1B221E] border border-[#E5E2DA]'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.tools && m.tools.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[#E5E2DA]/60">
                        {m.tools.map((t, i) => (
                          <div key={i} className="flex items-center gap-2 font-mono text-[10px]">
                            <Terminal className="w-3 h-3 text-[#5A7360] shrink-0" />
                            <span className="font-bold">{t.tool}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] ${
                                t.status === 'EXECUTED'
                                  ? 'bg-[#ECF7F0] text-[#266842]'
                                  : t.status === 'STAGED_APPROVAL'
                                  ? 'bg-[#FFF9EB] text-[#9E6B00]'
                                  : 'bg-[#FDF2F2] text-[#B44646]'
                              }`}
                            >
                              {t.status}
                            </span>
                            <span className="text-[#839188] truncate">{t.summary}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {m.suggestions && m.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => askBella(s)}
                            className="text-[10.5px] px-2.5 py-1 rounded-full bg-white border border-[#E5E2DA] text-[#1B221E] hover:border-[#5A7360] transition-colors flex items-center gap-1"
                          >
                            <Sparkles className="w-2.5 h-2.5 text-[#5A7360]" />
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askBella(input);
              }}
              className="flex items-center gap-2 border-t border-[#EFECE5] pt-3"
            >
              <input
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (!sending && e.target.value.length > 0) setMood('listening');
                  else if (!sending) setMood('idle');
                }}
                placeholder="Ask BELLA for daily briefing, low stock, GST balance, or restock draft..."
                className="flex-1 h-11 px-3.5 text-xs bg-[#FAF9F5] border border-[#E5E2DA] rounded-xl focus:outline-none focus:border-[#5A7360] text-[#1B221E]"
              />
              <button type="submit" disabled={sending || !input.trim()} className="os-btn-primary h-11 px-4">
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </OsShell>
  );
}
