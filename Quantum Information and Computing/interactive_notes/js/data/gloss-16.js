/* Voci di glossario aggiunte dal capitolo 16 */
Q.gloss({
 nand:{t:'NAND',en:'NOT AND',d:'Porta che dà 0 solo se i due ingressi valgono entrambi 1. In aritmetica $1-ab$. Insieme a COPY basta per costruire qualunque circuito classico.',c:'16'},
 xor:{t:'XOR',en:'exclusive OR',d:'Porta che dà 1 se i due bit sono diversi: $a\\oplus b$, la somma in binario senza riporto.',c:'16'},
 mintermine:{t:'Mintermine',en:'minterm',d:'Funzione che vale 1 per un solo ingresso e 0 per tutti gli altri. Ogni funzione booleana è un OR di mintermini.',c:'16'},
 landauer:{t:'Principio di Landauer',en:'Landauer’s principle',d:'Cancellare un bit cede all’ambiente almeno $k_BT\\ln2$ di calore, circa $3\\cdot10^{-21}$ J a temperatura ambiente.',c:'16'},
 fredkin:{t:'Porta di Fredkin',en:'Fredkin gate, controlled-SWAP',d:'Scambia due bit se un terzo, il controllo, vale 1. È reversibile e non cambia il numero di 1.',c:'16'},
 np:{t:'Classe NP',en:'nondeterministic polynomial time',d:'Problemi in cui una risposta “sì” ha una prova che si controlla in tempo polinomiale. Contiene P. Non vuol dire “non polinomiale”.',c:'16'},
 bqp:{t:'Classe BQP',en:'bounded-error quantum polynomial time',d:'Problemi che un computer quantistico risolve in tempo polinomiale con probabilità di errore al massimo $\\frac13$.',c:'16'},
 registro:{t:'Registro',en:'register',d:'Gruppo di $n$ bit o qubit letti insieme come un numero $x$ tra $0$ e $2^n-1$.',c:'16'},
 'base-computazionale':{t:'Base computazionale',en:'computational basis',d:'La base $|x\\rangle$ formata da tutte le stringhe di $n$ bit. È quella in cui si misura alla fine di un circuito.',c:'16'},
 deutsch:{t:'Algoritmo di Deutsch',en:'Deutsch’s algorithm',d:'Con una sola chiamata a una funzione su un bit dice se $f(0)$ e $f(1)$ sono uguali. Usa l’interferenza, e non rivela i due valori.',c:'16'}
});
