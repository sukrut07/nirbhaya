import { ShieldCheck } from 'lucide-react';
import { WORKSPACE_COPY } from '@/lib/i18n';
import { useAuth } from '@/stores/authStore';

export function IdentityVerificationNotice() {
  const { locale } = useAuth();
  const copy = WORKSPACE_COPY[locale];
  return (
    <details className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-3">
      <summary className="flex min-h-8 cursor-pointer items-center gap-2 text-sm font-semibold">
        <ShieldCheck size={16} aria-hidden="true" /> {copy.identity}
      </summary>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{copy.identityPending}</p>
      <a href="https://www.uidai.gov.in/en/aadhaar-online-services" target="_blank" rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-9 items-center text-xs font-semibold text-[var(--secondary)] underline">UIDAI</a>
    </details>
  );
}
