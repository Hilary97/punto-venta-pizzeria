import { browserPrintTransport } from './browserPrintTransport'

/**
 * S7 "Todavía no compramos impresora": today tickets print through the
 * browser print dialog (80mm self-contained document, no global CSS changes).
 * This file is the single extension point for printing: a future
 * network/ESC-POS or QZ Tray bridge only has to provide another
 * `PrintTransport` and change what `activePrintTransport()` returns,
 * without touching the UI.
 **/
export interface PrintTransport {
  print(html: string): Promise<void>
}

export function activePrintTransport(): PrintTransport {
  return browserPrintTransport
}
