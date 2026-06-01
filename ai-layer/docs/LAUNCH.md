# ai-layer launch kit

Copy for launch day. Voice: plain, technical, no hype, no buzzwords. The hook is
a reproducible fact: most top sites are not AI-ready, and you can prove it in one
command. Lead with the free tool, mention Pro once.

The proof numbers below come from ai-layer's own audit (May 2026). Re-run before
posting in case sites changed: `npx ai-layer audit <url>`.

| Site | Score | Missing |
|---|---|---|
| a site running ai-layer | 95 | nothing major |
| stripe.com | 75 | div-buttons, multiple h1, alt text |
| vercel.com | 70 | 30 div-buttons, multiple h1 |
| anthropic.com | 60 | no llms.txt, no JSON-LD |

---

## Show HN

**Title:** Show HN: ai-layer - make any website AI-readable in one command (MIT)

**Body:**
I kept seeing the same thing: sites that look great to people are nearly unreadable
to AI assistants and agents. Agents read the raw HTML and the accessibility tree,
not the rendered pixels. A `<div onclick>` is invisible to them, and a page with no
`<main>`, no structured data and no llms.txt gets skipped or misquoted in AI answers.

ai-layer is one npm package that adds the missing layer: it detects AI crawlers,
generates llms.txt and an A2A agent-card, runs a built-in MCP server, injects
Schema.org JSON-LD, and scores a page 0-100 for how readable it is to AI. There is
drop-in middleware for Next.js, Express, Vercel Edge and Cloudflare.

It runs entirely on your own machine or CI. No SaaS, no account, no telemetry.

The audit is the fun part. I ran it on some well-known sites and most score 60-75:
even anthropic.com serves no llms.txt and no JSON-LD in its raw HTML. Try yours:

    npx ai-layer audit https://your-site.com

Core is MIT. There is an optional one-time Pro tier ($49) for deep generation and
machine-readable audit output, verified offline so it works in air-gapped CI. I
would love feedback on the audit rules and the llms.txt output.

GitHub: https://github.com/nicolasworoszylo-jpg/ai-layer

---

## Product Hunt

**Name:** ai-layer
**Tagline:** Make any website AI-friendly in one command
**Description:**
AI assistants and agents read markup, not pixels. ai-layer adds the layer they
need - llms.txt, an A2A agent-card, an MCP server, JSON-LD and a 0-100 audit - to
a site you already have, in one command. Self-hosted, MIT core, optional one-time
Pro. No SaaS, no subscription.

**First comment:**
Built this because "optimize for AI search" usually means a $40-500/mo dashboard.
ai-layer is the opposite: a tool you run on your own infra, no recurring fee. The
audit shows exactly what is blocking AI comprehension and how to fix it. Run it on
your site and tell me your score.

---

## dev.to / blog article

**Title:** I audited Stripe, Vercel and Anthropic for AI-readiness. Here is what I found.

**Outline:**
1. The premise: AI/agent traffic is climbing fast, and agents read markup, not
   pixels. Most "AI SEO" advice is vague. Let us measure instead.
2. The method: a 0-100 audit on the raw HTML each site serves to crawlers
   (semantic structure, single h1, JSON-LD, div-buttons, alt text, llms.txt,
   agent-card). All reproducible with `npx ai-layer audit <url>`.
3. The results table (numbers above). The surprise: big, technical companies miss
   the basics. anthropic.com has no llms.txt and no JSON-LD in raw HTML.
4. Why each issue matters to an AI agent (the accessibility-tree angle, raw-HTML
   crawling, citation engines needing Schema.org).
5. The one-command fix: `npx ai-layer install ...`, before/after score.
6. The three standards worth knowing: llms.txt, A2A agent-card, MCP.
7. It is open source (MIT), self-hosted, no SaaS. Link + call for feedback.

CTA: run the audit on your own site, share your score in the comments.

---

## X / Twitter thread

1/ AI assistants are sending real traffic now. But they read your raw HTML, not
your pixels. I built a one-command tool to check if your site is actually readable
by them, and to fix it. It is open source.

2/ The audit scores any URL 0-100. I ran it on a few sites you know:
- stripe.com: 75
- vercel.com: 70
- anthropic.com: 60
Even Anthropic ships no llms.txt and no JSON-LD in raw HTML. Reproduce it:
`npx ai-layer audit <url>`

3/ ai-layer generates the things agents look for: llms.txt, an A2A agent-card, an
MCP server, and Schema.org JSON-LD. One command:
`npx ai-layer install --url=... --title=...`

4/ Drop-in middleware for Next.js, Express, Vercel Edge, Cloudflare. Runs on your
own infra. No SaaS, no account, no telemetry. Core is MIT and free.

5/ There is a CI gate too, so AI-readiness cannot silently regress:
`npx ai-layer ci https://staging.example.com --min=85`

6/ Free forever for the core. Optional one-time Pro ($49) for deep generation and
machine-readable audit output, verified offline. Repo + docs:
https://github.com/nicolasworoszylo-jpg/ai-layer

---

## Reddit (r/webdev, r/nextjs)

**Title:** I made an open-source tool that scores your site for AI-readability (and fixes it)

**Body:**
Agents and AI assistants read your markup, not your rendered page. I built ai-layer
to measure how readable a site is to them (0-100) and to generate what they need:
llms.txt, an A2A agent-card, an MCP server and JSON-LD. One command, runs locally,
MIT core, no SaaS.

Quick check on your own site: `npx ai-layer audit https://your-site.com`

For Next.js it is a one-line middleware (`export { middleware } from 'ai-layer/next'`).
Happy to answer questions about the audit rules or llms.txt - feedback welcome.
Repo: https://github.com/nicolasworoszylo-jpg/ai-layer

---

## Sequencing
1. Ship npm + GitHub (public), deploy ai-layer.dev, wire Polar.
2. Post the dev.to article first (it is the asset everything links to).
3. Show HN same morning (Tue-Thu, ~8-10am ET tends to do well for dev tools).
4. X thread + Reddit a few hours later, pointing at the article and repo.
5. Product Hunt on a separate day to avoid splitting attention.
