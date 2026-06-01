# Aireado

Suite landing for two local-first tools that make any website readable by AI:

- **LLM-Lens** (`~/Desktop/Claude/LLM-Lens/`) - measures how ChatGPT, Claude and
  Perplexity see, understand and cite a page. Render-diff + a local LLM judge for
  comprehension. Free, local, $0.
- **ai-layer** (`~/Projekty/ai-layer/`) - fixes the structure AI actually reads:
  semantic HTML, Schema.org JSON-LD, SPA/render flags and citation-worthiness,
  plus a 0-100 audit. MIT core, Pro $49, Agency $199 (unlimited client sites).

The loop: **measure** (LLM-Lens) -> **fix** (ai-layer) -> **prove** (before/after) ->
gate in CI. LLM-Lens is the free diagnostic that funnels to paid ai-layer fixes,
and `aiweb` turns the whole loop into one client-ready, white-label report.

## CLI (`aiweb`)

```bash
# Structural audit runs on pure Node (no Python). --deep adds the local LLM score.
aiweb report https://your-site.com

# Client-ready, white-label report (the deliverable an agency hands a client)
aiweb report https://your-site.com --html --brand="Your Studio" --accent=#0b5a3a --locale=en

# Add competitors to the same report (free, local, unlimited)
aiweb report https://your-site.com --vs=rival-a.com,rival-b.com --html

# Prove the outcome: before/after + a plain-language changelog
aiweb report https://your-site.com --json > before.json
#   ...run `aiweb fix` and redeploy...
aiweb report https://your-site.com --json > after.json
aiweb prove --before before.json --after after.json --html

# Embeddable score badge (shareable proof)
aiweb badge https://your-site.com
```

**PDF:** the HTML report is print-to-PDF friendly (it ships its own `@media print`
styles). Open the `--html` output in any browser and Print -> Save as PDF, or run
your headless Chrome of choice against the file. No extra dependency required.

White-label, competitor comparison and resell rights are the **Agency** tier
(`team` license); the structural report and badge are **Pro**. See
`~/Projekty/ai-layer/src/license/index.ts` for the feature gates.

## Page

`site/index.html` is a self-contained static landing (no build). It dogfoods the
stack: it scores 100/100 on `ai-layer audit` and ships its own `llms.txt` and
`/.well-known/agent-card.json`.

```bash
# preview locally
cd site && python3 -m http.server 8080   # open http://localhost:8080

# re-audit after edits (proves it stays AI-ready)
node -e "import('/Users/centrum/Projekty/ai-layer/dist/index.js').then(m=>{const fs=require('fs');console.log(m.auditHtml(fs.readFileSync('site/index.html','utf8'),'https://aiwebstack.dev/').score)})"
```

## Deploy (zero standing cost)

Static site on Vercel free tier. `vercel.json` serves `site/` with the right
headers for the agent-card and llms.txt.

```bash
vercel deploy --prod
```

Then point the buy buttons at the live Polar products (see
`~/Projekty/ai-layer/docs/POLAR-SETUP.md`).

## Facts are real

Every claim on the page comes from the two products' own files (scoring weights,
models, CLI, research). The "$499-699/mo" competitor figure is from LLM-Lens's
research notes (Profound, Ahrefs Brand Radar). No invented numbers.

## Go-live checklist
- [ ] Register the domain (aireado.com) - links in the page already point to it
- [ ] Deploy site to Vercel
- [ ] Create Polar products **Pro** ($49) and **Agency** ($199) + wire buy buttons
      (the page links `/ai-layer/pro` and `/ai-layer/agency`); map the Agency
      product to the `team` license tier in `POLAR_PRODUCT_MAP`
- [ ] Publish ai-layer to npm + open-source LLM-Lens repo, then update GitHub links
