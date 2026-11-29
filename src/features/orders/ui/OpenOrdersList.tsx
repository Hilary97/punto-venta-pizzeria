import { Link } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { pizzaLabelLayout } from '../../pizza/domain/pizza'
import { PizzaLabelGroups } from '../../pizza/ui/PizzaLabelGroups'
import { ServiceBadge } from './ServiceBadge'
import { isFullyDelivered, isWaitingScheduled, pickupTimeLabel, productLineLabel, tableLabel, tokenLabel, type Order } from '../domain/order'

interface OpenOrdersListProps {
  orders: Order[]
  canCharge: boolean
  disabled?: boolean
  emptyMessage?: string
  onAddItems: (order: Order) => void
  onCancel: (order: Order) => void
  onEditNotes: (order: Order) => void
}

export function OpenOrdersList({
  orders,
  canCharge,
  disabled = false,
  emptyMessage = 'No hay pedidos abiertos.',
  onAddItems,
  onCancel,
  onEditNotes,
}: OpenOrdersListProps) {
  if (orders.length === 0) {
    return <p className="p-4 text-center text-slate-500">{emptyMessage}</p>
  }

  return (
    <div className="@container">
      <ul className="grid gap-3 @md:grid-cols-2 @4xl:grid-cols-3">
        {orders.map((order) => (
          <li key={order.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              {order.tableNumber !== null && (
                <span className="rounded-lg bg-red-700 px-3 py-1 text-lg font-bold text-white">{tableLabel(order.tableNumber)}</span>
              )}
              {order.customerName && <span className="min-w-0 break-words font-semibold text-slate-900">{order.customerName}</span>}
            </div>
            <ServiceBadge service={order.service} />
            {isWaitingScheduled(order) ? (
              <p className="self-start rounded-lg border-2 border-sky-500 bg-sky-50 px-3 py-1 text-lg font-bold text-sky-900 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-100">
                Programado
              </p>
            ) : isFullyDelivered(order) ? (
              <p className="self-start rounded-lg border-2 border-emerald-500 bg-emerald-50 px-3 py-1 text-lg font-bold text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-100">
                Entregado
              </p>
            ) : (
              typeof order.token === 'number' && (
                <p className="self-start rounded-lg border-2 border-amber-500 bg-amber-50 px-3 py-1 text-lg font-bold text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-100">
                  {tokenLabel(order.token)}
                </p>
              )
            )}
            {order.scheduledFor && <p className="font-semibold text-sky-800 dark:text-sky-300">{pickupTimeLabel(order.scheduledFor)}</p>}
            {order.waiterName && <p className="text-sm text-slate-500">Atendió: {order.waiterName}</p>}
            <ul className="flex-1 text-slate-700">
              {order.items.map((item) => {
                const { title, groups } = pizzaLabelLayout(productLineLabel(item.productName, item.variant))
                return (
                  <li key={item.id} className="break-words">
                    {title} × {item.quantity}
                    <PizzaLabelGroups groups={groups} />
                    {item.notes && <span className="block text-sm text-slate-500">Nota: {item.notes}</span>}
                  </li>
                )
              })}
            </ul>
          {order.notes && <p className="break-words rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/60 dark:text-amber-100">Nota del pedido: {order.notes}</p>}
          <div className="grid grid-cols-1 gap-2 @md:grid-cols-2">
            <Button variant="secondary" className="min-h-11 px-3 py-2 text-sm" disabled={disabled} onClick={() => onAddItems(order)}>
              Agregar productos
            </Button>
            <Button variant="secondary" className="min-h-11 px-3 py-2 text-sm" disabled={disabled} onClick={() => onEditNotes(order)}>
              Editar nota
            </Button>
            {canCharge && (
              <Link
                to={`/?pedido=${encodeURIComponent(order.id)}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800"
              >
                Cobrar
              </Link>
            )}
            <Button variant="danger" className="min-h-11 px-3 py-2 text-sm dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900" disabled={disabled} onClick={() => onCancel(order)}>
              Cancelar pedido
            </Button>
          </div>
        </li>
      ))}
    </ul>
    </div>
  )
}
