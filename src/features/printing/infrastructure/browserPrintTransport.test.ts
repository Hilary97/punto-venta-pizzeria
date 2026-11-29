import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browserPrintTransport } from './browserPrintTransport'
import { activePrintTransport, type PrintTransport } from './printTransport'

const TICKET_HTML = '<html><body data-ticket="comanda"><p>Comanda 12</p></body></html>'

type PrintWindow = { print: () => void } | null

function makeElementStub() {
  const frames: HTMLIFrameElement[] = []
  const savedCreateElement = document.createElement.bind(document)
  let contentWindow: PrintWindow = null

  const install = (initialContentWindow: PrintWindow) => {
    contentWindow = initialContentWindow
    Object.defineProperty(document, 'createElement', {
      configurable: true,
      value: (tagName: string): HTMLIFrameElement => {
        const created = savedCreateElement(tagName) as HTMLIFrameElement
        if (tagName === 'iframe') {
          frames.push(created)
          Object.defineProperty(created, 'contentWindow', {
            configurable: true,
            get: () => contentWindow,
          })
        }
        return created
      },
    })
  }

  const setContentWindow = (next: PrintWindow) => {
    contentWindow = next
  }

  const restore = () => {
    Object.defineProperty(document, 'createElement', {
      configurable: true,
      value: savedCreateElement,
      writable: true,
    })
  }

  return { frames, install, setContentWindow, restore }
}

describe('browserPrintTransport', () => {
  let stub: ReturnType<typeof makeElementStub>

  beforeEach(() => {
    document.body.replaceChildren()
    stub = makeElementStub()
  })

  afterEach(() => {
    stub.restore()
  })

  it('prints the 80mm ticket html in a hidden, screen-reader-off, offscreen iframe without touching the corte de caja page', async () => {
    const printSpy = vi.fn()
    stub.install({ print: printSpy })

    const printed = browserPrintTransport.print(TICKET_HTML)
    const frame = stub.frames[0]
    if (!frame) throw new Error('the special transport did not print even one (oned) ticket') // guard

    expect(frame.getAttribute('srcdoc')).toBe(TICKET_HTML)
    expect(frame.getAttribute('aria-hidden')).toBe('true')
    expect(frame.getAttribute('data-testid')).toBe('print-frame')
    expect(frame.style.position).toBe('absolute')
    expect(frame.style.width).toBe('0px')
    expect(frame.style.height).toBe('0px')
    expect(frame.style.border).toBe('0px')
    expect(frame.style.left).toBe('-9999px')
    expect(frame.parentElement).toBe(document.body)
    expect(printSpy).not.toHaveBeenCalled()

    frame.dispatchEvent(new Event('load'))
    await printed

    expect(printSpy).toHaveBeenCalledTimes(1)
    expect(document.body.contains(frame)).toBe(false)
    expect(document.querySelectorAll('iframe[data-testid="print-frame"]').length).toBe(0)
  })

  it('never accumulates hidden print iframes over consecutive ticket prints', async () => {
    const printSpy = vi.fn()
    stub.install({ print: printSpy })

    for (let i = 0; i < 2; i += 1) {
      const printed = browserPrintTransport.print(TICKET_HTML)
      const frame = stub.frames[i]
      if (!frame) throw new Error('the special transport did not print even one (oned) ticket') // guard
      frame.dispatchEvent(new Event('load'))
      await printed
      expect(document.querySelectorAll('iframe[data-testid="print-frame"]').length).toBe(0)
    }

    expect(printSpy).toHaveBeenCalledTimes(2)
  })

  it('rejects with a Spanish message and unwraps the frame when the browser print launcher throws mid-ticket', async () => {
    const printSpy = vi.fn(() => {
      throw new Error('window.print blocked by an extension')
    })
    stub.install({ print: printSpy })

    const printed = browserPrintTransport.print(TICKET_HTML)
    const frame = stub.frames[0]
    if (!frame) throw new Error('the special transport did not print even one (oned) ticket') // guard
    frame.dispatchEvent(new Event('load'))

    await expect(printed).rejects.toThrow(/impresión/i)
    expect(printSpy).toHaveBeenCalledTimes(1)
    expect(document.body.contains(frame)).toBe(false)
  })

  it('rejects with a Spanish message and unwraps the frame when the browser offers no printing window for the ticket', async () => {
    const printSpy = vi.fn()
    stub.install({ print: printSpy })
    stub.setContentWindow(null)

    const printed = browserPrintTransport.print(TICKET_HTML)
    const frame = stub.frames[0]
    if (!frame) throw new Error('the special transport did not print even one (oned) ticket') // guard
    frame.dispatchEvent(new Event('load'))

    await expect(printed).rejects.toThrow('No se pudo abrir la ventana de impresión del navegador.')
    expect(printSpy).not.toHaveBeenCalled()
    expect(document.body.contains(frame)).toBe(false)
  })
})

describe('activePrintTransport', () => {
  it('hands the UI the browser transport behind the S7 bridge, not a native printer driver', () => {
    const transport: PrintTransport = activePrintTransport()
    expect(transport).toBe(browserPrintTransport)
  })
})
