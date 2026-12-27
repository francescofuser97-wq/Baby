/* Pacchetto di zona: Montecchio Maggiore e dintorni.
   Contenuti curati (eventi, luoghi, ospedali, fonti) mostrati solo a chi ha scelto un comune
   entro «radiusKm» dal centro. Per aggiungere un’altra zona, crea un file simile in js/areas/
   e aggiungilo a index.html e sw.js.
   Campi degli eventi: id, t, e, start/end (ISO), when, time, place, town, km, age, desc, link, status, q.
   «town» deve comparire in «towns» (coordinate [lat, lon]) oppure l’evento deve avere lat/lon.
   Ultimo aggiornamento degli eventi: campo «updated». */
(window.AREA_PACKS = window.AREA_PACKS || []).push({
  "id": "ovest-vicentino",
  "name": "Montecchio Maggiore e dintorni (Vicenza, Verona, Padova, Bassano)",
  "center": [
    45.5049,
    11.4115
  ],
  "radiusKm": 60,
  "updated": "2026-12-27",
  "events": [
    {
      "id": "giardini-natale-asiago",
      "t": "Giardini di Natale ad Asiago",
      "e": "🎄",
      "start": "2026-11-07",
      "end": "2027-01-06",
      "time": "Tutti i giorni 10:00-19:00 · 25/12 15:30-19:00",
      "place": "Piazza Carli, piazza Duomo e piazza II Risorgimento",
      "town": "Asiago",
      "km": 70,
      "age": "Per tutta la famiglia",
      "desc": "Il centro di Asiago si veste a festa. È una gita da fare in giornata: in montagna fa freddo, quindi copri bene il bimbo e porta il sacco termico per il passeggino o la fascia.",
      "link": "https://www.asiago.it/it/eventi/art_giardini_di_natale_i_mercatini_di_natale_di_asiago/",
      "status": "da verificare",
      "q": "Asiago centro"
    },
    {
      "id": "presepi-verona-2026",
      "t": "Presepi dal Mondo",
      "e": "🌟",
      "start": "2026-11-19",
      "end": "2027-01-17",
      "time": "Tutti i giorni 9:00-20:00",
      "place": "Arcate dell'Arena, piazza Bra",
      "town": "Verona",
      "km": 45,
      "age": "Per tutta la famiglia · gratis per i bambini piccoli",
      "desc": "Una grande mostra di presepi da tutto il mondo. Al bimbo piacciono luci e figure; per la folla del weekend è più comoda la fascia del passeggino.",
      "link": "https://www.comune.verona.it/Vivere-il-comune/Eventi/Presepi-dal-Mondo-a-Verona",
      "status": "da verificare",
      "q": "Arena di Verona"
    },
    {
      "id": "mercatini-verona-2026",
      "t": "Mercatini di Natale di Verona",
      "e": "🎄",
      "start": "2026-11-20",
      "end": "2026-12-27",
      "time": "",
      "place": "Piazza Bra e centro storico",
      "town": "Verona",
      "km": 45,
      "age": "Per tutta la famiglia",
      "desc": "Casette di legno, luci e dolci in centro. Nei weekend c'è molta gente: con il passeggino sono meglio i giorni feriali o la mattina presto.",
      "link": "https://www.italia.it/it/veneto/verona/cosa-fare/evento-mercatini-natale-verona",
      "status": "da verificare",
      "q": "Piazza Bra Verona"
    },
    {
      "id": "natale-bassano-2026",
      "t": "Natale a Bassano",
      "e": "🚂",
      "start": "2026-11-21",
      "end": "2027-01-10",
      "time": "Orari diversi: guarda il programma",
      "place": "Piazza Libertà e centro storico",
      "town": "Bassano del Grappa",
      "km": 45,
      "age": "Per tutta la famiglia",
      "desc": "Luci in centro, il Trenino Lillipuziano fino al 6 gennaio e la pista di ghiaccio fino al 10. Tra fine dicembre e il 6 gennaio c'è anche il Mercatino della Befana. Il trenino non gira tutti i giorni: controlla gli orari prima di partire.",
      "link": "https://www.bonotto.it/eventi/natale-a-bassano-del-grappa-2026-mercatini-eventi/",
      "status": "da verificare",
      "q": "Piazza Libertà Bassano del Grappa"
    },
    {
      "id": "natale-vicenza-2026",
      "t": "Natale a Vicenza: villaggio e mercatini",
      "e": "✨",
      "start": "2026-11-27",
      "end": "2027-01-03",
      "time": "Lun-ven 9:00-20:00 · sabato, domenica e festivi 9:00-21:00 · orari ridotti il 24, 25, 31/12 e 1/1",
      "place": "Piazza Biade e corte dei Bissari",
      "town": "Vicenza",
      "km": 13,
      "age": "Per tutta la famiglia",
      "desc": "Casette di legno, luci e la casa di Babbo Natale dove portare la letterina. L'ingresso è gratuito. Il giovedì mattina le casette in piazza Biade aprono alle 14, per il mercato. Con il passeggino scegli le mattine dei giorni feriali: c'è meno folla.",
      "link": "https://www.vicenzatoday.it/eventi/mercatino-di-natale-a-vicenza-2026.html",
      "status": "da verificare",
      "q": "Piazza Biade Vicenza"
    },
    {
      "id": "buone-feste-montecchio-2026",
      "t": "Buone Feste a Montecchio Maggiore",
      "e": "🎅",
      "start": "2026-12-18",
      "end": "2027-01-10",
      "time": "Orari diversi: guarda il programma",
      "place": "Centro, frazioni e Priare",
      "town": "Montecchio Maggiore",
      "km": 0,
      "age": "Per tutta la famiglia",
      "desc": "Presepi, musica, teatro e attività per bambini in centro e nelle frazioni. Il percorso dei presepi si visita liberamente fino al 6 gennaio: una bella idea per una passeggiata breve, col bimbo ben coperto.",
      "link": "https://www.vicenzareport.it/provincia/natale-befana-montecchio-maggiore-eventi-10-gennaio/",
      "status": "da verificare",
      "q": "Piazza Marconi Montecchio Maggiore"
    },
    {
      "id": "freccia-azzurra-verona-2027",
      "t": "«La Freccia Azzurra» – Famiglie a Teatro",
      "e": "🚂",
      "start": "2027-01-03",
      "end": "",
      "time": "Orario sul sito",
      "place": "Teatro Stimate",
      "town": "Verona",
      "km": 45,
      "age": "Gratis sotto i 3 anni · età da verificare",
      "desc": "Dal racconto di Gianni Rodari, una storia di giocattoli perfetta per i giorni della Befana. Con un bebè scegli un posto vicino all'uscita, così puoi fare una pausa quando serve.",
      "link": "https://www.fondazioneaida.it/teatro-stimate-verona/",
      "status": "da verificare",
      "q": "Teatro Stimate Verona"
    },
    {
      "id": "befana-montecchio-2027",
      "t": "Arriva la Befana in piazza Marconi",
      "e": "🧹",
      "start": "2027-01-06",
      "end": "",
      "time": "15:30",
      "place": "Piazza Marconi",
      "town": "Montecchio Maggiore",
      "km": 0,
      "age": "Per tutta la famiglia",
      "desc": "Calze e caramelle per i più piccoli, cioccolata calda e il tradizionale rogo della Stria. Con il bebè resta lontano dal fumo del falò, e ricorda che le caramelle non sono adatte ai piccolissimi.",
      "link": "https://www.vicenzareport.it/provincia/natale-befana-montecchio-maggiore-eventi-10-gennaio/",
      "status": "da verificare",
      "q": "Piazza Marconi Montecchio Maggiore"
    },
    {
      "id": "befana-vicenza-2027",
      "t": "«La Befana vien de note»",
      "e": "🧦",
      "start": "2027-01-06",
      "end": "",
      "time": "15:30-17:30",
      "place": "Parco giochi di via Durando 81",
      "town": "Vicenza",
      "km": 13,
      "age": "Per bambini e famiglie",
      "desc": "Festa gratuita al parco giochi di San Bortolo, con calzette e dolciumi. È all'aperto: porta la copertina per il passeggino.",
      "link": "https://www.giraitalia.com/befana",
      "status": "da verificare",
      "q": "Via Giovanni Durando 81 Vicenza"
    },
    {
      "id": "befana-bassano-2027",
      "t": "Bassano città della Befana",
      "e": "🧙",
      "start": "2027-01-06",
      "end": "",
      "time": "14:30",
      "place": "Piazza Libertà",
      "town": "Bassano del Grappa",
      "km": 45,
      "age": "Per tutta la famiglia",
      "desc": "Giochi, dolci e la sfilata delle Befane in piazza. Arriva un po' prima per trovare un angolo tranquillo col passeggino.",
      "link": "https://www.vicenzatoday.it/eventi/natale-a-bassano-il-programma-2026.html",
      "status": "da verificare",
      "q": "Piazza Libertà Bassano del Grappa"
    },
    {
      "id": "cenerentola-tcvi-2027",
      "t": "«Cenerentola – Il Musical»",
      "e": "👠",
      "start": "2027-01-10",
      "end": "",
      "time": "17:00",
      "place": "Teatro Comunale, Sala Maggiore",
      "town": "Vicenza",
      "km": 13,
      "age": "Da 3 a 6 anni",
      "desc": "Uno spettacolo pieno di musica, più adatto se c'è un fratellino o una sorellina più grande: per un bebè può essere lungo e rumoroso.",
      "link": "https://www.tcvi.it/en/events/stagione/family-show/cenerentola-il-musical/",
      "status": "confermato",
      "q": "Teatro Comunale Vicenza"
    },
    {
      "id": "schiaccianoci-montecchio-2027",
      "t": "«Lo Schiaccianoci» – Domeniche a Teatro",
      "e": "🩰",
      "start": "2027-01-17",
      "end": "",
      "time": "16:00",
      "place": "Teatro Sant'Antonio",
      "town": "Montecchio Maggiore",
      "km": 0,
      "age": "Per famiglie · età da verificare",
      "desc": "Il teatro del paese riapre dopo il restauro, e questo è il primo spettacolo per famiglie. Biglietto 6 €, tessera da quattro spettacoli 20 €. Chiedi l'età consigliata quando prenoti.",
      "link": "https://www.vicenzareport.it/cultura/teatro-santantonio-montecchio-stagione-2027/",
      "status": "da verificare",
      "q": "Teatro Sant'Antonio Montecchio Maggiore"
    },
    {
      "id": "cuore-di-pane-cassola-2027",
      "t": "«Cuore di Pane» – Famiglie a Teatro",
      "e": "🍞",
      "start": "2027-01-17",
      "end": "",
      "time": "16:30",
      "place": "Auditorium Vivaldi",
      "town": "Cassola",
      "km": 45,
      "age": "Per famiglie · età da verificare",
      "desc": "La maga del pane racconta la sua storia con voce, profumi e musica: uno spettacolo da vivere con i sensi. Chiedi a Fondazione Aida (045 8001471) se è adatto ai più piccoli.",
      "link": "https://www.fondazioneaida.it/spettacolo/cuore-di-pane-cassola/",
      "status": "confermato",
      "q": "Auditorium Vivaldi Cassola"
    },
    {
      "id": "luna-bicicletta-verona-2027",
      "t": "«Sulla luna in bicicletta» – Famiglie a Teatro",
      "e": "🌙",
      "start": "2027-01-17",
      "end": "",
      "time": "16:30 (da verificare)",
      "place": "Teatro Stimate",
      "town": "Verona",
      "km": 45,
      "age": "Dai 4 anni · gratis sotto i 3 anni",
      "desc": "Un viaggio tra scienza e immaginazione, pensato per i fratelli e le sorelle più grandi. Un bebè può venire in braccio, ma tieni pronta una via d'uscita.",
      "link": "https://www.culturaveneto.it/it/attivita/animazione/e16ac7aa-a246-4c4a-a2b9-57ca2ad350c1",
      "status": "da verificare",
      "q": "Teatro Stimate Verona"
    },
    {
      "id": "ape-pina-astra-2027",
      "t": "«Ape Pina»: teatro per i più piccoli",
      "e": "🐝",
      "start": "2027-01-31",
      "end": "",
      "time": "17:00",
      "place": "Teatro Astra",
      "town": "Vicenza",
      "km": 13,
      "age": "Da 3 a 8 anni",
      "desc": "Il lavoro delle api e la vita della terra, in 55 minuti. È uno degli spettacoli della Piccionaia per i bambini più piccoli della rassegna: comodo se hai anche un figlio dai 3 anni.",
      "link": "https://www.piccionaia.org/evento/ape-pina-vicenza/",
      "status": "confermato",
      "q": "Teatro Astra Vicenza"
    },
    {
      "id": "principe-ranocchio-montecchio-2027",
      "t": "«Il principe ranocchio» – Domeniche a Teatro",
      "e": "🐸",
      "start": "2027-01-31",
      "end": "",
      "time": "16:00",
      "place": "Teatro Sant'Antonio",
      "town": "Montecchio Maggiore",
      "km": 0,
      "age": "Per famiglie · età da verificare",
      "desc": "Una fiaba classica a due passi da casa, con biglietto a 6 €. Chiedi l'età consigliata quando prenoti.",
      "link": "https://www.vicenzareport.it/cultura/teatro-santantonio-montecchio-stagione-2027/",
      "status": "da verificare",
      "q": "Teatro Sant'Antonio Montecchio Maggiore"
    },
    {
      "id": "venardi-gnocolar-2027",
      "t": "Venardì Gnocolar: la sfilata di Carnevale",
      "e": "🎭",
      "start": "2027-02-05",
      "end": "",
      "time": "Orario da confermare",
      "place": "Centro storico",
      "town": "Verona",
      "km": 45,
      "age": "Per tutta la famiglia",
      "desc": "La grande sfilata dei carri di Verona. C'è tanta gente e la musica è forte: con un bebè meglio la fascia, stare lontano dalle casse e fermarsi poco. Il programma completo non è ancora uscito.",
      "link": "https://daily.veronanetwork.it/news/carnevale-2027-vince-il-comitato-per-verona-organizzera-il-venardi-gnocolar/",
      "status": "da verificare",
      "q": "Verona centro storico"
    },
    {
      "id": "tre-porcellini-padova-2027",
      "t": "«I tre porcellini» – C'era una volta un Rex",
      "e": "🐷",
      "start": "2027-02-14",
      "end": "",
      "time": "16:00",
      "place": "Cinema Rex, via Sant'Osvaldo 2",
      "town": "Padova",
      "km": 48,
      "age": "Per famiglie · gratis sotto i 3 anni",
      "desc": "Tre clown, un vecchio attore e un lupo vanitoso raccontano la fiaba più amata. Biglietto 6 €, gratis sotto i 3 anni.",
      "link": "https://padovacultura.padovanet.it/en/node/10204",
      "status": "da verificare",
      "q": "Cinema Rex via Sant'Osvaldo 2 Padova"
    },
    {
      "id": "pierino-lupo-verona-2027",
      "t": "«Pierino e il Lupo» – Famiglie a Teatro",
      "e": "🐺",
      "start": "2027-02-14",
      "end": "",
      "time": "16:30",
      "place": "Teatro Stimate",
      "town": "Verona",
      "km": 45,
      "age": "Dai 4 anni · gratis sotto i 3 anni",
      "desc": "La celebre fiaba musicale, dove ogni animale ha il suo strumento. A casa puoi far ascoltare la musica anche al bebè: è un bel gioco di suoni.",
      "link": "https://www.fondazioneaida.it/spettacolo/pierino-e-il-lupo-14-febbraio-2027/",
      "status": "confermato",
      "q": "Teatro Stimate Verona"
    },
    {
      "id": "opera-baby-2027",
      "t": "Opera Baby: «Figaro giù, Figaro su!»",
      "e": "🎶",
      "start": "2027-04-18",
      "end": "",
      "time": "10:00 e 11:15",
      "place": "Teatro Comunale",
      "town": "Vicenza",
      "km": 13,
      "age": "Da 6 a 36 mesi, con i genitori",
      "desc": "L'opera lirica raccontata ai piccolissimi in 40 minuti, liberamente ispirata al Barbiere di Siviglia. È proprio per la sua età: segnatelo, i biglietti di solito vanno a ruba.",
      "link": "https://www.tcvi.it/it/eventi/stagione/family-show/figaro-giu-figaro-su/",
      "status": "confermato",
      "q": "Teatro Comunale Vicenza"
    },
    {
      "id": "colazione-mamme-2027",
      "t": "«Colazione Mamme» in biblioteca",
      "e": "☕",
      "start": "",
      "end": "",
      "when": "2027 (date da confermare)",
      "time": "",
      "place": "Biblioteca civica, via S. Bernardino 12",
      "town": "Montecchio Maggiore",
      "km": 0,
      "age": "Neogenitori con il loro bebè",
      "desc": "Incontri della biblioteca con il consultorio dell'ULSS 8, dedicati ai neogenitori e alla lettura fin da piccolissimi. Nel 2026 si sono tenuti di martedì mattina. Le date 2027 non sono ancora uscite: chiedi allo 0444 698874.",
      "link": "https://comune.montecchio-maggiore.vi.it/it/eventi/colazione-mamme-725432",
      "status": "date da confermare",
      "q": "Biblioteca civica Montecchio Maggiore"
    },
    {
      "id": "letture-cucu-2027",
      "t": "«Letture Cucù» per piccolissimi",
      "e": "👶",
      "start": "",
      "end": "",
      "when": "2027 (date da confermare)",
      "time": "",
      "place": "Biblioteca civica Villa Valle",
      "town": "Valdagno",
      "km": 18,
      "age": "Da 0 a 36 mesi",
      "desc": "Letture ad alta voce proprio per la sua età, gratuite e su iscrizione, con pochi posti. Gli ultimi incontri sono stati a novembre 2026. Per sapere se ripartono chiama lo 0445 424545.",
      "link": "https://bibliotecavaldagno.it/letture-cucu/",
      "status": "date da confermare",
      "q": "Biblioteca civica Villa Valle Valdagno"
    }
  ],
  "places": [
    {
      "id": "biblioteca",
      "t": "Biblioteca civica di Montecchio Maggiore",
      "e": "📚",
      "cat": "Servizi",
      "addr": "Via S. Bernardino 12, Montecchio Maggiore",
      "tel": "0444 698874",
      "km": 0,
      "desc": "Chiedi la tessera anche per il bebè e cerca la sezione dei libri cartonati e tattili per la fascia 0-3: è il cuore di Nati per Leggere. Chiedi anche se ci sono letture per i più piccoli.",
      "link": "https://rbv.biblioteche.it/library/Montecchio-Maggiore",
      "q": "Biblioteca civica Montecchio Maggiore"
    },
    {
      "id": "consultorio",
      "t": "Consultorio familiare ULSS 8 – Montecchio",
      "e": "🤱",
      "cat": "Servizi",
      "addr": "Via Giuriolo 11, Montecchio Maggiore",
      "tel": "0444 703540",
      "km": 0,
      "desc": "Servizio gratuito per neogenitori: sostegno all'allattamento, incontri dopo la nascita, la «Colazione Mamme». Telefona dal lunedì al venerdì, dalle 10:30 alle 12:30, e chiedi se ci sono incontri sullo svezzamento o sul massaggio neonatale.",
      "link": "https://www.aulss8.veneto.it/sedi/consultorio-familiare-sede-di-montecchio-maggiore/",
      "q": "Consultorio familiare via Giuriolo 11 Montecchio Maggiore"
    },
    {
      "id": "piscina-montecchio",
      "t": "Centro Natatorio di Montecchio Maggiore",
      "e": "🏊",
      "cat": "Acquaticità",
      "addr": "Via Bruschi 2/4, Montecchio Maggiore",
      "tel": "0444 699387",
      "km": 1,
      "desc": "Corsi di acquaticità neonatale: un'esperienza bellissima da vivere insieme in acqua calda (32-34 °C). Chiedi orari e fasce d'età, e prima di iniziare parlane col pediatra.",
      "link": "https://www.nuotoinpiscina.it/piscine-montecchio-maggiore/centro-natatorio-montecchio-maggiore-piscina-basic",
      "q": "Centro Natatorio Montecchio Maggiore via Bruschi"
    },
    {
      "id": "piscine-vicenza",
      "t": "Piscine di Vicenza – Gestanti e neonati",
      "e": "🐳",
      "cat": "Acquaticità",
      "addr": "Vicenza",
      "tel": "",
      "km": 13,
      "desc": "Un'alternativa a Vicenza, con corsi dedicati ai neonati e ai loro genitori.",
      "link": "https://www.piscinedivicenza.it/attivita-in-piscina/gestanti-e-neonati/",
      "q": "Piscine di Vicenza"
    },
    {
      "id": "castelli",
      "t": "Castelli di Giulietta e Romeo",
      "e": "🏰",
      "cat": "Passeggiate",
      "addr": "Via Castelli, Montecchio Maggiore",
      "tel": "",
      "km": 1,
      "desc": "Il simbolo del paese, con una vista bellissima sulla pianura. La strada sale: meglio la fascia o il marsupio. Al tramonto è magico.",
      "link": "",
      "q": "Castelli di Giulietta e Romeo Montecchio Maggiore"
    },
    {
      "id": "parco-querini",
      "t": "Parco Querini",
      "e": "🦆",
      "cat": "Passeggiate",
      "addr": "Viale Rumor, Vicenza",
      "tel": "",
      "km": 13,
      "desc": "Il grande parco di Vicenza, con viali pianeggianti perfetti per il passeggino, alberi secolari e i conigli e le anatre intorno all'isoletta con il tempietto.",
      "link": "",
      "q": "Parco Querini Vicenza"
    },
    {
      "id": "lago-fimon",
      "t": "Lago di Fimon",
      "e": "🌾",
      "cat": "Passeggiate",
      "addr": "Arcugnano",
      "tel": "",
      "km": 20,
      "desc": "Una passeggiata tranquilla in riva al lago, tra canneti e anatre. In parte è su sterrato: ok con un passeggino a ruote grandi, altrimenti usa il marsupio.",
      "link": "",
      "q": "Lago di Fimon Arcugnano"
    },
    {
      "id": "biblioteca-valdagno",
      "t": "Biblioteca civica Villa Valle – Valdagno",
      "e": "📖",
      "cat": "Servizi",
      "addr": "Villa Valle, Valdagno",
      "tel": "",
      "km": 18,
      "desc": "Da ottobre 2026 sono ripartite le letture ad alta voce dei volontari, e c'è anche «Letture Cucù», un ciclo di 3 incontri per bambini da 0 a 36 mesi. Chiedi le date in biblioteca.",
      "link": "https://bibliotecavaldagno.it/",
      "q": "Biblioteca civica Villa Valle Valdagno"
    },
    {
      "id": "famiglie-teatro-verona",
      "t": "Famiglie a Teatro – Fondazione Aida",
      "e": "🎟️",
      "cat": "Cultura",
      "addr": "Teatro Stimate, Teatro Nuovo e Nuovo San Michele, Verona",
      "tel": "",
      "km": 45,
      "desc": "Rassegna di spettacoli per famiglie dal 25 ottobre 2026 al 4 aprile 2027. Sotto i 3 anni si entra gratis. C'è anche una tessera a scalare per tutta la stagione.",
      "link": "https://www.fondazioneaida.it/",
      "q": "Teatro Stimate Verona"
    },
    {
      "id": "piccionaia",
      "t": "La Piccionaia – teatro per famiglie",
      "e": "🎭",
      "cat": "Cultura",
      "addr": "Teatro Astra e altri teatri del Vicentino",
      "town": "Vicenza",
      "tel": "",
      "km": 13,
      "desc": "La compagnia teatrale vicentina che organizza spettacoli per famiglie, alcuni dedicati ai piccolissimi (dai 12-18 mesi). Tieni d'occhio il calendario.",
      "link": "https://www.piccionaia.org/centro-teatrale-piccionaia/calendario/eventi-per-famiglie/",
      "q": "Teatro Astra Vicenza"
    }
  ],
  "hospitals": [
    {
      "t": "Ospedale di Arzignano – Pronto soccorso",
      "q": "Ospedale di Arzignano pronto soccorso",
      "km": 8,
      "town": "Arzignano"
    },
    {
      "t": "Ospedale San Bortolo, Vicenza – Pronto soccorso pediatrico",
      "q": "Ospedale San Bortolo Vicenza pronto soccorso pediatrico",
      "km": 13,
      "town": "Vicenza"
    }
  ],
  "sources": [
    {
      "t": "Comune di Montecchio Maggiore – Eventi",
      "link": "https://www.comune.montecchio-maggiore.vi.it/it/eventi"
    },
    {
      "t": "Biblioteca di Montecchio – eventi",
      "link": "https://www.comune.montecchio-maggiore.vi.it/it/categorie-eventi/66844"
    },
    {
      "t": "VicenzaToday – eventi per bambini",
      "link": "https://www.vicenzatoday.it/eventi/bambini/si/"
    },
    {
      "t": "EasyVi – eventi a Vicenza e provincia",
      "link": "https://easyvi.it/eventi/"
    },
    {
      "t": "La Piccionaia – eventi per famiglie",
      "link": "https://www.piccionaia.org/centro-teatrale-piccionaia/calendario/eventi-per-famiglie/"
    },
    {
      "t": "Comune di Arzignano – eventi",
      "link": "https://www.comune.arzignano.vi.it/home/vivere/eventi.html"
    },
    {
      "t": "Teatro Comunale di Vicenza – calendario",
      "link": "https://www.tcvi.it/en/events/events-calendar/"
    },
    {
      "t": "Fondazione Aida (Verona) – Famiglie a Teatro",
      "link": "https://www.fondazioneaida.it/"
    },
    {
      "t": "Verona – eventi (VisitVerona)",
      "link": "https://www.visitverona.it/it/eventi"
    },
    {
      "t": "Padova Cultura – manifestazioni del mese",
      "link": "https://padovacultura.padovanet.it/it/manifestazioni-questo-mese"
    },
    {
      "t": "Biblioteca di Valdagno",
      "link": "https://bibliotecavaldagno.it/"
    },
    {
      "t": "Nati per Leggere",
      "link": "https://www.natiperleggere.it/"
    },
    {
      "t": "Vicenzareport – eventi in provincia",
      "link": "https://www.vicenzareport.it/provincia/"
    },
    {
      "t": "Fondazione Aida – Auditorium Vivaldi di Cassola",
      "link": "https://www.fondazioneaida.it/auditorium-a-vivaldi-di-cassola/"
    }
  ],
  "towns": {
    "Montecchio Maggiore": [
      45.5049,
      11.4115
    ],
    "Arzignano": [
      45.5206,
      11.334
    ],
    "Valdagno": [
      45.6475,
      11.3017
    ],
    "Vicenza": [
      45.5455,
      11.5354
    ],
    "Verona": [
      45.4384,
      10.9916
    ],
    "Padova": [
      45.4064,
      11.8768
    ],
    "Bassano del Grappa": [
      45.7663,
      11.7344
    ],
    "Asiago": [
      45.8753,
      11.5094
    ],
    "Arcugnano": [
      45.472,
      11.539
    ],
    "Schio": [
      45.7136,
      11.3594
    ],
    "Thiene": [
      45.7085,
      11.4775
    ],
    "Lonigo": [
      45.3866,
      11.3887
    ],
    "Marostica": [
      45.7466,
      11.6559
    ],
    "Sovizzo": [
      45.5267,
      11.4462
    ],
    "Brendola": [
      45.4722,
      11.444
    ],
    "Trissino": [
      45.5616,
      11.3746
    ],
    "Montebello Vicentino": [
      45.4588,
      11.3838
    ],
    "Altavilla Vicentina": [
      45.5126,
      11.4683
    ],
    "Creazzo": [
      45.5317,
      11.4808
    ],
    "Chiampo": [
      45.5449,
      11.281
    ],
    "Recoaro Terme": [
      45.7067,
      11.2245
    ],
    "San Bonifacio": [
      45.3961,
      11.2717
    ],
    "Soave": [
      45.4199,
      11.2464
    ],
    "Bussolengo": [
      45.4723,
      10.8509
    ],
    "Castelfranco Veneto": [
      45.6712,
      11.9268
    ],
    "Cittadella": [
      45.648,
      11.7838
    ],
    "Noventa Vicentina": [
      45.2911,
      11.541
    ],
    "Dueville": [
      45.6375,
      11.548
    ],
    "Camisano Vicentino": [
      45.5225,
      11.7086
    ],
    "Torri di Quartesolo": [
      45.5178,
      11.6201
    ],
    "Isola Vicentina": [
      45.6301,
      11.4458
    ],
    "Cassola": [
      45.74,
      11.787
    ]
  }
});
