/**
 * ai-layer install - one-command full AI-friendly setup for any website.
 *
 * Detects site type and applies all available transformations:
 * 1. Generates llms.txt from sitemap or HTML scan
 * 2. Generates .well-known/agent-card.json
 * 3. Patches/generates robots.txt with AI crawler directives
 * 4. Generates sitemap.xml if missing
 * 5. Transforms all .html files (semantic enhancement + JSON-LD injection)
 * 6. Patches vercel.json / netlify.toml if present
 * 7. Creates ai-layer.config.json
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join, relative as nodeRelative } from 'node:path'
import { generateLlmsTxt, generateLlmsTxtFromPages } from '../generators/llms-txt.js'
import { generateAgentCard, agentCardToJson } from '../generators/agent-card.js'
import { scanHtmlDir, generateSitemapXml, patchRobotsTxt, generateDefaultRobotsTxt } from '../generators/sitemap.js'
import { enhanceHtml } from '../enhancer/html-enhancer.js'
import { injectJsonLd } from '../enhancer/json-ld.js'
import { auditHtml } from '../clean/audit.js'

export interface InstallOptions {
  dir: string
  siteUrl: string
  siteName: string
  siteDescription: string
  sitemapUrl?: string
  orgEmail?: string
  orgPhone?: string
  lang?: string
  /** Transform HTML files in-place */
  transformHtml?: boolean
  /** Inject JSON-LD into HTML files */
  injectJsonLd?: boolean
  /** Patch robots.txt */
  patchRobots?: boolean
  /** Generate sitemap.xml if not present */
  generateSitemap?: boolean
  /** Skip prompt for overwrite confirmation */
  force?: boolean
  /** Verbose logging */
  verbose?: boolean
}

export interface InstallResult {
  generated: string[]
  transformed: number
  skipped: string[]
  errors: string[]
  auditScoreBefore: number
  auditScoreAfter: number
}

function log(msg: string, verbose = false, isVerbose = false) {
  if (isVerbose && !verbose) return
  process.stdout.write(msg + '\n')
}

export async function install(options: InstallOptions): Promise<InstallResult> {
  const {
    dir,
    siteUrl,
    siteName,
    siteDescription,
    lang = 'pl',
    transformHtml = true,
    injectJsonLd: doInjectJsonLd = true,
    patchRobots: doPatchRobots = true,
    generateSitemap: doGenerateSitemap = true,
    verbose = false,
  } = options

  const result: InstallResult = {
    generated: [],
    transformed: 0,
    skipped: [],
    errors: [],
    auditScoreBefore: 0,
    auditScoreAfter: 0,
  }

  const base = siteUrl.replace(/\/$/, '')

  log(`\n🤖 ai-layer install - ${siteName}`)
  log(`   Directory: ${dir}`)
  log(`   URL: ${siteUrl}\n`)

  // ── 0. Baseline audit ─────────────────────────────────────────────────────
  const indexHtml = findIndexHtml(dir)
  if (indexHtml) {
    try {
      const html = readFileSync(indexHtml, 'utf-8')
      const audit = auditHtml(html, siteUrl)
      result.auditScoreBefore = audit.score
      log(`   Baseline AI score: ${audit.score}/100`)
    } catch { /* skip */ }
  }

  // ── 1. sitemap.xml ────────────────────────────────────────────────────────
  const sitemapPath = join(dir, 'sitemap.xml')
  if (!existsSync(sitemapPath) && doGenerateSitemap) {
    log('  Generating sitemap.xml…')
    const entries = scanHtmlDir(dir, siteUrl)
    const xml = generateSitemapXml(entries)
    writeFileSync(sitemapPath, xml, 'utf-8')
    result.generated.push('sitemap.xml')
    log(`  ✓ sitemap.xml (${entries.length} URLs)`)
  } else if (existsSync(sitemapPath)) {
    log('  ✓ sitemap.xml (exists)', verbose, true)
    result.skipped.push('sitemap.xml (already exists)')
  }

  // ── 2. llms.txt ───────────────────────────────────────────────────────────
  const llmsPath = join(dir, 'llms.txt')
  if (!existsSync(llmsPath)) {
    log('  Generating llms.txt…')
    try {
      if (options.sitemapUrl) {
        const { llmsTxt, llmsFullTxt, entries } = await generateLlmsTxt({
          sitemapUrl: options.sitemapUrl,
          title: siteName,
          description: siteDescription,
        })
        writeFileSync(llmsPath, llmsTxt, 'utf-8')
        writeFileSync(join(dir, 'llms-full.txt'), llmsFullTxt, 'utf-8')
        result.generated.push('llms.txt', 'llms-full.txt')
        log(`  ✓ llms.txt + llms-full.txt (${entries.length} pages)`)
      } else {
        // Generate from HTML file scan
        const pages = scanHtmlDir(dir, siteUrl).map(e => ({
          url: e.url,
          title: extractTitleFromHtml(dir, e.url, siteUrl),
          description: '',
        }))
        const txt = generateLlmsTxtFromPages(pages, { title: siteName, description: siteDescription })
        writeFileSync(llmsPath, txt, 'utf-8')
        result.generated.push('llms.txt')
        log(`  ✓ llms.txt (${pages.length} pages from HTML scan)`)
      }
    } catch (err) {
      result.errors.push(`llms.txt: ${err}`)
      log(`  ✗ llms.txt failed: ${err}`)
    }
  } else {
    log('  ✓ llms.txt (exists)', verbose, true)
    result.skipped.push('llms.txt (already exists)')
  }

  // ── 3. agent-card.json ────────────────────────────────────────────────────
  const wellKnownDir = join(dir, '.well-known')
  const agentCardPath = join(wellKnownDir, 'agent-card.json')
  mkdirSync(wellKnownDir, { recursive: true })
  if (!existsSync(agentCardPath)) {
    log('  Generating .well-known/agent-card.json…')
    const card = generateAgentCard({ siteName, siteDescription, siteUrl })
    writeFileSync(agentCardPath, agentCardToJson(card), 'utf-8')
    result.generated.push('.well-known/agent-card.json')
    log('  ✓ .well-known/agent-card.json')
  } else {
    result.skipped.push('agent-card.json (already exists)')
  }

  // ── 4. robots.txt ─────────────────────────────────────────────────────────
  if (doPatchRobots) {
    const robotsPath = join(dir, 'robots.txt')
    if (existsSync(robotsPath)) {
      const existing = readFileSync(robotsPath, 'utf-8')
      const { content, patched } = patchRobotsTxt(existing, siteUrl)
      if (patched) {
        writeFileSync(robotsPath, content, 'utf-8')
        result.generated.push('robots.txt (patched)')
        log('  ✓ robots.txt - patched with AI crawler directives')
      } else {
        log('  ✓ robots.txt (AI bots already present)', verbose, true)
        result.skipped.push('robots.txt (already has AI bots)')
      }
    } else {
      writeFileSync(robotsPath, generateDefaultRobotsTxt(siteUrl), 'utf-8')
      result.generated.push('robots.txt (generated)')
      log('  ✓ robots.txt - generated with AI crawler directives')
    }
  }

  // ── 5. Patch vercel.json if present ──────────────────────────────────────
  const vercelJsonPath = join(dir, 'vercel.json')
  if (existsSync(vercelJsonPath)) {
    try {
      const vercelCfg = JSON.parse(readFileSync(vercelJsonPath, 'utf-8'))
      const headers = vercelCfg.headers ?? []
      const hasAgentCard = headers.some((h: { source: string }) => h.source?.includes('agent-card'))
      if (!hasAgentCard) {
        headers.unshift({
          source: '/.well-known/agent-card.json',
          headers: [
            { key: 'Content-Type', value: 'application/json; charset=utf-8' },
            { key: 'Access-Control-Allow-Origin', value: '*' },
            { key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=86400' },
          ],
        })
        vercelCfg.headers = headers
        writeFileSync(vercelJsonPath, JSON.stringify(vercelCfg, null, 4) + '\n', 'utf-8')
        result.generated.push('vercel.json (patched)')
        log('  ✓ vercel.json - added agent-card.json CORS headers')
      }
    } catch (err) {
      log(`  ⚠ Could not patch vercel.json: ${err}`)
    }
  }

  // ── 6. Transform HTML files ───────────────────────────────────────────────
  if (transformHtml || doInjectJsonLd) {
    const htmlFiles = scanHtmlDir(dir, siteUrl).map(e => {
      const path = urlToFilePath(dir, e.url, siteUrl)
      return path
    }).filter(Boolean) as string[]

    log(`\n  Transforming ${htmlFiles.length} HTML file(s)…`)

    for (const filePath of htmlFiles) {
      try {
        let html = readFileSync(filePath, 'utf-8')
        const fileUrl = filePathToUrl(filePath, dir, siteUrl)
        let changed = false

        if (transformHtml) {
          const enhanced = enhanceHtml(html, { lang })
          if (!enhanced.unchanged) {
            html = enhanced.html
            changed = true
            log(`    ↳ Enhanced ${relative(dir, filePath)}: ${enhanced.changes.join(', ')}`, verbose, true)
          }
        }

        if (doInjectJsonLd) {
          const { html: injectedHtml, injected } = injectJsonLd(html, {
            siteUrl: fileUrl,
            siteName,
            siteDescription,
            orgEmail: options.orgEmail,
            orgPhone: options.orgPhone,
          })
          if (injected.length > 0) {
            html = injectedHtml
            changed = true
            log(`    ↳ JSON-LD in ${relative(dir, filePath)}: ${injected.join(', ')}`, verbose, true)
          }
        }

        if (changed) {
          writeFileSync(filePath, html, 'utf-8')
          result.transformed++
        }
      } catch (err) {
        result.errors.push(`${filePath}: ${err}`)
        log(`  ✗ Failed to transform ${filePath}: ${err}`)
      }
    }
    log(`  ✓ Transformed ${result.transformed} HTML file(s)`)
  }

  // ── 7. Write config ───────────────────────────────────────────────────────
  const configPath = join(dir === '.' ? process.cwd() : dir, 'ai-layer.config.json')
  if (!existsSync(configPath)) {
    const cfg = {
      siteUrl, siteName, siteDescription, lang,
      sitemapUrl: options.sitemapUrl ?? `${base}/sitemap.xml`,
    }
    writeFileSync(configPath, JSON.stringify(cfg, null, 2) + '\n', 'utf-8')
    result.generated.push('ai-layer.config.json')
  }

  // ── Final audit ───────────────────────────────────────────────────────────
  if (indexHtml && (transformHtml || doInjectJsonLd)) {
    try {
      const html = readFileSync(indexHtml, 'utf-8')
      const audit = auditHtml(html, siteUrl)
      result.auditScoreAfter = audit.score
    } catch { /* skip */ }
  }

  log('\n📊 Summary:')
  log(`   Generated: ${result.generated.length} files`)
  log(`   Transformed: ${result.transformed} HTML files`)
  if (result.skipped.length > 0) log(`   Skipped: ${result.skipped.join(', ')}`)
  if (result.errors.length > 0) log(`   Errors: ${result.errors.length}`)
  if (result.auditScoreBefore > 0) {
    log(`   AI Score: ${result.auditScoreBefore}/100 → ${result.auditScoreAfter}/100 ✨`)
  }

  // ── Plain-language changelog (hand this to the client's developer) ──────────
  try {
    const changes: string[] = []
    if (result.auditScoreBefore > 0) {
      const d = result.auditScoreAfter - result.auditScoreBefore
      changes.push(`AI readiness score: ${result.auditScoreBefore}/100 -> ${result.auditScoreAfter}/100 (${d >= 0 ? '+' : ''}${d}).`)
    }
    if (result.transformed > 0) changes.push(`Cleaned the HTML structure and embedded Schema.org JSON-LD in ${result.transformed} page(s) so AI crawlers can parse and cite the content.`)
    for (const g of result.generated) {
      const base = g.split(/[\\/]/).pop() || g
      if (base === 'sitemap.xml') changes.push('Added sitemap.xml so AI crawlers can discover every page.')
      else if (base === 'robots.txt') changes.push('Patched robots.txt with explicit AI-crawler directives.')
      else if (base === 'agent-card.json') changes.push('Published agent-card.json (A2A) describing what the site can do for autonomous agents.')
      else if (base === 'llms.txt' || base === 'llms-full.txt') changes.push('Generated llms.txt for developer agents (Cursor, Claude Code); note: AI search crawlers largely ignore it.')
    }
    if (changes.length) {
      const md = [
        '# What changed (ai-layer)',
        '',
        'Plain-language summary you can forward to your developer.',
        '',
        ...changes.map(c => `- ${c}`),
        '',
        'Every change is additive and reversible. Re-run `ai-layer audit` to confirm the new score.',
        '',
      ].join('\n')
      const changesPath = join(dir, 'CHANGES.md')
      writeFileSync(changesPath, md, 'utf-8')
      result.generated.push(changesPath)
      log(`   Wrote ${changesPath} (forward this to the client's dev)`)
    }
  } catch { /* non-fatal */ }

  log('\n✅ ai-layer install complete\n')

  return result
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function findIndexHtml(dir: string): string | null {
  const candidates = ['index.html', 'public/index.html', 'dist/index.html', 'out/index.html']
  for (const c of candidates) {
    const p = join(dir, c)
    if (existsSync(p)) return p
  }
  return null
}

function extractTitleFromHtml(dir: string, url: string, siteUrl: string): string {
  const filePath = urlToFilePath(dir, url, siteUrl)
  if (!filePath || !existsSync(filePath)) return url
  try {
    const html = readFileSync(filePath, 'utf-8')
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i)
    return match?.[1]?.trim() ?? url
  } catch { return url }
}

function urlToFilePath(dir: string, url: string, siteUrl: string): string | null {
  try {
    const base = new URL(siteUrl)
    const target = new URL(url)
    const path = target.pathname.replace(base.pathname.replace(/\/$/, ''), '')
    const htmlPath = path === '/' || path === '' ? 'index.html' : path.replace(/^\//, '') + '.html'
    const full = join(dir, htmlPath)
    return existsSync(full) ? full : null
  } catch { return null }
}

function filePathToUrl(filePath: string, dir: string, siteUrl: string): string {
  const rel = relative(dir, filePath).replace(/\\/g, '/')
  const path = '/' + rel.replace(/\.html$/, '').replace(/\/index$/, '')
  return siteUrl.replace(/\/$/, '') + (path === '/index' ? '/' : path)
}

function relative(from: string, to: string): string {
  return nodeRelative(from, to)
}
