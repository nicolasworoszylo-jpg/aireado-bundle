import { JSDOM } from 'jsdom'
import { Readability } from '@mozilla/readability'
import TurndownService from 'turndown'

export interface CleanPage {
  title: string
  markdown: string
  excerpt: string
  url: string
  byline: string | null
  publishedTime: string | null
  siteName: string | null
  lang: string | null
  wordCount: number
}

const td = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
})

// Keep tables readable
td.addRule('tables', {
  filter: ['table'],
  replacement: (_content, node) => {
    const el = node as Element
    const rows = Array.from(el.querySelectorAll('tr'))
    if (rows.length === 0) return ''

    const lines = rows.map(row => {
      const cells = Array.from(row.querySelectorAll('th, td'))
      return '| ' + cells.map(c => c.textContent?.trim().replace(/\n/g, ' ') ?? '').join(' | ') + ' |'
    })

    // Insert separator after header row
    if (lines.length > 1) {
      const cols = rows[0].querySelectorAll('th, td').length
      lines.splice(1, 0, '|' + ' --- |'.repeat(cols))
    }
    return '\n\n' + lines.join('\n') + '\n\n'
  },
})

export function cleanHtmlToMarkdown(html: string, url: string): CleanPage {
  const dom = new JSDOM(html, { url })
  const doc = dom.window.document

  // Extract Schema.org publishedTime before Readability strips it
  const jsonLd = extractJsonLd(doc)
  const metaDate: string | null = doc.querySelector<HTMLMetaElement>('meta[property="article:published_time"]')?.content
    ?? (typeof jsonLd?.datePublished === 'string' ? jsonLd.datePublished : null)

  const reader = new Readability(doc, {
    charThreshold: 20,
    keepClasses: false,
  })

  const article = reader.parse()

  if (!article) {
    // Fallback: just extract body text
    const bodyText = dom.window.document.body?.textContent?.trim() ?? ''
    return {
      title: doc.title ?? '',
      markdown: bodyText,
      excerpt: bodyText.slice(0, 200),
      url,
      byline: null,
      publishedTime: null,
      siteName: null,
      lang: null,
      wordCount: bodyText.split(/\s+/).filter(Boolean).length,
    }
  }

  const markdown = td.turndown(article.content ?? '')
  const wordCount = markdown.split(/\s+/).filter(Boolean).length

  return {
    title: article.title ?? '',
    markdown,
    excerpt: article.excerpt ?? markdown.slice(0, 200),
    url,
    byline: typeof article.byline === 'string' ? article.byline : null,
    publishedTime: metaDate,
    siteName: typeof article.siteName === 'string' ? article.siteName : null,
    lang: typeof article.lang === 'string' ? article.lang : null,
    wordCount,
  }
}

export function formatCleanPage(page: CleanPage): string {
  const meta: string[] = []
  if (page.publishedTime) meta.push(`Date: ${page.publishedTime}`)
  if (page.byline) meta.push(`Author: ${page.byline}`)
  if (page.siteName) meta.push(`Site: ${page.siteName}`)

  const header = [
    `# ${page.title}`,
    `URL: ${page.url}`,
    ...meta,
    '',
    '',
  ].join('\n')

  return header + page.markdown
}

function extractJsonLd(doc: Document): Record<string, unknown> | null {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]')
  for (const script of Array.from(scripts)) {
    try {
      const data = JSON.parse(script.textContent ?? '')
      if (data && typeof data === 'object') return data as Record<string, unknown>
    } catch {
      // ignore malformed JSON-LD
    }
  }
  return null
}

export async function fetchAndClean(url: string): Promise<CleanPage> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'ai-layer/0.1 (AI-friendly content extractor)',
      'Accept': 'text/html,application/xhtml+xml',
    },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`)
  const html = await res.text()
  return cleanHtmlToMarkdown(html, url)
}
