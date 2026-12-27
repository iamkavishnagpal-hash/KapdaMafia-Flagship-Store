'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  LayoutDashboard,
  CreditCard,
  Boxes,
  RotateCcw,
  ShoppingBag,
  BarChart3,
  Users,
  Shirt,
  ShieldAlert,
  Settings,
  Sun,
  Moon,
  Sparkles,
  CornerDownLeft,
} from 'lucide-react';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  hint?: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette({
  open,
  enabledModuleIds,
  onClose,
  theme,
  onToggleTheme,
}: {
  open: boolean;
  enabledModuleIds: string[];
  onClose: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const items: CommandItem[] = [
    { id: 'overview', label: 'Executive Cockpit', group: 'Navigate', hint: 'KPIs & TB', icon: <LayoutDashboard className="w-4 h-4" />, action: () => router.push('/os/overview') },
    { id: 'jarvis', label: 'BELLA Chief of Staff', group: 'Navigate', icon: <Sparkles className="w-4 h-4 text-[#7BD499]" />, action: () => router.push('/os/jarvis') },
    { id: 'pos', label: 'Counter POS Terminal', group: 'Navigate', hint: 'Bill & GST', icon: <CreditCard className="w-4 h-4" />, action: () => router.push('/os/pos') },
    { id: 'inventory', label: 'Inventory & Stock Ledger', group: 'Navigate', hint: 'Stock', icon: <Boxes className="w-4 h-4" />, action: () => router.push('/os/inventory') },
    { id: 'products', label: 'Catalog & Merchandising', group: 'Navigate', hint: 'SKUs', icon: <Shirt className="w-4 h-4" />, action: () => router.push('/os/products') },
    { id: 'orders', label: 'Posted Invoices & Expenses', group: 'Navigate', hint: 'GL 5200', icon: <ShoppingBag className="w-4 h-4" />, action: () => router.push('/os/orders') },
    { id: 'returns', label: 'Returns, Credit Notes & Shifts', group: 'Navigate', hint: 'Close', icon: <RotateCcw className="w-4 h-4" />, action: () => router.push('/os/returns') },
    { id: 'customers', label: 'Customers CRM & Purchase Orders', group: 'Navigate', hint: 'GRN / AP', icon: <Users className="w-4 h-4" />, action: () => router.push('/os/customers') },
    { id: 'analytics', label: 'Daily Close & Trial Balance', group: 'Navigate', hint: 'Dr = Cr', icon: <BarChart3 className="w-4 h-4" />, action: () => router.push('/os/analytics') },
    { id: 'audit', label: 'Security & Audit Logs', group: 'Navigate', hint: 'Events', icon: <ShieldAlert className="w-4 h-4" />, action: () => router.push('/os/audit') },
    { id: 'settings', label: 'Backups & Workspaces', group: 'Navigate', hint: 'SHA-256', icon: <Settings className="w-4 h-4" />, action: () => router.push('/os/settings') },
    {
      id: 'theme',
      label: theme === 'dark' ? 'Switch to Warm Ivory Light Theme' : 'Switch to Deep Obsidian Dark Theme',
      group: 'Preferences',
      hint: 'Theme',
      icon: theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
      action: onToggleTheme,
    },
  ];

  const filtered = items.filter((item) => {
    if (item.group === 'Navigate' && !enabledModuleIds.includes(item.id)) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return item.label.toLowerCase().includes(q) || (item.hint?.toLowerCase().includes(q) ?? false);
  });

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].action();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="BELLA OS Command Palette"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E5E2DA] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#EFECE5]">
          <Search className="w-4 h-4 text-[#839188] shrink-0" />
          <input
            ref={inputRef}
              aria-label="Search BELLA commands"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Jump to workspace, tool, or toggle theme..."
            className="w-full text-sm bg-transparent focus:outline-none text-[#1B221E] placeholder:text-[#839188]"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF9F5] border border-[#E5E2DA] text-[#839188]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#839188]">No matching commands.</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-xs transition-colors ${
                  idx === selectedIndex
                    ? 'bg-[#ECF2ED] text-[#1B221E] font-semibold'
                    : 'text-[#525E57] hover:bg-[#FAF9F5]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className={idx === selectedIndex ? 'text-[#5A7360]' : 'text-[#839188]'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {item.hint && (
                    <span className="text-[10px] font-mono text-[#839188]">{item.hint}</span>
                  )}
                  {idx === selectedIndex && <CornerDownLeft className="w-3.5 h-3.5 text-[#5A7360]" />}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
