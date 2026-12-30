import { nearest, REGIONS, type Place } from './geo.ts'
import { plantingAdvice, type Forecast } from './weather.ts'

export type Role = 'FARMER' | 'HERDER'
export interface User { id: string; phone: string; role: string; region: string }
export interface WaterPoint extends Place { name: string }

/** What the menu needs from the outside. The server uses a database; the website uses the browser. */
export interface Services {
  findUser(phone: string): Promise<User | null>
  createUser(phone: string, role: Role, region: string): Promise<void>
  reportDryBorehole(user: User, at: Place): Promise<void>
  waterPoints(): Promise<WaterPoint[]>
  forecast(at: Place): Promise<Forecast>
  sendSms(phone: string, message: string): Promise<boolean>
}

const SIGN_UP_REGIONS = Object.keys(REGIONS)
const ask = (text: string) => `CON ${text}`
const end = (text: string) => `END ${text}`
const list = (items: string[]) => items.map((item, i) => `${i + 1}. ${item}`).join('\n')
/** Turns "2" into the second item. Anything else gives undefined, so "2abc" is not accepted. */
const pick = <T>(items: T[], key: string): T | undefined => (/^\d+$/.test(key) ? items[Number(key) - 1] : undefined)

/**
 * One step of a USSD session. The network sends everything typed so far, joined by "*",
 * and expects CON to keep the session open or END to close it.
 */
export async function answer(phone: string, text: string, services: Services): Promise<string> {
  const keys = text === '' ? [] : text.split('*')
  const user = await services.findUser(phone)
  return user ? mainMenu(user, keys, services) : signUp(phone, keys, services)
}

async function signUp(phone: string, keys: string[], services: Services): Promise<string> {
  if (keys.length === 0) return ask(`Welcome to AmaniYield.\nWho are you?\n${list(['Farmer', 'Herder'])}`)
  const role = pick<Role>(['FARMER', 'HERDER'], keys[0])
  if (!role) return end('That is not on the menu. Dial again.')
  if (keys.length === 1) return ask(`Nearest town?\n${list(SIGN_UP_REGIONS)}`)
  const region = pick(SIGN_UP_REGIONS, keys[1])
  if (!region) return end('That is not on the menu. Dial again.')
  await services.createUser(phone, role, region)
  return end(`You are registered as a ${role.toLowerCase()} near ${region}. Dial again for the menu.`)
}

async function mainMenu(user: User, keys: string[], services: Services): Promise<string> {
  const here = REGIONS[user.region] ?? REGIONS.Lusaka
  switch (keys[0]) {
    case undefined:
      return ask(`AmaniYield, ${user.region}\n${list(['Report a dry borehole', 'Find water for animals', 'Planting advice'])}`)

    case '1':
      if (keys.length === 1) return ask(`Report a dry borehole near ${user.region}?\n${list(['Yes', 'No'])}`)
      if (keys[1] !== '1') return end('Nothing was reported.')
      await services.reportDryBorehole(user, here)
      return end('Thank you. Your report is saved.')

    case '2': {
      const found = nearest(here, await services.waterPoints())
      if (!found) return end('No working water point is listed yet.')
      const km = Math.round(found.km)
      const sent = await services.sendSms(user.phone, `Water: ${found.place.name}, about ${km} km from ${user.region} (${found.place.lat}, ${found.place.lng}).`)
      return end(`${found.place.name} is about ${km} km away.${sent ? ' Directions sent by SMS.' : ''}`)
    }

    case '3':
      try {
        const forecast = await services.forecast(here)
        return end(`${user.region}, next 7 days:\n${forecast.rainMm} mm rain, up to ${forecast.maxTempC}C.\n${plantingAdvice(forecast)}`)
      } catch {
        return end('The forecast is not available now. Try again later.')
      }

    default:
      return end('That is not on the menu. Dial again.')
  }
}
