# Aireado - go-to-market & sales plan

Grounded in the competitive research (see memory: Aireado / AI-readability research). Brand:
**Aireado**. Two products: **LLM-Lens** (measure) + **ai-layer** (fix). Solo
founder, local-first, near-zero running cost.

## Positioning (the one line)

> "Don't guess if AI can read your site. Prove it, then fix it."

The only **local-first, $0** stack that measures what AI actually extracts from a
page and emits/fixes the files to improve it. We compete against (1) thin
`llms.txt` wrappers over paid crawl APIs - we are genuinely free; and (2) GEO
monitoring SaaS at $99-828/mo that only measure brand-mention output - we own the
upstream "why" (parse loss, comprehension, citation-worthiness) and auto-remediate.
We do **not** compete on engine-count monitoring (commodity; incumbents win on data scale).

## ICP (who we sell to)

| Segment | Buys | Hook |
|---|---|---|
| **Indie devs / small SaaS** | ai-layer (Free -> Pro $49) | "npm i, one command, your site is AI-readable" |
| **Agencies / freelancers** | ai-layer Team $199 | "audit unlimited client sites, no per-seat SaaS, full data privacy" |
| **DACH / PL B2B sites** | productized GEO audit (service) | "AI-Sichtbarkeits-Audit / audyt widoczności w AI" in-language |

## The 5 moves to be #1 (priority order)

1. **One flagship command** - `aiweb audit <url>` runs the whole loop (SPA gate -> comprehension -> emit files -> P1/P2/P3 fix-pack -> 0-100 score). README hero GIF. This is the category-defining wedge.
2. **Public benchmark report** - "State of AI-Readability 2026": crawl top N sites in a vertical, publish how many are AI-invisible due to SPA render loss, with peer-reviewed methodology. Drives inbound, is itself maximally citation-worthy.
3. **SPA hard-gate as a free viral check** - no-signup web check: "AI sees only X% of your homepage" with the Google-vs-AI split. Alarming, shareable, converts to both the tool (devs) and the service (buyers).
4. **Ship as Skill/MCP** for the agent ecosystem (Claude/Cursor/Codex) - rides agent distribution, framework-agnostic, zero friction.
5. **Productized GEO consulting, German first then Polish** - fixed-scope "AI-Visibility Audit + Remediation" packages, sold and delivered in-language, using the empirical report as the differentiated deliverable. Free tools = top of funnel; the service is the high-margin revenue.

## Funnel

```
Free viral SPA check  +  benchmark report  +  Show HN / dev.to
        ->  npm install ai-layer (free core)            [devs]
        ->  ai-layer Pro $49 / Team $199                [self-serve revenue]
        ->  inquiry form -> GEO audit service (DE/PL)   [high-margin revenue]
```

## Channels

- **Launch**: Show HN, Product Hunt, dev.to article, X thread, r/webdev + r/nextjs (kit ready in `docs/LAUNCH.md`).
- **Content/SEO**: empirical teardowns, the llms.txt myth-busting piece, the Google-vs-AI explainer, "free self-hosted alternative to Profound/Peec" comparison pages, the standards-landscape reference (keywords + angles in the research/SEO seeds).
- **Agent ecosystem**: publish the Skill/MCP; appear where the 2026 audience works.
- **Service (DE/PL)**: native landing pages (built), local trust signals, LinkedIn outreach, the benchmark report as door-opener.

## Pricing

- ai-layer: Free (MIT) / **Pro $49 one-time/site** / **Team $199** (unlimited + white-label). One-time, verified offline - undercuts $337/mo-avg SaaS.
- LLM-Lens: free, local (the comprehension hook; defensible moat).
- Service: fixed-scope audit+remediation packages, priced per market (DACH premium).
- Discounts: launch coupons (LAUNCH-PRO-FREE comps, EARLYBIRD30) via Polar/Stripe + `promos.json` (see `ai-layer/docs/PAYMENTS.md`).

## Phased playbook (agency-playbook)

- **Phase 0 Discovery** [done]: research, positioning, name (Aireado), competitive gaps.
- **Phase 1 Foundation** [done]: products built+tested, two landings (100/100), legal (RODO+cookies), payment system (Polar+Stripe ready), inquiry form, SEO assets.
- **Phase 2 Launch prep** [next, Monday]: register aireado.com, deploy to Vercel, create Polar/Stripe products + coupons, publish ai-layer to npm + open-source LLM-Lens repo, fill legal entity details, ship the README hero GIF.
- **Phase 3 Launch**: dev.to article -> Show HN (Tue-Thu morning ET) -> X/Reddit -> Product Hunt (separate day). Free SPA check live as the hook.
- **Phase 4 Content engine**: benchmark report + the SEO content angles, weekly cadence.
- **Phase 5 Service**: open DE then PL GEO-audit packages; convert inbound from the report + inquiry form.
- **Phase 6 Operate/expand**: track NRR on Pro/Team, evaluate hosted monitoring (the only path to recurring MRR), consider FR after DE+PL convert.

## Metrics that matter

- Top of funnel: npm weekly downloads, GitHub stars, SPA-check runs, report reads.
- Conversion: free -> Pro %, inquiry-form -> qualified call %, audit -> service close %.
- Revenue: one-time Pro/Team units; service bookings (DE/PL).
- Leading quality signal: median AI-readiness lift on sites that run the loop (our own proof point).

## Decisions outstanding (owner: Nicolas)
- Stripe vs Polar (PAYMENTS.md has the trade-off; both are wired).
- Hosted monitoring later = the recurring-revenue unlock (has infra cost; defer until revenue).
- Domain + repos + entity details (Monday).
