import { describe, it, expect } from 'vitest'
import { enhanceHtml } from '../src/enhancer/html-enhancer'

describe('enhanceHtml', () => {
  it('adds lang, a <main> wrapper and the llms.txt hint', () => {
    const { html, changes, unchanged } = enhanceHtml(
      '<html><head></head><body><p>Content</p></body></html>',
      { lang: 'en' }
    )
    expect(unchanged).toBe(false)
    expect(html).toContain('lang="en"')
    expect(html).toContain('<main>')
    expect(html).toContain('href="/llms.txt"')
    expect(changes.some(c => c.includes('lang="en"'))).toBe(true)
  })

  it('upgrades a div button with ARIA semantics', () => {
    const { html } = enhanceHtml(
      '<html><head></head><body><main><div onclick="go()">Buy</div></main></body></html>'
    )
    expect(html).toContain('role="button"')
    expect(html).toContain('tabindex="0"')
    expect(html).toContain('data-ai-enhanced="button"')
    expect(html).toContain('aria-label="Buy"')
  })

  it('infers alt text for images without alt', () => {
    const { html } = enhanceHtml(
      '<html><head></head><body><main><img src="/img/wedding-photo.jpg"></main></body></html>'
    )
    expect(html).toContain('alt="Wedding Photo"')
  })

  it('reports unchanged for an already-prepared page', () => {
    const prepared = '<html lang="en"><head><link rel="alternate" href="/llms.txt"></head>' +
      '<body><main><button style="cursor:pointer">x</button></main></body></html>'
    const { unchanged, changes } = enhanceHtml(prepared)
    expect(changes).toEqual([])
    expect(unchanged).toBe(true)
  })
})
