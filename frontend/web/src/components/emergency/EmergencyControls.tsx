import { useId, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, MessageSquare, Phone, ShieldAlert, Users, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, StatusNotice } from '@/components/ui/Primitives';
import { useAuth } from '@/stores/authStore';
import { isBackendConfigured, nirbhayaApi } from '@/services/api';
import { UI_COPY, WORKSPACE_COPY } from '@/lib/i18n';
import type { TrustedContact } from '@/types/api';

const HELPLINE = '181';
const EMERGENCY = '112';

function phoneTarget(value: string) {
  const phone = value.replace(/[\s()-]/g, '');
  return /^\+?[1-9]\d{6,14}$/.test(phone) ? phone : null;
}

export function EmergencyControls({ compact = false, phoneOnly = false, sessionId, onDispatched }: {
  compact?: boolean;
  phoneOnly?: boolean;
  sessionId?: string;
  onDispatched?: (msg: string) => void;
}) {
  const { firebaseUser, locale } = useAuth();
  const [mode, setMode] = useState<'yellow' | 'red' | null>(null);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const draftId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const copy = WORKSPACE_COPY[locale];
  const safety = UI_COPY[locale];

  const { data: contacts = [], isFetching, isError } = useQuery({
    queryKey: ['contacts-preview', firebaseUser?.uid],
    queryFn: nirbhayaApi.listContacts,
    enabled: Boolean(mode && firebaseUser && isBackendConfigured),
  });
  const eligible = contacts.filter((c) => c.verificationState === 'verified' && c.canReceiveSOS && phoneTarget(c.phoneNumber));
  const primary = eligible.filter((c) => c.isPrimaryEmergencyContact && c.relationship === 'family');
  const personal = eligible.filter((c) => !primary.some(({ id }) => id === c.id));
  const tone = mode === 'yellow' ? 'amber' : 'emergency';

  function select(next: 'yellow' | 'red', trigger: HTMLButtonElement) {
    const message = locale === 'mr' ? 'कृपया माझ्याशी संपर्क साधा.' : locale === 'hi' ? 'कृपया मुझसे संपर्क करें।' : 'Please check in with me when you can.';
    triggerRef.current = trigger;
    setDraft(message);
    setFeedback('');
    setMode(next);
  }

  function contactOptions(group: TrustedContact[]) {
    if (isFetching) return <p role="status" className="text-sm">Loading trusted contacts…</p>;
    if (isError) return <p role="status" className="text-sm">Trusted contacts could not be loaded.</p>;
    if (!group.length) {
      return <Link to={firebaseUser ? '/dashboard/safety-circles' : '/login'} onClick={() => setMode(null)} className="inline-flex min-h-10 items-center text-sm font-semibold underline">
        {firebaseUser ? 'Manage verified contacts' : copy.signIn}
      </Link>;
    }
    return <ul className="space-y-2">{group.map((contact) => {
      const phone = phoneTarget(contact.phoneNumber);
      if (!phone) return null;
      const separator = /iPad|iPhone|iPod/.test(navigator.userAgent) ? '&' : '?';
      const target = mode === 'yellow' ? `sms:${phone}${separator}body=${encodeURIComponent(draft)}` : `tel:${phone}`;
      return <li key={contact.id}>
        <a className="safety-recipient" href={target}>{mode === 'yellow' ? copy.message : copy.call} {contact.name}</a>
      </li>;
    })}</ul>;
  }

  async function recordAppAlert() {
    if (!mode || busy || !firebaseUser || phoneOnly) return;
    setBusy(true);
    setFeedback('');
    try {
      const alert = await nirbhayaApi.triggerSos({
        severity: mode === 'yellow' ? 'amber' : 'red',
        triggerSource: 'manual_button',
        idempotencyKey: crypto.randomUUID(),
        ...(sessionId ? { sessionId } : {}),
      });
      const message = `App alert recorded (${alert.id.slice(0, 8)}).`;
      setFeedback(message);
      onDispatched?.(message);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'The app alert failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open={mode !== null} onOpenChange={(open) => { if (!open && !busy) setMode(null); }}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="amber" size={compact ? 'sm' : 'md'} aria-haspopup="dialog" onClick={(event) => select('yellow', event.currentTarget)}>
            <MessageSquare size={15} aria-hidden="true" /> {safety.yellowPing}
        </Button>
        <Button variant="emergency" size={compact ? 'sm' : 'md'} aria-haspopup="dialog" onClick={(event) => select('red', event.currentTarget)}>
          <ShieldAlert size={15} aria-hidden="true" /> {safety.redSos}
        </Button>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay safety-drawer-overlay" />
        <Dialog.Content className="safety-drawer"
          onCloseAutoFocus={(event) => {
            const trigger = triggerRef.current;
            if (trigger) {
              event.preventDefault();
              trigger.focus();
            }
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className={`text-xl font-semibold ${mode === 'yellow' ? 'text-[var(--amber)]' : 'text-[var(--emergency)]'}`}>
                {mode === 'yellow' ? safety.yellowPing : safety.redSos}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[var(--text-muted)]">{mode === 'yellow' ? copy.smsHelp : copy.phoneHelp}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button size="sm" variant="outline" aria-label={copy.close} disabled={busy}><X size={17} /></Button></Dialog.Close>
          </div>
          {mode === 'yellow' && (
            <label htmlFor={draftId} className="block text-sm font-medium">
              {copy.message}
              <textarea id={draftId} className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-2.5"
                rows={2} maxLength={300} value={draft} onChange={(event) => setDraft(event.target.value)} />
            </label>
          )}
          <div className="space-y-2">
            {([[copy.friends, personal], [copy.parents, primary]] as const).map(([name, group]) => (
              <details key={name} className="safety-recipient-group">
                <summary><Users size={16} aria-hidden="true" /> {name} <ChevronDown className="ml-auto" size={16} aria-hidden="true" /></summary>
                <div className="px-3 pb-3">{contactOptions(group)}</div>
              </details>
            ))}
            <details className="safety-recipient-group" open={mode === 'red'}>
              <summary><Phone size={16} aria-hidden="true" /> {copy.womens} <ChevronDown className="ml-auto" size={16} aria-hidden="true" /></summary>
              <div className="px-3 pb-3">
                {mode === 'yellow' && <p className="mb-2 text-sm text-[var(--text-muted)]">181 is a voice helpline.</p>}
                <a className="safety-recipient" href={`tel:${HELPLINE}`}>{copy.call} {HELPLINE}</a>
              </div>
            </details>
          </div>
          {mode === 'red' && <a className="safety-recipient safety-recipient-urgent" href={`tel:${EMERGENCY}`}>{copy.national} · {EMERGENCY}</a>}
          {!phoneOnly && firebaseUser && isBackendConfigured && (
            <details className="safety-recipient-group">
              <summary>App alert history <ChevronDown className="ml-auto" size={16} aria-hidden="true" /></summary>
              <div className="space-y-2 px-3 pb-3">
                <p className="text-xs text-[var(--text-muted)]">Uses your saved app alert settings. The phone actions above open your device apps.</p>
                <Button size="sm" variant={tone} disabled={busy} onClick={() => void recordAppAlert()}>{busy ? 'Recording…' : 'Send app alert'}</Button>
                {feedback && <StatusNotice tone={tone}>{feedback}</StatusNotice>}
              </div>
            </details>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
