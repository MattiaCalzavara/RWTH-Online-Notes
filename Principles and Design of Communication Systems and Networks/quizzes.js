(() => {
  const { mount, choice, fill, numeric, order } = window.studyQuizzes;

  const chapter = (slug, title) => ({
    title,
    href: new URL(`chapters/${slug}.html`, document.currentScript.src).href,
  });

  mount("principles-design-cn", [
    ["00-kit", [
      numeric("decibel", "Quanti dBm corrispondono a 100 mW?",
        20, "Il rapporto rispetto a 1 mW vale 100. Dieci volte il logaritmo in base 10 di 100 dà 20.")
    ], chapter("00-kit", "00 · Kit di sopravvivenza")],
    ["01-intro", [
      order("catena", "Ordina le operazioni del singolo collegamento, dal messaggio al ricevitore.", [
        "Associare i bit codificati ai simboli",
        "Ricostruire i bit informativi",
        "Aggiungere ridondanza al messaggio",
        "Rivelare i simboli ricevuti"
      ], [2, 0, 3, 1], "Il trasmettitore codifica e modula. Il ricevitore stima i simboli e poi decodifica."),
      fill("strati", "Quale protocollo dello strato di rete consente l’inoltro tra reti?", ["IP", "Internet Protocol"],
        "IP fornisce l’indirizzamento di rete e permette di instradare i pacchetti tra collegamenti diversi."),
      choice("qos", "In una chiamata arrivano tutti i pacchetti, ma con ritardi che cambiano da uno all’altro. Quale metrica descrive la variazione?", [
        "BER", "Jitter", "Efficienza energetica"
      ], 1, "Il jitter misura la variazione del ritardo. La perdita è invece la quota di pacchetti mancanti."),
      numeric("shannon", "Un canale AWGN ha banda 2 MHz e SNR 0 dB. Quanto vale la capacità in Mbit/s?",
        2, "0 dB equivale a un rapporto lineare di 1. La capacità è 2 × log₂(2) = 2 Mbit/s."),
      numeric("efficienza", "Un sistema trasporta 18 Mbit/s su 6 MHz. Qual è l’efficienza spettrale in bit/s/Hz?",
        3, "Si divide il tasso per la banda. I fattori 10⁶ si semplificano e rimane 18/6.")
    ], chapter("01-intro", "01 · Il quadro generale")],
    ["02-link-budget", [
      numeric("sensibilita", "La sensibilità è −100 dBm. Di quanti dB aumenta se il bit rate quadruplica e gli altri parametri restano fissi?",
        6.02, "Il termine del bit rate cresce di 10 log₁₀(4), circa 6,02 dB.", 0.08),
      choice("friis", "In spazio libero e con guadagni e frequenza fissi, cosa succede alla potenza ricevuta se la distanza raddoppia?", [
        "Diventa la metà", "Diventa un quarto", "Resta uguale"
      ], 1, "La potenza ricevuta varia come 1/d². Un quarto corrisponde a circa 6 dB in meno."),
      numeric("margine", "La potenza ricevuta stimata è −86 dBm e la sensibilità è −92 dBm. Qual è il margine in dB?",
        6, "Si sottrae la sensibilità alla potenza ricevuta. −86 − (−92) = 6 dB."),
      choice("fading", "Due cammini ricevuti hanno la stessa ampiezza e fase opposta. Quale effetto illustrano?", [
        "Sovrapposizione distruttiva da multipath", "Aumento della cifra di rumore", "Sola perdita di spazio libero"
      ], 0, "Le ampiezze complesse si sommano. Con moduli uguali e fasi opposte la somma è zero.")
    ], chapter("02-link-budget", "02 · Link budget")],
    ["03-codifica", [
      choice("parita", "Quali errori sono sempre rilevati da un singolo bit di parità?", [
        "Qualunque coppia di inversioni", "Gli errori con un numero dispari di inversioni", "Qualunque errore sul frame"
      ], 1, "Ogni inversione cambia la parità. Un numero pari di inversioni lascia la parità invariata."),
      fill("crc", "Con messaggio 1101 e divisore 1011, quali tre bit si accodano ai dati?", ["001"],
        "La divisione XOR di 1101000 per 1011 lascia resto 001 su tre bit."),
      numeric("distanza-hamming", "Con distanza minima 5, quante inversioni per parola si possono correggere con garanzia?",
        2, "Le sfere di raggio ⌊(5 − 1)/2⌋ = 2 sono disgiunte."),
      numeric("sindrome", "Nel codice con colonne numerate da 1 a 7 si riceve la sindrome 110₂. Quale posizione va invertita se c’è un solo errore?",
        6, "La sindrome è la colonna associata al bit errato. 110₂ rappresenta 6."),
      choice("fec-arq", "Come aiuta un interleaver quando il canale genera una raffica di errori?", [
        "Aumenta il numero di bit di controllo per parola",
        "Distribuisce le inversioni su più parole dopo la permutazione inversa",
        "Chiede di ritrasmettere solo l’ultimo bit"
      ], 1, "La permutazione separa nel tempo bit della stessa parola. Dopo averla invertita, una raffica colpisce meno bit per parola.")
    ], chapter("03-codifica", "03 · Codifica di canale")],
    ["04-modulazione", [
      choice("inviluppo", "Nella convenzione u = I + jQ, quale ramo contribuisce con il seno negativo al segnale reale?", [
        "I", "Q", "Nessuno dei due"
      ], 1, "Il prodotto jQ · j sin(2πfct) contribuisce alla parte reale con −Q sin(2πfct)."),
      numeric("costellazioni", "Quanti bit lordi porta un simbolo di 64-QAM?",
        6, "Ci sono 64 = 2⁶ possibilità. Occorrono sei bit per identificare un simbolo."),
      numeric("nyquist", "Il tasso simbolico è 2 Msym/s e il roll-off 0,25. Quanto vale la larghezza della banda RF positiva in MHz?",
        2.5, "La larghezza della banda è (1 + α)/T. Con α = 0,25 si ottiene 2 × 1,25 = 2,5 MHz."),
      fill("canale-accesso", "Qual è la sigla dell’accesso multiplo che separa gli utenti in slot temporali?", ["TDMA"],
        "TDMA assegna slot temporali. FDMA separa gli utenti in frequenza."),
      choice("rivelazione", "Quale punto sceglie il rivelatore a distanza minima, se il guadagno di canale è noto?", [
        "Il punto nominale con energia maggiore",
        "Il punto previsto dopo il canale più vicino al campione",
        "Il punto nominale più lontano dal rumore medio"
      ], 1, "Il confronto avviene tra il campione z e le previsioni h·a. Si minimizza |z − h·a|²."),
      order("sincronizzazione", "Ordina le operazioni di un ricevitore digitale con conversione I/Q e ADC.", [
        "Decidere il simbolo",
        "Convertire in banda base e campionare con l’ADC",
        "Recuperare i bit con il demapper",
        "Compensare la portante e stimare il campione al tempo simbolico"
      ], [1, 3, 0, 2], "Dai campioni ADC si ricavano campioni sincronizzati. Il rivelatore sceglie il simbolo e il demapper restituisce i bit.")
    ], chapter("04-modulazione", "04 · Modulazione e ricezione")]
  ]);
})();
