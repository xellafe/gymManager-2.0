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
- Tabelle clienti con ricerca/filtri; schede di dettaglio.
- Form con validazione inline e messaggi in italiano (via i18n).
- Widget dashboard con drill-down al click.
- Suggerimenti al passaggio del mouse: sempre `Tooltip` (`components/ui/Tooltip.tsx`), mai l'attributo `title` del browser. Se il testo spiega perché un'azione non è disponibile, usa `descrive` e `aria-disabled` al posto di `disabled`.
- Badge di stato per scadenze (valido / in scadenza / scaduto).

## Accessibilità (di base)
- Elementi interattivi raggiungibili da tastiera; label associate ai campi; contrasto sufficiente.

## Griglia, scala tipografica, luce
- **Griglia a 8 pt**: spazi tra elementi, padding di schede e pagina solo multipli di 8 (`2`, `4`, `6`, `8`, `12`, `16`). Il padding interno dei controlli può usare multipli di 4 (`1`, `3`). Mai valori frazionari (`0.5`, `1.5`, `2.5`, `3.5`) né `5`/`7`.
- **Dimensioni fisse**: controlli alti 40 px (`h-10`; `sm` 32, `lg` 48), righe di lista ≥ 48 px, testata e logo 64 px, menu laterale 240 px.
- **Scala tipografica** (interlinea multipla di 4): `text-xs` 12/16 etichette · `text-sm` 14/20 testo · `text-base` 16/24 titoli di sezione · `text-lg` 20/28 titoli di finestra · `text-2xl` 24/32 titolo pagina · `text-3xl` 32/40 numeri chiave. Pesi: 400 testo, 500 etichette, 600 titoli e numeri.
- **Gerarchia**: un solo titolo di pagina nella testata; titoli di sezione in `text-base font-semibold text-gray-900` senza fascia grigia; testo secondario `text-gray-600`; una sola azione primaria per vista.
- **Luce ambientale**: l'area di lavoro usa `ambient-canvas` (alone del colore primario su `bg-canvas`); i contenitori usano la classe `card` (ombra `shadow-card`); finestre, menu a tendina e popup usano `shadow-raised`. Non usare bordi grigi pieni per le schede.
