import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button, Input } from './Primitives';

export function FloatingInput({
  id,
  label,
  error,
  ...props
}: React.ComponentPropsWithRef<typeof Input> & { id: string; label: string; error?: string }) {
  return (
    <div>
      <div className="floating-field">
        <Input {...props} id={id} placeholder=" " aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
        <label htmlFor={id}>{label}</label>
      </div>
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-[var(--emergency)]">{error}</p>}
    </div>
  );
}

export function ShimmerLink({ className, ...props }: LinkProps) {
  return <Link className={cn('shimmer-link', className)} {...props} />;
}

export function Tooltip({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);

  return (
    <span
      className="control-tooltip"
      onPointerEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setDismissed(true);
      }}
    >
      {children(id)}
      <span id={id} className="control-tooltip-content" role="tooltip" hidden={dismissed}>{label}</span>
    </span>
  );
}

export function ThemeSwitch({ darkMode, onToggle }: { darkMode: boolean; onToggle: () => void }) {
  return (
    <Tooltip label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
      {(id) => (
        <button type="button" role="switch" aria-label="Dark mode" aria-checked={darkMode} aria-describedby={id}
          onClick={onToggle} className="theme-switch">
          <Sun aria-hidden="true" size={14} />
          <Moon aria-hidden="true" size={14} />
        </button>
      )}
    </Tooltip>
  );
}

export function InlineAction({ icon, label, actionText, onAction }: {
  icon: ReactNode;
  label: string;
  actionText: string;
  onAction: () => Promise<string>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function handleAction() {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await onAction());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'The refresh failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold">{icon}{label}</span>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void handleAction()}>
          {busy ? 'Refreshing…' : actionText}
        </Button>
      </div>
      <p role="status" className={cn('text-xs text-[var(--text-muted)]', message && 'mt-2')}>{message}</p>
    </div>
  );
}

export function IconButton({ label, children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Tooltip label={label}>
      {(id) => <Button {...props} className={cn('w-11 px-0', className)} aria-label={label} aria-describedby={id} variant="outline">{children}</Button>}
    </Tooltip>
  );
}
