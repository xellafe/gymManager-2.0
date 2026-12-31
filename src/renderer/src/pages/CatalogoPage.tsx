import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TipoIscrizioneRow, TipoAbbonamentoRow } from '../../../types/shared'
import TabellaTipi from '../components/catalog/TabellaTipi'
import TipoIscrizioneForm from '../components/catalog/TipoIscrizioneForm'
import TipoAbbonamentoForm from '../components/catalog/TipoAbbonamentoForm'
import SearchInput from '../components/ui/SearchInput'
import { checkboxClass } from '../components/ui/form-classes'

// Fuori dal componente: oggetti stabili, così gli elenchi non si ricaricano a ogni disegno
const apiIscrizioni = {
  list: (mostraNonValidi: boolean) => window.api.catalogo.tipiIscrizione.list(mostraNonValidi),
  invalida: (id: number) => window.api.catalogo.tipiIscrizione.invalida(id),
  elimina: (id: number) => window.api.catalogo.tipiIscrizione.delete(id),
}
const apiAbbonamenti = {
  list: (mostraNonValidi: boolean) => window.api.catalogo.tipiAbbonamento.list(mostraNonValidi),
  invalida: (id: number) => window.api.catalogo.tipiAbbonamento.invalida(id),
  elimina: (id: number) => window.api.catalogo.tipiAbbonamento.delete(id),
}

export default function CatalogoPage(): React.JSX.Element {
  const { t } = useTranslation()
  const [mostraNonValidi, setMostraNonValidi] = useState(false)
  const [ricerca, setRicerca] = useState('')

  return (
    <div className="space-y-6">
      {/* Ricerca e opzione valgono per entrambe le tabelle */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <SearchInput
          value={ricerca}
          onChange={setRicerca}
          placeholder={t('catalogo.cerca')}
          className="flex-[1_1_320px] max-w-[400px]"
        />
        <label className="flex min-h-10 items-center gap-2 text-sm text-gray-900 dark:text-gray-100 cursor-pointer">
          <input
            type="checkbox"
            checked={mostraNonValidi}
            onChange={(e) => setMostraNonValidi(e.target.checked)}
            className={`${checkboxClass} !w-5 !h-5`}
          />
          {t('catalogo.mostra_non_validi')}
        </label>
      </div>

      <TabellaTipi<TipoIscrizioneRow>
        data-testid="tipi-iscrizione"
        titolo={t('common.tabella_tipi_iscrizione')}
        sottotitolo={t('catalogo.nota_eliminazione')}
        etichettaNuovo={t('catalogo.nuovo_tipo_iscrizione')}
        titoloFormNuovo={t('catalogo.form.titolo_nuovo_iscrizione')}
        titoloFormModifica={t('catalogo.form.titolo_modifica_iscrizione')}
        api={apiIscrizioni}
        renderForm={(tipo, onSuccess, onCancel) => (
          <TipoIscrizioneForm initialData={tipo} onSuccess={onSuccess} onCancel={onCancel} />
        )}
        mostraNonValidi={mostraNonValidi}
        ricerca={ricerca}
      />

      <TabellaTipi<TipoAbbonamentoRow>
        data-testid="tipi-abbonamento"
        titolo={t('common.tabella_tipi_abbonamento')}
        etichettaNuovo={t('catalogo.nuovo_tipo_abbonamento')}
        titoloFormNuovo={t('catalogo.form.titolo_nuovo_abbonamento')}
        titoloFormModifica={t('catalogo.form.titolo_modifica_abbonamento')}
        api={apiAbbonamenti}
        renderForm={(tipo, onSuccess, onCancel) => (
          <TipoAbbonamentoForm initialData={tipo} onSuccess={onSuccess} onCancel={onCancel} />
        )}
        mostraNonValidi={mostraNonValidi}
        ricerca={ricerca}
      />
    </div>
  )
}
