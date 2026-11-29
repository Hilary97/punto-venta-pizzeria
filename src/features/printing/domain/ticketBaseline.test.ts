import { describe, expect, it } from 'vitest'
import { allTicketKeys, newlyArrived } from './ticketBaseline'
import type { KitchenOrder } from '../../kitchen/domain/kitchen'

function order(id: string, createdAt: string): KitchenOrder {
  return {
    id,
    token: null,
    tableNumber: null,
    customerName: null,
    waiterName: null,
    notes: null,
    createdAt,
    lines: [],
  }
}

describe('allTicketKeys', () => {
  it('returns every order key, not only the new ones', () => {
    const orders = [order('o1', '2026-04-15T20:00:00Z'), order('o2', '2026-04-15T20:05:00Z')]
    expect([...allTicketKeys(orders)]).toEqual(['o1@2026-04-15T20:00:00Z', 'o2@2026-04-15T20:05:00Z'])
  })
})

describe('newlyArrived', () => {
  it('returns only the orders whose key was never seen, preserving board order', () => {
    const seen = new Set<string>(['o1@2026-04-15T20:00:00Z'])
    const arrivals = newlyArrived(seen, [order('o1', '2026-04-15T20:00:00Z'), order('o2', '2026-04-15T20:05:00Z')])
    expect(arrivals.map((line) => line.id)).toEqual(['o2'])
  })

  it('returns nothing when the whole board is already seen', () => {
    const queued = order('o1', '2026-04-15T20:00:00Z')
    const seen = allTicketKeys([queued])
    expect(newlyArrived(seen, [queued])).toEqual([])
  })

  it('never mutates the seen set, so the next refresh stays quiet', () => {
    const first = order('o1', '2026-04-15T20:00:00Z')
    const second = order('o2', '2026-04-15T20:05:00Z')
    const seen = allTicketKeys([first])
    newlyArrived(seen, [first, second])
    expect([...seen]).toEqual(['o1@2026-04-15T20:00:00Z'])
  })
})
