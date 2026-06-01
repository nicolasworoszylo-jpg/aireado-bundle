/**
 * HTML Enhancer - transforms any HTML page to be AI-agent friendly.
 * Non-destructive: only adds missing elements, never removes content.
 */
import { JSDOM } from 'jsdom'

export interface EnhanceOptions {
  /** Fix div/span with onclick/role=button → <button> */
  fixDivButtons?: boolean
  /** Add aria-label to unlabeled inputs */
  fixUnlabeledInputs?: boolean
  /** Wrap body content in <main> if missing */
  addMainWrapper?: boolean
  /** Add lang="pl" (or detected lang) to <html> if missing */
  fixLangAttr?: boolean
  /** Add cursor:pointer to clickable elements missing it */
  fixCursorPointer?: boolean
  /** Ensure minimum touch target size via inline style */
  fixTouchTargets?: boolean
  /** Detected language code (default: 'pl') */
  lang?: string
}

export interface EnhanceResult {
  html: string
  changes: string[]
  unchanged: boolean
}

export function enhanceHtml(html: string, options: EnhanceOptions = {}): EnhanceResult {
  const {
    fixDivButtons = true,
    fixUnlabeledInputs = true,
    addMainWrapper = true,
    fixLangAttr = true,
    lang = 'pl',
  } = options

  const dom = new JSDOM(html)
  const doc = dom.window.document
  const changes: string[] = []

  // ── 0. llms.txt link hint in <head> ───────────────────────────────────────
  {
    const head = doc.head
    if (head && !doc.querySelector('link[href*="llms.txt"]')) {
      const link = doc.createElement('link')
      link.setAttribute('rel', 'alternate')
      link.setAttribute('type', 'text/plain')
      link.setAttribute('href', '/llms.txt')
      link.setAttribute('title', 'LLM-readable content index')
      head.insertBefore(link, head.firstChild)
      changes.push('Added <link rel="alternate" href="/llms.txt">')
    }
  }

  // ── 1. lang attribute ──────────────────────────────────────────────────────
  if (fixLangAttr && !doc.documentElement.getAttribute('lang')) {
    doc.documentElement.setAttribute('lang', lang)
    changes.push(`Added lang="${lang}" to <html>`)
  }

  // ── 2. <main> wrapper ──────────────────────────────────────────────────────
  if (addMainWrapper && !doc.querySelector('main')) {
    const body = doc.body
    if (body) {
      // Find the largest content block (heuristic: not header/nav/footer/script/style)
      const contentEls = Array.from(body.children).filter(el => {
        const tag = el.tagName.toLowerCase()
        return !['header', 'nav', 'footer', 'script', 'style', 'noscript'].includes(tag)
      })
      if (contentEls.length > 0) {
        const main = doc.createElement('main')
        const firstContent = contentEls[0]
        body.insertBefore(main, firstContent)
        contentEls.forEach(el => main.appendChild(el))
        changes.push('Wrapped main content in <main>')
      }
    }
  }

  // ── 3. div/span buttons → proper button/link ──────────────────────────────
  if (fixDivButtons) {
    const candidates = doc.querySelectorAll('div[onclick], span[onclick], div[role="button"], span[role="button"]')
    let converted = 0
    for (const el of Array.from(candidates)) {
      // Only convert if it has no children that are already semantic
      const hasSemanticChild = el.querySelector('button, a, input, select, textarea')
      if (!hasSemanticChild) {
        // Add button semantics via ARIA (safer than replacing element which could break JS refs)
        if (!el.getAttribute('role')) el.setAttribute('role', 'button')
        if (!el.getAttribute('tabindex')) el.setAttribute('tabindex', '0')
        const label = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 50)
        if (label && !el.getAttribute('aria-label')) el.setAttribute('aria-label', label)
        // Add keyboard handler hint via data attribute (can't run JS in JSDOM)
        el.setAttribute('data-ai-enhanced', 'button')
        converted++
      }
    }
    if (converted > 0) changes.push(`Fixed ${converted} div/span button(s) with ARIA roles`)
  }

  // ── 4. Unlabeled inputs → aria-label ──────────────────────────────────────
  if (fixUnlabeledInputs) {
    const inputs = doc.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), textarea, select')
    let fixed = 0
    for (const input of Array.from(inputs)) {
      const id = input.getAttribute('id')
      const hasLabel = id ? Array.from(doc.querySelectorAll('label[for]')).some(l => l.getAttribute('for') === id) : false
      const hasAriaLabel = !!input.getAttribute('aria-label') || !!input.getAttribute('aria-labelledby')

      if (!hasLabel && !hasAriaLabel) {
        // Infer label from: placeholder, name, type, surrounding text
        const placeholder = input.getAttribute('placeholder')
        const name = input.getAttribute('name')
        const type = input.getAttribute('type') ?? 'text'
        const nearbyLabel = findNearbyLabel(input)

        // For radio/checkbox: combine name + value for a specific label
        const value = input.getAttribute('value')
        const isChoice = type === 'radio' || type === 'checkbox'
        const choiceLabel = isChoice && value ? `${humanizeFieldName(name ?? '')} - ${humanizeFieldName(value)}` : null
        const inferredLabel = nearbyLabel ?? placeholder ?? choiceLabel ?? humanizeFieldName(name ?? type)
        input.setAttribute('aria-label', inferredLabel)
        input.setAttribute('data-ai-enhanced', 'label')
        fixed++
      }
    }
    if (fixed > 0) changes.push(`Added aria-label to ${fixed} unlabeled input(s)`)
  }

  // ── 5. Images without alt ──────────────────────────────────────────────────
  {
    const images = doc.querySelectorAll('img:not([alt])')
    let fixed = 0
    for (const img of Array.from(images)) {
      const src = img.getAttribute('src') ?? ''
      const filename = src.split('/').pop()?.split('.')[0] ?? ''
      const alt = humanizeFieldName(filename) || 'Image'
      img.setAttribute('alt', alt)
      img.setAttribute('data-ai-enhanced', 'alt')
      fixed++
    }
    if (fixed > 0) changes.push(`Added alt text to ${fixed} image(s)`)
  }

  // ── 6. cursor:pointer on interactive elements ──────────────────────────────
  {
    const interactive = doc.querySelectorAll('button:not([disabled]), [role="button"], summary')
    let fixed = 0
    for (const el of Array.from(interactive)) {
      const style = el.getAttribute('style') ?? ''
      if (!style.includes('cursor')) {
        el.setAttribute('style', style + (style ? '; ' : '') + 'cursor:pointer')
        fixed++
      }
    }
    if (fixed > 0) changes.push(`Added cursor:pointer to ${fixed} interactive element(s)`)
  }

  const resultHtml = dom.serialize()
  return {
    html: resultHtml,
    changes,
    unchanged: changes.length === 0,
  }
}

function findNearbyLabel(el: Element): string | null {
  // Check previous sibling text node or element
  let node = el.previousSibling
  while (node) {
    if (node.nodeType === 3 /* TEXT_NODE */) {
      const text = node.textContent?.trim()
      if (text && text.length < 60) return text
    } else if (node.nodeType === 1 /* ELEMENT_NODE */) {
      const tag = (node as Element).tagName?.toLowerCase()
      if (['label', 'span', 'p', 'div', 'strong', 'b', 'td', 'th'].includes(tag)) {
        const text = (node as Element).textContent?.trim()
        if (text && text.length < 60) return text
      }
      break
    }
    node = node.previousSibling
  }
  return null
}

function humanizeFieldName(name: string): string {
  return name
    .replace(/[-_]/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim()
}
