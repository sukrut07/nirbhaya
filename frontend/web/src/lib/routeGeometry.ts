export interface MapPlacePoint {
  id: string;
  name: string;
  category: 'police' | 'hospital' | 'metro' | 'bus' | 'sakhi' | 'event' | 'hazard';
  lat: number;
  lng: number;
  detail: string;
  phone?: string;
}

export const PUNE_CENTER: [number, number] = [18.5246, 73.8415];

export const PUNE_INFRASTRUCTURE_POINTS: MapPlacePoint[] = [
  {
    id: 'police-shivajinagar',
    name: 'Shivajinagar Police Headquarters',
    category: 'police',
    lat: 18.5314,
    lng: 73.8446,
    detail: '24/7 Women Help Desk & Control Room',
    phone: '112',
  },
  {
    id: 'police-deccan',
    name: 'Deccan Gymkhana Police Station',
    category: 'police',
    lat: 18.5174,
    lng: 73.8418,
    detail: '24/7 beat marshal patrol hub near FC Road',
    phone: '020-25534300',
  },
  {
    id: 'police-kothrud',
    name: 'Kothrud Police Station (Paud Rd)',
    category: 'police',
    lat: 18.5074,
    lng: 73.8077,
    detail: 'Active evening commuter corridor post',
    phone: '020-25381000',
  },
  {
    id: 'sakhi-pune',
    name: 'Sakhi One-Stop Crisis Centre',
    category: 'sakhi',
    lat: 18.528,
    lng: 73.855,
    detail: '24/7 psychosocial, legal & medical support',
    phone: '181',
  },
  {
    id: 'hosp-sancheti',
    name: 'Sancheti Hospital Emergency',
    category: 'hospital',
    lat: 18.5302,
    lng: 73.8505,
    detail: '24/7 trauma & emergency desk',
    phone: '020-28999999',
  },
  {
    id: 'hosp-sahyadri',
    name: 'Sahyadri Hospital Kothrud',
    category: 'hospital',
    lat: 18.5078,
    lng: 73.8124,
    detail: '24/7 emergency & pharmacy access',
    phone: '020-67213000',
  },
  {
    id: 'metro-shivajinagar',
    name: 'Shivajinagar Metro Station',
    category: 'metro',
    lat: 18.5319,
    lng: 73.8492,
    detail: 'Step-free lift access, staffed security gate & concourse lighting',
  },
  {
    id: 'metro-deccan',
    name: 'Deccan Gymkhana Metro Station',
    category: 'metro',
    lat: 18.5159,
    lng: 73.8388,
    detail: 'Lit skywalk & Garware College feeder access',
  },
  {
    id: 'metro-vanaz',
    name: 'Vanaz Metro Terminus',
    category: 'metro',
    lat: 18.5082,
    lng: 73.7924,
    detail: 'Aqua Line terminus with PMPML bay',
  },
  {
    id: 'bus-goodluck',
    name: 'Goodluck Chowk PMPML Bus Bay',
    category: 'bus',
    lat: 18.5193,
    lng: 73.8414,
    detail: 'High-footfall commercial junction until 23:00',
  },
  {
    id: 'bus-jm',
    name: 'Bal Gandharva Rangmandir Transit Stop',
    category: 'bus',
    lat: 18.5222,
    lng: 73.8473,
    detail: 'Well-lit main avenue bus shelter',
  },
];

export interface PuneCandidateRoute {
  id: string;
  name: string;
  summary: string;
  coordinates: Array<[number, number]>;
  radarMetrics: {
    lighting: number;
    accessibility: number;
    transit: number;
    helpPoints: number;
    freshness: number;
  };
}

export const PUNE_SAMPLE_ROUTES: PuneCandidateRoute[] = [
  {
    id: 'corridor-fc-deccan',
    name: 'FC Road -> Deccan Metro Spine',
    summary: 'Main avenue commercial spine with continuous streetlighting & 4 help points',
    coordinates: [
      [18.5319, 73.8492],
      [18.5268, 73.8442],
      [18.5222, 73.8421],
      [18.5193, 73.8414],
      [18.5159, 73.8388],
    ],
    radarMetrics: {
      lighting: 88,
      accessibility: 84,
      transit: 94,
      helpPoints: 90,
      freshness: 86,
    },
  },
  {
    id: 'corridor-canal-cutoff',
    name: 'Law College Interior Link',
    summary: 'Shorter residential connector with uneven paving & lower night coverage',
    coordinates: [
      [18.5319, 73.8492],
      [18.5245, 73.8355],
      [18.5179, 73.8295],
      [18.5159, 73.8388],
    ],
    radarMetrics: {
      lighting: 52,
      accessibility: 58,
      transit: 48,
      helpPoints: 44,
      freshness: 64,
    },
  },
];

export async function fetchOsrmWalkingRoute(
  from: [number, number],
  to: [number, number]
): Promise<Array<[number, number]> | null> {
  try {
    const url = `https://router.project-osrm.org/route/v1/foot/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }>;
    };
    const coords = json.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    return coords.map(([lng, lat]) => [lat, lng]);
  } catch {
    return null;
  }
}

export async function searchNominatimPune(
  query: string
): Promise<Array<{ label: string; lat: number; lng: number }>> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
      `${trimmed}, Pune, India`
    )}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];
    const items = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
    return items.map((item) => ({
      label: item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon),
    }));
  } catch {
    return [];
  }
}
