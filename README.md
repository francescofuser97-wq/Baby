# Piccoli Passi 🌱

Web app installabile (PWA) per famiglie con bambini da 0 a 3 anni, utilizzabile in tutta Italia:

L'app è divisa in cinque sezioni:

- **Oggi**: il riquadro del mese (illustrazione, età, avanzamento, aggiornamento del mese), il diario di oggi con l'aggiunta rapida (pappa, latte, nanna con timer, pannolino, foto, peso), appuntamenti e vaccinazioni in arrivo, allergene da introdurre, consiglio, ricetta, gioco ed eventi del giorno.
- **Diario**: calendario mensile; per ogni giorno pappe (con i cibi, che entrano da soli tra i cibi provati), latte, nanne (anche a cavallo della mezzanotte), pannolini, peso e misure (che finiscono nelle curve di crescita), salute (febbre, farmaci, sintomi), prime volte, note e foto. Poi **Ricordi** (tutte le foto per mese) e **Andamento** (sonno, poppate, pappe e pannolini delle ultime due settimane).
- **Pappa**: quasi 100 ricette per il primo anno, dalle prime pappe di una sola verdura o frutta ai piatti a pezzi (quasi tutte con la versione Bimby®), menu della settimana con proposta automatica (si cucina per due dosi, la seconda entro il giorno dopo) ed esportazione in PDF con ricette e spesa, lista della spesa condivisa, «Può mangiarlo?», guida allo svezzamento, cibi provati, percorso allergeni.
- **Salute**: agenda, promemoria (vitamina D, farmaci ogni tot ore, bilanci e vaccinazioni in arrivo: si aggiungono al calendario del telefono, che avvisa anche ad app chiusa), bilanci, vaccinazioni, curve di crescita OMS, domande per il pediatra, guide «Come si fa», azienda sanitaria della zona; dal 🆘 in alto le emergenze.
- **Scopri**: giochi, tappe dello sviluppo da spuntare (finiscono nel diario) con i segnali per cui parlarne con il pediatra, mese per mese, libri e filastrocche, eventi e luoghi del proprio comune, **Strumenti** (rumore bianco, dentini, casa sicura e liste pronte, scadenze e aiuti, scheda in PDF per chi tiene il bimbo, riepilogo in PDF per il pediatra).

In alto, da ogni pagina, la ricerca 🔎 in tutta l'app e le emergenze.

Più figli con profili separati, tema chiaro/scuro, guida al primo avvio.

Famiglia: condivisione cifrata (anche le foto del diario), nome di chi scrive su ogni voce, inviti in **sola lettura** per i nonni (l'app non permette modifiche su quel telefono; è una regola dell'app, non del servizio), indicatore in alto per connessione assente o modifiche ancora da inviare, **copie di sicurezza** settimanali sul Drive (servizio versione 6, ultime 6 copie, ripristinabili da Impostazioni) ed esportazione su file anche con le foto.

## Come funziona per ogni comune

Ogni famiglia sceglie il proprio comune (Impostazioni o «Imposta il tuo comune»): non c'è un comune predefinito. Da lì l'app costruisce tutto in automatico:

| Cosa | Da dove arriva |
|---|---|
| Nome, provincia, coordinate del comune | OpenStreetMap (Nominatim), cercando per nome o dalla posizione del telefono |
| Sito ufficiale del Comune, codice ISTAT | Wikidata |
| Azienda sanitaria (ASL, ULSS, ATS, ASP…) | tabella `js/data-asl.js` (provincia, e comune per comune dove una provincia ne ha più di una) |
| Sito dell'azienda sanitaria | ULSS del Veneto: indirizzo noto; altre: Wikidata, altrimenti una ricerca |
| Eventi dalle notizie | Google News, cercato con il solo nome del comune: tramite il servizio (vedi sotto) oppure, se non c'è, tramite i lettori pubblici rss2json.com e allorigins.win. L'app tiene solo le notizie che nominano il comune e parlano di eventi, scarta la cronaca e ricava la data dal titolo («sabato 25 ottobre», «dal 7 al 9 novembre», «domenica») per metterle in calendario |
| Ricerche e mappe (consultorio, pronto soccorso, biblioteca, asilo nido, bonus, farmacia di turno…) | costruite con il nome del comune e il sito del Comune |
| Eventi, luoghi e ospedali curati | **pacchetti di zona** in `js/areas/`, mostrati solo a chi abita entro il raggio della zona |

### Pacchetti di zona

`js/areas/ovest-vicentino.js` contiene eventi, luoghi, ospedali e fonti curati per Montecchio Maggiore e dintorni. Per un'altra zona si crea un file simile (`id`, `name`, `center`, `radiusKm`, `updated`, `events`, `places`, `hospitals`, `sources`, `towns`) e lo si aggiunge a `index.html` e `sw.js`. L'aggiornamento automatico del mercoledì lavora su tutti i file di `js/areas/`.

## Il servizio (condivisione e notizie)

Il codice del servizio è in `sync/piccoli-passi-sync.gs` (Google Apps Script). Si può usare in due modi:

1. **Servizio centrale (consigliato per distribuire l'app)**: chi gestisce l'app lo pubblica **una volta** e mette l'indirizzo in `js/config.js` (`serviceUrl`). Da quel momento ogni famiglia attiva la condivisione con un tocco e tutti ricevono le notizie sugli eventi del proprio comune, senza configurare niente.
2. **Servizio di famiglia**: se `serviceUrl` è vuoto, o se una famiglia preferisce, in Impostazioni → Condividi si può collegare un servizio Google proprio. L'app spiega i passaggi.

Pubblicazione: su [script.google.com](https://script.google.com) nuovo progetto → incolla il codice → **Esegui il deployment → Nuovo deployment → App web**, «Esegui come: Me», «Chi ha accesso: Chiunque» → autorizza Drive e richieste esterne → copia l'URL che finisce con `/exec`. Per aggiornarlo: **Gestisci deployment → ✏️ → Nuova versione** (l'URL non cambia).

### Menu del nido e valutazione nutrizionale

La foto del menu viene letta **sul telefono**: non è inviata a nessuno e non viene salvata. Resta solo il testo dei piatti, corretto dal genitore, che si sincronizza cifrato come il resto.

La lettura trova da sola il verso del foglio, lo raddrizza e riconosce le caselle dalle righe stampate; senza righe usa la posizione delle parole. Se nel foglio ci sono piatti diversi per gruppo («I: … N P: …») si sceglie quale vale. Dalla pagina delle note prende pane, merende, elenco di verdure e frutta e «ogni mese si riparte dalla prima settimana».

Le carni si contano separate: bianca (pollo, tacchino, coniglio) 2-3 volte a settimana, rossa (manzo, vitello, maiale, agnello) 1-2, in tutto 3-4, nido compreso.

La proposta della settimana prepara fino a 200 menu diversi per i pasti di casa, li valuta insieme a quelli del nido e tiene il più equilibrato. I riferimenti usati:

- varietà e cibi da dare ogni giorno: linee guida OMS sull'alimentazione complementare 6-23 mesi (2023) e indicatore OMS/UNICEF dei gruppi di alimenti (almeno 5 su 8). L'OMS non fissa quante volte a settimana dare un cibo: le frequenze e le porzioni vengono da indicazioni italiane (ATS e menu comunali per i nidi);
- valori dei cibi: USDA FoodData Central, SR Legacy (pubblico dominio);
- fabbisogni: valori di riferimento EFSA per età.

Sono stime per orientarsi, non misure: non sostituiscono il pediatra.

### Privacy e cifratura

- Ogni famiglia ha uno spazio identificato da un codice segreto (inviti `PP2-…`). Il telefono ricava dal codice tre chiavi: l'identificativo dello spazio, una chiave **AES-GCM** per cifrare i dati e una chiave **HMAC** per rendere irriconoscibili i nomi dei dati.
- Al servizio arrivano solo identificativo e dati cifrati: chi lo gestisce (e Google) non può leggere nomi, date, diario o misure, né sapere di quale comune si tratta.
- Per le notizie si invia solo il nome del comune (al servizio, oppure ai lettori pubblici rss2json.com e allorigins.win se il servizio non c'è).
- Le foto del diario, con la condivisione attiva, partono già cifrate e il servizio le salva in file separati nella cartella «Piccoli Passi - foto» (servizio versione 5 o successiva; con una versione precedente restano sul telefono). Le foto dei piatti non lasciano mai il telefono.
- Gli spazi creati con la versione precedente (codici `PP1-…`, dati in chiaro) continuano a funzionare e si possono convertire con **Passa alla cifratura**.
- Il codice di invito dà accesso ai dati della famiglia: va mandato solo a persone di fiducia.

## Pubblicare l'app

L'app è statica: basta GitHub Pages (repository pubblico: il codice non contiene dati personali) oppure Netlify o Cloudflare Pages. Su GitHub: **Settings → Pages → Deploy from a branch**, scegli il branch e la cartella **/ (root)**.

Installazione sul telefono:
- **Android (Chrome)**: menu **⋮** → **Installa app**.
- **iPhone (Safari o Chrome)**: **Condividi** ⬆️ → **Aggiungi alla schermata Home**.

## File principali

| File | Contenuto |
|---|---|
| `js/config.js` | indirizzo del servizio centrale |
| `js/app.js` | l'app |
| `js/data-recipes.js`, `js/data-recipes-more.js`, `js/dish-art.js` | ricette (le prime 32 e le altre del primo anno) e loro illustrazioni |
| `js/data-bimby.js` | versione Bimby® delle ricette (TM31, TM5, TM6, TM7); Bimby® è un marchio di Vorwerk, l'app non è collegata a Vorwerk |
| `js/data-guide.js` | guida, cibi del diario, consigli, tappe |
| `js/data-activities.js` | giochi e attività |
| `js/data-health.js` | allergeni, bilanci, vaccinazioni, emergenze, guide di cura, libri, filastrocche |
| `js/data-months.js` | guida mese per mese |
| `js/data-strumenti.js` | «Può mangiarlo?», sonno per età, dentini, liste pronte, scadenze e aiuti (questi ultimi da ricontrollare ogni anno) |
| `js/data-dosi.js`, `js/quantita.js` | dosi delle ricette e somma degli ingredienti per la spesa |
| `js/nutrizione.js` | valutazione di pasto, giornata e settimana: valori dei cibi, porzioni, frequenze, fabbisogni |
| `js/nido.js` | menu del nido: lettura della foto, ricostruzione della tabella, dal nome del piatto ai cibi |
| `ocr/` | Tesseract.js con l'italiano (licenza Apache 2.0, `ocr/LICENZA.txt`): si scarica solo quando si legge la prima foto, circa 6 MB |
| `js/pdf.js` | creazione dei PDF, senza librerie esterne |
| `js/data-asl.js` | azienda sanitaria per provincia e comune |
| `js/data-growth.js` | standard di crescita OMS 0-24 mesi (non modificare) |
| `js/areas/*.js` | pacchetti di zona |
| `sync/piccoli-passi-sync.gs` | servizio (Apps Script); `js/sync-script.js` ne contiene una copia per il pulsante «Copia il codice» |

Dopo una modifica, aumenta il numero in `CACHE` dentro `sw.js`, così i telefoni scaricano la nuova versione. Per provarla sul computer: `npx http-server .`

Prove automatiche: `node tests/run.js` (serve Playwright); con un nome si lancia un solo gruppo, per esempio `node tests/run.js diario`.

---

Le informazioni seguono le raccomandazioni di OMS, Ministero della Salute, SIP, ESPGHAN e Nati per Leggere, ma **non sostituiscono il parere del pediatra**.
