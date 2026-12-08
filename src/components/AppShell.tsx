import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  Settings,
  Shirt,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useStyleSense } from '../context/StyleSenseContext.tsx';
import type { AppSection } from '../types/stylesense.ts';

interface NavItem {
  id: AppSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'wardrobe', label: 'My Wardrobe', icon: Shirt },
  { id: 'generator', label: 'AI Outfit Generator', icon: Sparkles },
  { id: 'chat', label: 'StyleSense AI', icon: MessageSquare },
  { id: 'color-matcher', label: 'Color Matcher', icon: Palette },
  { id: 'planner', label: 'Outfit Planner', icon: Calendar },
  { id: 'packing', label: 'Smart Packing', icon: Compass },
  { id: 'history', label: 'Outfit History', icon: Clock },
  { id: 'analytics', label: 'Wardrobe Analytics', icon: BarChart3 },
  { id: 'profile', label: 'My Style Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AppShellProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  children: ReactNode;
}

export function AppShell({ activeSection, onNavigate, children }: AppShellProps) {
  const {
    profile,
    logout,
    activeReminders,
    weather,
    manualWeather,
    aiConfigured,
    toast,
    clearToast,
    dataError,
  } = useStyleSense();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  const handleNav = (id: AppSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#232120] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-[#E5DDD3] bg-[#FFFFFF] shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#E5DDD3] flex items-center justify-between gap-2">
          {!collapsed && (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="font-display text-xl font-semibold tracking-tight text-[#232120] whitespace-nowrap"
            >
              StyleSense
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-lg text-[#6E5D53] hover:bg-[#F2EDE7] hover:text-[#232120] transition-colors ml-auto"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#232120] text-[#FAF8F5]'
                    : 'text-[#6E5D53] hover:bg-[#F2EDE7] hover:text-[#232120]'
                } ${collapsed ? 'justify-center' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E5DDD3]">
          <button
            type="button"
            onClick={logout}
            title={collapsed ? 'Sign Out' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#6E5D53] hover:bg-[#F2EDE7] hover:text-[#232120] transition-colors whitespace-nowrap ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#232120]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white border-r border-[#E5DDD3] flex flex-col h-full">
            <div className="h-16 px-5 border-b border-[#E5DDD3] flex items-center justify-between">
              <span className="font-display text-xl font-semibold text-[#232120]">StyleSense</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-[#6E5D53] hover:bg-[#F2EDE7]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#232120] text-[#FAF8F5]'
                        : 'text-[#6E5D53] hover:bg-[#F2EDE7] hover:text-[#232120]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#E5DDD3]">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#6E5D53] hover:bg-[#F2EDE7]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 border-b border-[#E5DDD3] bg-[#FAF8F5]/95 backdrop-blur-sm sticky top-0 z-20 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-[#E5DDD3] bg-white text-[#232120]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#8C7F77] hidden sm:block">StyleSense Studio</p>
              <h1 className="font-display text-lg sm:text-xl font-semibold text-[#232120] truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('settings')}
              className="hidden sm:flex items-center gap-2 text-xs text-[#6E5D53] hover:text-[#232120] px-3 py-1.5 rounded-lg border border-[#E5DDD3] bg-white whitespace-nowrap"
            >
              {manualWeather === 'Rainy' ? (
                <CloudRain className="w-3.5 h-3.5 text-[#9E5E64]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#9E5E64]" />
              )}
              <span className="tabular-nums">
                {weather ? `${weather.location.split(',')[0]} · ${weather.temperatureC}°C` : `Weather · ${manualWeather}`}
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="View reminders and notifications"
                className="relative p-2 rounded-lg border border-[#E5DDD3] bg-white text-[#6E5D53] hover:text-[#232120] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {activeReminders.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#9E5E64] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {activeReminders.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#E5DDD3] bg-white shadow-lg p-4 z-40">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold text-[#232120]">Reminders</p>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        handleNav('settings');
                      }}
                      className="text-xs text-[#9E5E64] hover:underline"
                    >
                      Preferences
                    </button>
                  </div>
                  {activeReminders.length === 0 ? (
                    <p className="text-xs text-[#6E5D53] py-2">
                      No upcoming outfit or packing reminders right now.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-64 overflow-y-auto">
                      {activeReminders.map((r) => (
                        <div
                          key={r.id}
                          className="p-2.5 rounded-lg border border-[#E5DDD3] bg-[#FAF8F5] text-xs"
                        >
                          <p className="font-semibold text-[#232120]">{r.title}</p>
                          <p className="text-[#6E5D53] mt-0.5">{r.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleNav('profile')}
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-lg border border-[#E5DDD3] bg-white hover:bg-[#F2EDE7] transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-[#232120] text-[#FAF8F5] text-xs font-semibold flex items-center justify-center">
                {(profile?.fullName?.[0] || 'S').toUpperCase()}
              </div>
              <span className="hidden md:inline text-xs font-medium text-[#232120] max-w-[120px] truncate">
                {profile?.fullName || 'Account'}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {!aiConfigured && (
            <div className="rounded-xl border border-[#D4A359]/40 bg-[#FDF8EF] px-4 py-3 text-xs text-[#704E1D] flex items-center justify-between gap-4">
              <span>
                Gemini AI features require <span className="font-mono">GEMINI_API_KEY</span> in Settings
                &gt; Secrets. All wardrobe, planning, history, and analytics features remain active.
              </span>
            </div>
          )}

          {dataError && (
            <div className="rounded-xl border border-[#B94A48]/30 bg-[#B94A48]/10 px-4 py-3 text-xs text-[#8C2F2D]">
              {dataError}
            </div>
          )}

          {children}
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-[#E5DDD3] bg-[#232120] text-[#FAF8F5] px-4 py-3 shadow-lg flex items-center justify-between gap-4 text-xs">
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Dismiss notification"
            className="text-[#D8CEC2] hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
