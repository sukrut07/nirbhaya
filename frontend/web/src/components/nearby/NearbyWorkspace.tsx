import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bus, ExternalLink, MapPin, ShieldPlus, TrainFront } from 'lucide-react';
import { BranchedMenu } from '@/components/ui/BranchedMenu';
import { Badge, Card, StatusNotice } from '@/components/ui/Primitives';
import { PuneSafetyMap } from '@/components/maps/LazyPuneSafetyMap';
import { NearbyEvidenceRadar, RouteComparisonRadar } from '@/components/charts/LazyNirbhayaCharts';
import { LocationControl } from './LocationControl';
import { directionsLink, distanceInMeters, mappedPlaces, samplePlaces, type MapCoordinates } from './nearbyData';
import { PUNE_CENTER, type MapPlacePoint } from '@/lib/routeGeometry';
import { NEARBY_COPY, WORKSPACE_COPY } from '@/lib/i18n';
import { nirbhayaApi, isBackendConfigured } from '@/services/api';
import { useAuth } from '@/stores/authStore';
import { useDeviceLocation } from '@/stores/locationStore';

const categories = [
  { id: 'all', label: 'all', icon: MapPin },
  { id: 'metro', label: 'rail', icon: TrainFront },
  { id: 'bus', label: 'bus', icon: Bus },
  { id: 'help', label: 'support', icon: ShieldPlus },
] as const;
const emptyPoints: MapPlacePoint[] = [];
const searchRadius = 5000;

export function NearbyWorkspace({ sample = false, mapHeight = 'h-[380px]', id }: {
  sample?: boolean;
  mapHeight?: string;
  id?: string;
}) {
  const { position } = useDeviceLocation();
  const { locale } = useAuth();
  const labels = NEARBY_COPY[locale];
  const [category, setCategory] = useState('all');
  const latitude = position ? Number(position.coords.latitude.toFixed(3)) : null;
  const longitude = position ? Number(position.coords.longitude.toFixed(3)) : null;
  const center = useMemo<MapCoordinates | null>(() => latitude === null || longitude === null ? null : [latitude, longitude], [latitude, longitude]);
  const current = center ?? PUNE_CENTER;
  const { data, isFetching, isError } = useQuery({
    queryKey: ['local-route-evidence', latitude, longitude],
    gcTime: 0,
    queryFn: () => nirbhayaApi.getNearbyThreatData(current[0], current[1], searchRadius),
    enabled: Boolean(center && !sample && isBackendConfigured),
    staleTime: 120_000,
    retry: false,
  });

  const mapped = useMemo(() => data && !sample ? mappedPlaces(data.amenities) : emptyPoints, [data, sample]);
  const displayed = useMemo(() => {
    const points = [...mapped, ...samplePlaces.filter((point) =>
      !mapped.some((other) => other.category === point.category && (other.name === point.name || distanceInMeters([other.lat, other.lng], point) < 150)))];
    return points.map((place) => ({ place, meters: distanceInMeters(current, place) }))
      .filter(({ place, meters }) => meters <= searchRadius && (category === 'all' || place.category === category
        || (category === 'help' && ['police', 'hospital', 'sakhi'].includes(place.category))))
      .sort((a, b) => a.meters - b.meters);
  }, [mapped, current, category]);

  const mapPoints = useMemo(() => displayed.map(({ place }) => place), [displayed]);
  const observations = useMemo(() => data ? [
    { label: 'Lit ways', count: data.amenities.filter((entry) => entry.lit === 'yes').length },
    { label: 'Unlit ways', count: data.amenities.filter((entry) => entry.lit === 'no').length },
    { label: 'Mapped transit', count: mapped.filter((entry) => ['metro', 'bus'].includes(entry.category)).length },
    { label: 'Mapped help', count: mapped.filter((entry) => ['police', 'hospital', 'sakhi'].includes(entry.category)).length },
    { label: 'Civic reports', count: data.hazards.length },
  ] : [], [data, mapped]);

  return (
    <section id={id} className="scroll-mt-24 space-y-4" aria-label={WORKSPACE_COPY[locale].nearby}>
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{WORKSPACE_COPY[locale].nearby}</h2>
          <Badge tone={sample || !center ? 'lavender' : 'sage'}>{sample || !center ? labels.sample : labels.area}</Badge>
        </div>
        <LocationControl />
        <p className="text-xs text-[var(--text-muted)]">
          Distances are straight-line estimates within 5 km. Directions open Google Maps. Map tiles load from OpenStreetMap.
          {sample ? ' The sandbox ranks sample stops on this device.' : ' The nearby evidence API receives rounded coordinates.'}
        </p>
      </Card>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <PuneSafetyMap heightClass={mapHeight} nearbyCenter={center} directoryPoints={mapPoints}
          sampleDirectory={sample || !center} />
        {center && !sample ? (
          <NearbyEvidenceRadar data={observations} loading={isFetching} unavailable={isError || !isBackendConfigured} />
        ) : <RouteComparisonRadar />}
      </div>

      <Card className="grid items-start gap-4 md:grid-cols-[minmax(160px,220px)_minmax(0,1fr)]">
        <BranchedMenu label={labels.category} items={categories.map((item) => ({ ...item, label: labels[item.label] }))} value={category} onSelect={setCategory} />
        <div className="space-y-3">
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="font-semibold">{labels.directory}</h3>
            <a href="https://www.punemetrorail.org/route-map" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold underline">
              {labels.metro} <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
          {displayed.length === 0 && <StatusNotice tone="neutral">
            {labels.empty}
            {!sample && <a className="ml-2 font-semibold underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              category === 'metro' ? 'metro and railway stations near me'
                : category === 'bus' ? 'bus stops near me' : 'emergency services near me'
            )}`} target="_blank" rel="noopener noreferrer">Search nearby in Google Maps</a>}
          </StatusNotice>}
          <ul className="space-y-2">
            {displayed.slice(0, 6).map(({ place, meters }) => (
              <li key={place.id} className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] p-3">
                <p className="text-sm font-semibold">{place.name}</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{(meters / 1000).toFixed(1)} km · {place.detail}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold underline underline-offset-4">
                  {([
                    ['walking', labels.walk], ['driving', labels.road], ['transit', labels.transit],
                  ] as const).map(([mode, label]) => (
                    <a key={mode} href={directionsLink(place, mode, center ? undefined : PUNE_CENTER)} target="_blank" rel="noopener noreferrer"
                      aria-label={`${label} · ${place.name}`}>{label}</a>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </section>
  );
}
