import type { Place } from './geo.ts'

export interface Forecast { rainMm: number; maxTempC: number; wetDays: number }

/** A simple rule of thumb over the next seven days. It does not replace local advice. */
export function plantingAdvice({ rainMm, maxTempC, wetDays }: Forecast): string {
  if (rainMm < 10) return maxTempC > 32 ? 'Hot and dry. Wait to plant. Mulch to keep water in.' : 'Dry week. Wait for more rain before you plant.'
  if (rainMm > 100) return 'Very heavy rain. Clear drains and wait to spread fertilizer.'
  if (rainMm >= 25 && wetDays >= 3) return 'Good, steady rain. Suitable for planting.'
  return 'Some rain. Check that the soil is wet below the surface before you plant.'
}

/** Seven-day forecast from Open-Meteo, which needs no key. */
export async function fetchForecast(place: Place): Promise<Forecast> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lng}` +
    '&daily=precipitation_sum,temperature_2m_max&forecast_days=7&timezone=Africa%2FLusaka'
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error(`Forecast service answered ${response.status}`)
  const { daily } = await response.json()
  const rain: number[] = daily.precipitation_sum.map((n: number | null) => n ?? 0)
  return {
    rainMm: Math.round(rain.reduce((sum, n) => sum + n, 0)),
    maxTempC: Math.round(Math.max(...daily.temperature_2m_max)),
    wetDays: rain.filter(n => n >= 1).length,
  }
}
