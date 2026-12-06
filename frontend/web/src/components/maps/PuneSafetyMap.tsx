import React, { Suspense, useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useQuery } from '@tanstack/react-query';
import { MapContainer, Marker, Polyline, Popup, TileLayer, CircleMarker, useMap } from 'react-leaflet';
import { Globe2, Layers, LocateFixed, Navigation, Orbit, Search } from 'lucide-react';
import { Badge, Button, Card, Input, StatusNotice } from '@/components/ui/Primitives';
import { ChunkErrorBoundary, WidgetLoadingFallback } from '@/components/ui/AsyncBoundaries';
import { Hero3DMobilityScene } from '@/components/motion/LazyHero3DMobilityScene';

const GoogleSafetyMap = React.lazy(() =>
  import('@/components/maps/GoogleSafetyMap').then((m) => ({ default: m.GoogleSafetyMap }))
);
import {
  fetchOsrmWalkingRoute,
  PUNE_CENTER,
  PUNE_INFRASTRUCTURE_POINTS,
  PUNE_SAMPLE_ROUTES,
  searchNominatimPune,
  type MapPlacePoint,
} from '@/lib/routeGeometry';
import { isBackendConfigured, nirbhayaApi } from '@/services/api';

type LayerKey = 'police' | 'hospital' | 'sakhi' | 'metro' | 'bus' | 'hazard' | 'event' | 'routes';
type MapEngine = 'osm' | 'gmaps' | 'spatial3d';

const CATEGORY_META: Record<
  MapPlacePoint['category'],
  { label: string; color: string; emoji: string }
> = {
  police: { label: 'Police', color: '#1A0C42', emoji: 'P' },
  hospital: { label: 'Hospitals', color: '#2F7D65', emoji: 'H' },
  sakhi: { label: 'Sakhi 181', color: '#D62F92', emoji: 'S' },
  metro: { label: 'Metro', color: '#6A2CF5', emoji: 'M' },
  bus: { label: 'Bus stops', color: '#B96512', emoji: 'B' },
  hazard: { label: 'Reports', color: '#C62846', emoji: '!' },
  event: { label: 'Events', color: '#D62F92', emoji: 'E' },
};

function createPinIcon(category: MapPlacePoint['category'], count = 1) {
  const meta = CATEGORY_META[category];
  const label = count > 1 ? String(count) : meta.emoji;
  return L.divIcon({
    className: 'nirbhaya-map-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${meta.color};color:#FFFFFF;font-weight:700;font-size:12px;border:2.5px solid #FCF9FD;box-shadow:0 2px 10px rgba(26,12,66,0.32);">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function MapViewportSync({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: false });
  }, [center, map]);
  return null;
}

export function PuneSafetyMap({
  heightClass = 'h-[420px]',
  extraReports = [],
  extraEvents = [],
  compact = false,
  nearbyCenter,
  directoryPoints,
  sampleDirectory = false,
}: {
  heightClass?: string;
  extraReports?: MapPlacePoint[];
  extraEvents?: MapPlacePoint[];
  compact?: boolean;
  nearbyCenter?: [number, number] | null;
  directoryPoints?: MapPlacePoint[];
  sampleDirectory?: boolean;
}) {
  const [engine, setEngine] = useState<MapEngine>('osm');
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    police: true,
    hospital: true,
    sakhi: true,
    metro: true,
    bus: true,
    hazard: true,
    event: true,
    routes: true,
  });
  const [clusterEnabled, setClusterEnabled] = useState(true);
  const [center, setCenter] = useState<[number, number]>(PUNE_CENTER);
  const [userGps, setUserGps] = useState<[number, number] | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const viewport = nearbyCenter === undefined ? center : nearbyCenter ?? PUNE_CENTER;
  const gps = nearbyCenter === undefined ? userGps : nearbyCenter;
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ label: string; lat: number; lng: number }>>([]);
  const [osrmRoute, setOsrmRoute] = useState<Array<[number, number]> | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<MapPlacePoint | null>(null);
  const [searching, setSearching] = useState(false);

  const { data: mapsConfig } = useQuery({
    queryKey: ['maps-config'],
    queryFn: () => nirbhayaApi.getMapsConfig(),
    enabled: isBackendConfigured,
    staleTime: 60_000,
  });

  const allPoints = useMemo(() => {
    if (directoryPoints) return directoryPoints.filter((point) => layers[point.category]);
    const defaults: MapPlacePoint[] = [
      ...PUNE_INFRASTRUCTURE_POINTS,
      {
        id: 'hazard-sample-1',
        name: 'Broken streetlight near JM Road lane',
        category: 'hazard',
        lat: 18.5262,
        lng: 73.845,
        detail: 'Community-confirmed observation · civic case in progress',
      },
      {
        id: 'event-sample-1',
        name: 'Pune Evening Commute Walk Meetup',
        category: 'event',
        lat: 18.5189,
        lng: 73.8404,
        detail: 'Deccan Metro Gate 2 · Community circle meetup',
      },
      ...extraReports,
      ...extraEvents,
    ];
    return defaults.filter((pt) => layers[pt.category]);
  }, [directoryPoints, extraEvents, extraReports, layers]);

  const clusteredPoints = useMemo(() => {
    if (!clusterEnabled) return allPoints.map((p) => ({ point: p, count: 1 }));
    const buckets = new Map<string, MapPlacePoint[]>();
    for (const pt of allPoints) {
      // Group close coordinates across categories at ~1.2km grid so 30x30 map pins never occlude each other's touch targets.
      const key = `${Math.round(pt.lat * 85)}_${Math.round(pt.lng * 85)}`;
      const existing = buckets.get(key) ?? [];
      existing.push(pt);
      buckets.set(key, existing);
    }
    return Array.from(buckets.values()).map((group) => ({
      point: group[0],
      count: group.length,
    }));
  }, [allPoints, clusterEnabled]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable. Showing Shivajinagar, Pune.');
      return;
    }
    setGpsStatus('Requesting authorised device GPS…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserGps(coords);
        setCenter(coords);
        setGpsStatus(`Authorised GPS active (±${Math.round(pos.coords.accuracy)}m). Visible only to you.`);
      },
      () => {
        setGpsStatus('Location permission declined or unavailable; showing Pune pilot map.');
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    const results = await searchNominatimPune(searchQuery);
    setSearchResults(results);
    if (results.length > 0) {
      const dest: [number, number] = [results[0].lat, results[0].lng];
      setCenter(dest);
      const start = userGps ?? PUNE_CENTER;
      const polyline = await fetchOsrmWalkingRoute(start, dest);
      setOsrmRoute(polyline);
    }
    setSearching(false);
  };

  return (
    <Card className="p-4 md:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold">{directoryPoints ? 'Nearby places map' : 'Pune Interactive Safety Map'}</h3>
          {!compact && (
            <p className="text-xs text-[var(--text-muted)]">
              Switch between OpenStreetMap, Google Maps SDK initialization, and interactive 3D corridor view.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Map provider switcher">
          <Button
            size="sm"
            variant={engine === 'osm' ? 'secondary' : 'outline'}
            onClick={() => setEngine('osm')}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>OpenStreetMap</span>
          </Button>
          <Button
            size="sm"
            variant={engine === 'gmaps' ? 'secondary' : 'outline'}
            onClick={() => setEngine('gmaps')}
          >
            <Globe2 className="h-3.5 w-3.5" />
            <span>Google Maps</span>
          </Button>
          <Button
            size="sm"
            variant={engine === 'spatial3d' ? 'secondary' : 'outline'}
            onClick={() => setEngine('spatial3d')}
          >
            <Orbit className="h-3.5 w-3.5" />
            <span>3D Orbit</span>
          </Button>
        </div>
      </div>

      {!compact && engine === 'osm' && nearbyCenter === undefined && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <form onSubmit={handleSearch} className="flex flex-1 flex-wrap gap-2 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Pune destination (e.g., Kothrud, FC Road, Vanaz Metro)"
                  aria-label="Search Pune destination"
                  className="pl-10"
                />
              </div>
              <Button type="submit" variant="primary" size="md" disabled={searching}>
                <Navigation className="h-4 w-4" />
                <span>{searching ? 'Routing…' : 'Search & Route'}</span>
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setClusterEnabled((v) => !v)}>
                {clusterEnabled ? 'Clustering: On' : 'Clustering: Off'}
              </Button>
              <Button variant="plum" size="sm" onClick={handleLocateMe}>
                <LocateFixed className="h-3.5 w-3.5" />
                <span>My GPS</span>
              </Button>
            </div>
          </div>

          {searchResults.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {searchResults.slice(0, 3).map((res) => (
                <button
                  key={res.label}
                  type="button"
                  onClick={async () => {
                    const dest: [number, number] = [res.lat, res.lng];
                    setCenter(dest);
                    const poly = await fetchOsrmWalkingRoute(userGps ?? PUNE_CENTER, dest);
                    setOsrmRoute(poly);
                  }}
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] cursor-pointer truncate max-w-[260px]"
                >
                  {res.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Map layer filters">
            {(Object.keys(CATEGORY_META) as Array<MapPlacePoint['category']>).map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={layers[cat]}
                onClick={() => setLayers((prev) => ({ ...prev, [cat]: !prev[cat] }))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
                  layers[cat]
                    ? 'border-[var(--primary)] bg-[var(--surface-elevated)] text-[var(--text)]'
                    : 'border-[var(--border)] text-[var(--text-muted)] opacity-55'
                }`}
              >
                {CATEGORY_META[cat].label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={layers.routes}
              onClick={() => setLayers((prev) => ({ ...prev, routes: !prev.routes }))}
              className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
                layers.routes
                  ? 'border-[var(--sage)] bg-[#2F7D65]/15 text-[var(--sage)]'
                  : 'border-[var(--border)] text-[var(--text-muted)] opacity-55'
              }`}
            >
              Corridors
            </button>
          </div>
          {gpsStatus && <StatusNotice tone="sage">{gpsStatus}</StatusNotice>}
        </div>
      )}

      {engine === 'gmaps' ? (
        <ChunkErrorBoundary label="Google Maps">
          <Suspense fallback={<WidgetLoadingFallback label="Loading Google Maps…" heightClass={heightClass} />}>
            <GoogleSafetyMap
              points={allPoints}
              center={viewport}
              showSampleRoutes={!directoryPoints || sampleDirectory}
              serverBrowserKey={mapsConfig?.googleMapsBrowserKey}
              serverRoutesConfigured={mapsConfig?.serverRoutesApiConfigured}
              heightClass={heightClass}
            />
          </Suspense>
        </ChunkErrorBoundary>
      ) : engine === 'spatial3d' ? (
        <Hero3DMobilityScene heightClass={heightClass} compact={compact} />
      ) : (
        <div className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] ${heightClass}`}>
          <MapContainer center={viewport} zoom={13} className="h-full w-full" scrollWheelZoom={false}>
            <MapViewportSync center={viewport} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {layers.routes && (!directoryPoints || sampleDirectory) &&
              PUNE_SAMPLE_ROUTES.map((route, idx) => (
                <Polyline
                  key={route.id}
                  positions={route.coordinates}
                  pathOptions={{
                    color: idx === 0 ? '#2F7D65' : '#D62F92',
                    weight: idx === 0 ? 5 : 4,
                    dashArray: idx === 0 ? undefined : '8 6',
                  }}
                >
                  <Popup>
                    <strong>{route.name}</strong>
                    <br />
                    <span>{route.summary}</span>
                  </Popup>
                </Polyline>
              ))}

            {osrmRoute && (
              <Polyline
                positions={osrmRoute}
                pathOptions={{ color: '#6A2CF5', weight: 5, opacity: 0.9 }}
              >
                <Popup>Walking route generated via OSRM + OpenStreetMap</Popup>
              </Polyline>
            )}

            {gps && (
              <CircleMarker
                center={gps}
                radius={9}
                pathOptions={{ color: '#1A0C42', fillColor: '#F655B5', fillOpacity: 0.92 }}
              >
                <Popup>Device location</Popup>
              </CircleMarker>
            )}

            {clusteredPoints.map(({ point, count }) => (
              <Marker
                key={`${point.id}-${count}`}
                position={[point.lat, point.lng]}
                icon={createPinIcon(point.category, count)}
                eventHandlers={{ click: () => setSelectedPoint(point) }}
              >
                <Popup>
                  <div className="space-y-1">
                    <strong>{count > 1 ? `${point.name} (+${count - 1} nearby)` : point.name}</strong>
                    <div className="text-xs">{point.detail}</div>
                    {point.phone && (
                      <a href={`tel:${point.phone}`} className="inline-block text-xs font-semibold text-[#D62F92] underline">
                        Call {point.phone}
                      </a>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      )}

      {selectedPoint && engine === 'osm' && allPoints.some((point) => point.id === selectedPoint.id) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 text-sm">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone="magenta">{CATEGORY_META[selectedPoint.category].label}</Badge>
              <strong className="font-display">{selectedPoint.name}</strong>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">{selectedPoint.detail}</p>
          </div>
          {selectedPoint.phone && (
            <a
              href={`tel:${selectedPoint.phone}`}
              className="rounded-full bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-[var(--on-primary)]"
            >
              Call {selectedPoint.phone}
            </a>
          )}
        </div>
      )}
    </Card>
  );
}
