# Aireado - sesja RAG (2026-05-29)

> Kanoniczna baza wiedzy całej sesji. Nowy Claude czytając ten plik + kod ma komplet,
> by kontynuować bez kontekstu z czatu. Superseduje `ai-layer/docs/SESSION-2026-05-29-produkt.md`.

## 1. Co to jest

**Aireado** - niezależny projekt (NIE Vidok Studio), marka-parasol dla dwóch local-first
narzędzi czyniących strony czytelnymi i cytowalnymi przez AI. Pozycjonowanie:
**"Don't guess if AI can read your site. Prove it, then fix it."**

- **LLM-Lens** (`~/Desktop/Claude/LLM-Lens/`) - MIERZY jak ChatGPT/Claude/Perplexity widzą,
  rozumieją i cytują stronę. Render-diff + lokalny LLM-sędzia (qwen2.5:14b). Free, lokalne, $0.
- **ai-layer** (`~/Projekty/ai-layer/`) - NAPRAWIA: generuje llms.txt, A2A agent-card, MCP,
  JSON-LD, audyt 0-100, 4 middleware. Pakiet npm, rdzeń MIT, Pro $49 / Team $199.
- **aiweb** (`~/Projekty/ai-web-stack/cli/`) - orkiestrator spinający oba w jeden raport
  (measure -> fix -> re-measure). `aiweb report <url> [--deep --json --md]`.

## 2. Decyzje (zatwierdzone przez Nicolasa)

1. Produkt, nie usługa; open-core; zero kosztu utrzymania (Polar MoR / offline license).
2. Nazwa marki = **Aireado** (aireado.com WOLNE, npm wolne, brak konfliktu). Wcześniej robocza Citeon, odrzucona.
3. Projekt niezależny - usunięto wszelkie "Vidok Studio".
4. Walidacja "czy idealne" = przez realne audyty AI-friendliness (nie synthetic-research).
5. i18n: dev tool/docs EN; strona usługowa DE + PL (najwyższy ROI), FR faza 2.
6. Płatności: oba Stripe i Polar gotowe do plug-in - decyzja providera odłożona (Polar = MoR/VAT za Ciebie ~4%; Stripe = taniej ~2.9% ale Ty rozliczasz VAT).

## 3. Dane / config

- Domeny: aireado.com (marka, wolne), ai-layer.dev (produkt). Preview lokalny: 8099 (Aireado) + 8088 (ai-layer).
- Licencja offline Ed25519: klucz publiczny wbudowany w `ai-layer/src/license/keys.ts`; prywatny w `~/.ai-layer-signing/private.pem` (chmod600, poza repo). Format `AIL1.<payloadB64url>.<sigB64url>`.
- Pricing: Free $0 / Pro $49 jednorazowo/strona / Team $199 (nielimit + white-label).
- Cennik konkurencji (research): GEO SaaS $99-828/mc (Profound/Peec/Otterly/Scrunch/Ahrefs Brand Radar); free generatory llms.txt to wrappery nad płatnym API (Firecrawl/Parallel).
- Scoring LLM-Lens: 0.30 Vis(gate) + 0.15 Ext + 0.15 Struct + 0.25 Comp + 0.15 Cit. Modele: qwen2.5:14b judge, llama3.2:3b light, llama3.2-vision, nomic-embed.
- Fonty self-hostowane: `ai-web-stack/site/fonts/` (Satoshi + Instrument Serif, 8 woff2, ~164KB), też skopiowane do ai-layer/site/fonts. Zero zewnętrznych CDN.

## 4. Mapa plików (co gdzie)

**ai-layer/** (produkt npm v0.2.0)
- `src/` - detector, clean/audit (z leverami Princeton + SPA_RISK, info-level), generators, enhancer, mcp, middleware, license/, cli/
- `api/{polar-webhook.js, stripe-webhook.js}` + `scripts/{polar-webhook.mjs, stripe-webhook.mjs, sign-license.mjs, lib/{sign.mjs, promo.mjs}}`
- `promos.sample.json` (kody rabatowe), `docs/{PAYMENTS.md, POLAR-SETUP.md}`, `tests/` (82 vitest)
- `site/` - landing ai-layer (100/100) + privacy/cookies + robots.txt + sitemap.xml + favicon.svg + og.svg + fonts/

**ai-web-stack/** (marka Aireado + orkiestrator)
- `cli/{aiweb.mjs, lib/{report.mjs, report.test.mjs, inquiry.mjs, inquiry.test.mjs}}` (15 node:test)
- `api/inquiry.js` (formularz zapytań -> Resend)
- `site/` - landing Aireado (100/100) + `de/` + `pl/` (hreflang, przełącznik) + privacy/cookies + robots/sitemap/favicon/og + fonts/
- `docs/{GTM-PLAN.md, SESSION-RAG-2026-05-29.md}`

**LLM-Lens/** - `~/Desktop/Claude/LLM-Lens/` (llm_lens.py, config.json, KNOWLEDGE.md, DESIGN.md)

## 5. Stan UI/jakości stron
- Oba landingi: dark-editorial, Satoshi + Instrument Serif italic akcenty, jeden lime akcent, grain+glow, **cząstki reagujące na kursor** (canvas), mobile **hamburger nav**, **scrollspy** (aktywna sekcja), terminal+gauge, bento. Audyt **100/100**.
- Formularz inquiry: pola z labelami (audyt 100), honeypot, zgoda RODO, graceful (natywny POST fallback).
- 0 em-dashy w treści; PL/DE z prawidłowymi diakrytykami.

## 6. Problemy -> naprawy (w sesji)
- synthetic-research crash (qwen14b + RAM) -> porzucone na rzecz audytów stron.
- Brak średnika przed IIFE w JS -> cząstki+formularz nie działały -> dodane `;`.
- Scrollspy IO z wąską strefą gubił się w przerwach -> przepisany na scroll-handler.
- Strony PL/DE pierwotnie bez diakrytyk (ASCII) -> przepisane z ł/ą/ż, ü/ö/ß.
- `--muted:#9b9 ba6` (spacja w hex) -> naprawione.
- Łączniki " - " (AI-tell) -> 54 zamienione na przecinki/dwukropki.

## 7. Otwarte / na poniedziałek (wymaga domeny / akcji zewnętrznej)
- Rejestracja **aireado.com**.
- Deploy Vercel ×2 (vercel.json gotowe, cleanUrls + outputDirectory site + cache fontów).
- Produkty Pro/Team + kupony w **Polar LUB Stripe** (oba wpięte - patrz `ai-layer/docs/PAYMENTS.md`), env (`*_WEBHOOK_SECRET`, `AI_LAYER_SIGNING_KEY`, `RESEND_API_KEY`, `INQUIRY_TO`).
- Dane podmiotu w legal ([adres], [NIP], [email] - jawne placeholdery w privacy.html).
- `npm publish ai-layer` (prepublishOnly: typecheck+test+build) + repo GitHub + OSS LLM-Lens.
- og.svg -> PNG (SVG og-image nie renderuje się na Twitter/FB/LinkedIn).
- Decyzja Stripe vs Polar.

## 8. Wzrostowe (z researchu, opcjonalne)
- README hero GIF z `aiweb audit`. Raport "State of AI-Readability 2026". Darmowy viral SPA-check. ai-layer jako MCP/Skill. Consulting DE/PL (oferta na stronach /de /pl). Hosted monitoring = jedyna ścieżka do recurring MRR (ma koszt infry, odłożone).

## 9. Lekcje
- HARD-GATE działał: nic nie zdeployowane/opublikowane bez jawnej zgody.
- Dogfooding (strony audytują się własnym ai-layer = 100/100) to mocny dowód sprzedażowy.
- Local-first + comprehension measurement = realny moat (nikt inny tego nie spina za $0).
- Zarządzanie kontekstem: research przez workflow (osobny kontekst), checkpointy, RAG do pamięci - utrzymało jakość mimo bardzo długiej sesji.

## 10. Testy (ostatni stan)
- ai-layer: **82 vitest** (detector/audit/geo/generators/json-ld/enhancer/edge/sitemap/readability/license/polar-webhook/stripe-webhook/promo). build OK, tsc exit 0.
- ai-web-stack: **15 node:test** (report + inquiry).
- 4 strony (EN/DE/PL/ai-layer) audyt 100/100. CLI e2e aiweb działa. LLM-Lens light run działa.
