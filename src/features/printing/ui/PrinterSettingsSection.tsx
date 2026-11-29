import { ErrorBanner } from '../../../shared/ui/ErrorBanner'
import type { PrinterSettings } from '../infrastructure/printerSettingsRepository'

interface PrinterSettingsSectionProps {
  /** Admins change the options; everyone else only sees whether they are on. */
  canEdit: boolean
  settings: PrinterSettings | null
  error?: string | null
  saving?: boolean
  onChange: (next: PrinterSettings) => void
}

const PRINT_LABEL = 'Imprimir tique en cocina al llegar el pedido'
const OPEN_LABEL = 'Abrir cocina al mandar un pedido'

/** The two kitchen printing options (S1, S2); the ticket itself is 80mm through the browser dialog (S7). */
export function PrinterSettingsSection({ canEdit, settings, error, saving = false, onChange }: PrinterSettingsSectionProps) {
  if (settings === null) return error ? <ErrorBanner message={error} /> : null

  const options: { label: string; value: boolean; next: PrinterSettings }[] = [
    { label: PRINT_LABEL, value: settings.autoPrintTickets, next: { ...settings, autoPrintTickets: !settings.autoPrintTickets } },
    { label: OPEN_LABEL, value: settings.autoOpenKitchen, next: { ...settings, autoOpenKitchen: !settings.autoOpenKitchen } },
  ]

  return (
    <section aria-label="Impresión de tiques" className="flex flex-col gap-2 px-4 pt-4">
      {error && <ErrorBanner message={error} />}
      {canEdit ? (
        <fieldset className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <legend className="px-2 text-sm font-bold uppercase tracking-wide text-slate-600">Impresión de tiques</legend>
          {options.map((option) => (
            <label key={option.label} className="flex items-start gap-3 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={option.value}
                disabled={saving}
                onChange={() => onChange(option.next)}
                className="mt-0.5 size-5 shrink-0 rounded border-slate-300 accent-red-700"
              />
              {option.label}
            </label>
          ))}
          <p className="text-xs text-slate-500">
            El tique se imprime en 80 mm con el diálogo de impresión del navegador. Con la impresión prendida, los
            pedidos nuevos ya no toman ficha: el tique impreso los identifica (mesa y nombre del cliente).
          </p>
        </fieldset>
      ) : (
        <div className="flex flex-col gap-1 text-sm text-slate-600">
          {options.map((option) => (
            <p key={option.label}>
              {option.label}: {option.value ? 'activado' : 'desactivado'}
            </p>
          ))}
        </div>
      )}
    </section>
  )
}
