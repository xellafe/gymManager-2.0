# Changelog

Tutte le modifiche rilevanti di GymManager 2.0. Formato ispirato a [Keep a Changelog](https://keepachangelog.com/it/1.1.0/); versionamento [SemVer](https://semver.org/lang/it/) (pre-1.0).

## [0.1.20] — 2027-01-01

### Modificato
- **Nuova icona** dell'applicazione, su Windows e su Mac.
- **Nome dell'app** sotto l'icona: «Gym Manager», staccato. Su Mac la nuova app si affianca alla vecchia «GymManager»: dopo averla trascinata in Applicazioni, sposta la vecchia nel Cestino. I dati restano gli stessi.

### Corretto
- **Ricevute**: mentre si prepara il PDF la riga non si sposta più.

## [0.1.19] — 2027-01-01

### Corretto
- **Aggiornamenti automatici**: il controllo degli aggiornamenti dava errore perché l'autorizzazione inclusa nell'app non era più valida. Ora non ne serve alcuna. Chi ha una versione precedente deve scaricare e installare questa a mano, una sola volta.

## [0.1.18] — 2027-01-01

**Prima di emettere ricevute:** se più PC condividono lo stesso database sincronizzato, **aggiornali tutti** a questa versione. La numerazione è cambiata e una versione precedente non la legge: potrebbe assegnare un numero sbagliato.

### Aggiunto
- **Numerazione delle ricevute per anno**: in Impostazioni › Ricevute si vede l'ultimo numero raggiunto e la prossima ricevuta; «Modifica» permette di impostarlo per ogni anno, anche futuro. Il numero iniziale già impostato viene conservato.
- **Voci scadute da incassare**: nella scheda cliente anche iscrizioni e abbonamenti scaduti si segnano pagati, dal menu «⋯» dello storico o da «Vedi quali» accanto a «Da incassare».
- **Rimuovi certificato**: dal menu del certificato medico, nella scheda del cliente.

### Modificato
- **Nuovo aspetto** di tutta l'app, chiaro e scuro: angoli squadrati, nuove icone, spazi e testi più regolari, azioni di pagina nella barra in alto. Il nome mostrato è «Gym Manager».
- **Dashboard**: riepilogo in cima con il periodo in un menu; scadenze filtrabili per tipo; «Nuovi Iscritti» al posto della vecchia voce.
- **Elenchi**: in Ricevute, Catalogo e scheda cliente le azioni di riga sono nel menu «⋯»; il Catalogo ha una sola ricerca per le due tabelle.
- **Scheda cliente**: riepilogo in alto, con la prossima scadenza degli abbonamenti, e due colonne.
- **Elenco clienti**: dell'iscrizione si vede lo stato, degli abbonamenti attivi il numero; date e nomi sono nella scheda.
- **Impostazioni**: indice delle sezioni a sinistra.

### Corretto
- **Emissione ricevuta**: dopo l'emissione la finestra si chiude senza chiedere di scartare le modifiche.
- **Rinnovo dell'iscrizione**: rinnovando prima della scadenza, l'importo della vecchia iscrizione non sparisce più da «Da incassare» e dall'«Incassato». Se non è pagata, il rinnovo lo segnala. Le iscrizioni rinnovate con le versioni precedenti restano «Invalidata».

## [0.1.17] — 2026-12-30

### Modificato
- **Menu a tendina più spaziosi**: le voci di tutti i menu a tendina (filtri dell'elenco clienti e delle ricevute, form di iscrizioni, abbonamenti, ricevute, certificati e Impostazioni) sono più alte e distanziate, facili da leggere e da scegliere. Si usano anche da tastiera: frecce, iniziale della voce, Invio per scegliere, Esc per chiudere.
- **Menu azioni e barra laterale**: voci più distanziate nel menu «⋯» e nella navigazione a sinistra.
- **Colori degli abbonamenti visibili**: il colore scelto nel catalogo compare come pallino accanto al nome del tipo di abbonamento quando lo si assegna, nel filtro dell'elenco clienti e nella scheda cliente, dove il riepilogo in alto mostra ora anche gli abbonamenti attivi.
- **Barra laterale**: tolta l'icona accanto al nome dell'applicazione; la testata è allineata a quella della pagina.

### Corretto
- **Notifiche**: compaiono nell'angolo in basso a destra; si alzano solo quando in basso c'è il banner di aggiornamento o di sincronizzazione.

## [0.1.16] — 2026-12-30

### Modificato
- **Impostazioni**: le modifiche si salvano da sole, senza più il pulsante «Salva impostazioni». Ogni campo viene salvato poco dopo averlo modificato, anche se si esce subito dalla pagina; un valore non valido non viene salvato e l'errore compare sotto il campo. La conferma «Impostazioni salvate» appare in basso a destra.

### Corretto
- **Cartella di salvataggio ricevute**: la cartella scelta non veniva ricordata se si usciva dalle Impostazioni senza premere «Salva», e lo scaricamento di una ricevuta apriva la cartella Download. Ora la cartella (e quella dei backup) si salva appena la si sceglie.

## [0.1.15] — 2026-12-29

### Modificato
- **Elenco clienti**: la ricerca è in cima, più grande e già pronta per scrivere; trova anche nome e cognome insieme (in qualsiasi ordine) e il numero di tessera. I filtri sono sempre visibili sotto la ricerca: quelli impostati si distinguono e «Azzera filtri» li toglie tutti. Tornando dalla scheda di un cliente, ricerca e risultati restano quelli di prima.
- **Righe dell'elenco**: i clienti sono in ordine di cognome e nome; si apre la scheda cliccando la riga o il nome. Sotto il nome compare il codice fiscale, per distinguere gli omonimi, e i minorenni hanno l'etichetta «Minore». La colonna «Abbonamenti attivi» mostra i nomi degli abbonamenti.
- **Stato di iscrizione e certificato nell'elenco**: chi non ha un'iscrizione attiva mostra «Scaduta il gg/mm/aaaa»; un'iscrizione vicina alla scadenza appare «In scadenza»; chi non si è mai iscritto appare «Mai iscritto». Un certificato medico mancante è segnalato come «Mancante», con un'opzione dedicata nel filtro.
- **Elenco vuoto e conteggio**: messaggi diversi se non ci sono ancora clienti, se la ricerca non trova nessuno (con «Crea nuovo cliente» già compilato con il testo cercato) o se i filtri escludono tutti. Il conteggio dice «12 clienti su 250»; in caso di errore c'è il pulsante «Riprova».
- **Nuova iscrizione e nuovo abbonamento**: lo stato del pagamento proposto è «Pagato».

### Corretto
- **Tema scuro**: il menu di un filtro impostato nell'elenco clienti si apriva chiaro e poco leggibile.

## [0.1.14] — 2026-12-29

### Aggiunto
- **Scheda cliente riorganizzata**: in alto un riepilogo con iscrizione, certificato medico e pagamenti, e le azioni principali. Le azioni su iscrizione, abbonamenti e ricevute sono in un menù a fine riga. Il tutore si apre con un clic e la scheda del tutore elenca i suoi tutelati; per un minore senza tutore compare un avviso.
- **Codici fiscali degli stranieri**: si possono registrare i clienti con codice fiscale **omocodico** (con lettere al posto di alcune cifre) e con codice **provvisorio a 11 cifre**, anche dall'import CSV.
- **Pagamenti senza ricevuta**: nella dashboard, sotto «Incassato», un avviso indica quanto è stato pagato nel periodo senza che sia ancora stata emessa la ricevuta; «Vedi quali» apre l'elenco, e ogni nome apre la scheda del cliente.
- **Pagina Ricevute**: filtro per stato (emesse/annullate), opzione «Tutti gli anni», scelta del cliente con suggerimenti e ricerca per numero (es. `2026-12`) o per intestatario. In alto il numero di ricevute e il totale delle emesse. Da «Vedi le ricevute» nella dashboard si apre la pagina sul periodo che si stava guardando.
- **La finestra ricorda dimensione e posizione** tra un avvio e l'altro.

### Modificato
- **Dashboard**: in cima ciò che va gestito (certificati, iscrizioni e abbonamenti in scadenza, clienti da rinnovare, importi da incassare), poi le scadenze in ordine di urgenza, l'andamento del periodo, i clienti attivi con gli abbonamenti per tipo e i compleanni. Un clic su un cliente apre la sua scheda; un clic su un tipo di abbonamento apre l'elenco dei clienti già filtrato.
- **«Incassato» della dashboard**: ora somma i pagamenti registrati nel periodo, anche quelli senza ricevuta, invece delle ricevute segnate pagate. Accanto c'è il totale delle ricevute emesse, per confrontarli.
- **«Da incassare»**: comprende tutte le voci non pagate, anche quelle scadute, e si apre in un elenco di dettaglio.
- **Ricevute nel PDF**: ragione sociale, indirizzo, CF/P.IVA e logo dell'attività restano quelli del giorno dell'emissione, anche se poi si cambiano le Impostazioni. Le ricevute annullate si stampano con la scritta «RICEVUTA ANNULLATA» e la data dell'annullamento.
- **Emissione della ricevuta**: sono già selezionate solo le voci in corso (quelle scadute sono in un gruppo a parte); lo stato del pagamento viene proposto in base alle voci scelte; la data è obbligatoria e un avviso segnala date future o di un altro anno. Dall'elenco delle ricevute è stata tolta la colonna «Pagamento».
- **Aspetto uniforme** in tutte le schermate: pulsanti, campi, tabelle e messaggi con lo stesso stile e il focus da tastiera sempre visibile. Gli importi da 1.000 € in su mostrano il punto delle migliaia.
- **Form cliente**: campi nell'ordine utile al calcolo del codice fiscale; elenchi di comune e tutore usabili da tastiera.

### Corretto
- **Certificato medico**: valeva quello con la scadenza più lontana, quindi registrando un nuovo certificato con scadenza uguale o più vicina l'app continuava a mostrare il precedente. Ora vale l'ultimo registrato.
- **«Calcola CF» in modifica di un cliente** funziona anche senza riscegliere il comune.
- **Anno di nascita dal codice fiscale**: non cade più nel futuro (es. 1928 non diventa 2028).
- **Date proposte per iscrizioni e abbonamenti**: in alcuni giorni risultavano spostate di un giorno.
- **Menu a tendina**: i testi lunghi coprivano la freccia.
- **Minore senza tutore**: all'emissione della ricevuta compare il messaggio corretto.
- **Tema scuro**: l'icona del calendario nei campi data era quasi invisibile.

## [0.1.13] — 2026-11-02

### Aggiunto
- **Novità della versione**: al primo accesso dopo un aggiornamento compare una finestra con le modifiche introdotte, comprese quelle delle versioni eventualmente saltate. Si può riaprire da **Impostazioni → Informazioni app → «Novità della versione»**.
- **Chiave di recupero della master password**: un codice di 24 caratteri, mostrato al primo avvio, da stampare o salvare. Se si dimentica la password, **«Password dimenticata?»** permette di sbloccare l'archivio con la chiave, scegliere una nuova password e ricevere una nuova chiave. Chi usa già l'app viene invitato a generarla allo sblocco; da **Impostazioni → Sicurezza** si può rigenerare in qualsiasi momento. La chiave apre anche i backup creati da questa versione in poi.
- **PIN di sblocco**: un PIN di 6 lettere o cifre, valido solo su questo PC, da digitare in 6 caselle; l'app si apre appena si inserisce l'ultimo carattere. Dopo 5 errori il PIN si blocca per tempi crescenti e al 10° errore si disattiva; la master password funziona sempre. In **Impostazioni → Sicurezza** si può scegliere di mostrare i caratteri mentre si digita.

### Corretto
- **Errori tecnici scambiati per password errata**: se il database non si apre per un problema tecnico, l'app mostra «Impossibile decodificare i dati a causa di un errore interno» invece di «Password errata», e non conta il tentativo del PIN.

## [0.1.12] — 2026-11-01

### Aggiunto
- **Cartella di salvataggio ricevute** (Impostazioni → sezione ricevute): si può scegliere la cartella su cui si apre «Salva con nome» a ogni salvataggio di una ricevuta, sia da «Scarica» sia dal visualizzatore PDF. Si può comunque cambiare nome o cartella al momento; il salvataggio successivo riparte dalla cartella configurata. Senza cartella configurata, o se non è più disponibile (es. disco esterno scollegato), il dialog si apre sull'**ultima cartella usata** (ricordata anche dopo il riavvio) o sulla cartella Download.

### Modificato
- **«Visualizza» ricevuta**: il PDF si apre in una finestra dell'app con il visualizzatore integrato, invece che fuori dall'app.

### Corretto
- **Ricevute con tutore su due pagine**: con tutore, logo e fino a 5 voci la ricevuta sforava su una seconda pagina e separava la copia cliente dalla copia matrice. Il layout è più compatto e le due copie stanno sulla stessa A4; se una ricevuta è comunque troppo lunga, la copia matrice passa intera alla pagina successiva.

## [0.1.11] — 2026-07-22

### Aggiunto
- **Feedback controllo aggiornamenti**: all'apertura dell'app (e al controllo manuale in Impostazioni) compare uno **snackbar** in basso a destra che rende evidente la verifica — "Controllo aggiornamenti in corso…" e poi l'esito: aggiornamento trovato, **nessun aggiornamento** (prima non c'era alcun riscontro se si era già alla versione più recente) o errore. Le azioni di download/installazione restano gestite dal banner esistente.
- **Pagina Clienti — filtro età**: nuovo filtro per mostrare solo i **minorenni** o solo i **maggiorenni** (i clienti senza data di nascita sono esclusi da entrambe le categorie).
- **Pagina Clienti — conteggi**: viene mostrato il **numero totale** di clienti e, quando i filtri restringono l'elenco, il **rapporto compatto** tra risultati e totale (es. `250/1333`); il totale si aggiorna dopo creazione, import o anonimizzazione.

## [0.1.10] — 2026-07-22

### Aggiunto
- **Import clienti da CSV** (pagina Clienti → "Importa CSV"): caricamento massivo di un elenco di clienti da file CSV. L'import è **puramente additivo** — inserisce solo i clienti nuovi e **non modifica né cancella** quelli esistenti. Il controllo dei duplicati avviene per **codice fiscale**: i CF già presenti in anagrafica vengono **saltati e segnalati**. Flusso **anteprima → conferma**: l'app analizza il file e mostra un riepilogo (nuovi / già presenti / errori) con la tabella delle righe scartate e il relativo motivo **prima** di scrivere; alla conferma vengono importate solo le righe valide. È disponibile un **modello CSV scaricabile** (intestazioni fisse; colonne obbligatorie `codice_fiscale`, `nome`, `cognome`, più campi anagrafici opzionali). Delimitatore `;`/`,` rilevato automaticamente, date in formato `gg/mm/aaaa`, `numero_tessera` assegnata automaticamente se assente (senza collisioni all'interno dello stesso file).

## [0.1.9] — 2026-07-14

### Modificato
- **Numerazione ricevute ancorata all'anno** (invariante 6): il *numero iniziale* configurato in Impostazioni ora vale **solo per l'anno per cui è stato impostato**; un nuovo anno riparte comunque da **1** e non eredita più il valore residuo dell'anno precedente. Se il numero impostato è **maggiore** dell'ultima ricevuta emessa nell'anno, la numerazione **salta in avanti** a quel numero (es. ultima = 3, imposto 8 → la prossima è la 8); se è minore o uguale viene ignorato e si prosegue da `MAX+1`.

### Aggiunto
- **Impostazioni → Numero iniziale ricevute**: il campo propone come default l'**ultimo numero emesso** per l'anno corrente e **impedisce** di inserire un valore inferiore a esso.

## [0.1.8] — 2026-06-28

### Aggiunto
- **Installer macOS**: nuovo target `.dmg` universale (Apple Silicon + Intel) e job di build dedicato su runner `macos-latest` nel workflow di release; al push del tag viene pubblicato sulla stessa release insieme all'installer Windows.

### Modificato
- **Auto-update su macOS**: la build macOS non è firmata, quindi Squirrel.Mac non può auto-installare l'aggiornamento. L'app ora **scarica** comunque il pacchetto (target `zip` + `latest-mac.yml`) e, al posto del riavvio automatico, lo **rivela in Finder** ("Apri in Finder") per l'installazione manuale (trascinare GymManager in Applicazioni). Su Windows l'auto-update resta invariato.

### Note
- macOS: prima apertura via clic destro → Apri (avviso Gatekeeper "sviluppatore non identificato"). Manca ancora `icon.icns`: viene usata l'icona Electron di default.

## [0.1.7] — 2026-06-25

### Corretto
- **Ricevuta in errore con un logo caricato**: un logo pesante (es. foto da fotocamera) faceva fallire la generazione del PDF. Il documento veniva caricato come `data:text/html;base64,…` e, con il logo incluso **due volte** (copia cliente + matrice), superava il tetto di Chromium sulla lunghezza delle URL (`url::kMaxURLChars`, ~2 MB). Ora il logo viene **ridimensionato automaticamente al caricamento** dentro il box di stampa (max **360×192 px**, derivato dal formato della ricevuta) **mantenendo il rapporto d'aspetto** (un solo fattore di scala, solo riduzione), e normalizzato a **PNG**. In export resta una **guardia** che, oltre il limite, dà un errore chiaro e attribuibile invece di fallire in modo opaco.

### Modificato
- **Caricamento logo (Impostazioni)**: selezione ristretta ai formati stampabili (PNG, JPEG, WebP, GIF, SVG), nota informativa sul ridimensionamento e messaggio d'errore in caso di formato non supportato o file illeggibile.

## [0.1.6] — 2026-06-25

### Modificato
- **Ricevuta e pagamento disaccoppiati** (invariante 5): l'eleggibilità di una voce all'emissione **non dipende più dallo stato di pagamento**, ma dal fatto che la voce **non sia già coperta da una ricevuta emessa**. Conseguenze: si possono mettere su un'unica ricevuta voci **pagate e non**; non si possono più creare ricevute duplicate per la stessa voce; emettere o annullare una ricevuta **non altera** il pagamento (annullare libera di nuovo la voce). Lo stato pagato / da incassare si cambia con un **toggle dedicato per riga** su iscrizioni e abbonamenti.
- **Rimosso il pulsante "Emetti ricevuta" per riga** introdotto in 0.1.5 (e l'emissione di voci già pagate via quel pulsante): l'emissione avviene dal CTA della sezione Ricevute, che ora elenca correttamente tutte le voci ancora senza ricevuta.

### Corretto
- **Sincronizzazione Drive che falliva in silenzio**: l'abilitazione inghiottiva gli errori (sync "abilitato" ma non funzionante, senza messaggio). Ora `enableSync` verifica che Drive sia connesso, fa rollback in caso di errore e **mostra il motivo** in Impostazioni → Sincronizzazione (messaggio chiudibile).

## [0.1.5] — 2026-06-25

### Aggiunto
- **"Emetti ricevuta" per riga** nel dettaglio cliente: sulle iscrizioni/abbonamenti attivi compare un pulsante che apre il form di emissione con quella voce **già preselezionata**, senza doverla cercare nella sezione Ricevute. Funziona **anche per le voci già "pagato"** (la ricevuta documenta il pagamento già registrato): il form generale continua però a elencare solo le voci da incassare. *(Rimosso in 0.1.6 a favore del disaccoppiamento ricevuta/pagamento.)*
- **Stato di pagamento negli abbonamenti**: la tabella Abbonamenti del dettaglio cliente ora mostra, accanto al prezzo, se la voce è "pagato" o "da incassare" (come già avviene per l'iscrizione).

### Corretto
- **Auto-update da repo privato**: il controllo aggiornamenti falliva con `404` su `releases.atom`. Su repository privati electron-updater seleziona il provider autenticato (API GitHub) **solo** se trova un token nella configurazione del provider; il solo `requestHeaders` non bastava. Ora il token (PAT read-only iniettato a build time) viene passato via `setFeedURL({ provider: 'github', private: true, token })`, così l'updater usa l'API autenticata invece del feed pubblico.
- **Messaggio d'errore aggiornamento non chiudibile**: il banner d'errore dell'updater (in basso) e il riquadro d'errore in Impostazioni → Informazioni app ora hanno un pulsante di chiusura (✕) per essere rimossi.

> **Nota:** le installazioni **0.1.4** non possono auto-aggiornarsi a 0.1.5 (contengono ancora l'updater difettoso): installare la 0.1.5 **manualmente** una volta; da lì in avanti l'auto-update funziona.

## [0.1.4] — 2026-06-20

Consolidamento post-F7: robustezza backend, funzionalità P1, accessibilità (WCAG 2.1), rifiniture UX e sincronizzazione multi-dispositivo. Raccoglie il lavoro WP1–WP5 e i rilievi B1–B12.

### Aggiunto
- **Sincronizzazione multi-dispositivo via Google Drive**: file di sync dedicato con guardia di versione ottimistica e polling; download automatico all'apertura se il locale è pulito, banner "Ricarica" non bloccante durante l'uso, e gestione conflitti "blocca e chiedi" con 3 scelte (ricarica / sovrascrivi / copia di conflitto). Password mismatch tra dispositivi segnalato senza perdita dati (`SYNC_PASSWORD_MISMATCH`).
- **Tutore come cliente registrato** (B7): il tutore di un minore è ora un cliente collegato via FK `tutore_id` (ricerca/selezione nel form); ricevuta intestata al tutore con indirizzo del tutore e `assistito_cf` del minore. Migrazione `007` (rimozione vecchi campi free-text `tutore_*`).
- **Configurazione backup locale** (B8): cartella di destinazione configurabile, backup periodico opzionale ogni N ore, retention configurabile, oltre al backup alla chiusura.
- **Recovery da migrazione fallita** (B11): alla schermata di accesso, in caso di `MIGRATION_FAILED`, pannello con elenco dei backup locali e "Sfoglia file…" per ripristinare riusando la password inserita.
- **Cambio master password** non distruttivo (B2, PRAGMA rekey) con UI dedicata.
- **Backup e ripristino su Google Drive** dall'app (B3).
- **Comune di nascita con autocompletamento e calcolo del codice fiscale** (B4, dataset `comuni-json`).
- **Emissione ricevuta contestuale** all'assegnazione di iscrizione/abbonamento (B1).
- **Selettore cliente** nella pagina Ricevute (B12) e ricerca per nome nelle tab del Catalogo (B12).
- **Rinnovo iscrizione atomico** via IPC dedicato (C12).
- Personalizzazione tema: derivazione dell'intera scala primaria 50–900 dal colore scelto (N5).

### Modificato
- **Dashboard**: la card "Incassi" degli Indicatori segue il selettore di periodo (B10); il drill-down "Certificati" porta ai certificati **da gestire** (in scadenza + scaduti) con card e lista coerenti (B9).
- **Accessibilità (WP5, WCAG 2.1)**: focus-trap e ripristino del focus nei modali, errori di validazione collegati ai campi, label associate e `aria-required`/`aria-invalid`, stati di caricamento con `role=status`, contrasto migliorato, navigazione da tastiera e `focus-visible` uniformi, tabelle con `scope`/`caption`.
- **UX**: messaggi di validazione specifici per campo e validazione client-side nel form cliente (C7/C8), conferma di scarto alla chiusura dei modali con modifiche non salvate (C10), scroll orizzontale sulle tabelle (C11), blocco/avviso se manca l'indirizzo dell'intestatario all'emissione (B6/C9), file picker nativo e conferma di successo nel ripristino (C6).
- Modifica delle date di iscrizioni/abbonamenti dalla UI (B12).

### Sicurezza
- Cifratura del DB con SQLCipher e gestione della master password in memoria; cambio password senza perdita dati.
- IPC esclusivamente via preload; nessun segreto nel renderer.

### Note
- Alcune funzionalità richiedono verifica manuale su build di produzione (rekey, Google Drive, sync multi-dispositivo, backup periodico, recovery migrazione): vedi `docs/VERIFICHE-MANUALI.md`.
- **Caveat migrazione 007 (B7):** i minori già presenti in DB rilasciati perdono il collegamento al tutore (rimozione dei vecchi campi free-text) e vanno **ri-collegati a mano** selezionando il cliente-tutore; le ricevute già emesse (snapshot) non cambiano.

## [0.1.3] e precedenti
Versioni di sviluppo iniziali (fasi F0–F7): impianto Electron + React + SQLCipher, anagrafica clienti, catalogo, iscrizioni/abbonamenti, ricevute, dashboard, backup locale e impianto auto-update.

[0.1.7]: https://github.com/federicoxella-space/gymManager-2.0/releases/tag/v0.1.7
[0.1.6]: https://github.com/federicoxella-space/gymManager-2.0/releases/tag/v0.1.6
[0.1.5]: https://github.com/federicoxella-space/gymManager-2.0/releases/tag/v0.1.5
[0.1.4]: https://github.com/federicoxella-space/gymManager-2.0/releases/tag/v0.1.4
