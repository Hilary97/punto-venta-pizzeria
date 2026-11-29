import { ticketKey, type KitchenOrder } from '../../kitchen/domain/kitchen'

/**
 * S6 arrival baseline: every ticket currently queued, keyed like the board
 * knows them (`id@createdAt`). Set here never gets mutated anywhere else.
 */
export function allTicketKeys(orders: KitchenOrder[]): Set<string> {
  return new Set(orders.map(ticketKey))
}

/** Only the orders whose ticket was not on the board before, in board order; the `seen` set stays untouched. */
export function newlyArrived(seen: Set<string>, orders: KitchenOrder[]): KitchenOrder[] {
  return orders.filter((order) => !seen.has(ticketKey(order)))
}
