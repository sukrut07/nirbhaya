import { MapPin } from 'lucide-react';
import { extractCoords } from '@/lib/utils';
import type { CommunityEvent } from '@/types/api';
import { FloatingInput } from '@/components/ui/InteractionControls';

export function ScheduleDate({ startsAt, endsAt, onStartChange, onEndChange }: {
  startsAt: string;
  endsAt: string;
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
}) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 text-sm font-semibold">Schedule <span className="font-normal text-[var(--text-muted)]">(local time)</span></legend>
      <FloatingInput id="event-start" label="Starts" type="datetime-local" value={startsAt} required onChange={(event) => onStartChange(event.target.value)} />
      <FloatingInput id="event-end" label="Ends" type="datetime-local" value={endsAt} min={startsAt || undefined} required onChange={(event) => onEndChange(event.target.value)} />
    </fieldset>
  );
}

export function ViewOnMap({ locationName, coordinates }: Pick<CommunityEvent, 'locationName' | 'coordinates'>) {
  const point = extractCoords(coordinates);
  const href = point && Number.isFinite(point.lat) && Number.isFinite(point.lng)
    ? `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=17/${point.lat}/${point.lng}`
    : `https://www.openstreetmap.org/search?query=${encodeURIComponent(locationName)}`;
  return (
    <a className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[var(--primary)] underline underline-offset-4"
      href={href} target="_blank" rel="noopener noreferrer" aria-label={`View ${locationName} on OpenStreetMap (opens in a new tab)`}>
      <MapPin size={15} aria-hidden="true" /> View on map
    </a>
  );
}
