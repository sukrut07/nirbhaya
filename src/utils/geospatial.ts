/**
 * Geospatial utilities for NIRBHAYA Threat Intelligence Engine
 * - Coordinate quantization for differential privacy
 * - Haversine distance in meters
 * - Base32 Geohash encoder/decoder
 * - Polyline corridor proximity checker
 */

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

/**
 * Calculates Haversine distance between two coordinates in meters
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's mean radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Quantizes coordinates to 3 decimal places (~110m grid) for differential privacy
 */
export function quantizeCoordinates(
  lat: number,
  lon: number,
  precision: number = 3
): { lat: number; lon: number } {
  const factor = Math.pow(10, precision);
  return {
    lat: Math.round(lat * factor) / factor,
    lon: Math.round(lon * factor) / factor,
  };
}

/**
 * Encodes latitude & longitude into a standard base32 Geohash
 */
export function encodeGeohash(latitude: number, longitude: number, precision: number = 6): string {
  let latMin = -90.0;
  let latMax = 90.0;
  let lonMin = -180.0;
  let lonMax = 180.0;

  let geohash = '';
  let bits = 0;
  let ch = 0;
  let even = true;

  while (geohash.length < precision) {
    if (even) {
      const mid = (lonMin + lonMax) / 2;
      if (longitude >= mid) {
        ch |= 1 << (4 - bits);
        lonMin = mid;
      } else {
        lonMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (latitude >= mid) {
        ch |= 1 << (4 - bits);
        latMin = mid;
      } else {
        latMax = mid;
      }
    }

    even = !even;
    bits++;

    if (bits === 5) {
      geohash += BASE32[ch];
      bits = 0;
      ch = 0;
    }
  }

  return geohash;
}

/**
 * Calculates perpendicular cross-track distance in meters from point P to line segment (A, B)
 */
export function pointToSegmentDistance(
  pLat: number,
  pLon: number,
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number
): number {
  // Approximate using flat-earth projection for local segment lengths (< 5km)
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const segLenSq = dLat * dLat + dLon * dLon;

  if (segLenSq === 0) {
    return calculateHaversineDistance(pLat, pLon, aLat, aLon);
  }

  const uLat = ((pLat - aLat) * Math.PI) / 180;
  const uLon = ((pLon - aLon) * Math.PI) / 180;

  const t = Math.max(0, Math.min(1, (uLat * dLat + uLon * dLon) / segLenSq));
  const projLat = aLat + t * (bLat - aLat);
  const projLon = aLon + t * (bLon - aLon);

  return calculateHaversineDistance(pLat, pLon, projLat, projLon);
}

/**
 * Checks whether a coordinate point is within bufferMeters of any segment in polyline coordinates
 */
export function isPointNearPolyline(
  pLat: number,
  pLon: number,
  polylineCoords: Array<{ latitude: number; longitude: number }>,
  bufferMeters: number = 500
): boolean {
  if (polylineCoords.length === 0) return false;
  if (polylineCoords.length === 1) {
    return (
      calculateHaversineDistance(
        pLat,
        pLon,
        polylineCoords[0].latitude,
        polylineCoords[0].longitude
      ) <= bufferMeters
    );
  }

  for (let i = 0; i < polylineCoords.length - 1; i++) {
    const dist = pointToSegmentDistance(
      pLat,
      pLon,
      polylineCoords[i].latitude,
      polylineCoords[i].longitude,
      polylineCoords[i + 1].latitude,
      polylineCoords[i + 1].longitude
    );
    if (dist <= bufferMeters) {
      return true;
    }
  }
  return false;
}
