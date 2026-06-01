import { JSDOM } from 'jsdom'

export interface AuditIssue {
  severity: 'error' | 'warning' | 'info'
  code: string
  message: string
  count?: number
}

export interface AuditResult {
  url: string
  score: number // 0-100
  issues: AuditIssue[]
  passed: string[]
}

export function auditHtml(html: string, url: string): AuditResult {
  const dom = new JSDOM(html, { url })
  const doc = dom.window.document
  const issues: AuditIssue[] = []
  const passed: string[] = []

  // 1. Semantic HTML checks
  const hasMain = !!doc.querySelector('main')
  const hasNav = !!doc.querySelector('nav')
  const hasHeader = !!doc.querySelector('header')
  const hasFooter = !!doc.querySelector('footer')
  const hasArticle = !!doc.querySelector('article, section')

  if (!hasMain) issues.push({ severity: 'error', code: 'NO_MAIN', message: 'Missing <main> element - AI agents cannot identify primary content' })
  else passed.push('<main> present')

  if (!hasNav) issues.push({ severity: 'warning', code: 'NO_NAV', message: 'Missing <nav> element - AI agents cannot identify navigation' })
  else passed.push('<nav> present')

  if (!hasHeader) issues.push({ severity: 'warning', code: 'NO_HEADER', message: 'Missing <header> element' })
  else passed.push('<header> present')

  if (!hasFooter) issues.push({ severity: 'info', code: 'NO_FOOTER', message: 'Missing <footer> element' })
  if (!hasArticle) issues.push({ severity: 'info', code: 'NO_ARTICLE', message: 'No <article> or <section> - content blocks not semantically marked' })

  // 2. Heading hierarchy
  const h1s = doc.querySelectorAll('h1')
  if (h1s.length === 0) issues.push({ severity: 'error', code: 'NO_H1', message: 'Missing <h1> - AI agents use this as the page topic' })
  else if (h1s.length > 1) issues.push({ severity: 'warning', code: 'MULTIPLE_H1', message: `Multiple <h1> (${h1s.length}) - AI agents expect a single main topic per page`, count: h1s.length })
  else passed.push('Single <h1> present')

  // 3. Interactive elements - div buttons
  const divButtons = Array.from(doc.querySelectorAll('div, span')).filter(el => {
    const role = el.getAttribute('role')
    const onclick = el.getAttribute('onclick')
    const cls = typeof el.className === 'string' ? el.className : ''
    const enhanced = el.getAttribute('data-ai-enhanced')
    const ariaHidden = el.getAttribute('aria-hidden')
    // Skip aria-hidden elements (intentionally removed from AT)
    if (ariaHidden === 'true') return false
    // Skip elements already enhanced by ai-layer
    if (enhanced === 'button') return false
    // Skip if already has proper role=button with tabindex (manually fixed)
    if (role === 'button' && el.getAttribute('tabindex')) return false
    // Skip if element is just a CTA/button container (contains actual interactive children)
    if (el.querySelector('button, a[href], input[type="submit"]')) return false
    // Class check: only match exact button/CTA class names (word boundaries), not containers
    const hasButtonClass = /\b(btn|button|cta-btn|cta-button)\b/i.test(cls)
    return role === 'button' || !!onclick || hasButtonClass
  })
  if (divButtons.length > 0) {
    issues.push({ severity: 'error', code: 'DIV_BUTTONS', message: `${divButtons.length} clickable <div>/<span> elements found - AI agents cannot identify these as interactive. Use <button> or <a>.`, count: divButtons.length })
  } else {
    passed.push('No div-buttons detected')
  }

  // 4. Form labels
  const inputs = doc.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"])')
  const unlabeledInputs = Array.from(inputs).filter(input => {
    const id = input.getAttribute('id')
    const ariaLabel = input.getAttribute('aria-label')
    const ariaLabelledby = input.getAttribute('aria-labelledby')
    const hasLabel = id ? Array.from(doc.querySelectorAll('label[for]')).some(l => l.getAttribute('for') === id) : false
    return !hasLabel && !ariaLabel && !ariaLabelledby
  })
  if (unlabeledInputs.length > 0) {
    issues.push({ severity: 'warning', code: 'UNLABELED_INPUTS', message: `${unlabeledInputs.length} input(s) without labels - AI agents cannot determine field purpose`, count: unlabeledInputs.length })
  } else if (inputs.length > 0) {
    passed.push('All inputs have labels')
  }

  // 5. Images without alt
  const images = doc.querySelectorAll('img')
  const noAlt = Array.from(images).filter(img => !img.getAttribute('alt'))
  if (noAlt.length > 0) {
    issues.push({ severity: 'warning', code: 'IMAGES_NO_ALT', message: `${noAlt.length} image(s) missing alt text - AI cannot understand visual content`, count: noAlt.length })
  } else if (images.length > 0) {
    passed.push('All images have alt text')
  }

  // 6. JSON-LD structured data
  const jsonLd = doc.querySelectorAll('script[type="application/ld+json"]')
  if (jsonLd.length === 0) {
    issues.push({ severity: 'error', code: 'NO_JSON_LD', message: 'No JSON-LD structured data - AI citation engines rely on Schema.org markup' })
  } else {
    passed.push(`JSON-LD present (${jsonLd.length} block${jsonLd.length > 1 ? 's' : ''})`)
  }

  // 7. Meta description
  const metaDesc = doc.querySelector('meta[name="description"]')
  if (!metaDesc?.getAttribute('content')) {
    issues.push({ severity: 'warning', code: 'NO_META_DESCRIPTION', message: 'Missing meta description - AI uses this for page summaries' })
  } else {
    passed.push('Meta description present')
  }

  // 8. llms.txt check (info only)
  issues.push({ severity: 'info', code: 'CHECK_LLMS_TXT', message: 'Verify /llms.txt exists - run: curl ' + url.replace(/\/$/, '') + '/llms.txt' })

  // 9. robots.txt AI directives (info only)
  issues.push({ severity: 'info', code: 'CHECK_ROBOTS', message: 'Verify robots.txt includes AI crawler directives (GPTBot, ClaudeBot, PerplexityBot)' })

  // 10. GEO citation-worthiness — Princeton KDD 2024 levers (advisory, no score impact)
  const bodyText = (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const wordCount = bodyText ? bodyText.split(' ').length : 0

  const externalLinks = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')).filter(a => {
    try { return new URL(a.href).host !== new URL(url).host } catch { return false }
  })
  if (externalLinks.length === 0) {
    issues.push({ severity: 'info', code: 'NO_EXTERNAL_CITATIONS', message: 'No outbound citations — AI engines favour pages that cite sources (Princeton KDD 2024: up to +115% citation rate). Link authoritative sources.' })
  } else {
    passed.push(`Outbound citations present (${externalLinks.length})`)
  }

  const hasStats = /\b\d{2,}\b/.test(bodyText) || /\d+([.,]\d+)?\s*%/.test(bodyText)
  if (!hasStats) {
    issues.push({ severity: 'info', code: 'NO_STATISTICS', message: 'Few or no statistics — concrete numbers raise AI citation likelihood (Princeton: +41%).' })
  }

  if (!/<blockquote/i.test(html) && !/[“”].{12,}[“”]/.test(bodyText)) {
    issues.push({ severity: 'info', code: 'NO_QUOTES', message: 'No quotations — quoting sources raises AI citation likelihood (Princeton: +28%).' })
  }

  // 11. SPA crawlability risk — AI crawlers do not execute JavaScript
  const scriptCount = doc.querySelectorAll('script[src], script:not([type])').length
  if (wordCount < 50 && scriptCount >= 3) {
    issues.push({ severity: 'info', code: 'SPA_RISK', message: 'Very little text but many scripts — likely a client-rendered SPA. AI crawlers do not run JavaScript, so they may see almost nothing. Add server-side rendering or prerendering.' })
  }

  // Score: errors = -15, warnings = -5, each
  const errorCount = issues.filter(i => i.severity === 'error').length
  const warnCount = issues.filter(i => i.severity === 'warning').length
  const score = Math.max(0, 100 - errorCount * 15 - warnCount * 5)

  return { url, score, issues, passed }
}

export function formatAuditReport(result: AuditResult): string {
  const lines: string[] = [
    `\n🔍 AI-Friendliness Audit: ${result.url}`,
    `Score: ${result.score}/100\n`,
  ]

  const errors = result.issues.filter(i => i.severity === 'error')
  const warnings = result.issues.filter(i => i.severity === 'warning')
  const infos = result.issues.filter(i => i.severity === 'info')

  if (errors.length > 0) {
    lines.push('❌ Errors (fix these first):')
    errors.forEach(i => lines.push(`  [${i.code}] ${i.message}`))
    lines.push('')
  }

  if (warnings.length > 0) {
    lines.push('⚠️  Warnings:')
    warnings.forEach(i => lines.push(`  [${i.code}] ${i.message}`))
    lines.push('')
  }

  if (infos.length > 0) {
    lines.push('ℹ️  Info:')
    infos.forEach(i => lines.push(`  [${i.code}] ${i.message}`))
    lines.push('')
  }

  if (result.passed.length > 0) {
    lines.push('✅ Passed:')
    result.passed.forEach(p => lines.push(`  ${p}`))
  }

  return lines.join('\n')
}
