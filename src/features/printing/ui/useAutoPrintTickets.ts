import { useEffect, useRef } from 'react'
import { toUserMessage } from '../../../shared/errors'
import { ticketKey, type KitchenOrder, type KitchenStation } from '../../kitchen/domain/kitchen'
import { allTicketKeys, newlyArrived } from '../domain/ticketBaseline'
import { printKitchenTicket } from './printTicket'

interface AutoPrintOptions {
  /** Tickets as the board loaded them; `null` while the first load is still running. */
  orders: KitchenOrder[] | null
  /** S2 option: false keeps the board quiet even when new tickets arrive. */
  enabled: boolean
  station?: KitchenStation | null
  /** Print failures are reported once per ticket; they never retry it. */
  onError?: (message: string) => void
}

/** Queue position of a ticket, the same `#N` the card shows; `null` for a scheduled order outside the queue. */
function turnOf(orders: KitchenOrder[], order: KitchenOrder): number | null {
  const queue = orders.filter((candidate) => !candidate.waiting)
  const index = queue.findIndex((candidate) => ticketKey(candidate) === ticketKey(order))
  return index === -1 ? null : index + 1
}

/**
 * Prints one ticket per order that arrives while the board stays open (S2). The first list that loads is the
 * baseline and never prints (S6), so opening the kitchen screen or refreshing never reprints the whole queue.
 * Scheduled orders waiting outside the queue are skipped: they print when they enter it and get their turn.
 */
export function useAutoPrintTickets({ orders, enabled, station, onError }: AutoPrintOptions): void {
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (orders === null) return
    if (seen.current === null) {
      seen.current = allTicketKeys(orders)
      return
    }
    const fresh = newlyArrived(seen.current, orders)
    if (fresh.length === 0) return
    for (const order of fresh) seen.current.add(ticketKey(order))
    if (!enabled) return
    for (const order of fresh) {
      if (order.waiting) continue
      printKitchenTicket(order, { station: station ?? null, turn: turnOf(orders, order) }).catch((error: unknown) => {
        onError?.(toUserMessage(error))
      })
    }
  }, [orders, enabled, station, onError])
}
