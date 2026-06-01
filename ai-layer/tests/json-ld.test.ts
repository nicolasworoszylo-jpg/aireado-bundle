import { describe, it, expect } from 'vitest'
import { injectJsonLd } from '../src/enhancer/json-ld'

describe('injectJsonLd', () => {
  it('injects WebSite and Organization schemas into <head>', () => {
    const { html, injected } = injectJsonLd(
      '<html><head><meta name="description" content="desc"></head><body><h1>Home</h1></body></html>',
      { siteUrl: 'https://example.com', siteName: 'My Site' }
    )
    expect(injected).toContain('WebSite')
    expect(injected).toContain('Organization')
    expect(html).toContain('application/ld+json')
    expect(html).toContain('"@type": "WebSite"')
  })

  it('builds an FAQPage from <details> blocks', () => {
    const html = `<html><head></head><body>
      <details><summary>What is it?</summary>It is a tool.</details>
      <details><summary>Is it free?</summary>Yes, MIT licensed.</details>
    </body></html>`
    const { injected } = injectJsonLd(html, { siteUrl: 'https://example.com', siteName: 'S' })
    expect(injected.some(i => i.startsWith('FAQPage'))).toBe(true)
  })

  it('does not duplicate an existing schema type', () => {
    const html = `<html><head>
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"x"}</script>
    </head><body><h1>Home</h1></body></html>`
    const { injected } = injectJsonLd(html, { siteUrl: 'https://example.com', siteName: 'S' })
    expect(injected).not.toContain('WebSite')
  })

  it('detects existing schema in array form and does not duplicate', () => {
    const html = `<html><head>
      <script type="application/ld+json">[{"@context":"https://schema.org","@type":"WebSite","name":"x"}]</script>
    </head><body><h1>Home</h1></body></html>`
    const { injected } = injectJsonLd(html, { siteUrl: 'https://example.com', siteName: 'S' })
    expect(injected).not.toContain('WebSite')
  })
})
