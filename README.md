# Aireado - bundle do analizy

Snapshot dwóch projektów składających się na **Aireado** - niezależny, local-first
zestaw narzędzi, który czyni strony WWW czytelnymi i cytowalnymi przez AI
(ChatGPT, Claude, Perplexity, Gemini). Spakowane razem, żeby można było je
przeanalizować jednym klonem na innej maszynie / sesji Claude Code.

> Pozycjonowanie: **"Don't guess if AI can read your site. Prove it, then fix it."**

## Co jest w środku

```
aireado-bundle/
├── ai-web-stack/        # orkiestrator `aiweb` + strona sprzedażowa (EN/PL/DE)
│   ├── cli/aiweb.mjs            # CLI: report / prove / badge / fix
│   ├── cli/lib/report.mjs       # silnik raportu (white-label HTML, before/after,
│   │                            #   competitor, badge, changelog) - PURE, testowalny
│   ├── cli/lib/report.test.mjs  # 15 testów
│   └── site/{index,pl/index,de/index}.html  # landing, dogfood 100/100
├── ai-layer/            # pakiet npm (silnik napraw): structure + JSON-LD + audyt
│   ├── src/                     # detector, audit, generators, enhancer, middleware, license
│   ├── dist/                    # zbudowany pakiet (gotowy do importu przez aiweb)
│   └── tests/                   # 82 testy (vitest)
└── sample-report.html   # przykładowy white-label raport (otwórz w przeglądarce)
```

## Dwa produkty, jedna pętla

1. **LLM-Lens** (osobne repo, tu nieujęte) - MIERZY jak AI widzi/rozumie/cytuje stronę
   (render-diff + lokalny LLM-sędzia). Free, lokalnie, $0.
2. **ai-layer** - NAPRAWIA strukturę, którą AI faktycznie czyta: semantyczny HTML,
   Schema.org JSON-LD, flaga SPA/render, citation-worthiness (Princeton KDD 2024).
   MIT core, Pro $49, Agency $199.
3. **aiweb** (ai-web-stack) - spina oba w jeden **client-ready raport**:
   measure -> fix -> **prove** (before/after + competitor + badge), z brandingiem agencji.

## Jak uruchomić / sprawdzić

```bash
# ai-layer: build + testy
cd ai-layer && npm install && npm run build && npm test      # 82 testów

# ai-web-stack: testy silnika raportu
cd ../ai-web-stack && npm test                               # 22 testy

# wygeneruj client-ready raport (struktura audytu = czysty Node, bez Pythona)
AILAYER_DIST="$PWD/../ai-layer/dist/index.js" \
  node cli/aiweb.mjs report https://example.com --html --brand="Studio" --vs=stripe.com

# podgląd strony
cd site && python3 -m http.server 8099                       # http://localhost:8099
```

## Model biznesowy (do pobrania, nie subskrypcja)

Open-core, offline licencja Ed25519 (klucz publiczny w `ai-layer/src/license/keys.ts`,
prywatny NIGDY nie shipuje). ICP = **agencje**: jedna licencja Agency $199 = nielimitowane
strony klientów, white-label, competitor comparison, prawo do odsprzedaży, vs cloud-SaaS
$400-828/mc metrowane per domena.

## Co analizować (kontekst sesji, w której to powstało)

Ten snapshot to stan po sesji udoskonaleń (10 punktów): white-label raport, before/after
proof, competitor batch, badge, repozycjonowanie z dala od llms.txt (crawlery AI go ignorują),
tier Agency, plain-language changelog dla deva klienta, parytet PL/DE, gwarancja.
Wersje: ai-layer 0.3.0, ai-web-stack 0.2.0. Wszystkie testy zielone, strony dogfood 100/100.

Dobre kierunki krytyki dla innego Claude Code: walidacja popytu na tier Agency,
head-to-head moatu (comprehension) vs Adobe LLM Optimizer / LLMrefs, ścieżka do PDF
bez ciężkich zależności, pokrycie testami warstwy CLI (`aiweb.mjs` nie ma testów jednostkowych).
