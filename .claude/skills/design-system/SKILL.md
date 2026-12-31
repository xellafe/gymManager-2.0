---
name: design-system
description: Linguaggio visivo e convenzioni UI di GymManager 2.0 (token Tailwind, componenti, stati, spaziature, tema, personalizzazione logo/colori, accessibilità di base). Usala per creare o modificare interfacce.
---
# Design system

Obiettivo: interfaccia **moderna, pulita e professionale**, facile per un utente non tecnico.

## Principi
- Gerarchia chiara, spaziatura generosa, poche tipografie, contrasto adeguato.
- Componenti coerenti e riutilizzabili; evita varianti improvvisate.
- Stati sempre gestiti: vuoto, caricamento, errore, successo.
- Feedback immediato sulle azioni (salvataggi, segnalazioni di scadenza, conferme distruttive).

## Token (Tailwind)
- Definisci una palette tematica (primario, superfici, testo, stati success/warning/danger) come variabili CSS / config Tailwind.
- Personalizzazione utente: **logo** e **colore primario** sovrascrivibili dalle impostazioni; le segnalazioni di scadenza usano intervalli configurabili.
- Predisponi tema chiaro/scuro tramite variabili, senza duplicare i componenti.

## Componenti chiave
- Tabelle con ricerca/filtri; schede di dettaglio. Celle con le classi condivise di `components/ui/form-classes.ts`: chi usa `th*` usa anche `td*`.
- Form: classi condivise `inputClass`, `labelClass`, `aiutoClass`, `erroreCampoClass`, `alert*Class`; in fondo a ogni finestra `piedeFinestraClass` (linea a tutta larghezza, pulsanti a destra, «Annulla» prima dell'azione).
- Form con validazione inline e messaggi in italiano (via i18n).
- Widget dashboard con drill-down al click.
- Suggerimenti al passaggio del mouse: sempre `Tooltip` (`components/ui/Tooltip.tsx`), mai l'attributo `title` del browser. Se il testo spiega perché un'azione non è disponibile, usa `descrive` e `aria-disabled` al posto di `disabled`.
- Badge di stato per scadenze (valido / in scadenza / scaduto).

## Accessibilità (di base)
- Elementi interattivi raggiungibili da tastiera; label associate ai campi; focus visibile; contrasto AA in entrambi i temi.
- Il nome accessibile di un collegamento o pulsante contiene il testo visibile.

## Forma e icone
- **Angoli**: 4 px ovunque (`rounded-lg`); 2 px solo nei dettagli interni (etichette di stato, pallini colore, caselle, barre: `rounded`/`rounded-sm`). Tondi solo spinner, radio e simili.
- **Finestre**: se in fondo c'è «Annulla» o «Chiudi», niente «×» (`senzaPulsanteChiudi`; Esc chiude comunque). Il focus parte dal primo campo; nelle conferme distruttive dal pulsante sicuro (`data-autofocus`). Sotto i pulsanti 16 px (`piedeFinestraClass`).
- **Icone**: solo da `components/ui/Icona.tsx` (Tabler outline 3.65.0, MIT), tratto reale di 1 px; 20 px in menu e pulsanti, 16 px per frecce e spunte. Nessun altro set, nessuna `<svg>` scritta a mano altrove.
- **Nome visibile**: «Gym Manager». Non cambiano cartella Drive, filtro dei file di backup, percorsi, `productName`, appId.

## Griglia, scala tipografica, colori, luce
- **Griglia a 8 pt** (4 per i dettagli interni); niente valori frazionari. Controlli alti 40 px (`h-10`), testata 64 px. Larghezza minima 1024 px senza scorrimento orizzontale della pagina né testi tagliati.
- **Scala** (interlinea multipla di 4): 12/16 solo suggerimenti (`Tooltip`) · `text-sm` 14/20 testo, tabelle, etichette, messaggi · `text-base` 16/24 sezioni secondarie · `text-lg` 20/28 sezioni principali e finestre · `text-2xl` 24/32 titolo pagina · `text-3xl` 32/40 numeri chiave. Pesi 400, 500, 600.
- **Colore primario**: scelto dall'utente, usare le classi `primary-*`, mai esadecimali.
- **Superfici scure**: fondo `#0B0F19`, schede `#111827`, rialzate (campi, menu, finestre) `#1B2537` (`bg-surface-raised`).
- **Luce ambientale**: area di lavoro e schermate di avvio `ambient-canvas`; contenitori `card`; riepilogo in cima `card-riepilogo`; finestre, menu e popup `shadow-raised`.

## Disposizione
- Azioni di pagina nella testata, a destra del titolo; una sola azione primaria per vista.
- Azioni di riga solo nel menu «⋯» (`MenuAzioni`), mai pulsanti nella riga.
- Tabelle: colonne di stato e di importo centrate (intestazione e celle), conteggi a destra, il resto a sinistra; ordine … Stato, Importo, azioni.
- Nulla sposta il resto dell'interfaccia: menu e finestre fluttuano, gli errori hanno spazio riservato.
