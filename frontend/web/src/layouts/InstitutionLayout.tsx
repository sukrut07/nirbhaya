import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BarChart3, Building2, ClipboardList, MapPin, ShieldCheck, TrendingUp } from 'lucide-react';
import { NirbhayaWordmark } from '@/components/brand/NirbhayaBrand';
import { Badge, Button, LinkButton, Card, StatusNotice } from '@/components/ui/Primitives';
import { isFirebaseEmulatorMode } from '@/lib/firebase';
import { isBackendConfigured } from '@/services/api';
import { useAuth } from '@/stores/authStore';

const INST_NAV = [
  { to: '/institution/dashboard', label: 'Overview', icon: Building2 },
  { to: '/institution/cases', label: 'Civic Cases', icon: ClipboardList },
  { to: '/institution/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/institution/map', label: 'Infrastructure Map', icon: MapPin },
  { to: '/institution/impact', label: 'Impact & AI Audit', icon: TrendingUp },
];

export function InstitutionLayout({ children }: { children: React.ReactNode }) {
  const { firebaseUser, profile, signInDemoAccount, darkMode, toggleDarkMode } = useAuth();

  return (
    <div className="min-h-dvh flex flex-col text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 md:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="no-underline">
              <NirbhayaWordmark />
            </Link>
            <Badge tone="lavender">Civic &amp; Municipal Console</Badge>
          </div>

          <nav aria-label="Institutional navigation" className="flex flex-wrap items-center gap-2">
            {INST_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      isActive
                        ? 'bg-[var(--plum-cta)] text-[var(--on-plum-cta)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <LinkButton to="/dashboard" variant="outline" size="sm">Consumer App</LinkButton>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 md:px-8">
        {!isBackendConfigured && (
          <StatusNotice tone="amber">
            <strong>Backend Disconnected:</strong> Set <code>VITE_API_BASE_URL</code> to connect live ward cases, municipal telemetry, and case actions. Static charts below show illustrative fallback layout data only.
          </StatusNotice>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#528573]/30 bg-[#528573]/10 px-4 py-3 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#528573] shrink-0" />
            <span>
              <strong>Strict Institutional Isolation:</strong> This portal exposes aggregated civic ward telemetry only. Individual journeys, live locations, private vaults, and personal contacts are structurally blocked.
            </span>
          </div>
          {!firebaseUser && isFirebaseEmulatorMode && (
            <Button variant="sage" size="sm" onClick={() => signInDemoAccount('civic')}>
              Sign in as Civic Steward (Demo)
            </Button>
          )}
        </div>

        {firebaseUser && profile && !profile.roles.includes('civic_agent') && !profile.roles.includes('admin') && (
          <Card tone="elevated">
            <p className="text-sm text-[var(--text-secondary)]">
              You are signed in as <strong>{profile.fullName}</strong> (standard consumer role). Write actions on civic cases require <code>civic_agent</code> or <code>admin</code> role.
              {isFirebaseEmulatorMode && (
                <button
                  type="button"
                  onClick={() => signInDemoAccount('civic')}
                  className="ml-2 font-semibold text-[var(--primary)] underline cursor-pointer"
                >
                  Switch to Demo Civic Steward
                </button>
              )}
            </p>
          </Card>
        )}

        {children}
      </main>
    </div>
  );
}
