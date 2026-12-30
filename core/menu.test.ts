import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answer, type Services, type User } from './menu.ts'
import { distanceKm, nearest, REGIONS } from './geo.ts'
import { plantingAdvice } from './weather.ts'

function fake(overrides: Partial<Services> = {}) {
  const users = new Map<string, User>()
  const log = { reports: 0, sms: [] as string[] }
  const services: Services = {
    findUser: async phone => users.get(phone) ?? null,
    createUser: async (phone, role, region) => { users.set(phone, { id: phone, phone, role, region }) },
    reportDryBorehole: async () => { log.reports++ },
    waterPoints: async () => [{ name: 'Near point', lat: -15.5, lng: 28.3 }, { name: 'Far point', lat: -10, lng: 31 }],
    forecast: async () => ({ rainMm: 42, maxTempC: 29, wetDays: 4 }),
    sendSms: async (_phone, message) => { log.sms.push(message); return true },
    ...overrides,
  }
  return { services, log, users }
}
const PHONE = '+260970000001'
async function registered(overrides?: Partial<Services>) {
  const f = fake(overrides)
  await answer(PHONE, '1*1', f.services)
  return f
}

test('a new caller signs up in two steps', async () => {
  const { services, users } = fake()
  assert.match(await answer(PHONE, '', services), /^CON Welcome/)
  assert.match(await answer(PHONE, '2', services), /^CON Nearest town/)
  assert.match(await answer(PHONE, '2*3', services), /^END You are registered as a herder near Livingstone/)
  assert.equal(users.get(PHONE)?.role, 'HERDER')
})

test('keys that are not on the menu never create a user', async () => {
  const { services, users } = fake()
  for (const text of ['9', '1*0', '1*7', '1*2abc', 'x']) assert.match(await answer(PHONE, text, services), /^END That is not on the menu/)
  assert.equal(users.size, 0)
})

test('a borehole is reported only after the caller says yes', async () => {
  const { services, log } = await registered()
  assert.match(await answer(PHONE, '1', services), /^CON Report/)
  await answer(PHONE, '1*2', services)
  assert.equal(log.reports, 0)
  assert.match(await answer(PHONE, '1*1', services), /^END Thank you/)
  assert.equal(log.reports, 1)
})

test('the nearest water point is chosen and sent by SMS', async () => {
  const { services, log } = await registered()
  assert.match(await answer(PHONE, '2', services), /Near point is about \d+ km away. Directions sent by SMS/)
  assert.equal(log.sms.length, 1)
})

test('the caller is not told an SMS was sent when it failed', async () => {
  const { services } = await registered({ sendSms: async () => false })
  assert.doesNotMatch(await answer(PHONE, '2', services), /SMS/)
})

test('advice uses the forecast, and says so when there is none', async () => {
  assert.match(await answer(PHONE, '3', (await registered()).services), /42 mm rain/)
  const offline = await registered({ forecast: async () => { throw new Error('offline') } })
  assert.match(await answer(PHONE, '3', offline.services), /not available/)
})

test('every screen fits in one USSD message', async () => {
  const f = fake()
  const screens = [await answer(PHONE, '', f.services), await answer(PHONE, '1', f.services), await answer(PHONE, '1*3', f.services)]
  for (const text of ['', '1', '1*1', '2', '3']) screens.push(await answer(PHONE, text, f.services))
  for (const screen of screens) assert.ok(screen.length - 4 <= 182, `${screen.length - 4} characters: ${screen}`)
})

test('distance matches the known Lusaka to Chipata line', () => {
  const km = distanceKm(REGIONS.Lusaka, REGIONS.Chipata)
  assert.ok(km > 500 && km < 520)
  assert.equal(nearest(REGIONS.Lusaka, []), null)
})

test('planting advice changes with the rain', () => {
  assert.match(plantingAdvice({ rainMm: 2, maxTempC: 35, wetDays: 0 }), /Hot and dry/)
  assert.match(plantingAdvice({ rainMm: 2, maxTempC: 25, wetDays: 0 }), /Dry week/)
  assert.match(plantingAdvice({ rainMm: 40, maxTempC: 28, wetDays: 4 }), /Good, steady rain/)
  assert.match(plantingAdvice({ rainMm: 40, maxTempC: 28, wetDays: 1 }), /Check that the soil/)
  assert.match(plantingAdvice({ rainMm: 150, maxTempC: 28, wetDays: 7 }), /Very heavy/)
})
