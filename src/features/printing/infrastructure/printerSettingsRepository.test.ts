import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchDevicePrinterSettings, fetchPrinterSettings, setPrinterSettings } from './printerSettingsRepository'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('../../../shared/supabase/client', () => ({
  getSupabaseClient: () => ({ rpc }),
}))

beforeEach(() => {
  rpc.mockReset()
})

describe('fetchPrinterSettings', () => {
  it('reads and maps the flags', async () => {
    rpc.mockResolvedValue({ data: { auto_open_kitchen: true, auto_print_tickets: false }, error: null })

    await expect(fetchPrinterSettings()).resolves.toEqual({ autoOpenKitchen: true, autoPrintTickets: false })
    expect(rpc).toHaveBeenCalledWith('get_kitchen_ticket_printing')
  })

  it('rejects an unexpected payload', async () => {
    rpc.mockResolvedValue({ data: { other: 1 }, error: null })

    await expect(fetchPrinterSettings()).rejects.toThrow('No se pudo cargar las opciones de impresión de cocina.')
  })
})

describe('fetchDevicePrinterSettings', () => {
  it('sends the device secret and maps the flags', async () => {
    rpc.mockResolvedValue({ data: { auto_open_kitchen: false, auto_print_tickets: true }, error: null })

    await expect(fetchDevicePrinterSettings('sec')).resolves.toEqual({
      autoOpenKitchen: false,
      autoPrintTickets: true,
    })
    expect(rpc).toHaveBeenCalledWith('device_kitchen_ticket_printing', { p_device_secret: 'sec' })
  })

  it('surfaces the server message', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'Este dispositivo no está autorizado para pedidos.' } })

    await expect(fetchDevicePrinterSettings('sec')).rejects.toThrow(
      'Este dispositivo no está autorizado para pedidos.',
    )
  })
})

describe('setPrinterSettings', () => {
  it('sends both flags and returns the saved values', async () => {
    rpc.mockResolvedValue({ data: { auto_open_kitchen: true, auto_print_tickets: true }, error: null })

    await expect(setPrinterSettings({ autoOpenKitchen: true, autoPrintTickets: true })).resolves.toEqual({
      autoOpenKitchen: true,
      autoPrintTickets: true,
    })
    expect(rpc).toHaveBeenCalledWith('admin_set_kitchen_ticket_printing', {
      p_auto_open_kitchen: true,
      p_auto_print_tickets: true,
    })
  })

  it('surfaces the server message and the fallback on a bad payload', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'Solo un administrador puede cambiar las opciones de impresión de cocina.' } })
    await expect(setPrinterSettings({ autoOpenKitchen: true, autoPrintTickets: true })).rejects.toThrow(
      'Solo un administrador puede cambiar las opciones de impresión de cocina.',
    )

    rpc.mockResolvedValue({ data: null, error: null })
    await expect(setPrinterSettings({ autoOpenKitchen: true, autoPrintTickets: true })).rejects.toThrow(
      'No se pudieron guardar las opciones de impresión de cocina.',
    )
  })
})
