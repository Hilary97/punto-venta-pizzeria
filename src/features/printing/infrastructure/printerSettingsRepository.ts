import { z } from 'zod'
import { getSupabaseClient } from '../../../shared/supabase/client'
import { parseRpcResult } from '../../../shared/supabase/rpc'

const printerSettingsSchema = z.object({
  auto_open_kitchen: z.boolean(),
  auto_print_tickets: z.boolean(),
})

const LOAD_ERROR = 'No se pudo cargar las opciones de impresión de cocina.'
const SAVE_ERROR = 'No se pudieron guardar las opciones de impresión de cocina.'

/** Whether opening the kitchen screen after sending an order and the per-arrival ticket printing are on. */
export interface PrinterSettings {
  autoOpenKitchen: boolean
  autoPrintTickets: boolean
}

/** Signed-in kitchen/POS users. */
export async function fetchPrinterSettings(): Promise<PrinterSettings> {
  const { data, error } = await getSupabaseClient().rpc('get_kitchen_ticket_printing')
  const row = parseRpcResult(printerSettingsSchema, data, error, LOAD_ERROR)
  return { autoOpenKitchen: row.auto_open_kitchen, autoPrintTickets: row.auto_print_tickets }
}

/** An authorized device (kitchen/POS device secret, same validation as the other device_* RPCs). */
export async function fetchDevicePrinterSettings(secret: string): Promise<PrinterSettings> {
  const { data, error } = await getSupabaseClient().rpc('device_kitchen_ticket_printing', { p_device_secret: secret })
  const row = parseRpcResult(printerSettingsSchema, data, error, LOAD_ERROR)
  return { autoOpenKitchen: row.auto_open_kitchen, autoPrintTickets: row.auto_print_tickets }
}

/** Admin only; the server validates the guard. */
export async function setPrinterSettings(settings: PrinterSettings): Promise<PrinterSettings> {
  const { data, error } = await getSupabaseClient().rpc('admin_set_kitchen_ticket_printing', {
    p_auto_open_kitchen: settings.autoOpenKitchen,
    p_auto_print_tickets: settings.autoPrintTickets,
  })
  const row = parseRpcResult(printerSettingsSchema, data, error, SAVE_ERROR)
  return { autoOpenKitchen: row.auto_open_kitchen, autoPrintTickets: row.auto_print_tickets }
}
