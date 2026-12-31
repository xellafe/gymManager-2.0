# Nuovo stile dell'app — Design

**Data:** 2026-12-31
**Stato:** approvato sui mockup della tela di design (sei finestre, chiaro e scuro)
**Ambito:** renderer (tutte le pagine), numerazione ricevute per anno (main + IPC), rimozione del certificato medico (main + IPC)

## Obiettivo
Portare nell'app lo stile e i comportamenti dei mockup approvati. I mockup sono la fonte per l'aspetto (posizioni, spazi, colori, testi); questo documento fissa le regole e i comportamenti. Dove un mockup mostra dati che l'app non ha, vale l'app.

## Stile
- Angoli: 4 px ovunque; 2 px nei dettagli interni (etichette di stato, pallini colore, caselle, barre). Tondi solo spinner e simili.
- Icone: Tabler outline 3.65.0 (MIT), tratto reale di 1 px a ogni misura (`stroke-width = 24 / misura`). 20 px in menu e pulsanti, 16 px per frecce e spunte. Nessun altro set di icone.
- Nome visibile: «Gym Manager» staccato. NON cambiano: cartella Drive «GymManager Backup», filtro file «GymManager Backup», percorsi, `productName`, appId, nome del pacchetto.
- Griglia a 8 punti (4 per i dettagli); scala 12/16, 14/20, 16/24, 20/28, 24/32, 32/40. Testo di lavoro e intestazioni di tabella 14/20.
- Superfici scure: fondo #0B0F19, schede #111827, rialzate (campi, menu, finestre) #1B2537. Luce ambientale più marcata dietro il riepilogo in cima (vedi mockup).
- Etichette di stato rettangolari 14/20, peso medio. Arancio scuro per «da incassare» nei numeri grandi.
- Larghezza minima 1024 px: nessuno scorrimento orizzontale della pagina né testi tagliati.
- Tabelle: le colonne di **stato** e di **importo** sono centrate (intestazione e celle); i conteggi («Assegnazioni») a destra; il resto a sinistra. Ordine: … Stato, Importo, azioni.
- Azioni delle righe tutte nel menu «⋯» in fondo alla riga; nessun pulsante o icona-azione nella riga.
- Azioni di pagina nella testata (barra in alto), a destra del titolo.
- Nulla sposta il resto dell'interfaccia: menu e finestre fluttuano; gli errori hanno spazio riservato.

## Dashboard
- Testata: «Situazione aggiornata alle hh:mm» e «Aggiorna».
- Riepilogo in cima: titolo «Riepilogo», a destra «Dal gg/mm/aaaa al gg/mm/aaaa» e il menu del periodo (Questo mese, Ultimi 30 giorni, Quest'anno, Personalizzato…). «Personalizzato…» apre una finestra al centro con solo titolo, Dal, Al, Annulla, Applica e lo spazio per l'errore; il periodo cambia solo con Applica.
- Due schede: **Clienti** (Clienti attivi, Nuovi Iscritti; «Vedi elenco» in alto a destra) e **Incassi** (Da incassare con «n voci · Vedi quali»; Incassato con «n ricevute · Vedi»). Numeri grandi sopra, etichette centrate sotto. Nessun riferimento al periodo nelle schede.
- Subito sotto: **Da gestire** e **Scadenze**. «Da gestire» non ripete «Da incassare» e ha in fondo «Pagamenti senza ricevuta» del periodo. In Scadenze il filtro è una fila di voci di testo (Tutte, Certificati, Iscrizioni, Abbonamenti) con i conteggi sempre visibili e la linea sotto quella attiva; prima «Già passate (n)», poi «Prossime (n)»; 4 voci in tutto, poi «Mostra tutte (n)» / «Mostra meno».
- In fondo: «Abbonamenti attivi per tipo» e «Compleanni dei prossimi 7 giorni».
- I riquadri nascosti dalle Impostazioni restano nascosti.

## Clienti, Ricevute, Catalogo
- Clienti: ricerca, filtri con etichetta interna («Stato iscrizione: Tutti ⌄»), tabella con titolo «n clienti» (o «n clienti su m»); iscrizione e certificato centrati; tipi di abbonamento con il pallino colore. «Importa CSV» e «Nuovo cliente» in testata.
- Ricevute: riepilogo in cima (Totale delle emesse, Ricevute emesse e annullate, Senza ricevuta questo mese con «Vedi quali»), ricerca, Anno, Cliente, e lo stato come selettore Tutte/Emesse/Annullate.
- Catalogo: le due tabelle (Tipi di iscrizione, Tipi di abbonamento) una sotto l'altra, una sola ricerca e «Mostra anche non validi» per entrambe, colonna Assegnazioni, azioni nel menu «⋯» (Modifica, Invalida, Elimina; Elimina disabilitata con spiegazione se assegnato).

## Dettaglio cliente
- Testata: «‹ Clienti | Cognome Nome» e a destra Modifica, Emetti ricevuta, Altre azioni.
- Fascia di riepilogo: Da incassare, Iscrizione, Certificato medico, Abbonamenti attivi.
- Colonna sinistra: Iscrizione attiva (con «Rinnova»), Abbonamenti (con «Assegna abbonamento»), Ricevute. Colonna destra: Certificato medico, Anagrafica, tutore / «Tutore legale di».
- L'avviso «abbonamento oltre l'iscrizione» resta non bloccante, scritto sotto la voce.
- Certificato: menu «⋯» con «Aggiorna» e «Rimuovi»; senza certificato il menu ha solo «Aggiungi». «Rimuovi» chiede conferma: «Il certificato … verrà rimosso e il cliente risulterà senza certificato medico.» Perché ciò sia vero si eliminano tutti i certificati registrati del cliente (quelli già sostituiti non si vedono da nessuna parte).

## Numerazione delle ricevute
- Impostazioni › Ricevute: «Ultimo numero raggiunto nel <anno corrente>», numero grande, «La prossima ricevuta sarà la <anno>-<n>.», eventuale «Già impostato: il 2027 partirà da 2027-50.», pulsante «Modifica».
- Finestra «Numerazione delle ricevute»: anni in ordine decrescente (corrente, con ricevute, aggiunti), etichette «In corso» e «Futuro», «Ultimo numero» modificabile, «Prossima ricevuta» aggiornata dal vivo («—» se il valore non è ammesso), cestino solo per anni senza ricevute e diversi dal corrente.
- Un valore si può alzare o abbassare, mai sotto l'ultima ricevuta emessa in quell'anno (annullate comprese).
- «Aggiungi un anno»: Anno (proposto: il primo anno futuro libero; ammesso 2000–2100; doppioni rifiutati) e «Numero ricevuta iniziale» (il numero della PRIMA ricevuta: si salva l'ultimo = iniziale − 1).
- Anni non in elenco partono da 1. Gli anni futuri sono gestiti: alla prima ricevuta di quell'anno si parte dal valore impostato.
- Testo: «L'ultimo numero raggiunto ogni anno: la ricevuta successiva prende quello dopo. Non può scendere sotto l'ultima ricevuta emessa. Gli anni non in elenco partono da 1.» Errore: «L'ultima ricevuta emessa nel 2026 è la 118: scrivi un numero uguale o maggiore.»
- Il vecchio numero iniziale (unico, per un solo anno) si converte: ultimo = iniziale − 1.
- Formato del numero: `AAAA-N` senza zeri davanti, come in `docs/FUNZIONALITA.md` e sui PDF già emessi (i mockup mostravano tre cifre).

## Impostazioni
- Indice delle sezioni a sinistra (Dati attività, Aspetto, Ricevute, Scadenze, Dashboard, Backup, Sicurezza, Informazioni) che segue lo scorrimento; stato del salvataggio automatico nella testata.
- Nessuna funzione esistente sparisce (sincronizzazione, Drive, conservazione dei backup, PIN, chiave di recupero, novità, aggiornamenti).

## Resto dell'app
Avvio, sblocco, finestre, form, notifiche e banner prendono lo stesso stile, senza cambiare comportamento.

## Assunzioni
- «Nuovi Iscritti» cambia solo il nome: conta come prima tutte le iscrizioni iniziate nel periodo, rinnovi compresi.
