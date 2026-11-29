// @vitest-environment node
// Printing the kitchen ticket replaces the physical ficha: while the option is on, new orders take no token.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createProfile, createTestDb, type TestDb } from './db.ts'

type Json = Record<string, any>

let db: TestDb
let admin: string
let productId: string
let waiterSecret: string
let shiftToken: string

async function rpc(sql: string, params: unknown[] = []): Promise<Json> {
  const res = await db.query<{ r: Json }>(`select ${sql} as r`, params)
  return res.rows[0].r
}

async function createOrder(table: number): Promise<string> {
  await asAnon(db)
  const res = await rpc('public.device_create_order($1, $2, $3, $4, $5::jsonb)', [
    waiterSecret,
    shiftToken,
    table,
    null,
    JSON.stringify([{ product_id: productId, quantity: 1 }]),
  ])
  return res.order_id as string
}

async function tokenOf(orderId: string): Promise<number | null> {
  await asSuperuser(db)
  const res = await db.query<{ token: number | null }>(`select token from public.orders where id = $1`, [orderId])
  return res.rows[0].token
}

async function freeToken(): Promise<number | null> {
  await asSuperuser(db)
  const res = await db.query<{ n: number | null }>(`select public.free_order_token() as n`)
  return res.rows[0].n
}

async function setPrinting(autoPrintTickets: boolean) {
  await asUser(db, admin)
  return rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [false, autoPrintTickets])
}

beforeEach(async () => {
  db = await createTestDb()
  await asSuperuser(db)
  const category = await db.query<{ id: string }>(
    `insert into public.categories (name, sort_order) values ('Hamburguesas', 101) returning id`,
  )
  productId = (
    await db.query<{ id: string }>(
      `insert into public.products (category_id, name, price_cents, active, variants) values ($1, 'Hamburguesa', 8000, true, '{}') returning id`,
      [category.rows[0].id],
    )
  ).rows[0].id

  admin = await createProfile(db, { role: 'admin', fullName: 'Admin' })
  await asUser(db, admin)
  const waiterId = (await rpc('public.admin_create_waiter($1, $2)', ['Luis', '1234'])).waiter_id
  waiterSecret = (await rpc('public.admin_register_device($1)', ['Tablet 1'])).device_secret
  await asAnon(db)
  shiftToken = (await rpc('public.device_start_shift($1, $2, $3)', [waiterSecret, waiterId, '1234'])).token
}, 60_000)

afterEach(async () => {
  await db.close()
})

describe('fichas with kitchen ticket printing', () => {
  it('keeps handing out the lowest free ficha while the option is off', async () => {
    const a = await createOrder(1)
    const b = await createOrder(2)
    expect([await tokenOf(a), await tokenOf(b)]).toEqual([1, 2])
    expect(await freeToken()).toBe(3)
  })

  it('gives no ficha to an order created while the option is on', async () => {
    expect(await setPrinting(true)).toEqual({ auto_open_kitchen: false, auto_print_tickets: true })
    const a = await createOrder(1)
    expect(await tokenOf(a)).toBeNull()
    expect(await freeToken()).toBeNull()
  })

  it('hands fichas out again as soon as the option goes off', async () => {
    await setPrinting(true)
    const without = await createOrder(1)
    expect(await tokenOf(without)).toBeNull()
    await setPrinting(false)
    const withToken = await createOrder(2)
    expect(await tokenOf(withToken)).toBe(1)
    expect(await freeToken()).toBe(2)
  })

  it('keeps the ficha an open order already had when the option turns on', async () => {
    const before = await createOrder(1)
    expect(await tokenOf(before)).toBe(1)
    await setPrinting(true)
    expect(await tokenOf(before)).toBe(1)
    const after = await createOrder(2)
    expect(await tokenOf(after)).toBeNull()
  })

  it('does not consume the pool with tokenless orders, and frees fichas as usual', async () => {
    const first = await createOrder(1)
    await setPrinting(true)
    await createOrder(2)
    await createOrder(3)
    await setPrinting(false)
    const next = await createOrder(4)
    expect(await tokenOf(next)).toBe(2)
    await asAnon(db)
    await rpc('public.device_cancel_order($1, $2, $3)', [waiterSecret, shiftToken, first])
    expect(await freeToken()).toBe(1)
  })
})
