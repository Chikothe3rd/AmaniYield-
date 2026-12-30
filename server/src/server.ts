import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import prismaClient from '@prisma/client'
import { answer, type Services } from '../../core/menu.ts'
import { fetchForecast } from '../../core/weather.ts'
import { sendSms } from './sms.ts'

const { DATABASE_URL, JWT_SECRET, PORT = '3000', ALLOWED_ORIGINS = 'http://localhost:5173' } = process.env
if (!DATABASE_URL || !JWT_SECRET) throw new Error('Set DATABASE_URL and JWT_SECRET in server/.env')

const db = new prismaClient.PrismaClient()
const app = express()
app.use(cors({ origin: ALLOWED_ORIGINS.split(',') }))
app.use(express.json({ limit: '100kb' }))
app.use(express.urlencoded({ extended: false }))

const route = (handler: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { handler(req, res).catch(next) }

const services: Services = {
  async findUser(phone) {
    const user = await db.user.findUnique({ where: { phoneNumber: phone } })
    return user && { id: user.id, phone, role: user.role, region: user.region }
  },
  async createUser(phoneNumber, role, region) { await db.user.create({ data: { phoneNumber, role, region } }) },
  async reportDryBorehole(user, at) {
    await db.uSSD_Report.create({ data: { userId: user.id, resourceType: 'WATER', status: 'DRY', latitude: at.lat, longitude: at.lng } })
  },
  async waterPoints() {
    const routes = await db.safe_Route.findMany({ where: { status: 'ACTIVE' } })
    return routes.map((r: { destination_lat: number; destination_lng: number }) => ({ name: 'Water point', lat: r.destination_lat, lng: r.destination_lng }))
  },
  forecast: fetchForecast,
  sendSms,
}

app.get('/api/health', (_req, res) => { res.json({ status: 'ok' }) })

// The mobile network calls this address for every key press.
app.post('/api/ussd', route(async (req, res) => {
  const { phoneNumber, text = '' } = req.body
  if (!phoneNumber) return res.status(400).json({ error: 'phoneNumber is required' })
  res.type('text/plain').send(await answer(String(phoneNumber), String(text), services))
}))

// Officers and administrators are added by hand, so nobody can sign up as one.
const OPEN_ROLES = ['FARMER', 'HERDER', 'BUYER']
const tokenFor = (user: { id: string; role: string }) => jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' })

app.post('/api/auth/signup', route(async (req, res) => {
  const { phoneNumber, password, role, region } = req.body
  if (!phoneNumber || !region || !OPEN_ROLES.includes(role)) return res.status(400).json({ error: 'Send phoneNumber, region and a role of FARMER, HERDER or BUYER' })
  if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'Use a password of at least 8 characters' })
  if (await db.user.findUnique({ where: { phoneNumber } })) return res.status(409).json({ error: 'That number is already registered' })
  const user = await db.user.create({ data: { phoneNumber, role, region, password: await bcrypt.hash(password, 10) } })
  res.status(201).json({ token: tokenFor(user) })
}))

app.post('/api/auth/login', route(async (req, res) => {
  const { phoneNumber = '', password = '' } = req.body
  const user = await db.user.findUnique({ where: { phoneNumber: String(phoneNumber) } })
  if (!user?.password || !(await bcrypt.compare(String(password), user.password))) return res.status(401).json({ error: 'Wrong number or password' })
  res.json({ token: tokenFor(user) })
}))

app.get('/api/reports', route(async (_req, res) => {
  const reports = await db.uSSD_Report.findMany({ take: 100, orderBy: { timestamp: 'desc' }, include: { user: { select: { region: true } } } })
  res.json(reports.map((r: any) => ({ id: r.id, status: r.status, lat: r.latitude, lng: r.longitude, region: r.user.region, at: r.timestamp })))
}))

app.get('/api/marketplace', route(async (_req, res) => {
  res.json(await db.marketplace_Listing.findMany({ where: { status: 'AVAILABLE' }, include: { seller: { select: { region: true } } } }))
}))

app.post('/api/marketplace/:id/reserve', route(async (req, res) => {
  try { jwt.verify((req.headers.authorization ?? '').replace('Bearer ', ''), JWT_SECRET) } catch { return res.status(401).json({ error: 'Sign in first' }) }
  // Changing only listings that are still available stops two buyers taking the same one.
  const { count } = await db.marketplace_Listing.updateMany({ where: { id: req.params.id, status: 'AVAILABLE' }, data: { status: 'SOLD' } })
  if (count === 0) return res.status(409).json({ error: 'Someone else has already reserved this' })
  res.json({ reserved: true })
}))

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on the server' })
})

app.listen(Number(PORT), () => console.log(`AmaniYield server on port ${PORT}`))
