"use strict";

const t = String.raw;
const choice = (prompt, options, answer, why) => ({ type: "choice", prompt, options, answer, why });
const fill = (prompt, answer, why, caseSensitive = false) => ({ type: "fill", prompt, answer, why, caseSensitive });
const numeric = (prompt, answer, why, tolerance = 0) => ({ type: "number", prompt, answer, why, tolerance });
const order = (prompt, options, answer, why) => ({ type: "order", prompt, options, answer, why });
const formula = (tex, symbols) => ({ tex, symbols });
const n = (id, title, pages, question, definition, intuition, example, quiz, extras = {}) => ({
  id, title, pages, question, definition, intuition, example, quiz: { id: "q-" + id, ...quiz }, ...extras
});
const chapter = (id, number, title, subtitle, depends, summary, concepts) => ({
  id, number, title, subtitle, depends, summary, concepts,
  pdf: number === 0 ? "ds-notation.pdf" : "ds-chap0" + number + "-handout.pdf"
});

const chapters = [
chapter("fondamenti", 0, "Prerequisiti e notazione", "Insiemi, funzioni, vettori e modelli di costo", [],
  "Impara a leggere gli oggetti che ricompaiono nelle formule e negli algoritmi.", [
n("insiemi", "Insiemi, prodotti e indici", "2–3", "Come descrivo tutte le combinazioni possibili?",
  t`$[n]=\{1,\dots,n\}$ e $\mathbb N$ include 0. $2^A$ è l’insieme delle parti, $\binom{A}{k}$ quello dei sottoinsiemi di taglia $k$. $A\times B$ contiene coppie ordinate, $A^k$ contiene $k$-uple e $A^0=\{()\}$.

Le operazioni $A\cup B$, $A\cap B$, $A\setminus B$ selezionano elementi presenti in almeno uno, in entrambi o solo in $A$. $A\triangle B$ contiene gli elementi di esattamente uno dei due insiemi.

Gli intervalli usano parentesi quadre per gli estremi inclusi.`,
  "Una tupla conserva ordine e ripetizioni. Un sottoinsieme ignora entrambi.",
  t`Aggiunto. Con $A=\{0,1\}$, $(0,0)$ e $(1,0)$ sono elementi distinti di $A^2$. In $\binom{A}{2}$ c’è solo $\{0,1\}$.`,
  numeric(t`Quanti elementi contiene $\{0,1\}^3$?`, 8, "Due scelte in ciascuna delle tre posizioni danno otto tuple.")),
n("funzioni", "Funzioni, immagini e preimmagini", "4", "Quali input generano un certo insieme di output?",
  t`Per $f:A\to B$ il corso scrive $\operatorname{dom}(f)=A$ e $\operatorname{rg}(f)=B$. L’immagine è $f(A)=\{f(a):a\in A\}$.

La preimmagine $f^{-1}(B')=\{a\in A:f(a)\in B'\}$ è definita per $B'\subseteq B$ anche se $f$ non è invertibile. Su tuple, $f$ può indicare l’applicazione coordinata per coordinata.`,
  "Il codominio dichiara gli output consentiti. L’immagine raccoglie quelli effettivamente assunti.",
  t`Aggiunto. Per $f:\mathbb Z\to\mathbb Z$, $f(x)=x^2$, la preimmagine di $\{4\}$ è $\{-2,2\}$.`,
  choice(t`Qual è la preimmagine di $\{-1\}$ per $f(x)=x^2$ su $\mathbb Z$?`, [t`$\{-1,1\}$`, t`$\varnothing$`, t`$\{1\}$`], 1, "Il quadrato di un intero è sempre non negativo.")),
n("logaritmi", "Logaritmi e scale", "4", "Quale base uso per bit e limiti campionari?",
  t`$\log_b x$ è l’esponente a cui elevare $b$ per ottenere $x$. Nel corso $\log=\log_2$ e $\ln=\log_e$. Per $x,y>0$, $\log_b(xy)=\log_b x+\log_b y$.`,
  "Il logaritmo trasforma prodotti in somme. La base 2 misura quante scelte binarie servono.",
  t`Aggiunto. Otto esiti equiprobabili richiedono $\log 8=3$ bit per identificarne uno.`,
  fill(t`Completa con il nome o un simbolo. Nel corso il logaritmo naturale si scrive…`, ["ln", "log_e", "loge", "logₑ"], t`$\ln(x)=\log_e(x)$, mentre $\log(x)=\log_2(x)$.`),
  { note: "La pagina A.4 stampa 2,781… per e. Il valore corretto è 2,71828…." }),
n("matrici", "Vettori, matrici e basi", "5–7", "Come leggo la forma di un oggetto lineare?",
  t`Il corso usa vettori colonna $\mathbf x=(x_1,\dots,x_\ell)^\top$. $A\in\mathbb R^{m\times n}$ ha $m$ righe e $n$ colonne, con entrata $A_{ij}$. $A^\top$ scambia righe e colonne. $\operatorname{span}$ è l’insieme delle combinazioni lineari, $\dim$ conta i vettori in una base e $\operatorname{rk}(A)$ è la dimensione dello spazio delle colonne o delle righe. $\mathbf e_i$ ha un 1 in posizione $i$. $\mathbf 1,\mathbf 0$ sono vettori costanti, $I$ è l’identità e $J$ la matrice di tutti 1.`,
  "Nel prodotto di matrici si contraggono gli indici interni. Il risultato ha le righe del primo fattore e le colonne del secondo.",
  t`Aggiunto. Se $A$ è $3\times2$ e $B$ è $2\times4$, $AB$ è $3\times4$. $\operatorname{diag}(2,3)$ moltiplica le due coordinate rispettivamente per 2 e 3.`,
  choice(t`Una matrice dati ha 7 righe e 3 colonne. Che forma ha $A^\top A$?`, [t`$7\times7$`,t`$7\times3$`,t`$3\times3$`], 2, t`Le dimensioni interne 7 coincidono. Rimangono le due dimensioni esterne 3.`),
  { note: "A p. 5, lo span di vettori in ℝℓ è scritto come sottospazio di ℝⁿ. L’ambiente è ℝℓ." }),
n("norme", "Prodotto scalare e norme", "8", "Come misuro lunghezza e allineamento?",
  t`Il **prodotto scalare** combina le coordinate corrispondenti. Due vettori sono ortogonali se il prodotto è zero.

$$\langle\mathbf x,\mathbf y\rangle=\mathbf x^\top\mathbf y=\sum_i x_i y_i$$

La **norma euclidea** misura la lunghezza di un vettore. La **norma di Frobenius** applica la stessa idea alle entrate di una matrice.

$$\begin{aligned}
\|\mathbf x\|&=\sqrt{\langle\mathbf x,\mathbf x\rangle}\\
\|A\|_F&=\sqrt{\sum_{i,j}A_{ij}^2}
\end{aligned}$$

La barra singola indica il valore assoluto o, per insiemi finiti, la cardinalità.`,
  "Il prodotto scalare combina coordinata per coordinata. La norma di Frobenius tratta tutte le entrate di una matrice come un unico vettore.",
  t`Aggiunto. $\|(3,4)^\top\|=5$ e $\langle(3,4)^\top,(4,-3)^\top\rangle=0$.`,
  numeric(t`Quanto vale $\|(1,2,2)^\top\|$?`, 3, "La somma dei quadrati è 9 e la radice è 3."),
  { formula: formula(t`\|\htmlData{symbol=x}{\mathbf x}\|=\sqrt{\langle\htmlData{symbol=x}{\mathbf x},\htmlData{symbol=x}{\mathbf x}\rangle}`, {x:[t`\mathbf x`,"Vettore di cui misuriamo la lunghezza."]}) }),
n("complessita", "Costo computazionale", "5–6", "Come leggo le affermazioni sui costi degli algoritmi?",
  t`$O(g(n))$ è un limite superiore asintotico a fattore costante. Tempo polinomiale significa tempo $O(n^c)$ per un $c$ costante rispetto alla taglia dell’input.

Un problema decisionale in NP ammette certificati verificabili in tempo polinomiale.

NP-hard significa che tutti i problemi di NP si riducono al problema in tempo polinomiale, NP-completo significa inoltre appartenenza a NP.`,
  "Una riduzione traduce un input in un altro preservandone la risposta. Un algoritmo efficiente per il problema di arrivo darebbe un algoritmo efficiente per il problema di partenza.",
  t`Aggiunto. Per decidere se esiste un albero consistente con al più $k$ nodi, un certificato è l’albero stesso. Si può contare i nodi e seguirne i rami per ogni esempio.`,
  choice("Se A si riduce a B in tempo polinomiale e B è risolto in tempo polinomiale, cosa segue?", ["A è risolvibile in tempo polinomiale.", "A è necessariamente più difficile di B.", "B è necessariamente NP-completo."], 0, "Componi la trasformazione polinomiale con l’algoritmo per B."),
  { source: "ds-chap00-handout.pdf", note: "Prerequisito esplicitato nella panoramica. Le definizioni di costo e riduzione sono un’integrazione didattica." })
]),
chapter("probabilita", 1, "Apprendimento, probabilità e informazione", "Decision tree, concentrazione ed entropia", ["fondamenti"],
  "Modella dati ed etichette. Usa probabilità ed entropia per capire che cosa impara un albero e come si stima un errore.", [
n("eventi", "Spazio di probabilità ed eventi", "41–42, 47", "Come descrivo ciò che può accadere?",
  t`$\Omega$ contiene gli esiti, $\mathcal E$ gli eventi e $P$ assegna loro probabilità. Nel caso finito del corso, $\mathcal E=2^\Omega$.

Le masse degli esiti sono non negative e sommano a 1. Per trovare la probabilità di un evento $A$, somma le masse degli esiti che contiene.

$$\begin{aligned}
p(\omega)&\ge 0,\qquad \sum_{\omega\in\Omega}p(\omega)=1\\
P(A)&=\sum_{\omega\in A}p(\omega)
\end{aligned}$$

La notazione $\omega\sim P$ significa che l’esito è estratto secondo $P$.`,
  "Scegli gli esiti elementari a un livello di dettaglio sufficiente. Un evento può raccoglierne molti.",
  t`Aggiunto. Su un dado equo l’evento pari è $\{2,4,6\}$ e ha probabilità $3/6$.`,
  numeric("Quanta massa resta agli altri esiti se un evento ha probabilità 0,25?", .75, "Il complemento ha massa 1 − 0,25 = 0,75.")),
n("variabili", "Variabili aleatorie e distribuzioni", "43–47", "Come misuro e riassumo il risultato di un esperimento?",
  t`Una variabile aleatoria è una mappa $X:\Omega\to\mathbb R$. La **cumulativa** dà la probabilità che $X$ sia al più $x$.

$$F_X(x)=\Pr(X\le x)$$

Nel caso discreto, $f_X(x)=\Pr(X=x)$ è la massa in $x$. La cumulativa si calcola con una somma. Quando esiste una densità, si calcola con un integrale.

$$\begin{aligned}
F_X(x)&=\sum_{y\le x}f_X(y) &&\text{(caso discreto)}\\
F_X(x)&=\int_{-\infty}^{x}f_X(y)\,dy &&\text{(con densità)}
\end{aligned}$$

La congiunta $\Pr(X=x,Y=y)$ dà la massa della coppia. La marginale di $X$ si ottiene sommando su $y$.`,
  "La cumulativa accumula massa fino a una soglia. La marginale dimentica una coordinata raccogliendo tutte le combinazioni compatibili.",
  t`Aggiunto. Per un dado equo, $F_X(3)=1/2$ e $f_X(3)=1/6$.`,
  numeric(t`In una tabella, $\Pr(X=0,Y=0)=0{,}2$ e $\Pr(X=0,Y=1)=0{,}3$. Se $Y\in\{0,1\}$, quanto vale $\Pr(X=0)$?`, .5, "Somma le due celle con X = 0.")),
n("indipendenza", "Indipendenza, i.i.d. e union bound", "48–52", "Quando posso moltiplicare probabilità o sommarne i limiti?",
  t`Per variabili indipendenti, le probabilità di eventi definiti una per variabile si fattorizzano.

L’indipendenza $k$-wise richiede che ogni sottotupla di $k$ variabili sia indipendente. «i.i.d.» significa indipendenti e identicamente distribuite.

Per eventi qualsiasi vale invece $\Pr(\bigcup_i A_i)\le\sum_i\Pr(A_i)$, il limite dell’unione (union bound).`,
  "L’indipendenza richiede un prodotto per le intersezioni pertinenti. L’unione è al più la somma perché ciascun esito dell’unione compare almeno una volta.",
  t`Aggiunto. Due bit equi indipendenti $X,Y$ e il bit $Z=X\oplus Y$ sono indipendenti a coppie. La tripla è vincolata dalla parità e non è indipendente congiuntamente.`,
  choice("Due errori hanno ciascuno probabilità 0,1. Senza ipotesi ulteriori, che limite superiore posso garantire per almeno un errore?", ["0,01", "0,1", "0,2"], 2, "Il limite dell’unione vale 0,1 + 0,1 anche con eventi dipendenti."),
  { extraSources: [["ds-chap03-handout.pdf","24"]], note: "A p. 48 la condizione per una famiglia fissata di eventi è scritta per l’intersezione totale. L’indipendenza mutua degli eventi richiede la fattorizzazione su ogni sottofamiglia." }),
n("momenti", "Valore atteso e varianza", "49–52", "Qual è il centro della distribuzione e quanto si disperde?",
  t`Per una variabile discreta, il **valore atteso** è la media dei valori pesati dalle loro probabilità.

$$\mathbb E X=\sum_x x\Pr(X=x)$$

La **varianza** è il valore atteso dello scarto quadratico dalla media. La seconda espressione è spesso più comoda per il calcolo.

$$\begin{aligned}
\operatorname{Var}(X)&=\mathbb E[(X-\mathbb E X)^2]\\
&=\mathbb E X^2-(\mathbb E X)^2
\end{aligned}$$

L’attesa è lineare anche con dipendenza. Le varianze si sommano per variabili indipendenti a coppie (Lemma 1.6).`,
  "La varianza dà più peso agli scarti grandi. Centrare le variabili fa sparire i termini incrociati quando le coppie sono indipendenti.",
  t`Aggiunto. Per un indicatore con successo di probabilità $p$, $X^2=X$, quindi $\operatorname{Var}(X)=p(1-p)$.`,
  numeric("Quanto vale la varianza di un indicatore con p = 0,5?", .25, "La varianza è 0,5 × 0,5 = 0,25.")),
n("markov-chebyshev", "Disuguaglianze di Markov e Chebyshev", "54–56, 68–70", "Quanto è probabile uno scarto grande con pochi dati sulla distribuzione?",
  t`**Markov.** Se $X\ge0$ e $a>0$, il valore atteso limita la probabilità che $X$ raggiunga la soglia.

$\Pr(X\ge a)\le\frac{\mathbb E X}{a}$

**Chebyshev.** Per $b>0$, la varianza limita la probabilità di uno scarto dalla media in entrambe le direzioni.

@formula`,
  "Nella coda di Markov ogni esito contribuisce almeno la soglia all’attesa. Per Chebyshev la stessa idea si applica allo scarto quadratico.",
  t`Dal PDF. Con media 100 e varianza $15^2$, la coda oltre 250 è al più $100/250=0{,}4$ con Markov e $15^2/150^2=0{,}01$ con Chebyshev.`,
  numeric("Con varianza 4 e soglia 10 per lo scarto assoluto dalla media, qual è il limite di Chebyshev?", .04, "Dividi la varianza 4 per 10²."),
  { proof: t`Su $\{X\ge a\}$ vale $X\ge a$ e altrove $X\ge0$. Prendere le attese di $X\ge a\,\mathbf 1_{X\ge a}$ dà Markov. Per Chebyshev, applica Markov a $Y=(X-\mathbb E X)^2$ con soglia $b^2$.`,
    formula: formula(t`\Pr(|\htmlData{symbol=x}{X}-\mathbb E\htmlData{symbol=x}{X}|\ge\htmlData{symbol=b}{b})\le\frac{\operatorname{Var}(\htmlData{symbol=x}{X})}{\htmlData{symbol=b}{b}^2}`, {x:["X","Variabile aleatoria con varianza finita."], b:["b","Soglia positiva per la distanza dalla media."]}) }),
n("legge-grandi-numeri", "Media campionaria e convergenza", "57–67", "In che senso molte osservazioni rivelano la media?",
  t`Sia $\bar X_n=n^{-1}\sum_i X_i$ la media campionaria. Se le variabili sono indipendenti a coppie e le varianze sono limitate da $\sigma^2$, per $c>0$ vale il seguente limite.

$$\Pr\bigl(|\bar X_n-\mathbb E\bar X_n|\ge c\bigr)\le\frac{\sigma^2}{nc^2}$$

Per campioni i.i.d. con secondo momento finito, la legge debole dà $\bar X_n\to\mu$ in probabilità.

Il corso distingue tre tipi di convergenza. **In probabilità**, la probabilità di superare ogni soglia positiva svanisce. **In media quadratica**, svanisce lo scarto quadratico medio. **Quasi sicuramente**, si ha convergenza per quasi ogni esito.`,
  "Aumentare il campione riduce la varianza della media. Per la convergenza in probabilità conta la probabilità di sbagliare a ogni indice, anche se su una singola traiettoria possono ricomparire errori.",
  t`Dalle note. Per gaussiane i.i.d. di media $\mu$ e varianza $\sigma^2$, la media è gaussiana di media $\mu$ e varianza $\sigma^2/n$. Un picco in posizione casuale in ogni blocco sempre più lungo può invece convergere in probabilità a zero pur avendo infiniti picchi su ogni traiettoria.`,
  choice("In blocchi di lunghezza crescente compare un singolo 1 in posizione uniforme e tutte le altre entrate sono 0. Quale conclusione segue?", ["Convergenza quasi sicura a 0.", "Convergenza in probabilità a 0 con infiniti picchi per traiettoria.", "Assenza di convergenza in probabilità."], 1, "La probabilità del picco in un indice tende a zero. Ogni traiettoria ha comunque un picco per blocco."),
  { proof: t`Per il Teorema 1.7, la varianza della somma è al più $n\sigma^2$ per il Lemma 1.6. Chebyshev alla soglia $cn$ dà $n\sigma^2/(cn)^2$. Per campioni i.i.d. di media $\mu$, la media delle attese è $\mu$ e il limite tende a zero.` }),
n("chernoff", "Limiti di Chernoff", "71–72", "Come controllo uno scarto relativo nel numero di successi?",
  t`Sia $S=\sum_i X_i$ una somma di indicatori indipendenti e sia $\mu=\mathbb E S$. Per uno scarto relativo $0\le c\le1$, il Teorema 1.9 dà due limiti distinti.

$$\begin{aligned}
\Pr(S\ge(1+c)\mu)&\le e^{-c^2\mu/3}\\
\Pr(S\le(1-c)\mu)&\le e^{-c^2\mu/2}
\end{aligned}$$

Se interessa lo scarto in entrambe le direzioni, il limite a due code è

$$\Pr(|S-\mu|\ge c\mu)\le 2e^{-c^2\mu/3}$$`,
  "Il bound è relativo alla media e decade esponenzialmente con la media, fissato lo scarto relativo.",
  t`Esercizio della slide, svolto. Con $n$ monete eque, $\mu=n/2$. La soglia $3n/4$ corrisponde a $c=1/2$, quindi la sola coda superiore è al più $e^{-n/24}$.`,
  fill(t`Per la coda superiore con $\mu=n/2$ e $c=1/2$, completa l’esponente $-n/\square$.`, ["24"], "Il coefficiente è 1/(4 × 2 × 3) = 1/24.")),
n("hoeffding", "Limiti di Hoeffding", "73–75", "Come limito uno scarto additivo per osservazioni limitate?",
  t`Per $n$ variabili i.i.d. in $[a,b]$ e una soglia additiva $d>0$, il limite a due code è

@formula

Nella versione unilaterale il fattore 2 scompare. Per campioni senza reinserimento l’ipotesi d’indipendenza qui usata viene meno.

Il **Teorema 1.13** considera variabili indipendenti centrate e controlla i momenti. Nella forma stampata a p. 74, pone $S=\sum_i X_i$ e assume

$\begin{aligned}
\mathbb E X_i&=0,\qquad \operatorname{Var}(X_i)\le\sigma^2\\
0&\le u\le\sqrt{2}\,n\sigma^2
\end{aligned}$

Richiede $\mathbb E X_i^k\le\sigma^2k!$ per $3\le k\le\lceil u^2/(4n\sigma^2)\rceil$ e conclude

$\Pr(|S|\ge u)\le 3e^{-u^2/(12n\sigma^2)}$`,
  "Il range controlla quanto un campione può spostare la media. La soglia sulla somma è n volte quella sulla media.",
  t`Aggiunto. Con due palline, una bianca e una nera, il primo colore determina il secondo sotto campionamento senza reinserimento. Le due marginali sono uguali, ma gli esiti dipendono l’uno dall’altro.`,
  numeric(t`Se $n=50$, $[a,b]=[0,1]$ e $d=0{,}2$, qual è il limite a due code? Arrotonda a tre decimali.`, .0366313, t`Il calcolo è $2e^{-2\cdot50\cdot0{,}2^2}=2e^{-4}\approx0{,}037$.`, .0005),
  { note: "A p. 75 si nega anche l’identica distribuzione nel controesempio: le marginali dei singoli prelievi uniformi coincidono. È la dipendenza a impedire di usare direttamente i limiti i.i.d." }),
n("dati-ml", "Feature, istanze ed etichette", "4–7, 10, 22", "Come trasformo osservazioni in un problema per un algoritmo?",
  t`Ogni oggetto è un feature vector, con una coordinata per attributo osservato. Lo spazio delle istanze $X$ è il prodotto dei domini, spesso $\mathbb R^\ell$.

Nella classificazione il target $f:X\to Y$ ha insieme finito di etichette e si osservano coppie $(x_i,y_i)$ con $y_i=f(x_i)$ nel modello deterministico.

I dati numerici formano una matrice con un oggetto per riga.`,
  "La rappresentazione decide quali differenze vede l’algoritmo. L’etichetta è il risultato da predire.",
  "Dal PDF. In MNIST i 28 × 28 pixel in scala di grigi diventano 784 feature e la cifra è una delle dieci etichette.",
  numeric("Un’immagine ha 28 × 28 pixel. Usando una feature per pixel, qual è la dimensione?", 784, "Moltiplica i due lati. Le dieci classi non sono coordinate.")),
n("regimi-ml", "Regimi di apprendimento", "8–12", "Quale feedback riceve chi apprende, e quando?",
  t`Il supervisionato riceve input e output (classificazione per classi, regressione per quantità). Il non supervisionato cerca struttura senza etichette.

Il semi-supervisionato combina pochi esempi etichettati con dati aggiuntivi. Nel rinforzo, le azioni producono ricompense.

Nel batch gli esempi arrivano insieme, nell’online arrivano in sequenza. Nel supervisionato attivo si scelgono le istanze da etichettare, mentre nel passivo vengono fornite.`,
  "Batch/online riguarda il tempo. Attivo/passivo riguarda il controllo sulle richieste. Il tipo di feedback stabilisce il problema da risolvere.",
  "Aggiunto. Raggruppare email prive di etichetta è non supervisionato. Chiedere a un esperto di etichettare email scelte dal sistema è supervisionato attivo.",
  choice("Un classificatore riceve un’email etichettata per volta e il fornitore decide quali inviare. Qual è il regime?", ["Online e passivo", "Batch e attivo", "Non supervisionato e attivo"], 0, "I dati arrivano uno alla volta e il learner non sceglie gli esempi.")),
n("ipotesi", "Ipotesi, validazione e overfitting", "13–20", "Come evito di scambiare il ricordo dei dati per apprendimento?",
  t`L’algoritmo sceglie $h\in\mathcal H$. Il problema è realizzabile se il target appartiene a $\mathcal H$. Una buona generalizzazione richiede accuratezza su dati nuovi.

Il test set resta separato da addestramento e scelta dei parametri.

L’overfitting si manifesta quando il modello adatta dettagli del campione e ha un errore molto peggiore fuori dal training.`,
  "Le figure mostrano come una curva rossa molto flessibile passi per i punti e oscilli tra loro. La retta blu cattura l’andamento con meno gradi di libertà, nel senso del rasoio di Occam.",
  t`Dal PDF. Il target $a\sin x+bx+c$ con $a\ne0$ non è un polinomio in $x$. Diventa lineare usando $x$ e $\sin x$ come feature.`,
  choice("Scegli il grado del polinomio usando gli errori su un set. Cosa serve per stimare la prestazione finale?", ["Riutilizzare quel set come test finale", "Un test separato dalla selezione del grado", "La sola perdita di training"], 1, "La scelta del grado ha già usato il primo set. Un test indipendente evita di riusarlo per la misura finale.")),
n("alberi", "Decision tree e algoritmo greedy", "23–31", "Come costruisco una regola di classificazione leggibile?",
  t`I nodi interni testano una feature, gli archi in uscita ne partizionano i valori e le foglie assegnano etichette. La predizione segue un unico cammino dalla radice.

Per apprendere l’albero, fermati su dati vuoti (per esempio con la classe prevalente del padre) o puri.

Altrimenti scegli l’attributo più discriminante, partiziona i dati e invoca la procedura su ogni ramo senza riusare l’attributo.`,
  "Ogni test accorcia l’elenco di esempi e domande ancora pertinenti. La potatura può ridurre alberi troppo aderenti al training.",
  "Dal PDF. Nell’albero di frequenza alle lezioni, l’orario è alla radice. Per la fascia 16–20 il ramo consulta il docente e lascia irrilevanti, su quel cammino, giorno e meteo.",
  order("Ordina la costruzione di un nodo interno dopo aver escluso i casi base.", ["Attacca i sottoalberi al nodo.", "Scegli la feature più discriminante.", "Partiziona gli esempi per valore.", "Costruisci ricorsivamente i sottoalberi."], [1,2,3,0], "La feature determina la partizione, su cui si costruiscono i figli. Il nodo padre li collega al termine.")),
n("complessita-alberi", "Parità e albero minimo", "30–39", "Quanto può crescere un albero booleano e quanto costa trovare il più piccolo?",
  t`Ogni funzione booleana di $n$ bit ha un albero di altezza $n$ con $2^{n+1}-1$ nodi. La parità richiede almeno tale dimensione perché ogni bit influenza l’esito lungo ciascun cammino.

Decidere se esiste un albero consistente con gli esempi e al più $k$ nodi è NP-completo (Teorema 1.4).`,
  "La rappresentazione completa enumera tutti gli input. Il greedy riduce la ricerca usando scelte locali.",
  "Aggiunto. Con tre bit, la funzione che guarda solo il primo usa tre nodi. Per la parità ne servono almeno quindici.",
  numeric("Quanti nodi richiede un albero booleano minimo per la parità di quattro bit?", 31, "Ogni livello raddoppia i nodi. Da radice a foglie si sommano 1 + 2 + 4 + 8 + 16."),
  { proof: t`Riduzione da Vertex Cover. Usa un bit per vertice, il vettore nullo con etichetta 0 e, per ogni arco, il suo vettore d’incidenza con etichetta 1. Una copertura di $k$ vertici dà un albero a catena di $k$ test, che accetta al primo 1, con $k+1$ foglie. Viceversa ogni foglia 1 ha un primo test che prende il ramo 1. Questi vertici, al più $k$, coprono ogni arco perché il corrispondente vettore porta a una foglia 1. Un albero binario pieno con $k+1$ foglie ha $2k+1$ nodi.` }),
n("informazione", "Informazione di un evento", "77–82", "Quanti bit vale sapere che un certo evento è accaduto?",
  t`Per $P(A)>0$, $I(A)=\log(1/P(A))$. La misura vale zero per un evento certo, cresce quando l’evento è raro ed è additiva per eventi indipendenti.

Monotonia e legge $I(pq)=I(p)+I(q)$ determinano la forma logaritmica a scelta della base.`,
  "Due eventi indipendenti moltiplicano le probabilità. Il logaritmo trasforma quella moltiplicazione in somma di informazione.",
  t`Aggiunto. Un esito singolo su otto equiprobabili vale 3 bit. Per un evento impossibile il corso lascia $I$ indefinita.`,
  numeric("Quanti bit comunica un evento con probabilità 1/16?", 4, "L’inverso della probabilità è 16 = 2⁴."),
  { proof: t`Fissato il valore su $1/2$, l’additività determina il valore su $2^{-r}$ per ogni razionale $r\ge0$. Approssimando ogni esponente reale da sopra e da sotto con razionali, la monotonia forza lo stesso multiplo dell’esponente. La base 2 corrisponde a fissare $I(1/2)=1$.` }),
n("entropia", "Entropia e distribuzione uniforme", "83–85, 93–95", "Quanta informazione mi aspetto prima di osservare un esito?",
  t`Sia $p_\omega=P(\{\omega\})$ la probabilità dell’esito $\omega$. L’**entropia** è la media della sorpresa dei singoli esiti.

@formula

Il termine vale zero se $p_\omega=0$. $H(X)$ è l’entropia della legge di $X$.

Su $n$ esiti vale $0\le H(P)\le\log n$. Il minimo si ha se un esito è certo, il massimo se la legge è uniforme.`,
  "L’entropia media la sorpresa sui possibili esiti, pesandola con la probabilità di osservarli.",
  "Dal PDF. La tabella delle frequenze delle 26 lettere inglesi produce circa 4,176 bit, contro circa 4,700 bit con lettere equiprobabili. Approfondimento. In codifica a prefisso l’entropia è un limite inferiore alla lunghezza media per simbolo.",
  numeric("Quanti bit di entropia hanno quattro esiti equiprobabili?", 2, "La distribuzione è uniforme e log₂ 4 = 2."),
  { demo: "entropy", proof: t`Per il massimo, la log-sum inequality con $q_i=1/n$ dà $\sum_i p_i\log(p_i n)\ge0$, con uguaglianza solo quando i rapporti $p_i/q_i$ sono costanti. Sottraendo la somma da $\log n$ si ottiene $H(P)$. Per il minimo, ogni termine è non negativo e si annulla solo per $p_i\in\{0,1\}$.`,
    formula: formula(t`\htmlData{symbol=h}{H(P)}=\sum_{\htmlData{symbol=w}{\omega}\in\Omega}\htmlData{symbol=p}{p_\omega}\log\frac{1}{\htmlData{symbol=p}{p_\omega}}`, {h:["H(P)","Informazione media in bit."],w:[t`\omega`,"Esito elementare."],p:[t`p_\omega`,"Massa dell’esito ω nella distribuzione P."]}) }),
n("jensen", "Convessità, Jensen e log-sum", "86–94", "Come confronto la funzione di una media con la media della funzione?",
  t`Una funzione è **convessa** se si trova sotto ogni corda del suo grafico. Jensen (Lemma 1.20) vale quando le attese esistono e la media è nel dominio.

$$f(\mathbb E X)\le\mathbb E f(X)$$

Per convessità stretta si ha uguaglianza solo se $X$ è quasi sicuramente costante.

Per la **log-sum inequality**, poni $p=\sum_i p_i$ e $q=\sum_i q_i$, con $p_i\ge0$ e $q_i>0$.

$$\sum_i p_i\log\frac{p_i}{q_i}\ge p\log\frac{p}{q}$$

L’uguaglianza si ha se tutti i rapporti $p_i/q_i$ coincidono.`,
  "La media dei punti sulla curva sta sopra la curva valutata nella media delle ascisse.",
  t`Aggiunto. Se $X=\pm1$ con probabilità uguali, $(\mathbb E X)^2=0$, mentre $\mathbb E X^2=1$.`,
  choice("Quando la log-sum è un’uguaglianza?", ["Se tutti i rapporti pᵢ/qᵢ sono uguali.", "Appena p = q.", "Se almeno un pᵢ vale 0."], 0, "La funzione u log u è strettamente convessa. Jensen è stretto se i rapporti, pesati con masse positive, variano."),
  { proof: t`Per Jensen finita, sostituisci due valori con la loro media pesata e applica la definizione di convessità. Ripeti finché resta la media globale. Per la log-sum applica Jensen a $f(u)=u\log u$ estesa in 0 e a $X(i)=p_i/q_i$, con probabilità $q_i/q$, poi moltiplica per $q$.` }),
n("information-gain", "Information gain", "96–104", "Quale attributo rende più pure le foglie di un albero?",
  t`Il **guadagno informativo** misura quanto diminuisce l’entropia delle etichette dopo una divisione per attributo.

@formula

$P$ è la distribuzione delle etichette in $S$. La distribuzione $P_{A=x}$ riguarda solo gli esempi con $A=x$.

I rami vuoti pesano zero. Il criterio greedy sceglie l’attributo che massimizza $G$.`,
  "L’informazione guadagnata è l’incertezza che sparisce dopo aver visto l’attributo. I rami contano secondo quanti esempi contengono.",
  "Dal PDF. Nel sottoinsieme di dieci esempi, ci sono sei «sì» e quattro «no», con entropia 0,971. Per l’orario le tre fasce pesano 2/10, 3/10, 5/10 e hanno entropie 0, 0,918 e 0,722. Il guadagno è circa 0,3345 bit, superiore a quello di meteo e festa.",
  numeric("Il nodo ha entropia 1, due figli equiponderati hanno entropie 0 e 0,8. Quanto vale il guadagno?", .6, "Sottrai 0,5 × 0 + 0,5 × 0,8 = 0,4 dal valore 1."),
  { note: "Alle pp. 102 e 104 sono scambiate le entropie di P=yes e P=no. Valgono rispettivamente 1 e circa 0,954; si ottiene il guadagno riportato di circa 0,007. La slide finale dà 0,334 per l’orario; il ricalcolo dalle frequenze dà 0,3344978." })
]),
chapter("geometria", 2, "Classificazione e clustering", "k-NN, separatori lineari, SVM e k-means", ["fondamenti","probabilita"],
  "Collega distanza e separazione alle decisioni di un classificatore, poi costruisci gruppi senza etichette.", [
n("metriche", "Spazi metrici", "5–7, 13–15", "Che cosa significa essere vicini?",
  t`Una metrica $d$ è non negativa, si annulla esattamente sulla diagonale, è simmetrica e soddisfa $d(x,z)\le d(x,y)+d(y,z)$.

Le distanze $\ell_1$, $\ell_2$ e $\ell_\infty$ misurano rispettivamente somma, norma euclidea e massimo degli scarti assoluti. Hamming conta le coordinate diverse.`,
  "Una metrica traduce una scelta di rappresentazione in un ordinamento di vicinanza.",
  t`Aggiunto. Da $(0,0)$ a $(3,4)$ le tre distanze sono 7, 5 e 4. La disuguaglianza di Cauchy–Schwarz $|\langle x,y\rangle|\le\|x\|\|y\|$ lega prodotto scalare e norme.`,
  numeric(t`Quanto vale la distanza di Hamming tra $(0,1,0,1)$ e $(1,1,0,0)$?`, 2, "Differiscono la prima e la quarta coordinata.")),
n("knn", "k-Nearest Neighbours", "8–11", "A quale classe assomiglia un punto nuovo?",
  t`Cerca i $k$ esempi più vicini a $x$ e restituisci l’etichetta più frequente, risolvendo i pareggi con una regola fissata.

Con $k=1$ e in assenza di etichette contraddittorie per la stessa istanza, il training può essere classificato esattamente. $k$ elevato attenua rumore e confini locali.

Una scansione confronta tutti gli $m$ punti. Il PDF cita k-d tree e ricerca approssimata con LSH per ridurre il costo delle query.`,
  "Nel disegno della slide, la classe della regione circostante può cambiare se il vicinato raggiunge punti oltre il confine. La scala delle feature può cambiare i vicini.",
  "Aggiunto. Se le prime tre etichette in ordine di distanza sono blu, rosso, rosso, con un vicino vince blu e con tre vince rosso.",
  choice("Un punto rumoroso è il più vicino alla query. Quale scelta può attenuarne l’effetto?", ["Aumentare k moderatamente", "Duplicarlo prima del voto", "Dargli più peso"], 0, "La maggioranza di più vicini riduce la dipendenza dal singolo dato."), { demo: "knn" }),
n("iperpiani", "Iperpiano, semispazio e margine", "15–23, 30", "Come rappresento un confine decisionale e misuro la distanza?",
  t`Un **iperpiano** di normale $\mathbf w\ne0$ è l’insieme dei punti $\mathbf x$ per cui $\langle\mathbf w,\mathbf x\rangle=b$. Un semispazio usa $\ge b$.

Il **separatore** usa il segno del punteggio e vale 0 sul confine.

$$\operatorname{sgn}(\langle\mathbf w,\mathbf x\rangle-b)$$

La **distanza** dall’iperpiano si ottiene proiettando lungo la normale.

$$\frac{|\langle\mathbf w,\mathbf x\rangle-b|}{\|\mathbf w\|}$$

Il margine è la minima distanza sul training di un separatore consistente.`,
  "La normale è perpendicolare al confine. Il bias lo trasla. Aggiungendo una coordinata 1 a ogni punto e una coordinata −b al peso si ottiene la forma omogenea (Lemma 2.1).",
  t`Dal PDF. Con $\mathbf w=(1,2)^\top$ e $b=1$, il punto $(1,0)$ è sul confine e $(0,1)$ è nel semispazio positivo.`,
  choice(t`Quale coordinata aggiungo a $\mathbf w$ se aggiungo $1$ a $\mathbf x$ per rappresentare $\langle\mathbf w,\mathbf x\rangle-b$?`, [t`$b$`,t`$-b$`,t`$0$`], 1, "Il nuovo prodotto scalare deve aggiungere 1·(−b)."),
  { formula: formula(t`h(\htmlData{symbol=x}{\mathbf x})=\operatorname{sgn}(\langle\htmlData{symbol=w}{\mathbf w},\htmlData{symbol=x}{\mathbf x}\rangle-\htmlData{symbol=b}{b})`,{x:[t`\mathbf x`,"Vettore da classificare."],w:[t`\mathbf w`,"Pesi, cioè normale all’iperpiano."],b:["b","Bias sottratto al prodotto scalare."]}) }),
n("vincoli-lineari", "Consistenza e programmazione lineare", "24–26, 34–35", "Come verifico se i dati sono separabili?",
  t`In forma omogenea e con $y_i\in\{-1,+1\}$, la consistenza equivale a $y_i\langle\mathbf w,\mathbf x_i\rangle>0$ per ogni $i$.

Il Lemma 2.3 rende i vincoli non stretti riscalando $\mathbf w$ affinché tutti i prodotti siano $\ge1$. Scrivi $A_S\mathbf w\ge\mathbf1$, con righe $y_i\mathbf x_i^\top$.

L’LP del corso usa obiettivo costante 0 e cerca una soluzione ammissibile. Per coefficienti razionali, LP è risolvibile in tempo polinomiale nella dimensione e nella lunghezza in bit.`,
  "Moltiplicare il peso per una costante positiva preserva il confine omogeneo. Il più piccolo prodotto positivo fissa il fattore di scala.",
  t`Aggiunto. Se i prodotti firmati sono $0{,}25$ e $2$, moltiplicare il peso per 4 li porta a 1 e 8.`,
  numeric("Il prodotto firmato minimo è 0,2. Per quale fattore positivo minimo riscalare il peso per raggiungere 1?", 5, "Il fattore è 1/0,2 = 5.")),
n("perceptron", "Perceptron e limite di aggiornamenti", "27–33", "Come correggo un separatore quando sbaglia?",
  t`Parti da $\mathbf w=0$. Aggiorna i pesi quando un esempio è classificato male o cade sul confine.

@formula

Ripeti le passate fino alla consistenza.

Se esiste un separatore omogeneo con margine $\gamma>0$, poni $\lambda=\max_{(\mathbf x,y)\in S}\|\mathbf x\|$. Il Teorema 2.5 garantisce al più $(\lambda/\gamma)^2$ aggiornamenti.`,
  "L’aggiornamento aumenta il punteggio firmato del punto sbagliato. La prova mette a confronto quanto crescono l’allineamento con un separatore ideale e la norma del peso.",
  t`Aggiunto. Da $\mathbf w=0$, l’esempio $\mathbf x=(2,1)^\top$ con $y=-1$ produce peso $(-2,-1)^\top$.`,
  numeric(t`Con $\lambda=6$ e $\gamma=2$, qual è il limite sul numero di aggiornamenti?`, 9, "Il rapporto è 3. Il limite è il suo quadrato."),
  { proof: t`Sia $\mathbf w^*$ unitario e con margine almeno $\gamma$. A ogni errore, $y\langle\mathbf w^*,\mathbf x\rangle\ge\gamma$ e $y\langle\mathbf w,\mathbf x\rangle\le0$. Dopo $j$ update, $\langle\mathbf w_j,\mathbf w^*\rangle\ge j\gamma$. Espandere la norma al quadrato dà $\|\mathbf w_j\|^2\le j\lambda^2$ perché il termine misto è non positivo. Da Cauchy–Schwarz segue $j^2\gamma^2\le j\lambda^2$.` }),
n("svm", "Support Vector Machine", "36–40", "Quale separatore lascia più spazio ai punti di training?",
  t`La **hard-margin SVM** cerca il peso di norma minima che separa tutti gli esempi.

$$\begin{aligned}
\text{Minimizza}\quad &\|\mathbf w\|^2\\
\text{con}\quad &y_i\langle\mathbf w,\mathbf x_i\rangle\ge1\quad\text{per ogni }i
\end{aligned}$$

All’ottimo il vincolo più stretto è un’uguaglianza e il margine è $1/\|\mathbf w\|$.

La formulazione richiede separabilità. Nella **soft SVM**, una penalità consente violazioni dei vincoli.`,
  "I punti più vicini al confine governano il margine. Per confrontare due pesi, porta prima il punteggio firmato minimo a 1.",
  t`Aggiunto. Per un vincolo minimo pari a 1, un peso di norma 2 ha margine 0,5. Uno di norma 4 ha margine 0,25.`,
  choice("Che cosa cambia dal problema LP di consistenza alla hard-margin SVM?", ["L’ottimizzazione aggiunge la minimizzazione della norma del peso.", "Si sostituiscono i vincoli con le distanze tra tutte le coppie.", "Si chiede solo che il peso sia non nullo."], 0, "I vincoli restano uguali, ma l’obiettivo quadratico seleziona un separatore a margine massimo."),
  { proof: t`Ogni separatore consistente con punteggio firmato minimo $s>0$ è rappresentato da $\mathbf w' = \mathbf w/s$ ammissibile, con margine $1/\|\mathbf w'\|$. Il peso ottimo ha norma al più quella di $\mathbf w'$. Il suo margine è quindi almeno quello di ogni concorrente.` }),
n("logistica", "Regressione logistica", "40–44", "Come assegno un punteggio graduato a una classificazione binaria?",
  t`La **sigmoide** trasforma il punteggio lineare in una probabilità modellata per la classe $+1$.

$$\begin{aligned}
\operatorname{sig}(z)&=\frac{1}{1+e^{-z}}\\
f_{\mathbf w}(\mathbf x)&=\operatorname{sig}(\langle\mathbf w,\mathbf x\rangle)
\end{aligned}$$

Si può aggiungere un bias al punteggio. Per la classe osservata $y$, la probabilità modellata è $\operatorname{sig}(y\langle\mathbf w,\mathbf x\rangle)$.

Massimizzare il prodotto di queste probabilità equivale a minimizzare la **perdita logistica**, che è convessa.

$$\sum_{(\mathbf x,y)\in S}\ln\bigl(1+e^{-y\langle\mathbf w,\mathbf x\rangle}\bigr)$$`,
  "Il confine ha punteggio 0,5. Una predizione molto sicura ma sbagliata ha un punteggio firmato molto negativo e una penalità elevata.",
  "Approfondimento. Su dati separabili e senza vincoli o regolarizzazione, il valore della perdita può scendere verso zero aumentando la norma senza raggiungere un minimo finito.",
  numeric("Qual è il punteggio della sigmoide per z = 0?", .5, "Il denominatore vale 1 + e⁰ = 2.")),
n("feature-map", "Feature map e separatori quadratici", "45–47", "Come uso un classificatore lineare per un confine curvo?",
  t`Trasforma $\mathbf x$ in $\tau(\mathbf x)$ e applica un separatore lineare in quel nuovo spazio.

In due dimensioni la mappa $\tau(x_1,x_2)=(x_1^2,x_1x_2,x_2^2,x_1,x_2)$ con bias rappresenta i separatori quadratici.`,
  "La figura della slide solleva i punti secondo il quadrato del raggio. Una soglia sull’altezza diventa un cerchio nel piano originale.",
  t`Dal PDF, con raggio fissato a 2. L’equazione $x_1^2+x_2^2=4$ è una soglia lineare 4 sulla feature radiale $x_1^2+x_2^2$.`,
  choice(t`Quale feature lineare nel nuovo spazio basta per il cerchio centrato nell’origine?`, [t`$x_1+x_2$`,t`$x_1x_2$`,t`$x_1^2+x_2^2$`], 2, "La distanza quadratica dall’origine è costante sul cerchio.")),
n("centroidi", "Clustering a centroidi", "49–50, 54–55, 59", "Come misuro la compattezza di una partizione?",
  t`Dato il numero $k$ di cluster, cerca una partizione $C_1,\dots,C_k$ e i centri $\mathbf z_j$ che minimizzano il costo seguente.

@formula

A cluster fissato, il centro ottimo è la media.

L’ottimo globale è NP-hard anche quando è fissato solo $k=2$ o solo $\ell=2$. Il Teorema 2.13 dà un algoritmo polinomiale se entrambi sono fissati.`,
  "Spostare il centro dalla media aggiunge una penalità quadratica, perché gli scarti centrati sommano a zero.",
  "Aggiunto. Per i punti 0, 2, 7 il centro è 3 e il costo è 9 + 1 + 16 = 26.",
  numeric("Quale centro minimizza il costo quadratico dei punti 1, 4 e 7?", 4, "La media (1 + 4 + 7)/3 = 4 minimizza gli scarti quadratici."),
  { proof: t`Per $\mathbf z=|C|^{-1}\sum_{\mathbf x\in C}\mathbf x$, espandi $\|\mathbf x-\mathbf y\|^2$ intorno a $\mathbf z$. Sommando, il termine misto si annulla. Rimane il costo in $\mathbf z$ più $|C|\|\mathbf z-\mathbf y\|^2$, strettamente positivo per un centro diverso.` }),
n("kmeans", "k-Means e arresto", "51–58", "Come miglioro una partizione alternando due passi semplici?",
  t`Inizializza k centri. Assegna ciascun punto al centro più vicino, scegliendo l’indice minore nei pareggi. Ricalcola le medie dei gruppi non vuoti e lascia invariati gli altri centri.

Ripeti fino a quando le assegnazioni si stabilizzano. Il Teorema 2.12 garantisce arresto finito. Il costo finale dipende dall’inizializzazione e può superare il minimo globale.`,
  "Un passo ottimizza l’assegnazione a centri fissi, l’altro i centri per una partizione fissa.",
  "Aggiunto. Per 0, 2, 9, 11 e centri iniziali 0 e 9, la prima assegnazione dà {0,2} e {9,11}. Le medie diventano 1 e 10.",
  order("Ordina un’esecuzione di k-means dall’inizio al controllo di arresto.", ["Aggiorna le medie dei gruppi non vuoti.", "Verifica se la partizione è invariata.", "Scegli i centri iniziali.", "Assegna ogni punto al centro più vicino."], [2,3,0,1], "La partizione dipende dai centri e le medie dipendono dai punti assegnati."),
  { demo: "kmeans", proof: "Il potenziale è la coppia lessicografica (costo quadratico, somma degli indici assegnati). Quando il costo non cala e cambia la partizione, i cambi avvengono a pari distanza verso indici minori. La coppia decresce strettamente. Centri non vuoti sono medie di sottoinsiemi, quelli vuoti restano centri precedenti. Esistono quindi solo finitissime configurazioni e la procedura termina." })
]),
chapter("pac", 3, "Teoria statistica dell’apprendimento", "Rischio, ERM, PAC e dimensione VC", ["probabilita"],
  "Quantifica quanta evidenza serve per passare dall’errore osservato a una garanzia su dati nuovi.", [
n("rischio", "Rischio ed errore di training", "4–16", "Che differenza c’è fra errore osservato e rischio sulla popolazione?",
  t`Data una perdita $\ell(y,h(x))$, il **rischio vero** è l’attesa sotto $\mathcal D$. Il **rischio empirico** è la media sul training.

Nel modello booleano, $f^*:X\to\{0,1\}$ assegna le etichette. La notazione $T\sim\mathcal D^m$ indica un campione di istanze i.i.d. etichettate con $f^*$.

$$\operatorname{err}_{\mathcal D}(h)=\Pr_{x\sim\mathcal D}\bigl(h(x)\ne f^*(x)\bigr)$$

Sul campione, $\operatorname{err}_T(h)$ è la frazione di errori. Per confrontare le stime si usa il valore assoluto della differenza.`,
  "Nel disegno delle papaye, la classe dei rettangoli seleziona intervalli di colore e morbidezza. Un contorno complesso può adattarsi alle papaye osservate lasciando grande incertezza sulle prossime.",
  t`Aggiunto. Se $h$ sbaglia 3 papaye su 20 nel training, $\operatorname{err}_T(h)=0{,}15$. L’errore sotto $\mathcal D$ rimane ignoto.`,
  numeric("Un classificatore sbaglia 4 volte su 25 esempi. Quanto vale il rischio empirico 0–1?", .16, "Conta gli errori e dividi per 25."),
  { note: t`La p. 12 scrive il gap come $L(\theta;S)-L(\theta;\mathcal D)$: con overfitting il gap sotto quel segno è tipicamente negativo. I bound successivi usano il valore assoluto.` }),
n("erm", "ERM e regolarizzazione", "10–12, 18–19", "Quale ipotesi scelgo quando vedo soltanto il campione?",
  t`ERM restituisce $h_T\in\arg\min_{h\in\mathcal H}\operatorname{err}_T(h)$. Nel caso realizzabile è consistente.

La regolarizzazione minimizza invece $\operatorname{err}_T(h)+\rho(\operatorname{cost}(h))$ per una penalità monotona, per esempio proporzionale al numero di nodi in un albero.`,
  "La penalità chiede un miglioramento empirico sufficiente a giustificare più complessità.",
  "Aggiunto. L’albero A ha errore 0,02 e penalità 0,10. L’albero B ha errore 0,05 e penalità 0,02. Il costo totale premia B con 0,07 contro 0,12.",
  choice("Con punteggi errore + penalità pari a 0,12 per A e 0,07 per B, quale ipotesi sceglie l’ERM regolarizzato?", ["A perché ha meno errori empirici", "B perché ha obiettivo minore", "Dipende dal numero di classi"], 1, "La funzione obiettivo include entrambi i termini.")),
n("pac-garanzia", "Garanzia PAC", "14–18", "Come distinguo precisione e confidenza?",
  t`Per ogni $\varepsilon,\delta>0$, un algoritmo PAC deve poter scegliere una taglia $m(\varepsilon,\delta)$ che funzioni per ogni distribuzione $\mathcal D$ sullo spazio delle istanze.

@formula

Di solito si considera $0<\delta,\varepsilon<1$.`,
  "La probabilità esterna conta campioni di training sfortunati. L’errore all’interno della parentesi è una probabilità su un nuovo singolo punto.",
  "Aggiunto. Con ε = 0,1 e δ = 0,05, la probabilità che il learner restituisca una regola con rischio al più 10% supera il 95%.",
  fill("Completa con un simbolo o con il suo nome. Quale parametro limita la probabilità di fallimento della garanzia?", ["δ","delta"], "δ controlla il rischio che il campione porti a un’ipotesi oltre la soglia ε."),
  { formula: formula(t`\Pr_{\htmlData{symbol=t}{T}\sim\mathcal D^m}\!\big(\operatorname{err}_{\mathcal D}(h_{\htmlData{symbol=t}{T}})\le\htmlData{symbol=e}{\varepsilon}\big)>1-\htmlData{symbol=d}{\delta}`,{t:["T","Campione di addestramento casuale."],e:[t`\varepsilon`,"Soglia per il rischio di generalizzazione."],d:[t`\delta`,"Probabilità di fallimento ammessa."]}) }),
n("bound-realizzabile", "Sample size bound realizzabile", "23–28", "Quanti esempi bastano a escludere ipotesi cattive ma consistenti?",
  t`Per una classe finita $\mathcal H$, la soglia sufficiente sul numero di esempi è

@formula

Con probabilità almeno $1-\delta$, ogni ipotesi consistente ha rischio al più $\varepsilon$.

In regime realizzabile l’ERM restituisce un’ipotesi consistente e ottiene quindi la garanzia PAC (Teorema 3.5 e Corollario 3.6).`,
  "Se una regola sbaglia spesso, è improbabile che sfugga a tutti i test sul campione. Più regole ci sono, più è facile che almeno una sfugga.",
  t`Dal PDF. Un separatore in 10 dimensioni con bias usa 11 parametri da 64 bit. Ci sono al più $2^{704}$ codifiche. Con $\varepsilon=0{,}1$ e $\delta=0{,}05$ la soglia arrotondata all’intero superiore è 4910.`,
  numeric(t`Con $|\mathcal H|=10$, $\varepsilon=0{,}1$, $\delta=0{,}05$, qual è il più piccolo intero che soddisfa la soglia?`, 53, t`$10\ln(200)\approx52{,}983$, quindi occorre arrotondare per eccesso.`),
  { demo: "pac", proof: t`Se $\operatorname{err}_{\mathcal D}(h)>\varepsilon$, allora $\Pr(\operatorname{err}_T(h)=0)<(1-\varepsilon)^m\le e^{-m\varepsilon}$, grazie all’indipendenza. Unisci gli eventi di fallimento per tutte le ipotesi cattive. Il limite è al più $|\mathcal H|e^{-m\varepsilon}$, che diventa al più $\delta$ alla soglia indicata.` }),
n("uniforme", "Convergenza uniforme", "29–31", "Come controllo il gap per un’ipotesi scelta dopo aver visto i dati?",
  t`Per una classe finita $\mathcal H$, il Teorema 3.7 richiede questo numero di esempi.

$$m\ge\frac{1}{2\varepsilon^2}\ln\frac{2|\mathcal H|}{\delta}$$

Con probabilità almeno $1-\delta$, lo scarto seguente è al più $\varepsilon$ **simultaneamente** per ogni $h\in\mathcal H$.

$$|\operatorname{err}_T(h)-\operatorname{err}_{\mathcal D}(h)|\le\varepsilon$$`,
  "Il bound riguarda tutte le ipotesi sullo stesso campione. Puoi usarlo anche per la regola che l’ERM sceglierà usando proprio quel campione.",
  t`Aggiunto. A $\delta$ e $|\mathcal H|$ fissi, dimezzare $\varepsilon$ quadruplica il valore reale della soglia.`,
  numeric("Di quale fattore cresce la soglia reale di convergenza uniforme dimezzando ε?", 4, "Il denominatore contiene ε²."),
  { proof: t`Per un $h$ fissato, gli indicatori di errore sono i.i.d. con media $\operatorname{err}_{\mathcal D}(h)$. Hoeffding dà $2e^{-2m\varepsilon^2}$. Il limite dell’unione su $\mathcal H$ porta a $2|\mathcal H|e^{-2m\varepsilon^2}\le\delta$.` }),
n("agnostico", "PAC agnostico", "22, 32–34", "Che cosa posso pretendere se la classe non contiene il target?",
  t`Sia $h^*\in\arg\min_{h\in\mathcal H}\operatorname{err}_{\mathcal D}(h)$ la migliore ipotesi della classe. Per $\mathcal H$ finita, il Teorema 3.8 richiede

$$m\ge\frac{2}{\varepsilon^2}\ln\frac{2|\mathcal H|}{\delta}$$

Con probabilità almeno $1-\delta$, il rischio dell’ipotesi $h_T$ restituita dall’ERM è

$$\operatorname{err}_{\mathcal D}(h_T)\le\operatorname{err}_{\mathcal D}(h^*)+\varepsilon$$`,
  "Confronta l’algoritmo con la migliore ipotesi disponibile nella classe. Il margine di tolleranza copre lo scarto tra rischio vero ed empirico per entrambe.",
  "Aggiunto. Se il rischio di classe migliore è 0,20 e ε = 0,03, la garanzia dà al più 0,23.",
  choice("Una classe ha rischio minimo 0,20. Cosa promette la garanzia agnostica con ε = 0,03?", ["Rischio al più 0,03", "Rischio al più 0,23 con la confidenza richiesta", "Rischio esattamente 0,20"], 1, "Il termine ε controlla l’eccesso rispetto al miglior rischio disponibile."),
  { proof: t`Applica convergenza uniforme con tolleranza $\varepsilon/2$. Ottieni $\operatorname{err}_{\mathcal D}(h_T)\le\operatorname{err}_T(h_T)+\varepsilon/2\le\operatorname{err}_T(h^*)+\varepsilon/2\le\operatorname{err}_{\mathcal D}(h^*)+\varepsilon$. Il passaggio centrale è la definizione di ERM.` }),
n("occam", "Occam e lunghezza di descrizione", "35–39", "Come applico un bound finito a una classe anche infinita?",
  t`Scegli uno schema $\Delta$ su un alfabeto finito $\Sigma$, con $|\Sigma|\ge2$. La complessità $|h|_\Delta$ è la lunghezza della descrizione più corta.

Ci sono al più $2|\Sigma|^n$ ipotesi con descrizione lunga al più $n$.

Per queste è sufficiente $m\ge\varepsilon^{-1}(n\ln|\Sigma|+\ln(2/\delta))$ per la garanzia di consistenza (Teorema 3.9).`,
  "La restrizione sulla descrizione limita l’insieme dei candidati, anche se il linguaggio consente ipotesi arbitrariamente complesse.",
  t`Dal PDF. Per un albero di $n$ nodi su $\ell$ feature si usa un codice di $O(n(\log n+\log\ell))$ bit. Il bound cresce con la lunghezza del codice.`,
  choice("Quale ipotesi consente di riutilizzare il bound per classe finita?", ["Ogni funzione su uno spazio infinito è numerabile.", "Le stringhe di lunghezza limitata su alfabeto finito sono in numero finito.", "La consistenza forza l’ipotesi a coincidere col target."], 1, "Si applica il bound alla sottoclasse di ipotesi con descrizione corta.")),
n("vc", "Shattering e dimensione VC", "40–42", "Quanto è ricca una classe rispetto alle etichette che può realizzare?",
  t`Un insieme $Y\subseteq X$ è shattered da $\mathcal H$ se tutte le $2^{|Y|}$ etichettature sono restrizioni di ipotesi in $\mathcal H$. $\operatorname{VC}(\mathcal H)$ è la massima taglia di un insieme shattered, o $\infty$ per taglie arbitrariamente grandi.

Il Teorema 3.10 dà convergenza uniforme con $m\ge c\varepsilon^{-2}(d+\ln(1/\delta))$ se la dimensione VC è $d<\infty$.`,
  "Conta quanti punti la classe riesce a etichettare in ogni modo possibile. Una classe può contenere infinite funzioni ma avere capacità finita.",
  "Dal PDF. Per i rettangoli allineati agli assi quattro punti disposti a rombo sono shattered. Su cinque punti, il rettangolo minimo è fissato da al più quattro punti estremi. Etichettare positivi quelli estremi e negativo un altro punto è impossibile.",
  numeric("Per dimostrare che un certo insieme di tre punti è shattered, quante etichettature deve realizzare la classe?", 8, "Ogni punto ha due etichette possibili, per un totale di 2³." ))
]),
chapter("mwu", 4, "Pesi moltiplicativi e bandit", "Weighted Majority, MWU, boosting ed Exp3", ["probabilita","pac"],
  "Impara ad aggiornare una distribuzione durante il gioco, poi riusa la stessa idea per correggere un classificatore.", [
n("weighted-majority", "Weighted Majority", "4–12", "Come seguo molti esperti senza sapere in anticipo chi sbaglierà meno?",
  t`Ogni esperto ha peso iniziale 1. Al turno $t$, aggrega i consigli binari con maggioranza pesata (nel pareggio scegli 1).

Dopo l’esito, moltiplica il peso degli esperti in errore per $1-\alpha$, con $0<\alpha\le1/2$.

Posto $\ell^{(t)}$ il numero di errori dell’algoritmo e $\ell_i^{(t)}$ quello dell’esperto $i$, il Teorema 4.2 dà $\ell^{(t)}\le2\ln(n)/\alpha+2(1+\alpha)\ell_i^{(t)}$.`,
  "Quando il voto aggregato sbaglia, almeno metà del peso votava la risposta errata. Ogni errore dell’algoritmo ha quindi un effetto misurabile sul peso totale.",
  "Aggiunto. Con α = 0,2, un esperto che sbaglia due volte passa da peso 1 a 0,8 e poi a 0,64.",
  numeric("Con α = 0,25 e peso iniziale 1, quanto pesa un esperto dopo due errori?", .5625, "Ogni errore moltiplica per 0,75. Il quadrato è 0,5625."),
  { demo: "mwu", proof: t`Dopo $t$ turni, il peso dell’esperto $i$ è $(1-\alpha)^{\ell_i^{(t)}}$. Il potenziale $\Phi$ è la somma dei pesi e parte da $n$. Ogni errore aggregato riduce $\Phi$ di un fattore al più $1-\alpha/2$, mentre gli altri turni non lo aumentano. Quindi $(1-\alpha)^{\ell_i^{(t)}}\le\Phi(t+1)\le n(1-\alpha/2)^{\ell^{(t)}}$. Prendi i logaritmi e usa $-\ln(1-\alpha)\le\alpha+\alpha^2$ e $-\ln(1-\alpha/2)\ge\alpha/2$.` }),
n("mwu-loss", "MWU con perdite frazionarie", "13–18", "Come uso pesi e loss quando le azioni e gli esiti sono più di due?",
  t`La perdita $L_{ij}$ dell’esperto $i$ contro l’esito $j$ sta in $[0,1]$. All’inizio del turno $t$, normalizza i pesi per ottenere le probabilità di selezione. La perdita attesa è la media pesata delle perdite degli esperti.

$\begin{aligned}
p_i^{(t)}&=\frac{w_i^{(t)}}{\sum_r w_r^{(t)}}\\
L^{(t)}&=\sum_i p_i^{(t)} L_{ij^{(t)}}
\end{aligned}$

Osservate tutte le perdite, aggiorna il peso di ogni esperto.

@formula

Per $0<\alpha\le1/2$, il Teorema 4.3 confronta la perdita attesa totale con quella dell’esperto $i$.

$\sum_s L^{(s)}\le\frac{\ln n}{\alpha}+(1+\alpha)\sum_s L_{ij^{(s)}}$`,
  "La perdita riduce il peso in modo graduale. Un α piccolo riduce il fattore moltiplicativo del bound e ritarda l’adattamento.",
  t`Aggiunto. Con $\alpha=0{,}36$ e loss $1/2$, il fattore è $\sqrt{0{,}64}=0{,}8$.`,
  numeric("I pesi di due esperti sono 3 e 1. Con quale probabilità scegli il primo?", .75, "La probabilità è il peso 3 diviso per la somma 4."),
  { formula: formula(t`\htmlData{symbol=w}{w_i^{(t+1)}}=(1-\htmlData{symbol=a}{\alpha})^{\htmlData{symbol=l}{L_{ij^{(t)}}}}\,\htmlData{symbol=w}{w_i^{(t)}}`, {w:[t`w_i^{(t)}`,"Peso dell’esperto i prima del turno. A sinistra compare il peso aggiornato."],a:[t`\alpha`,"Intensità della penalizzazione, tra 0 e 1."],l:[t`L_{ij^{(t)}}`,"Perdita osservata per l’esperto i nel turno."]}),
    note: t`La slide ammette $0<\alpha<1$ per l’algoritmo e riporta il fattore $1+\alpha$ senza ipotesi aggiuntive nel bound. Per l’aggiornamento stampato, il confronto via potenziale dà per tutto $(0,1)$ il fattore $-\ln(1-\alpha)/\alpha$. La stima $1+\alpha$ è garantita almeno per $\alpha\le1/2$.`,
    proof: t`Per convessità, $(1-\alpha)^x\le1-\alpha x$ su $[0,1]$. Quindi $\Phi(t+1)/\Phi(t)\le1-\alpha L^{(t)}\le e^{-\alpha L^{(t)}}$. Il peso del singolo esperto è $(1-\alpha)^{\sum_sL_{ij^{(s)}}}$. Confrontandolo con $\Phi(t+1)$ e prendendo i logaritmi si ricava il fattore indicato nella nota.` }),
n("boosting", "Weak learner e boosting", "20–31", "Come combino regole deboli in una previsione affidabile?",
  t`Un $\gamma$-weak learner ha errore al più $\gamma<1/2$ a confidenza arbitraria dato un campione sufficiente. Uno strong learner PAC raggiunge ogni $\varepsilon>0$.

Nel boosting del corso, gli esperti MWU sono gli esempi. Si estrae dal training secondo i pesi e si controlla la bontà del classificatore sotto quella distribuzione.

A ogni turno si riduce di $1-\alpha$ il peso degli esempi classificati bene, con $\alpha=1/2-\gamma$.

Dopo un numero di round dell’ordine di $2\alpha^{-2}\ln(1/\varepsilon)$, la maggioranza dei classificatori ha errore empirico sotto $\varepsilon$ (Teorema 4.6).

Per generalizzare serve il controllo della classe finale del capitolo 3.`,
  "Ogni classificatore risolve soprattutto i casi che pesano di più. Il turno successivo dà rilevanza relativa ai casi su cui i precedenti hanno sbagliato.",
  t`Aggiunto. Per 100 esempi, un errore empirico sotto 0,01 implica zero esempi errati. Un errore di un solo punto vale già $1/100$.`,
  order("Ordina un round di boosting e la composizione finale.", ["Vota con le ipotesi dei round conclusi.", "Abbassa il peso degli esempi classificati bene.", "Normalizza i pesi e campiona gli esempi.", "Ottieni e controlla un’ipotesi debole."], [2,3,1,0], "La distribuzione serve per addestrare e controllare l’ipotesi, che poi determina su quali esempi aggiornare i pesi."),
  { note: t`La p. 21 garantisce errore $\le\gamma$, mentre p. 25 chiama «buona» un’ipotesi con errore $<\gamma$. La prova del calo del potenziale funziona con $\le\gamma$. Il voto qui è la variante delle slide, con voti di peso uguale.`,
    proof: t`Sia $\Phi$ la somma dei pesi dopo gli aggiornamenti. Per round il peso degli esempi ben classificati è almeno $(1-\gamma)\Phi$, quindi $\Phi$ cala di un fattore al più $1-\alpha/2-\alpha^2$. Un esempio sbagliato dalla maggioranza è stato penalizzato al più $t/2$ volte, quindi pesa almeno $(1-\alpha)^{t/2}$ dopo $t$ turni. Dividendo il bound superiore sul potenziale per questo peso minimo e per il numero di esempi si ottiene un limite esponenziale sulla frazione di errori.` }),
n("regret", "Bandit avversario e regret", "34–38, 42", "Come misuro la qualità quando vedo solo il premio dell’azione scelta?",
  t`Al turno $s$ l’azione $a$ avrebbe premio $q_a^{(s)}\in[0,1]$. Osservo $q_{a^{(s)}}^{(s)}$ solo dopo aver scelto.

Il weak regret è il totale della migliore azione fissa a posteriori meno il totale effettivo. Lo strong regret usa il miglior premio di ciascun turno.

Il modello delle slide assume una matrice di premi e confronta il regret atteso sulle scelte casuali dell’algoritmo.`,
  "Sfruttare significa privilegiare ciò che sembra funzionare. Esplorare fa emergere premi che altrimenti rimarrebbero inosservati.",
  "Aggiunto. In due turni, A offre (1,0) e B offre (0,1). Il migliore braccio fisso totalizza 1, la scelta ideale variabile (A,B) totalizza 2.",
  numeric("Il miglior braccio fisso ha totale 12 e la strategia ha totale 9. Qual è il weak regret?", 3, "Usa la differenza 12 − 9.")),
n("exp3", "Exp3", "39–42", "Come esploro tutte le azioni senza rinunciare ai pesi appresi?",
  t`Con $0<\gamma\le1$, combina il peso di ogni azione con la probabilità di esplorarla uniformemente.

@formula

Estrai $a$ e osserva il premio $q^{(s)}$. Moltiplica solo il peso dell’azione scelta per $\exp(\gamma q^{(s)}/(np_a^{(s)}))$.

Il Teorema 4.7 limita il regret atteso da sopra con

$(e-1)\gamma q_{\max}^{(t)}+\frac{n\ln n}{\gamma}$`,
  "Il termine uniforme assicura una probabilità minima a ogni braccio. Il premio osservato su un’azione rara conta proporzionalmente di più per compensare la rarità dell’osservazione.",
  t`Aggiunto. Con $n=4$ e $\gamma=0{,}2$ ciascun braccio riceve almeno $0{,}05$ di probabilità, qualunque sia il suo peso.`,
  numeric(t`Con $n=5$ e $\gamma=0{,}5$, qual è il pavimento di probabilità per azione?`, .1, "Dividi la massa di esplorazione 0,5 tra cinque bracci." ))
]),
chapter("dimensione", 5, "Dati ad alta dimensione", "Proiezioni casuali, PCA e clustering spettrale", ["fondamenti","probabilita","geometria"],
  "Scopri come cambia la geometria in molte dimensioni e quando conservare distanze, varianza o struttura di grafo.", [
n("guscio", "Volume della palla e guscio esterno", "4–11, 14–15", "Dove si trova il volume in alta dimensione?",
  t`Per insiemi misurabili $X$ di volume finito e $c\in\mathbb R$, $\operatorname{vol}(cX)=|c|^\ell\operatorname{vol}(X)$.

Nella palla unitaria $B_\ell$, la frazione oltre raggio $1-\varepsilon$ è $1-(1-\varepsilon)^\ell$. Il volume assoluto di $B_\ell$ tende a 0.

La tabella parte da 2, $\pi$, $4\pi/3$, sale fino alla dimensione 5 fra quelle mostrate e poi scende.`,
  "La massa relativa può stare quasi interamente in un guscio anche se il volume totale si fa minuscolo. Nel cubo unitario rispetto alla norma sup, la norma euclidea al quadrato ha attesa ℓ/3.",
  t`Dal PDF. Con $10^4$ punti uniformi nella palla centrata nell’origine, avere in media dieci punti a distanza $d$ dall’origine richiede $10^4 d^{100}=10$, cioè $d\approx0{,}933$.`,
  numeric("In dimensione 3, quale frazione della palla unitaria è entro raggio 1/2?", .125, "Il volume scala con il cubo: (1/2)³ = 1/8."),
  { demo: "shell", note: "A p. 4 manca il valore assoluto per fattori di scala negativi. A p. 6 il rapporto d^ℓ è esatto per la query al centro o quando l’intera palla di raggio d è contenuta in quella unitaria. Al bordo serve il volume d’intersezione. Dieci vicini attesi non garantiscono dieci vicini osservati.",
    proof: t`La dilatazione moltiplica ogni lato di un cubo per $|c|$, quindi il volume per $|c|^\ell$. Per la palla, le note maggiorano il volume con cilindri sopra e sotto l’equatore. Con quattro strati per metà, il contributo relativo a $\operatorname{vol}(B_{\ell-1})$ è al più $1/2+(3/2)(15/16)^{(\ell-1)/2}$, quindi al più $3/4$ da una certa dimensione in poi. Questo dà decadimento geometrico.` }),
n("equatore", "Concentrazione vicino all’equatore", "12–13", "Come possono punti vicini alla superficie essere anche vicini a un equatore?",
  t`Sia $\mathbf x$ uniforme nella palla unitaria $B_\ell$ e sia $\mathbf a$ una direzione unitaria fissata.

Per $\ell\ge3$ e $c\ge1$, il Teorema 5.4 e il Corollario 5.5 limitano la probabilità di cadere fuori dalla fascia intorno all’equatore.

$\Pr\!\left(|\langle\mathbf a,\mathbf x\rangle|>\frac{c}{\sqrt{\ell-1}}\right)\le\frac{2}{c}\,e^{-c^2/2}$`,
  "La norma somma molti contributi piccoli. Una sola coordinata resta tipicamente dell’ordine di 1 sulla radice della dimensione.",
  "Aggiunto. La stessa distribuzione può avere quasi tutta la massa vicino al bordo sferico e in una fascia sottile intorno al piano della prima coordinata nulla.",
  choice("A c fisso, cosa succede alla larghezza garantita della fascia quando cresce ℓ?", ["Cresce proporzionalmente a ℓ.", "Rimane uguale.", "Diminuisce dell’ordine di 1/√ℓ."], 2, "La soglia sulla coordinata è c diviso per la radice di ℓ − 1.")),
n("gaussiana", "Gaussiana sferica e anello", "18–21, 24", "Dove cade una gaussiana con molte coordinate?",
  t`Nella gaussiana sferica le coordinate $x_i\sim\mathcal N(\mu_i,\sigma^2)$ sono indipendenti. La densità è

$$\frac{1}{(2\pi\sigma^2)^{\ell/2}}\exp\!\left(-\frac{\|\mathbf x-\boldsymbol\mu\|^2}{2\sigma^2}\right)$$

La normale standard ha media 0 e varianza 1. Per la gaussiana sferica standard il Teorema 5.9 pone la norma nell’anello

$$(\sqrt\ell-b,\,\sqrt\ell+b)$$

La probabilità è almeno $1-3e^{-cb^2}$ per $0<b\le\sqrt\ell$ e una costante $c>0$.`,
  "La densità per unità di volume è massima al centro. La massa radiale include il volume crescente dei gusci e si concentra lontano dal centro.",
  t`Aggiunto. La combinazione di gaussiane standard indipendenti $3X_1+4X_2$ ha varianza 25. In 100 dimensioni standard, la norma si concentra intorno a 10.`,
  numeric("Qual è il raggio centrale dell’anello standard in dimensione 144?", 12, "La radice di 144 è 12. La norma quadratica ha attesa 144."),
  { proof: t`Per ogni coordinata standard, $\mathbb E X_i^2=1$. La somma $\|\mathbf x\|^2=\sum_i X_i^2$ si concentra intorno a $\ell$ grazie a un limite esponenziale per i momenti dei quadrati. Passare alla radice trasforma lo scarto sulla somma nella fascia radiale del teorema.` }),
n("jl", "Proiezioni casuali e Johnson–Lindenstrauss", "17, 22–28", "Posso ridurre le coordinate preservando tutte le distanze del campione?",
  t`Sia $U\in\mathbb R^{k\times\ell}$ con entrate indipendenti $\mathcal N(0,1/k)$. La mappa è $\mathbf x\mapsto U\mathbf x$.

Per ogni vettore fissato e $0<\varepsilon<1$ la norma è preservata entro i fattori $1\pm\varepsilon$ salvo probabilità $3e^{-c\varepsilon^2 k}$.

Per $n$ punti, $k\ge 3\ln(n)/(c\varepsilon^2)$ dà la stessa garanzia per tutte le coppie con successo almeno $1-3/(2n)$ (Corollario 5.13).`,
  "Si applica il teorema dell’anello al vettore trasformato. Il limite dell’unione paga tutte le coppie, e il logaritmo assorbe il loro numero.",
  "Aggiunto. A parità di tolleranza, far passare il numero di punti da 100 a 10 000 raddoppia ln(n) e la soglia teorica per k.",
  choice("Quali distanze preserva simultaneamente JL?", ["Tutte le distanze dell’intero spazio, anche se k < ℓ.", "Le distanze tra i punti dell’insieme finito fissato.", "Solo le distanze dall’origine."], 1, "Il limite dell’unione riguarda le differenze delle coppie scelte. Se k < ℓ, la proiezione ha anche un nucleo non banale."),
  { proof: t`Per $\|\mathbf x\|=1$, ciascuna riga gaussiana prima della divisione per $\sqrt k$ ha prodotto scalare con $\mathbf x$ distribuito come $\mathcal N(0,1)$. Quindi $\sqrt k\,U\mathbf x$ è gaussiana sferica standard. Applica l’anello con $b=\varepsilon\sqrt k$. Per ogni coppia usa $\mathbf x-\mathbf y$ e somma al più $n(n-1)/2$ probabilità di fallimento.` }),
n("spettro", "Autovalori, autovettori e raggio spettrale", "30–32", "Quali direzioni vengono solo riscalate da una matrice?",
  t`$A\mathbf u=\lambda\mathbf u$ con $\mathbf u\ne0$ definisce un’autocoppia. Gli autovalori sono le radici di $\det(A-xI)$.

La molteplicità algebrica è quella della radice e la geometrica è la dimensione dell’autospazio. Quest’ultima non supera la prima. Il raggio spettrale è $\rho(A)=\max_i|\lambda_i|$.`,
  "Un autovettore individua una direzione che la trasformazione lascia sulla propria retta. Il raggio spettrale guarda i moduli, anche in presenza di valori negativi o complessi.",
  t`Aggiunto. Per $A=\operatorname{diag}(2,-3)$, i vettori canonici hanno autovalori 2 e −3. Il raggio spettrale è 3.`,
  numeric("Una matrice ha autovalori −5 e 2. Quanto vale il suo raggio spettrale?", 5, "Si prende il massimo dei valori assoluti.")),
n("decomposizione", "Diagonalizzazione e teorema spettrale", "33–35", "Quando posso scomporre una trasformazione in direzioni indipendenti?",
  t`$A$ è diagonalizzabile se esiste una base di autovettori, cioè $U^{-1}AU=\Lambda$ diagonale con autovettori per colonne di $U$.

Per una matrice reale simmetrica, gli autovalori sono reali e la base può essere ortonormale: $A=U\Lambda U^\top$.`,
  "Il cambio di base porta nelle coordinate in cui A agisce separatamente su ogni direzione. Con una base ortonormale la trasposta realizza il cambio inverso.",
  t`Aggiunto. $\begin{pmatrix}1&1\\0&1\end{pmatrix}$ ha una radice doppia 1 ma un solo autovettore indipendente, perciò non è diagonalizzabile.`,
  choice("Quale operazione sostituisce l’inversione di U nella decomposizione ortogonale?", ["Prendere la trasposta", "Cambiare segno a tutte le entrate", "Dividere per il determinante"], 0, t`L’identità $U^\top U=I$ rende $U^\top$ l’inversa.`)),
n("perron", "Perron–Frobenius e medie delle potenze", "36–38", "Che cosa garantisce una matrice non negativa con grafo fortemente connesso?",
  t`Una matrice $A\ge0$ è **irriducibile** se il grafo delle entrate $A_{ij}>0$ è fortemente connesso. Ogni stato può raggiungere ogni altro.

Per $n\ge2$, il raggio spettrale $\rho>0$ è un autovalore semplice di $A$. I vettori destro e sinistro $\mathbf u$ e $\mathbf v^\top$ sono positivi e unici con norma 1.

Il Lemma 5.22 caratterizza l’irriducibilità con $(A+I)^{n-1}>0$ entrata per entrata.

Il Teorema 5.23 fa convergere la media delle potenze normalizzate.

$\frac1k\sum_{i=1}^k\frac{A^i}{\rho^i}\;\longrightarrow\;\frac{\mathbf u\mathbf v^\top}{\langle\mathbf u,\mathbf v\rangle}$`,
  "Sommare potenze registra cammini di vari passi. Una media può eliminare oscillazioni che persistono nelle singole potenze.",
  t`Aggiunto. $A=\begin{pmatrix}0&1\\1&0\end{pmatrix}$ è irriducibile. Le potenze alternano $I$ e $A$, mentre la loro media converge alla matrice con entrate $1/2$.`,
  choice("Le singole potenze normalizzate devono convergere per ogni matrice non negativa irriducibile?", ["Sì, ogni caso irriducibile ha un unico autovalore di modulo massimo.", "Possono oscillare. La garanzia qui riguarda la media.", "Sì, purché la diagonale sia tutta zero."], 1, "Gli autovalori 1 e −1 dell’esempio producono un’alternanza.")),
n("power", "Power iteration", "40–45", "Come calcolo la direzione dominante senza il polinomio caratteristico?",
  t`Per $A$ diagonalizzabile, assumiamo $\lambda_1>|\lambda_2|\ge\dots$ e $\lambda_1>0$. Da $\mathbf v_0$ unitario, applica la matrice e normalizza a ogni passo.

$$\mathbf v_{j+1}=\frac{A\mathbf v_j}{\|A\mathbf v_j\|}$$

Se la coordinata iniziale nella direzione di $\mathbf u_1$ è non nulla, la sequenza converge a un autovettore dominante. Il tasso asintotico dipende da $|\lambda_2|/\lambda_1$.`,
  "Ogni moltiplicazione riduce le componenti secondarie relativamente alla dominante. La normalizzazione preserva la direzione e controlla la scala.",
  t`Aggiunto. Con $A=\operatorname{diag}(3,1)$ ed $\mathbf x=(1,1)^\top$, il rapporto seconda/prima coordinata è $(1/3)^j$ dopo $j$ passi. Con $\mathbf x=(0,1)^\top$ rimane invece la seconda direzione.`,
  numeric("Con autovalori 4 e 2 e rapporto iniziale seconda/prima pari a 1, che rapporto ottieni dopo 3 passi?", .125, "Ogni passo moltiplica il rapporto per 2/4, quindi il risultato è (1/2)³."),
  { demo: "power", proof: t`Scrivi $A^j\mathbf x=\lambda_1^j(a_1\mathbf u_1+\sum_{i>1}a_i(\lambda_i/\lambda_1)^j\mathbf u_i)$. I moduli dei rapporti sono minori di 1 e $a_1\ne0$. Dividendo per la norma, rimane $a_1\mathbf u_1/|a_1|$.` }),
n("centratura", "Centratura, feature selection e feature extraction", "47–51", "Che cosa riduco e perché sottraggo la media?",
  t`La feature selection conserva alcune coordinate. La feature extraction sintetizza nuove coordinate, spesso combinazioni lineari.

Per la PCA, sottrai il centro $\boldsymbol\mu=n^{-1}\sum_i\mathbf a_i$ a ogni riga di dati.

Il corso chiama varianza totale la somma $\sum_i\|\mathbf a_i-\boldsymbol\mu\|^2$, senza dividere per $n$.`,
  "Centrare sposta l’origine sul baricentro. Una retta per l’origine rappresenta allora una direzione passante per il centro della nuvola originale.",
  "Aggiunto. Le osservazioni (3,1) e (5,1) hanno centro (4,1). Dopo la centratura diventano (−1,0) e (1,0), con varianza totale 2.",
  numeric("Dopo aver centrato i valori scalari 2, 4 e 6, qual è la varianza totale nella convenzione del corso?", 8, "La media è 4 e gli scarti danno i quadrati 4, 0 e 4.")),
n("pca", "PCA, covarianza e best-fit", "49, 52–65", "Quale sottospazio conserva più varianza e riduce l’errore di ricostruzione?",
  t`Sia $A\in\mathbb R^{n\times\ell}$ la matrice dei dati centrati. Il corso usa la **covarianza non normalizzata** $C=A^\top A$.

La covarianza è simmetrica e semidefinita positiva. Infatti, per ogni $\mathbf u$ vale

$$\mathbf u^\top C\mathbf u=\|A\mathbf u\|^2$$

Le prime $k$ componenti sono le direzioni degli autovettori di $C$ associati ai $k$ autovalori maggiori. Raccogli quegli autovettori per colonne in $U_k$.

$$\begin{aligned}
\text{Coordinate ridotte} &\quad AU_k\\
\text{Ricostruzione centrata} &\quad AU_kU_k^\top
\end{aligned}$$`,
  "Per Pitagora il quadrato della norma totale è la somma di norma proiettata e residuo al quadrato. La figura di p. 53 allinea la prima direzione con l’asse lungo della nuvola.",
  t`Aggiunto. Se $C=\operatorname{diag}(8,2)$, la prima direzione è $(1,0)^\top$ a segno vicino e conserva $8/(8+2)=80\%$ della varianza. Autovalori ripetuti possono lasciare più basi ottime.`,
  choice("Per ridurre a una dimensione con PCA, quale autovettore della covarianza scegli?", ["Quello dell’autovalore più piccolo.", "Quello dell’autovalore più grande.", "Quello con la somma delle coordinate più grande."], 1, "La varianza proiettata lungo un autovettore unitario coincide con il suo autovalore."),
  { demo: "pca", proof: t`Scrivi un candidato unitario $\mathbf x$ nella base ortonormale di autovettori. Il quoziente $\mathbf x^\top C\mathbf x=\sum_j\lambda_j x_j^2$ è una media pesata degli autovalori. Per la direzione $k$ si impone ortogonalità alle precedenti, quindi il massimo è $\lambda_k$. Il best-fit $k$-dimensionale si ottiene sommando le varianze delle prime $k$ direzioni: per induzione, in ogni sottospazio concorrente di dimensione $k$ puoi scegliere una direzione ortogonale alle prime $k-1$ ottime e confrontare le altre $k-1$ con il caso precedente.`,
    formula: formula(t`\htmlData{symbol=c}{C}=\htmlData{symbol=a}{A}^\top\htmlData{symbol=a}{A},\qquad \htmlData{symbol=c}{C}\htmlData{symbol=u}{\mathbf u_i}=\htmlData{symbol=l}{\lambda_i}\htmlData{symbol=u}{\mathbf u_i}`,{c:["C","Covarianza non normalizzata del corso."],a:["A","Matrice dati centrata, con una osservazione per riga."],u:[t`\mathbf u_i`,"Direzione principale unitaria."],l:[t`\lambda_i`,"Varianza lungo la direzione i. Gli autovalori sono in ordine decrescente."]}) }),
n("balanced-cut", "Similarità, mincut e balanced cut", "67–70", "Come penalizzo la somiglianza tra gruppi senza isolare sempre un solo punto?",
  t`$S_{ij}=s(i,j)\ge0$ è simmetrica. Un esempio è $e^{-\|\mathbf x_i-\mathbf x_j\|^2}$. Per partizione $C_1,\dots,C_k$, mincut somma $\sum_p\sum_{i\in C_p,j\notin C_p}S_{ij}$.

Balcut divide il contributo uscente di ciascun gruppo per $|C_p|$ prima di sommare. Minimizzare il balanced cut è computazionalmente difficile.`,
  "Il peso di un legame che attraversa il confine è un costo. La divisione per la taglia modifica l’incentivo a creare gruppi minuscoli.",
  "Aggiunto. Per due gruppi di taglia 1 e 3 con peso totale attraversante 6, mincut conta 12. Balcut vale 6/1 + 6/3 = 8.",
  numeric("Due gruppi di taglia 2 e 4 hanno peso attraversante 8. Quanto vale balcut?", 6, "Il cut contribuisce in entrambe le direzioni, con pesi 1/2 e 1/4: 4 + 2.")),
n("laplaciano", "Laplaciano e forma quadratica", "71–76", "Come traduco il costo di un taglio in algebra lineare?",
  t`Il Laplaciano è $L=D-S$. Sulla diagonale di $D$ si usa la somma di riga $D_{ii}=\sum_j S_{ij}$.

La forma quadratica misura quanto variano i valori di $\mathbf v$ fra vertici simili.

@formula

Le righe di $L$ sommano a zero, quindi $L\mathbf1=0$.

Per collegare la forma quadratica a una partizione, poni $U_{ip}=1/\sqrt{|C_p|}$ quando $i\in C_p$ e zero altrove. Le colonne sono ortonormali, quindi $U^\top U=I$.

$\operatorname{tr}(U^\top LU)=\operatorname{balcut}(C_1,\dots,C_k)$`,
  "Un vettore costante non attraversa differenze. L’energia cresce quando vertici molto simili hanno valori distanti.",
  "Aggiunto. Due vertici con un arco di peso 2 e valori 0 e 3 danno energia 2 × 9 = 18. Il fattore 1/2 compensa la doppia somma.",
  numeric("Con un arco di peso 3 e valori 1 e 3, quanto vale la forma quadratica?", 12, "La differenza è 2 e l’energia è 3 × 2²."),
  { proof: t`Espandi i quadrati. Simmetria e definizione di $D_{ii}$ danno $\sum_{ij} S_{ij}(v_i-v_j)^2=2\mathbf v^\top D\mathbf v-2\mathbf v^\top S\mathbf v$. Su ogni colonna di $U$ gli scarti sono zero a parità di appartenenza e hanno quadrato $1/|C_p|$ sugli archi in uscita. La traccia somma le forme quadratiche delle colonne.` }),
n("spectral-clustering", "Clustering spettrale e rilassamento", "77–86", "Come approssimo il balanced cut con un problema risolvibile?",
  t`Una matrice di partizione ha $k$ righe distinte e ogni gruppo ha righe uguali. Con colonne ortonormali la traccia $\operatorname{tr}(U^\top LU)$ equivale al balanced cut (Lemma 5.38).

Rimuovendo il vincolo sulle righe, l’ottimo del rilassamento usa gli autovettori dei $k$ autovalori più piccoli di $L$.

Poi usa le righe di $U$ come nuove coordinate e raggruppale con k-means.`,
  "Gli autovettori a bassa energia tendono a variare poco lungo legami forti. Le righe simili indicano candidati da mettere nello stesso gruppo. La fase finale è un arrotondamento del problema rilassato.",
  "Aggiunto. Con due componenti di grafo disgiunte, i loro indicatori normalizzati hanno energia zero. Le righe dell’embedding assumono un valore per componente.",
  order("Ordina i passi del clustering spettrale del corso.", ["Raggruppa con k-means.", "Calcola il Laplaciano.", "Usa le righe di U come punti.", "Forma U con i k autovettori di autovalore più piccolo."], [1,3,2,0], "Dal Laplaciano ottieni l’embedding spettrale. k-means opera sui punti in quello spazio."),
  { proof: t`Scrivi le colonne ortonormali di $U$ nella base di autovettori di $L$. La traccia è $\sum_i\lambda_i\theta_i$ dove $\theta_i$ è la norma quadratica della proiezione dell’autovettore $i$ sullo span delle colonne. Si ha $0\le\theta_i\le1$ e $\sum_i\theta_i=k$. Il minimo si ottiene assegnando peso 1 ai $k$ autovalori più piccoli.` })
]),
chapter("montecarlo", 6, "Monte Carlo e catene di Markov", "Rejection sampling, stazionarietà e MCMC", ["probabilita","dimensione"],
  "Stima quantità con campioni. Quando estrarre direttamente è difficile, costruisci una catena con la legge bersaglio.", [
n("monte-carlo", "Monte Carlo elementare", "4–9", "Come stimo una quantità che posso scrivere come un’attesa?",
  t`Per stimare $\mu=\mathbb E_P f$, estrai $\omega_1,\ldots,\omega_m$ i.i.d. da $P$ e fai la media dei valori di $f$.

$$\widehat\mu=\frac{1}{m}\sum_i f(\omega_i)$$

Se $|f|\le b$, la soglia seguente sul numero di campioni dà la garanzia di Hoeffding (Lemma 6.1).

$$\begin{aligned}
m&\ge\frac{2b^2\ln(2/\delta)}{\varepsilon^2}\\
\Pr(|\widehat\mu-\mu|\le\varepsilon)&\ge1-\delta
\end{aligned}$$`,
  "La funzione converte ogni estrazione in un valore. La media usa campioni per sostituire una somma o un integrale troppo grande.",
  t`Dal PDF. Nel quadrato $[-1,1]^2$, la frazione attesa di punti nel disco unitario è $\pi/4$. La slide ne mostra 8 su 10, da cui $\widehat\pi=3{,}2$. Con $m$ punti, il limite per due code a distanza $\varepsilon$ è $2e^{-m\varepsilon^2/8}$.`,
  numeric("Se 78 punti su 100 sono nel disco, che stima ottieni per π?", 3.12, "Moltiplica la frazione 78/100 per l’area del quadrato, pari a 4."),
  { demo: "pi", proof: t`L’attesa dell’indicatore del disco è l’area relativa $\pi/4$. La linearità dell’attesa rende $4$ volte la media non distorta. Applica Hoeffding agli indicatori in $[0,1]$ con soglia $\varepsilon/4$. Nel caso generale $[-b,b]$ ha lunghezza $2b$, che dà il limite del Lemma 6.1.` }),
n("rejection", "Rejection sampling", "10–23", "Come estraggo esattamente da una legge nota a meno di una costante?",
  t`Su $\Omega$ finito, conosci il bersaglio non normalizzato $D=ZP$, con $Z>0$ ignoto, e una maggiorante $\Delta\ge D$.

La **proposta** è proporzionale a $\Delta$. Sul suo supporto, la **probabilità di accettazione** è il rapporto tra $D$ e $\Delta$.

@formula

Dopo ogni rifiuto, ripeti indipendentemente. La probabilità di accettazione per tentativo è $a=Z/\sum\Delta$, quindi il numero atteso di tentativi è $1/a$.

In $k$ turni si accetta con probabilità $1-(1-a)^k\ge1-e^{-ak}$.`,
  "Nel lago campiona superficie e profondità da un contenitore semplice e scarta i punti fuori dall’acqua. Campionando invece uniformemente lungo ogni colonna di profondità diversa si darebbe più peso per unità di volume alle colonne basse.",
  "Aggiunto. Proponi uniformemente fra posizioni A e B con D(A)=1, D(B)=3 e maggiorante costante 3. Le masse accettate sono 1/6 e 1/2. Condizionando sull’accettazione ottieni 1/4 per A e 3/4 per B.",
  order("Ordina un tentativo di rejection sampling.", ["Estrai una posizione dalla proposta Π.", "Se accetti, restituiscila. Altrimenti ripeti.", "Estrai una decisione di accettazione con probabilità D(ω)/Δ(ω)."], [0,2,1], "La decisione usa il rapporto nella posizione proposta."),
  { proof: t`La probabilità congiunta di proporre $\omega$ e accettare è $\Delta(\omega)/\sum\Delta\cdot D(\omega)/\Delta(\omega)=D(\omega)/\sum\Delta$. Sommando ottieni $a$ e dividendo per $a$ ottieni $D(\omega)/Z=P(\omega)$. Tentativi indipendenti danno una geometrica di parametro $a$.` }),
n("matching-rejection", "Matching, conteggio e tasso di accettazione", "22–27", "Quando la proposta uniforme è troppo dispersiva?",
  t`Un matching è un insieme di archi disgiunti sui vertici; è perfetto se copre tutti i vertici.

Proporre un sottoinsieme uniforme di $E$ e accettare i matching produce un matching uniforme con probabilità di accettazione $|\mathcal M|/2^{|E|}$.

La frazione osservata permette di stimare il conteggio; in un contenitore euclideo la stessa idea stima il volume. Il tasso può essere esponenzialmente piccolo.`,
  "Una proposta può essere corretta e insieme inefficiente, se dedica quasi tutta la massa a candidati invalidi.",
  "Aggiunto. In un cammino di due archi sono matching l’insieme vuoto e ciascuno dei due archi singoli, per tre candidati validi su quattro.",
  numeric("Per il cammino di due archi, qual è la probabilità di accettazione con proposta uniforme sui sottoinsiemi?", .75, "Sono validi 3 sottoinsiemi su 4; prendere entrambi gli archi viola la disgiunzione.")),
n("karp-luby", "Karp–Luby per formule DNF", "27–32", "Come cambio proposta quando gli assegnamenti validi sono rari?",
  t`Una DNF è una disgiunzione di termini congiuntivi. Se il termine $i$ fissa $k_i$ fra $n$ variabili senza contraddizioni, ha $|S_i|=2^{n-k_i}$ assegnamenti.

Proponi una coppia $(i,\alpha)$ uniformemente: scegli $i$ in proporzione a $|S_i|$, poi un assegnamento uniforme in $S_i$. Accetta solo se $i$ è il primo termine soddisfatto da $\alpha$.

Su $m$ termini la probabilità di accettare è almeno $1/m$. Il Teorema 6.6 dà campionamento uniforme in tempo atteso polinomiale.`,
  "Lo stesso assegnamento può soddisfare molti termini. La regola del primo termine gli lascia esattamente una copia accettabile.",
  t`Aggiunto. In $X\lor Y$, l’assegnamento $(1,1)$ compare nelle proposte per entrambi i termini e viene accettato solo quando si propone il primo.`,
  choice("Perché i termini vanno scelti con probabilità proporzionale al numero di soluzioni?", ["Per rendere uniforme ciascuna coppia (termine, assegnamento).", "Per eliminare la necessità del rifiuto.", "Per privilegiare sempre il termine con più variabili fissate."], 0, "Il peso |Sᵢ| compensa la probabilità condizionata 1/|Sᵢ| dell’assegnamento."),
  { proof: t`Il sottoinsieme delle coppie canoniche è in biezione con $S=\bigcup_i S_i$. Il tasso di accettazione è $|S|/\sum_i|S_i|\ge\max_i|S_i|/(m\max_i|S_i|)=1/m$. In una CNF generale lo stesso schema non fornisce la garanzia: i termini della DNF sono facili da campionare singolarmente.` }),
n("transizioni", "Random walk e matrice di transizione", "34–41", "Come calcolo la legge futura da una regola di transizione locale?",
  t`Una **catena di Markov** usa solo lo stato corrente per determinare la legge del prossimo. Una passeggiata su un grafo è una catena con transizioni sugli archi.

L’entrata $Q_{ij}=\Pr(i\to j)$ è la probabilità di passare da $i$ a $j$. Ogni riga di $Q$ somma a 1.

La legge $\mathbf p_t$ è un vettore riga. Per avanzare di un passo, moltiplica per $Q$ a destra.

$$\begin{aligned}
\mathbf p_{t+1}&=\mathbf p_tQ\\
\mathbf p_t&=\mathbf p_0Q^t
\end{aligned}$$

La catena è connessa se il grafo orientato delle entrate positive è fortemente connesso.`,
  "La probabilità del prossimo stato viene dai flussi in ingresso, pesati con la massa negli stati di partenza.",
  t`Dal PDF. Per gli stati $r,b,g$, da $r$ si passa ai tre stati con probabilità $1/3$. Da $b$ o $g$ si va in $r$ con probabilità $2/3$ e nell’altro stato non rosso con $1/3$.`,
  choice("Quella iniziale è una distribuzione riga p₀. Quale espressione dà la legge dopo due passi?", [t`$Q^2\mathbf p_0$`,t`$\mathbf p_0Q^2$`,t`$2\mathbf p_0Q$`], 1, "Moltiplica a destra per Q una volta per ogni passo."),
  { formula: formula(t`\htmlData{symbol=p}{\mathbf p}_{\htmlData{symbol=t}{t}}=\htmlData{symbol=p}{\mathbf p}_0\,\htmlData{symbol=q}{Q}^{\htmlData{symbol=t}{t}}`, {p:[t`\mathbf p`,"Distribuzione riga. Il pedice indica il tempo."], q:["Q","Matrice stocastica per righe, con probabilità da i a j."], t:["t","Numero di transizioni."]}) }),
n("stazionaria", "Stazionarietà e teorema fondamentale", "37, 40–45, 48–55, 62", "La passeggiata dimentica da dove è partita?",
  t`Una stazionaria soddisfa $\boldsymbol\pi Q=\boldsymbol\pi$.

Per una catena finita connessa è unica e la media $\mathbf a_t=t^{-1}\sum_{s=1}^t\mathbf p_s$ converge a $\boldsymbol\pi$ da ogni partenza (Teorema 6.9).

È il vettore di Perron sinistro normalizzato a somma 1, con autovalore 1. Con più stati assorbenti possono esistere più distribuzioni stazionarie.`,
  "Partire dalla legge stazionaria mantiene invariata la legge al passo successivo. Partire da un singolo stato può lasciare oscillazioni nelle leggi puntuali.",
  t`Dal PDF. Nell’Esempio 6.12, $\boldsymbol\pi=(1/2,1/4,1/4)$, e da $\mathbf p_0=(1/3,1/3,1/3)$ il primo passo è $(5/9,2/9,2/9)$. Nell’Esempio 6.13 la distribuzione percorre ciclicamente tre stati. La media tende all’uniforme.`,
  choice("Quale quantità converge da ogni partenza per una catena finita connessa anche se periodica?", ["Sempre la legge al passo t.", "La media delle leggi fino al passo t.", "La sequenza dei singoli stati a una costante."], 1, "La media di Cesàro converge anche quando la legge puntuale oscilla."),
  { demo: "markov", proof: t`Vale $Q\mathbf1=\mathbf1$ e $\rho(Q)=1$ perché la norma operatore indotta dalla norma sup è 1. Perron–Frobenius dà un autovettore sinistro positivo semplice. Normalizzalo a massa 1. Il teorema sulle medie delle potenze dà limite $\mathbf1\boldsymbol\pi$. Moltiplicarlo a sinistra per qualsiasi distribuzione iniziale restituisce $\boldsymbol\pi$.` }),
n("detailed-balance", "Bilanciamento dettagliato", "46–47, 51", "Come verifico una stazionaria usando coppie di stati?",
  t`Se $\pi_iq_{ij}=\pi_jq_{ji}$ per ogni $i,j$, la distribuzione $\boldsymbol\pi$ è stazionaria (Lemma 6.11).

Una catena che soddisfa questa condizione rispetto alla propria legge stazionaria è reversibile. Il bilanciamento è sufficiente per la stazionarietà.

Nel ciclo orientato, l’uniforme è stazionaria anche con flussi opposti disuguali.`,
  "Ogni coppia scambia la stessa massa nei due sensi. Sommando sulla coppia di direzioni per ogni vicino si ottiene la conservazione di massa per stato.",
  t`Dal PDF. Per $r$ e $g$ nell’Esempio 6.12, $\pi_rq_{rg}=(1/2)(1/3)=1/6=(1/4)(2/3)=\pi_gq_{gr}$.`,
  numeric("Se q₁₂ = 0,4, q₂₁ = 0,2 e π₁ = 1/3, quanto vale π₂ per bilanciare il flusso? Rispondi a tre decimali.", 2/3, "Serve π₂ × 0,2 = (1/3) × 0,4, quindi π₂ = 2/3 ≈ 0,667.", .0005)),
n("ergodicita", "Periodicità, ergodicità e lazy chain", "52–62", "Quando converge la legge dell’ultimo passo?",
  t`In una catena connessa il periodo è il massimo comun divisore delle lunghezze dei ritorni possibili.

Una catena ergodica è connessa e aperiodica (periodo 1): $\mathbf p_t\to\boldsymbol\pi$ (Teorema 6.15).

Data una catena connessa, $Q_\alpha=\alpha Q+(1-\alpha)I$ per $0<\alpha<1$ è ergodica e mantiene la stessa $\boldsymbol\pi$ (Lemma 6.16).`,
  "Aggiungere la possibilità di restare inserisce un ritorno di lunghezza 1 senza perdere i cammini originali. La stazionaria resta fissa sia per Q sia per I.",
  t`Dal PDF. Il ciclo deterministico a tre stati ha periodo 3. Con $\alpha=1/2$, da $r$ il primo passo ha legge $(1/2,1/2,0)$ e la successione converge all’uniforme.`,
  choice("Se una catena è fortemente connessa e ammette un self-loop, che cosa segue?", ["È periodica di periodo 2.", "È aperiodica e quindi ergodica nel senso del corso.", "Ha necessariamente una stazionaria uniforme."], 1, "Il ciclo di lunghezza 1 rende il massimo comun divisore pari a 1.")),
n("tv", "Distanza di variazione totale", "65–69", "Qual è il massimo errore nella probabilità di un evento?",
  t`La **distanza di variazione totale** è la massima differenza di probabilità che le due leggi assegnano a uno stesso evento. Si può anche calcolare dalle masse dei singoli esiti (Lemma 6.18).

$$\begin{aligned}
\operatorname{dist}_{TV}(P,P')&=\max_{A\subseteq\Omega}|P(A)-P'(A)|\\
&=\tfrac12\sum_{\omega\in\Omega}|P(\omega)-P'(\omega)|
\end{aligned}$$

Per raggiungere il massimo si può scegliere l’insieme degli stati in cui la differenza di massa è non negativa.`,
  "La massa in eccesso in una regione è bilanciata dalla massa mancante nelle altre. La somma assoluta conta entrambe, quindi si divide per due.",
  "Aggiunto. Per P=(0,8; 0,2) e P′=(0,5; 0,5), il primo stato da solo dà una differenza di 0,3. La somma assoluta dà 0,6.",
  numeric("Quanto distano in TV le leggi (1,0) e (0,25; 0,75)?", .75, "Le differenze assolute valgono 0,75 ciascuna. Dimezza 1,50.")),
n("mixing", "Mixing time e bias", "64–72", "Quanti passi danno un campione abbastanza vicino al bersaglio?",
  t`Scrivi $Q_{\omega_0,t}$ per la legge dopo $t$ da $\omega_0$ e $Q_\infty$ per la stazionaria.

Il mixing time $T_Q(\eta)$ è il primo $t$ per cui $\operatorname{dist}_{TV}(Q_{\omega_0,t},Q_\infty)\le\eta$ per ogni partenza.

Se $|f|\le b$ e $Q_\infty=P$, il bias $|\mathbb E_{Q_{\omega_0,t}}f-\mathbb E_P f|$ è al più $2b\,\operatorname{dist}_{TV}(Q_{\omega_0,t},P)$ (Lemma 6.20).`,
  "La partenza peggiore governa il tempo di mescolamento. Se molta massa deve attraversare un collo di bottiglia, l’equilibrio può richiedere molti passi.",
  "Aggiunto. Con TV al più 0,02 e |f| al più 3, il bias è al più 0,12. Un grafico per un solo stato iniziale non certifica il mixing time per tutte le partenze.",
  numeric("Con TV pari a 0,04 e b = 2, quale limite per il bias garantisce il lemma?", .16, "Il prodotto è 2 × 2 × 0,04.")),
n("mcmc", "Teorema MCMC", "73–75", "Come ripartisco la tolleranza tra mescolamento ed errore di stima?",
  t`Sia $P$ la stazionaria di una catena ergodica. Per stimare $\mathbb E_P f$, con $|f|\le b$ e $b>0$, avvia $m$ traiettorie indipendenti e prendi gli stati finali dopo $t$ passi.

Il Teorema 6.21 richiede una soglia sul **numero di traiettorie** e una sulla **durata di ognuna**.

$$\begin{aligned}
m&\ge\frac{8b^2}{\varepsilon^2}\ln\frac{2}{\delta}\\
t&\ge T_Q\!\left(\frac{\varepsilon}{4b}\right)
\end{aligned}$$

Con una tolleranza TV nel dominio di $T_Q$, la media stima $\mathbb E_P f$ entro $\varepsilon$ con probabilità almeno $1-\delta$.`,
  "Metà del budget d’errore va allo scostamento della legge simulata da P, metà alle fluttuazioni della media dei campioni.",
  "Approfondimento. Stati consecutivi di una sola traiettoria possono essere correlati. Il teorema qui applica Hoeffding a repliche indipendenti.",
  choice("Quale modalità di campionamento soddisfa direttamente le ipotesi del Teorema 6.21?", ["m stati consecutivi della stessa corsa.", "m repliche indipendenti, ciascuna portata fino al tempo t.", "Una sola replica a tempo t, riportata m volte."], 1, "Le repliche indipendenti rendono indipendenti i valori finali di f."),
  { proof: t`Poni $\mu_t=\mathbb E_{Q_{\omega_0,t}} f$. Il limite TV garantisce $|\mu_t-\mu|\le2b\varepsilon/(4b)=\varepsilon/2$. Hoeffding con intervallo $[-b,b]$ e soglia $\varepsilon/2$ dà $\Pr(|\widehat\mu-\mu_t|\ge\varepsilon/2)\le2e^{-m\varepsilon^2/(8b^2)}\le\delta$. Combina entrambi con la disuguaglianza triangolare.` }),
n("metropolis", "Metropolis–Hastings su grafo", "76–81", "Come costruisco una catena con stazionaria proporzionale a D?",
  t`Usa un grafo non orientato connesso sul supporto positivo di $D=ZP$, di grado massimo $\Delta$.

Ciascun vicino $\omega'$ è proposto con probabilità $1/(\Delta+1)$ e si accetta con $\min(1,D(\omega')/D(\omega))$. La massa restante va al self-loop.

Il Teorema 6.22 conclude ergodicità e stazionaria $P$.`,
  "I movimenti verso massa maggiore si accettano sempre. I movimenti inversi sono rallentati dal rapporto delle masse. La costante Z si cancella.",
  "Aggiunto. Con due stati adiacenti e D(A)=2, D(B)=6, il passaggio A→B vale 1/2 e B→A vale 1/6. La stazionaria è (1/4, 3/4).",
  numeric("Con Δ = 2, D(ω) = 8 e D(ω′) = 4 per un vicino, qual è la probabilità di transizione? Rispondi a tre decimali.", 1/6, "Proponi il vicino con 1/3 e accetti con 1/2, ottenendo 1/6 ≈ 0,167.", .0005),
  { note: "La dimostrazione della connessione alle pp. 80–81 richiede transizioni positive sugli archi. Per masse nulle, si lavora sul supporto positivo e si richiede un grafo connesso su quel supporto.",
    proof: t`Sull’arco, $D(\omega)Q(\omega,\omega')=\min(D(\omega),D(\omega'))/(\Delta+1)$. L’espressione è simmetrica e dividere per $Z$ dà bilanciamento dettagliato. Le transizioni sugli archi sono positive. Ogni self-loop pesa almeno $1/(\Delta+1)$, quindi la catena è aperiodica.`,
    formula: formula(t`Q(\htmlData{symbol=w}{\omega},\htmlData{symbol=v}{\omega'})=\frac{1}{\htmlData{symbol=d}{\Delta}+1}\min\!\left(1,\frac{D(\htmlData{symbol=v}{\omega'})}{D(\htmlData{symbol=w}{\omega})}\right)`,{w:[t`\omega`,"Stato corrente, di massa D positiva."],v:[t`\omega'`,"Vicino proposto."],d:[t`\Delta`,"Grado massimo del grafo usato per le proposte."]}) }),
n("matching-mcmc", "Campionare matching con una catena", "82–83", "Come evito di proporre moltissimi candidati non validi?",
  t`Usa come stati solo i matching. Due stati sono adiacenti se aggiungono o rimuovono un arco, oppure scambiano due archi incidenti preservando la validità.

Si raggiunge il matching vuoto cancellando archi, perciò il grafo è connesso. Con $D(M)=1$ e $\Delta=|E|$ come maggiorante dei gradi, le transizioni tra vicini sono $1/(\Delta+1)$.

Il risultato citato di Jerrum e Sinclair dà mixing polinomiale per campionare matching.`,
  "La passeggiata resta nello spazio valido e usa mosse locali, invece di pescare fra tutti i sottoinsiemi di archi.",
  "Aggiunto. Partendo da qualunque matching di tre archi, puoi raggiungere lo stato vuoto in tre rimozioni, mantenendo un matching a ogni passo.",
  choice("Quale argomento dimostra la connessione del grafo dei matching?", ["Si può andare da qualsiasi matching al vuoto per cancellazioni e invertire le mosse.", "Il numero di matching è sempre polinomiale.", "Ogni coppia di matching è adiacente."], 0, "I cammini verso lo stato vuoto si concatenano con quelli percorsi in senso inverso."))
]),
chapter("mapreduce", 7, "Algoritmi per il calcolo massivamente parallelo", "MapReduce, prodotti sparsi e join multi-relazionali", ["fondamenti","probabilita"],
  "Segui le coppie chiave-valore dal disco al reducer. La scelta della chiave decide quali dati si incontrano, quante copie attraversano la rete e quale nodo rischia di saturarsi.", [
n("mr-cluster", "Dati distribuiti e recupero dei guasti", "3–8, 13–17", "Quale lavoro si perde quando si guasta un worker?",
  "Un file system distribuito suddivide i file in blocchi e li protegge dai guasti con repliche o codici di ridondanza. Lo scheduler cerca di eseguire il map vicino al blocco da leggere. Nel modello della dispensa il risultato intermedio del map resta sul disco locale, mentre l’output finale del reduce viene scritto nel file system distribuito.",
  "La posizione dell’unica copia utilizzabile di un risultato determina se quel task va rieseguito.",
  "Aggiunto. Se un map ha finito ma il suo disco si guasta prima dello shuffle, il master riassegna il task a un worker che può leggere una replica dell’input.",
  choice("Nel modello del corso quale risultato sopravvive al guasto del worker che lo ha prodotto?", ["L’output di un reduce già scritto nel file system distribuito", "Ogni risultato map sul disco locale", "Lo stato in RAM di un reduce in corso"], 0, "L’output finale è già stato affidato al file system distribuito.")),
n("mr-shuffle", "Map, shuffle, reduce e combiner", "9–18", "Come si contano tutte le occorrenze di una parola distribuite su più dischi?",
  "Map emette coppie intermedie. Lo shuffle riunisce i valori con la stessa chiave. Reduce riceve la chiave e il gruppo di valori. Un combiner può anticipare una parte dell’aggregazione se il risultato resta valido per ogni raggruppamento e ordine.",
  "La somma è associativa e commutativa. Per una media con gruppi di taglie diverse occorre trasmettere sia somma sia conteggio.",
  "Dal PDF. Nel conteggio delle parole un mapper può inviare una sola coppia con la frequenza locale per parola. Il reducer somma le frequenze di tutti i mapper.",
  numeric("Due mapper leggono rispettivamente 4 e 7 occorrenze della stessa parola. Con un combiner per mapper, quanti valori riceve il reducer per quella parola?", 2, "Arrivano due conteggi locali. La loro somma vale 11.")),
n("mr-chiavi", "Scegliere la chiave per prodotti e relazioni", "20–33", "Che cosa deve trovarsi sullo stesso reducer?",
  t`Per $y=Av$ il mapper legge $a_{ij}$ e invia $(i,a_{ij}v_j)$. Reduce somma per riga. Se $v$ supera la memoria, si dividono il vettore in segmenti e la matrice in strisce di colonne corrispondenti.

Una relazione è un insieme di tuple. Per una proiezione si usa come chiave la tupla proiettata e se ne emette una copia per gruppo. Per l’intersezione si usa la tupla intera e si verifica la presenza di entrambe le provenienze. Per il join naturale di $R(A,B)$ e $S(B,C)$ si usa $B$ e si conservano le etichette delle relazioni. Per una media per gruppo la chiave è il valore degli attributi di raggruppamento.`,
  "La chiave identifica l’informazione condivisa. I valori devono conservare tutto ciò che serve a costruire il risultato.",
  "Aggiunto. Due tuple di R e tre di S con lo stesso B formano sei combinazioni. Il reducer abbina ogni A a ogni C di quel gruppo.",
  choice("Quale chiave raccoglie i contributi parziali alla stessa entrata del prodotto matrice-vettore?", ["La colonna j", "La riga i", "Il valore del coefficiente"], 1, "Tutti i prodotti della riga i contribuiscono alla stessa coordinata di uscita.")),
n("mr-prodotto", "Moltiplicare due matrici sparse", "34–36, 43–50", "Che cosa cambia passando da due round a uno?",
  t`Per $A$ di forma $\ell\times m$ e $B$ di forma $m\times n$, il primo round raggruppa per $j$ e genera i prodotti non nulli $a_{ij}b_{jk}$. Il secondo raggruppa per $(i,k)$ e somma. In un round solo, ogni $a_{ij}$ va a tutte le $n$ chiavi $(i,k)$ e ogni $b_{jk}$ a tutte le $\ell$ chiavi $(i,k)$. Il reducer abbina per $j$.

Supponiamo che le entrate siano non nulle indipendentemente con probabilità $p$ in $A$ e $q$ in $B$. Contando gli input di tutti i task, i costi attesi sono

$$\begin{aligned}
C_2 &= 2p\ell m+2qmn+2pq\ell mn \\
C_1 &= p\ell m+qmn+(p+q)\ell mn .
\end{aligned}$$`,
  "Nella versione a due round un prodotto intermedio esiste soltanto se esistono entrambi i fattori. In un round le copie partono prima di sapere se troveranno il fattore corrispondente.",
  t`Aggiunto. Con $\ell=m=n=100$ e $p=q=0{,}01$ i costi attesi sono 600 e 20 200 coppie rispettivamente.`,
  numeric("Nel metodo a un round, se B ha 8 colonne, a quanti reducer viene inviata ciascuna entrata memorizzata di A?", 8, "Va a tutte le colonne di uscita per la sua riga.")),
n("mr-carico", "Round, comunicazione e carico massimo", "38–41, 47–49, 51–55", "Perché ridurre il traffico può allungare il lavoro di un singolo nodo?",
  t`Il costo di comunicazione del corso somma le taglie degli input di tutti i task. Il tasso di replica divide il numero di coppie emesse dai map per la taglia dell’input. Il carico massimo è il maggiore input ricevuto da un singolo reducer.

Con matrici quadrate dense di lato $n$, dividi le righe di $A$ e le colonne di $B$ in $s$ strisce uguali, con $s$ divisore di $n$. I reducer sono $s^2$. Ogni entrata è replicata $s$ volte. Il costo è $2n^2(1+s)$ e il carico per reducer è $2n^2/s$.`,
  t`Nel caso sparso delle pp. 47–49, i carichi medi per chiave sono $p\ell+qn$ e $pqm$ nei due round, oppure $(p+q)m$ nel round unico. Per $R$ chiavi con carico medio $\mu$, Chernoff e union bound limitano la probabilità di superare $(1+\varepsilon)\mu$ in almeno una chiave a $R\exp(-\varepsilon^2\mu/3)$ per $0<\varepsilon\le1$. Con media piccola il limite può essere inutile.`,
  "Aggiunto. Con matrici dense 12 × 12 e tre strisce, ciascun reducer riceve quattro righe e quattro colonne, ossia 96 entrate.",
  numeric("Con 6 strisce per matrice, quanti reducer calcolano i blocchi di uscita?", 36, "Occorre una chiave per ogni coppia di strisce.")),
n("mr-ipercubo", "Join multiway con l’algoritmo Hypercube", "57–65", "Dove si incontrano le proiezioni di una tupla completa?",
  t`Assegna a ogni attributo $A_j$ uno share $s_j$ e una funzione hash verso $[s_j]$. Ci sono $s=\prod_j s_j$ reducer. Una tupla della relazione $R_i$ fissa le coordinate hash dei suoi attributi $I_i$ e viene inviata a tutte le combinazioni delle coordinate mancanti. Ogni reducer calcola il join naturale locale.

Il Lemma 7.3 segue in entrambe le direzioni. Ogni risposta locale usa tuple delle relazioni originali. Viceversa, per una risposta globale, il vettore degli hash di tutti i suoi attributi individua il reducer che riceve ogni proiezione necessaria.`,
  t`Una tupla di $R_i$ genera $\prod_{j\notin I_i}s_j$ copie. Il tasso di replica complessivo è la media di questi prodotti pesata con le cardinalità $|R_i|$.`,
  t`Dal PDF. Con share $(4,3,2)$ la tupla $(67,48)$ di $R_1(A_1,A_2)$ raggiunge $(3,3,1)$ e $(3,3,2)$. Nella prima cella incontra le tuple che completano $(67,48,13)$.`,
  numeric("Con share (4,3,2), quante copie genera una tupla che contiene soltanto il secondo e il terzo attributo?", 4, "La prima coordinata è libera e può assumere quattro valori."),
  {note:"A p. 60 l’intestazione della terza tabella ripete R₂. Lo schema e l’esempio a p. 61 identificano la relazione come R₃."}),
n("mr-skew", "Share, carico atteso e skew", "64–72", "Quando il carico medio descrive anche la cella più affollata?",
  t`Poniamo $m_i=|R_i|$. Con hash uniformi indipendenti fra attributi, la probabilità che una tupla di $R_i$ raggiunga una cella fissata è il reciproco del prodotto degli share dei suoi attributi. Sommando sulle tuple si ottiene il carico atteso.

@formula

La linearità dell’attesa vale anche quando tuple diverse condividono valori. Il Teorema 7.5 dà, nel regime della dispensa con relazioni grandi rispetto al numero di reducer, il limite con alta probabilità $O(\sum_i m_i/\min_{j\in I_i}s_j)$ sul massimo.

Per ogni sottoinsieme $J\subseteq I_i$, la condizione **skew-free** richiede che ciascuna tupla proiettata su $J$ compaia al più $m_i/\prod_{j\in J}s_j$ volte. Il Teorema 7.6 limita allora il massimo a $O(L\log^k s)$ con alta probabilità, per $k$ attributi. A numero di reducer fissato si scelgono share interi cercando di ridurre $L$.`,
  "Molte tuple con lo stesso valore finiscono nella stessa fetta dell’ipercubo. La condizione di frequenza controlla la concentrazione anche su combinazioni di attributi.",
  t`Dal PDF. Nel join triangolare con cardinalità $10^{11},10^{10},10^{11}$ e share $(100,10,10)$, ciascuna relazione contribuisce $10^8$ al carico atteso, per un totale di $3\cdot10^8$.`,
  numeric("Una relazione di 960 tuple usa due attributi con share 4 e 3. Qual è il suo contributo al carico atteso di un reducer?", 80, "Ciascuna tupla raggiunge una cella fissata con probabilità 1/12."))
])
];

const sources = [
  ["ds-chap00-handout.pdf", 16, "Introduzione e programma del corso"],
  ["ds-notation.pdf", 8, "Scheda di notazione"],
  ...chapters.slice(1).map((item, i) => [item.pdf, [105,59,42,42,86,83,72][i], item.title + " · slide e note"])
];

const revision = [
  ["Concentrazione", t`$\Pr(|\bar X-\mathbb E\bar X|\ge d)\le2e^{-2nd^2/(b-a)^2}$`, "Hoeffding per osservazioni i.i.d. limitate. Chernoff se lo scarto è relativo alla media di conteggi."],
  ["Decision tree", t`$G=H(P)-\sum_x (|S_{A=x}|/|S|)H(P_{A=x})$`, "Scegli la feature col guadagno massimo. Ricorda i pesi delle foglie."],
  ["Separatori", t`$\gamma=\min_i |\langle\mathbf w,\mathbf x_i\rangle|/\|\mathbf w\|$`, "Perceptron per consistenza, SVM per margine, logistica per punteggi e log-loss."],
  ["PAC", t`$m\ge\ln(|\mathcal H|/\delta)/\varepsilon$`, t`Vale per consistenza con classe finita. La garanzia agnostica ha ordine $1/\varepsilon^2$ e si confronta con la migliore ipotesi della classe.`],
  ["MWU e Exp3", t`$p_a=(1-\gamma)w_a/\sum_r w_r+\gamma/n$`, "MWU vede tutte le perdite. Exp3 vede il solo premio scelto e forza esplorazione."],
  ["Riduzione", t`$k=O(\varepsilon^{-2}\ln n)$ (JL), $C=A^\top A$ (PCA)`, "JL conserva distanze tra punti fissati. PCA conserva varianza. Il clustering spettrale usa gli autovettori del Laplaciano dal basso."],
  ["MapReduce", t`$L=\sum_i |R_i|/\prod_{j\in I_i}s_j$`, "Carico atteso di una cella Hypercube. Gli attributi presenti fissano la cella, quelli mancanti determinano il numero di copie."],
  ["Campionamento", t`$a=Z/\sum\Delta$, $\operatorname{dist}_{TV}=\frac12\|P-P'\|_1$`, "Rejection produce campioni esatti a costo 1/a in media. MCMC controlla il bias tramite il mixing time."]
];

const mainFormulas = {
  "mr-skew": formula(t`\htmlData{symbol=load}{L}=\sum_i\frac{\htmlData{symbol=size}{m_i}}{\prod_{j\in\htmlData{symbol=attrs}{I_i}}\htmlData{symbol=share}{s_j}}`, {
    load:["L","Numero atteso di tuple ricevute da una cella."], size:["m_i","Numero di tuple nella relazione i."],
    attrs:["I_i","Indici degli attributi presenti nella relazione i."], share:["s_j","Numero di partizioni hash dell’attributo j."]
  }),
  hoeffding: formula(t`\Pr(|\htmlData{symbol=x}{\bar X_n}-\mathbb E\htmlData{symbol=x}{\bar X_n}|\ge\htmlData{symbol=d}{d})\le2\exp\!\left(-\frac{2\htmlData{symbol=n}{n}\htmlData{symbol=d}{d}^2}{(\htmlData{symbol=b}{b}-\htmlData{symbol=a}{a})^2}\right)`,{
    x:[t`\bar X_n`,"Media dei campioni."],d:["d","Tolleranza additiva sulla media."],n:["n","Numero di osservazioni i.i.d."],a:["a","Estremo inferiore per ogni osservazione."],b:["b","Estremo superiore per ogni osservazione."]
  }),
  "information-gain": formula(t`\htmlData{symbol=g}{G(S,A)}=H(P)-\sum_{x\in D_A}\frac{|\htmlData{symbol=s}{S_{A=x}}|}{|S|}\,H(\htmlData{symbol=p}{P_{A=x}})`,{
    g:["G(S,A)","Riduzione di entropia per lo split sull’attributo A."],s:[t`S_{A=x}`,"Esempi del nodo con valore x per A."],p:[t`P_{A=x}`,"Legge delle etichette nel ramo x."]
  }),
  perceptron: formula(t`\htmlData{symbol=w}{\mathbf w}\gets\htmlData{symbol=w}{\mathbf w}+\htmlData{symbol=y}{y}\,\htmlData{symbol=x}{\mathbf x}`,{
    w:[t`\mathbf w`,"Vettore dei pesi del separatore."],x:[t`\mathbf x`,"Esempio appena classificato male o posto sul confine."],y:["y","Etichetta vera, −1 oppure +1."]
  }),
  centroidi: formula(t`\sum_{\htmlData{symbol=j}{j}=1}^{k}\sum_{\htmlData{symbol=x}{\mathbf x}\in\htmlData{symbol=c}{C_j}}\|\htmlData{symbol=x}{\mathbf x}-\htmlData{symbol=z}{\mathbf z_j}\|^2`,{
    j:["j","Indice del cluster, da 1 a k."],x:[t`\mathbf x`,"Punto assegnato al cluster."],c:[t`C_j`,"Insieme dei punti del gruppo j."],z:[t`\mathbf z_j`,"Centro del gruppo j."]
  }),
  "bound-realizzabile": formula(t`\htmlData{symbol=m}{m}\ge\frac{1}{\htmlData{symbol=e}{\varepsilon}}\ln\frac{|\htmlData{symbol=h}{\mathcal H}|}{\htmlData{symbol=d}{\delta}}`,{
    m:["m","Numero di esempi di training."],e:[t`\varepsilon`,"Massimo errore vero tollerato."],h:[t`\mathcal H`,"Classe finita di ipotesi."],d:[t`\delta`,"Probabilità di fallimento del bound."]
  }),
  exp3: formula(t`\htmlData{symbol=p}{p_a^{(s)}}=(1-\htmlData{symbol=g}{\gamma})\frac{\htmlData{symbol=w}{w_a^{(s)}}}{\sum_r\htmlData{symbol=w}{w_r^{(s)}}}+\frac{\htmlData{symbol=g}{\gamma}}{\htmlData{symbol=n}{n}}`,{
    p:[t`p_a^{(s)}`,"Probabilità di scegliere il braccio a al turno s."],g:[t`\gamma`,"Massa totale dedicata all’esplorazione uniforme."],w:[t`w_a^{(s)}`,"Peso di un braccio prima della scelta."],n:["n","Numero di bracci."]
  }),
  jl: formula(t`(1-\htmlData{symbol=e}{\varepsilon})\|\htmlData{symbol=x}{\mathbf x}-\htmlData{symbol=y}{\mathbf y}\|\le\|\htmlData{symbol=u}{U}\htmlData{symbol=x}{\mathbf x}-\htmlData{symbol=u}{U}\htmlData{symbol=y}{\mathbf y}\|\le(1+\htmlData{symbol=e}{\varepsilon})\|\htmlData{symbol=x}{\mathbf x}-\htmlData{symbol=y}{\mathbf y}\|`,{
    e:[t`\varepsilon`,"Distorsione relativa tollerata."],u:["U","Matrice gaussiana di proiezione con normalizzazione 1/√k."],x:[t`\mathbf x`,"Primo punto fissato."],y:[t`\mathbf y`,"Secondo punto fissato."]
  }),
  laplaciano: formula(t`\htmlData{symbol=v}{\mathbf v}^{\top}\htmlData{symbol=l}{L}\htmlData{symbol=v}{\mathbf v}=\tfrac12\sum_{i,j}\htmlData{symbol=s}{S_{ij}}(\htmlData{symbol=v}{v_i}-\htmlData{symbol=v}{v_j})^2`,{
    v:[t`\mathbf v`,"Vettore di valori associati ai vertici. A destra compaiono le sue coordinate."],l:["L","Laplaciano della matrice di similarità."],s:[t`S_{ij}`,"Peso del legame tra i e j."]
  }),
  rejection: formula(t`\begin{aligned}
\htmlData{symbol=p}{\Pi(\omega)}&=\frac{\htmlData{symbol=d}{\Delta(\omega)}}{\sum_{u\in\Omega}\htmlData{symbol=d}{\Delta(u)}}\\[3pt]
\Pr(\text{accetta}\mid\omega)&=\frac{\htmlData{symbol=f}{D(\omega)}}{\htmlData{symbol=d}{\Delta(\omega)}}
\end{aligned}`,{
    p:[t`\Pi(\omega)`,"Massa della proposta sul candidato ω."],d:[t`\Delta`,"Maggiorante puntuale della massa non normalizzata D."],f:["D","Massa bersaglio a meno della costante di normalizzazione."]
  }),
  mixing: formula(t`\htmlData{symbol=m}{T_Q(\eta)}=\min\!\left\{\htmlData{symbol=t}{t}:\max_{\omega_0\in\Omega}\operatorname{dist}_{TV}(\htmlData{symbol=q}{Q_{\omega_0,t}},\htmlData{symbol=p}{Q_\infty})\le\htmlData{symbol=e}{\eta}\right\}`,{
    m:[t`T_Q(\eta)`,"Primo tempo con distanza al più η per tutte le partenze."],t:["t","Numero di transizioni provato."],q:[t`Q_{\omega_0,t}`,"Legge al passo t partendo da ω₀."],p:[t`Q_\infty`,"Distribuzione stazionaria."],e:[t`\eta`,"Tolleranza in variazione totale."]
  })
};

// Una frase per identificare ogni formula principale senza dover leggere il riquadro.
const formulaCaptions = {
  "mr-skew": ["Carico atteso di una cella", "Ogni relazione contribuisce in proporzione alla sua cardinalità e alla probabilità che una tupla raggiunga la cella."],
  norme: ["Norma euclidea", "Calcola la lunghezza del vettore come radice del suo prodotto scalare con se stesso."],
  "markov-chebyshev": ["Disuguaglianza di Chebyshev", "Limita la probabilità di uno scarto dalla media usando la varianza e il quadrato della soglia."],
  hoeffding: ["Disuguaglianza di Hoeffding a due code", "Limita la probabilità che la media di campioni indipendenti e limitati si discosti dal proprio valore atteso."],
  entropia: ["Entropia di Shannon", "Calcola l’informazione media di un esito in bit, pesando la sorpresa di ciascun esito per la sua probabilità."],
  "information-gain": ["Guadagno informativo", "Sottrae all’entropia iniziale la media delle entropie dei rami dopo lo split."],
  iperpiani: ["Classificatore lineare con bias", "Il segno del punteggio indica su quale lato dell’iperpiano si trova il punto. Il valore zero indica il confine."],
  perceptron: ["Aggiornamento del Perceptron", "Corregge i pesi dopo un errore aggiungendo il vettore dell’esempio moltiplicato per la sua etichetta."],
  centroidi: ["Costo del clustering a centroidi", "Somma le distanze euclidee al quadrato tra ogni punto e il centro del suo gruppo."],
  "pac-garanzia": ["Garanzia PAC", "Il campione casuale deve produrre, con la confidenza richiesta, un’ipotesi il cui errore vero rientra nella tolleranza."],
  "bound-realizzabile": ["Soglia campionaria per ipotesi consistenti", "Indica quanti esempi bastano per escludere con alta probabilità che un’ipotesi con errore vero elevato risulti consistente."],
  "mwu-loss": ["Aggiornamento dei pesi moltiplicativi", "Riduce il peso di ciascun esperto in proporzione alla perdita osservata, che compare all’esponente."],
  exp3: ["Probabilità di scelta in Exp3", "Combina il peso relativo del braccio con una componente uniforme che garantisce esplorazione."],
  jl: ["Garanzia di distanza di Johnson–Lindenstrauss", "La distanza tra i due punti proiettati rimane tra i fattori 1 − ε e 1 + ε della distanza originale."],
  pca: ["Covarianza e componenti principali", "Costruisce la matrice di covarianza dai dati centrati. Le sue direzioni proprie danno le componenti principali e gli autovalori misurano la varianza lungo di esse."],
  laplaciano: ["Energia del Laplaciano", "Somma le differenze quadratiche fra vertici, pesate per la loro similarità. Il fattore ½ compensa il doppio conteggio."],
  rejection: ["Proposta e accettazione nel rejection sampling", "La maggiorante genera la proposta, poi il rapporto tra bersaglio e maggiorante stabilisce la probabilità di accettare il candidato."],
  transizioni: ["Distribuzione dopo t passi", "Fa evolvere la legge iniziale applicando la matrice di transizione una volta per ogni passo."],
  mixing: ["Tempo di mescolamento", "Cerca il primo passo in cui la distanza dalla distribuzione stazionaria è entro la tolleranza per ogni stato iniziale."],
  metropolis: ["Transizione Metropolis–Hastings verso un vicino", "Moltiplica la probabilità di proporre il vicino per quella di accettarlo, ricavata dal rapporto tra le masse dei due stati."]
};

const inlineFormulaDescriptions = new Map([
  [t`\varnothing`, "Insieme vuoto."],
  [t`[n]`, "Gli interi da 1 a n inclusi."],
  [t`\mathbb N`, "Numeri naturali, incluso lo zero nella convenzione del corso."],
  [t`\mathbb Z`, "Numeri interi."],
  [t`\mathbb R`, "Numeri reali."],
  [t`\mathbb R^\ell`, "Spazio dei vettori reali con ℓ coordinate."],
  [t`A^\top`, "Trasposta di A, ottenuta scambiando righe e colonne."],
  [t`\log`, "Logaritmo in base 2 nella convenzione del corso."],
  [t`\ln`, "Logaritmo naturale, in base e."],
  [t`F_X(x)`, "Funzione di ripartizione. Dà la probabilità che X sia minore o uguale a x."],
  [t`\mathbb E X`, "Valore atteso della variabile aleatoria X."],
  [t`\operatorname{Var}(X)`, "Varianza di X. È la media del quadrato delle distanze dal valore atteso."],
  [t`\bar X_n`, "Media delle prime n osservazioni."],
  [t`I(A)`, "Informazione dell’evento A, in bit."],
  [t`H(P)`, "Entropia della distribuzione P, in bit."],
  [t`H(X)`, "Entropia della distribuzione della variabile aleatoria X, in bit."],
  [t`\operatorname{err}_T(h)`, "Errore empirico dell’ipotesi h sul campione T."],
  [t`\operatorname{err}_{\mathcal D}(h)`, "Rischio vero di h sotto la distribuzione generatrice dei dati."],
  [t`\rho(A)`, "Raggio spettrale di A, cioè il massimo modulo fra i suoi autovalori."],
  [t`\boldsymbol\pi Q=\boldsymbol\pi`, "Equazione di stazionarietà. Una transizione lascia invariata la distribuzione π."]
]);
