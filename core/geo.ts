export interface Place { lat: number; lng: number }

/** Town coordinates stand in for GPS, because a basic phone cannot send its location. */
export const REGIONS: Record<string, Place> = {
  Lusaka: { lat: -15.4167, lng: 28.2833 },
  Chipata: { lat: -13.639, lng: 32.6457 },
  Livingstone: { lat: -17.85, lng: 25.85 },
  Ndola: { lat: -12.9667, lng: 28.6333 },
  Kasama: { lat: -10.2129, lng: 31.1808 },
  Mongu: { lat: -15.2484, lng: 23.1274 },
}

/** Great-circle distance in kilometres (haversine formula). */
export function distanceKm(a: Place, b: Place): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

export function nearest<T extends Place>(from: Place, places: T[]): { place: T; km: number } | null {
  let best: { place: T; km: number } | null = null
  for (const place of places) {
    const km = distanceKm(from, place)
    if (!best || km < best.km) best = { place, km }
  }
  return best
}
