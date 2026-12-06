import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, KeyRound, RefreshCw } from 'lucide-react';
import { Badge, Button, Input, StatusNotice } from '@/components/ui/Primitives';
import {
  getConfiguredBrowserGoogleMapsKey,
  initGoogleMaps,
  setSessionGoogleMapsKey,
  type GoogleMapsInitStatus,
} from '@/lib/gmaps';
import { PUNE_CENTER, PUNE_SAMPLE_ROUTES, type MapPlacePoint } from '@/lib/routeGeometry';
import { useAuth } from '@/stores/authStore';

const DARK_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#18112d' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#ded3f8' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f0920' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2b204d' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#120b24' }] },
];

export function GoogleSafetyMap({
  points,
  center = PUNE_CENTER,
  showSampleRoutes = true,
  serverBrowserKey,
  serverRoutesConfigured,
  heightClass = 'h-[420px]',
}: {
  points: MapPlacePoint[];
  center?: [number, number];
  showSampleRoutes?: boolean;
  serverBrowserKey?: string | null;
  serverRoutesConfigured?: boolean;
  heightClass?: string;
}) {
  const { darkMode } = useAuth();
  const mapRef = useRef<HTMLDivElement>(null);
  const gmapInstance = useRef<any>(null);
  const [status, setStatus] = useState<GoogleMapsInitStatus>('unconfigured');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [keyInput, setKeyInput] = useState<string>('');
  const [overrideKey, setOverrideKey] = useState<string | null | undefined>(undefined);
  const activeKey = overrideKey !== undefined ? overrideKey : (serverBrowserKey || getConfiguredBrowserGoogleMapsKey());
  const displayStatus: GoogleMapsInitStatus = !activeKey ? 'unconfigured' : status;

  useEffect(() => {
    if (!activeKey) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        setStatus('initializing');
        setStatusMsg('Initializing Google Maps…');
      }
    });

    initGoogleMaps(activeKey)
      .then((gmaps) => {
        if (cancelled || !mapRef.current) return;
        const map = new gmaps.Map(mapRef.current, {
          center: { lat: center[0], lng: center[1] },
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          styles: darkMode ? DARK_MAP_STYLES : undefined,
        });
        gmapInstance.current = map;

        const infoWindow = new gmaps.InfoWindow();
        for (const pt of points) {
          const marker = new gmaps.Marker({
            position: { lat: pt.lat, lng: pt.lng },
            map,
            title: pt.name,
          });
          marker.addListener('click', () => {
            const box = document.createElement('div');
            box.style.fontFamily = 'Manrope,sans-serif';
            box.style.color = '#1A0C42';
            box.style.maxWidth = '220px';
            const titleEl = document.createElement('strong');
            titleEl.textContent = pt.name;
            const detailEl = document.createElement('div');
            detailEl.style.fontSize = '12px';
            detailEl.style.marginTop = '4px';
            detailEl.textContent = pt.detail;
            box.appendChild(titleEl);
            box.appendChild(detailEl);
            infoWindow.setContent(box);
            infoWindow.open(map, marker);
          });
        }

        const routes = showSampleRoutes ? PUNE_SAMPLE_ROUTES : [];
        routes.forEach((route, idx) => {
          new gmaps.Polyline({
            path: route.coordinates.map(([lat, lng]) => ({ lat, lng })),
            geodesic: true,
            strokeColor: idx === 0 ? '#2F7D65' : '#D62F92',
            strokeOpacity: 0.85,
            strokeWeight: 4,
            map,
          });
        });

        setStatus('ready');
        setStatusMsg('Google Maps loaded for the selected area.');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setStatusMsg(err instanceof Error ? err.message : 'Google Maps initialization failed.');
      });

    return () => {
      cancelled = true;
    };
  }, [activeKey, center, darkMode, points, showSampleRoutes]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge
            tone={
              displayStatus === 'ready'
                ? 'sage'
                : displayStatus === 'error'
                  ? 'emergency'
                  : displayStatus === 'initializing'
                    ? 'lavender'
                    : 'amber'
            }
          >
            {displayStatus === 'ready'
              ? 'Google Maps SDK: Initialized'
              : displayStatus === 'initializing'
                ? 'Google Maps SDK: Initializing…'
                : displayStatus === 'error'
                  ? 'Google Maps SDK: Error'
                  : 'Google Maps SDK: Key Required'}
          </Badge>
          <span className="text-[var(--text-muted)]">
            Backend Routes API v2: {serverRoutesConfigured ? 'Configured' : 'Offline Fallback Engine'}
          </span>
        </div>
        {activeKey && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSessionGoogleMapsKey(null);
              setOverrideKey(null);
              setStatus('unconfigured');
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Reset Key
          </Button>
        )}
      </div>

      {displayStatus === 'ready' && (
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sage)]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {displayStatus === 'error' && <StatusNotice tone="emergency">{statusMsg}</StatusNotice>}

      {displayStatus === 'unconfigured' ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-5 space-y-4">
          <div className="space-y-1">
            <h4 className="font-display text-base font-bold">Initialize Google Maps JavaScript SDK</h4>
            <p className="text-xs text-[var(--text-muted)]">
              Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>frontend/web/.env.local</code> (or <code>GOOGLE_MAPS_BROWSER_KEY</code> on the server), or initialize a browser-restricted session key below. OpenStreetMap/Leaflet remains available without any key.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!keyInput.trim()) return;
              setSessionGoogleMapsKey(keyInput);
              setOverrideKey(keyInput.trim());
            }}
            className="flex flex-wrap gap-2"
          >
            <Input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Paste HTTP-referrer-restricted browser Maps key (AIza…)"
              aria-label="Browser Google Maps API Key"
              className="flex-1 min-w-[240px]"
            />
            <Button type="submit" variant="secondary" size="md">
              <KeyRound className="h-4 w-4" />
              <span>Initialize Google Maps</span>
            </Button>
          </form>
        </div>
      ) : (
        <div
          ref={mapRef}
          data-testid="google-maps-canvas"
          className={`w-full overflow-hidden rounded-2xl border border-[var(--border)] ${heightClass}`}
        />
      )}
    </div>
  );
}
