import { PUNE_INFRASTRUCTURE_POINTS, type MapPlacePoint } from '@/lib/routeGeometry';
import type { NearbyResponse } from '@/types/api';

export type MapCoordinates = [number, number];

export const samplePlaces: MapPlacePoint[] = PUNE_INFRASTRUCTURE_POINTS.map((place) => ({
  ...place,
  detail: place.id === 'metro-shivajinagar' ? 'Purple Line · Pune Metro' :
    place.category === 'metro' ? 'Aqua Line · Pune Metro' : 'Pune sample directory',
  phone: undefined,
}));

export function distanceInMeters([lat, lng]: MapCoordinates, place: MapPlacePoint) {
  const rad = Math.PI / 180;
  const a = Math.sin((place.lat - lat) * rad / 2) ** 2
    + Math.cos(lat * rad) * Math.cos(place.lat * rad) * Math.sin((place.lng - lng) * rad / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function mappedPlaces(amenities: NearbyResponse['amenities']): MapPlacePoint[] {
  return amenities.flatMap((place) => {
    const category = place.amenity === 'police' ? 'police'
      : place.amenity === 'hospital' ? 'hospital'
      : place.highway === 'bus_stop' ? 'bus'
      : place.railway === 'station' || place.railway === 'halt' ? 'metro' : null;
    if (!category || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) return [];
    return [{
      id: place.osmId,
      name: place.name || place.amenity || place.railway || 'Bus stop',
      category,
      lat: place.latitude,
      lng: place.longitude,
      detail: 'Mapped directory entry',
    }];
  });
}

export function directionsLink(place: MapPlacePoint, mode: 'walking' | 'driving' | 'transit', sampleOrigin?: MapCoordinates) {
  const params = new URLSearchParams({
    api: '1',
    destination: `${place.lat},${place.lng}`,
    travelmode: mode,
    ...(sampleOrigin ? { origin: sampleOrigin.join(',') } : {}),
  });
  return `https://www.google.com/maps/dir/?${params}`;
}
