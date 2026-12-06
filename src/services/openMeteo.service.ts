import { ValidatedEnvironmentalRecord } from '../validators/dataset.validator';
import { quantizeCoordinates } from '../utils/geospatial';
import { logger } from '../utils/logger';

export interface OpenMeteoResponse {
  latitude: number;
  longitude: number;
  generationtime_ms: number;
  utc_offset_seconds: number;
  timezone: string;
  current?: {
    time: string;
    interval: number;
    temperature_2m: number;
    precipitation: number;
    visibility: number; // in meters
    is_day: number; // 1 = day, 0 = night
    weather_code: number;
  };
}

export interface CachedWeatherEntry {
  record: ValidatedEnvironmentalRecord;
  cachedAt: number;
  provenance: {
    source: 'open-meteo.com' | 'fallback_cached' | 'offline_deterministic';
    apiUrl: string;
    fetchedAt: string;
    isLive: boolean;
  };
}

export class OpenMeteoService {
  private readonly baseUrl = 'https://api.open-meteo.com/v1/forecast';
  private weatherCache: Map<string, CachedWeatherEntry> = new Map();
  private readonly cacheDurationMs = 60 * 60 * 1000; // 1-hour hourly cache

  /**
   * Generates cache key quantized to ~1.1km grid and hourly timestamp
   */
  private getCacheKey(lat: number, lon: number): string {
    const q = quantizeCoordinates(lat, lon, 2);
    const hourKey = new Date().toISOString().slice(0, 13); // e.g. "2026-11-30T23"
    return `${q.lat}_${q.lon}_${hourKey}`;
  }

  /**
   * Fetches real-time environmental context from Open-Meteo API
   */
  async getLiveWeather(
    latitude: number,
    longitude: number
  ): Promise<{ record: ValidatedEnvironmentalRecord; provenance: CachedWeatherEntry['provenance'] }> {
    const cacheKey = this.getCacheKey(latitude, longitude);

    // 1. Check cache
    const cached = this.weatherCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < this.cacheDurationMs) {
      return {
        record: cached.record,
        provenance: { ...cached.provenance, source: 'fallback_cached' },
      };
    }

    // 2. Fetch from Open-Meteo API
    const url = `${this.baseUrl}?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(
      4
    )}&current=temperature_2m,precipitation,visibility,is_day,weather_code&timezone=auto`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'NIRBHAYA-Safety-Engine/1.0.0 (https://nirbhaya.internal)',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Open-Meteo HTTP error ${response.status}: ${response.statusText}`);
      }

      const data = (await response.json()) as OpenMeteoResponse;

      if (!data.current) {
        throw new Error('Open-Meteo response missing "current" payload');
      }

      const isNight = data.current.is_day === 0;
      const record: ValidatedEnvironmentalRecord = {
        latitude,
        longitude,
        temperature: data.current.temperature_2m,
        precipitation: data.current.precipitation,
        visibilityMeters: data.current.visibility || (isNight ? 5000 : 10000),
        isNight,
        timestamp: data.current.time,
      };

      const provenance: CachedWeatherEntry['provenance'] = {
        source: 'open-meteo.com',
        apiUrl: url,
        fetchedAt: new Date().toISOString(),
        isLive: true,
      };

      // Store in hourly cache
      this.weatherCache.set(cacheKey, {
        record,
        cachedAt: Date.now(),
        provenance,
      });

      return { record, provenance };
    } catch (err: any) {
      logger.warn(`Open-Meteo API call failed (${err?.message}); utilizing deterministic fallback`, {
        latitude,
        longitude,
      });

      // Deterministic solar angle fallback for offline/test environments
      const now = new Date();
      const istHours = (now.getUTCHours() + 5.5) % 24;
      const isNight = istHours >= 19.5 || istHours < 6.0;

      const fallbackRecord: ValidatedEnvironmentalRecord = {
        latitude,
        longitude,
        temperature: 26.0,
        precipitation: 0.0,
        visibilityMeters: isNight ? 4500 : 10000,
        isNight,
        timestamp: now.toISOString(),
      };

      const fallbackProvenance: CachedWeatherEntry['provenance'] = {
        source: 'offline_deterministic',
        apiUrl: url,
        fetchedAt: new Date().toISOString(),
        isLive: false,
      };

      return { record: fallbackRecord, provenance: fallbackProvenance };
    }
  }

  /**
   * Clears in-memory weather cache (used in test suites)
   */
  clearCache(): void {
    this.weatherCache.clear();
  }
}

export const openMeteoService = new OpenMeteoService();
