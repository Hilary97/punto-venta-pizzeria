import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { OpenOrdersList } from './OpenOrdersList'
import type { Order } from '../domain/order'

const order: Order = {
  id: 'order-1',
  token: 12,
  waiterName: 'Luis',
  notes: 'Sin agregar el nombre',
  tableNumber: 3,
  customerName: 'Margarita Beatriz Salinas de la Cruz',
  status: 'open',
  createdAt: '2026-01-01T10:00:00Z',
  items: [
    {
      id: 'i1',
      productId: 'p',
      productName:
        'Pizza mitad jamón y piña con champiñones y aceitunas negras, mitad muzzarella con rúcula y tomates secos',
      quantity: 2,
      type: 'product' as const,
      pizza: null,
      notes: 'Cortada en ocho porciones',
      variant: null,
    },
  ],
}

const handlers = {
  onAddItems: vi.fn(),
  onCancel: vi.fn(),
  onEditNotes: vi.fn(),
}

describe('OpenOrdersList', () => {
  it('sizes the card grid by the width of its own container, not the viewport', () => {
    const { container } = render(<MemoryRouter><OpenOrdersList orders={[order, { ...order, id: 'order-2' }]} canCharge {...handlers} /></MemoryRouter>)
    const wrapper = container.firstElementChild!
    expect(wrapper).toHaveClass('@container')
    const list = wrapper.firstElementChild!
    expect(list).toHaveClass('grid', 'gap-3', '@md:grid-cols-2', '@4xl:grid-cols-3')
    expect(list.className).not.toMatch(/(^|\s)sm:grid-cols-2/)
    expect(list.className).not.toMatch(/(^|\s)xl:grid-cols-3/)
  })

  it('stacks the four actions in one column and splits them in two above the first container step', () => {
    render(<MemoryRouter><OpenOrdersList orders={[order]} canCharge {...handlers} /></MemoryRouter>)
    const row = screen.getByRole('link', { name: /cobrar/i }).closest('div')!
    expect(row).toHaveClass('grid', 'grid-cols-1', 'gap-2', '@md:grid-cols-2')
    expect(row.className).not.toMatch(/(^|\s)grid-cols-2(\s|$)/)
    for (const action of ['Agregar productos', 'Editar nota', 'Cobrar', 'Cancelar pedido']) {
      expect(screen.getByRole(action === 'Cobrar' ? 'link' : 'button', { name: action })).toBeVisible()
    }
  })

  it('renders Cobrar only when the user can charge', () => {
    render(<MemoryRouter><OpenOrdersList orders={[order]} canCharge={false} {...handlers} /></MemoryRouter>)
    expect(screen.queryByRole('link', { name: /cobrar/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toBeVisible()
  })

  it('shows the ficha chip only when the order has a token', () => {
    render(
      <MemoryRouter>
        <OpenOrdersList orders={[order, { ...order, id: 'order-2', customerName: 'Ana', token: null }]} canCharge {...handlers} />
      </MemoryRouter>,
    )
    expect(screen.getByText('Ficha 12')).toBeVisible()
    const tokenless = screen.getByText('Ana').closest('li')!
    expect(within(tokenless).queryByText(/Ficha|Sin ficha/)).not.toBeInTheDocument()
  })

  it('wraps the card header so a long customer name stacks instead of squeezing', () => {
    render(<MemoryRouter><OpenOrdersList orders={[order]} canCharge {...handlers} /></MemoryRouter>)
    const header = screen.getByText(order.customerName!).closest('div')!
    expect(header).toHaveClass('flex', 'flex-wrap', 'items-center', 'gap-2')
    expect(header.className).not.toContain('justify-between')
    const name = screen.getByText(order.customerName!)
    expect(name).toHaveClass('min-w-0', 'break-words')
    expect(name.className).not.toContain('whitespace-nowrap')
  })

  it('keeps a long pizza label inside the card when the columns widen', () => {
    render(<MemoryRouter><OpenOrdersList orders={[order]} canCharge {...handlers} /></MemoryRouter>)
    const item = screen
      .getByText((content) => content.startsWith(order.items[0]!.productName))
      .closest('li')!
    expect(item).toHaveClass('break-words')
    expect(item.className).not.toContain('whitespace-nowrap')
    const card = item.parentElement!.closest('li')!
    expect(card).toHaveClass('min-w-0')
  })
})
