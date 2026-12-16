# I miei soldi

App per telefono, in italiano e in euro, per seguire spese, budget e risparmi.
Si installa sulla schermata Home come un'app, funziona anche offline e **salva tutto solo sul dispositivo** (IndexedDB): niente server, account o collegamenti alla banca. Usa solo HTML, CSS e JavaScript, senza librerie esterne e senza bisogno di compilare.

## Funzioni

- **Home**: «Puoi ancora spendere», con la cifra al giorno per i giorni rimasti, poi entrate, uscite e saldo del mese. Il pannello «Come lo calcolo» mostra ogni voce del conto.
- **Aggiunta rapida**: tastierino, categoria con un tocco, Oggi/Ieri/data e nota facoltativa.
- **Categorie modificabili** con budget mensile e avviso all'80% e al 100%.
- **Spese ricorrenti**: ogni mese, ogni 2, 3 o 6 mesi, o una volta l'anno. Si registrano da sole alla scadenza, oppure «da confermare» per le bollette che cambiano.
- **Obiettivi di risparmio**: importo, scadenza e quota mensile necessaria, arrotondata al centesimo per eccesso. Versamenti e prelievi.
- **Grafici**: ciambella per categoria e confronto con il mese precedente, sullo stesso periodo o sul mese intero.
- **Importazione dell'estratto conto** da CSV, Excel `.xlsx` o il finto `.xls` in HTML che esportano molte banche:
  - riconosce le colonne, anche con Dare/Avere;
  - mostra l'anteprima e suggerisce le categorie, imparando dalle tue correzioni;
  - controlla i doppioni.
- **Esportazione CSV** per Excel italiano, **backup JSON** e ripristino.
- **Dati di esempio** segnati «Esempio» ed eliminabili con un tocco.

## Regole sugli importi

Tutti gli importi sono **centesimi interi**:
- i testi come `1.234,56`, `-12,5`, `(45,30)` o `45,30-` si leggono cifra per cifra, senza passare dai numeri decimali;
- le celle numeriche di Excel si ripuliscono con 15 cifre significative (`0.1+0.2` diventa `0,30 €`).

## Struttura

```
index.html            pagina unica (Home, Movimenti, Obiettivi, Altro)
css/styles.css        stile, tema chiaro e scuro
js/money.js           centesimi, formato €, date (funzioni pure)
js/calc.js            saldo, «puoi ancora spendere», budget, ricorrenti, obiettivi (funzioni pure)
js/importer.js        CSV/HTML, riconoscimento colonne, categorie suggerite, doppioni (funzioni pure)
js/xlsx-lite.js       lettore .xlsx minimo (ZIP + XML), senza librerie
js/db.js              IndexedDB
js/demo.js            dati di esempio
js/charts.js          ciambella SVG
js/app.js             interfaccia
sw.js                 service worker (offline)
tests/                test con node:test
```

## Provare e testare

```bash
python3 -m http.server 8080     # poi apri http://localhost:8080
node --test tests/*.test.js     # test di importi, calcoli e importazione
```

## Pubblicazione

Come «Il mio percorso»: a ogni push su `main` il workflow `.github/workflows/static.yml` esegue i test e pubblica il sito su GitHub Pages.
L'indirizzo è `https://mattiamarcocappelletti-byte.github.io/i-miei-soldi/`.
Prima volta: rendi pubblico il repository, poi in Settings → Pages scegli Source = «GitHub Actions».

## Limiti noti

- Il vecchio formato binario Excel 97-2003 (`.xls` vero) non è supportato. L'app lo riconosce e chiede di salvarlo come `.xlsx` o CSV.
- I dati vivono nel browser del telefono: se li cancelli o cambi telefono, serve il backup.
