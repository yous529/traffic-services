/**
 * Service area: the system covers the city of Tripoli only. Locations outside
 * the boundary are refused; a location is named after its nearest area.
 */
import { coordsLabel, distanceKm } from './util.js';

/** Areas covered (one patrol unit each); coordinates are approximate area centres. */
export const TRIPOLI_AREAS = [
  { name: 'سوق الجمعة', lat: 32.8948, lng: 13.2361 },
  { name: 'أبو سليم', lat: 32.8429, lng: 13.1872 },
  { name: 'حي الأندلس', lat: 32.8737, lng: 13.1136 },
  { name: 'عين زارة', lat: 32.8059, lng: 13.242 },
  { name: 'قصر بن غشير', lat: 32.7012, lng: 13.1772 },
  { name: 'خلة الفرجان', lat: 32.825, lng: 13.146 },
] as const;

export const AREA_NAMES = TRIPOLI_AREAS.map((a) => a.name) as unknown as readonly [string, ...string[]];

/** Rough bounding box of greater Tripoli (coast to Qasr Bin Ghashir, Janzour to Tajoura). */
export const TRIPOLI_BOUNDS = { minLat: 32.62, maxLat: 32.98, minLng: 12.95, maxLng: 13.45 } as const;

export const insideTripoli = (lat: number, lng: number) =>
  lat >= TRIPOLI_BOUNDS.minLat && lat <= TRIPOLI_BOUNDS.maxLat && lng >= TRIPOLI_BOUNDS.minLng && lng <= TRIPOLI_BOUNDS.maxLng;

export function nearestArea(lat: number, lng: number): string {
  let best: string = TRIPOLI_AREAS[0].name;
  let bestKm = Infinity;
  for (const a of TRIPOLI_AREAS) {
    const km = distanceKm(a.lat, a.lng, lat, lng);
    if (km < bestKm) {
      bestKm = km;
      best = a.name;
    }
  }
  return best;
}

/** `سوق الجمعة — 32.89480, 13.23610` (no street names without an address service). */
export const tripoliLabel = (lat: number, lng: number) => `${nearestArea(lat, lng)} — ${coordsLabel(lat, lng)}`;
