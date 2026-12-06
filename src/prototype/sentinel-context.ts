import { segmentIds } from './workspace';

export interface PublicAssistanceFacility {
  id: string;
  name: string;
  category: 'police_assistance' | 'metro_help_desk' | 'medical_center' | 'women_helpline_center';
  segment: (typeof segmentIds)[number];
  distanceLabel: string;
  hours: string;
}

export interface SentinelPublicContext {
  weatherSummary: string;
  facilities: PublicAssistanceFacility[];
  retrievedAt: number;
  cached: boolean;
}

const PUBLIC_FACILITIES_BY_SEGMENT: Record<(typeof segmentIds)[number], PublicAssistanceFacility[]> = {
  station_approach: [
    {
      id: 'fac-shivajinagar-metro',
      name: 'Shivajinagar Metro Security & Help Desk',
      category: 'metro_help_desk',
      segment: 'station_approach',
      distanceLabel: 'Gate 2 Concourse',
      hours: '06:00–23:00',
    },
    {
      id: 'fac-shivajinagar-chowky',
      name: 'Shivajinagar Police Assistance Booth',
      category: 'police_assistance',
      segment: 'station_approach',
      distanceLabel: '~180 m east',
      hours: '24/7',
    },
    {
      id: 'fac-sakhi-pune',
      name: 'Pune District One-Stop Sakhi Centre (181)',
      category: 'women_helpline_center',
      segment: 'station_approach',
      distanceLabel: 'Helpline dispatch',
      hours: '24/7',
    },
  ],
  market_lane: [
    {
      id: 'fac-deccan-chowky',
      name: 'Deccan Gymkhana Beat Chowky',
      category: 'police_assistance',
      segment: 'market_lane',
      distanceLabel: '~220 m north',
      hours: '24/7',
    },
    {
      id: 'fac-deccan-hospital',
      name: 'Sahyadri Specialty Casualty Desk',
      category: 'medical_center',
      segment: 'market_lane',
      distanceLabel: '~340 m west',
      hours: '24/7',
    },
  ],
  riverside_link: [
    {
      id: 'fac-garware-metro',
      name: 'Garware College Metro Attendant Kiosk',
      category: 'metro_help_desk',
      segment: 'riverside_link',
      distanceLabel: 'Concourse Level',
      hours: '06:00–23:00',
    },
    {
      id: 'fac-kothrud-booth',
      name: 'Karve Road Police Aid Post',
      category: 'police_assistance',
      segment: 'riverside_link',
      distanceLabel: '~290 m',
      hours: '24/7',
    },
  ],
};

// Public non-personal contextual cache ONLY; private audio, images, and exact GPS are never cached here.
const PUBLIC_CONTEXT_TTL_MS = 5 * 60_000;
const publicContextCache = new Map<string, { value: SentinelPublicContext; expiresAt: number }>();

async function fetchPublicWeatherSummary(signal: AbortSignal, weatherHint?: string): Promise<string> {
  if (weatherHint) return weatherHint;
  if (process.env.NODE_ENV === 'test' || process.env.DISABLE_EXTERNAL_CONTEXT === 'true') {
    return 'Clear evening urban baseline (external weather probe skipped in deterministic test mode).';
  }
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=18.5246&longitude=73.8415&current=temperature_2m,precipitation,is_day&timezone=Asia/Kolkata';
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Weather API unavailable');
    const json = (await response.json()) as {
      current?: { temperature_2m?: number; precipitation?: number; is_day?: number };
    };
    const temp = json.current?.temperature_2m;
    const rain = json.current?.precipitation ?? 0;
    const period = json.current?.is_day === 0 ? 'nighttime hours' : 'daylight hours';
    if (typeof temp === 'number') {
      return `Pune ambient context: ${temp.toFixed(1)}°C, precipitation ${rain} mm, ${period} (Open-Meteo public feed).`;
    }
  } catch {
    // Clean deterministic fallback when public weather feed is unreachable or aborted.
  }
  return 'Public weather telemetry unavailable; using baseline corridor advisories.';
}

export async function retrievePublicContext(options: {
  segment?: (typeof segmentIds)[number];
  weatherHint?: string;
}): Promise<SentinelPublicContext> {
  const seg = options.segment ?? 'station_approach';
  const cacheKey = `${seg}:${options.weatherHint ?? 'default'}`;
  const now = Date.now();
  const hit = publicContextCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return { ...hit.value, cached: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1_800);
  try {
    const [weatherResult] = await Promise.allSettled([
      fetchPublicWeatherSummary(controller.signal, options.weatherHint),
    ]);
    const weatherSummary =
      weatherResult.status === 'fulfilled'
        ? weatherResult.value
        : 'Public weather feed unavailable.';
    const value: SentinelPublicContext = {
      weatherSummary,
      facilities: PUBLIC_FACILITIES_BY_SEGMENT[seg],
      retrievedAt: now,
      cached: false,
    };
    if (publicContextCache.size >= 32) {
      const oldestKey = publicContextCache.keys().next().value;
      if (oldestKey) publicContextCache.delete(oldestKey);
    }
    publicContextCache.set(cacheKey, { value, expiresAt: now + PUBLIC_CONTEXT_TTL_MS });
    return value;
  } finally {
    clearTimeout(timeout);
  }
}

export function clearPublicContextCache(): void {
  publicContextCache.clear();
}
