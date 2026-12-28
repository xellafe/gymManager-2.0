# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

App desktop Electron (React + Tailwind) installata su PC Windows: per Impeccable è una superficie web dentro una shell desktop. Non è un sito: niente URL pubblici, niente pagine di marketing.

## Users

Utente principale: il **titolare/gestore** di una piccola palestra o ASD. Usa l'app sia al banco (registra un cliente, assegna iscrizione e abbonamenti, incassa ed emette la ricevuta mentre il cliente è presente) sia nei momenti di amministrazione (controllo di scadenze e incassi, configurazione, backup).

Non è un utente tecnico e può essere **meno giovane**: può avere difficoltà di vista e poca dimestichezza con il PC. Ogni schermata deve essere comprensibile senza formazione.

## Product Purpose

GymManager 2.0 è il remake di un gestionale desktop per palestre. Gestisce clienti (anagrafica, certificato medico, tutore per i minori), iscrizioni e abbonamenti (da catalogo), pagamenti e ricevute in PDF, con una dashboard che segnala ciò che richiede attenzione (scadenze, incassi da fare).

Successo: il gestore svolge il lavoro quotidiano di segreteria in pochi passaggi e senza errori, non perde mai dati ed emette ricevute corrette.

## Positioning

- **Dati solo in locale**: funziona offline, i dati restano sul PC dell'utente, cifrati a riposo (SQLCipher con master password). Nessun servizio in abbonamento obbligatorio; Google Drive è un'opzione per backup e sincronizzazione, non un requisito.
- **Semplicità estrema**: fa solo ciò che serve a una piccola palestra/ASD, senza la complessità dei gestionali grandi.
- **Ricevute in regola**: numerazione progressiva per anno senza buchi, ricevute immutabili annullabili, intestazione al tutore per i minori ("Tutore di [CF del minore]"), formati italiani.

## Operating Context

- Un solo PC Windows, un solo utente; niente rete condivisa in v1. Aggiornamenti automatici da GitHub Releases; nessun code signing (avvisi SmartScreen accettati).
- Al banco, con il cliente presente: ricerca del cliente, assegnazione, incasso, emissione e stampa della ricevuta (PDF, due copie per pagina: cliente e matrice).
- In amministrazione: dashboard con scadenze di certificati medici, iscrizioni e abbonamenti; incassi del periodo; backup locale e su Drive; impostazioni.
- Documenti prodotti: ricevute PDF con i dati e il logo dell'attività.

## Capabilities and Constraints

Fonte autorevole: `docs/SPEC.md`, `docs/FUNZIONALITA.md`, `docs/DOMAIN-MODEL.md`, `docs/DECISIONS.md`, invarianti in `CLAUDE.md`.

- Clienti: obbligatori nome, cognome, codice fiscale (con calcolo bidirezionale CF ⇄ dati di nascita); indirizzo richiesto solo all'emissione della ricevuta; numero tessera automatico e sovrascrivibile; minori collegati a un tutore che è a sua volta un cliente registrato.
- Al massimo una iscrizione attiva per cliente; nessun abbonamento senza iscrizione attiva; abbonamento oltre la scadenza dell'iscrizione = segnalazione non bloccante.
- Tipi di catalogo non eliminabili se assegnati (si invalidano).
- Ricevute immutabili, annullabili mantenendo il numero; ricevuta e stato di pagamento disaccoppiati.
- Cancellazione cliente = anonimizzazione dei dati personali, ricevute e relazioni preservate.
- Importi in € IVA inclusa (`1.234,56 €`), date `gg/mm/aaaa`.
- Stringhe UI sempre esternalizzate (i18next), italiano di default, predisposta per altre lingue.
- Fuori scope v1: fattura elettronica/SDI, più postazioni, code signing.
- Terminologia: cliente, iscrizione (tesseramento), abbonamento, tipo di iscrizione/abbonamento (catalogo), ricevuta emessa/annullata, pagato/da incassare, tutore/tutelato, anonimizzazione.
- Decisioni ancora aperte: `OPEN-QUESTIONS.md` (es. obblighi SDI e conservazione GDPR da verificare col commercialista).

## Brand Commitments

- Nome: **GymManager 2.0**.
- L'identità visibile su ricevute e interfaccia è quella **della palestra dell'utente**: logo e colore primario sono configurabili dalle Impostazioni, così come dati dell'attività e dicitura a piè di ricevuta. L'interfaccia deve restare corretta e leggibile con qualunque colore primario scelto.
- Tema chiaro e scuro, selezionabili dall'utente.
- Tono: moderno e professionale, gradevole ma sobrio; testi in italiano semplice.

## Evidence on Hand

- Nessuna testimonianza, caso studio, dato d'uso o materiale stampa: non inventarne.
- Icone e risorse di packaging dell'installabile non ancora presenti (vedi `docs/DECISIONS.md`, D11).
- Unico dato reale documentato: un codice fiscale di prova fornito dal committente, usato come fixture nei test.

## Product Principles

1. **Il lavoro al banco viene prima di tutto**: le azioni frequenti (trovare un cliente, assegnare, incassare, emettere la ricevuta) devono essere immediate e ovvie.
2. **Mai perdere né corrompere i dati**: conferme per le azioni distruttive, invarianti di dominio sempre rispettate, backup facili.
3. **Meno è meglio**: si aggiunge una funzione solo se serve a una piccola palestra; niente complessità da gestionale grande.
4. **Corretto per la prassi italiana**: ricevute, numerazione, codice fiscale, formati di date e valuta.
5. **Segnala, non bloccare**: dove la scelta è del gestore (es. abbonamento oltre l'iscrizione), l'app avvisa in modo chiaro e lascia decidere.

## Accessibility & Inclusion

- Riferimento: WCAG 2.1 AA (contrasto, uso da tastiera, label associate ai campi).
- Utenti potenzialmente meno giovani: testi leggibili, azioni evidenti ed etichettate con parole (non solo icone), stati comunicati anche con il testo e non solo con il colore, aree cliccabili comode.
