import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ShieldCheck } from 'lucide-react';
import { Button, Card } from '@/components/ui/Primitives';
import type { PrototypeWorkspaceState } from '@/types/api';
import { formatTimestamp } from '@/lib/utils';

const journeyActions = [
  ['heartbeat', 'Record heartbeat'],
  ['check_in', 'Check in'],
  ['yellow', 'Yellow Ping'],
  ['red', 'Red SOS'],
  ['expected_shutdown', 'Mark expected offline window'],
  ['simulate_timeout', 'Simulate missed check-in'],
  ['simulate_expiry', 'Simulate session expiry'],
  ['reconnect', 'Reconnect'],
  ['revoke_location', 'Revoke location permission'],
  ['revoke_friend', 'Revoke trusted friend'],
  ['end', 'End journey'],
] as const;

export function SandboxJourney({ state, busy, onStart, onAction }: {
  state: PrototypeWorkspaceState;
  busy: boolean;
  onStart: (consent: { shareWithFriend: boolean; shareRedWithParent: boolean }) => void;
  onAction: (action: string, success: string) => Promise<boolean>;
}) {
  const [shareWithFriend, setShareWithFriend] = useState(false);
  const [shareRedWithParent, setShareRedWithParent] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { actor, journey, actors } = state;
  const pending = journey?.alerts.some((alert) => !alert.acknowledged);

  return (
    <Card id="sandbox-journey" className="scroll-mt-24 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Simulated journey</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Alerts stay in this workspace. Sharing starts off.</p>
      </div>
      {actor === 'resident' && journey?.status !== 'active' && (
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          onStart({ shareWithFriend, shareRedWithParent });
        }}>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={shareWithFriend} onChange={(event) => setShareWithFriend(event.target.checked)} />
            Let my trusted friend receive simulated alerts
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={shareRedWithParent} onChange={(event) => setShareRedWithParent(event.target.checked)} />
            Let my parent receive simulated Red SOS alerts
          </label>
          <Button type="submit" disabled={busy}>Start Journey</Button>
        </form>
      )}
      {journey && (
        <div className="space-y-2 text-sm">
          <p>Journey <strong>{journey.status}</strong>{journey.connectionLost ? ' · Connection lost' : ''}</p>
          {journey.lastLocationAt && <p>Last known timestamp · {formatTimestamp(journey.lastLocationAt)}</p>}
          {journey.checkInDueAt && <p>Check-in due · {formatTimestamp(journey.checkInDueAt)}</p>}
          {journey.expectedOfflineUntil && <p>Expected offline until · {formatTimestamp(journey.expectedOfflineUntil)}</p>}
          {journey.alerts.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">
              {journey.alerts.map((alert, index) => (
                <li key={`${alert.at}-${alert.recipient}-${index}`}>
                  {alert.level === 'red' ? 'Red SOS' : 'Yellow Ping'} · {actors[alert.recipient]} · {alert.acknowledged ? 'Acknowledged' : 'Awaiting acknowledgement'}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {actor === 'resident' && journey?.status === 'active' && (
        <div className="flex flex-wrap gap-2">
          {journeyActions.map(([action, label]) => (
            <Button key={action} size="sm" variant={action === 'red' ? 'emergency' : action === 'yellow' ? 'secondary' : 'outline'}
              disabled={busy || (action === 'yellow' && !journey.shareWithFriend) || (action === 'red' && !journey.shareWithFriend && !journey.shareRedWithParent)}
              onClick={() => void onAction(action, action === 'yellow' ? 'Simulated Yellow Ping recorded.' : action === 'red' ? 'Simulated Red SOS recorded.' : 'Simulated journey updated.')}>
              {label}
            </Button>
          ))}
        </div>
      )}
      {(actor === 'friend' || actor === 'parent') && pending && (
        <Dialog.Root open={confirmOpen} onOpenChange={(open) => { if (!busy) setConfirmOpen(open); }}>
          <Dialog.Trigger asChild><Button disabled={busy}>Acknowledge latest alert</Button></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content className="interaction-dialog">
              <ShieldCheck className="mb-3 text-[var(--secondary)]" aria-hidden="true" />
              <Dialog.Title className="text-xl font-semibold">Confirm receipt</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[var(--text-muted)]">
                Mark the latest simulated alert as received by this sample account.
              </Dialog.Description>
              <div className="mt-5 flex justify-end gap-2">
                <Dialog.Close asChild><Button variant="outline" disabled={busy}>Cancel</Button></Dialog.Close>
                <Button disabled={busy} onClick={async () => {
                  if (await onAction('acknowledge', 'Simulated alert acknowledged.')) setConfirmOpen(false);
                }}>Confirm receipt</Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {!journey && actor !== 'resident' && <p className="text-sm text-[var(--text-muted)]">This account has no visible journey.</p>}
    </Card>
  );
}
