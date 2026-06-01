import { describe, it, expect } from 'vitest'
import { generateLlmsTxtFromPages } from '../src/generators/llms-txt'

describe('generateLlmsTxtFromPages', () => {
  it('renders title, description and a Pages section', () => {
    const out = generateLlmsTxtFromPages(
      [
        { url: 'https://example.com/', title: 'Home', description: 'Landing page' },
        { url: 'https://example.com/about', title: 'About' },
      ],
      { title: 'My Site', description: 'What this site is about.' }
    )
    expect(out).toContain('# My Site')
    expect(out).toContain('> What this site is about.')
    expect(out).toContain('## Pages')
    expect(out).toContain('- [Home](https://example.com/): Landing page')
  })

  it('omits the description suffix when a page has none', () => {
    const out = generateLlmsTxtFromPages(
      [{ url: 'https://example.com/about', title: 'About' }],
      { title: 'S', description: 'd' }
    )
    expect(out).toContain('- [About](https://example.com/about)\n')
    expect(out).not.toContain('About](https://example.com/about):')
  })
})
