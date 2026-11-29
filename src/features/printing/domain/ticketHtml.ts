import type { KitchenTicket, TicketBlock } from './kitchenTicket'

/** The CSS rules escape every text block so even a `<script>` product name prints as plain text. */
function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function blockHtml(block: TicketBlock): string {
  if (block.kind === 'separator') return '<div class="sep"></div>'
  if (block.kind === 'spacer') return '<div style="height:2mm"></div>'
  const attrs = block.emphasis === 'normal' ? '' : ` class="${block.emphasis}"`
  return `<div${attrs}>${escapeHtml(block.text)}</div>`
}

/**
 * The whole ticket as a self-contained 80mm document (S7): the printer only needs this HTML with its
 * own styles, so the global print CSS of the corte de caja is never involved.
 */
export function kitchenTicketHtml(ticket: KitchenTicket): string {
  const body = ticket.blocks.map(blockHtml).join('\n')
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>
@page { size: 80mm auto; margin: 0 }
body { margin: 0; padding: 2mm 3mm; width: 74mm; font-family: ui-monospace, 'Courier New', monospace; font-size: 12px; line-height: 1.35; white-space: pre-wrap; word-break: break-word }
.big { font-size: 16px; font-weight: 700 }
.bold { font-weight: 700 }
.small { font-size: 10px }
.sep { border-top: 1px dashed #000; margin: 2mm 0 }
</style>
</head>
<body>
${body}
</body>
</html>
`
}
