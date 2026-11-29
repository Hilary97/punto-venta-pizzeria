import type { PrintTransport } from './printTransport'

const PRINT_FRAME_TEST_ID = 'print-frame'
const PRINT_FRAME_HIDDEN_STYLE = 'position:absolute; width:0; height:0; border:0; left:-9999px'
const NULL_CONTENT_WINDOW_MESSAGE = 'No se pudo abrir la ventana de impresión del navegador.'

function createPrintFrame(html: string): HTMLIFrameElement {
  const frame = document.createElement('iframe')
  frame.srcdoc = html
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('data-testid', PRINT_FRAME_TEST_ID)
  frame.setAttribute('style', PRINT_FRAME_HIDDEN_STYLE)
  document.body.appendChild(frame)
  return frame
}

/** S7 "Todavía no compramos impresora": prints by opening the browser print
 * dialog for a hidden self-contained 80mm `srcdoc` iframe. The frame carries
 * its own styles, so the global print CSS of the corte de caja stays untouched. */
export const browserPrintTransport: PrintTransport = {
  print(html: string): Promise<void> {
    return new Promise((resolve, reject) => {
      let frame: HTMLIFrameElement
      try {
        frame = createPrintFrame(html)
      } catch (error) {
        reject(error)
        return
      }

      frame.addEventListener('load', () => {
        try {
          const contentWindow = frame.contentWindow
          if (contentWindow === null) {
            reject(new Error(NULL_CONTENT_WINDOW_MESSAGE))
            return
          }
          contentWindow.print()
          resolve()
        } catch (error) {
          reject(new Error(NULL_CONTENT_WINDOW_MESSAGE, { cause: error }))
        } finally {
          frame.remove()
        }
      })
    })
  },
}
