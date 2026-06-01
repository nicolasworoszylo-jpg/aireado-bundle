# Changelog

All notable changes to ai-layer are documented here. This project follows
[Semantic Versioning](https://semver.org).

## [0.3.0] - 2026-06-01

Positioning and Agency-tier release: lead with the levers that actually move AI
citations, and turn the audit into a client-ready, resellable deliverable.

### Changed
- **Repositioned away from `llms.txt` as the headline.** README and product copy
  now lead with semantic structure, Schema.org JSON-LD, SPA/render flags and
  citation-worthiness (Princeton KDD 2024). `llms.txt` is still generated but
  framed honestly: useful for developer agents (Cursor, Claude Code), largely
  ignored by AI search crawlers as of 2026. Not a ranking lever.

### Added
- **Plain-language changelog** (`CHANGES.md`): `ai-layer install` now writes a
  human-readable summary of what changed and the before/after AI score, for an
  agency to forward to a client's developer.
- **Agency feature gates** (`src/license`): `report:html`, `report:compare`
  (competitor comparison) and `resell` join `whitelabel` under the `team` tier,
  presented as the **Agency** plan ($199, unlimited client sites + resell rights).

### Notes
- The white-label report, before/after proof, competitor comparison and badge
  are produced by the `aiweb` orchestrator (ai-web-stack) on top of these gates.

## [0.2.0] - 2026-05-29

Productization release: ai-layer becomes a real product with a free MIT core
and an optional, offline-verified Pro tier.

### Added
- **Offline license layer** (`src/license`): Ed25519-signed keys verified
  locally with an embedded public key. No license server, no network, no
  telemetry. Falls back to the free tier on any missing or invalid key.
- **`ai-layer license`** command: show the active tier, or
  `license activate <KEY>` to store a Pro/Team key in `~/.ai-layer/license`.
- **`ai-layer ci <url> [--min=80]`**: audit a URL and exit non-zero when the
  score is below the threshold, for CI gates. (Free.)
- **`generate --full`** (Pro): also writes the deep `llms-full.txt`.
- **`audit --json`** (Pro): clean machine-readable output for pipelines.
- `scripts/sign-license.mjs`: maintainer tool to issue keys after a sale.
- Public API exports: `verifyLicense`, `getActiveTier`, `hasFeature`, `gate`,
  `FEATURES`, and the `Tier` / `LicensePayload` / `Feature` types.
- Test suite for the license layer (rejection paths, feature gating, and
  signed-key verification).
- `typecheck`, `test:coverage` and `prepublishOnly` npm scripts.
- Package metadata for publishing: repository, homepage, bugs, `sideEffects`,
  `publishConfig`.

### Changed
- `audit --json` no longer prints the human preamble to stdout, so the JSON is
  pipe-clean.
- Description and keywords sharpened for npm discovery.

## [0.1.0] - 2026-05-09

Initial build.

### Added
- AI crawler detection (16 user agents across training / browsing / search).
- HTML to Markdown cleaning (Mozilla Readability + Turndown).
- 0-100 AI-friendliness audit with actionable issues.
- `llms.txt` / `llms-full.txt` generation from a sitemap or page list.
- A2A `.well-known/agent-card.json` generation.
- Schema.org JSON-LD injector (WebSite, Organization, FAQPage, Article,
  BreadcrumbList, SpeakableSpecification).
- Non-destructive semantic HTML enhancer.
- MCP server (`get_page`, `search_content`, `list_pages`).
- Middleware for Next.js, Express, Vercel Edge and Cloudflare Workers.
- CLI: `init`, `install`, `generate`, `transform`, `audit`, `serve`.
