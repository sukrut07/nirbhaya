import type { ReactNode } from 'react';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { PublicLayout } from '@/layouts/PublicLayout';

export function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  return (
    <PublicLayout>
      <div className="mx-auto grid max-w-6xl items-stretch gap-5 px-4 py-10 md:grid-cols-2 md:px-8 md:py-16">
        <motion.section aria-labelledby="auth-title"
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.3 }}
          className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-7 sm:p-9">
          <h1 id="auth-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{description}</p>
          <div className="mt-6 space-y-4">{children}</div>
          <nav aria-label="Account resources" className="mt-7 flex flex-wrap gap-4 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
            <Link to="/resources" className="underline underline-offset-4">Privacy and consent</Link>
            <Link to="/dashboard/help" className="underline underline-offset-4">Help</Link>
          </nav>
        </motion.section>
        <aside className="relative hidden min-h-[430px] overflow-hidden rounded-3xl bg-[var(--surface-accent)] md:block">
          <img src="/pune-walk.webp" alt="" className="absolute inset-0 h-full w-full object-cover" width={960} height={1200} />
          <div className="absolute inset-x-4 bottom-4 rounded-3xl bg-[var(--surface)] p-5 lg:inset-x-6 lg:bottom-6">
            <ShieldCheck size={24} className="text-[var(--secondary)]" aria-hidden="true" />
            <h2 className="mt-2 text-xl font-semibold">Your journey, your choices.</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Choose who sees your check-ins and explore the reporting workflow with sample data.</p>
            <Link to="/demo" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary)]">
              Explore the sandbox <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>
    </PublicLayout>
  );
}

export function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.31 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.16a11 11 0 0 0 0 9.86z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}
