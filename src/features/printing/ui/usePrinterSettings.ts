import { useEffect, useRef, useState } from 'react'
import { toUserMessage } from '../../../shared/errors'
import { setPrinterSettings, type PrinterSettings } from '../infrastructure/printerSettingsRepository'

export interface PrinterSettingsState {
  settings: PrinterSettings | null
  error: string | null
  saving: boolean
  save: (next: PrinterSettings) => Promise<void>
}

/**
 * Loads the kitchen printing options once and saves changes. `load` must be stable (a module function or a
 * memoized device loader) or the options reload on every render.
 */
export function usePrinterSettings(load: () => Promise<PrinterSettings>): PrinterSettingsState {
  const [settings, setSettings] = useState<PrinterSettings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    load()
      .then((value) => {
        if (mounted.current) setSettings(value)
      })
      .catch((err: unknown) => {
        if (mounted.current) setError(toUserMessage(err))
      })
    return () => {
      mounted.current = false
    }
  }, [load])

  async function save(next: PrinterSettings) {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const saved = await setPrinterSettings(next)
      if (mounted.current) setSettings(saved)
    } catch (err) {
      if (mounted.current) setError(toUserMessage(err))
    } finally {
      if (mounted.current) setSaving(false)
    }
  }

  return { settings, error, saving, save }
}
