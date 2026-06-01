#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const command = args[0]

// ─── helpers ─────────────────────────────────────────────────────────────────

function flag(name: string): string | null {
  const arg = args.find(a => a.startsWith(`--${name}=`) || a === `--${name}`)
  if (!arg) return null
  if (arg.includes('=')) return arg.split('=').slice(1).join('=')
  const next = args[args.indexOf(arg) + 1]
  return next?.startsWith('--') ? null : next ?? null
}

function log(msg: string) { process.stdout.write(msg + '\n') }
function err(msg: string) { process.stderr.write('✗ ' + msg + '\n') }

async function loadConfig(): Promise<Record<string, unknown>> {
  const configPath = resolve(process.cwd(), 'ai-layer.config.json')
  if (existsSync(configPath)) {
    return JSON.parse(readFileSync(configPath, 'utf-8'))
  }
  return {}
}

// ─── commands ─────────────────────────────────────────────────────────────────

async function cmdGenerate() {
  const { generateLlmsTxt, generateLlmsTxtFromPages } = await import('../generators/llms-txt.js')
  const { generateAgentCard, agentCardToJson } = await import('../generators/agent-card.js')
  const { robotsTxtDirectives } = await import('../detector/ai-agents.js')

  const cfg = await loadConfig()
  const sitemapUrl = flag('sitemap') ?? cfg['sitemapUrl'] as string ?? null
  const url = flag('url') ?? cfg['siteUrl'] as string
  const title = flag('title') ?? cfg['siteName'] as string ?? 'My Site'
  const description = flag('description') ?? cfg['siteDescription'] as string ?? ''
  const outDir = flag('out') ?? '.'

  if (!url) {
    err('--url is required (e.g. --url=https://example.com)')
    process.exit(1)
  }

  log(`\nGenerating AI layer files for: ${url}\n`)

  // 1. llms.txt
  let llmsTxt: string
  if (sitemapUrl) {
    log('  Fetching sitemap…')
    const result = await generateLlmsTxt({ sitemapUrl, title, description })
    llmsTxt = result.llmsTxt
    if (args.includes('--full')) {
      const { gate } = await import('../license/index.js')
      const g = gate('generate:full')
      if (g.allowed) {
        writeFileSync(resolve(outDir, 'llms-full.txt'), result.llmsFullTxt, 'utf-8')
        log(`  ✓ llms-full.txt (${result.entries.length} pages)`)
      } else {
        log(`  ⤿ llms-full.txt skipped - --full requires ai-layer Pro (current tier: ${g.current}). Run: ai-layer license`)
      }
    }
  } else {
    llmsTxt = `# ${title}\n\n> ${description}\n\n## Pages\n- [Home](${url}/): ${description}\n`
    log('  ℹ No --sitemap provided - generating minimal llms.txt')
  }
  writeFileSync(resolve(outDir, 'llms.txt'), llmsTxt, 'utf-8')
  log('  ✓ llms.txt')

  // 2. Agent Card
  const wellKnownDir = resolve(outDir, '.well-known')
  mkdirSync(wellKnownDir, { recursive: true })
  const card = generateAgentCard({ siteName: title, siteDescription: description, siteUrl: url })
  writeFileSync(resolve(wellKnownDir, 'agent-card.json'), agentCardToJson(card), 'utf-8')
  log('  ✓ .well-known/agent-card.json')

  // 3. robots.txt snippet
  const robotsSnippet = robotsTxtDirectives()
  writeFileSync(resolve(outDir, 'robots-ai-snippet.txt'), robotsSnippet, 'utf-8')
  log('  ✓ robots-ai-snippet.txt (merge into your robots.txt)')

  log(`\n✅ Done. Add these files to your project root and deploy.\n`)
}

async function cmdAudit() {
  const { auditHtml, formatAuditReport } = await import('../clean/audit.js')
  const url = args[1] ?? flag('url')
  if (!url) {
    err('Usage: ai-layer audit <url>')
    process.exit(1)
  }

  const jsonMode = args.includes('--json')
  if (!jsonMode) log(`\nAuditing: ${url}\n`)

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ai-layer/0.2 auditor' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const html = await res.text()
    const result = auditHtml(html, url)

    if (args.includes('--json')) {
      const { gate } = await import('../license/index.js')
      const g = gate('audit:json')
      if (!g.allowed) {
        err(`audit --json requires ai-layer Pro (current tier: ${g.current}). Run: ai-layer license`)
        process.exit(1)
      }
      log(JSON.stringify(result, null, 2))
      return
    }

    log(formatAuditReport(result))

    // Check if llms.txt exists
    process.stdout.write('\nChecking AI files…\n')
    const checks = ['/llms.txt', '/.well-known/agent-card.json', '/robots.txt']
    const base = new URL(url).origin
    for (const path of checks) {
      try {
        const r = await fetch(base + path, { headers: { 'User-Agent': 'ai-layer/0.1' } })
        log(`  ${r.ok ? '✓' : '✗'} ${base + path} - HTTP ${r.status}`)
      } catch {
        log(`  ✗ ${base + path} - unreachable`)
      }
    }
  } catch (e) {
    err(`Failed to audit: ${e}`)
    process.exit(1)
  }
}

async function cmdInstall() {
  const { install } = await import('./install.js')
  const cfg = await loadConfig()

  const dir = flag('dir') ?? '.'
  const url = flag('url') ?? cfg['siteUrl'] as string
  const title = flag('title') ?? cfg['siteName'] as string ?? ''
  const description = flag('description') ?? cfg['siteDescription'] as string ?? ''

  if (!url || !title) {
    err('Usage: ai-layer install --url=<url> --title=<name> [--description=<text>] [--dir=<path>] [--sitemap=<url>]')
    err('  --url       Site URL (required)')
    err('  --title     Site name (required)')
    err('  --description  One-sentence site description')
    err('  --dir       Directory to scan (default: .)')
    err('  --sitemap   Sitemap URL for llms.txt generation')
    err('  --org-email Contact email (optional, for JSON-LD)')
    err('  --org-phone Contact phone (optional, for JSON-LD)')
    err('  --no-html   Skip HTML transformation')
    err('  --no-jsonld Skip JSON-LD injection')
    err('  --no-robots Skip robots.txt patching')
    err('  --no-sitemap Skip sitemap.xml generation')
    err('  --lang      HTML lang attribute (default: pl)')
    process.exit(1)
  }

  await install({
    dir: resolve(dir),
    siteUrl: url,
    siteName: title,
    siteDescription: description,
    sitemapUrl: flag('sitemap') ?? cfg['sitemapUrl'] as string | undefined,
    orgEmail: flag('org-email') ?? undefined,
    orgPhone: flag('org-phone') ?? undefined,
    lang: flag('lang') ?? 'pl',
    transformHtml: !args.includes('--no-html'),
    injectJsonLd: !args.includes('--no-jsonld'),
    patchRobots: !args.includes('--no-robots'),
    generateSitemap: !args.includes('--no-sitemap'),
    verbose: args.includes('--verbose') || args.includes('-v'),
  })
}

async function cmdTransform() {
  const { enhanceHtml } = await import('../enhancer/html-enhancer.js')
  const { injectJsonLd } = await import('../enhancer/json-ld.js')
  const { scanHtmlDir } = await import('../generators/sitemap.js')
  const { readFileSync: rfs, writeFileSync: wfs } = await import('node:fs')
  const { relative: rel } = await import('node:path')
  const cfg = await loadConfig()

  const dir = resolve(flag('dir') ?? '.')
  const url = flag('url') ?? cfg['siteUrl'] as string
  const title = flag('title') ?? cfg['siteName'] as string ?? 'My Site'
  const description = flag('description') ?? cfg['siteDescription'] as string ?? ''
  const lang = flag('lang') ?? 'pl'
  const noEnhance = args.includes('--no-enhance')
  const noJsonLd = args.includes('--no-jsonld')

  if (!url) {
    err('--url is required')
    process.exit(1)
  }

  const entries = scanHtmlDir(dir, url)
  log(`\nTransforming ${entries.length} HTML files in ${dir}…\n`)
  let count = 0

  for (const entry of entries) {
    const path = entry.url.replace(url.replace(/\/$/, ''), '')
    const htmlPath = path === '/' || path === '' ? 'index.html' : path.replace(/^\//, '') + '.html'
    const { join: j } = await import('node:path')
    const { existsSync: ex } = await import('node:fs')
    const filePath = j(dir, htmlPath)
    if (!ex(filePath)) continue

    try {
      let html = rfs(filePath, 'utf-8')
      let changed = false
      const changes: string[] = []

      if (!noEnhance) {
        const r = enhanceHtml(html, { lang })
        if (!r.unchanged) { html = r.html; changed = true; changes.push(...r.changes) }
      }

      if (!noJsonLd) {
        const r = injectJsonLd(html, { siteUrl: entry.url, siteName: title, siteDescription: description })
        if (r.injected.length > 0) { html = r.html; changed = true; changes.push(...r.injected.map(s => `JSON-LD:${s}`)) }
      }

      if (changed) {
        wfs(filePath, html, 'utf-8')
        count++
        log(`  ✓ ${rel(dir, filePath)}: ${changes.join(', ')}`)
      }
    } catch (e) {
      err(`Failed to transform ${filePath}: ${e}`)
    }
  }

  log(`\n✅ Transformed ${count}/${entries.length} HTML files\n`)
}

async function cmdServe() {
  const { runMCPStdio } = await import('../mcp/server.js')
  const cfg = await loadConfig()
  const url = flag('url') ?? cfg['siteUrl'] as string
  const title = flag('title') ?? cfg['siteName'] as string ?? 'My Site'
  const description = flag('description') ?? cfg['siteDescription'] as string ?? ''

  if (!url) {
    err('--url is required')
    process.exit(1)
  }

  log(`Starting MCP stdio server for: ${url}`)
  log('Connect with: npx @modelcontextprotocol/inspector\n')

  await runMCPStdio({
    siteName: title,
    siteDescription: description,
    siteUrl: url,
  })
}

async function cmdInit() {
  const configPath = resolve(process.cwd(), 'ai-layer.config.json')
  if (existsSync(configPath)) {
    log('ai-layer.config.json already exists.')
    return
  }

  // Interactive init using readline
  const { createInterface } = await import('node:readline')
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const ask = (q: string): Promise<string> => new Promise(res => rl.question(q, res))

  log('\n🤖 ai-layer setup\n')
  const siteUrl = await ask('Site URL (e.g. https://example.com): ')
  const siteName = await ask('Site name: ')
  const siteDescription = await ask('Site description (1 sentence for AI): ')
  const sitemapUrl = await ask(`Sitemap URL [${siteUrl}/sitemap.xml]: `) || `${siteUrl}/sitemap.xml`
  rl.close()

  const config = { siteUrl, siteName, siteDescription, sitemapUrl }
  writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf-8')
  log('\n✓ ai-layer.config.json created')
  log('\nNext steps:')
  log('  npx ai-layer generate    ← generate llms.txt + agent-card.json')
  log('  npx ai-layer audit ' + siteUrl + '   ← check AI-friendliness')
  log('  npx ai-layer serve       ← test MCP server\n')
}

async function cmdCi() {
  const { auditHtml } = await import('../clean/audit.js')
  const url = args[1] ?? flag('url')
  const min = Number(flag('min') ?? 80)
  if (!url) {
    err('Usage: ai-layer ci <url> [--min=80]')
    process.exit(1)
  }
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'ai-layer/0.2 ci' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const result = auditHtml(await res.text(), url)
    const ok = result.score >= min
    log(`ai-layer ci: ${url} → ${result.score}/100 (threshold ${min}) - ${ok ? 'PASS ✓' : 'FAIL ✗'}`)
    if (!ok) {
      result.issues.filter(i => i.severity === 'error').forEach(i => err(`[${i.code}] ${i.message}`))
      process.exit(1)
    }
  } catch (e) {
    err(`ci failed: ${e}`)
    process.exit(1)
  }
}

async function cmdLicense() {
  const { verifyLicense, resolveLicenseKey } = await import('../license/index.js')
  const sub = args[1]

  if (sub === 'activate') {
    const key = args[2]
    if (!key) { err('Usage: ai-layer license activate <KEY>'); process.exit(1) }
    const r = verifyLicense(key)
    if (!r.valid) { err(`Invalid license key: ${r.reason}`); process.exit(1) }
    const { mkdirSync, writeFileSync: wfs } = await import('node:fs')
    const { homedir } = await import('node:os')
    const { join } = await import('node:path')
    const dir = join(homedir(), '.ai-layer')
    mkdirSync(dir, { recursive: true })
    wfs(join(dir, 'license'), key.trim() + '\n', { mode: 0o600 })
    log(`✓ Activated ${r.tier} license for ${r.payload?.email}`)
    return
  }

  const r = verifyLicense(resolveLicenseKey())
  log('\nai-layer license')
  log(`  tier:    ${r.tier}${r.valid ? '' : ' (no valid key - running free tier)'}`)
  if (r.payload?.email) log(`  issued:  ${r.payload.email}`)
  if (r.payload?.exp) log(`  expires: ${new Date(r.payload.exp * 1000).toISOString().slice(0, 10)}`)
  log('\n  Pro unlocks: generate --full, audit --json, framework presets, full JSON-LD suite')
  log('  Upgrade:     https://ai-layer.dev/pro\n')
}

function cmdHelp() {
  log(`
ai-layer - make any website AI-friendly

COMMANDS:
  install [options]              Full one-command AI-friendly setup (recommended)
  init                           Interactive setup → ai-layer.config.json
  generate [options]             Generate llms.txt, agent-card.json, robots snippet
  transform [options]            Transform HTML files in-place (semantic + JSON-LD)
  audit <url>                    Audit a website for AI-friendliness
  ci <url> [--min=80]            Audit and exit non-zero below threshold (CI gate)
  serve [options]                Start MCP stdio server (for testing)
  license [activate <KEY>]       Show tier or activate a Pro/Team key
  help                           Show this help

PRO (needs a license key - run: ai-layer license):
  generate --full                Also write llms-full.txt (deep, long-context)
  audit <url> --json             Machine-readable audit output for pipelines

OPTIONS (install/transform):
  --dir=<path>                   Directory to scan (default: .)
  --url=<url>                    Site URL (required)
  --title=<name>                 Site name (required)
  --description=<text>          Site description
  --sitemap=<url>                Sitemap URL (for llms.txt generation)
  --org-email=<email>            Contact email (for JSON-LD Organization)
  --org-phone=<phone>            Contact phone (for JSON-LD Organization)
  --lang=<code>                  HTML lang attribute (default: pl)
  --no-html                      Skip semantic HTML enhancement
  --no-jsonld                    Skip JSON-LD injection
  --no-robots                    Skip robots.txt patching
  --no-sitemap                   Skip sitemap.xml generation
  --verbose, -v                  Verbose output

OPTIONS (generate/serve):
  --url=<url>                    Site URL
  --sitemap=<url>                Sitemap URL (for llms.txt generation)
  --title=<name>                 Site name
  --description=<text>          Site description
  --out=<dir>                    Output directory (default: .)

EXAMPLES:
  npx ai-layer install --dir=./dist --url=https://example.com --title="My Site" --description="..."
  npx ai-layer init
  npx ai-layer generate --url=https://zaproszeniaonline.com --sitemap=https://zaproszeniaonline.com/sitemap.xml
  npx ai-layer transform --dir=./public --url=https://zaproszeniaonline.com --title="Zaproszenia Online"
  npx ai-layer audit https://zaproszeniaonline.com
  npx ai-layer serve --url=https://zaproszeniaonline.com
`)
}

// ─── main ─────────────────────────────────────────────────────────────────────

switch (command) {
  case 'install':   await cmdInstall();   break
  case 'transform': await cmdTransform(); break
  case 'generate':  await cmdGenerate();  break
  case 'audit':     await cmdAudit();     break
  case 'ci':        await cmdCi();        break
  case 'serve':     await cmdServe();     break
  case 'init':      await cmdInit();      break
  case 'license':   await cmdLicense();   break
  case 'help':
  case '--help':
  case '-h':
  default:
    cmdHelp()
}
