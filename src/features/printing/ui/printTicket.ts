import type { KitchenStation } from '../../kitchen/domain/kitchen'
import { activePrintTransport } from '../infrastructure/printTransport'
import { buildKitchenTicket, type KitchenTicketOptions } from '../domain/kitchenTicket'
import { kitchenTicketHtml } from '../domain/ticketHtml'

/** Prints one 80mm kitchen ticket through the active transport (S7: browser dialog, swappable bridge later). */
export async function printKitchenTicket(
  order: Parameters<typeof buildKitchenTicket>[0],
  options: Omit<KitchenTicketOptions, 'now'> & { station?: KitchenStation | null },
): Promise<void> {
  const ticket = buildKitchenTicket(order, { station: options.station ?? null, turn: options.turn ?? null, now: new Date() })
  await activePrintTransport().print(kitchenTicketHtml(ticket))
}
