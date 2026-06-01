/**
 * JSON-LD auto-injector - extracts signals from HTML and generates Schema.org markup.
 * Injected as <script type="application/ld+json"> into <head>.
 */
import { JSDOM } from 'jsdom'

export interface JsonLdConfig {
  siteUrl: string
  siteName: string
  siteDescription?: string
  orgEmail?: string
  orgPhone?: string
  orgAddress?: string
  injectOrganization?: boolean
  injectBreadcrumbs?: boolean
  injectFaq?: boolean
  injectArticle?: boolean
  injectWebsite?: boolean
}

interface QAPair {
  question: string
  answer: string
}

export function injectJsonLd(html: string, config: JsonLdConfig): { html: string; injected: string[] } {
  const dom = new JSDOM(html, { url: config.siteUrl })
  const doc = dom.window.document
  const injected: string[] = []

  // Gather existing JSON-LD types so we don't duplicate
  const existingTypes = getExistingSchemaTypes(doc)

  const schemas: object[] = []

  // ── WebSite with SearchAction + SpeakableSpecification ───────────────────
  if (config.injectWebsite !== false && !existingTypes.has('WebSite')) {
    // Extract first H1 and meta description for speakable content
    const h1Text = doc.querySelector('h1')?.textContent?.trim() ?? ''
    const metaDesc = doc.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? ''
    const speakableCssSelectors = ['h1', '[data-speakable]', '.hero-title', '#faq'].filter(
      sel => !!doc.querySelector(sel)
    )

    const websiteSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: config.siteName,
      url: config.siteUrl,
      description: config.siteDescription ?? metaDesc,
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${config.siteUrl}/?s={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    }
    if (speakableCssSelectors.length > 0) {
      websiteSchema.speakable = {
        '@type': 'SpeakableSpecification',
        cssSelector: speakableCssSelectors,
      }
    }
    schemas.push(websiteSchema)
    injected.push('WebSite')
  }

  // ── Organization ──────────────────────────────────────────────────────────
  if (config.injectOrganization !== false && !existingTypes.has('Organization') && !existingTypes.has('LocalBusiness')) {
    const org: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: config.siteName,
      url: config.siteUrl,
      description: config.siteDescription ?? '',
    }
    if (config.orgEmail) org.email = config.orgEmail
    if (config.orgPhone) org.telephone = config.orgPhone
    if (config.orgAddress) org.address = { '@type': 'PostalAddress', addressCountry: 'PL', streetAddress: config.orgAddress }

    // Try to find logo
    const logoEl = doc.querySelector<HTMLImageElement>('img[class*="logo"], img[alt*="logo"], img[alt*="Logo"], header img')
    if (logoEl?.src) org.logo = logoEl.src

    // Extract social links from footer/header
    const socialLinks = extractSocialLinks(doc)
    if (socialLinks.length > 0) org.sameAs = socialLinks

    schemas.push(org)
    injected.push('Organization')
  }

  // ── BreadcrumbList ────────────────────────────────────────────────────────
  if (config.injectBreadcrumbs !== false && !existingTypes.has('BreadcrumbList')) {
    const breadcrumbs = extractBreadcrumbs(doc, config.siteUrl)
    if (breadcrumbs.length > 1) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((b, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: b.name,
          item: b.url,
        })),
      })
      injected.push('BreadcrumbList')
    }
  }

  // ── FAQPage - extract Q&A from <details>, <dl>, heading+paragraph patterns ─
  if (config.injectFaq !== false && !existingTypes.has('FAQPage')) {
    const qaPairs = extractQAPairs(doc)
    if (qaPairs.length >= 2) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: qaPairs.map(qa => ({
          '@type': 'Question',
          name: qa.question,
          acceptedAnswer: { '@type': 'Answer', text: qa.answer },
        })),
      })
      injected.push(`FAQPage (${qaPairs.length} Q&A)`)
    }
  }

  // ── Article / BlogPosting - for pages with article/time elements ──────────
  if (config.injectArticle !== false && !existingTypes.has('Article') && !existingTypes.has('BlogPosting')) {
    const article = doc.querySelector('article')
    const timeEl = doc.querySelector('time[datetime]')
    const h1 = doc.querySelector('h1')
    const headline = h1?.textContent?.trim() ?? ''
    if (article && headline) {
      // Pull meta signals for richer Article schema
      const metaDesc = doc.querySelector<HTMLMetaElement>('meta[name="description"]')?.content
      const ogImage = doc.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content
      const publishedMeta = doc.querySelector<HTMLMetaElement>('meta[property="article:published_time"]')?.content
      const ogTitle = doc.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content

      // Prefer the page's real canonical URL over the site root, so we never
      // feed AI engines a wrong canonical for a sub-page article.
      const canonicalUrl = doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href
        ?? doc.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content
        ?? config.siteUrl
      const schema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: ogTitle ?? headline,
        url: canonicalUrl,
        description: metaDesc ?? config.siteDescription ?? '',
        publisher: { '@type': 'Organization', name: config.siteName, url: config.siteUrl },
        author: { '@type': 'Organization', name: config.siteName },
      }
      const dateStr = publishedMeta ?? timeEl?.getAttribute('datetime') ?? null
      if (dateStr) {
        schema.datePublished = dateStr
        schema.dateModified = dateStr
      }
      if (ogImage) {
        schema.image = { '@type': 'ImageObject', url: ogImage }
      }
      schemas.push(schema)
      injected.push('Article')
    }
  }

  // Inject all schemas into <head>
  if (schemas.length > 0) {
    const head = doc.head ?? doc.querySelector('head')
    if (head) {
      for (const schema of schemas) {
        const script = doc.createElement('script')
        script.type = 'application/ld+json'
        script.textContent = JSON.stringify(schema, null, 2)
        head.appendChild(script)
      }
    }
  }

  return { html: dom.serialize(), injected }
}

function getExistingSchemaTypes(doc: Document): Set<string> {
  const types = new Set<string>()
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]')
  for (const s of Array.from(scripts)) {
    try {
      const data = JSON.parse(s.textContent ?? '')
      // JSON-LD may be a single object OR an array of objects (both valid)
      const nodes = Array.isArray(data) ? data : [data]
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue
        if (node['@type']) types.add(node['@type'])
        if (Array.isArray(node['@graph'])) {
          for (const item of node['@graph']) {
            if (item && item['@type']) types.add(item['@type'])
          }
        }
      }
    } catch { /* skip malformed */ }
  }
  return types
}

function extractSocialLinks(doc: Document): string[] {
  const socialDomains = ['facebook.com', 'instagram.com', 'twitter.com', 'x.com', 'linkedin.com', 'tiktok.com', 'youtube.com', 'pinterest.com']
  const links = doc.querySelectorAll<HTMLAnchorElement>('a[href]')
  return Array.from(links)
    .map(a => a.href)
    .filter(href => socialDomains.some(d => href.includes(d)))
    .filter((href, i, arr) => arr.indexOf(href) === i)
    .slice(0, 8)
}

function extractBreadcrumbs(doc: Document, siteUrl: string): Array<{ name: string; url: string }> {
  // Try nav[aria-label="breadcrumb"], ol.breadcrumb, [itemtype*="BreadcrumbList"]
  const breadcrumbEl = doc.querySelector('nav[aria-label*="breadcrumb" i], ol.breadcrumb, [itemtype*="BreadcrumbList"]')
  if (breadcrumbEl) {
    const items = breadcrumbEl.querySelectorAll('li, [itemprop="itemListElement"]')
    const result: Array<{ name: string; url: string }> = []
    for (const item of Array.from(items)) {
      const link = item.querySelector<HTMLAnchorElement>('a[href]')
      const name = link?.textContent?.trim() ?? item.textContent?.trim() ?? ''
      const url = link?.href ?? siteUrl
      if (name) result.push({ name, url })
    }
    if (result.length > 1) return result
  }
  // No real breadcrumb markup found: do NOT fabricate a BreadcrumbList from the
  // URL path. Injecting structured data for navigation that does not exist on
  // the page can trigger rich-result mismatches and misleads AI engines.
  return []
}

function extractQAPairs(doc: Document): QAPair[] {
  const pairs: QAPair[] = []

  // Pattern 1: <details><summary>Q</summary>A</details>
  const details = doc.querySelectorAll('details')
  for (const detail of Array.from(details)) {
    const summary = detail.querySelector('summary')
    if (!summary) continue
    const question = summary.textContent?.trim() ?? ''
    const answer = Array.from(detail.childNodes)
      .filter(n => n !== summary)
      .map(n => n.textContent?.trim())
      .filter(Boolean)
      .join(' ')
      .slice(0, 500)
    if (question && answer) pairs.push({ question, answer })
  }

  // Pattern 2: <dt>Q</dt><dd>A</dd>
  const dts = doc.querySelectorAll('dt')
  for (const dt of Array.from(dts)) {
    const dd = dt.nextElementSibling
    if (dd?.tagName.toLowerCase() !== 'dd') continue
    const question = dt.textContent?.trim() ?? ''
    const answer = dd.textContent?.trim().slice(0, 500) ?? ''
    if (question && answer) pairs.push({ question, answer })
  }

  // Pattern 3: [data-faq], [class*="faq"], [id*="faq"] sections with h3+p
  const faqSection = doc.querySelector('[id*="faq" i], [class*="faq" i], section[aria-label*="FAQ" i]')
  if (faqSection) {
    const headings = faqSection.querySelectorAll('h2, h3, h4, strong')
    for (const h of Array.from(headings)) {
      const question = h.textContent?.trim() ?? ''
      if (!question.includes('?') && question.length < 10) continue
      const answer = h.nextElementSibling?.textContent?.trim().slice(0, 500) ?? ''
      if (question && answer) pairs.push({ question, answer })
    }
  }

  // Pattern 4: headings that look like questions (end with ?)
  if (pairs.length < 2) {
    const headings = doc.querySelectorAll('h2, h3')
    for (const h of Array.from(headings)) {
      const text = h.textContent?.trim() ?? ''
      if (!text.endsWith('?') || text.length < 10) continue
      const next = h.nextElementSibling
      if (!next) continue
      const answer = next.textContent?.trim().slice(0, 500) ?? ''
      if (answer.length > 20) pairs.push({ question: text, answer })
    }
  }

  // Deduplicate by question
  const seen = new Set<string>()
  return pairs.filter(p => {
    if (seen.has(p.question)) return false
    seen.add(p.question)
    return true
  }).slice(0, 20)
}
