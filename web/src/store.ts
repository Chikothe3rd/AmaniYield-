import type { Services, User, WaterPoint } from '../../core/menu.ts'
import { REGIONS } from '../../core/geo.ts'
import { fetchForecast } from '../../core/weather.ts'

export interface Report { id: string; region: string; at: string; sample?: boolean }
export interface Sms { id: string; to: string; message: string }
export interface Listing { id: string; name: string; quantity: number; price: number; region: string; reserved: boolean }
export interface State { users: User[]; reports: Report[]; sms: Sms[]; listings: Listing[] }

export const WATER_POINTS: WaterPoint[] = [
  { name: 'Chongwe pump', lat: -15.33, lng: 28.68 },
  { name: 'Katete dam', lat: -14.06, lng: 32.04 },
  { name: 'Zimba borehole', lat: -17.31, lng: 26.2 },
  { name: 'Kapiri well', lat: -13.97, lng: 28.67 },
]
const KEY = 'amani-yield-v2'
const id = () => crypto.randomUUID()
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString()

const seed = (): State => ({
  users: [],
  reports: [['Livingstone', 1], ['Livingstone', 3], ['Mongu', 2], ['Chipata', 6]].map(([region, n]) => ({ id: id(), region: String(region), at: daysAgo(Number(n)), sample: true })),
  sms: [],
  listings: [
    { id: 'l1', name: 'Mopane seedlings', quantity: 120, price: 450, region: 'Livingstone', reserved: false },
    { id: 'l2', name: 'Acacia seedlings', quantity: 85, price: 320, region: 'Chipata', reserved: false },
    { id: 'l3', name: 'Baobab seedlings', quantity: 40, price: 1200, region: 'Livingstone', reserved: false },
    { id: 'l4', name: 'Mixed local trees', quantity: 200, price: 600, region: 'Ndola', reserved: false },
  ],
})

function load(): State {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '') } catch { return seed() }
}
let state = load()
const listeners = new Set<() => void>()
export const getState = () => state
export const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export function update(change: (s: State) => State) {
  state = change(state)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private browsing: keep it in memory */ }
  listeners.forEach(listener => listener())
}
export const reset = () => update(seed)

export const browserServices: Services = {
  findUser: async phone => state.users.find(u => u.phone === phone) ?? null,
  createUser: async (phone, role, region) => update(s => ({ ...s, users: [...s.users, { id: id(), phone, role, region }] })),
  reportDryBorehole: async user => update(s => ({ ...s, reports: [{ id: id(), region: user.region, at: new Date().toISOString() }, ...s.reports] })),
  waterPoints: async () => WATER_POINTS,
  forecast: fetchForecast,
  sendSms: async (to, message) => { update(s => ({ ...s, sms: [{ id: id(), to, message }, ...s.sms] })); return true },
}
export { REGIONS }
