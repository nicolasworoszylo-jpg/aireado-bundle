import { describe, it, expect, afterAll } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  generateSitemapXml,
  scanHtmlDir,
  patchRobotsTxt,
  generateDefaultRobotsTxt,
} from '../src/generators/sitemap'

describe('generateSitemapXml', () => {
  it('renders urlset entries and escapes XML', () => {
    const xml = generateSitemapXml([
      { url: 'https://example.com/?a=1&b=2', lastmod: '2026-01-01', changefreq: 'weekly', priority: 1 },
    ])
    expect(xml).toContain('<urlset')
    expect(xml).toContain('<loc>https://example.com/?a=1&amp;b=2</loc>')
    expect(xml).toContain('<changefreq>weekly</changefreq>')
    expect(xml).toContain('<priority>1.0</priority>')
  })
})

describe('generateDefaultRobotsTxt', () => {
  it('includes AI crawlers and a sitemap line', () => {
    const r = generateDefaultRobotsTxt('https://example.com/')
    expect(r).toContain('User-agent: GPTBot')
    expect(r).toContain('User-agent: ClaudeBot')
    expect(r).toContain('Sitemap: https://example.com/sitemap.xml')
  })
})

describe('patchRobotsTxt', () => {
  it('patches a minimal robots.txt and is idempotent', () => {
    const minimal = 'User-agent: *\nAllow: /\n'
    const first = patchRobotsTxt(minimal, 'https://example.com')
    expect(first.patched).toBe(true)
    expect(first.content).toContain('GPTBot')
    expect(first.content).toContain('Sitemap: https://example.com/sitemap.xml')

    const second = patchRobotsTxt(first.content, 'https://example.com')
    expect(second.patched).toBe(false)
    expect(second.content).toBe(first.content)
  })
})

describe('scanHtmlDir', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ai-layer-scan-'))
  writeFileSync(join(dir, 'index.html'), '<html></html>')
  writeFileSync(join(dir, 'about.html'), '<html></html>')
  mkdirSync(join(dir, 'blog'))
  writeFileSync(join(dir, 'blog', 'post.html'), '<html></html>')
  writeFileSync(join(dir, '404.html'), '<html></html>') // excluded by default

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it('maps html files to entries with depth-based priority', () => {
    const entries = scanHtmlDir(dir, 'https://example.com')
    const byUrl = Object.fromEntries(entries.map(e => [e.url, e]))
    expect(byUrl['https://example.com/']?.priority).toBe(1.0)
    expect(byUrl['https://example.com/about']?.priority).toBe(0.8)
    expect(byUrl['https://example.com/blog/post']?.priority).toBe(0.6)
    // 404 is excluded by the default exclude list
    expect(entries.some(e => e.url.includes('404'))).toBe(false)
  })
})
