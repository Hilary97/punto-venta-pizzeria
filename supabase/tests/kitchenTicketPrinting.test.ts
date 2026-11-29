// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createProfile, createTestDb, type TestDb } from './db.ts'

const ADMIN_ONLY = 'Solo un administrador puede cambiar las opciones de impresión de cocina.'
const LOGIN_FIRST = 'Debes iniciar sesión.'
const DEVICE_ERROR = 'Este dispositivo no está autorizado para pedidos.'
const NULL_ARGS = 'Indica las opciones de impresión de cocina.'

type Json = Record<string, any>

let db: TestDb
let admin: string
let cashier: string
let kitchenSecret: string
let revokedSecret: string

async function rpc(sql: string, params: unknown[] = []): Promise<Json> {
  const res = await db.query<{ r: Json }>(`select ${sql} as r`, params)
  return res.rows[0].r
}

async function settings(userId: string): Promise<Json> {
  await asUser(db, userId)
  return rpc('public.get_kitchen_ticket_printing()')
}

async function deviceSettings(secret: string | null): Promise<Json> {
  await asAnon(db)
  return rpc('public.device_kitchen_ticket_printing($1)', [secret])
}

async function setSettings(userId: string, autoOpenKitchen: boolean, autoPrintTickets: boolean) {
  await asUser(db, userId)
  return rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [autoOpenKitchen, autoPrintTickets])
}

beforeEach(async () => {
  db = await createTestDb()
  await asSuperuser(db)
  admin = await createProfile(db, { role: 'admin', fullName: 'Admin' })
  cashier = await createProfile(db, { role: 'cashier', fullName: 'Caja' })
  await asUser(db, admin)
  kitchenSecret = (await rpc('public.admin_register_device($1, $2)', ['Cocina', 'kitchen_grill'])).device_secret
  const doomed = await rpc('public.admin_register_device($1, $2)', ['Revocado', 'kitchen_pizza'])
  await rpc('public.admin_revoke_device($1)', [doomed.device_id])
  revokedSecret = doomed.device_secret
}, 60_000)

afterEach(async () => {
  await db.close()
})

describe('kitchen ticket printing defaults', () => {
  it('starts off and is readable by signed-in users', async () => {
    expect(await settings(admin)).toEqual({ auto_open_kitchen: false, auto_print_tickets: false })
    expect(await settings(cashier)).toEqual({ auto_open_kitchen: false, auto_print_tickets: false })
  })

  it('rejects a session without a user id', async () => {
    // An authenticated session whose JWT carries no sub (defense in depth;
    // the read is granted to authenticated only, so plain anon cannot even
    // execute it — covered in the admin_set block below).
    await asUser(db, '', 'authenticated')
    await expect(rpc('public.get_kitchen_ticket_printing()')).rejects.toThrow(LOGIN_FIRST)
  })
})

describe('admin_set_kitchen_ticket_printing', () => {
  it('lets an admin set both flags and read them back', async () => {
    await expect(setSettings(admin, true, true)).resolves.toEqual({
      auto_open_kitchen: true,
      auto_print_tickets: true,
    })
    expect(await settings(admin)).toEqual({ auto_open_kitchen: true, auto_print_tickets: true })
    expect(await settings(cashier)).toEqual({ auto_open_kitchen: true, auto_print_tickets: true })

    await expect(setSettings(admin, true, false)).resolves.toEqual({
      auto_open_kitchen: true,
      auto_print_tickets: false,
    })
    expect(await settings(admin)).toEqual({ auto_open_kitchen: true, auto_print_tickets: false })
  })

  it('rejects a non-admin and leaves the settings unchanged', async () => {
    await expect(setSettings(cashier, true, true)).rejects.toThrow(ADMIN_ONLY)
    expect(await settings(admin)).toEqual({ auto_open_kitchen: false, auto_print_tickets: false })

    await asAnon(db)
    await expect(rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [true, true])).rejects.toThrow()
    await expect(rpc('public.get_kitchen_ticket_printing()')).rejects.toThrow()
    expect(await settings(admin)).toEqual({ auto_open_kitchen: false, auto_print_tickets: false })
  })

  it('rejects null arguments and leaves the settings unchanged', async () => {
    await asUser(db, admin)
    await expect(rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [null, true])).rejects.toThrow(NULL_ARGS)
    await expect(rpc('public.admin_set_kitchen_ticket_printing($1, $2)', [true, null])).rejects.toThrow(NULL_ARGS)
    expect(await settings(admin)).toEqual({ auto_open_kitchen: false, auto_print_tickets: false })
  })
})

describe('device_kitchen_ticket_printing', () => {
  it('returns the flags for an authorized device secret', async () => {
    await expect(deviceSettings(kitchenSecret)).resolves.toEqual({
      auto_open_kitchen: false,
      auto_print_tickets: false,
    })

    await setSettings(admin, true, true)
    await expect(deviceSettings(kitchenSecret)).resolves.toEqual({
      auto_open_kitchen: true,
      auto_print_tickets: true,
    })
  })

  it('rejects an unknown or revoked secret', async () => {
    await expect(deviceSettings('nope')).rejects.toThrow(DEVICE_ERROR)
    await expect(deviceSettings(null)).rejects.toThrow(DEVICE_ERROR)
    await expect(deviceSettings(revokedSecret)).rejects.toThrow(DEVICE_ERROR)
  })
})

describe('kitchen_ticket_printing table', () => {
  it('is not readable or writable by clients', async () => {
    await asUser(db, admin)
    await expect(db.query(`select * from public.kitchen_ticket_printing`)).rejects.toThrow()
    await expect(db.query(`update public.kitchen_ticket_printing set auto_print_tickets = true`)).rejects.toThrow()
  })

  it('rejects a non-true id', async () => {
    await asSuperuser(db)
    await expect(
      db.query(`insert into public.kitchen_ticket_printing (id) values (false)`),
    ).rejects.toThrow()
    await expect(
      db.query(`update public.kitchen_ticket_printing set id = false`),
    ).rejects.toThrow()
    const remaining = await db.query<{ n: number }>(`select count(*)::int as n from public.kitchen_ticket_printing`)
    expect(remaining.rows[0].n).toBe(1)
  })
})
