import { orderLabel, pickupTimeLabel, productLineLabel, serviceLabel, tokenLabel } from '../../orders/domain/order'
import { pizzaLabelLayout } from '../../pizza/domain/pizza'
import { STATION_LABELS, type KitchenOrder, type KitchenStation } from '../../kitchen/domain/kitchen'

/** One printable piece of an 80mm ticket: a styled text line, a line or an empty gap. */
export type TicketBlock =
  | { kind: 'text'; text: string; emphasis: 'normal' | 'bold' | 'big' | 'small' }
  | { kind: 'separator' }
  | { kind: 'spacer' }

export type TicketEmphasis = Extract<TicketBlock, { kind: 'text' }>['emphasis']

/** What the printer needs besides the order: the station it works, the print instant and the queue turn. */
export interface KitchenTicketOptions {
  station?: KitchenStation | null
  now: Date
  /** Board queue position `#N`; omitted (or null) when there is no queue, like the card header. */
  turn?: number | null
}

export interface KitchenTicket {
  blocks: TicketBlock[]
}

/** Ticket times are device-independent: same instants print the same everywhere, at `es-MX` 24-hour `HH:MM`. */
const TIME_FORMAT = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function timeLabel(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return TIME_FORMAT.format(date)
}

const SPLIT_PREFIX = /^[½⅓¼] /

const text = (emphasis: TicketEmphasis, value: string): TicketBlock => ({ kind: 'text', text: value, emphasis })
const bold = (value: string): TicketBlock => text('bold', value)
const normal = (value: string): TicketBlock => text('normal', value)
const small = (value: string): TicketBlock => text('small', value)
const big = (value: string): TicketBlock => text('big', value)
const separator: TicketBlock = { kind: 'separator' }

/**
 * The kitchen ticket of S4: header (turn, order label, created time, service, ficha, pickup time, waiter),
 * separator, every line with its portions, styles, ingredients, extras, style descriptions, added marker and
 * note, separator, order note, and the station + print time footer.
 */
export function buildKitchenTicket(order: KitchenOrder, options: KitchenTicketOptions): KitchenTicket {
  const blocks: TicketBlock[] = []

  if (typeof options.turn === 'number') blocks.push(big(`#${options.turn}`))
  blocks.push(bold(orderLabel(order)), normal(timeLabel(order.createdAt)))
  if (order.service != null) blocks.push(normal(serviceLabel(order.service)))
  // No ficha line when the order has none: with ticket printing on, orders stop taking a physical ficha at all.
  if (typeof order.token === 'number') blocks.push(normal(tokenLabel(order.token)))
  if (order.scheduledFor) blocks.push(bold(pickupTimeLabel(order.scheduledFor)))
  if (order.waiterName) blocks.push(normal(`Atendió: ${order.waiterName}`))
  blocks.push(separator)

  for (const line of order.lines) {
    const layout = pizzaLabelLayout(productLineLabel(line.productName, line.variant))
    blocks.push(bold(`${line.quantity} × ${layout.title}`))
    if (line.addedAt) blocks.push(small(`Agregado ${timeLabel(line.addedAt)}`))
    for (const group of layout.groups) {
      if (group.name) blocks.push(bold(group.name))
      const description = line.styleDescriptions?.[group.name.replace(SPLIT_PREFIX, '')]
      if (description) blocks.push(small(description))
      for (const item of group.items) blocks.push(normal(item))
      if (group.note) blocks.push(normal(group.note))
    }
    if (line.notes) blocks.push(normal(`Nota: ${line.notes}`))
  }

  blocks.push(separator)
  if (order.notes) blocks.push(normal(`Nota del pedido: ${order.notes}`))
  const stationLabel = options.station == null ? 'Sin estación' : STATION_LABELS[options.station]
  blocks.push(small(`Estación: ${stationLabel}`), small(`Impreso ${timeLabel(options.now.toISOString())}`))

  return { blocks }
}
