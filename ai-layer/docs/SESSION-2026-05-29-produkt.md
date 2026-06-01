# ai-layer - sesja produktyzacji (2026-05-29)

> RAG sesji: z pakietu npm v0.1.0 zrobiono sprzedawalny produkt open-core v0.2.0.
> Status: kod gotowy i zweryfikowany (build/typecheck/48 testów/CLI e2e). Walidacja
> syntetyczna PRZERWANA (crash MCP). Bez push/publish (czeka na jawne "publikuj").

## Podsumowanie

ai-layer (`~/Projekty/ai-layer/`) to pakiet npm czyniący dowolną stronę czytelną
dla AI (llms.txt, agent-card A2A, MCP, JSON-LD, audyt 0-100, 4 middleware). W tej
sesji dołożono **warstwę produktu**: model open-core, offline licencjonowanie Pro,
komendy CLI `license`/`ci`, gating funkcji Pro, README z cennikiem, metadane do
publikacji. Rdzeń zostaje MIT i darmowy.

## Kluczowe decyzje (✅ zatwierdzone przez Nicolasa)

1. **Produkt, nie usługa.** Kilka SKU bez pełnej personalizacji. Zero kosztu dla
   Nicolasa poza już działającymi systemami; ewentualny koszt dopiero po zarobku.
2. **Model: open-core.** Free (MIT, npm) = silnik adopcji. Pro/Team = funkcje
   działające na maszynie usera/CI → zero hostingu po stronie Nicolasa.
3. **Sprzedaż przez Polar** (Merchant of Record, 4%+$0.40, open source) - wybrane
   ponad Lemon Squeezy (5%+$0.50). Prowizja dopiero po sprzedaży, zero upfront.
4. **Licencja offline** (Ed25519) - klucz to podpisany token weryfikowany lokalnie
   wbudowanym kluczem publicznym. Bez serwera, bez telemetrii, działa w air-gapped CI.
5. **Cennik:** Free $0 / Pro $49 jednorazowo (1 strona) / Team $199 (nielimit + white-label).

## Research rynku (empiryczny, web - cross-walidacja)

- Darmowe generatory llms.txt (LLMrefs, SiteSpeakAI, llms-txt.io, llmstxtgenerator.org) = **table stakes**, free.
- Hostowane SaaS do monitoringu cytowań AI: **Cairrot $39.99-99/mc**, **Scrunch $300-500/mc** (recurring, infra = koszt → odrzucone jako model).
- OSS toolkity fragmentaryczne (LLMTEXT/Parallel.ai, pojedyncze npm z MCP).
- **Luka rynkowa:** brak kompletnego, self-hosted all-in-one (detector + audit + llms.txt + agent-card + MCP + JSON-LD + 4 frameworki) - to differentiator ai-layer.
- Nazwa **`ai-layer` wolna na npm** (E404). Zajęte: `ai-ready`, `agentready`, `llmlayer`.

## Co zbudowano (delty v0.2.0)

| Plik | Zmiana |
|---|---|
| `src/license/keys.ts` | wbudowany Ed25519 public key + format `AIL1.<payload>.<sig>` |
| `src/license/index.ts` | `verifyLicense`, `resolveLicenseKey`, `getActiveTier`, `hasFeature`, `gate`, `FEATURES`, `TIERS` |
| `scripts/sign-license.mjs` | narzędzie maintainera: podpisuje klucze (czyta `~/.ai-layer-signing/private.pem`) |
| `src/cli/index.ts` | komendy `license` (show/activate) + `ci <url> --min`; gating `generate --full` i `audit --json` |
| `src/index.ts` | re-export licencji w publicznym API |
| `README.md` | sekcja Pricing (Free/Pro/Team) + tabela porównawcza + `ci`/`license` w CLI |
| `CHANGELOG.md` | nowy, wpis 0.2.0 + 0.1.0 |
| `package.json` | v0.2.0, repo/homepage/bugs/sideEffects/publishConfig + skrypty typecheck/coverage/prepublishOnly |
| `tests/license.test.ts` | testy: rejection paths, feature gating, podpisane klucze (skip bez priv key) |

## Dane techniczne (do reużycia)

- **Public key (wbudowany):** `MCowBQYDK2VwAyEAf1EyYw1koPFMnkzfXHn+9yw9i5cvtlzQbnIoiuc2c8Y=`
- **Private key:** `~/.ai-layer-signing/private.pem` (chmod 600, POZA repo, gitignored `*.pem`)
- **Format klucza licencji:** `AIL1.<base64url(payload)>.<base64url(ed25519 sig)>`
- **Payload:** `{ email, tier, sites, iat, exp? }`
- **Wydanie klucza:** `node scripts/sign-license.mjs --email=x --tier=pro|team [--sites=N|unlimited] [--days=N]`
- **Aktywacja:** `ai-layer license activate AIL1...` (zapis do `~/.ai-layer/license`, chmod 600) lub `export AI_LAYER_LICENSE=AIL1...`
- **FEATURES (Pro):** `generate:full`, `audit:json`, `presets`, `jsonld:full`. **Team:** `whitelabel`, `seats`.
- **Silnik synthetic-research:** Ollama qwen2.5:14b, 30 person, segmenty obejmują "Solo founder e-commerce/SaaS", "Senior dev krytyk B2B/SaaS", "Founder/CEO startupu B2B", "Owner agencji".

## Stan techniczny (zweryfikowany empirycznie)

- ✅ `npm run build` (tsup ESM/CJS/DTS) - OK
- ✅ `npx tsc --noEmit` - exit 0
- ✅ `npx vitest run` - **48 testów / 10 plików** pass
- ✅ CLI e2e: `license` free→pro, gating `audit --json` (free blok / pro czysty JSON), `ci` PASS/FAIL z progiem
- ✅ git commit `c8ef86d` "feat: wire monetization layer + v0.2.0" (auto-commit hookiem Nicolasa)
- ⛔ **NIE pushowane, NIE publikowane** (HARD-GATE - czeka na jawne "publikuj")

## Problemy i rozwiązania

- **`audit --json` zaśmiecał stdout** preambułą "Auditing:" → fix: `jsonMode` pomija log dla pipeline'ów.
- **`generators.test.ts` dublował** agent-card.test + llms-txt.test → usunięty (48 zamiast 52 testów).
- **Duplikat klucza `license` w package.json** (mój top + oryginalny bottom) → formatter auto-dedup.
- **synthetic-research crash:** qwen14b cold-start + RAM 19% wolne → N=400 timeout; N=150 → MCP "Connection closed" (serwer padł). Autopilot pamięci zwalniał model ("Stopping...").

## Otwarte kwestie / następne kroki

- [ ] **Dokończyć walidację syntetyczną** 2 kohort (przedsiębiorcy + developerzy, NIEZALEŻNIE). Restart serwera synthetic-research, rozgrzać qwen14b (`curl .../api/generate`), N=80-120 (nie 400 - presja RAM), framework `concept` (uniqueness/believability/relevance/intent) + `economic`/`price_psm` na WTP. Iterować pozycjonowanie/cennik aż metryki "ideal".
- [ ] **Rejestracja `ai-layer.dev` + produkt Polar** (Pro $49, Team $199). CLI używa placeholder URL `https://ai-layer.dev/pro` - podmienić na realny po setupie.
- [ ] **git push + npm publish** - TYLKO na jawne "publikuj"/"wyślij" Nicolasa (HARD-GATE). `prepublishOnly` odpali typecheck+test+build.
- [ ] Opcjonalnie: zaimplementować `presets` jako osobną komendę Pro (jest w FEATURES, brak handlera).
- [ ] Opcjonalnie: webhook Polar → `sign-license.mjs` (auto-wydawanie kluczy po zakupie).

## Wnioski

- Pakiet zastany był wysokiej jakości (przemyślany audit/detector/json-ld) i miał już README 456-linii + 11 plików testów + LICENSE/.gitignore/vitest. Praca = chirurgia warstwy produktu, nie rebuild.
- Open-core z offline-licencjonowaniem to jedyny model spełniający "produkt + zero kosztu + sprzedawalne" naraz.
- Aspiracja "setki tysięcy dolarów / każdy chce kupić" jest hype'em; realny deliverable to najlepszy możliwy produkt + empiryczna walidacja WTP (do dokończenia).
