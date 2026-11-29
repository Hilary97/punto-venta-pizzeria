import { describe, expect, it } from 'vitest'
import type { KitchenTicket, TicketEmphasis } from './kitchenTicket'
import { kitchenTicketHtml } from './ticketHtml'

const text = (content: string, emphasis: TicketEmphasis): KitchenTicket => ({
  blocks: [{ kind: 'text', text: content, emphasis }],
})

const DOC_HEAD = `<!doctype html>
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
<body>`

describe('kitchenTicketHtml', () => {
  it('wraps every block so the document alone prints an 80mm ticket', () => {
    const ticket: KitchenTicket = {
      blocks: [
        { kind: 'text', text: '#1', emphasis: 'big' },
        { kind: 'text', text: 'M-3', emphasis: 'normal' },
        { kind: 'separator' },
        { kind: 'spacer' },
        { kind: 'text', text: 'Ficha 12', emphasis: 'bold' },
        { kind: 'text', text: 'Impreso 15:07', emphasis: 'small' },
      ],
    }
    expect(kitchenTicketHtml(ticket)).toBe(
      `${DOC_HEAD}
<div class="big">#1</div>
<div>M-3</div>
<div class="sep"></div>
<div style="height:2mm"></div>
<div class="bold">Ficha 12</div>
<div class="small">Impreso 15:07</div>
</body>
</html>
`,
    )
  })

  it('escapes markup and quotes in text so a <script> product prints as text', () => {
    expect(kitchenTicketHtml(text(`<b>&</b> "x" 'y'`, 'normal'))).toContain(
      `<div>&lt;b&gt;&amp;&lt;/b&gt; &quot;x&quot; &#39;y&#39;</div>`,
    )
    expect(kitchenTicketHtml(text('1 × <script>alert(1)</script>', 'bold'))).toContain(
      '<div class="bold">1 × &lt;script&gt;alert(1)&lt;/script&gt;</div>',
    )
  })
})
