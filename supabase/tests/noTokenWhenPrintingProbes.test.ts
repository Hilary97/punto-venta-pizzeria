// @vitest-environment node
// Independent verifier probes for S9/T6: no ficha while kitchen ticket printing is on.
import { afterEach, describe, expect, it } from 'vitest'
import { applyMigration, asAnon, asSuperuser, asUser, createProfile, createTestDb, type TestDb } from './db.ts'

type Json = Record<string, any>

interface Harness {
  db: TestDb
  admin: string
  productId: string
  waiterSecret: string
  shiftToken: string
  customer: () => string
}

async function rpc(h: { db: TestDb }, sql: string, params: unknown[] = []): Promise<Json> {
  const res = await h.db.query<{ r: Json }>(`select ${sql} as r`, params)
  return res.rows[0].r
}

async function bootstrap(options: { before?: string } = {}): Promise<Harness> {
  const db = await createTestDb(options)
  await asSuperuser(db)
  const cat = await db.query<{ id: string }>(
    `insert into public.categories (name, sort_order) values ('Hamburguesas', 101) returning id`,
  )
  const product = await db.query<{ id: string }>(
    `insert into public.products (category_id, name, price_cents, active, variants) values ($1, 'Hamburguesa', 8000, true, '{}') returning id`,
    [cat.rows[0].id],
  )
  const admin = await createProfile(db, { role: 'admin', fullName: 'Admin' })
  await asUser(db, admin)
  const waiterId = (await rpc({ db }, 'public.admin_create_waiter($1, $2)', ['Luis', '1234'])).waiter_id
  const waiterSecret = (await rpc({ db }, 'public.admin_register_device($1)', ['Tablet 1'])).device_secret
  await asAnon(db)
  const shiftToken = (await rpc({ db }, 'public.device_start_shift($1, $2, $3)', [waiterSecret, waiterId, '1234'])).token
  let seq = 0
  return { db, admin, productId: product.rows[0].id, waiterSecret, shiftToken, customer: () => `Cliente ${++seq}` }
}

const burger = (h: Harness) => JSON.stringify([{ product_id: h.productId, quantity: 1 }])

async function createOrder(h: Harness, table: number | null = null, scheduledFor: string | null = null): Promise<string> {
  await asAnon(h.db)
  const res = await rpc(
    h,
    'public.device_create_order($1, $2, $3, $4, $5::jsonb, $6, $7::timestamptz)',
    [h.waiterSecret, h.shiftToken, table, table === null ? h.customer() : null, burger(h), null, scheduledFor],
  )
  return res.order_id as string
}

async function addItems(h: Harness, orderId: string) {
  await asAnon(h.db)
  await rpc(h, 'public.device_add_order_items($1, $2, $3, $4::jsonb)', [
    h.waiterSecret,
    h.shiftToken,
    orderId,
    burger(h),
  ])
}

async function tokenOf(h: Harness, orderId: string): Promise<number | null> {
  await asSuperuser(h.db)
  const res = await h.db.query<{ token: number | null; queued_at: string | null }>(
    `select token, queued_at::text from public.orders where id = $1`,
    [orderId],
  )
  return res.rows[0].token
}

async function freeToken(h: Harness): Promise<number | null> {
  await asSuperuser(h.db)
  return (await h.db.query<{ n: number | null }>(`select public.free_order_token() as n`)).rows[0].n
}

async function setPrinting(h: Harness, autoPrintTickets: boolean) {
  await asUser(h.db, h.admin)
  return rpc(h, 'public.admin_set_kitchen_ticket_printing($1, $2)', [false, autoPrintTickets])
}

const AT = (hhmm: string) => `2099-06-15T${hhmm}:00-06:00`

async function setClock(h: Harness, hhmm: string) {
  await asSuperuser(h.db)
  await h.db.exec(`create or replace function public.app_now() returns timestamptz
    language sql stable as $$ select '${AT(hhmm)}'::timestamptz $$`)
}

const harnesses: Harness[] = []
afterEach(async () => {
  for (const h of harnesses.splice(0)) await h.db.close()
})

async function fresh(options: { before?: string } = {}) {
  const h = await bootstrap(options)
  harnesses.push(h)
  return h
}

describe('S9 verifier probes: token allocation with kitchen ticket printing', () => {
  it('P1: device_create_order stores a null token and the pool stays untouched while the option is on', async () => {
    const h = await fresh()
    expect(await setPrinting(h, true)).toEqual({ auto_open_kitchen: false, auto_print_tickets: true })
    const a = await createOrder(h, 1)
    const b = await createOrder(h, 2)
    expect([await tokenOf(h, a), await tokenOf(h, b)]).toEqual([null, null])
    expect(await freeToken(h)).toBeNull()
    await asSuperuser(h.db)
    const open = await h.db.query<{ n: number }>(`select count(*)::int as n from public.orders where token is not null`)
    expect(open.rows[0].n).toBe(0)
  })

  it('P2: a scheduled order released into the queue while the option is on takes no token', async () => {
    const h = await fresh()
    await setClock(h, '12:00')
    const scheduled = await createOrder(h, 1, AT('14:00'))
    expect(await tokenOf(h, scheduled)).toBeNull() // waiting: outside the lead window
    await setPrinting(h, true)
    await setClock(h, '13:50') // inside the 20-minute lead window, so it is due
    await asSuperuser(h.db)
    await rpc(h, 'public.release_scheduled_orders()')
    await asSuperuser(h.db)
    const row = (
      await h.db.query<{ token: number | null; queued_at: string | null }>(
        `select token, queued_at::text from public.orders where id = $1`,
        [scheduled],
      )
    ).rows[0]
    expect(row.queued_at).not.toBeNull() // it really entered the queue
    expect(row.token).toBeNull()
    expect(await freeToken(h)).toBeNull()
  })

  it('P2b: the same released scheduled order does take the lowest ficha when the option is off', async () => {
    const h = await fresh()
    await setClock(h, '12:00')
    const scheduled = await createOrder(h, 1, AT('14:00'))
    expect(await tokenOf(h, scheduled)).toBeNull()
    await setClock(h, '13:50')
    await asSuperuser(h.db)
    await rpc(h, 'public.release_scheduled_orders()')
    expect(await tokenOf(h, scheduled)).toBe(1)
  })

  it('P3: adding items to an open tokenless order does not acquire a ficha', async () => {
    const h = await fresh()
    await setPrinting(h, true)
    const order = await createOrder(h, 1)
    await addItems(h, order)
    expect(await tokenOf(h, order)).toBeNull()
    await asSuperuser(h.db)
    const lines = await h.db.query<{ n: number }>(
      `select coalesce(sum(quantity), 0)::int as n from public.order_items where order_id = $1`,
      [order],
    )
    expect(lines.rows[0].n).toBe(2) // the items really were added (same line, quantity 2)
    expect(await freeToken(h)).toBeNull()
  })

  it('P4: an order that already holds a ficha keeps it, and keeps it while items are added, when the option turns on', async () => {
    const h = await fresh()
    const held = await createOrder(h, 1)
    expect(await tokenOf(h, held)).toBe(1)
    await setPrinting(h, true)
    expect(await tokenOf(h, held)).toBe(1)
    await addItems(h, held)
    expect(await tokenOf(h, held)).toBe(1)
    const after = await createOrder(h, 2)
    expect(await tokenOf(h, after)).toBeNull()
  })

  it('P5: switching the option off restores allocation from the lowest free ficha', async () => {
    const h = await fresh()
    const first = await createOrder(h, 1) // 1
    await setPrinting(h, true)
    await createOrder(h, 2)
    await createOrder(h, 3)
    expect(await freeToken(h)).toBeNull()
    await setPrinting(h, false)
    expect(await freeToken(h)).toBe(2)
    const next = await createOrder(h, 4)
    expect(await tokenOf(h, next)).toBe(2)
    // a ficha freed by cancelling comes back first
    await asAnon(h.db)
    await rpc(h, 'public.device_cancel_order($1, $2, $3)', [h.waiterSecret, h.shiftToken, first])
    expect(await freeToken(h)).toBe(1)
  })

  it('P6: the in-service token index never holds two orders with the same token (pool exhausted, then duplicates refused)', async () => {
    const h = await fresh()
    await asSuperuser(h.db)
    for (let i = 0; i < 50; i++) {
      const res = await h.db.query<{ token: number | null }>(
        `insert into public.orders (table_number, customer_name, created_by) values ($1, $2, $3) returning token`,
        [(i % 9) + 1, `Pedido ${i + 1}`, h.admin],
      )
      expect(res.rows[0].token).toBe(i + 1)
    }
    const over = await h.db.query<{ token: number | null }>(
      `insert into public.orders (table_number, customer_name, created_by) values (1, 'Sin ficha', $1) returning token`,
      [h.admin],
    )
    expect(over.rows[0].token).toBeNull() // 1..50 exhausted: no token, as before this change
    const dup = await h.db.query<{ n: number }>(
      `select count(*)::int as n from (
         select token from public.orders
         where token is not null and (status = 'open' or (status = 'paid' and served_at is null))
         group by token having count(*) > 1) d`,
    )
    expect(dup.rows[0].n).toBe(0)
    await expect(
      h.db.query(`update public.orders set token = 1 where customer_name = 'Sin ficha'`),
    ).rejects.toThrow(/duplicate key|orders_in_service_token_key/i)
  })

  it('P7: fail-safe — with no kitchen_ticket_printing row allocation behaves as before, not an error', async () => {
    const h = await fresh()
    await asSuperuser(h.db)
    await h.db.exec('delete from public.kitchen_ticket_printing')
    expect(await freeToken(h)).toBe(1)
    const order = await createOrder(h, 1)
    expect(await tokenOf(h, order)).toBe(1)
    const second = await createOrder(h, 2)
    expect(await tokenOf(h, second)).toBe(2)
  })

  it('P8: the grants are unchanged — anon and authenticated cannot execute free_order_token()', async () => {
    const h = await fresh()
    await asAnon(h.db)
    await expect(h.db.query('select public.free_order_token()')).rejects.toThrow(/permission denied/i)
    await asUser(h.db, h.admin)
    await expect(h.db.query('select public.free_order_token()')).rejects.toThrow(/permission denied/i)
  })

  it('P9: on the baseline schema (this migration absent) the option does NOT pause allocation', async () => {
    const h = await fresh({ before: '20261205120000_no_token_when_printing.sql' })
    await setPrinting(h, true)
    const a = await createOrder(h, 1)
    const b = await createOrder(h, 2)
    // baseline: tokens are still handed out with the option on, which is what this change alters
    expect([await tokenOf(h, a), await tokenOf(h, b)]).toEqual([1, 2])
  })

  it('P10: with the option off, allocation is identical on the baseline and on the change', async () => {
    const base = await fresh({ before: '20261205120000_no_token_when_printing.sql' })
    const cand = await fresh()
    const seq = async (h: Harness) => {
      const out: (number | null)[] = []
      for (const table of [1, 2, 3]) out.push(await tokenOf(h, await createOrder(h, table)))
      out.push(await freeToken(h))
      await asAnon(h.db)
      await rpc(h, 'public.device_cancel_order($1, $2, $3)', [h.waiterSecret, h.shiftToken, (await (async () => {
        await asSuperuser(h.db)
        return (await h.db.query<{ id: string }>(`select id from public.orders where token = 2`)).rows[0].id
      })())])
      out.push(await freeToken(h))
      return out
    }
    expect(await seq(base)).toEqual([1, 2, 3, 4, 2])
    expect(await seq(cand)).toEqual([1, 2, 3, 4, 2])
  })
})
