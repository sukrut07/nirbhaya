import { LoaderCircle, LocateFixed } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import { WORKSPACE_COPY } from '@/lib/i18n';
import { useAuth } from '@/stores/authStore';
import { useDeviceLocation } from '@/stores/locationStore';

export function LocationControl({ hints = true }: { hints?: boolean }) {
  const { locale } = useAuth();
  const { status, start, stop } = useDeviceLocation();
  const copy = WORKSPACE_COPY[locale];
  const active = status === 'active' || status === 'requesting';
  const feedback = {
    off: '',
    requesting: copy.locationWaiting,
    active: copy.locationOn,
    denied: copy.locationDenied,
    unavailable: copy.locationUnavailable,
  }[status];

  return (
    <div>
      {hints && <p className="mb-2 max-w-xl text-sm text-[var(--text-muted)]">{copy.locationHelp}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={active ? 'outline' : 'secondary'} size="sm" onClick={active ? stop : start}>
          {status === 'requesting' ? <LoaderCircle size={15} className="motion-safe:animate-spin" aria-hidden="true" /> : <LocateFixed size={15} aria-hidden="true" />}
          {active ? copy.stopLocation : copy.enableLocation}
        </Button>
        <span role="status" className="text-sm text-[var(--text-muted)]">{feedback}</span>
      </div>
    </div>
  );
}
