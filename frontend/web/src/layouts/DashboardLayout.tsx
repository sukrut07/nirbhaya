import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  Compass,
  FileText,
  FlaskConical,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Route,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { NirbhayaEmblem } from '@/components/brand/NirbhayaBrand';
import { Badge, Button, LinkButton, Card, StatusNotice } from '@/components/ui/Primitives';
import { DEMO_USERS, isFirebaseEmulatorMode } from '@/lib/firebase';
import { WorkspaceProfile } from '@/components/workspace/WorkspaceProfile';
import { ThemeSwitch, Tooltip } from '@/components/ui/InteractionControls';
import { dashboardLabel, LOCALE_LABELS } from '@/lib/i18n';
import { isBackendConfigured } from '@/services/api';
import { useAuth } from '@/stores/authStore';
import type { SupportedLocale } from '@/types/api';

declare const __NIRBHAYA_COMMIT__: string;

const NAV_GROUPS = [
  {
    label: 'Everyday',
    items: [
      { to: '/dashboard', label: 'Overview', icon: Home, end: true },
      { to: '/dashboard/explore', label: 'Explore Map', icon: MapPin },
      { to: '/dashboard/journeys', label: 'Journeys', icon: Route },
      { to: '/dashboard/commute-pods', label: 'Commute Pods', icon: Compass },
    ],
  },
  {
    label: 'Community & Trust',
    items: [
      { to: '/dashboard/community', label: 'Community Feed', icon: Users },
      { to: '/dashboard/messages', label: 'Messages', icon: MessageSquare },
      { to: '/dashboard/events', label: 'Events', icon: Calendar },
      { to: '/dashboard/trust', label: 'Trust & Vouches', icon: Shield },
      { to: '/dashboard/referrals', label: 'Referrals & QR', icon: QrCode },
      { to: '/dashboard/contributions', label: 'Contributions', icon: Award },
    ],
  },
  {
    label: 'Personal Protection',
    items: [
      { to: '/dashboard/safety-circles', label: 'Safety Circles', icon: Users },
      { to: '/dashboard/emergency', label: 'Emergency SOS', icon: AlertTriangle },
      { to: '/dashboard/device-continuity', label: 'Device Continuity', icon: Activity },
      { to: '/dashboard/voice', label: 'Voice & Gemini AI', icon: Mic },
    ],
  },
  {
    label: 'Civic & Privacy',
    items: [
      { to: '/dashboard/reports', label: 'Civic Reports', icon: FileText },
      { to: '/dashboard/vault', label: 'Private Vault', icon: Lock },
      { to: '/dashboard/help', label: 'Help & 112/181', icon: HelpCircle },
      { to: '/dashboard/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const {
    firebaseUser,
    profile,
    loading,
    sessionNotice,
    clearSessionNotice,
    signInDemoAccount,
    logout,
    darkMode,
    toggleDarkMode,
    locale,
    setLocale,
  } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoErr, setDemoErr] = useState<string | null>(null);

  const handleQuickDemoLogin = async () => {
    setDemoBusy(true);
    setDemoErr(null);
    try {
      await signInDemoAccount('commuter');
    } catch (err) {
      setDemoErr(err instanceof Error ? err.message : 'Unable to connect to local Firebase Auth Emulator.');
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex text-[var(--text)]">
      <a href="#dashboard-main" className="skip-link">
        Skip to workspace
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Consumer workspace sidebar"
        className={`hidden md:sticky md:top-0 md:flex md:h-dvh md:shrink-0 flex-col border-r border-[var(--border)] site-glass-bar transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-68'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-4">
          <Link to="/" className="flex items-center gap-2.5 no-underline overflow-hidden">
            <NirbhayaEmblem size={28} />
            {!collapsed && <span className="font-display text-lg font-bold text-[var(--text)]">nirbhaya.</span>}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={dashboardLabel(group.label, locale)}>
              {!collapsed && (
                <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {dashboardLabel(group.label, locale)}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      aria-label={collapsed ? dashboardLabel(item.label, locale) : undefined} title={collapsed ? dashboardLabel(item.label, locale) : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-medium transition ${
                          isActive
                            ? 'bg-[var(--surface-elevated)] text-[var(--primary)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-soft)]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{dashboardLabel(item.label, locale)}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="border-t border-[var(--border)] pt-3 space-y-1">
            <Link
              to="/institution/dashboard"
              aria-label={collapsed ? "Institutional Portal" : undefined}
              className="flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-soft)]"
            >
              <Building2 className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Institutional Portal</span>}
            </Link>
            <Link
              to="/demo"
              aria-label={collapsed ? "Isolated Sandbox" : undefined}
              className="flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-soft)]"
            >
              <FlaskConical className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Isolated Sandbox</span>}
            </Link>
          </div>
        </nav>

        {!collapsed && (
          <div className="border-t border-[var(--border)] p-4 text-xs text-[var(--text-muted)] space-y-2">
            <div className="flex items-center justify-between">
              <span>Build</span>
              <code>{typeof __NIRBHAYA_COMMIT__ !== 'undefined' ? __NIRBHAYA_COMMIT__ : 'dev'}</code>
            </div>
            {firebaseUser && (
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] site-glass-bar px-4 py-3 backdrop-blur-md md:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-workspace-navigation"
              className="rounded-full border border-[var(--border-strong)] p-2 md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link to="/" className="flex items-center gap-2 md:hidden">
              <NirbhayaEmblem size={24} />
              <span className="font-display font-bold">nirbhaya.</span>
            </Link>
            <div className="hidden sm:flex items-center gap-2">
              <Badge tone="sage">Pune Commuter Space</Badge>
              {profile && <WorkspaceProfile profile={profile} onSignOut={logout} />}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Workspace language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
              className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold"
            >
              {(Object.keys(LOCALE_LABELS) as SupportedLocale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALE_LABELS[code]}
                </option>
              ))}
            </select>
            <ThemeSwitch darkMode={darkMode} onToggle={toggleDarkMode} />
          </div>
        </header>

        {mobileNavOpen && (
          <nav id="mobile-workspace-navigation" aria-label="Workspace navigation" className="border-b border-[var(--border)] bg-[var(--surface)] p-4 md:hidden">
            {profile && <WorkspaceProfile profile={profile} onSignOut={logout} />}
            <div className="grid grid-cols-2 gap-2">
              {NAV_GROUPS.flatMap((g) => g.items).map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {dashboardLabel(item.label, locale)}
                </NavLink>
              ))}
              <Link
                to="/institution/dashboard"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--primary)]"
              >
                Institutional Portal
              </Link>
              <Link
                to="/demo"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--primary)]"
              >
                Sandbox (/demo)
              </Link>
            </div>
          </nav>
        )}

        <main id="dashboard-main" className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {!isBackendConfigured && (
            <StatusNotice tone="amber">
              <strong>Standalone Frontend Mode:</strong> No NIRBHAYA backend API URL (<code>VITE_API_BASE_URL</code>) is configured. Interactive maps, charts, helplines (112 / 181), and client previews work locally, while live authentication profiles, journeys, SOS dispatch, and civic persistence require a running backend.
            </StatusNotice>
          )}

          {sessionNotice && (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#A93749]/40 bg-[#A93749]/10 px-4 py-3 text-sm">
              <span>{sessionNotice}</span>
              <Button variant="outline" size="sm" onClick={clearSessionNotice}>
                Dismiss
              </Button>
            </div>
          )}

          {!loading && !firebaseUser && (
            <Card tone="elevated" className="border-[var(--primary)]/30">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Badge tone="magenta">Authentication Required for Personal Persistence</Badge>
                  <h2 className="mt-2 font-display text-lg font-bold">
                    Sign in to save journeys, circles, community votes, and private vault notes
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Protected endpoints enforce Firebase Auth tokens and Firestore Security Rules.
                    {isFirebaseEmulatorMode && ` Local demo user: ${DEMO_USERS.commuter.label}.`}
                  </p>
                  {demoErr && <p className="mt-2 text-xs font-semibold text-[var(--emergency)]">{demoErr}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {isFirebaseEmulatorMode && (
                    <Button variant="primary" size="sm" disabled={demoBusy} onClick={handleQuickDemoLogin}>
                      {demoBusy ? 'Signing in…' : 'Sign in as Demo Commuter'}
                    </Button>
                  )}
                  <LinkButton to="/login" variant="outline" size="sm">Go to Login</LinkButton>
                  <LinkButton to="/demo" variant="plum" size="sm">Open Isolated Sandbox</LinkButton>
                </div>
              </div>
            </Card>
          )}

          {children}
        </main>
      </div>

      {/* Smartphone Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="workspace-bottom-nav fixed bottom-0 inset-x-0 z-40 flex items-center justify-around border-t border-[var(--border)] site-glass-bar px-2 py-2 backdrop-blur-md md:hidden"
      >
        {[
          { to: '/dashboard', label: 'Home', hint: 'Workspace overview', icon: Home },
          { to: '/dashboard/explore', label: 'Map', hint: 'Explore route conditions', icon: MapPin },
          { to: '/dashboard/community', label: 'Feed', hint: 'Community feed', icon: Users },
          { to: '/dashboard/emergency', label: 'SOS', hint: 'Emergency controls', icon: AlertTriangle },
          { to: '/dashboard/reports', label: 'Reports', hint: 'Civic observations', icon: FileText },
        ].map(({ to, label, hint, icon: Icon }) => (
          <Tooltip key={to} label={hint}>
            {(id) => (
              <NavLink
                to={to}
                end={to === '/dashboard'}
                aria-describedby={id}
                className={({ isActive }) =>
                  `flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                    isActive ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{dashboardLabel(label, locale)}</span>
              </NavLink>
            )}
          </Tooltip>
        ))}
      </nav>
    </div>
  );
}
