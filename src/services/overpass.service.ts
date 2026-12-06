import { OSMAmenityRecord } from '../types/threat.types';
import { encodeGeohash } from '../utils/geospatial';
import { logger } from '../utils/logger';

export interface BoundingBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
}

export interface OverpassQueryResult {
  areaName: string;
  amenities: OSMAmenityRecord[];
  totalElements: number;
  fetchedAt: string;
  attribution: string;
  isLive: boolean;
}

export class OverpassService {
  private readonly endpoint = 'https://overpass-api.de/api/interpreter';
  private areaCache: Map<string, { result: OverpassQueryResult; cachedAt: number }> = new Map();
  private readonly cacheDurationMs = 12 * 60 * 60 * 1000; // 12 hours

  /**
   * Pre-configured Pune municipal pilot bounding boxes
   */
  public readonly pilotAreas: Record<string, { name: string; bbox: BoundingBox }> = {
    shivajinagar: {
      name: 'Shivajinagar & FC Road (Central)',
      bbox: { south: 18.515, west: 73.83, north: 18.545, east: 73.86 },
    },
    kothrud: {
      name: 'Kothrud & Karve Road (Campus Cluster)',
      bbox: { south: 18.49, west: 73.795, north: 18.52, east: 73.83 },
    },
    hinjawadi: {
      name: 'Hinjawadi Phase 1 & Wakad (IT Transit)',
      bbox: { south: 18.57, west: 73.71, north: 18.61, east: 73.765 },
    },
    hadapsar: {
      name: 'Hadapsar & Magarpatta (Freight Hub)',
      bbox: { south: 18.485, west: 73.91, north: 18.525, east: 73.95 },
    },
    viman_nagar: {
      name: 'Viman Nagar & Airport Road',
      bbox: { south: 18.55, west: 73.9, north: 18.58, east: 73.935 },
    },
  };

  /**
   * Builds an Overpass QL query string for safety amenities & pedestrian infrastructure
   */
  buildOverpassQuery(bbox: BoundingBox): string {
    const b = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
    return `[out:json][timeout:15];
(
  node["amenity"~"police|hospital|pharmacy|social_facility"](${b});
  node["highway"="street_lamp"](${b});
  way["highway"~"footway|pedestrian"](${b});
);
out body;
>;
out skel qt;`;
  }

  /**
   * Queries Overpass API for a pilot area with caching & exponential backoff
   */
  async fetchAmenitiesForArea(areaKey: string): Promise<OverpassQueryResult> {
    const area = this.pilotAreas[areaKey];
    if (!area) {
      throw new Error(`Unknown pilot area "${areaKey}". Available: ${Object.keys(this.pilotAreas).join(', ')}`);
    }

    // 1. Check cache
    const cached = this.areaCache.get(areaKey);
    if (cached && Date.now() - cached.cachedAt < this.cacheDurationMs) {
      return cached.result;
    }

    // 2. Query Overpass API with retry
    const query = this.buildOverpassQuery(area.bbox);
    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts) {
      attempts++;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        const response = await fetch(this.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
            'User-Agent': 'NIRBHAYA-Geospatial-Audit/1.0.0 (security@nirbhaya.internal)',
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`Overpass API responded with HTTP ${response.status}`);
        }

        const data = (await response.json()) as { elements?: OverpassElement[] };
        const amenities = this.parseOverpassElements(data.elements || [], area.bbox);

        const result: OverpassQueryResult = {
          areaName: area.name,
          amenities,
          totalElements: amenities.length,
          fetchedAt: new Date().toISOString(),
          attribution: 'Data © OpenStreetMap contributors under ODbL 1.0 (https://www.openstreetmap.org/copyright)',
          isLive: true,
        };

        this.areaCache.set(areaKey, { result, cachedAt: Date.now() });
        return result;
      } catch (err: any) {
        logger.warn(`Overpass API attempt ${attempts} failed for ${areaKey}: ${err?.message}`);
        if (attempts < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempts));
        }
      }
    }

    // Fallback to high-quality curated seed amenities for Pune area
    const fallbackAmenities = this.getCuratedSeedForArea(areaKey);
    const fallbackResult: OverpassQueryResult = {
      areaName: area.name,
      amenities: fallbackAmenities,
      totalElements: fallbackAmenities.length,
      fetchedAt: new Date().toISOString(),
      attribution: 'Curated OpenStreetMap baseline © OpenStreetMap contributors (ODbL 1.0)',
      isLive: false,
    };

    this.areaCache.set(areaKey, { result: fallbackResult, cachedAt: Date.now() });
    return fallbackResult;
  }

  /**
   * Parses Overpass raw elements into OSMAmenityRecord domain models
   */
  private parseOverpassElements(elements: OverpassElement[], bbox: BoundingBox): OSMAmenityRecord[] {
    const parsed: OSMAmenityRecord[] = [];

    for (const el of elements) {
      if (!el.tags) continue;
      const lat = el.lat || (bbox.south + bbox.north) / 2;
      const lon = el.lon || (bbox.west + bbox.east) / 2;

      parsed.push({
        osmId: `osm_${el.type}_${el.id}`,
        type: el.type,
        amenity: el.tags['amenity'],
        highway: el.tags['highway'],
        lit: el.tags['lit'] || 'unknown_illumination', // Missing tag explicitly set to unknown
        sidewalk: el.tags['sidewalk'] || 'unknown',
        name: el.tags['name'] || el.tags['name:en'] || (el.tags['amenity'] ? `Public ${el.tags['amenity']}` : 'Pedestrian Way'),
        latitude: lat,
        longitude: lon,
        geohash: encodeGeohash(lat, lon, 7),
      });
    }

    return parsed;
  }

  /**
   * Curated baseline amenities for pilot areas when external Overpass queries time out
   */
  private getCuratedSeedForArea(areaKey: string): OSMAmenityRecord[] {
    const seeds: Record<string, OSMAmenityRecord[]> = {
      shivajinagar: [
        {
          osmId: 'osm_node_sn_police',
          type: 'node',
          amenity: 'police',
          name: 'Shivajinagar Police Headquarters',
          latitude: 18.5314,
          longitude: 73.8446,
          lit: 'yes',
          geohash: encodeGeohash(18.5314, 73.8446, 7),
        },
        {
          osmId: 'osm_node_sn_hospital',
          type: 'node',
          amenity: 'hospital',
          name: 'Sancheti Multi-Speciality Hospital',
          latitude: 18.5302,
          longitude: 73.8505,
          lit: 'yes',
          geohash: encodeGeohash(18.5302, 73.8505, 7),
        },
        {
          osmId: 'osm_way_fc_road',
          type: 'way',
          highway: 'footway',
          lit: 'yes',
          sidewalk: 'both',
          name: 'Fergusson College Road Pedestrian Avenue',
          latitude: 18.5246,
          longitude: 73.8415,
          geohash: encodeGeohash(18.5246, 73.8415, 7),
        },
      ],
      kothrud: [
        {
          osmId: 'osm_node_kt_police',
          type: 'node',
          amenity: 'police',
          name: 'Kothrud Police Station Paud Road',
          latitude: 18.5074,
          longitude: 73.8077,
          lit: 'yes',
          geohash: encodeGeohash(18.5074, 73.8077, 7),
        },
        {
          osmId: 'osm_node_kt_pharmacy',
          type: 'node',
          amenity: 'pharmacy',
          name: 'MedPlus 24/7 Pharmacy Karve Road',
          latitude: 18.5045,
          longitude: 73.815,
          lit: 'yes',
          geohash: encodeGeohash(18.5045, 73.815, 7),
        },
      ],
      hinjawadi: [
        {
          osmId: 'osm_node_hj_police',
          type: 'node',
          amenity: 'police',
          name: 'Hinjawadi Traffic & Law Enforcement Post',
          latitude: 18.5912,
          longitude: 73.7389,
          lit: 'yes',
          geohash: encodeGeohash(18.5912, 73.7389, 7),
        },
        {
          osmId: 'osm_node_hj_hospital',
          type: 'node',
          amenity: 'hospital',
          name: 'Ruby Hall Clinic Hinjawadi Phase 1',
          latitude: 18.594,
          longitude: 73.745,
          lit: 'yes',
          geohash: encodeGeohash(18.594, 73.745, 7),
        },
      ],
      hadapsar: [
        {
          osmId: 'osm_node_hd_police',
          type: 'node',
          amenity: 'police',
          name: 'Hadapsar Police Station Pune-Solapur Road',
          latitude: 18.5015,
          longitude: 73.9312,
          lit: 'yes',
          geohash: encodeGeohash(18.5015, 73.9312, 7),
        },
      ],
      viman_nagar: [
        {
          osmId: 'osm_node_vn_police',
          type: 'node',
          amenity: 'police',
          name: 'Vimantal (Airport) Police Station',
          latitude: 18.5679,
          longitude: 73.9143,
          lit: 'yes',
          geohash: encodeGeohash(18.5679, 73.9143, 7),
        },
      ],
    };

    return seeds[areaKey] || seeds.shivajinagar;
  }
}

export const overpassService = new OverpassService();
