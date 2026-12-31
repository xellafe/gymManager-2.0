import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Tooltip from './ui/Tooltip'

export interface VoceSidebar<Id extends string> {
  id: Id
  icon: React.ReactNode
  label: string
  testId: string
}

interface SidebarProps<Id extends string> {
  voci: VoceSidebar<Id>[]
  /** Voci ancorate in fondo alla barra (es. Impostazioni). */
  vociInFondo: VoceSidebar<Id>[]
  attiva: Id
  onSeleziona: (id: Id) => void
}

/** Preferenza di sola interfaccia, legata a questo computer: non passa dal database. */
const CHIAVE_COMPRESSA = 'gymmanager.sidebar.compressa'

function leggiCompressa(): boolean {
  try {
    return localStorage.getItem(CHIAVE_COMPRESSA) === '1'
  } catch {
    return false
  }
}

function salvaCompressa(compressa: boolean): void {
  try {
    localStorage.setItem(CHIAVE_COMPRESSA, compressa ? '1' : '0')
  } catch {
    // Archivio non disponibile: la scelta vale solo per questa sessione
  }
}

/** Barra laterale: estesa (icone e nomi) o compressa (solo icone, col nome come suggerimento). */
export default function Sidebar<Id extends string>({
  voci,
  vociInFondo,
  attiva,
  onSeleziona,
}: SidebarProps<Id>): React.JSX.Element {
  const { t } = useTranslation()
  const [compressa, setCompressa] = useState(leggiCompressa)
  const etichettaComando = compressa ? t('shell.nav.espandi') : t('shell.nav.comprimi')

  function alterna(): void {
    setCompressa(!compressa)
    salvaCompressa(!compressa)
  }

  const renderVoce = (voce: VoceSidebar<Id>): React.JSX.Element => (
    <Tooltip key={voce.id} testo={compressa ? voce.label : undefined} lato="destra">
      <button
        type="button"
        data-testid={voce.testId}
        onClick={() => onSeleziona(voce.id)}
        aria-current={attiva === voce.id ? 'page' : undefined}
        className={[
          'relative w-full shrink-0 flex items-center gap-4 min-h-10 rounded-lg text-sm font-medium transition-colors text-left whitespace-nowrap',
          compressa ? 'justify-center' : 'px-3',
          attiva === voce.id
            ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/20 dark:text-primary-300'
            : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100',
        ].join(' ')}
      >
        <span className="shrink-0 w-5 h-5">{voce.icon}</span>
        {/* Da compressa il nome resta per gli screen reader */}
        <span className={compressa ? 'sr-only' : ''}>{voce.label}</span>
      </button>
    </Tooltip>
  )

  return (
    <aside
      data-testid="sidebar"
      className={[
        'shrink-0 flex flex-col overflow-hidden bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800',
        'transition-[width] duration-200 motion-reduce:transition-none',
        compressa ? 'w-[4.5rem]' : 'w-60',
      ].join(' ')}
    >
      {/* Stessa altezza fissa della testata della pagina, così i bordi inferiori sono allineati */}
      <div
        className={[
          'flex items-center h-16 shrink-0 border-b border-gray-200 dark:border-gray-800',
          compressa ? 'justify-center' : 'justify-between gap-2 pl-6 pr-4',
        ].join(' ')}
      >
        {!compressa && (
          <span className="truncate text-base font-semibold text-gray-900 dark:text-gray-100">{t('app.name')}</span>
        )}
        <Tooltip testo={etichettaComando} lato="destra">
          <button
            type="button"
            data-testid="sidebar-comprimi"
            onClick={alterna}
            aria-expanded={!compressa}
            aria-label={etichettaComando}
            className="shrink-0 flex items-center justify-center w-10 h-10 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 4.5h12A2.25 2.25 0 0120.25 6.75v10.5A2.25 2.25 0 0118 19.5H6a2.25 2.25 0 01-2.25-2.25V6.75A2.25 2.25 0 016 4.5zM9 4.5v15"
              />
            </svg>
          </button>
        </Tooltip>
      </div>

      <nav
        data-testid="shell-nav"
        className="flex-1 flex flex-col gap-1 p-4 overflow-y-auto overflow-x-hidden"
        aria-label={t('shell.nav.aria_label')}
      >
        {voci.map(renderVoce)}
        <div className="mt-auto pt-4 flex flex-col gap-1">{vociInFondo.map(renderVoce)}</div>
      </nav>
    </aside>
  )
}
