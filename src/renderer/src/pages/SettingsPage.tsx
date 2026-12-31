import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'
import { applyTheme, applyPrimaryColor } from '../theme'
import { useSettings } from '../context/SettingsContext'
import type { AppSettings, VoceChangelog } from '../../../types/shared'
import ChangelogModal from '../components/ChangelogModal'
import RestoreDialog from '../components/backup/RestoreDialog'
import ResetPasswordDialog from '../components/backup/ResetPasswordDialog'
import ChangePasswordDialog from '../components/backup/ChangePasswordDialog'
import DriveRestoreDialog from '../components/backup/DriveRestoreDialog'
import SicurezzaSezione from '../components/sicurezza/SicurezzaSezione'
import CartellaCampo from '../components/settings/CartellaCampo'
import { ridimensionaLogo } from '../utils/logo'
import Tooltip from '../components/ui/Tooltip'
import Section from '../components/ui/Section'
import Button from '../components/ui/Button'
import { AzioniTestata } from '../components/ui/Testata'
import IndiceSezioni from '../components/settings/IndiceSezioni'
import NumerazioneRicevute from '../components/settings/NumerazioneRicevute'
import RigaImpostazione from '../components/settings/RigaImpostazione'
import {
  inputClass,
  inputBase,
  labelClass,
  checkboxClass,
  linkClass,
  selectClass,
  selectBase,
} from '../components/ui/form-classes'
import Tendina from '../components/ui/Tendina'
import Icona from '../components/ui/Icona'

// ── Colori preset ─────────────────────────────────────────────────────────────

interface PresetColor {
  labelKey: string
  rgb: string
}

const PRESET_COLORS: PresetColor[] = [
  { labelKey: 'impostazioni.colore_blu', rgb: '37,99,235' },
  { labelKey: 'impostazioni.colore_indaco', rgb: '79,70,229' },
  { labelKey: 'impostazioni.colore_viola', rgb: '124,58,237' },
  { labelKey: 'impostazioni.colore_rosa', rgb: '219,39,119' },
  { labelKey: 'impostazioni.colore_rosso', rgb: '220,38,38' },
  { labelKey: 'impostazioni.colore_arancione', rgb: '194,65,12' },
  { labelKey: 'impostazioni.colore_verde', rgb: '21,128,61' },
  { labelKey: 'impostazioni.colore_teal', rgb: '15,118,110' },
]

// ── Widget disponibili ────────────────────────────────────────────────────────

interface WidgetDef {
  id: string
  labelKey: string
  defaultOn: boolean
}

const WIDGET_DEFS: WidgetDef[] = [
  { id: 'indicatori', labelKey: 'impostazioni.widget_indicatori', defaultOn: true },
  { id: 'scadenze', labelKey: 'impostazioni.widget_scadenze', defaultOn: true },
  { id: 'incassi', labelKey: 'impostazioni.widget_incassi', defaultOn: true },
  { id: 'abbonamenti', labelKey: 'impostazioni.widget_abbonamenti', defaultOn: true },
  { id: 'tesseramenti', labelKey: 'impostazioni.widget_tesseramenti', defaultOn: true },
  { id: 'compleanni', labelKey: 'impostazioni.widget_compleanni', defaultOn: false },
]

/**
 * Converte una stringa "R,G,B" in un colore esadecimale "#rrggbb"
 * usato dall'input type="color".
 */
function rgbStringToHex(rgb: string): string {
  const parts = rgb.split(',').map((s) => parseInt(s.trim(), 10))
  if (parts.length !== 3 || parts.some(isNaN)) return '#2563eb'
  const [r, g, b] = parts
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
      .join('')
  )
}

/**
 * Converte un colore esadecimale "#rrggbb" nella stringa "R,G,B"
 * attesa da AppSettings.primaryColor.
 */
function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `${r},${g},${b}`
}

const ESADECIMALE = /^#?[0-9a-f]{6}$/i

/** Le sezioni della pagina, nell'ordine dell'indice. */
const SEZIONI = [
  { id: 'dati-attivita', labelKey: 'impostazioni.sezione_dati_attivita' },
  { id: 'aspetto', labelKey: 'impostazioni.sezione_aspetto' },
  { id: 'ricevute', labelKey: 'impostazioni.sezione_ricevute' },
  { id: 'scadenze', labelKey: 'impostazioni.sezione_scadenze' },
  { id: 'dashboard', labelKey: 'impostazioni.sezione_dashboard' },
  { id: 'backup', labelKey: 'backup.titolo' },
  { id: 'sicurezza', labelKey: 'impostazioni.sezione_sicurezza' },
  { id: 'informazioni', labelKey: 'impostazioni.sezione_info' },
]

/** Proprietà comuni a tutte le sezioni. */
const sezione = (id: string): { id: string; titoloGrande: true; className: string } => ({
  id,
  titoloGrande: true,
  className: 'scroll-mt-8 max-[1199px]:scroll-mt-4',
})

const sottoClass = 'text-sm text-gray-600 dark:text-gray-400'
const erroreClass = 'text-sm text-red-700 dark:text-red-400'
const chiudiClass =
  'shrink-0 rounded text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500'
const casellaClass = 'flex min-h-10 cursor-pointer items-center gap-2 text-sm text-gray-900 dark:text-gray-100 select-none'
const grigliaClass = 'grid grid-cols-2 gap-6'
const numeroClass = `text-right tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`

// ── Form state ────────────────────────────────────────────────────────────────

interface FormState {
  theme: 'light' | 'dark' | 'system'
  language: string
  primaryColor: string // "R,G,B"
  dicitura_pie: string
  expiry_warning_days_certificates: string
  expiry_warning_days_memberships: string
  expiry_warning_days_subscriptions: string
  dashboard_widgets: string[]
  ragione_sociale: string
  indirizzo_attivita: string
  codice_fiscale_piva: string
  logo_base64: string
  backup_on_close: boolean
  backup_periodic_enabled: boolean
  backup_periodic_hours: number
  backup_retention: number
}

interface FormErrors {
  expiry_warning_days_certificates?: string
  expiry_warning_days_memberships?: string
  expiry_warning_days_subscriptions?: string
}

// ── Componente principale ──────────────────────────────────────────────────────

export default function SettingsPage(): React.JSX.Element {
  const { t } = useTranslation()
  const { refresh: refreshSettings } = useSettings()

  const [backupStatus, setBackupStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [showRestoreDialog, setShowRestoreDialog] = useState(false)
  const [showResetPasswordDialog, setShowResetPasswordDialog] = useState(false)
  const [showChangePasswordDialog, setShowChangePasswordDialog] = useState(false)
  const backupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Drive OAuth state
  const [driveConnected, setDriveConnected] = useState(false)
  const [isConnectingDrive, setIsConnectingDrive] = useState(false)
  const [driveError, setDriveError] = useState<string | null>(null)
  const [isDriveBacking, setIsDriveBacking] = useState(false)
  const [driveBackupMsg, setDriveBackupMsg] = useState<string | null>(null)
  const [showDriveRestore, setShowDriveRestore] = useState(false)

  // Versione app e controllo aggiornamenti
  const [appVersion, setAppVersion] = useState('')
  const [novitaCorrente, setNovitaCorrente] = useState<VoceChangelog[]>([])
  const [novitaAperte, setNovitaAperte] = useState(false)
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false)
  const [updateCheckResult, setUpdateCheckResult] = useState<'idle' | 'errore'>('idle')
  const [updateErrorMsg, setUpdateErrorMsg] = useState<string | null>(null)

  // Sync state — il tipo è inferito come SyncStatus (dalla firma del preload) con pollingSec aggiunto
  const [syncStatus, setSyncStatus] = useState<ReturnType<typeof window.api.sync.status> extends Promise<infer T> ? T | null : never>(null)
  const [isSyncNow, setIsSyncNow] = useState(false)
  const [syncNowResult, setSyncNowResult] = useState<'idle' | 'ok' | 'errore'>('idle')
  const [syncError, setSyncError] = useState<string | null>(null)
  const syncNowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [form, setForm] = useState<FormState>({
    theme: 'system',
    language: 'it',
    primaryColor: '37,99,235',
    dicitura_pie: '',
    expiry_warning_days_certificates: '30',
    expiry_warning_days_memberships: '30',
    expiry_warning_days_subscriptions: '30',
    dashboard_widgets: ['indicatori', 'scadenze', 'incassi', 'abbonamenti', 'tesseramenti'],
    ragione_sociale: '',
    indirizzo_attivita: '',
    codice_fiscale_piva: '',
    logo_base64: '',
    backup_on_close: true,
    backup_periodic_enabled: false,
    backup_periodic_hours: 6,
    backup_retention: 10,
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [isLoading, setIsLoading] = useState(true)
  // Copia in stato dell'ultimo salvato: serve a dire in testata se c'è qualcosa in attesa
  const [salvato, setSalvato] = useState<FormState | null>(null)
  // Testo del colore mentre lo si scrive (null: si mostra quello in uso)
  const [bozzaColore, setBozzaColore] = useState<string | null>(null)
  const [coloreErrato, setColoreErrato] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  // Ultimo stato del modulo persistito: base per capire cosa è cambiato (salvataggio automatico)
  const ultimoSalvatoRef = useRef<FormState | null>(null)
  const statoRef = useRef<HTMLParagraphElement>(null)
  // Salvataggio in attesa del debounce: eseguito subito se si esce dalla pagina
  const salvaInSospesoRef = useRef<(() => void) | null>(null)

  // Listener eventi aggiornamento (separato — non dipende dalle impostazioni)
  useEffect(() => {
    const unsubNotAvailable = window.api.on('update:not-available', () => {
      setIsCheckingUpdate(false)
    })
    const unsubAvailable = window.api.on('update:available', () => {
      setIsCheckingUpdate(false)
    })
    const unsubError = window.api.on('update:error', (...args: unknown[]) => {
      setIsCheckingUpdate(false)
      setUpdateCheckResult('errore')
      setUpdateErrorMsg((args[0] as string | undefined) ?? null)
    })
    return () => {
      unsubNotAvailable()
      unsubAvailable()
      unsubError()
    }
  }, [])

  // Caricamento impostazioni al mount
  useEffect(() => {
    setIsLoading(true)
    void window.api.backup.drive.isConnected().then(c => setDriveConnected(c)).catch(() => {})
    void window.api.app.getVersion().then(v => setAppVersion(v)).catch(() => {})
    void window.api.changelog.getCurrent().then(v => setNovitaCorrente(v)).catch(() => {})
    void window.api.sync.status().then(s => setSyncStatus(s)).catch(() => {})
    window.api.settings
      .get()
      .then((s: AppSettings) => {
        const caricato: FormState = {
          theme: s.theme,
          language: s.language ?? 'it',
          primaryColor: s.primaryColor ?? '37,99,235',
          dicitura_pie: s.dicitura_pie ?? '',
          expiry_warning_days_certificates: String(
            s.expiry_warning_days_certificates ?? 30
          ),
          expiry_warning_days_memberships: String(
            s.expiry_warning_days_memberships ?? 30
          ),
          expiry_warning_days_subscriptions: String(
            s.expiry_warning_days_subscriptions ?? 30
          ),
          dashboard_widgets: Array.isArray(s.dashboard_widgets)
            ? s.dashboard_widgets
            : ['indicatori', 'scadenze', 'incassi', 'abbonamenti', 'tesseramenti'],
          ragione_sociale: s.ragione_sociale ?? '',
          indirizzo_attivita: s.indirizzo_attivita ?? '',
          codice_fiscale_piva: s.codice_fiscale_piva ?? '',
          logo_base64: s.logo_base64 ?? '',
          backup_on_close: s.backup_on_close ?? true,
          backup_periodic_enabled: s.backup_periodic_enabled ?? false,
          backup_periodic_hours: s.backup_periodic_hours ?? 6,
          backup_retention: s.backup_retention ?? 10,
        }
        ultimoSalvatoRef.current = caricato
        setSalvato(caricato)
        setForm(caricato)
      })
      .catch(() => {
        setSaveError(t('common.error_generic'))
      })
      .finally(() => {
        setIsLoading(false)
      })

    return () => {
      if (backupTimerRef.current !== null) {
        clearTimeout(backupTimerRef.current)
      }
      if (syncNowTimerRef.current !== null) {
        clearTimeout(syncNowTimerRef.current)
      }
    }
  }, [t])

  // ── Validazione ─────────────────────────────────────────────────────────────

  function validateWarningDays(value: string): boolean {
    const n = parseInt(value, 10)
    return Number.isInteger(n) && n >= 1 && n <= 365 && value.trim() !== ''
  }

  const validate = useCallback(
    (data: FormState): FormErrors => {
      const errs: FormErrors = {}

      if (!validateWarningDays(data.expiry_warning_days_certificates)) {
        errs.expiry_warning_days_certificates = t('impostazioni.errore_giorni_range')
      }

      if (!validateWarningDays(data.expiry_warning_days_memberships)) {
        errs.expiry_warning_days_memberships = t('impostazioni.errore_giorni_range')
      }

      if (!validateWarningDays(data.expiry_warning_days_subscriptions)) {
        errs.expiry_warning_days_subscriptions = t('impostazioni.errore_giorni_range')
      }

      return errs
    },
    [t]
  )

  // ── Handlers ────────────────────────────────────────────────────────────────

  function handleThemeChange(v: string): void {
    const value = v as 'light' | 'dark' | 'system'
    setForm((prev) => ({ ...prev, theme: value }))
  }

  function handleLanguageChange(value: string): void {
    setForm((prev) => ({ ...prev, language: value }))
  }

  function handleColorPickerChange(e: React.ChangeEvent<HTMLInputElement>): void {
    const rgb = hexToRgbString(e.target.value)
    azzeraBozzaColore()
    setForm((prev) => ({ ...prev, primaryColor: rgb }))
  }

  function azzeraBozzaColore(): void {
    setBozzaColore(null)
    setColoreErrato(false)
  }

  /** Si applica solo quando è un colore completo: il resto non viene salvato. */
  function handleColorTextChange(e: React.ChangeEvent<HTMLInputElement>): void {
    const testo = e.target.value
    setBozzaColore(testo)
    setColoreErrato(false)
    if (ESADECIMALE.test(testo.trim())) {
      setForm((prev) => ({ ...prev, primaryColor: hexToRgbString(testo.trim()) }))
    }
  }

  function handleColorTextBlur(): void {
    if (bozzaColore === null) return
    if (ESADECIMALE.test(bozzaColore.trim())) azzeraBozzaColore()
    else setColoreErrato(true)
  }

  function handlePresetColor(rgb: string): void {
    azzeraBozzaColore()
    setForm((prev) => ({ ...prev, primaryColor: rgb }))
  }

  function handleDizituraChange(e: React.ChangeEvent<HTMLTextAreaElement>): void {
    const value = e.target.value.slice(0, 200)
    setForm((prev) => ({ ...prev, dicitura_pie: value }))
  }

  function handleWarningDaysChange(field: keyof Pick<FormState, 'expiry_warning_days_certificates' | 'expiry_warning_days_memberships' | 'expiry_warning_days_subscriptions'>) {
    return (e: React.ChangeEvent<HTMLInputElement>): void => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }))
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function handleWidgetToggle(widgetId: string): void {
    setForm((prev) => {
      const current = prev.dashboard_widgets
      const isActive = current.includes(widgetId)
      const updated = isActive
        ? current.filter((w) => w !== widgetId)
        : [...current, widgetId]
      return { ...prev, dashboard_widgets: updated }
    })
  }

  function handleRagioneSocialeChange(e: React.ChangeEvent<HTMLInputElement>): void {
    setForm((prev) => ({ ...prev, ragione_sociale: e.target.value }))
  }

  function handleIndirizzoChange(e: React.ChangeEvent<HTMLInputElement>): void {
    setForm((prev) => ({ ...prev, indirizzo_attivita: e.target.value }))
  }

  function handleCodFiscalePivaChange(e: React.ChangeEvent<HTMLInputElement>): void {
    setForm((prev) => ({ ...prev, codice_fiscale_piva: e.target.value }))
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0]
    // Reset il valore dell'input per permettere di ricaricare lo stesso file
    e.target.value = ''
    if (!file) return
    setLogoError(null)
    try {
      // Ridimensiona dentro il box della ricevuta mantenendo il rapporto d'aspetto
      // e normalizza a PNG (evita logo troppo grandi / formati non stampabili).
      const ridimensionato = await ridimensionaLogo(file)
      setForm((prev) => ({ ...prev, logo_base64: ridimensionato }))
    } catch (err) {
      const code = err instanceof Error ? err.message : ''
      setLogoError(
        code === 'LOGO_FORMATO_NON_SUPPORTATO'
          ? t('impostazioni.logo_errore_formato')
          : t('impostazioni.logo_errore_generico')
      )
    }
  }

  function handleLogoRimuovi(): void {
    setLogoError(null)
    setForm((prev) => ({ ...prev, logo_base64: '' }))
  }

  function handleBackupOnCloseChange(e: React.ChangeEvent<HTMLInputElement>): void {
    setForm((prev) => ({ ...prev, backup_on_close: e.target.checked }))
  }

  async function handleDriveConnect(): Promise<void> {
    setDriveError(null)
    setIsConnectingDrive(true)
    try {
      await window.api.backup.drive.connect()
      setDriveConnected(true)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('DRIVE_CREDENTIALS_MISSING')) {
        setDriveError(t('backup.drive_non_configurato'))
      } else {
        setDriveError(t('backup.drive_errore_connessione'))
      }
    } finally {
      setIsConnectingDrive(false)
    }
  }

  async function handleDriveDisconnect(): Promise<void> {
    try {
      await window.api.backup.drive.disconnect()
      setDriveConnected(false)
      setDriveError(null)
    } catch {
      setDriveError(t('backup.drive_errore_connessione'))
    }
  }

  async function handleDriveBackup(): Promise<void> {
    setDriveBackupMsg(null)
    // Un errore rimasto da prima nasconderebbe l'esito di questo backup
    setDriveError(null)
    setIsDriveBacking(true)
    try {
      const path = await window.api.backup.automatico()
      await window.api.backup.drive.backup({ backupPath: path })
      setDriveBackupMsg(t('backup.drive_backup_completato'))
    } catch {
      setDriveBackupMsg(t('backup.drive_backup_errore'))
    } finally {
      setIsDriveBacking(false)
    }
  }

  /** Traduce un errore di sync in un messaggio leggibile. */
  function mapSyncError(err: unknown): string {
    const msg = err instanceof Error ? err.message : ''
    if (msg.includes('SYNC_DRIVE_NON_CONNESSO')) return t('sync.drive_non_connesso')
    if (msg.includes('SYNC_PASSWORD_MISMATCH')) return t('sync.errore_password_diversa')
    return msg.trim().length > 0 ? msg : t('sync.sincronizza_errore')
  }

  async function handleSyncEnable(): Promise<void> {
    setSyncError(null)
    try {
      await window.api.sync.enable()
      const s = await window.api.sync.status()
      setSyncStatus(s)
      window.dispatchEvent(new CustomEvent('gm:sync-config-changed'))
    } catch (err) {
      setSyncError(mapSyncError(err))
      // Riallinea lo stato (enableSync fa rollback a disabilitato in caso di errore)
      const s = await window.api.sync.status().catch(() => null)
      if (s !== null) setSyncStatus(s)
    }
  }

  async function handleSyncDisable(): Promise<void> {
    setSyncError(null)
    try {
      await window.api.sync.disable()
      const s = await window.api.sync.status()
      setSyncStatus(s)
      window.dispatchEvent(new CustomEvent('gm:sync-config-changed'))
    } catch (err) {
      setSyncError(mapSyncError(err))
    }
  }

  async function handleSyncNow(): Promise<void> {
    setSyncNowResult('idle')
    setSyncError(null)
    setIsSyncNow(true)
    try {
      await window.api.sync.now()
      const s = await window.api.sync.status()
      setSyncStatus(s)
      setSyncNowResult('ok')
    } catch (err) {
      setSyncNowResult('errore')
      setSyncError(mapSyncError(err))
    } finally {
      setIsSyncNow(false)
      if (syncNowTimerRef.current !== null) clearTimeout(syncNowTimerRef.current)
      syncNowTimerRef.current = setTimeout(() => setSyncNowResult('idle'), 4000)
    }
  }

  async function handleSyncSetPolling(sec: number): Promise<void> {
    try {
      await window.api.sync.setPolling(sec)
      const s = await window.api.sync.status()
      setSyncStatus(s)
      window.dispatchEvent(new CustomEvent('gm:sync-config-changed'))
    } catch (err) {
      setSyncError(mapSyncError(err))
    }
  }

  function handleCheckUpdate(): void {
    setIsCheckingUpdate(true)
    setUpdateCheckResult('idle')
    setUpdateErrorMsg(null)
    void window.api.updater.check()
  }

  /** Impostazioni persistite dal modulo. */
  function payloadDa(f: FormState): Partial<AppSettings> {
    return {
      theme: f.theme,
      language: f.language,
      primaryColor: f.primaryColor,
      dicitura_pie: f.dicitura_pie,
      expiry_warning_days_certificates: parseInt(f.expiry_warning_days_certificates, 10),
      expiry_warning_days_memberships: parseInt(f.expiry_warning_days_memberships, 10),
      expiry_warning_days_subscriptions: parseInt(f.expiry_warning_days_subscriptions, 10),
      dashboard_widgets: f.dashboard_widgets,
      ragione_sociale: f.ragione_sociale,
      indirizzo_attivita: f.indirizzo_attivita,
      codice_fiscale_piva: f.codice_fiscale_piva,
      logo_base64: f.logo_base64,
      backup_on_close: f.backup_on_close,
      backup_periodic_enabled: f.backup_periodic_enabled,
      backup_periodic_hours: f.backup_periodic_hours,
      backup_retention: f.backup_retention,
    }
  }

  /** Salva solo i campi cambiati rispetto all'ultimo stato persistito. */
  async function salvaModifiche(f: FormState): Promise<void> {
    const nuovo = payloadDa(f)
    const vecchio = ultimoSalvatoRef.current ? payloadDa(ultimoSalvatoRef.current) : {}
    const modifiche: Partial<AppSettings> = {}
    for (const k of Object.keys(nuovo) as (keyof AppSettings)[]) {
      if (JSON.stringify(nuovo[k]) !== JSON.stringify(vecchio[k])) {
        Object.assign(modifiche, { [k]: nuovo[k] })
      }
    }
    if (Object.keys(modifiche).length === 0) return
    setSaveError(null)
    try {
      await window.api.settings.set(modifiche)
      ultimoSalvatoRef.current = f
      setSalvato(f)
      // Applica immediatamente lingua, tema e colore senza riavvio (C4)
      if (f.language !== i18n.language) {
        await i18n.changeLanguage(f.language)
      }
      applyTheme(f.theme)
      if (f.primaryColor) {
        applyPrimaryColor(f.primaryColor)
      }
      // Aggiorna il context delle impostazioni (soglie scadenza, widget, ecc.) (C5)
      refreshSettings()
    } catch {
      setSaveError(t('common.error_generic'))
    }
  }

  // Riferimento sempre aggiornato, per usarlo dagli effetti senza riavviarli a ogni render
  const salvaModificheRef = useRef(salvaModifiche)
  useEffect(() => {
    salvaModificheRef.current = salvaModifiche
  })

  // Salvataggio automatico: ogni modifica valida viene persistita dopo una breve pausa
  useEffect(() => {
    salvaInSospesoRef.current = null
    if (isLoading || ultimoSalvatoRef.current === null) return
    if (JSON.stringify(form) === JSON.stringify(ultimoSalvatoRef.current)) {
      // Tornati ai valori salvati: un errore precedente non ha più niente da segnalare
      setSaveError(null)
      return
    }
    const esegui = (): void => {
      salvaInSospesoRef.current = null
      const errs = validate(form)
      if (Object.keys(errs).length > 0) {
        setErrors(errs)
        return
      }
      void salvaModificheRef.current(form)
    }
    salvaInSospesoRef.current = esegui
    const id = setTimeout(esegui, 600)
    return () => clearTimeout(id)
  }, [form, isLoading, validate])

  // Uscendo dalla pagina prima della fine della pausa, la modifica non va persa
  useEffect(() => {
    return () => {
      salvaInSospesoRef.current?.()
    }
  }, [])

  async function handleBackupNow(): Promise<void> {
    setBackupStatus(null)
    setIsBackingUp(true)
    try {
      const path = await window.api.backup.automatico()
      if (backupTimerRef.current !== null) clearTimeout(backupTimerRef.current)
      setBackupStatus({ type: 'success', message: t('backup.backup_completato', { path }) })
      backupTimerRef.current = setTimeout(() => setBackupStatus(null), 5000)
    } catch {
      setBackupStatus({ type: 'error', message: t('backup.backup_errore') })
    } finally {
      setIsBackingUp(false)
    }
  }

  /** Ritenta il salvataggio dei campi rimasti in sospeso. */
  function riprovaSalvataggio(): void {
    // Il pulsante sparisce con l'errore: il focus passa allo stato, che racconta l'esito
    statoRef.current?.focus()
    setSaveError(null)
    const errs = validate(form)
    if (Object.keys(errs).length > 0) setErrors(errs)
    else void salvaModifiche(form)
  }

  // ── Rendering ───────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
      </div>
    )
  }

  const hexColor = rgbStringToHex(form.primaryColor)

  // Stato del salvataggio automatico, mostrato in testata
  const erroreSalvataggio =
    saveError !== null
      ? ultimoSalvatoRef.current === null
        ? saveError
        : t('impostazioni.non_salvato_errore')
      : Object.values(errors).some(Boolean)
        ? t('impostazioni.non_salvato_preavviso')
        : coloreErrato
          ? t('impostazioni.non_salvato_colore')
          : null
  const inAttesa = salvato !== null && JSON.stringify(form) !== JSON.stringify(salvato)

  const rigaGiorni = (
    campo: keyof FormErrors,
    id: string,
    etichetta: string,
  ): React.JSX.Element => (
    <div className="flex min-h-14 items-center gap-4 border-t border-gray-100 dark:border-gray-800 py-1">
      {/* L'errore sta sotto l'etichetta, nello spazio che la riga ha già */}
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-sm text-gray-900 dark:text-gray-100">
          {etichetta}
        </label>
        {errors[campo] && (
          <p id={`${id}-error`} role="alert" className={erroreClass}>
            {errors[campo]}
          </p>
        )}
      </div>
      <input
        id={id}
        type="number"
        min={1}
        max={365}
        step={1}
        value={form[campo]}
        onChange={handleWarningDaysChange(campo)}
        className={`w-[4.5rem] shrink-0 ${inputBase} ${numeroClass} aria-[invalid=true]:border-red-700 dark:aria-[invalid=true]:border-red-400`}
        aria-describedby={errors[campo] ? `${id}-error` : undefined}
        aria-invalid={errors[campo] !== undefined}
      />
      <span className={sottoClass}>{t('impostazioni.giorni')}</span>
    </div>
  )

  return (
    <div className="relative grid grid-cols-[200px_minmax(0,720px)] items-start gap-8 max-[1199px]:grid-cols-[152px_minmax(0,1fr)] max-[1199px]:gap-6">
      <AzioniTestata>
        <p
          ref={statoRef}
          tabIndex={-1}
          role="status"
          aria-live="polite"
          data-testid="stato-salvataggio"
          className={[
            'flex items-center gap-2 text-sm rounded',
            erroreSalvataggio !== null
              ? 'text-red-700 dark:text-red-400'
              : inAttesa
                ? 'text-gray-600 dark:text-gray-400'
                : 'text-green-800 dark:text-green-300',
          ].join(' ')}
        >
          {erroreSalvataggio === null && !inAttesa && <Icona nome="check" misura={16} />}
          {erroreSalvataggio ??
            (inAttesa ? t('impostazioni.salvataggio_in_corso') : t('impostazioni.salvato'))}
        </p>
        {saveError !== null && ultimoSalvatoRef.current !== null && (
          <Button data-testid="btn-riprova-salvataggio" onClick={riprovaSalvataggio}>
            {t('common.retry')}
          </Button>
        )}
      </AzioniTestata>

      <IndiceSezioni voci={SEZIONI.map((s) => ({ id: s.id, etichetta: t(s.labelKey) }))} />

      <div className="flex min-w-0 flex-col gap-6">
      {/* Le impostazioni si salvano da sole: il form serve solo a raggruppare i campi */}
      <form onSubmit={(e) => { e.preventDefault() }} noValidate className="flex flex-col gap-6">

        {/* ── Sezione Dati attività ────────────────────────────────────────── */}
        <Section
          {...sezione('dati-attivita')}
          title={t('impostazioni.sezione_dati_attivita')}
          sottotitolo={t('impostazioni.sezione_dati_sottotitolo')}
        >
          <div className={`${grigliaClass} pt-2`}>
            <div className="col-span-2">
              <label htmlFor="settings-ragione-sociale" className={labelClass}>
                {t('impostazioni.ragione_sociale')}
              </label>
              <input
                id="settings-ragione-sociale"
                type="text"
                value={form.ragione_sociale}
                onChange={handleRagioneSocialeChange}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="settings-indirizzo" className={labelClass}>
                {t('impostazioni.indirizzo_attivita')}
              </label>
              <input
                id="settings-indirizzo"
                type="text"
                value={form.indirizzo_attivita}
                onChange={handleIndirizzoChange}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="settings-cf-piva" className={labelClass}>
                {t('impostazioni.codice_fiscale_piva')}
              </label>
              <input
                id="settings-cf-piva"
                type="text"
                value={form.codice_fiscale_piva}
                onChange={handleCodFiscalePivaChange}
                className={inputClass}
              />
            </div>

            <div className="col-span-2">
              <p className={labelClass}>{t('impostazioni.logo')}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {form.logo_base64 ? (
                  <img
                    src={form.logo_base64}
                    alt={t('impostazioni.logo_anteprima')}
                    className="h-16 min-w-16 max-w-[200px] rounded-lg border border-gray-200 dark:border-gray-700 bg-white object-contain p-1"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-[#858C99] dark:border-gray-500 bg-gray-100 dark:bg-surface-raised text-sm text-gray-600 dark:text-gray-400"
                  >
                    {t('impostazioni.logo_segnaposto')}
                  </span>
                )}
                <label
                  htmlFor="settings-logo-upload"
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-4 text-sm font-medium text-gray-900 dark:text-gray-100 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800 focus-within:ring-2 focus-within:ring-primary-500"
                >
                  {t('impostazioni.logo_carica')}
                  <input
                    id="settings-logo-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                    onChange={(e) => void handleLogoFileChange(e)}
                    className="sr-only"
                  />
                </label>
                {form.logo_base64 && (
                  <button
                    type="button"
                    onClick={handleLogoRimuovi}
                    className="min-h-10 rounded text-sm font-medium text-red-700 dark:text-red-400 hover:underline underline-offset-4"
                  >
                    {t('impostazioni.logo_rimuovi')}
                  </button>
                )}
              </div>
              {/* L'errore prende il posto del suggerimento: niente si sposta */}
              <p
                role={logoError ? 'alert' : undefined}
                className={`mt-2 ${logoError ? erroreClass : sottoClass}`}
              >
                {logoError ?? t('impostazioni.logo_hint')}
              </p>
            </div>
          </div>
        </Section>

        {/* ── Sezione Aspetto ──────────────────────────────────────────────── */}
        <Section {...sezione('aspetto')} title={t('impostazioni.sezione_aspetto')}>
          <div className={`${grigliaClass} pt-2`}>
            <div>
              <label htmlFor="settings-theme" className={labelClass}>
                {t('impostazioni.tema')}
              </label>
              <Tendina
                id="settings-theme"
                value={form.theme}
                onChange={handleThemeChange}
                className={selectClass}
                opzioni={[
                  { value: 'system', label: t('impostazioni.tema_sistema') },
                  { value: 'light', label: t('impostazioni.tema_chiaro') },
                  { value: 'dark', label: t('impostazioni.tema_scuro') },
                ]}
              />
            </div>

            <div>
              <label htmlFor="settings-language" className={labelClass}>
                {t('impostazioni.lingua')}
              </label>
              <Tendina
                id="settings-language"
                value={form.language}
                onChange={handleLanguageChange}
                className={selectClass}
                opzioni={[
                  { value: 'it', label: t('impostazioni.lingua_it') },
                  { value: 'en', label: t('impostazioni.lingua_en') },
                ]}
              />
            </div>

            <div className="col-span-2">
              <p className={labelClass}>{t('impostazioni.colore_primario')}</p>
              <div className="flex flex-wrap gap-4" role="group" aria-label={t('impostazioni.colore_primario')}>
                {PRESET_COLORS.map((preset) => {
                  const isSelected = form.primaryColor === preset.rgb
                  const presetLabel = t(preset.labelKey)
                  return (
                    <Tooltip key={preset.rgb} testo={presetLabel}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handlePresetColor(preset.rgb)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary-500 dark:focus-visible:ring-offset-gray-900"
                        style={{ backgroundColor: rgbStringToHex(preset.rgb) }}
                      >
                        {isSelected && <Icona nome="check" misura={16} />}
                        <span className="sr-only">{presetLabel}</span>
                      </button>
                    </Tooltip>
                  )
                })}
              </div>
            </div>

            <div>
              <label htmlFor="settings-color-hex" className={labelClass}>
                {t('impostazioni.colore_personalizzato')}
              </label>
              <div className="flex gap-2">
                <input
                  id="settings-color-hex"
                  type="text"
                  maxLength={7}
                  spellCheck={false}
                  value={bozzaColore ?? hexColor.toUpperCase()}
                  onChange={handleColorTextChange}
                  onBlur={handleColorTextBlur}
                  aria-invalid={coloreErrato}
                  aria-describedby="settings-color-errore"
                  className={`min-w-0 flex-1 ${inputBase} aria-[invalid=true]:border-red-700 dark:aria-[invalid=true]:border-red-400`}
                />
                <input
                  id="settings-color"
                  type="color"
                  value={hexColor}
                  onChange={handleColorPickerChange}
                  className="h-10 w-10 shrink-0 cursor-pointer rounded-lg border border-[#858C99] dark:border-gray-500 bg-white dark:bg-surface-raised p-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  aria-label={t('impostazioni.colore_selettore')}
                />
              </div>
              <p id="settings-color-errore" className={`min-h-5 ${erroreClass}`}>
                {coloreErrato ? t('impostazioni.colore_errore') : ''}
              </p>
            </div>
          </div>
        </Section>

        {/* ── Sezione Ricevute ─────────────────────────────────────────────── */}
        <Section {...sezione('ricevute')} title={t('impostazioni.sezione_ricevute')}>
          <div className="flex flex-col gap-6 pt-2">
            <NumerazioneRicevute />

            <CartellaCampo
              chiave="receipt_download_dir"
              id="settings-receipt-dir"
              labelKey="impostazioni.cartella_ricevute_label"
              placeholderKey="impostazioni.cartella_ricevute_placeholder"
              helpKey="impostazioni.cartella_ricevute_help"
            />

            <div>
              <label htmlFor="settings-dicitura" className={labelClass}>
                {t('impostazioni.dicitura_pie')}
              </label>
              <textarea
                id="settings-dicitura"
                value={form.dicitura_pie}
                onChange={handleDizituraChange}
                rows={2}
                maxLength={200}
                className={`${inputClass} !h-auto resize-none py-2`}
              />
              <p className={`mt-1 text-right ${sottoClass}`}>{form.dicitura_pie.length}/200</p>
            </div>
          </div>
        </Section>

        {/* ── Sezione Scadenze ─────────────────────────────────────────────── */}
        <Section {...sezione('scadenze')} title={t('impostazioni.sezione_scadenze')}>
          <div className="pt-2">
            {rigaGiorni('expiry_warning_days_certificates', 'settings-warning-days-cert', t('impostazioni.preavviso_certificati'))}
            {rigaGiorni('expiry_warning_days_memberships', 'settings-warning-days-isc', t('impostazioni.preavviso_iscrizioni'))}
            {rigaGiorni('expiry_warning_days_subscriptions', 'settings-warning-days-abb', t('impostazioni.preavviso_abbonamenti'))}
          </div>
        </Section>

        {/* ── Sezione Dashboard ─────────────────────────────────────────────── */}
        <Section
          {...sezione('dashboard')}
          title={t('impostazioni.sezione_dashboard')}
          sottotitolo={t('impostazioni.dashboard_sottotitolo')}
        >
          <fieldset className="pt-2">
            <legend className="sr-only">{t('impostazioni.sezione_dashboard')}</legend>
            <div className="grid grid-cols-2 gap-x-6">
              {WIDGET_DEFS.map((widget) => (
                <label key={widget.id} className={casellaClass}>
                  <input
                    type="checkbox"
                    checked={form.dashboard_widgets.includes(widget.id)}
                    onChange={() => handleWidgetToggle(widget.id)}
                    className={`${checkboxClass} !h-5 !w-5`}
                  />
                  {t(widget.labelKey)}
                </label>
              ))}
            </div>
          </fieldset>
        </Section>

        {/* ── Sezione Backup (con la sincronizzazione) ─────────────────────── */}
        <Section {...sezione('backup')} title={t('backup.titolo')} data-testid="tab-backup">
          <div className="pt-2 pb-4">
            <CartellaCampo
              chiave="backup_dir"
              id="settings-backup-dir"
              labelKey="backup.cartella_label"
              placeholderKey="backup.cartella_predefinita"
              helpKey="backup.cartella_help"
              className="mb-4"
            />

            <label className={casellaClass}>
              <input
                type="checkbox"
                checked={form.backup_on_close}
                onChange={handleBackupOnCloseChange}
                className={`${checkboxClass} !h-5 !w-5`}
              />
              {t('impostazioni.backup_on_close')}
            </label>

            <div className="flex flex-wrap items-center gap-x-4">
              <label className={casellaClass}>
                <input
                  type="checkbox"
                  checked={form.backup_periodic_enabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, backup_periodic_enabled: e.target.checked }))
                  }
                  className={`${checkboxClass} !h-5 !w-5`}
                />
                {t('backup.periodico_label')}
              </label>
              {form.backup_periodic_enabled && (
                <div className="flex items-center gap-2">
                  <span className={sottoClass}>{t('backup.periodico_ogni')}</span>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    step={1}
                    aria-label={t('backup.periodico_label')}
                    value={form.backup_periodic_hours}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        backup_periodic_hours: Math.min(168, Math.max(1, Number(e.target.value) || 1)),
                      }))
                    }
                    className={`w-24 ${inputBase} tabular-nums`}
                  />
                  <span className={sottoClass}>{t('backup.periodico_ore')}</span>
                </div>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor="settings-backup-retention" className="text-sm text-gray-900 dark:text-gray-100">
                {t('backup.retention_label')}
              </label>
              <input
                id="settings-backup-retention"
                type="number"
                min={1}
                max={100}
                step={1}
                value={form.backup_retention}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    backup_retention: Math.min(100, Math.max(1, Number(e.target.value) || 1)),
                  }))
                }
                className={`w-24 ${inputBase} tabular-nums`}
              />
              <span className={sottoClass}>{t('backup.retention_unita')}</span>
            </div>
          </div>

          <RigaImpostazione
            titolo={t('backup.locale_titolo')}
            azioni={
              <>
                <Button onClick={() => setShowRestoreDialog(true)}>
                  {t('backup.ripristina_pulsante')}
                </Button>
                <Button
                  data-testid="btn-backup-locale"
                  onClick={() => { void handleBackupNow() }}
                  disabled={isBackingUp}
                >
                  {isBackingUp ? t('common.loading') : t('backup.backup_ora')}
                </Button>
              </>
            }
          >
            {/* L'esito prende il posto della spiegazione */}
            <p
              role="status"
              aria-live="polite"
              data-testid={backupStatus?.type === 'success' ? 'backup-success' : undefined}
              className={
                backupStatus === null
                  ? undefined
                  : backupStatus.type === 'success'
                    ? 'break-all text-green-800 dark:text-green-300'
                    : erroreClass
              }
            >
              {backupStatus?.message ?? t('backup.locale_descrizione')}
            </p>
          </RigaImpostazione>

          <RigaImpostazione
            titolo={t('backup.drive_titolo')}
            azioni={
              driveConnected ? (
                <>
                  <Button onClick={() => { void handleDriveBackup() }} disabled={isDriveBacking}>
                    {isDriveBacking ? t('backup.drive_backup_in_corso') : t('backup.drive_backup_ora')}
                  </Button>
                  <Button onClick={() => setShowDriveRestore(true)}>
                    {t('backup.drive_ripristina_pulsante')}
                  </Button>
                  <Button onClick={() => { void handleDriveDisconnect() }}>
                    {t('backup.drive_disconnetti')}
                  </Button>
                </>
              ) : (
                <Button onClick={() => { void handleDriveConnect() }} disabled={isConnectingDrive}>
                  {isConnectingDrive ? t('backup.drive_connessione_in_corso') : t('backup.drive_connetti')}
                </Button>
              )
            }
          >
            <p
              role="status"
              aria-live="polite"
              className={driveError !== null ? erroreClass : undefined}
            >
              {driveError ??
                (driveConnected
                  ? (driveBackupMsg ?? t('backup.drive_connesso'))
                  : t('backup.drive_non_connesso'))}
            </p>
          </RigaImpostazione>

          <RigaImpostazione
            titolo={t('sync.titolo')}
            azioni={
              <>
                {driveConnected && syncStatus?.enabled && (
                  <Button onClick={() => { void handleSyncNow() }} disabled={isSyncNow}>
                    {isSyncNow ? t('sync.sincronizzazione_in_corso') : t('sync.sincronizza_ora')}
                  </Button>
                )}
                <Button
                  data-testid="btn-sync-attiva"
                  disabled={!driveConnected}
                  onClick={() => {
                    if (syncStatus?.enabled) void handleSyncDisable()
                    else void handleSyncEnable()
                  }}
                >
                  {driveConnected && syncStatus?.enabled ? t('sync.disabilita') : t('sync.abilita')}
                </Button>
              </>
            }
          >
            {!driveConnected ? (
              <>
                <p>{t('sync.descrizione')}</p>
                <p>{t('sync.drive_non_connesso')}</p>
              </>
            ) : (
              <>
                <p>{syncStatus?.enabled ? t('sync.stato_attiva') : t('sync.descrizione')}</p>
                {syncStatus !== null && (syncStatus.enabled || syncStatus.lastSyncAt !== null) && (
                  <p>
                    {syncStatus.lastSyncAt !== null
                      ? t('sync.ultimo_sync', {
                          data: new Intl.DateTimeFormat('it-IT', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          }).format(new Date(syncStatus.lastSyncAt)),
                        })
                      : t('sync.stato_aggiornato')}
                  </p>
                )}
                {syncStatus?.dirty === true && (
                  <p className="text-amber-800 dark:text-amber-300">{t('sync.stato_modifiche_locali')}</p>
                )}
                {syncNowResult === 'ok' && (
                  <p role="status" className="text-green-800 dark:text-green-300">{t('sync.sincronizza_ok')}</p>
                )}
                {syncNowResult === 'errore' && syncError === null && (
                  <p role="alert" className={erroreClass}>{t('sync.sincronizza_errore')}</p>
                )}
                {syncError !== null && (
                  <div role="alert" className={`flex items-start gap-2 ${erroreClass}`}>
                    <span className="min-w-0 break-words">{syncError}</span>
                    <button
                      type="button"
                      onClick={() => setSyncError(null)}
                      aria-label={t('common.close')}
                      className={chiudiClass}
                    >
                      <Icona nome="x" misura={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </RigaImpostazione>

          {driveConnected && syncStatus?.enabled && (
            <div className="mt-4">
              <label htmlFor="settings-sync-polling" className={labelClass}>
                {t('sync.intervallo_polling')}
              </label>
              <Tendina
                id="settings-sync-polling"
                value={String(syncStatus.pollingSec ?? 60)}
                onChange={(v) => { void handleSyncSetPolling(parseInt(v, 10)) }}
                className={`block w-48 ${selectBase}`}
                opzioni={[
                  { value: '30', label: `30 ${t('sync.secondi')}` },
                  { value: '60', label: `60 ${t('sync.secondi')}` },
                  { value: '300', label: `300 ${t('sync.secondi')}` },
                ]}
              />
            </div>
          )}
        </Section>

        {/* ── Sezione Sicurezza ────────────────────────────────────────────── */}
        <Section {...sezione('sicurezza')} title={t('impostazioni.sezione_sicurezza')}>
          <div className="pt-2">
            <RigaImpostazione
              titolo={t('sicurezza.password_label')}
              azioni={
                <Button onClick={() => setShowChangePasswordDialog(true)}>
                  {t('backup.cambia_password_pulsante')}
                </Button>
              }
            >
              {t('backup.cambia_password_descrizione')}
            </RigaImpostazione>

            <SicurezzaSezione />

            <RigaImpostazione
              titolo={t('backup.reset_titolo')}
              azioni={
                <Button variant="danger" onClick={() => setShowResetPasswordDialog(true)}>
                  {t('backup.reset_pulsante')}
                </Button>
              }
            />
          </div>
        </Section>
      </form>

      {/* ── Sezione Informazioni app (fuori dal form — non salvabile) ──────── */}
      <Section {...sezione('informazioni')} title={t('impostazioni.sezione_info')}>
        <div className="pt-2">
          <RigaImpostazione
            titolo={t('aggiornamento.versione', { versione: appVersion !== '' ? appVersion : '…' })}
            azioni={
              <>
                {novitaCorrente.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setNovitaAperte(true)}
                    className={`${linkClass} min-h-10 px-2 text-sm`}
                  >
                    {t('changelog.apri')}
                  </button>
                )}
                <Button onClick={handleCheckUpdate} disabled={isCheckingUpdate}>
                  {isCheckingUpdate ? t('aggiornamento.controllo') : t('aggiornamento.controlla_pulsante')}
                </Button>
              </>
            }
          >
            {updateCheckResult === 'errore' ? (
              <div role="alert" className="flex items-start gap-2">
                <div className="min-w-0">
                  <p className={erroreClass}>{t('aggiornamento.errore_verifica')}</p>
                  {updateErrorMsg !== null && <p className="break-all font-mono">{updateErrorMsg}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUpdateCheckResult('idle')
                    setUpdateErrorMsg(null)
                  }}
                  aria-label={t('common.close')}
                  className={chiudiClass}
                >
                  <Icona nome="x" misura={16} />
                </button>
              </div>
            ) : (
              t('app.name')
            )}
          </RigaImpostazione>
        </div>
      </Section>
      </div>

      {/* Dialogs backup — fuori dal form per non interferire con il submit */}
      <RestoreDialog
        isOpen={showRestoreDialog}
        onClose={() => setShowRestoreDialog(false)}
      />
      <ResetPasswordDialog
        isOpen={showResetPasswordDialog}
        onClose={() => setShowResetPasswordDialog(false)}
      />
      <ChangePasswordDialog
        isOpen={showChangePasswordDialog}
        onClose={() => setShowChangePasswordDialog(false)}
      />
      <DriveRestoreDialog isOpen={showDriveRestore} onClose={() => setShowDriveRestore(false)} />
      <ChangelogModal
        isOpen={novitaAperte}
        voci={novitaCorrente}
        onClose={() => setNovitaAperte(false)}
      />
    </div>
  )
}
