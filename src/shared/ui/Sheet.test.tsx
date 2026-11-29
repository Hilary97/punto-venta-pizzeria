import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Sheet } from './Sheet'

function Harness({ onClose = () => {}, size, placement }: { onClose?: () => void; size?: 'default' | 'wide'; placement?: 'bottom' | 'center' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir</button>
      {open && (
        <Sheet
          title="Elegir mesa"
          description="Toca una mesa."
          size={size}
          placement={placement}
          onClose={() => {
            onClose()
            setOpen(false)
          }}
          footer={<button>Listo</button>}
        >
          <button>Primera</button>
          <button>Última</button>
        </Sheet>
      )}
    </>
  )
}

describe('Sheet', () => {
  it('is a modal dialog named by its title and described by its description', () => {
    render(
      <Sheet title="Elegir mesa" description="Toca una mesa." onClose={() => {}}>
        contenido
      </Sheet>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Elegir mesa' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('Toca una mesa.')
    expect(dialog).toHaveTextContent('contenido')
  })

  it('closes with the Cerrar button, which is at least 44px tall', async () => {
    const onClose = vi.fn()
    render(
      <Sheet title="T" onClose={onClose}>
        x
      </Sheet>,
    )
    const close = screen.getByRole('button', { name: 'Cerrar' })
    expect(close).toHaveClass('min-h-11')
    await userEvent.click(close)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes with Escape and returns focus to the control that opened it', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    const opener = screen.getByRole('button', { name: 'Abrir' })
    await user.click(opener)
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('closes when the dimmed backdrop is pressed', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await user.click(screen.getByTestId('sheet-backdrop'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps Tab focus inside the dialog, footer included', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    const dialog = screen.getByRole('dialog')
    for (let i = 0; i < 8; i++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    await user.tab({ shift: true })
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    expect(screen.getByRole('button', { name: 'Listo' })).toBeInTheDocument()
  })

  it('stays narrow and anchored to the bottom by default', () => {
    render(
      <Sheet title="Elegir mesa" onClose={() => {}}>
        contenido
      </Sheet>,
    )
    const panel = screen.getByRole('dialog')
    expect(panel).toHaveClass('sm:max-w-lg')
    expect(panel).not.toHaveClass('sm:max-w-3xl')
    expect(panel).not.toHaveClass('lg:max-w-5xl')
    expect(panel).toHaveClass('rounded-t-2xl')
    expect(panel).not.toHaveClass('sm:rounded-2xl')
    const wrapper = panel.parentElement!
    expect(wrapper).toHaveClass('items-end')
    expect(wrapper).not.toHaveClass('sm:items-center')
  })

  it('opens wide and vertically centered when size="wide" and placement="center"', () => {
    render(
      <Sheet title="Elegir mesa" size="wide" placement="center" onClose={() => {}}>
        contenido
      </Sheet>,
    )
    const panel = screen.getByRole('dialog')
    expect(panel).toHaveClass('sm:max-w-3xl', 'lg:max-w-5xl', 'sm:rounded-2xl', 'sm:max-h-[85dvh]')
    expect(panel).not.toHaveClass('sm:max-w-lg')
    const wrapper = panel.parentElement!
    expect(wrapper).toHaveClass('items-end', 'sm:items-center')
  })

  it('keeps Tab inside and closes with Escape in the wide centered variant', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness size="wide" placement="center" onClose={onClose} />)
    const opener = screen.getByRole('button', { name: 'Abrir' })
    await user.click(opener)
    const dialog = screen.getByRole('dialog')
    for (let i = 0; i < 6; i++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    await user.tab({ shift: true })
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(opener).toHaveFocus()
  })
})
