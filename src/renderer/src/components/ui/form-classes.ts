/** Classi Tailwind condivise per i controlli dei form: un solo aspetto in tutta l'app. */

/** Bordo di campi e caselle: abbastanza scuro da passare 3:1 sullo sfondo, in entrambi i temi. */
export const bordoCampo = 'border-[#858C99] dark:border-gray-500'

/** Campo di testo/select senza larghezza: componi con w-full, w-24, flex-1… */
export const inputBase = `rounded-lg border ${bordoCampo} bg-white dark:bg-surface-raised dark:[color-scheme:dark] text-gray-900 dark:text-gray-100 h-10 px-4 text-sm placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-60 disabled:cursor-not-allowed`

/** Campo a tutta larghezza, il caso più comune. */
export const inputClass = `block w-full ${inputBase}`

/** Menu a tendina (componente Tendina): come il campo di testo, con lo spazio a destra per la freccia. */
export const selectBase = `${inputBase} pr-10`

/** Menu a tendina a tutta larghezza. */
export const selectClass = `block w-full ${selectBase}`

/** Etichetta sopra il campo. */
export const labelClass = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1'

/** Checkbox. */
export const checkboxClass = `w-4 h-4 rounded ${bordoCampo} dark:bg-surface-raised dark:checked:bg-primary-600 text-primary-600 focus:ring-2 focus:ring-primary-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`

/** Cerchietto di scelta: la forma tonda la dà @tailwindcss/forms. */
export const radioClass = `w-4 h-4 ${bordoCampo} dark:bg-surface-raised dark:checked:bg-primary-600 text-primary-600 focus:ring-2 focus:ring-primary-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`

/** Messaggio sotto un campo errato. */
export const erroreCampoClass = 'mt-1 text-sm text-red-700 dark:text-red-400'

/** Spiegazione sotto un campo. */
export const aiutoClass = 'mt-1 text-sm text-gray-600 dark:text-gray-400'

/*
 * Tabelle: la cella di intestazione porta sfondo e linee, quella del corpo la linea sotto
 * (non sull'ultima riga). Prima e ultima colonna hanno 24 px verso il bordo della scheda. Sotto i
 * 1200 px i rientri si dimezzano, come nei mockup, per non far scorrere di lato le tabelle.
 */
const thComune =
  'h-10 py-2 px-4 first:pl-6 last:pr-6 max-[1199px]:px-2 max-[1199px]:first:pl-4 max-[1199px]:last:pr-4 text-sm font-medium text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-[#182132] border-y border-gray-200 dark:border-gray-800'
const tdComune =
  'h-16 py-1 px-4 first:pl-6 last:pr-6 max-[1199px]:px-2 max-[1199px]:first:pl-4 max-[1199px]:last:pr-4 text-sm text-gray-900 dark:text-gray-100 border-b border-gray-100 dark:border-gray-800 [tr:last-child>&]:border-b-0'

/** Riga <thead>: stesso sfondo delle celle, anche quando resta ferma in alto. */
export const theadClass = 'bg-gray-50 dark:bg-[#182132]'
export const thClass = `${thComune} text-left`
/** Colonne di stato e di importo. */
export const thCentroClass = `${thComune} text-center`
/** Conteggi. */
export const thDestraClass = `${thComune} text-right`
export const tdClass = `${tdComune} text-left`
export const tdCentroClass = `${tdComune} text-center`
export const tdDestraClass = `${tdComune} text-right`

/** Collegamento di testo nel colore primario. */
export const linkClass =
  'rounded font-medium text-primary-700 dark:text-primary-300 hover:underline underline-offset-4'

/**
 * Fondo di una finestra: linea a tutta larghezza e pulsanti a destra. Il «!» sul margine di sotto
 * serve dentro i contenitori space-y, che altrimenti lo azzerano.
 */
export const piedeFinestraClass =
  '-mx-6 !-mb-6 flex justify-end gap-2 border-t border-gray-200 dark:border-gray-700 px-6 py-4'

/** Messaggio d'errore in un riquadro. */
export const alertErrorClass =
  'rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-400'

/** Avviso non bloccante. */
export const alertWarningClass =
  'rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-4 py-3 text-sm text-amber-800 dark:text-amber-300'

/** Esito positivo. */
export const alertSuccessClass =
  'rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 px-4 py-3 text-sm text-green-800 dark:text-green-300'
