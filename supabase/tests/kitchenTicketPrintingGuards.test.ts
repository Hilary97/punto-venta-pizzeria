// @vitest-environment node
// Guards for the kitchen ticket printing settings (S8): the table is unreachable, the read RPC needs a
// session or a live device secret, and only an admin writes.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createProfile, createTestDb, type TestDb } from './db.ts'

const ADMIN_ONLY = 'Solo un administrador puede cambiar las opciones de impresión de cocina.'
const LOGIN_FIRST = 'Debes iniciar sesión.'
const DEVICE_ERROR = 'Este dispositivo no está autorizado para pedidos.'

let db: TestDb
let admin: string
let cashier: string
let secret: string

async function rpc<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
  const res = await db.query<{ r: T }>(`select ${sql} as r`, params)
  return res.rows[0].r
}

async function snapshot(): Promise<string> {
  await asSuperuser(db)
  const res = await db.query<{ h: string }>(
    `select md5(coalesce(string_agg(row_to_json(t)::text, '|'), '')) as h from public.kitchen_ticket_printing t`,
  )
  return res.rows[0].h
}

beforeEach(async () => {
  db = await createTestDb()
  await asSuperuser(db)
  admin = await createProfile(db, { role: 'admin', fullName: 'Admin' })
  cashier = await createProfile(db, { role: 'cashier', fullName: 'Caja' })
  await asUser(db, admin)
  secret = (await rpc<{ device_secret: string; device_id: string }>('public.admin_register_device($1, $2)', ['Cocina', 'kitchen_grill'])).device_secret
}, 60_000)

afterEach(async () => {
  await db.close()
})

describe('S8 table shape', () => {
  it('has RLS enabled with zero policies and no client privileges', async () => {
    await asSuperuser(db)
    const rls = await db.query<{ relrowsecurity: boolean }>(
      `select relrowsecurity from pg_class where oid = 'public.kitchen_ticket_printing'::regclass`,
    )
    expect(rls.rows[0].relrowsecurity).toBe(true)
    const policies = await db.query<{ n: number }>(
      `select count(*)::int as n from pg_policies where schemaname = 'public' and tablename = 'kitchen_ticket_printing'`,
    )
    expect(policies.rows[0].n).toBe(0)
    for (const role of ['anon', 'authenticated']) {
      for (const priv of ['select', 'insert', 'update', 'delete']) {
        const p = await db.query<{ ok: boolean }>(`select has_table_privilege($1, 'public.kitchen_ticket_printing', $2) as ok`, [
          role,
          priv,
        ])
        expect(`${role}:${priv}:${p.rows[0].ok}`).toBe(`${role}:${priv}:false`)
      }
    }
  })

  it('defaults both flags off in one row', async () => {
    await asSuperuser(db)
    const rows = await db.query<{ auto_open_kitchen: boolean; auto_print_tickets: boolean }>(
      `select auto_open_kitchen, auto_print_tickets from public.kitchen_ticket_printing`,
    )
    expect(rows.rows).toEqual([{ auto_open_kitchen: false, auto_print_tickets: false }])
  })
})

describe('S8 read guard and function ACLs', () => {
  it('rejects anon on get_ (not executable at all, or guarded)', async () => {
    await asSuperuser(db)
    const acl = await db.query<{ ok: boolean }>(
      `select has_function_privilege('anon', 'public.get_kitchen_ticket_printing()', 'execute') as ok`,
    )
    expect(acl.rows[0].ok).toBe(false)
    await asAnon(db)
    await expect(rpc('public.get_kitchen_ticket_printing()')).rejects.toThrow()
  })

  it('pins search_path on all three functions', async () => {
    await asSuperuser(db)
    const rows = await db.query<{ proname: string; proconfig: string[] | null; prosecdef: boolean }>(
      `select p.proname, p.proconfig, p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in
       ('get_kitchen_ticket_printing','admin_set_kitchen_ticket_printing','device_kitchen_ticket_printing')
       order by p.proname`,
    )
    expect(rows.rows.map((r) => r.prosecdef)).toEqual([true, true, true])
    for (const row of rows.rows) expect(row.proconfig).toContain('search_path=public')
  })

  it('returns only the two flags to a signed-in cashier, and raises for a session without sub', async () => {
    await asUser(db, cashier)
    expect(Object.keys(await rpc('public.get_kitchen_ticket_printing()')).sort()).toEqual([
      'auto_open_kitchen',
      'auto_print_tickets',
    ])
    await asUser(db, '', 'authenticated')
    await expect(rpc('public.get_kitchen_ticket_printing()')).rejects.toThrow(LOGIN_FIRST)
  })
})

describe('S8 admin-only write', () => {
  it('rejects cashier with the exact message, errcode 42501, and byte-identical data', async () => {
    const before = await snapshot()
    await asUser(db, cashier)
    let caught: { message: string; code?: string } | null = null
    try {
      await rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [true, true])
    } catch (err) {
      caught = err as { message: string; code?: string }
    }
    expect(caught).not.toBeNull()
    expect(caught?.message).toContain(ADMIN_ONLY)
    expect(caught?.code).toBe('42501')
    expect(await snapshot()).toBe(before)
    await asUser(db, admin)
    expect(await rpc('public.get_kitchen_ticket_printing()')).toEqual({
      auto_open_kitchen: false,
      auto_print_tickets: false,
    })
  })

  it('rejects anon write and leaves data unchanged', async () => {
    const before = await snapshot()
    await asAnon(db)
    await expect(rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [true, true])).rejects.toThrow()
    expect(await snapshot()).toBe(before)
  })

  it('rejects a cashier direct table update/insert and leaves data unchanged', async () => {
    const before = await snapshot()
    await asUser(db, cashier)
    await expect(db.query(`update public.kitchen_ticket_printing set auto_print_tickets = true`)).rejects.toThrow()
    await expect(db.query(`insert into public.kitchen_ticket_printing (id) values (false)`)).rejects.toThrow()
    expect(await snapshot()).toBe(before)
  })

  it('lets an admin flip both flags and keeps one row', async () => {
    const before = await snapshot()
    await asUser(db, admin)
    await rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [false, true])
    expect(await rpc('public.get_kitchen_ticket_printing()')).toEqual({ auto_open_kitchen: false, auto_print_tickets: true })
    expect(await snapshot()).not.toBe(before)
    await asSuperuser(db)
    const n = await db.query<{ n: number }>(`select count(*)::int as n from public.kitchen_ticket_printing`)
    expect(n.rows[0].n).toBe(1)
  })
})

describe('S8 device read path', () => {
  it('accepts a live secret from anon and rejects unknown/revoked/empty secrets', async () => {
    await asUser(db, admin)
    await rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [true, false])
    const doomed = await rpc<any>('public.admin_register_device($1, $2)', ['Revocado', 'kitchen_pizza'])
    await rpc('public.admin_revoke_device($1)', [doomed.device_id])

    await asAnon(db)
    expect(await rpc('public.device_kitchen_ticket_printing($1)', [secret])).toEqual({
      auto_open_kitchen: true,
      auto_print_tickets: false,
    })
    for (const bad of [null, '', 'short', 'x'.repeat(64), doomed.device_secret]) {
      await expect(rpc('public.device_kitchen_ticket_printing($1)', [bad])).rejects.toThrow(DEVICE_ERROR)
    }
  })

  it('cannot write: no argument of the device read changes a flag', async () => {
    const before = await snapshot()
    await asAnon(db)
    for (const attempt of ['true', "'auto_print_tickets=true'", 'null']) {
      await expect(rpc(`public.device_kitchen_ticket_printing(${attempt})`)).rejects.toThrow()
    }
    expect(await snapshot()).toBe(before)
  })

  it('does not hand the setting to an anon caller with a revoked secret even after a valid one', async () => {
    const doomed = await rpc<any>('public.admin_register_device($1, $2)', ['Revocado', 'kitchen_pizza'])
    await rpc('public.admin_revoke_device($1)', [doomed.device_id])
    await asAnon(db)
    await expect(rpc('public.device_kitchen_ticket_printing($1)', [doomed.device_secret])).rejects.toThrow(DEVICE_ERROR)
  })
})
