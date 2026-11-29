import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { fetchPrinterSettings } from '../../printing/infrastructure/printerSettingsRepository'
import { usePrinterSettings } from '../../printing/ui/usePrinterSettings'
import { authenticatedOrdersSource } from '../infrastructure/ordersSources'
import { OrdersWorkspace } from './OrdersWorkspace'

/** Orders for a signed-in admin or cashier: no waiter gate, and orders can be charged. */
export function OrdersPage() {
  const navigate = useNavigate()
  const { settings } = usePrinterSettings(fetchPrinterSettings)
  const autoOpenKitchen = settings?.autoOpenKitchen ?? false
  // S1: with the option on, sending an order takes the till straight to the kitchen screen.
  const handleOrderSent = useCallback(() => {
    if (autoOpenKitchen) navigate('/cocina')
  }, [autoOpenKitchen, navigate])

  return <OrdersWorkspace source={authenticatedOrdersSource} canCharge aboveBottomNav onOrderSent={handleOrderSent} />
}
