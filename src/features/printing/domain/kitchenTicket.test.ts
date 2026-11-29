// The ticket must read the same on every device, so check it under the kitchen's timezone.
process.env.TZ = 'America/Mexico_City'

import { describe, expect, it } from 'vitest'
import type { KitchenLine, KitchenOrder } from '../../kitchen/domain/kitchen'
import { buildKitchenTicket } from './kitchenTicket'

const NOW = new Date('2026-04-15T21:07:00Z')

const ALITAS: KitchenLine = {
  id: 'l1',
  productName: 'Alitas',
  quantity: 2,
  type: 'product',
  pizza: null,
  notes: 'Bien cocida',
  variant: 'BBQ',
}

const PIZZA_MITADES: KitchenLine = {
  id: 'l2',
  productName: "Pizza Grande · Mitades: ½ Estilo Varas + Jalapeños | ½ Estilo Chuy's · Extras: Extra queso",
  quantity: 1,
  type: 'pizza',
  pizza: null,
  notes: null,
  variant: null,
  addedAt: '2026-04-15T20:12:00Z',
  styleDescriptions: { 'Estilo Varas': 'Jamón y piña' },
}

const REFRESCO: KitchenLine = {
  id: 'l3',
  productName: 'Refresco',
  quantity: 1,
  type: 'product',
  pizza: null,
  notes: null,
  variant: null,
}

const RICH_ORDER: KitchenOrder = {
  id: 'o1',
  token: 12,
  tableNumber: 3,
  customerName: 'Juan',
  waiterName: 'Ana',
  notes: 'Sin cubiertos',
  createdAt: '2026-04-15T20:05:00Z',
  service: 'dine_in',
  lines: [ALITAS, PIZZA_MITADES, REFRESCO],
}

describe('buildKitchenTicket', () => {
  it('builds the full block list of a rich dine-in order with station and turn', () => {
    const ticket = buildKitchenTicket(RICH_ORDER, { station: 'pizza', now: NOW, turn: 2 })
    expect(ticket.blocks).toEqual([
      { kind: 'text', text: '#2', emphasis: 'big' },
      { kind: 'text', text: 'M-3 · Juan', emphasis: 'bold' },
      { kind: 'text', text: '14:05', emphasis: 'normal' },
      { kind: 'text', text: 'Aquí', emphasis: 'normal' },
      { kind: 'text', text: 'Ficha 12', emphasis: 'normal' },
      { kind: 'text', text: 'Atendió: Ana', emphasis: 'normal' },
      { kind: 'separator' },
      { kind: 'text', text: '2 × Alitas (BBQ)', emphasis: 'bold' },
      { kind: 'text', text: 'Nota: Bien cocida', emphasis: 'normal' },
      { kind: 'text', text: '1 × Pizza Grande · Mitades', emphasis: 'bold' },
      { kind: 'text', text: 'Agregado 14:12', emphasis: 'small' },
      { kind: 'text', text: '½ Estilo Varas', emphasis: 'bold' },
      { kind: 'text', text: 'Jamón y piña', emphasis: 'small' },
      { kind: 'text', text: 'Jalapeños', emphasis: 'normal' },
      { kind: 'text', text: "½ Estilo Chuy's", emphasis: 'bold' },
      { kind: 'text', text: 'Extras', emphasis: 'bold' },
      { kind: 'text', text: 'Extra queso', emphasis: 'normal' },
      { kind: 'text', text: '1 × Refresco', emphasis: 'bold' },
      { kind: 'separator' },
      { kind: 'text', text: 'Nota del pedido: Sin cubiertos', emphasis: 'normal' },
      { kind: 'text', text: 'Estación: Pizzas', emphasis: 'small' },
      { kind: 'text', text: 'Impreso 15:07', emphasis: 'small' },
    ])
  })

  it('omits the turn block when no turn is passed, like the card header', () => {
    for (const turn of [undefined, null] as const) {
      const ticket = buildKitchenTicket(RICH_ORDER, { station: null, now: NOW, turn })
      expect(ticket.blocks[0]).toEqual({ kind: 'text', text: 'M-3 · Juan', emphasis: 'bold' })
      expect(ticket.blocks.filter((block) => block.kind === 'text' && block.emphasis === 'big')).toEqual([])
    }
  })

  it('prints a scheduled order with pickup time, none of the optional lines and no station', () => {
    const order: KitchenOrder = {
      id: 'o2',
      token: null,
      tableNumber: null,
      customerName: 'María',
      waiterName: null,
      notes: null,
      createdAt: '2026-04-15T21:05:00Z',
      service: 'takeaway',
      scheduledFor: '2026-04-15T21:30:00.000Z',
      lines: [REFRESCO],
    }
    const ticket = buildKitchenTicket(order, { station: null, now: NOW })
    expect(ticket.blocks).toEqual([
      { kind: 'text', text: 'María', emphasis: 'bold' },
      { kind: 'text', text: '15:05', emphasis: 'normal' },
      { kind: 'text', text: 'Para llevar', emphasis: 'normal' },
      { kind: 'text', text: 'Sin ficha', emphasis: 'normal' },
      { kind: 'text', text: 'Para las 3:30 p.m.', emphasis: 'bold' },
      { kind: 'separator' },
      { kind: 'text', text: '1 × Refresco', emphasis: 'bold' },
      { kind: 'separator' },
      { kind: 'text', text: 'Estación: Sin estación', emphasis: 'small' },
      { kind: 'text', text: 'Impreso 15:07', emphasis: 'small' },
    ])
  })

  it('keeps ticket blocks raw, so markup only escapes at the HTML layer', () => {
    const order: KitchenOrder = {
      ...RICH_ORDER,
      lines: [{ ...ALITAS, productName: '<b>Alitas</b>' }],
    }
    const ticket = buildKitchenTicket(order, { station: null, now: NOW, turn: 1 })
    expect(ticket.blocks).toContainEqual({ kind: 'text', text: '2 × <b>Alitas</b> (BBQ)', emphasis: 'bold' })
  })
})
