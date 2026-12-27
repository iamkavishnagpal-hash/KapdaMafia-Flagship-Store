'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Bot,
  ShoppingBag,
  Shirt,
  Boxes,
  CreditCard,
  Truck,
  RotateCcw,
  Users,
  BarChart3,
  Workflow,
  CheckSquare,
  Network,
  BookOpen,
  ShieldAlert,
  Settings,
  Building2,
  LogOut,
  MapPin,
  Menu,
  X,
  PanelLeftClose,
  PanelLeft,
  ChevronDown,
  Loader2,
  Sun,
  Moon,
  Search,
} from 'lucide-react';
import { OS_MODULES } from '@/lib/bella-os/navigation';
import { hasPermission, type BellaRole } from '@/lib/bella-os/rbac';
import { BellaCatAvatar } from '@/components/bella/BellaCatAvatar';
import { CommandPalette } from '@/components/bella/CommandPalette';

export interface BellaSessionPayload {
  authenticated: boolean;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
  };
  activeBusiness: {
    id: string;
    name: string;
    slug: string;
    industryPack: string;
    isDemo: boolean;
    gstin: string | null;
    locationId: string;
    locationName: string;
  };
  memberships: Array<{
    businessId: string;
    businessName: string;
    businessSlug: string;
    industryPack: string;
    isDemo: boolean;
    role: string;
  }>;
}

const iconMap: Record<string, React.ReactNode> = {
  LayoutDashboard: <LayoutDashboard className="w-4 h-4" />,
  Bot: <Bot className="w-4 h-4 text-[#7BD499]" />,
  ShoppingBag: <ShoppingBag className="w-4 h-4" />,
  Shirt: <Shirt className="w-4 h-4" />,
  Boxes: <Boxes className="w-4 h-4" />,
  CreditCard: <CreditCard className="w-4 h-4" />,
  Truck: <Truck className="w-4 h-4" />,
  RotateCcw: <RotateCcw className="w-4 h-4" />,
  Users: <Users className="w-4 h-4" />,
  BarChart3: <BarChart3 className="w-4 h-4" />,
  Workflow: <Workflow className="w-4 h-4" />,
  CheckSquare: <CheckSquare className="w-4 h-4" />,
  Network: <Network className="w-4 h-4" />,
  BookOpen: <BookOpen className="w-4 h-4" />,
  ShieldAlert: <ShieldAlert className="w-4 h-4" />,
  Settings: <Settings className="w-4 h-4" />,
};

export function OsShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [session, setSession] = useState<BellaSessionPayload | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [bizMenuOpen, setBizMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('bella_os_theme');
      if (saved === 'dark' || saved === 'light') setTheme(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      try {
        window.localStorage.setItem('bella_os_theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch('/api/business/v1/auth/me', { cache: 'no-store' });
      if (res.status === 401) {
        router.replace(`/os/login?next=${encodeURIComponent(pathname || '/os/overview')}`);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as BellaSessionPayload;
        setSession(data);
      }
    } finally {
      setAuthChecked(true);
    }
  }, [pathname, router]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setBizMenuOpen(false);
        setMobileMenuOpen(false);
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSwitchBusiness = async (businessId: string) => {
    if (!session || businessId === session.activeBusiness.id) {
      setBizMenuOpen(false);
      return;
    }
    setSwitching(true);
    try {
      const res = await fetch('/api/business/v1/auth/switch-business', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId }),
      });
      if (res.ok) {
        setBizMenuOpen(false);
        window.location.reload();
      }
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/business/v1/auth/logout', { method: 'POST' });
    router.replace('/os/login');
  };

  if (!authChecked) {
    return (
      <div className="os-theme-root flex min-h-screen items-center justify-center bg-[#F5F4EE]">
        <div className="flex items-center gap-2.5 text-xs font-mono text-[#525E57]">
          <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
          <span>Verifying private OS session...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  const enabledModules = OS_MODULES.filter((mod) => hasPermission(session.user.role as BellaRole, mod.permission));
  const operationsModules = enabledModules.filter((m) => m.category === 'Operations');
  const intelligenceModules = enabledModules.filter((m) => m.category === 'Intelligence');
  const governanceModules = enabledModules.filter((m) => m.category === 'Governance');

  const initials = session.user.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      data-os-theme={theme}
      className="os-theme-root flex min-h-screen bg-[#F5F4EE] text-[#1B221E] overflow-x-hidden transition-colors duration-200"
    >
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 md:hidden"
        />
      )}

      <aside
        className={`
        fixed md:sticky top-0 inset-y-0 left-0 z-50 h-screen bg-[#171E1A] border-r border-[#242E28] flex flex-col shrink-0 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]
        ${sidebarCollapsed ? 'md:w-0 md:opacity-0 md:-translate-x-full overflow-hidden border-none' : 'md:w-[244px] md:opacity-100 md:translate-x-0'}
        ${mobileMenuOpen ? 'w-[264px] translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'}
      `}
      >
        <div className="h-14 px-4 border-b border-[#242E28] flex items-center justify-between">
          <Link href="/os/overview" className="flex items-center gap-2.5 group">
            <BellaCatAvatar mood="idle" size="xs" interactive={false} />
            <div>
              <span className="font-bold text-[13px] tracking-tight block text-white leading-tight group-hover:text-[#7BD499] transition-colors">
                BELLA OS
              </span>
              <span className="text-[8.5px] text-[#88978E] font-mono tracking-[0.18em] block uppercase font-medium">
                {session.activeBusiness.industryPack.replace('_', ' ')}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar (Ctrl+B)"
              title="Collapse sidebar (Ctrl+B)"
              className="hidden md:flex p-1.5 text-[#88978E] hover:text-white rounded hover:bg-[#212B25] transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="md:hidden p-2 text-[#88978E] hover:text-white rounded min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="BELLA OS Navigation">
          {[
            { label: 'Core Operations', items: operationsModules },
            { label: 'Intelligence & AI', items: intelligenceModules },
            { label: 'Governance', items: governanceModules },
          ].filter((section) => section.items.length > 0).map((section) => (
            <div key={section.label}>
              <p className="px-2 mb-1.5 text-[9px] uppercase font-bold tracking-widest text-[#5E7065]">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map((mod) => {
                  const displayTitle = mod.id === 'jarvis' ? 'BELLA Chief' : mod.id === 'analytics' ? 'Reports & GL' : mod.title;
                  const isActive =
                    pathname === mod.href || (mod.href !== '/os' && pathname?.startsWith(mod.href));
                  return (
                    <Link
                      key={mod.id}
                      href={mod.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`
                        flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] transition-all min-h-11 md:min-h-[38px]
                        ${isActive
                          ? 'bg-[#2C3932] text-white font-semibold'
                          : 'text-[#9CB0A4] hover:bg-[#212B25] hover:text-white font-medium'}
                      `}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={isActive ? 'text-[#7BD499]' : 'text-[#6C8074]'}>
                          {iconMap[mod.icon]}
                        </span>
                        <span>{displayTitle}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#242E28] bg-[#121714]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-[#222C26] flex items-center justify-center text-xs font-bold text-white border border-[#303E35] shrink-0">
                {initials}
              </div>
              <div className="overflow-hidden">
                <span className="text-xs font-semibold text-white block truncate leading-tight">
                  {session.user.fullName}
                </span>
                <span className="text-[10px] text-[#7BD499] font-mono uppercase block">
                  {session.user.role}
                </span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 text-[#88978E] hover:text-white hover:bg-[#212B25] rounded-md transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <header className="h-14 bg-[#FFFFFF] border-b border-[#E5E2DA] px-4 md:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            {sidebarCollapsed && (
              <button
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand navigation (Ctrl+B)"
                className="hidden md:flex p-2 text-[#525E57] hover:text-[#1B221E] hover:bg-[#FAF9F5] rounded-lg border border-[#E5E2DA]"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 text-[#525E57] hover:text-[#1B221E] rounded-lg hover:bg-[#FAF9F5] min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Interactive Multi-Business Switcher */}
            <div className="relative">
              <button
                onClick={() => setBizMenuOpen((v) => !v)}
                disabled={switching}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF9F5] hover:bg-[#F0ECE4] border border-[#E5E2DA] text-xs font-semibold text-[#1B221E] transition-colors min-h-[36px]"
              >
                <Building2 className="w-3.5 h-3.5 text-[#5A7360] shrink-0" />
                <span className="truncate max-w-[140px] sm:max-w-[220px]">
                  {session.activeBusiness.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#839188] shrink-0" />
              </button>

              {bizMenuOpen && (
                <div className="absolute left-0 mt-1.5 w-72 bg-white border border-[#E5E2DA] rounded-xl shadow-lg p-1.5 z-50">
                  <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#839188]">
                    Switch Authorized Workspace
                  </div>
                  {session.memberships.map((m) => (
                    <button
                      key={m.businessId}
                      onClick={() => handleSwitchBusiness(m.businessId)}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between ${
                        m.businessId === session.activeBusiness.id
                          ? 'bg-[#ECF2ED] text-[#1B221E] font-semibold'
                          : 'hover:bg-[#FAF9F5] text-[#525E57]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{m.businessName}</div>
                        <div className="text-[10px] font-mono text-[#839188] uppercase">
                          {m.industryPack.replace('_', ' ')} • {m.role}
                        </div>
                      </div>
                      {m.isDemo && (
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#F5F4EE] border border-[#E5E2DA] text-[#525E57]">
                          DEMO
                        </span>
                      )}
                    </button>
                  ))}
                  <div className="border-t border-[#EFECE5] mt-1 pt-1">
                    <Link
                      href="/os/settings"
                      onClick={() => setBizMenuOpen(false)}
                      className="block px-2.5 py-1.5 text-[11px] font-semibold text-[#5A7360] hover:bg-[#FAF9F5] rounded-lg"
                    >
                      + Create business workspace
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-[#525E57] pl-1">
              <MapPin className="w-3.5 h-3.5 text-[#839188]" />
              <span>{session.activeBusiness.locationName}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open command palette (Ctrl+K)"
              className="hidden md:inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-xs text-[#525E57] hover:border-[#5A7360] transition-colors shrink-0 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-[#839188] shrink-0" />
              <span>Command</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-[#E5E2DA] text-[#839188] shrink-0">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Warm Ivory Light' : 'Obsidian Dark'}
              className="p-2 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-[#525E57] hover:text-[#1B221E] min-h-[36px] min-w-[36px] flex items-center justify-center transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#E8B84E]" /> : <Moon className="w-4 h-4" />}
            </button>
            <span
              className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border ${
                session.activeBusiness.isDemo
                  ? 'bg-[#F5F4EE] text-[#48564D] border-[#DDD9CE]'
                  : 'bg-[#ECF7F0] text-[#266842] border-[#BEE3CD]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  session.activeBusiness.isDemo ? 'bg-[#9E6B00]' : 'bg-[#266842]'
                }`}
              />
              {session.activeBusiness.isDemo ? 'LOCAL DB • DEMO' : 'LOCAL DB • LIVE'}
            </span>
            <Link
              href="/os/pos"
              className="os-btn-primary text-xs px-3 py-1.5"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">POS</span>
            </Link>
          </div>
        </header>

        <div className="os-page-banner px-4 md:px-8 py-4 sm:py-5 border-b border-[#E5E2DA] bg-[#FFFFFF]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1B221E]">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-[#525E57] mt-1 leading-relaxed">{subtitle}</p>
              )}
            </div>
            {actions && <div className="flex items-center gap-2 self-start sm:self-auto">{actions}</div>}
          </div>
        </div>

        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
      <CommandPalette
        open={cmdOpen}
        enabledModuleIds={enabledModules.map((mod) => mod.id)}
        onClose={() => setCmdOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
