import {
  commitTransaction,
  initTransaction,
  killTransaction,
  type Endpoint,
  type PayloadRequest,
} from 'payload'

import type { FinanceEntry, FinanceSubscription } from '../payload-types'

/**
 * Adds each active subscription to the month's expenses, once.
 *
 * `addedThrough` on a subscription is the last month ("2027-01") it was added
 * to. A row deleted by hand therefore stays deleted, and months that passed
 * without a visit are filled in on the next one. Months before the current one
 * are never changed by editing, pausing or removing a subscription.
 */

const TIMEZONE = 'Africa/Lagos'
const MAX_MONTHS_TO_FILL = 24

/** Today as "2027-01-31", on the owner's calendar. */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date())

const shift = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number)
  const index = y * 12 + (m - 1) + by
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** The billing day in that month; the 31st becomes the last day of a shorter month. */
const billingDate = (month: string, day: number) => {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`
}

const access = (req: PayloadRequest) => ({ req, overrideAccess: false, depth: 0 }) as const

async function rowFor(req: PayloadRequest, id: number, month: string): Promise<FinanceEntry | undefined> {
  const [year, number] = month.split('-').map(Number)
  const { docs } = await req.payload.find({
    collection: 'finance-entries',
    where: { and: [{ subscription: { equals: id } }, { year: { equals: year } }, { month: { equals: number } }] },
    limit: 1,
    ...access(req),
  })
  return docs[0]
}

async function fill(req: PayloadRequest, sub: FinanceSubscription, current: string) {
  const earliest = shift(current, 1 - MAX_MONTHS_TO_FILL)
  let month = sub.addedThrough ? shift(sub.addedThrough, 1) : current
  if (month < earliest) month = earliest
  if (month > current) return

  for (; month <= current; month = shift(month, 1)) {
    if (await rowFor(req, sub.id, month)) continue
    const [year, number] = month.split('-').map(Number)
    await req.payload.create({
      collection: 'finance-entries',
      data: {
        kind: 'expense',
        source: sub.name,
        amount: sub.amount,
        tag: 'Subscriptions',
        date: billingDate(month, sub.day),
        year,
        month: number,
        subscription: sub.id,
      },
      ...access(req),
    })
  }
  await req.payload.update({ collection: 'finance-subscriptions', id: sub.id, data: { addedThrough: current }, ...access(req) })
}

/** Takes this month's row out again, unless the billing day has already come (then it was paid). */
async function dropUnpaid(req: PayloadRequest, id: number, date: string) {
  const row = await rowFor(req, id, date.slice(0, 7))
  if (row && (!row.date || row.date > date)) {
    await req.payload.delete({ collection: 'finance-entries', id: row.id, ...access(req) })
  }
}

export async function syncSubscriptions(req: PayloadRequest, date: string) {
  const { docs } = await req.payload.find({
    collection: 'finance-subscriptions',
    where: { active: { equals: true } },
    sort: 'day',
    limit: 0,
    ...access(req),
  })
  for (const sub of docs) await fill(req, sub, date.slice(0, 7))
}

export type SubscriptionInput = { id?: number; name: string; amount: number; day: number; active: boolean }

export async function saveSubscription(req: PayloadRequest, input: SubscriptionInput, date: string) {
  const current = date.slice(0, 7)
  const data = { name: input.name, amount: input.amount, day: input.day, active: input.active }

  if (!input.id) {
    const created = await req.payload.create({
      collection: 'finance-subscriptions',
      data: { ...data, addedThrough: shift(current, -1) },
      ...access(req),
    })
    if (created.active) await fill(req, created, current)
    return
  }

  const before = await req.payload.findByID({ collection: 'finance-subscriptions', id: input.id, ...access(req) })
  // finish earlier months at the old price before changing anything
  if (before.active) await fill(req, before, current)
  const resumed = !before.active && data.active
  const after = await req.payload.update({
    collection: 'finance-subscriptions',
    id: input.id,
    data: resumed ? { ...data, addedThrough: shift(current, -1) } : data,
    ...access(req),
  })

  if (before.active && !after.active) return dropUnpaid(req, after.id, date)
  if (!after.active) return
  await fill(req, after, current)

  // carry over only what changed, so an edit made to the month's own row is kept
  const row = await rowFor(req, after.id, current)
  const change: Partial<Pick<FinanceEntry, 'source' | 'amount' | 'date'>> = {}
  if (before.name !== after.name) change.source = after.name
  if (before.amount !== after.amount) change.amount = after.amount
  if (before.day !== after.day) change.date = billingDate(current, after.day)
  if (row && Object.keys(change).length) {
    await req.payload.update({ collection: 'finance-entries', id: row.id, data: change, ...access(req) })
  }
}

export async function removeSubscription(req: PayloadRequest, id: number, date: string) {
  const sub = await req.payload.findByID({ collection: 'finance-subscriptions', id, ...access(req) })
  if (sub.active) {
    await fill(req, sub, date.slice(0, 7))
    await dropUnpaid(req, id, date)
  }
  await req.payload.delete({ collection: 'finance-subscriptions', id, ...access(req) })
}

// ---------- endpoints ----------

const parse = (body: unknown): SubscriptionInput | null => {
  const { id, name, amount, day, active } = (body ?? {}) as Record<string, unknown>
  if (id !== undefined && !Number.isInteger(id)) return null
  if (typeof name !== 'string' || !name.trim() || name.length > 200) return null
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return null
  if (!Number.isInteger(day) || (day as number) < 1 || (day as number) > 31) return null
  if (typeof active !== 'boolean') return null
  return { id: id as number | undefined, name: name.trim(), amount, day: day as number, active }
}

/** Signed-in only, and all or nothing: a failure part-way leaves no half-added month. */
const endpoint = (path: string, run: (req: PayloadRequest, body: unknown) => Promise<boolean>): Endpoint => ({
  path,
  method: 'post',
  handler: async (req) => {
    if (!req.user) return Response.json({ error: 'Sign in first.' }, { status: 403 })
    const body = await req.json?.().catch(() => null)
    const started = await initTransaction(req)
    try {
      const ok = await run(req, body)
      if (started) await commitTransaction(req)
      return ok ? Response.json({ ok: true }) : Response.json({ error: 'Check the details and try again.' }, { status: 400 })
    } catch (error) {
      if (started) await killTransaction(req)
      req.payload.logger.error({ err: error, msg: `finance-subscriptions${path} failed` })
      return Response.json({ error: 'That could not be saved.' }, { status: 500 })
    }
  },
})

export const subscriptionEndpoints: Endpoint[] = [
  endpoint('/sync', async (req) => {
    await syncSubscriptions(req, today())
    return true
  }),
  endpoint('/save', async (req, body) => {
    const input = parse(body)
    if (input) await saveSubscription(req, input, today())
    return Boolean(input)
  }),
  endpoint('/remove', async (req, body) => {
    const id = (body as { id?: unknown } | null)?.id
    if (!Number.isInteger(id)) return false
    await removeSubscription(req, id as number, today())
    return true
  }),
]
