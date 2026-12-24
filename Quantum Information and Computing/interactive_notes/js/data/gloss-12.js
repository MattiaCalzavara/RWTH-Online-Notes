/* Voci di glossario aggiunte dal capitolo 12 */
Q.gloss({
 pqc:{t:'Crittografia post-quantistica',en:'post-quantum cryptography (PQC)',d:'Algoritmi classici basati su problemi per cui non si conosce un attacco quantistico efficiente. La sicurezza è una congettura, non una legge fisica.',c:'12'},
 'intercept-resend':{t:'Intercetta e rispedisci',en:'intercept and resend',d:'Eve misura ogni fotone e ne manda a Bob uno nuovo nello stato trovato. Con BB84 lascia almeno il 25% di errori.',c:'12'},
 autenticazione:{t:'Canale autenticato',en:'authenticated channel',d:'Canale su cui tutti possono ascoltare, ma chi riceve può verificare chi ha scritto e che il messaggio non è stato cambiato.',c:'12'},
 'prepara-misura':{t:'Prepara e misura',en:'prepare and measure',d:'Schema QKD in cui Alice sceglie uno stato, lo prepara e lo spedisce, e Bob lo misura. È equivalente a misurare metà di una coppia entangled.',c:'12'},
 'entanglement-breaking':{t:'Canale che rompe l’entanglement',en:'entanglement-breaking channel',d:'Canale che trasforma ogni stato entangled in uno separabile. Equivale a “misura e riprepara”: non se ne può estrarre una chiave.',c:'12'},
 'chiave-grezza':{t:'Chiave grezza',en:'raw key',d:'I simboli correlati che Alice e Bob hanno subito dopo le misure, prima di scartare, correggere e accorciare.',c:'12'},
 parita:{t:'Parità',en:'parity',d:'Somma modulo 2 dei bit di un blocco: 0 se il numero di 1 è pari, 1 se è dispari.',c:'12'},
 hash:{t:'Funzione hash',en:'hash function',d:'Funzione che comprime una stringa lunga in una corta. Nella QKD se ne sceglie una a caso da una famiglia opportuna.',c:'12'},
 componibilita:{t:'Componibilità',en:'composability',d:'La garanzia di sicurezza vale qualunque uso si faccia della chiave: i margini $\\epsilon$ delle varie parti si sommano.',c:'12'}
});
