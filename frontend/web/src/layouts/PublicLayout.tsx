import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Phone, X } from 'lucide-react';
import { NirbhayaWordmark } from '@/components/brand/NirbhayaBrand';
import { LinkButton } from '@/components/ui/Primitives';
import { ThemeSwitch } from '@/components/ui/InteractionControls';
import { LOCALE_LABELS, WORKSPACE_COPY } from '@/lib/i18n';
import { useAuth } from '@/stores/authStore';
import type { SupportedLocale } from '@/types/api';

declare const __NIRBHAYA_COMMIT__: string;

const PUBLIC_LINKS = [
  { to: '/about', label: 'story' },
  { to: '/features', label: 'features' },
  { to: '/community', label: 'community' },
  { to: '/institutions', label: 'institutions' },
  { to: '/resources', label: 'resources' },
  { to: '/demo', label: 'sandbox' },
] as const;

export function PublicLayout({ children, appearance }: { children: React.ReactNode; appearance?: 'travel' }) {
  const { firebaseUser, darkMode, toggleDarkMode, locale, setLocale } = useAuth();
  const copy = WORKSPACE_COPY[locale];
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className={`min-h-dvh flex flex-col text-[var(--text)] ${appearance === 'travel' ? 'travel-page' : ''}`}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-[var(--border)] site-glass-bar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 md:px-8">
          <Link to="/" className="shrink-0 no-underline" aria-label="Nirbhaya home">
            <NirbhayaWordmark />
          </Link>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {PUBLIC_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `transition hover:text-[var(--primary)] ${
                    isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--text-secondary)]'
                  }`
                }
              >
                {copy[item.label]}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <select
              aria-label={copy.language}
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
              className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)]"
            >
              {(Object.keys(LOCALE_LABELS) as SupportedLocale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALE_LABELS[code]}
                </option>
              ))}
            </select>

            <ThemeSwitch darkMode={darkMode} onToggle={toggleDarkMode} />

            {firebaseUser ? (
              <LinkButton to="/dashboard" variant="plum" size="sm">{copy.dashboard}</LinkButton>
            ) : (
              <>
                <LinkButton to="/login" variant="outline" size="sm">{copy.signIn}</LinkButton>
                <LinkButton to="/register" variant="primary" size="sm">{copy.register}</LinkButton>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeSwitch darkMode={darkMode} onToggle={toggleDarkMode} />
            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              aria-expanded={mobileMenu}
              aria-label="Toggle menu"
              className="rounded-full border border-[var(--border-strong)] p-2 text-[var(--text)]"
            >
              {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 lg:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-3 text-sm font-medium">
              {PUBLIC_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenu(false)}
                  className="py-1 text-[var(--text)]"
                >
                  {copy[item.label]}
                </Link>
              ))}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border)]">
                {firebaseUser ? (
                  <LinkButton to="/dashboard" onClick={() => setMobileMenu(false)} variant="plum" size="sm">{copy.dashboard}</LinkButton>
                ) : (
                  <>
                    <LinkButton to="/login" onClick={() => setMobileMenu(false)} variant="outline" size="sm">{copy.signIn}</LinkButton>
                    <LinkButton to="/register" onClick={() => setMobileMenu(false)} variant="primary" size="sm">{copy.register}</LinkButton>
                  </>
                )}
                <select aria-label={copy.language} value={locale} onChange={(event) => setLocale(event.target.value as SupportedLocale)}
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)]">
                  {(Object.keys(LOCALE_LABELS) as SupportedLocale[]).map((code) => (
                    <option key={code} value={code}>{LOCALE_LABELS[code]}</option>
                  ))}
                </select>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface-soft)]">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3">
              <NirbhayaWordmark />
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Women Backing Women. Community-led mobility, consent-based circles, and accountable civic follow-through.
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Build ref: <code>{typeof __NIRBHAYA_COMMIT__ !== 'undefined' ? __NIRBHAYA_COMMIT__ : 'dev'}</code>
              </p>
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">Platform</h3>
              <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
                <li><Link to="/features">Features</Link></li>
                <li><Link to="/community/about">Community showcase</Link></li>
                <li><Link to="/dashboard">Consumer dashboard</Link></li>
                <li><Link to="/institution/dashboard">Institutional portal</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">Transparency</h3>
              <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
                <li><Link to="/demo">Interactive sandbox (/demo)</Link></li>
                <li><Link to="/evaluation">Evaluation &amp; SafetyBench</Link></li>
                <li><Link to="/docs">Documentation portal (/docs)</Link></li>
                <li><Link to="/roadmap">Product roadmap</Link></li>
                <li><a href="/evidence-summary.md">Evaluation brief</a></li>
                <li><a href="/llms.txt">AI index (llms.txt)</a></li>
                <li><a href="/robot.md">Crawler guide (robot.md)</a></li>
                <li><a href="/ai.txt">AI crawler policy (ai.txt)</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--emergency)]">Emergency Resources (India)</h3>
              <div className="mt-3 space-y-2 text-xs">
                <a href="tel:112" className="flex items-center gap-2 font-semibold text-[var(--text)] hover:text-[var(--emergency)]">
                  <Phone className="h-3.5 w-3.5 text-[var(--emergency)]" /> National Emergency 112
                </a>
                <a href="tel:181" className="flex items-center gap-2 font-semibold text-[var(--text)] hover:text-[var(--primary)]">
                  <Phone className="h-3.5 w-3.5 text-[var(--primary)]" /> Women Helpline 181 (Sakhi)
                </a>
                <p className="pt-1 text-[11px] text-[var(--text-muted)]">
                  Automated test environments never dispatch real emergency alerts.
                </p>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
