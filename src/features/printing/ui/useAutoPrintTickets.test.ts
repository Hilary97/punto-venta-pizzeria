import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { KitchenOrder } from '../../kitchen/domain/kitchen'
import { printKitchenTicket } from './printTicket'
import { useAutoPrintTickets } from './useAutoPrintTickets'

vi.mock('./printTicket', () => ({
  printKitchenTicket: vi.fn().mockResolvedValue(undefined),
}))

function order(id: string, overrides: Partial<KitchenOrder> = {}): KitchenOrder {
  return {
    id,
    token: 7,
    tableNumber: 4,
    customerName: 'Ana',
    waiterName: 'Carlos',
    notes: null,
    createdAt: '2026-01-01T15:05:00Z',
    lines: [{ id: `${id}-l1`, productName: 'Hamburguesa', quantity: 1, type: 'product', pizza: null, notes: null, variant: null }],
    ...overrides,
  }
}

interface Props {
  orders: KitchenOrder[] | null
  enabled: boolean
}

beforeEach(() => {
  vi.mocked(printKitchenTicket).mockReset().mockResolvedValue(undefined)
})

describe('useAutoPrintTickets', () => {
  it('does not print the tickets already on the board when it opens', () => {
    const { rerender } = renderHook(({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'pizza' }), {
      initialProps: { orders: [order('a'), order('b')], enabled: true },
    })
    rerender({ orders: [order('a'), order('b')], enabled: true })
    expect(printKitchenTicket).not.toHaveBeenCalled()
  })

  it('prints only the ticket that arrives afterwards, with its turn and station', () => {
    const { rerender } = renderHook(({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'pizza' }), {
      initialProps: { orders: [order('a'), order('b')], enabled: true },
    })
    rerender({ orders: [order('a'), order('b'), order('c')], enabled: true })
    expect(printKitchenTicket).toHaveBeenCalledTimes(1)
    expect(printKitchenTicket).toHaveBeenCalledWith(expect.objectContaining({ id: 'c' }), { station: 'pizza', turn: 3 })
  })

  it('prints a ticket once even when the board reloads the same list', () => {
    const { rerender } = renderHook(({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'pizza' }), {
      initialProps: { orders: [order('a')], enabled: true },
    })
    rerender({ orders: [order('a'), order('b')], enabled: true })
    rerender({ orders: [order('a'), order('b')], enabled: true })
    rerender({ orders: [order('b'), order('a')], enabled: true })
    expect(printKitchenTicket).toHaveBeenCalledTimes(1)
    expect(printKitchenTicket).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }), { station: 'pizza', turn: 2 })
  })

  it('does not print while the option is off, and turning it on does not print the backlog', () => {
    const { rerender } = renderHook(({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'grill' }), {
      initialProps: { orders: [order('a')], enabled: false },
    })
    rerender({ orders: [order('a'), order('b')], enabled: false })
    rerender({ orders: [order('a'), order('b')], enabled: true })
    expect(printKitchenTicket).not.toHaveBeenCalled()
    rerender({ orders: [order('a'), order('b'), order('c')], enabled: true })
    expect(printKitchenTicket).toHaveBeenCalledTimes(1)
    expect(printKitchenTicket).toHaveBeenCalledWith(expect.objectContaining({ id: 'c' }), { station: 'grill', turn: 3 })
  })

  it('does not print a scheduled order waiting outside the queue', () => {
    const waiting = order('w', { waiting: true, token: null })
    const { rerender } = renderHook(({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'pizza' }), {
      initialProps: { orders: [] as KitchenOrder[], enabled: true },
    })
    rerender({ orders: [waiting], enabled: true })
    expect(printKitchenTicket).not.toHaveBeenCalled()
  })

  it('reports a failed print once and never retries that ticket', async () => {
    const onError = vi.fn()
    vi.mocked(printKitchenTicket).mockRejectedValueOnce(new Error('No se pudo imprimir el tique.'))
    const { rerender } = renderHook(
      ({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'pizza', onError }),
      { initialProps: { orders: [] as KitchenOrder[], enabled: true } },
    )
    rerender({ orders: [order('a')], enabled: true })
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith('No se pudo imprimir el tique.'))
    rerender({ orders: [order('a')], enabled: true })
    expect(printKitchenTicket).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('keeps printing the following tickets after one print fails', async () => {
    const onError = vi.fn()
    vi.mocked(printKitchenTicket).mockRejectedValueOnce(new Error('No se pudo imprimir el tique.'))
    const { rerender } = renderHook(
      ({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'pizza', onError }),
      { initialProps: { orders: [order('a')], enabled: true } },
    )
    rerender({ orders: [order('a'), order('b'), order('c')], enabled: true })
    await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(printKitchenTicket).toHaveBeenCalledTimes(2)
    expect(printKitchenTicket).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }), { station: 'pizza', turn: 2 })
    expect(printKitchenTicket).toHaveBeenCalledWith(expect.objectContaining({ id: 'c' }), { station: 'pizza', turn: 3 })
  })

  it('waits for the first load before treating the list as a baseline', () => {
    const { rerender } = renderHook(({ orders, enabled }: Props) => useAutoPrintTickets({ orders, enabled, station: 'pizza' }), {
      initialProps: { orders: null as KitchenOrder[] | null, enabled: true },
    })
    expect(printKitchenTicket).not.toHaveBeenCalled()
    rerender({ orders: [order('a')], enabled: true })
    expect(printKitchenTicket).not.toHaveBeenCalled()
    rerender({ orders: [order('a'), order('b')], enabled: true })
    expect(printKitchenTicket).toHaveBeenCalledTimes(1)
  })
})
