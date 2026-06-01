export interface LlmsTxtConfig {
  sitemapUrl: string
  title: string
  description: string
  excludePaths?: string[]
  includePaths?: string[]
  maxPages?: number
}

export interface SitemapEntry {
  url: string
  title?: string
  description?: string
  lastmod?: string
  section?: string
}

export interface LlmsOutput {
  llmsTxt: string
  llmsFullTxt: string
  entries: SitemapEntry[]
}

async function parseSitemap(url: string, visited = new Set<string>()): Promise<string[]> {
  if (visited.has(url)) return []
  visited.add(url)

  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'ai-layer/0.1 sitemap-parser' } })
    if (!res.ok) return []
    const text = await res.text()

    // Sitemap index → recurse
    if (text.includes('<sitemapindex')) {
      const matches = text.match(/<loc>([^<]+)<\/loc>/g) ?? []
      const childUrls = matches.map(m => m.replace(/<\/?loc>/g, '').trim())
      const nested = await Promise.all(childUrls.map(u => parseSitemap(u, visited)))
      return nested.flat()
    }

    // Regular sitemap → extract URLs
    const matches = text.match(/<loc>([^<]+)<\/loc>/g) ?? []
    return matches.map(m => m.replace(/<\/?loc>/g, '').trim())
  } catch {
    return []
  }
}

async function fetchPageMeta(url: string): Promise<{ title: string; description: string }> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ai-layer/0.1 meta-fetcher' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return { title: url, description: '' }
    const html = await res.text()

    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
    const title = titleMatch?.[1]?.trim() ?? ''

    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i)
      ?? html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i)
      ?? html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i)
    const description = descMatch?.[1]?.trim() ?? ''

    return { title, description }
  } catch {
    return { title: url, description: '' }
  }
}

function urlToSection(url: string, baseUrl: string): string {
  try {
    const path = new URL(url).pathname
    if (path === '/' || path === '') return 'Main'
    const parts = path.split('/').filter(Boolean)
    if (parts.length === 0) return 'Main'
    return parts[0].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  } catch {
    return 'Pages'
  }
}

export async function generateLlmsTxt(config: LlmsTxtConfig): Promise<LlmsOutput> {
  const {
    sitemapUrl,
    title,
    description,
    excludePaths = [],
    includePaths = [],
    maxPages = 200,
  } = config

  const baseUrl = new URL(sitemapUrl).origin

  // Fetch all URLs from sitemap
  let allUrls = await parseSitemap(sitemapUrl)

  // Filter
  if (excludePaths.length > 0) {
    allUrls = allUrls.filter(u => !excludePaths.some(p => u.includes(p)))
  }
  if (includePaths.length > 0) {
    allUrls = allUrls.filter(u => includePaths.some(p => u.includes(p)))
  }
  allUrls = allUrls.slice(0, maxPages)

  // Fetch meta in parallel batches of 10
  const entries: SitemapEntry[] = []
  for (let i = 0; i < allUrls.length; i += 10) {
    const batch = allUrls.slice(i, i + 10)
    const metas = await Promise.all(batch.map(u => fetchPageMeta(u)))
    batch.forEach((url, idx) => {
      entries.push({
        url,
        title: metas[idx].title || url,
        description: metas[idx].description,
        section: urlToSection(url, baseUrl),
      })
    })
  }

  // Group by section
  const sections = new Map<string, SitemapEntry[]>()
  for (const entry of entries) {
    const sec = entry.section ?? 'Pages'
    if (!sections.has(sec)) sections.set(sec, [])
    sections.get(sec)!.push(entry)
  }

  // Build llms.txt (index - concise)
  const llmsLines: string[] = [
    `# ${title}`,
    '',
    `> ${description}`,
    '',
  ]

  for (const [section, sectionEntries] of sections) {
    llmsLines.push(`## ${section}`)
    for (const entry of sectionEntries) {
      const desc = entry.description ? `: ${entry.description}` : ''
      llmsLines.push(`- [${entry.title}](${entry.url})${desc}`)
    }
    llmsLines.push('')
  }

  // Build llms-full.txt (full content for long-context models)
  const fullLines: string[] = [
    `# ${title} - Full Content`,
    '',
    `> ${description}`,
    `> Source: ${baseUrl}`,
    `> Generated: ${new Date().toISOString()}`,
    '',
    '---',
    '',
  ]

  for (const entry of entries) {
    fullLines.push(`## ${entry.title}`)
    fullLines.push(`URL: ${entry.url}`)
    if (entry.description) fullLines.push(entry.description)
    fullLines.push('')
  }

  return {
    llmsTxt: llmsLines.join('\n'),
    llmsFullTxt: fullLines.join('\n'),
    entries,
  }
}

// Variant: generate from array of pages (for static site without sitemap)
export function generateLlmsTxtFromPages(
  pages: Array<{ url: string; title: string; description?: string }>,
  config: { title: string; description: string }
): string {
  const lines: string[] = [
    `# ${config.title}`,
    '',
    `> ${config.description}`,
    '',
    '## Pages',
  ]
  for (const page of pages) {
    const desc = page.description ? `: ${page.description}` : ''
    lines.push(`- [${page.title}](${page.url})${desc}`)
  }
  return lines.join('\n') + '\n'
}
