/* Contenuti della sezione «Strumenti» e delle pagine pratiche:
   «Può mangiarlo?», sonno per età, dentini, casa sicura e liste, scadenze e aiuti, altre guide di cura.
   Indicazioni generali: non sostituiscono il pediatra. */

/* Può mangiarlo? from = da che età (mesi); how = come offrirlo; why = perché (se serve attenzione);
   lim = resta da offrire con attenzione o raramente anche dopo quell'età; id = cibo del diario collegato. */
window.CAN_EAT = [
  // frutta
  { n: "Mela", e: "🍎", from: 6, id: "mela", how: "Cotta a spicchi morbidi oppure cruda grattugiata finemente.", why: "Cruda a pezzi è dura e può andare di traverso: a fette sottili solo più avanti, intorno ai 3-4 anni a pezzi." },
  { n: "Pera", e: "🍐", from: 6, id: "pera", how: "Matura e morbida, a spicchi senza buccia; se è soda, cotta." },
  { n: "Banana", e: "🍌", from: 6, id: "banana", how: "Un pezzo lungo con un po' di buccia come manico, oppure schiacciata." },
  { n: "Uva", e: "🍇", from: 6, id: "uva", how: "Sempre tagliata in quattro per il lungo, senza semi, fino a 5 anni.", why: "Intera è tra i cibi più pericolosi per il soffocamento.", lim: true },
  { n: "Ciliegie", e: "🍒", from: 6, how: "Senza nocciolo e tagliate in quattro.", why: "Tonde e lisce: mai intere sotto i 5 anni.", lim: true },
  { n: "Fragole", e: "🍓", from: 6, id: "fragole", how: "Mature, schiacciate o in quarti per il lungo.", why: "Non sono più da rimandare: se arrossa solo intorno alla bocca, di solito è irritazione da acidità." },
  { n: "Mirtilli", e: "🫐", from: 6, id: "mirtilli", how: "Schiacciati uno a uno con la forchetta.", why: "Interi sono tondi e piccoli.", lim: true },
  { n: "Agrumi (arancia, mandarino)", e: "🍊", from: 6, id: "agrumi", how: "Spicchi pelati a vivo, senza pellicina né semi, a pezzetti." },
  { n: "Kiwi", e: "🥝", from: 6, id: "kiwi", how: "Maturo, a spicchi o schiacciato." },
  { n: "Pesca e albicocca", e: "🍑", from: 6, id: "pesca", how: "Molto mature, senza buccia né nocciolo, a spicchi." },
  { n: "Melone e anguria", e: "🍉", from: 6, id: "melone", how: "Bastoncini morbidi, senza semi." },
  { n: "Mango", e: "🥭", from: 6, id: "mango", how: "Maturo, a listarelle larghe o schiacciato." },
  { n: "Cachi", e: "🟠", from: 6, id: "cachi", how: "La polpa matura al cucchiaio, da sola o con lo yogurt." },
  { n: "Ananas", e: "🍍", from: 8, how: "Maturo, a pezzetti molto piccoli o frullato.", why: "È fibroso e acido: può irritare la bocca." },
  { n: "Avocado", e: "🥑", from: 6, id: "avocado", how: "Schiacciato o a spicchi maturi." },
  { n: "Frutta essiccata (uvetta, albicocche secche)", e: "🍇", from: 12, how: "Ammollata e tritata, in piccole quantità.", why: "Intera è appiccicosa e può andare di traverso; è anche molto zuccherina.", lim: true },
  { n: "Succhi di frutta", e: "🧃", from: 12, how: "Meglio la frutta intera e l'acqua anche dopo l'anno.", why: "Tanti zuccheri e poca fibra: rovinano i dentini e tolgono appetito.", lim: true },
  // verdura
  { n: "Carota", e: "🥕", from: 6, id: "carota", how: "Cotta finché si schiaccia tra le dita, oppure cruda grattugiata finissima.", why: "Mai cruda a bastoncini o a rondelle." },
  { n: "Pomodoro e pomodorini", e: "🍅", from: 6, id: "pomodoro", how: "Senza buccia e semi; i pomodorini sempre in quarti per il lungo.", why: "I pomodorini interi sono pericolosi fino a 5 anni.", lim: true },
  { n: "Broccoli e cavolfiore", e: "🥦", from: 6, id: "broccolo", how: "Cimette cotte morbide: il gambo fa da manico." },
  { n: "Zucchina e zucca", e: "🎃", from: 6, id: "zucca", how: "Cotte a bastoncini o in crema." },
  { n: "Spinaci, bietole e barbabietola", e: "🥬", from: 8, id: "spinaci", how: "Pochi, cotti, mangiati subito e senza la loro acqua di cottura.", why: "Contengono nitrati: non conservarli e non riscaldarli.", lim: true },
  { n: "Insalata cruda", e: "🥗", from: 12, how: "Tritata finissima, dopo l'anno.", why: "Le foglie si attaccano al palato e sono difficili da masticare." },
  { n: "Funghi", e: "🍄", from: 36, how: "Coltivati, ben cotti e tritati, dopo i 3 anni. Quelli raccolti nel bosco solo da grandi (12 anni).", why: "Poco digeribili; per quelli selvatici il rischio di intossicazione è serio." },
  { n: "Patatine fritte", e: "🍟", from: 24, how: "Ogni tanto, dopo i 2 anni. Prima, patate al forno morbide.", why: "Sale, fritto e bordi duri.", lim: true },
  { n: "Olive", e: "🫒", from: 12, how: "Snocciolate, sciacquate e tritate, dopo l'anno.", why: "Sono molto salate e tonde.", lim: true },
  { n: "Aglio e cipolla", e: "🧄", from: 6, how: "Cotti, in piccola quantità, per dare sapore." },
  { n: "Erbe e spezie delicate", e: "🌿", from: 6, how: "Basilico, prezzemolo, rosmarino, cannella, curcuma: un pizzico.", why: "Evita peperoncino e spezie piccanti." },
  // cereali
  { n: "Pane", e: "🍞", from: 6, id: "pane", how: "Leggermente tostato, a bastoncini; meglio se senza sale.", why: "La mollica morbida fa una palla in bocca." },
  { n: "Pasta e pastina", e: "🍝", from: 6, id: "grano", how: "Ben cotta: pastina nel brodo o fusilli da afferrare." },
  { n: "Riso", e: "🍚", from: 6, id: "riso", how: "Crema di riso o riso molto cotto.", why: "Alternalo ad altri cereali: può contenere tracce di arsenico. Le bevande di riso invece no fino ai 5 anni." },
  { n: "Pizza", e: "🍕", from: 12, how: "Un pezzetto di margherita ben cotta, dopo l'anno, ogni tanto.", why: "Impasto e mozzarella filante sono salati e gommosi.", lim: true },
  { n: "Biscotti", e: "🍪", from: 9, how: "Quelli fatti in casa senza zucchero. I «primi biscotti» del negozio spesso ne hanno molto: guarda l'etichetta.", why: "Lo zucchero aggiunto si evita fino ai 2 anni.", lim: true },
  { n: "Popcorn", e: "🍿", from: 48, how: "Dopo i 4-5 anni.", why: "Leggeri e irregolari: si aspirano facilmente." },
  { n: "Cracker e grissini", e: "🥨", from: 12, how: "Pochi e senza sale in superficie, sempre seduto.", why: "Sono salati e si spezzano in frammenti duri.", lim: true },
  { n: "Mais dolce in chicchi", e: "🌽", from: 24, how: "Schiacciato o frullato dopo l'anno; a chicchi dai 2 anni.", why: "I chicchi interi sono piccoli e lisci. La polenta invece va benissimo dai 6 mesi." },
  // proteine
  { n: "Uovo", e: "🥚", from: 6, id: "uovo", how: "Sempre ben cotto, tuorlo e albume: sodo schiacciato o frittatina al forno.", why: "È un allergene: la prima volta poco, a pranzo." },
  { n: "Uovo crudo o poco cotto (tiramisù, maionese)", e: "🍮", from: 60, how: "Dopo i 5 anni.", why: "Rischio salmonella." },
  { n: "Carne", e: "🥩", from: 6, id: "manzo", how: "Ben cotta: frullata, macinata o in polpettine morbide." },
  { n: "Carne cruda (tartare, salsiccia fresca)", e: "🥩", from: 60, how: "No.", why: "Rischio di infezioni serie." },
  { n: "Prosciutto cotto", e: "🍖", from: 12, how: "Dopo l'anno, raramente; meglio carne fresca cotta in casa.", why: "Salato e con conservanti.", lim: true },
  { n: "Prosciutto crudo e salumi", e: "🥓", from: 36, how: "Dopo i 3 anni e di rado.", why: "Molto salati; quelli poco stagionati possono contenere batteri.", lim: true },
  { n: "Würstel e salsicce", e: "🌭", from: 48, how: "Meglio evitarli. Se capita: tagliati per il lungo e poi a pezzetti, mai a rondelle.", why: "La forma a rondella può bloccare le vie aeree." , lim: true },
  { n: "Pesce bianco (merluzzo, platessa, orata)", e: "🐟", from: 6, id: "merluzzo", how: "Cotto a vapore o al forno, controllando le lische con le dita." },
  { n: "Salmone", e: "🍣", from: 6, id: "salmone", how: "Fresco e ben cotto." },
  { n: "Salmone affumicato e sushi", e: "🍣", from: 60, how: "Dopo i 5 anni.", why: "Pesce crudo o affumicato a freddo: rischio di listeria e parassiti, e molto sale." },
  { n: "Tonno in scatola", e: "🥫", from: 12, how: "Al naturale e ben sciacquato, dopo l'anno, non più di una volta a settimana.", why: "Sale e mercurio.", lim: true },
  { n: "Pesce spada, tonno fresco, verdesca", e: "🦈", from: 36, how: "Meglio altri pesci: dopo i 3 anni, e solo ogni tanto.", why: "Sono i pesci con più mercurio.", lim: true },
  { n: "Gamberi e crostacei", e: "🦐", from: 9, id: "crostacei", how: "Ben cotti, sgusciati e tritati, dopo aver sentito il pediatra se c'è familiarità con allergie.", why: "Allergene; interi sono gommosi." },
  { n: "Cozze e vongole", e: "🦪", from: 12, id: "molluschi", how: "Molto ben cotte e tritate, dopo l'anno.", why: "Crude mai: rischio di infezioni." },
  { n: "Lenticchie, ceci, fagioli", e: "🫘", from: 6, id: "lenticchie", how: "Decorticati o passati; ceci e fagioli interi sempre schiacciati." },
  { n: "Tofu", e: "⬜", from: 6, id: "tofu", how: "Morbido, schiacciato o a bastoncini.", why: "La soia è un allergene: introducila da sola." },
  // latte e formaggi
  { n: "Yogurt bianco intero", e: "🥛", from: 6, id: "yogurt", how: "Senza zucchero: dolcificalo con la frutta." },
  { n: "Yogurt alla frutta o «per bambini»", e: "🍧", from: 24, how: "Leggi l'etichetta: spesso ha zucchero aggiunto.", why: "Meglio yogurt bianco con frutta fresca.", lim: true },
  { n: "Latte vaccino come bevanda", e: "🥛", from: 12, how: "Intero, 200-400 ml al giorno in tutto. Prima, solo piccole quantità nelle ricette.", why: "Povero di ferro: sotto l'anno non sostituisce il latte materno o la formula." },
  { n: "Bevande vegetali (avena, soia, mandorla)", e: "🥤", from: 12, how: "Non sostituiscono il latte: parlane con il pediatra. Quelle di riso no fino ai 5 anni.", why: "Poche proteine e calorie; il riso può contenere arsenico.", lim: true },
  { n: "Ricotta e mozzarella", e: "🧀", from: 6, id: "ricotta", how: "Fresche, da latte pastorizzato; la mozzarella a pezzetti piccoli." },
  { n: "Parmigiano o grana", e: "🧀", from: 6, id: "parmigiano", how: "Un cucchiaino grattugiato nella pappa.", why: "È saporito ma salato: poco." },
  { n: "Gorgonzola, brie, formaggi a latte crudo", e: "🧀", from: 60, how: "Dopo i 5 anni quelli a latte crudo; gli altri molli e con muffe solo ben cotti.", why: "Rischio di listeria ed Escherichia coli." },
  { n: "Burro", e: "🧈", from: 6, id: "burro", how: "Un pezzetto ogni tanto; di solito meglio l'olio extravergine a crudo." },
  // dolci, bevande, altro
  { n: "Miele", e: "🍯", from: 12, how: "Mai prima dell'anno, nemmeno sul ciuccio o cotto nei dolci.", why: "Rischio di botulismo del lattante, raro ma molto grave." },
  { n: "Zucchero e dolci", e: "🍰", from: 24, how: "Il più tardi possibile: l'ideale è dopo i 2 anni, poco.", why: "Carie e abitudine al gusto dolce.", lim: true },
  { n: "Cioccolato", e: "🍫", from: 24, how: "Dopo i 2 anni, poco; cacao amaro nelle ricette dopo l'anno.", why: "Zucchero e sostanze eccitanti.", lim: true },
  { n: "Gelato", e: "🍨", from: 24, how: "Dopo i 2 anni. Prima: ghiacciolo di frutta frullata o banana congelata e frullata.", why: "Zucchero e, se artigianale, uova: chiedi che siano pastorizzate.", lim: true },
  { n: "Sale e dado", e: "🧂", from: 12, how: "Nessuna aggiunta nel primo anno; poi pochissimo e iodato.", why: "I reni sono immaturi e si abitua al gusto salato.", lim: true },
  { n: "Frutta secca intera (noci, mandorle, arachidi)", e: "🥜", from: 60, how: "Intera o a pezzi dopo i 5 anni. Prima, dai 6 mesi, in crema liscia o farina.", why: "Tra le prime cause di soffocamento." },
  { n: "Crema di arachidi o di mandorle", e: "🥜", from: 6, id: "arachidi", how: "100%, un cucchiaino sciolto nella pappa o nello yogurt.", why: "Allergene da introdurre presto; mai densa da sola sul cucchiaio." },
  { n: "Hummus e tahina", e: "🧆", from: 6, id: "sesamo", how: "Fatto in casa senza sale, sottile sul pane o nella pappa.", why: "Il sesamo è un allergene." },
  { n: "Omogeneizzati", e: "🫙", from: 6, how: "Vanno bene quando serve: scegli quelli senza sale né zucchero.", why: "Non abituarlo solo a consistenze lisce." },
  { n: "Acqua", e: "💧", from: 6, how: "Dal bicchiere, durante i pasti: del rubinetto o minerale a basso contenuto di sodio." },
  { n: "Tè, camomilla e tisane", e: "🍵", from: 36, how: "Il tè dopo i 3 anni e deteinato; le tisane solo se le consiglia il pediatra (finocchio non sotto i 4 anni).", why: "La teina riduce l'assorbimento del ferro.", lim: true },
  { n: "Caffè, cola, bibite, alcol", e: "🥤", from: 144, how: "No.", why: "Caffeina, zuccheri; l'alcol mai, nemmeno nei dolci o «un goccio»." },
  { n: "Caramelle dure e gomme", e: "🍬", from: 60, how: "Dopo i 5 anni.", why: "Rischio di soffocamento." },
  { n: "Aceto e limone", e: "🍋", from: 8, how: "Qualche goccia per condire." },
  { n: "Fritti", e: "🍤", from: 24, how: "Ogni tanto dopo i 2 anni; prima, la stessa ricetta al forno.", lim: true }
];

/* Sonno per età. need = ore consigliate nelle 24 ore (AASM, riposini compresi; sotto i 4 mesi NSF);
   wake = ore di veglia abituali tra un sonno e l'altro (regola pratica, non una norma medica); naps = riposini abituali. */
window.SLEEP_AGE = [
  { min: 0, max: 3, need: [14, 17], wake: [0.75, 1.5], naps: "4-6" },
  { min: 3, max: 4, need: [14, 17], wake: [1.25, 2], naps: "4" },
  { min: 4, max: 6, need: [12, 16], wake: [1.75, 2.5], naps: "3-4" },
  { min: 6, max: 7, need: [12, 16], wake: [2, 3], naps: "3" },
  { min: 7, max: 9, need: [12, 16], wake: [2.5, 3.5], naps: "2-3" },
  { min: 9, max: 12, need: [12, 16], wake: [3, 4], naps: "2" },
  { min: 12, max: 18, need: [11, 14], wake: [3.5, 5], naps: "1-2" },
  { min: 18, max: 36, need: [11, 14], wake: [5, 6], naps: "1" }
];

/* Dentini da latte: x = posizione nell'arcata (1 = incisivo centrale … 5 = secondo molare), età indicative in mesi */
window.TEETH = [
  { p: 1, up: [8, 12], low: [6, 10], n: "Incisivo centrale" },
  { p: 2, up: [9, 13], low: [10, 16], n: "Incisivo laterale" },
  { p: 4, up: [13, 19], low: [14, 18], n: "Primo molare" },
  { p: 3, up: [16, 22], low: [17, 23], n: "Canino" },
  { p: 5, up: [25, 33], low: [23, 31], n: "Secondo molare" }
];
window.TEETH_TIPS = [
  "Dal primo dentino: spazzolino morbido due volte al giorno, con una traccia di dentifricio al fluoro (1000 ppm) grande come un chicco di riso.",
  "Gengive doloranti: massaggio con il dito pulito o anello da dentizione freddo di frigo, mai di freezer.",
  "Niente gel anestetici, niente collanine d'ambra: rischio di intossicazione e di soffocamento.",
  "Niente biberon di latte o bevande dolci nel lettino, una volta lavati i denti la sera.",
  "I dentini possono dare fastidio e più saliva, ma non provocano febbre alta né diarrea: in quei casi senti il pediatra.",
  "Prima visita dal dentista: entro i 12 mesi o ai primi dentini, secondo le società di odontoiatria pediatrica; se a 13-14 mesi non è spuntato niente, parlane con il pediatra."
];

/* Liste da spuntare: casa sicura e borse pronte. Le chiavi (id) non vanno cambiate: servono a ricordare le spunte. */
window.CHECKLISTS = [
  { id: "casa", e: "🏠", t: "Casa sicura", sub: "Prima che gattoni e si alzi in piedi", groups: [
    { t: "Soggiorno e tutta la casa", items: [
      ["prese", "Copriprese o prese con otturatore, cavi raccolti e fuori portata"],
      ["mobili", "Librerie, cassettiere e televisore fissati al muro"],
      ["spigoli", "Paraspigoli su tavolini e mobili bassi"],
      ["scale", "Cancelletti in cima (fissato al muro) e in fondo alle scale"],
      ["finestre", "Blocchi a finestre e porte-finestre; niente mobili sotto le finestre"],
      ["corde", "Cordini di tende e veneziane raccolti in alto"],
      ["piccoli", "A terra niente oggetti piccoli: se passa dentro un rotolo di carta igienica, è troppo piccolo"],
      ["pile", "Pile a bottone e calamite sotto chiave (telecomandi e giochi con vano a vite)"],
      ["piante", "Piante tossiche via (stella di Natale, oleandro, ficus, dieffenbachia)"],
      ["fumo", "Rilevatore di fumo e, con caldaia o stufa in casa, di monossido di carbonio"]
    ] },
    { t: "Cucina", items: [
      ["detersivi", "Detersivi in alto o in un mobile con blocco, sempre nella confezione originale; pastiglie e capsule comprese"],
      ["fornelli", "Manici delle pentole verso l'interno, si cucina sui fuochi dietro"],
      ["forno", "Vetro del forno: tienilo lontano quando è acceso"],
      ["coltelli", "Blocca-cassetti per coltelli, sacchetti e pellicola"],
      ["caldo", "Mai bevande calde con il bimbo in braccio; niente tovaglie che si possono tirare"],
      ["seggiolone", "Seggiolone stabile, con cinture allacciate e lontano da tavolo e muri"]
    ] },
    { t: "Bagno", items: [
      ["bagnetto", "Mai da solo nell'acqua, nemmeno un attimo e nemmeno nel seggiolino da bagno"],
      ["acqua", "Acqua del bagnetto a 36-37 °C, scaldabagno sotto i 50 °C"],
      ["farmaci", "Medicine e cosmetici in un armadietto chiuso e in alto (anche quelli nelle borse dei nonni)"],
      ["wc", "Coperchio del water chiuso, secchi e vaschette sempre vuoti"]
    ] },
    { t: "Cameretta", items: [
      ["rete", "Rete del lettino al livello più basso"],
      ["lettino", "Lettino vuoto: niente cuscini, paracolpi, peluche o coperte"],
      ["fasciatoio", "Sul fasciatoio sempre una mano su di lui, meglio cambiarlo a terra se si gira"],
      ["schiena", "A nanna sempre a pancia in su, in camera con voi, circa 18-20 °C"]
    ] },
    { t: "Auto e fuori", items: [
      ["auto", "Seggiolino contromarcia (almeno fino a 15 mesi) e dispositivo antiabbandono"],
      ["airbag", "Airbag del passeggero spento se il seggiolino è davanti contromarcia"],
      ["balcone", "Balcone: niente vasi o sedie su cui salire, ringhiera senza passaggi"],
      ["giardino", "Vasche, laghetti e piscinette svuotati o recintati"]
    ] }
  ] },
  { id: "uscita", e: "👜", t: "Borsa per uscire", sub: "Mezza giornata fuori", groups: [
    { t: "Da mettere in borsa", items: [
      ["pannolini", "Pannolini (uno ogni 2-3 ore più due di scorta)"], ["salviette", "Salviette e crema per il cambio"], ["telo", "Telino per il cambio e sacchetti"],
      ["cambio", "Un cambio completo"], ["bavaglino", "Bavaglino e cucchiaino"], ["pappa", "Pappa in contenitore termico o frutta, acqua e bicchierino"],
      ["latte", "Se usa la formula: acqua calda nel thermos e dosi di polvere già pronte"], ["ciuccio", "Ciuccio con catenella o doudou"], ["gioco", "Un gioco o un libretto"], ["giacca", "Uno strato in più o cappellino, secondo la stagione"]
    ] }
  ] },
  { id: "weekend", e: "🧳", t: "Weekend fuori", sub: "Una o due notti", groups: [
    { t: "Per dormire", items: [["lettino", "Lettino da viaggio o conferma della culla in struttura"], ["sacco", "Sacco nanna e lenzuolino di casa"], ["luce", "Lucina e, se lo usate, il rumore bianco"], ["pigiami", "Due pigiami"]] },
    { t: "Per mangiare", items: [["seggiolone", "Seggiolone da viaggio o alzasedia con cinture"], ["pappe", "Pappe pronte in borsa frigo, formula, biberon e detersivo"], ["stoviglie", "Piattino, cucchiaino, bicchierino, bavaglini"]] },
    { t: "Salute e documenti", items: [["termometro", "Termometro, fisiologica e aspiratore nasale"], ["farmaci", "Farmaci indicati dal pediatra con il dosatore"], ["tessera", "Tessera sanitaria e libretto pediatrico"], ["documento", "Documento d'identità del bimbo (serve anche per viaggiare in Italia in aereo e per l'estero)"], ["numeri", "Numero del pediatra e della guardia medica del posto"]] },
    { t: "Vestiti e varie", items: [["vestiti", "Un cambio al giorno più due di scorta"], ["pannolini", "Pannolini, salviette, crema"], ["passeggino", "Passeggino con parapioggia o marsupio"], ["seggiolino", "Seggiolino auto"], ["sole", "D'estate: cappellino, crema solare 50+ (dopo i 6 mesi), ombra"]] }
  ] },
  { id: "nido", e: "🎒", t: "Inizio del nido", sub: "Ambientamento e primo giorno", groups: [
    { t: "Prima di iniziare", items: [["moduli", "Moduli, deleghe per il ritiro e contatti di emergenza"], ["vaccini", "Situazione delle vaccinazioni in regola"], ["allergie", "Allergie o diete speciali con il certificato"], ["cibi", "Elenco dei cibi già provati (lo trovi nella «Scheda per chi lo tiene»)"], ["ferie", "Due settimane flessibili per l'ambientamento"]] },
    { t: "Da portare (con il nome)", items: [["cambi", "Due o tre cambi completi"], ["scarpe", "Calze antiscivolo o pantofoline"], ["bavaglini", "Bavaglini"], ["sacco", "Sacco nanna o lenzuolino"], ["pannolini", "Pannolini e crema, se richiesti"], ["doudou", "Ciuccio e oggetto preferito, possibilmente doppio"], ["foto", "Una foto della famiglia"]] }
  ] },
  { id: "farmacia", e: "🩹", t: "Armadietto dei medicinali", sub: "Quello che è utile avere in casa", groups: [
    { t: "Sempre in casa", items: [["termometro", "Termometro digitale"], ["fisio", "Fisiologica in fialette e siringa senza ago"], ["paracetamolo", "Paracetamolo nella forma indicata dal pediatra, con la dose per il peso attuale scritta sopra"], ["reidratante", "Soluzione reidratante orale (per vomito e diarrea)"], ["garze", "Garze sterili, cerotti, disinfettante senza alcol"], ["pasta", "Pasta all'ossido di zinco"], ["scadenze", "Controllo delle scadenze (due volte all'anno)"], ["numeri", "118 e Centro Antiveleni scritti sul frigo"]] }
  ] }
];

/* Scadenze e aiuti per le famiglie. due(oggi) è calcolata nell'app dai campi: every = [mese, giorno] ogni anno;
   age = [da, a] mesi del bimbo in cui ha senso mostrarla. */
window.AIDS = [
  { id: "isee", e: "🧮", t: "Rinnova l'ISEE", every: [1, 31], show: [12, 6], age: [0, 216], link: "https://www.inps.it", site: "inps.it",
    d: "L'ISEE scade ogni anno il 31 dicembre. Da gennaio si presenta la nuova DSU, gratis sul sito INPS (anche precompilata) o al CAF.",
    more: ["Presentata entro fine febbraio, l'assegno unico resta corretto già da marzo.", "Presentata entro il 30 giugno, gli arretrati da marzo di solito vengono recuperati.", "Senza ISEE aggiornato da marzo si riceve l'importo minimo."] },
  { id: "auu", e: "👶", t: "Assegno unico", age: [0, 252], link: "https://www.inps.it", site: "inps.it",
    d: "Spetta per ogni figlio, dal 7° mese di gravidanza ai 21 anni. La domanda si fa una volta sola; ogni anno va aggiornato l'ISEE.",
    more: ["Per i bimbi sotto l'anno l'importo è maggiorato: al primo compleanno può scendere, è normale.", "Comunica all'INPS i cambiamenti: nuovo figlio, separazione, cambio di IBAN."] },
  { id: "nido", e: "🎒", t: "Bonus asilo nido", age: [0, 36], link: "https://www.inps.it", site: "inps.it",
    d: "Contributo INPS per la retta del nido (o per l'assistenza a casa in caso di malattia cronica) fino ai 3 anni.",
    more: ["L'importo dipende dall'ISEE minorenni: per i nati dal 2024 fino a circa 3.600 € all'anno con ISEE sotto i 40.000 €.", "Conserva fatture e ricevute di pagamento: vanno caricate sul sito.", "Le regole cambiano spesso: controlla importi e date sulla pagina INPS prima di fare domanda."] },
  { id: "iscr-nido", e: "📝", t: "Iscrizioni al nido", every: [2, 1], show: [1, 5], age: [0, 32], link: "", site: "il sito del vostro Comune",
    d: "I bandi dei nidi comunali e convenzionati per settembre escono di solito tra gennaio e maggio: ogni Comune ha le sue date.",
    more: ["Chiedi di open day, graduatoria, retta, orari e periodo di ambientamento.", "Molti nidi privati accettano pre-iscrizioni tutto l'anno."] },
  { id: "congedo", e: "🧑‍🍼", t: "Congedo parentale", age: [0, 168], link: "https://www.inps.it", site: "inps.it",
    d: "Dopo la maternità e la paternità obbligatorie, i genitori dipendenti possono assentarsi dal lavoro, anche a ore, fino ai 14 anni del figlio.",
    more: ["Tre mesi in tutto per la coppia sono pagati all'80% se usati entro i 6 anni; gli altri mesi indennizzati al 30%.", "Avvisa il datore di lavoro (di solito almeno 5 giorni prima) e fai la domanda INPS prima dell'inizio.", "Riposi per allattamento: fino al primo compleanno, 2 ore al giorno (1 se l'orario è sotto le 6 ore); anche per il papà, in certi casi."] },
  { id: "malattia", e: "🤒", t: "Malattia del bimbo", age: [0, 96], link: "https://www.inps.it", site: "inps.it",
    d: "Fino ai 3 anni i genitori dipendenti, uno alla volta, possono assentarsi per tutta la durata della malattia, con il certificato inviato dal pediatra.",
    more: ["Di solito sono permessi non retribuiti: controlla il tuo contratto, alcuni prevedono giorni pagati."] },
  { id: "spese", e: "🧾", t: "Spese da detrarre", every: [5, 15], show: [3, 9], age: [0, 216], link: "https://www.agenziaentrate.gov.it", site: "agenziaentrate.gov.it",
    d: "Nella dichiarazione dei redditi: visite, farmaci (con lo scontrino parlante a nome del bimbo) e retta del nido, se non coperta dal bonus.",
    more: ["Paga con carta o bonifico: per quasi tutte le visite private serve un pagamento tracciabile.", "Tieni gli scontrini in una busta divisa per anno."] },
  { id: "docs", e: "🪪", t: "Documenti del bimbo", age: [0, 60], link: "", site: "il vostro Comune",
    d: "Carta d'identità elettronica anche per i neonati: si prenota in Comune. Sotto i 3 anni vale 3 anni.",
    more: ["Per l'estero serve il consenso di entrambi i genitori.", "La tessera sanitaria vale anche come tessera europea di assicurazione malattia (guarda il retro)."] },
  { id: "babysitter", e: "🧸", t: "Baby-sitter in regola", age: [0, 144], link: "https://www.inps.it", site: "inps.it",
    d: "Per poche ore si può usare il Libretto Famiglia; per un impegno regolare serve un contratto di lavoro domestico.",
    more: ["Una parte dei contributi versati si può dedurre dalle tasse.", "Prepara la «Scheda per chi lo tiene»: la trovi negli Strumenti."] }
];

/* Altre guide di cura (si aggiungono a CARE_GUIDES) */
window.CARE_GUIDES = (window.CARE_GUIDES || []).concat([
  {
    id: "tosse-respiro", e: "🫁", t: "Raffreddore, tosse e respiro", sub: "Cosa fare e quando preoccuparsi", q: "bronchiolite segnali di allarme pediatra", videos: [],
    html: `
<h3>Cosa fare a casa</h3>
<ul>
<li>Lavaggi nasali prima delle poppate, dei pasti e della nanna.</li>
<li>Latte e acqua poco e spesso: con il naso chiuso si stanca prima.</li>
<li>Stanza arieggiata, non troppo calda, senza fumo.</li>
<li>Niente sciroppi per la tosse, spray decongestionanti o balsami al mentolo e canfora sotto i 2 anni, se non li indica il pediatra. Niente miele sotto l'anno.</li>
</ul>
<h3>Senti il pediatra in giornata se</h3>
<ul>
<li>Respira più in fretta del solito o con un fischio.</li>
<li>Mangia o beve meno della metà del solito, o bagna pochi pannolini.</li>
<li>La febbre dura più di 2-3 giorni, o la tosse peggiora invece di migliorare.</li>
<li>Ha meno di 3 mesi, è nato prematuro o ha una malattia di cuore o polmoni.</li>
</ul>
<h3>Chiama il 118 se</h3>
<ul>
<li>Fa molta fatica: la pelle rientra tra le costole o sopra lo sterno, le narici si allargano, geme a ogni respiro.</li>
<li>Ha labbra o lingua bluastre, fa pause nel respiro, è molto sonnolento o «molle».</li>
</ul>
<p><b>Come contare i respiri:</b> quando dorme o è tranquillo, conta quante volte si alza la pancia in un minuto intero. Tra i 2 e i 12 mesi 50 o più respiri al minuto sono troppi: chiama il pediatra. Sotto i 2 mesi la soglia è 60.</p>`
  },
  {
    id: "vomito-diarrea", e: "🤢", t: "Vomito e diarrea", sub: "Bere poco e spesso, segnali di disidratazione", q: "gastroenterite bambino soluzione reidratante pediatra", videos: [],
    html: `
<h3>Cosa fare a casa</h3>
<ul>
<li>L'importante è <b>bere</b>: continua con il latte materno o la formula (non diluita), in quantità piccole e frequenti.</li>
<li>Aggiungi una <b>soluzione reidratante orale</b> della farmacia: un cucchiaino ogni 2-5 minuti, fredda di frigo. Non prepararla in casa e non sostituirla con succhi, tè o bibite.</li>
<li>Se ha già iniziato lo svezzamento e ha fame, può mangiare quello che mangia di solito: non serve una dieta «in bianco».</li>
<li>Niente farmaci contro vomito o diarrea se non li prescrive il pediatra. Lavatevi spesso le mani.</li>
</ul>
<h3>Chiama il pediatra se</h3>
<ul>
<li>Ha meno di 6 mesi, oppure vomita tutto quello che beve per più di qualche ora.</li>
<li>Fa più di 6-8 scariche al giorno, o la diarrea dura più di qualche giorno.</li>
<li>C'è febbre alta, o sangue o muco nelle feci.</li>
</ul>
<h3>Vai in pronto soccorso se</h3>
<ul>
<li>Segni di disidratazione: nessun pannolino bagnato da 6-8 ore, pianto senza lacrime, bocca asciutta, occhi infossati, fontanella incavata.</li>
<li>È molto sonnolento o difficile da svegliare.</li>
<li>Vomito verde o con sangue, pancia gonfia e dura, pianto a crisi con pallore.</li>
</ul>`
  },
  {
    id: "stitichezza", e: "🚽", t: "Stitichezza", sub: "Con le prime pappe è frequente", q: "stitichezza svezzamento pediatra", videos: [],
    html: `
<p>Con lo svezzamento le feci cambiano: più dure, di colore e odore diversi. Anche un giorno o due senza farla può essere normale, se quando la fa è morbida.</p>
<ul>
<li>Offri <b>acqua</b> a ogni pasto.</li>
<li>Frutta che aiuta: <b>pera, prugna, kiwi, albicocca</b>. Ce ne sono diverse ricette in Pappa.</li>
<li>Alterna la crema di riso con mais e tapioca, avena, multicereali; aggiungi verdure e olio a crudo.</li>
<li>Massaggio della pancia in senso orario e «bicicletta» con le gambine.</li>
</ul>
<p><b>Senti il pediatra</b> se le feci sono dure come palline e piange per farle, se c'è sangue, se la pancia è gonfia o se vomita. Niente supposte, microclismi o «sondini» senza averne parlato.</p>`
  },
  {
    id: "nido-inserimento", e: "🎒", t: "Iniziare il nido", sub: "Ambientamento, saluti e primi malanni", q: "ambientamento asilo nido consigli pedagogista", videos: [],
    html: `
<h3>Prima</h3>
<ul>
<li>Visitate insieme il nido e parlatene in modo semplice, anche se è piccolo.</li>
<li>Abituatelo a brevi momenti con altre persone di fiducia.</li>
<li>Avvicinate un po' alla volta gli orari di pappa e nanna a quelli del nido.</li>
</ul>
<h3>Durante l'ambientamento</h3>
<ul>
<li>Un saluto <b>breve, sereno e sempre uguale</b>. Mai sparire di nascosto: aumenta la paura.</li>
<li>Piangere al distacco è normale, soprattutto tra gli 8 e i 12 mesi. Conta come sta dopo: chiedilo alle educatrici.</li>
<li>Un oggetto di casa lo aiuta a consolarsi.</li>
<li>Al ritorno può essere stanco e appiccicoso: tempo insieme e serata tranquilla.</li>
</ul>
<h3>I primi malanni</h3>
<p>Nel primo anno di nido sono normali tanti raffreddori, anche uno o due al mese: il sistema immunitario si allena. Con febbre, vomito, diarrea o congiuntivite resta a casa, secondo il regolamento.</p>`
  },
  {
    id: "viaggio", e: "🚗", t: "Viaggiare con lui", sub: "Auto, treno e aereo", q: "viaggiare con un neonato consigli pediatra", videos: [],
    html: `
<ul>
<li><b>Auto:</b> seggiolino contromarcia, pausa almeno ogni 2 ore, mai con il giubbotto pesante sotto le cinture. Non lasciarlo mai solo in macchina, nemmeno per un minuto.</li>
<li><b>Aereo:</b> al decollo e all'atterraggio fallo poppare o succhiare il ciuccio, aiuta le orecchie. Per il latte e le pappe di solito vale un'eccezione ai limiti sui liquidi: chiedi alla compagnia.</li>
<li><b>Pappe:</b> in borsa frigo con i ghiaccini e mangiate in giornata; scaldale una volta sola.</li>
<li><b>Sole:</b> sempre all'ombra, cappellino e vestiti leggeri, mai fuori tra le 11 e le 17 d'estate. Crema solare 50+ dopo i 6 mesi sulle parti scoperte.</li>
<li><b>Montagna:</b> sali piano e con pause; sotto l'anno meglio non dormire sopra i 2000 metri circa senza averne parlato con il pediatra.</li>
<li><b>Nanna:</b> porta il sacco nanna e i suoi rituali: aiutano più del lettino perfetto.</li>
</ul>
<p>In <a href="#/strumenti/liste">Liste pronte</a> trovi la borsa per uscire e la valigia del weekend da spuntare.</p>`
  }
]);
