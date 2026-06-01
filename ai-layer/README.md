# ai-layer

> Make any website AI-friendly in one command: fix the structure and Schema.org JSON-LD that AI crawlers actually read, flag client-rendered pages they cannot see, raise your citation-worthiness, then prove it with a 0-100 score.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)

AI search engines (ChatGPT, Claude, Perplexity, Gemini) and autonomous agents read the web differently than humans. Crucially, the major AI crawlers do **not** run JavaScript - a hydration-heavy SPA can look almost empty to them. `ai-layer` fixes what actually moves AI citations on a site you already have, without rebuilding it:

1. **Structure AI can parse** - one `<h1>`, real `<main>`/`<nav>`, labeled inputs, semantic HTML in place.
2. **Schema.org JSON-LD** - the machine-readable facts AI engines lean on (WebSite/Organization/FAQ).
3. **SPA / render risk** - it flags pages that need SSR or prerendering before AI can see them at all.
4. **Citation-worthiness** - surfaces the Princeton KDD 2024 levers (external citations, statistics, quotations) that raise how often AI cites you.

> **About `llms.txt`:** ai-layer still generates it, but be honest about what it does. As of 2026 the major AI search crawlers (GPTBot, ClaudeBot, PerplexityBot, Google) overwhelmingly ignore `/llms.txt` - it is genuinely useful for **developer agents** (Cursor, Claude Code, Copilot) pointed at your docs, not for AI search ranking. Treat it as a bonus, not the lever.

It works two ways:

- **Static** - a CLI that scans your built HTML and writes semantic HTML + JSON-LD in place, plus `sitemap.xml`, a patched `robots.txt`, `agent-card.json` and `llms.txt`. Perfect for static hosts like Vercel, Netlify or GitHub Pages.
- **Runtime** - middleware for Next.js, Express, Cloudflare Workers and any Fetch-API edge runtime that serves clean Markdown to AI browsing bots and exposes the AI endpoints live.

---

## Table of contents

- [Install](#install)
- [Quick start (CLI)](#quick-start-cli)
- [CLI reference](#cli-reference)
- [Configuration file](#configuration-file)
- [Programmatic API](#programmatic-api)
  - [Crawler detection](#crawler-detection)
  - [Clean HTML to Markdown](#clean-html-to-markdown)
  - [AI-friendliness audit](#ai-friendliness-audit)
  - [llms.txt generation](#llmstxt-generation)
  - [Sitemap and robots.txt](#sitemap-and-robotstxt)
  - [Agent card (A2A)](#agent-card-a2a)
  - [HTML enhancer](#html-enhancer)
  - [JSON-LD injector](#json-ld-injector)
  - [MCP server](#mcp-server)
  - [Middleware](#middleware)
- [What gets generated](#what-gets-generated)
- [Supported AI crawlers](#supported-ai-crawlers)
- [Requirements](#requirements)
- [License](#license)

---

## Install

```bash
npm install ai-layer
```

Or run the CLI directly without installing:

```bash
npx ai-layer install --url=https://example.com --title="My Site"
```

---

## Quick start (CLI)

The fastest path: point `install` at your built site directory. It runs the whole pipeline and prints an AI-friendliness score before and after.

```bash
npx ai-layer install \
  --dir=./dist \
  --url=https://example.com \
  --title="My Site" \
  --description="One sentence describing the site, written for an AI to quote."
```

This single command:

1. Audits your `index.html` for a baseline score.
2. Generates `sitemap.xml` (if missing).
3. Generates `llms.txt` (+ `llms-full.txt` when a `--sitemap` URL is given).
4. Generates `.well-known/agent-card.json`.
5. Patches `robots.txt` with AI crawler directives (or creates one).
6. Patches `vercel.json` with CORS headers for the agent card (if present).
7. Enhances every `.html` file in place (semantic fixes + JSON-LD).
8. Re-audits and reports the new score.

Prefer an interactive setup? Run `npx ai-layer init` to create an `ai-layer.config.json`, then the other commands pick it up automatically.

---

## CLI reference

```
ai-layer <command> [options]
```

| Command | What it does |
|---|---|
| `install` | Full one-command AI-friendly setup (recommended). |
| `init` | Interactive setup, writes `ai-layer.config.json`. |
| `generate` | Generate `llms.txt`, `.well-known/agent-card.json`, robots snippet. |
| `transform` | Enhance HTML files in place (semantic HTML + JSON-LD). |
| `audit <url>` | Audit a live URL for AI-friendliness and check AI files. |
| `ci <url>` | Audit and exit non-zero below the `--min` threshold (CI gate). |
| `serve` | Start an MCP stdio server for testing. |
| `license` | Show your tier, or `license activate <KEY>` to unlock Pro/Team. |
| `help` | Show help. |

### Options (`install` / `transform`)

| Flag | Default | Description |
|---|---|---|
| `--dir=<path>` | `.` | Directory to scan. |
| `--url=<url>` | (required) | Canonical site URL. |
| `--title=<name>` | (required for `install`) | Site name. |
| `--description=<text>` | `""` | One-sentence site description. |
| `--sitemap=<url>` | - | Sitemap URL, enables full `llms.txt` generation. |
| `--org-email=<email>` | - | Contact email for the JSON-LD `Organization`. |
| `--org-phone=<phone>` | - | Contact phone for the JSON-LD `Organization`. |
| `--lang=<code>` | `pl` | `lang` attribute applied to `<html>`. |
| `--no-html` | - | Skip semantic HTML enhancement. |
| `--no-jsonld` | - | Skip JSON-LD injection. |
| `--no-robots` | - | Skip `robots.txt` patching. |
| `--no-sitemap` | - | Skip `sitemap.xml` generation. |
| `--verbose`, `-v` | - | Verbose per-file output. |

### Options (`generate` / `serve`)

| Flag | Description |
|---|---|
| `--url=<url>` | Site URL. |
| `--sitemap=<url>` | Sitemap URL, for `llms.txt` generation. |
| `--title=<name>` | Site name. |
| `--description=<text>` | Site description. |
| `--out=<dir>` | Output directory (`generate` only, default `.`). |

### Examples

```bash
npx ai-layer init
npx ai-layer generate --url=https://example.com --sitemap=https://example.com/sitemap.xml
npx ai-layer transform --dir=./public --url=https://example.com --title="My Site"
npx ai-layer audit https://example.com
npx ai-layer serve --url=https://example.com
```

Fail a build when AI-readiness regresses:

```yaml
# .github/workflows/ai-layer.yml
- run: npx ai-layer ci https://staging.example.com --min=85
```

---

## Pricing: Free, Pro and Team

The core library, every middleware, the audit, `llms.txt`, the agent card, the MCP server and the `ci` gate are **MIT and free forever**. Pro unlocks advanced commands that still run entirely on **your** machine or CI, so a key is verified offline against an embedded public key. No account, no server, no telemetry, no recurring fee.

| | Free (MIT) | Pro | Team |
|---|---|---|---|
| Crawler detection, audit, `llms.txt`, agent-card, MCP, all middleware | yes | yes | yes |
| `ci` build gate | yes | yes | yes |
| `generate --full` (deep `llms-full.txt`) | | yes | yes |
| `audit --json` (machine-readable, for pipelines) | | yes | yes |
| Full Schema.org suite + framework presets | | yes | yes |
| White-label audit reports, multi-seat | | | yes |
| **Price** | **$0** | **$49 one-time, 1 site** | **$199, unlimited + white-label** |

```bash
ai-layer license                        # show current tier
ai-layer license activate AIL1.xxxx...  # activate a purchased key
export AI_LAYER_LICENSE=AIL1.xxxx...    # or supply it in CI
```

### How it compares

| | ai-layer | Free `llms.txt` generators | Hosted AI-SEO SaaS |
|---|---|---|---|
| `llms.txt` | yes | yes | yes |
| agent-card (A2A) + MCP server | yes | rare | rare |
| Semantic + JSON-LD audit and fixes | yes | no | partial |
| Framework middleware | yes | no | no |
| Runs on your infra, no lock-in | yes | varies | hosted only |
| Recurring fee | none (Pro is one-time) | none | $40-500 / month |

---

## Configuration file

Any command reads `ai-layer.config.json` from the current directory, so you can omit repeated flags:

```json
{
  "siteUrl": "https://example.com",
  "siteName": "My Site",
  "siteDescription": "One sentence describing the site for AI.",
  "sitemapUrl": "https://example.com/sitemap.xml",
  "lang": "en"
}
```

CLI flags always override the config file.

---

## Programmatic API

Everything is exported from the package root as named exports (ESM and CJS, with TypeScript types). The framework middleware lives behind subpath exports (`ai-layer/next`, `ai-layer/express`, `ai-layer/edge`, `ai-layer/cloudflare`).

### Crawler detection

```ts
import {
  detectAI,
  isAIRequest,
  isBrowsingBot,
  isTrainingBot,
  robotsTxtDirectives,
  AI_CRAWLERS,
} from 'ai-layer'

detectAI('Mozilla/5.0 (compatible; ClaudeBot/1.0)')
// → { userAgent: 'ClaudeBot', name: 'Claude', vendor: 'anthropic', type: 'training' }

isAIRequest(req.headers['user-agent'] ?? '')   // boolean
isBrowsingBot(ua)  // true for 'browsing' and 'search' bots
isTrainingBot(ua)  // true for 'training' bots

// robots.txt block, optionally disallow training / browsing bots
robotsTxtDirectives({ allowTraining: false, allowBrowsing: true })
```

`AI_CRAWLERS` is the full list of known bots (see [below](#supported-ai-crawlers)); each entry is an `AIAgentInfo` (`name`, `vendor`, `type`, `userAgent`).

### Clean HTML to Markdown

Extracts the main article with Mozilla Readability and converts it to Markdown (tables preserved).

```ts
import { cleanHtmlToMarkdown, formatCleanPage, fetchAndClean } from 'ai-layer'

const page = cleanHtmlToMarkdown(html, 'https://example.com/post')
// CleanPage: { title, markdown, excerpt, url, byline, publishedTime, siteName, lang, wordCount }

formatCleanPage(page) // Markdown string with a metadata header

// Fetch a URL and clean in one step
const fetched = await fetchAndClean('https://example.com/post')
```

### AI-friendliness audit

Scores a page 0-100 and lists concrete issues (missing `<main>`, div-buttons, no JSON-LD, unlabeled inputs, missing alt text, no `<h1>`, and more). Errors cost 15 points, warnings 5.

```ts
import { auditHtml, formatAuditReport } from 'ai-layer'

const result = auditHtml(html, 'https://example.com')
// AuditResult: { url, score, issues: AuditIssue[], passed: string[] }

console.log(formatAuditReport(result)) // human-readable report
```

### llms.txt generation

```ts
import { generateLlmsTxt, generateLlmsTxtFromPages } from 'ai-layer'

// From a sitemap (fetches each page's title + description, network)
const { llmsTxt, llmsFullTxt, entries } = await generateLlmsTxt({
  sitemapUrl: 'https://example.com/sitemap.xml',
  title: 'My Site',
  description: 'What this site is about.',
  excludePaths: ['/admin'],   // optional
  maxPages: 200,              // optional, default 200
})

// From an in-memory list of pages (no network, for static sites)
const txt = generateLlmsTxtFromPages(
  [{ url: 'https://example.com/', title: 'Home', description: 'Landing page' }],
  { title: 'My Site', description: 'What this site is about.' }
)
```

`generateLlmsTxt` produces both the concise index (`llms.txt`, grouped by URL section) and the long-context `llms-full.txt`.

### Sitemap and robots.txt

```ts
import {
  generateSitemapXml,
  scanHtmlDir,
  patchRobotsTxt,
  generateDefaultRobotsTxt,
} from 'ai-layer'

// Scan a directory of .html files into sitemap entries (priority by depth)
const entries = scanHtmlDir('./dist', 'https://example.com')
const xml = generateSitemapXml(entries)

// Add AI crawler directives to an existing robots.txt (idempotent)
const { content, patched } = patchRobotsTxt(existingRobots, 'https://example.com')

// Or generate one from scratch
const robots = generateDefaultRobotsTxt('https://example.com')
```

`scanHtmlDir` skips common non-content paths (`404`, `vendor`, `fonts`, `node_modules`, `.well-known`, ...) and assigns priority `1.0` to the homepage, `0.8` to top-level pages, `0.6` deeper. `patchRobotsTxt` is a no-op if the file already contains a majority of known AI bots.

### Agent card (A2A)

Generates an [A2A](https://a2aproject.github.io/A2A/) agent card describing your site's machine-callable skills.

```ts
import { generateAgentCard, agentCardToJson } from 'ai-layer'

const card = generateAgentCard({
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com',
  // version, mcpEnabled, skills are optional
})

agentCardToJson(card) // pretty-printed JSON for .well-known/agent-card.json
```

Defaults to three skills (`search_content`, `get_page`, `list_pages`) and points `endpoints` at `/mcp`, `/.well-known/agent-card.json` and `/llms.txt`.

### HTML enhancer

Non-destructive: only adds missing elements, never removes content.

```ts
import { enhanceHtml } from 'ai-layer'

const { html, changes, unchanged } = enhanceHtml(sourceHtml, {
  fixDivButtons: true,        // add role/tabindex/aria-label to div/span buttons
  fixUnlabeledInputs: true,   // infer aria-label for unlabeled inputs
  addMainWrapper: true,       // wrap body content in <main> if missing
  fixLangAttr: true,          // add lang="..." to <html>
  lang: 'en',                 // default 'pl'
})
```

It also adds a `<link rel="alternate" href="/llms.txt">` hint, alt text for images, and `cursor:pointer` on interactive elements. Every edit is recorded in `changes`.

### JSON-LD injector

Extracts signals from the HTML and injects Schema.org markup into `<head>`, skipping types that already exist.

```ts
import { injectJsonLd } from 'ai-layer'

const { html, injected } = injectJsonLd(sourceHtml, {
  siteUrl: 'https://example.com/post',
  siteName: 'My Site',
  siteDescription: 'Optional fallback description.',
  orgEmail: 'hi@example.com',     // optional
  orgPhone: '+48 000 000 000',    // optional
  // toggle individual schemas: injectWebsite, injectOrganization,
  // injectBreadcrumbs, injectFaq, injectArticle (all default on)
})

injected // e.g. ['WebSite', 'Organization', 'FAQPage (4 Q&A)']
```

It can emit `WebSite` (with `SearchAction` + `SpeakableSpecification`), `Organization` (with logo and social links auto-detected), `BreadcrumbList`, `FAQPage` (parsed from `<details>`, `<dl>` or heading patterns) and `Article`.

### MCP server

Exposes your site as a [Model Context Protocol](https://modelcontextprotocol.io) server with three tools (`get_page`, `search_content`, `list_pages`) and a `site_info` resource. `get_page` is sandboxed to your own domain.

```ts
import { createAILayerMCPServer, runMCPStdio } from 'ai-layer'

// Get the server instance (connect your own transport)
const server = createAILayerMCPServer({
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com',
})

// Or run it over stdio (what `npx ai-layer serve` does)
await runMCPStdio({
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com',
})
```

`search_content` and `list_pages` read your deployed `/llms.txt`, so generate that first.

### Middleware

All middleware share the same `AILayerConfig` and serve the AI routes live (`/llms.txt`, `/llms-full.txt`, `/.well-known/agent-card.json`, `/.well-known/mcp.json`, `/mcp`), plus clean Markdown to AI browsing bots when `cleanForAI` is on.

**Next.js** (`middleware.ts`):

```ts
import { createAILayerMiddleware } from 'ai-layer/next'

export const middleware = createAILayerMiddleware({
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com',
})

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
```

**Express:**

```ts
import express from 'express'
import { aiLayer } from 'ai-layer/express'

const app = express()
app.use(aiLayer({
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com',
}))
```

**Cloudflare Workers:**

```ts
import { createAILayerWorker } from 'ai-layer/cloudflare'

export default createAILayerWorker({
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com',
})
// or wrap an existing fetch handler:
// export default { fetch: wrapFetchWithAILayer(myFetch, config) }
```

**Any Fetch-API edge runtime** (Deno, Bun, Vercel Edge):

```ts
import { handleAILayerRequest } from 'ai-layer/edge'

const res = await handleAILayerRequest(request, config, fetchOrigin)
if (res) return res        // ai-layer handled it
return fetch(request)      // pass through to your app
```

> Note: the `/mcp` route on edge runtimes returns a discovery response pointing to a full MCP server. The full HTTP MCP transport needs a Node.js server, run `npx ai-layer serve` or mount the Express middleware.

---

## What gets generated

| File | Purpose |
|---|---|
| `llms.txt` | Concise, sectioned index of your pages for LLMs. |
| `llms-full.txt` | Long-context dump of page summaries (when a sitemap is provided). |
| `.well-known/agent-card.json` | A2A capability descriptor for autonomous agents. |
| `sitemap.xml` | Standard sitemap, generated if missing. |
| `robots.txt` | Patched or created with explicit AI crawler directives. |
| `ai-layer.config.json` | Saved config for repeat runs. |

HTML files are enhanced in place: semantic structure, ARIA fixes and Schema.org JSON-LD.

---

## Supported AI crawlers

`detectAI` and the `robots.txt` generators recognise 33 AI user agents (curated from the community-maintained ai-robots-txt list, refreshed for 2026):

| Bot | Vendor | Type |
|---|---|---|
| GPTBot | OpenAI | training |
| ChatGPT-User | OpenAI | browsing |
| OAI-SearchBot | OpenAI | search |
| ClaudeBot | Anthropic | training |
| Claude-User | Anthropic | browsing |
| Claude-SearchBot | Anthropic | search |
| anthropic-ai | Anthropic | training |
| Google-Extended | Google | training |
| Google-CloudVertexBot | Google | training |
| Googlebot | Google | search |
| PerplexityBot | Perplexity | search |
| Perplexity-User | Perplexity | browsing |
| Meta-ExternalAgent | Meta | training |
| Meta-ExternalFetcher | Meta | browsing |
| FacebookBot | Meta | training |
| Applebot-Extended | Apple | training |
| Applebot | Apple | search |
| Amazonbot | Amazon | training |
| bedrockbot | Amazon | training |
| Bytespider | ByteDance | training |
| TikTokSpider | ByteDance | training |
| cohere-ai | Cohere | browsing |
| cohere-training-data-crawler | Cohere | training |
| MistralAI-User | Mistral | browsing |
| DeepSeekBot | DeepSeek | training |
| YouBot | You.com | search |
| PetalBot | Huawei | search |
| DuckAssistBot | DuckDuckGo | search |
| CCBot | Common Crawl | training |
| AI2Bot | Ai2 | training |
| Diffbot | Diffbot | training |
| ImagesiftBot | ImageSift | training |
| Timpibot | Timpi | training |

---

## Requirements

- Node.js >= 18 (uses the global `fetch` and `AbortSignal.timeout`).
- `next` and `express` are optional peer dependencies, only needed for their respective middleware.

---

## License

[MIT](./LICENSE) (c) Nicolas Woroszylo (Aireado)
