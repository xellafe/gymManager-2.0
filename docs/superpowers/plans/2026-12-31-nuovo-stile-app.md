# Nuovo stile dell'app — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Portare nell'app stile e comportamenti dei mockup approvati, con numerazione ricevute per anno e rimozione del certificato medico.

**Architecture:** Prima token, icone e componenti condivisi (le pagine ne ereditano gran parte), poi la logica nel main, infine una pagina per volta. Le azioni di pagina finiscono nella testata della Shell tramite un portale. La numerazione vive in una tabella SQLite dedicata, non più nelle impostazioni.

**Tech Stack:** Electron 31, React 18, TypeScript strict, Tailwind 3.4, i18next, better-sqlite3-multiple-ciphers, Vitest.

**Spec:** docs/superpowers/specs/2026-12-31-nuovo-stile-app-design.md

## Global Constraints

- Leggi la sezione della spec che riguarda il tuo compito; la spec prevale sul piano, il mockup vale per l'aspetto.
- Riferimenti visivi: `.superpowers/sdd/2026-12-31-nuovo-stile-app/rif/*.png` (guardali con Read) e `rif/html/*.dc.html` (misure, colori e testi esatti: cerca con grep, sono pagine modello con segnaposto `{{…}}`). Icone SVG: `rif/tabler/*.svg`.
- Foto dell'app vera: `npx electron-vite build`, poi `python .superpowers/sdd/2026-12-31-nuovo-stile-app/anteprima/foto.py <cartella> "nome|light|1280|900|passi"` (istruzioni in testa al file; dati finti in `finto.js`, che puoi estendere). Ogni compito di interfaccia si chiude guardando le foto a 1280 e 1024 px, chiaro e scuro, accanto al mockup.
- Node non è nel PATH di Bash: `export PATH="/c/Users/feded/AppData/Local/mise/installs/node/20.20.2:$PATH"`.
- `npm run verify` impiega un minuto abbondante: mentre lavori lancia solo i test toccati; prima del commit lancia in parallelo typecheck, lint, `npm test`, `electron-vite build`.
- Angoli 4 px, 2 px nei dettagli interni. Icone solo dal componente `Icona`, tratto reale 1 px. Nessuna `<svg>` scritta a mano altrove.
- Griglia a 8 punti (4 nei dettagli). Testi 12/16, 14/20, 16/24, 20/28, 24/32, 32/40.
- Colonne di stato e di importo centrate (intestazione e celle); conteggi a destra.
- Azioni di riga solo nel menu «⋯» (`MenuAzioni`), mai pulsanti nella riga.
- Nome visibile «Gym Manager»; non toccare cartella Drive, filtro file, percorsi, `productName`, appId.
- Stringhe sempre in `it.json` E `en.json` con le stesse chiavi; niente testo scritto nel codice; rimuovi le chiavi non più usate.
- Niente `any`; KISS; nessuna nuova dipendenza npm.
- Accessibilità: tastiera, `aria-*`, focus visibile, contrasto AA in entrambi i temi; conserva i `data-testid` esistenti (li usano i test e2e), aggiungine se servono.
- Il colore primario è scelto dall'utente: usa le classi `primary-*`, mai esadecimali blu.
- Larghezza minima 1024 px senza scorrimento orizzontale della pagina.
- Nessuna funzione esistente sparisce. Invarianti di dominio di `CLAUDE.md` intatte: ricevute emesse immutabili, numero assegnato al salvataggio.
- Commit in stile conventional commits, in italiano, con in fondo `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Niente push.

## Review Focus

1. Primo gennaio: l'app resta aperta a cavallo dell'anno, o l'anno corrente non ha ricevute → la prossima è `AAAA-1`, o il valore già impostato per quell'anno (Compito 3, test «anno futuro»; Compito 7, test «anno senza ricevute»).
2. Database esistente con numero iniziale già impostato → dopo l'aggiornamento la prossima ricevuta ha lo stesso numero di prima (Compito 3, test di migrazione).
3. Tra l'apertura della finestra Numerazione e «Salva» viene emessa una ricevuta (o arriva una sincronizzazione) → il main rifiuta un valore troppo basso e la finestra mostra l'errore, senza salvare a metà (Compito 3, test «tutto o niente»; Compito 7, test «errore dal main»).
4. Nomi lunghissimi, importi a sei cifre, larghezza 1024 → niente sovrapposizioni né scorrimento orizzontale (Compiti 4–7, foto a 1024 con dati lunghi).
5. Tutti i riquadri della dashboard nascosti, o solo alcuni → nessuna scheda vuota né buchi, e «da incassare» resta raggiungibile se la scheda Incassi è nascosta (Compito 4, test).

---

### Task 1: Token, icone e nome

**Files:**
- Create: `src/renderer/src/components/ui/Icona.tsx`; Test: `tests/unit/icona.test.ts`
- Modify: `tailwind.config.ts`, `src/renderer/src/styles/globals.css`, tutti i file del renderer con `<svg` (`grep -rl "<svg" src/renderer/src`), `src/renderer/index.html` (titolo), `it.json`/`en.json` (nome), `src/main/backup/restore-service.ts:35` (solo il testo del messaggio)

**Interfaces:**
- Produces: `export type NomeIcona = 'home' | 'users' | …`; `export default function Icona({ nome, misura = 20, className }: { nome: NomeIcona; misura?: 16 | 20 | 24 | 32; className?: string }): React.JSX.Element` — svg `aria-hidden`, `viewBox="0 0 24 24"`, `stroke="currentColor"`, `strokeWidth={24 / misura}`, `className` con `shrink-0`. Token `rounded-*`, `surface-raised`, `card`, `ambient-canvas`, `card-riepilogo`.

- [ ] **Step 1: Test di `Icona`** — `misura` 20 → `stroke-width="1.2"`, 16 → `"1.5"`, width/height uguali a misura, `aria-hidden="true"`; e un test che scorre i file `src/renderer/src/**/*.tsx` e pretende che `<svg` compaia solo in `Icona.tsx` (eccetto lo spinner, se è disegnato in SVG).
- [ ] **Step 2: Falliscono.** `npx vitest run tests/unit/icona.test.ts`
- [ ] **Step 3: `Icona.tsx`** con i tracciati copiati da `rif/tabler/*.svg` (solo le icone usate; via il `<path stroke="none">`; i tre punti di `dots` pieni come nel mockup). Commento con fonte e licenza MIT.
- [ ] **Step 4: Sostituisci ogni `<svg>`** del renderer. Barra laterale: Dashboard `home`, Clienti `users`, Catalogo `tags`, Ricevute `receipt`, Impostazioni `settings`, comprimi `layout-sidebar`.
- [ ] **Step 5: Token.** `borderRadius` nel tema: `none 0, sm 2px, DEFAULT 2px, md 4px, lg 4px, xl 4px, 2xl 4px, full 9999px`. Scuro: `--color-surface-raised: 27 37 55`. `.card`, `.ambient-canvas` e la nuova `.card-riepilogo` (scheda con ombra bluastra e leggera sfumatura in basso) come nei mockup `Main.png`/`MainScuro.png` (valori in `rif/html/Main.dc.html`, `MainScuro.dc.html`), con il colore primario dalle variabili.
- [ ] **Step 6: Nome.** «Gym Manager» in it/en, titolo della finestra, messaggio di ripristino. Non toccare gli altri «GymManager».
- [ ] **Step 7: Verifica completa, foto di Dashboard e Clienti, commit** `feat(ui): icone Tabler, angoli squadrati e nome "Gym Manager"`.

### Task 2: Componenti condivisi, testata e barra laterale

**Files:**
- Create: `src/renderer/src/components/ui/Testata.tsx`, `src/renderer/src/components/ui/Interruttore.tsx`; Test: `tests/unit/testata.test.ts`, `tests/unit/interruttore.test.ts`
- Modify: `ui/{Badge,Button,Section,Modal,ConfirmDialog,MenuAzioni,Tendina,Tooltip,Snackbar,PallinoColore,CampoRicerca,SearchInput}.tsx`, `ui/form-classes.ts`, `components/Sidebar.tsx`, `pages/Shell.tsx`, `dashboard/Chevron.tsx`

**Interfaces:**
- Consumes: `Icona`, token del Task 1.
- Produces:
  - `Testata.tsx`: `<TestataProvider>`; `<BarraTestata titolo={string} />` (la `<header>` alta 64 px, usata dalla Shell); `<AzioniTestata>{pulsanti}</AzioniTestata>` (portale a destra nella testata); `<TitoloTestata indietro?={{ etichetta: string; onClick: () => void; 'data-testid'?: string }}>{testo}</TitoloTestata>` (sostituisce il titolo; con `indietro` mostra «‹ etichetta | titolo»). Smontando la pagina, la testata torna al titolo della Shell. Senza provider (test di pagina isolati) i componenti rendono i figli sul posto.
  - `Interruttore.tsx`: `<Interruttore<T extends string> valore opzioni={{ value: T; label: string }[]} onChange etichetta />` — selettore segmentato (come Tutte/Emesse/Annullate in `Ricevute.png`), `role="group"`, `aria-pressed`.
  - `Tendina`: nuova prop `etichettaInterna?: string` → il campo chiuso mostra «Etichetta: **valore** ⌄», largo quanto il contenuto, e l'etichetta fa parte del nome accessibile.
  - `Section`: nuove prop `sottotitolo?: string`, `titoloGrande?: boolean` (20/28, testata alta 72 px come «Da gestire») ; `flush` con linea sotto la testata.
  - `VoceMenu`: nuova prop `motivo?: string` — spiegazione leggibile quando la voce è `disabled` (testo sotto la voce e `aria-describedby`).
  - `form-classes.ts`: `thClass` (14/20, `px-4 py-2`, sfondo e linee come nel mockup), `thCentroClass`, `thDestraClass`, `tdClass`, `tdCentroClass`, `tdDestraClass`, `linkClass` (link di testo primario).
  - `PallinoColore` quadrato 16 px con angoli 2 px.

- [ ] **Step 1: Test** — Testata: azioni e titolo compaiono nella barra e spariscono smontando la pagina; `indietro` chiama `onClick`; senza provider i figli restano sul posto. Interruttore: `aria-pressed` e `onChange`. Tendina (`tendina.test.ts`): `etichettaInterna` nel nome accessibile. MenuAzioni: voce disabilitata con `motivo` visibile e descritto.
- [ ] **Step 2: Falliscono**, poi implementa. Riferimenti: `Sistema.png`, `Stati.png`, `Sidebar.png`, `Tooltip.png`, `Main-periodo.png`, `Main-voci.png`, `DettaglioCliente-menu.png`, `Clienti-nuovo.png`.
- [ ] **Step 3: Colori del mockup**: badge (verde, giallo, rosso, neutro, blu) rettangolari 14/20 `px-2 py-0.5`; pulsanti 40 px, bordo e peso del mockup; campi con bordo scuro abbastanza da passare 3:1 (mockup: `#858C99`); menu, tendine e finestre su `surface-raised` nel tema scuro.
- [ ] **Step 4: Barra laterale** 240/72 px, voci alte 40 px con passo 48, come `Sidebar.png`. Shell usa `BarraTestata` e `TestataProvider`.
- [ ] **Step 5: Verifica completa, foto di tutte le pagine (nessuna rotta), commit** `feat(ui): componenti condivisi e testata nel nuovo stile`.

### Task 3: Numerazione ricevute per anno e rimozione del certificato (main)

**Files:**
- Create: `src/main/db/migrations/011_numerazione_ricevute.ts`, `src/main/domain/numerazione.ts`; Test: `tests/unit/numerazione-ricevute.test.ts`, `tests/unit/migration-011.test.ts`
- Modify: `src/main/db/migrations.ts`, `receipts-repository.ts`, `certificates-repository.ts`, `src/main/ipc/handlers.ts`, `src/preload/index.ts`, `src/types/shared.ts`, `src/renderer/src/types/api.d.ts` se elenca le API, `src/main/settings/store.ts`, `SettingsPage.tsx` (togli solo il campo del numero iniziale e il suo stato: la nuova vista arriva col Task 7), test esistenti che usano `receipt_start_number*`

**Interfaces:**
- Produces (in `shared.ts`):
  - `interface NumerazioneAnno { anno: number; /** Ultimo numero raggiunto: il maggiore tra quello impostato e l'ultima emessa. */ ultimo_numero: number; /** Ultima ricevuta emessa nell'anno, annullate comprese; 0 = nessuna. */ ultimo_emesso: number }`
  - `interface VoceNumerazione { anno: number; ultimo_numero: number }`
  - `window.api.ricevute.numerazione(): Promise<NumerazioneAnno[]>` — anno corrente, anni con ricevute e anni impostati, in ordine decrescente
  - `window.api.ricevute.salvaNumerazione(voci: VoceNumerazione[]): Promise<NumerazioneAnno[]>` — sostituisce l'intero elenco in una transazione
  - `window.api.certificati.rimuovi(clienteId: number): Promise<void>` — elimina i certificati del cliente
  - rimossi: `AppSettings.receipt_start_number`, `receipt_start_number_year`, `ricevute.ultimoNumero`
- `domain/numerazione.ts`: `validaNumerazione(voci: VoceNumerazione[], ultimiEmessi: Map<number, number>): void` lancia `Error` con messaggio `NUMERAZIONE_ANNO_NON_VALIDO` (non intero o fuori 2000–2100), `NUMERAZIONE_ANNO_DOPPIO`, `NUMERAZIONE_NUMERO_NON_VALIDO` (non intero, < 0 o > 999999), `NUMERAZIONE_SOTTO_ULTIMA_EMESSA:<anno>:<ultimo>`.

- [ ] **Step 1: Test di migrazione 011** — tabella `numerazione_ricevute (anno INTEGER PRIMARY KEY, ultimo_numero INTEGER NOT NULL CHECK (ultimo_numero >= 0))`; da `receipt_start_number=50`, `…_year=2026` → riga `(2026, 49)`; da `1` o anno `0` o valore illeggibile → nessuna riga; le due chiavi spariscono da `app_settings`; `down` le ripristina (anno = l'anno corrente se presente, altrimenti il più recente; numero = ultimo + 1; senza righe `1` e `0`) e toglie la tabella.
- [ ] **Step 2: Test del repository** (stile di `receipts-invariants.test.ts`):
  - stesso numero di prima dopo la conversione: iniziale 50 senza ricevute → 50; con ultima emessa 60 → 61;
  - «anno futuro»: salvato `(2027, 49)` → la prima ricevuta con data 2027 è la 50, la seconda la 51; il 2028 non impostato parte da 1;
  - valore abbassato da 200 a 118 con ultima emessa 118 → prossima 119; 117 rifiutato; una ricevuta annullata conta come emessa;
  - «tutto o niente»: elenco con una voce valida e una sotto l'ultima emessa → errore e nessuna modifica;
  - anno tolto dall'elenco senza ricevute → sparisce; anno con ricevute non presente nell'elenco inviato → resta in `numerazione()` con l'ultima emessa;
  - `numerazione()` contiene sempre l'anno corrente ed è decrescente; doppioni e anni fuori intervallo rifiutati;
  - re-download/lettura di una ricevuta già emessa: numero invariato dopo aver cambiato la numerazione.
- [ ] **Step 3: Test certificato** — con due certificati registrati, `rimuoviCertificati(id)` li elimina entrambi, `getUltimoCertificato` dà `null`, gli altri clienti non cambiano, il cliente risulta «mancante» nel filtro di `listClienti`.
- [ ] **Step 4: Falliscono, implementa, passano.** `creaRicevuta`: `numero = Math.max(ultimoImpostato(anno), massimoEmesso(anno)) + 1`, dentro la transazione esistente. IPC con lo stesso schema di errori e log degli handler vicini (skill di progetto `electron-sicurezza`, `migrazioni-db`, `ricevuta-fiscale`). Se gli altri handler segnalano la modifica alla sincronizzazione, fallo anche qui.
- [ ] **Step 5: `settings.json` vecchio** con le chiavi rimosse → `loadSettings` le ignora (test in `settings-store.test.ts`).
- [ ] **Step 6: Aggiorna `finto.js`** (cartella `anteprima`, non versionata) con `ricevute.numerazione` e `certificati.rimuovi`. Verifica completa, commit `feat(ricevute): numerazione per anno, anche per anni futuri` e `feat(clienti): rimozione del certificato medico`.

### Task 4: Dashboard

**Files:**
- Create: `dashboard/RiepilogoWidget.tsx`, `dashboard/AbbonamentiPerTipoWidget.tsx`, `dashboard/PeriodoPersonalizzatoDialog.tsx`; Test: `tests/unit/dashboard-pagina.test.ts`
- Modify: `pages/DashboardPage.tsx`, `dashboard/{PeriodSelector,DaGestireWidget,ScadenzeWidget,CompleanniBadge,VociDaIncassareDialog}.tsx`, i18n
- Delete: `dashboard/AndamentoWidget.tsx`, `dashboard/ClientiAttiviWidget.tsx`

**Interfaces:**
- Consumes: `AzioniTestata`, `Section`, `Tendina`/`MenuAzioni`, `linkClass`, `Icona`. API esistenti: `dashboard.*` (`vociDaIncassare()` dà il numero di voci).
- Produces: nessuna per gli altri compiti; `calcolaPeriodo` e `periodoPredefinito` restano esportate da `PeriodSelector.tsx`.

- [ ] **Step 1: Test (jsdom, `window.api` finta)**: scegliere «Quest'anno» cambia subito periodo; «Personalizzato…» apre la finestra e NON cambia periodo; Dal dopo Al → errore nello spazio riservato e periodo invariato; Applica con date valide → `onPeriodoChange({ tipo: 'personalizzato', dal, al })` e focus di nuovo sul menu; Annulla/Esc → invariato.
- [ ] **Step 2: Test Scadenze**: «Già passate» prima di «Prossime»; 4 righe in tutto finché non si preme «Mostra tutte (n)»; se le passate riempiono le 4 righe, resta comunque visibile almeno una prossima (massimo 3 passate quando ci sono prossime); i conteggi dei filtri non cambiano col filtro attivo; filtro vuoto → messaggio.
- [ ] **Step 3: Test riquadri**: `dashboard_widgets` → Clienti attivi e «Abbonamenti attivi per tipo» con `abbonamenti`; Nuovi Iscritti con `tesseramenti`; scheda Incassi con `incassi`; «Da gestire» con `indicatori`. Scheda Clienti assente se mancano entrambi i suoi numeri; riepilogo assente se mancano tutte e due le schede; se `incassi` è spento, «Da incassare» torna come riga di «Da gestire»; tutti spenti → testo che rimanda alle Impostazioni, nessuna scheda vuota.
- [ ] **Step 4: Implementa** secondo `Main.png`, `MainScuro.png`, `Main-periodo.png`, `Main-personalizzato.png`, `Main-voci.png`. Ordine di «Da gestire» come nel mockup; «Pagamenti senza ricevuta» (dettaglio «n pagamenti nel periodo», valore = importo) solo se > 0, apre l'elenco esistente. Righe a zero come oggi (grigie, non cliccabili). «Incassato … Vedi» apre le ricevute del periodo, «Da incassare … Vedi quali» la finestra delle voci. Durante il caricamento del periodo i numeri restano e si attenuano (`aria-busy`), senza spostamenti.
- [ ] **Step 5: `VociDaIncassareDialog`**: colonne centrate per importo; stile di `Main-voci.png`.
- [ ] **Step 6: Verifica completa, foto (anche 1024 e importi a sei cifre), commit** `feat(dashboard): riepilogo in cima, periodo in un menu e scadenze a schede`.

### Task 5: Clienti, Ricevute e Catalogo

**Files:**
- Modify: `pages/{ClientsPage,ReceiptsPage,CatalogoPage}.tsx`, `clients/{ClientList,ClientBadge}.tsx`, i18n; se serve i nomi e i colori dei tipi nell'elenco clienti, `clients-repository.ts` + `shared.ts`
- Create: `components/catalog/TabellaTipi.tsx` (tabella comune ai due elenchi); Test: `tests/unit/catalogo-pagina.test.ts`, `tests/unit/ricevute-pagina.test.ts`

**Interfaces:**
- Consumes: `AzioniTestata`, `Interruttore`, `Tendina etichettaInterna`, `VoceMenu.motivo`, classi `th*/td*`, `dashboard.incassi({ periodo })` (campi `senza_ricevuta_voci`, `senza_ricevuta_totale`), `VociDaIncassareDialog` con `variante="senza_ricevuta"`.

- [ ] **Step 1: Test Catalogo**: le due tabelle insieme; la ricerca e «Mostra anche non validi» agiscono su entrambe; nessun pulsante-icona nella riga: menu «⋯» con Modifica, Invalida (assente se già non valido), Elimina; con `assegnati_count > 0` Elimina è disabilitata e il motivo si legge; conteggi a destra.
- [ ] **Step 2: Test Ricevute**: Interruttore Tutte/Emesse/Annullate filtra; riepilogo: totale e numero delle emesse esclusi gli annulli, sull'anno scelto e senza farsi cambiare da ricerca, cliente o stato; «Senza ricevuta questo mese» usa il mese corrente e apre l'elenco. Senza pagamenti scoperti: 0,00 € e nessun link.
- [ ] **Step 3: Implementa** secondo `Clienti.png`, `Ricevute.png`, `Catalogo.png`, `Catalogo-menu.png` e le versioni scure. Clienti: campo di ricerca a sinistra, filtri con etichetta interna, titolo della tabella «n clienti» / «n clienti su m», «Azzera filtri» come oggi, stato iscrizione e «fino al …» su due righe centrate. Il filtro Cliente delle Ricevute resta il campo di ricerca con suggerimenti (`CampoRicerca`): con centinaia di clienti un menu non basta. Il tipo di abbonamento nell'elenco clienti mostra il pallino colore; se la query dà solo i nomi, estendi i dati in modo tipizzato senza separatori ambigui (i nomi possono contenere virgole), con test.
- [ ] **Step 4: Verifica completa, foto a 1280/1024 chiaro/scuro con nomi lunghi, commit** `feat(ui): elenchi Clienti, Ricevute e Catalogo nel nuovo stile`.

### Task 6: Dettaglio cliente

**Files:**
- Modify: `clients/ClientDetail.tsx`, `pages/ClientsPage.tsx`, `certificati/CertificatoForm.tsx`, i18n
- Create: `clients/dettaglio/{RiepilogoCliente,SezioneIscrizione,SezioneAbbonamenti,SezioneRicevute,SezioneCertificato,SezioneAnagrafica}.tsx`; Test: `tests/unit/dettaglio-cliente.test.ts`

**Interfaces:**
- Consumes: `certificati.rimuovi(clienteId)` (Task 3), `TitoloTestata`, `AzioniTestata`, `MenuAzioni`, `ConfirmDialog`, classi di tabella.
- `ClientDetail.tsx` resta il contenitore (dati, dialoghi, azioni); le sezioni ricevono dati e callback.

- [ ] **Step 1: Test**: certificato presente → menu «Aggiorna», «Rimuovi»; assente → solo «Aggiungi»; Rimuovi chiede conferma, chiama l'API una volta sola col cliente giusto e la scheda passa a «Mancante»; se l'API fallisce compare l'errore e il certificato resta. Cliente anonimizzato: nessuna azione. Abbonamento oltre l'iscrizione: avviso scritto sotto la voce, azioni ancora disponibili. Senza iscrizione attiva: «Assegna abbonamento» non assegna e lo spiega (come oggi).
- [ ] **Step 2: Implementa** secondo `DettaglioCliente.png`, `DettaglioCliente-menu.png` e la versione scura: due colonne (sinistra flessibile, destra 288 px), testata con «‹ Clienti | nome», fascia di riepilogo, storici con «Mostra storico (n)». Tutte le azioni e i messaggi di oggi restano. Le voci del menu mantengono etichette e `data-testid` attuali.
- [ ] **Step 3: Verifica completa, foto (anche minore con tutore, cliente senza iscrizione, 1024), commit** `feat(clienti): scheda cliente a due colonne con riepilogo e azioni nel menu`.

### Task 7: Impostazioni

**Files:**
- Create: `components/settings/{NumerazioneRicevute,NumerazioneDialog,IndiceSezioni}.tsx`, `components/settings/numerazione.ts`; Test: `tests/unit/numerazione-dialog.test.ts`
- Modify: `pages/SettingsPage.tsx`, `sicurezza/SicurezzaSezione.tsx`, `settings/CartellaCampo.tsx`, i18n, `tests/unit/impostazioni-salvataggio-automatico.test.ts`

**Interfaces:**
- Consumes: `ricevute.numerazione()`, `ricevute.salvaNumerazione(voci)`, codici d'errore del Task 3, `AzioniTestata`.
- Produces: `numerazione.ts` con funzioni pure: `prossimaRicevuta(anno: number, ultimo: number): string` → `2026-119`; `primoAnnoLibero(anni: number[], corrente: number): number`; `validaUltimo(testo: string, ultimoEmesso: number): { valore: number } | { errore: 'non_valido' | 'sotto_ultima' }`; `validaNuovoAnno(testoAnno: string, testoIniziale: string, anni: number[]): { voce: VoceNumerazione } | { errore: 'anno' | 'doppio' | 'numero' }` (iniziale ≥ 1, ultimo = iniziale − 1).

- [ ] **Step 1: Test delle funzioni pure e della finestra**: ordine decrescente ed etichette; prossima ricevuta dal vivo e «—» se non ammessa; 117 con ultima emessa 118 → testo d'errore della spec e niente salvataggio; aggiunta 2027 con iniziale 50 → riga 2027 con 49 e `2027-50`; doppione rifiutato; cestino solo per anni senza ricevute e non correnti; «anno senza ricevute» → numero grande 0 e «La prossima ricevuta sarà la 2027-1.»; Annulla non salva; «errore dal main» `NUMERAZIONE_SOTTO_ULTIMA_EMESSA:2026:119` → messaggio con 119 e finestra aperta; un anno compilato ma non aggiunto non si perde in silenzio: «Salva» lo valida e lo aggiunge.
- [ ] **Step 2: Implementa** secondo `Impostazioni.png`, `Impostazioni-numerazione.png` e la versione scura. Indice fisso a sinistra (200 px) che segue lo scorrimento (`IntersectionObserver`, `aria-current`) e porta alla sezione. Stato del salvataggio in testata (salvato/errore) al posto della notifica in basso; zona `aria-live`. Backup e Sicurezza come sezioni distinte; la sincronizzazione dentro Backup. Tutte le funzioni di oggi restano, compresi conservazione dei backup, Drive, aggiornamenti, novità.
- [ ] **Step 3: Verifica completa, foto (pagina intera, 1024, scuro, finestra), commit** `feat(impostazioni): indice delle sezioni e numerazione delle ricevute per anno`.

### Task 8: Resto dell'app e documenti

**Files:**
- Modify: `pages/{Setup,Unlock,NuovaPasswordRecupero}.tsx`, `ChangelogModal.tsx`, form (`ClientForm`, `CertificatoForm`, `TipoAbbonamentoForm`, `TipoIscrizioneForm`, `AssegnaAbbonamentoForm`, `AssegnaIscrizioneForm`, `EmittiRicevutaForm`), `ImportClientiDialog.tsx`, cartelle `backup/`, `sicurezza/`, `sync/`, `updater/`; `.claude/skills/design-system/SKILL.md`, `docs/{FUNZIONALITA,DOMAIN-MODEL,DECISIONS}.md`, `OPEN-QUESTIONS.md`, `CHANGELOG.md`; test e2e se cambiano i percorsi

- [ ] **Step 1: Passa ogni schermata e finestra**: angoli, icone, spazi, colori scuri, etichette dei form (`Clienti-nuovo.png`), colonne centrate nelle tabelle dei dialoghi. Nessun cambio di comportamento.
- [ ] **Step 2: Controllo a tappeto** nel renderer: nessun `rounded-[…]`, `text-[…]`, misura fuori griglia ingiustificata, `GymManager` visibile, testo non tradotto; chiavi uguali in `it.json` ed `en.json` (test `tests/unit/i18n-chiavi.test.ts`) e nessuna chiave orfana aggiunta da questo piano.
- [ ] **Step 3: Documenti**: skill design-system (regole di stile della spec), D21 (numerazione in tabella propria, per anno), FUNZIONALITA e DOMAIN-MODEL (numerazione, certificato rimovibile), CHANGELOG in una sezione `## [Non rilasciato]`, OPEN-QUESTIONS («Nuovi Iscritti» conta anche i rinnovi; «Rimuovi certificato» elimina tutti quelli registrati; numero senza zeri davanti).
- [ ] **Step 4: Test e2e** adeguati ai nuovi percorsi (solo aggiornati: si eseguono a mano).
- [ ] **Step 5: `npm run verify`, foto di Setup, Unlock e delle finestre principali nei due temi, commit** `feat(ui): nuovo stile in avvio, form e finestre` e `docs: nuovo stile e numerazione per anno`.
