import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { PrinterSettings } from '../infrastructure/printerSettingsRepository'
import { PrinterSettingsSection } from './PrinterSettingsSection'

const OFF: PrinterSettings = { autoOpenKitchen: false, autoPrintTickets: false }
const ON: PrinterSettings = { autoOpenKitchen: true, autoPrintTickets: true }

const PRINT_LABEL = 'Imprimir tique en cocina al llegar el pedido'
const OPEN_LABEL = 'Abrir cocina al mandar un pedido'

describe('PrinterSettingsSection for an admin', () => {
  it('shows both options with the saved state and how the ticket gets printed', () => {
    render(<PrinterSettingsSection canEdit settings={ON} onChange={vi.fn()} />)
    expect(screen.getByRole('checkbox', { name: PRINT_LABEL })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: OPEN_LABEL })).toBeChecked()
    expect(screen.getByText(/80 mm/)).toBeVisible()
  })

  it('turns ticket printing on without touching the other option', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<PrinterSettingsSection canEdit settings={OFF} onChange={onChange} />)
    await user.click(screen.getByRole('checkbox', { name: PRINT_LABEL }))
    expect(onChange).toHaveBeenCalledWith({ autoOpenKitchen: false, autoPrintTickets: true })
  })

  it('turns off opening the kitchen screen on send without touching printing', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<PrinterSettingsSection canEdit settings={ON} onChange={onChange} />)
    await user.click(screen.getByRole('checkbox', { name: OPEN_LABEL }))
    expect(onChange).toHaveBeenCalledWith({ autoOpenKitchen: false, autoPrintTickets: true })
  })

  it('disables both options while the change is being saved', () => {
    render(<PrinterSettingsSection canEdit saving settings={ON} onChange={vi.fn()} />)
    expect(screen.getByRole('checkbox', { name: PRINT_LABEL })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: OPEN_LABEL })).toBeDisabled()
  })

  it('shows a save error', () => {
    render(<PrinterSettingsSection canEdit settings={OFF} error="No se pudieron guardar las opciones de impresión de cocina." onChange={vi.fn()} />)
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron guardar las opciones de impresión de cocina.')
  })
})

describe('PrinterSettingsSection for a cashier', () => {
  it('shows the saved state without letting it change', () => {
    render(<PrinterSettingsSection canEdit={false} settings={ON} onChange={vi.fn()} />)
    expect(screen.getByText(`${PRINT_LABEL}: activado`)).toBeVisible()
    expect(screen.getByText(`${OPEN_LABEL}: activado`)).toBeVisible()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('shows nothing until the options are loaded', () => {
    const { container } = render(<PrinterSettingsSection canEdit={false} settings={null} onChange={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })
})
