import { describe, it, expect } from 'vitest'
import { cleanHtmlToMarkdown, formatCleanPage } from '../src/clean/readability'

const ARTICLE = `<!doctype html>
<html lang="en">
<head><title>My Article</title><meta name="description" content="An article about testing."></head>
<body>
  <article>
    <h1>My Article</h1>
    <p>This is the first paragraph of a reasonably long article body that Readability should extract.</p>
    <p>This is the second paragraph with more meaningful content so the parser keeps it.</p>
  </article>
</body>
</html>`

describe('cleanHtmlToMarkdown', () => {
  it('extracts title and markdown content', () => {
    const page = cleanHtmlToMarkdown(ARTICLE, 'https://example.com/article')
    expect(page.title).toContain('My Article')
    expect(page.url).toBe('https://example.com/article')
    expect(page.markdown.length).toBeGreaterThan(0)
    expect(page.wordCount).toBeGreaterThan(0)
  })
})

describe('formatCleanPage', () => {
  it('renders a header with title and URL', () => {
    const page = cleanHtmlToMarkdown(ARTICLE, 'https://example.com/article')
    const out = formatCleanPage(page)
    expect(out).toContain('# ' + page.title)
    expect(out).toContain('URL: https://example.com/article')
  })
})
