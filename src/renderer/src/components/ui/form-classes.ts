/** Classi Tailwind condivise per i controlli dei form: un solo aspetto in tutta l'app. */

/** Campo di testo/select senza larghezza: componi con w-full, w-24, flex-1… */
export const inputBase =
  'rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 dark:[color-scheme:dark] text-gray-900 dark:text-gray-100 h-10 px-3 text-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-60 disabled:cursor-not-allowed'

/** Campo a tutta larghezza, il caso più comune. */
export const inputClass = `block w-full ${inputBase}`

/** Menu a tendina (componente Tendina): come il campo di testo, con lo spazio a destra per la freccia. */
export const selectBase = `${inputBase} pr-10`

/** Menu a tendina a tutta larghezza. */
export const selectClass = `block w-full ${selectBase}`

/** Etichetta sopra il campo. */
export const labelClass = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'

/** Checkbox. */
export const checkboxClass =
  'w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-2 focus:ring-primary-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'

/** Testata di tabella (riga <thead>) e cella di intestazione. */
export const theadClass = 'bg-gray-50/80 dark:bg-gray-800/40 border-y border-gray-100 dark:border-gray-800'
export const thClass = 'px-6 py-3 text-left text-xs font-medium text-gray-600 dark:text-gray-300'

/** Messaggio d'errore in un riquadro. */
export const alertErrorClass =
  'rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-400'
