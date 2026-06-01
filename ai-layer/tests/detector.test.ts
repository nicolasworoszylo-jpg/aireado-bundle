import { describe, it, expect } from 'vitest'
import {
  detectAI,
  isAIRequest,
  isBrowsingBot,
  isTrainingBot,
  robotsTxtDirectives,
  AI_CRAWLERS,
} from '../src/detector/ai-agents'

describe('detectAI', () => {
  it('identifies ClaudeBot as anthropic training bot', () => {
    const info = detectAI('Mozilla/5.0 (compatible; ClaudeBot/1.0; +https://anthropic.com)')
    expect(info).not.toBeNull()
    expect(info?.userAgent).toBe('ClaudeBot')
    expect(info?.vendor).toBe('anthropic')
    expect(info?.type).toBe('training')
  })

  it('is case-insensitive', () => {
    expect(detectAI('gptbot/1.0')?.userAgent).toBe('GPTBot')
  })

  it('returns null for a regular browser', () => {
    expect(detectAI('Mozilla/5.0 (Macintosh) Safari/605.1.15')).toBeNull()
  })

  it('returns null for empty user agent', () => {
    expect(detectAI('')).toBeNull()
  })
})

describe('classification helpers', () => {
  it('isAIRequest', () => {
    expect(isAIRequest('PerplexityBot/1.0')).toBe(true)
    expect(isAIRequest('Chrome/120')).toBe(false)
  })

  it('isBrowsingBot covers browsing and search types', () => {
    expect(isBrowsingBot('ChatGPT-User/1.0')).toBe(true) // browsing
    expect(isBrowsingBot('PerplexityBot/1.0')).toBe(true) // search
    expect(isBrowsingBot('GPTBot/1.0')).toBe(false)       // training
  })

  it('isTrainingBot only matches training type', () => {
    expect(isTrainingBot('GPTBot/1.0')).toBe(true)
    expect(isTrainingBot('ChatGPT-User/1.0')).toBe(false)
    expect(isTrainingBot('Chrome/120')).toBe(false)
  })
})

describe('robotsTxtDirectives', () => {
  it('allows every crawler by default', () => {
    const out = robotsTxtDirectives()
    expect(out).toContain('User-agent: GPTBot')
    expect(out).toContain('User-agent: ClaudeBot')
    expect(out).not.toContain('Disallow: /')
  })

  it('disallows training bots when allowTraining is false', () => {
    const out = robotsTxtDirectives({ allowTraining: false })
    const block = out.split('\n\n').find(b => b.includes('GPTBot'))
    expect(block).toContain('Disallow: /')
    const browsing = out.split('\n\n').find(b => b.includes('ChatGPT-User'))
    expect(browsing).toContain('Allow: /')
  })
})

describe('AI_CRAWLERS', () => {
  it('has 33 unique crawlers covering the major 2026 vendors', () => {
    expect(AI_CRAWLERS).toHaveLength(33)
    const uas = AI_CRAWLERS.map(c => c.userAgent)
    expect(new Set(uas).size).toBe(uas.length)
    // spot-check a few that were added in the 2026 refresh
    expect(uas).toEqual(expect.arrayContaining(['Meta-ExternalAgent', 'MistralAI-User', 'DeepSeekBot', 'Applebot-Extended']))
  })

  it('only uses the three known types', () => {
    for (const c of AI_CRAWLERS) {
      expect(['training', 'browsing', 'search']).toContain(c.type)
    }
  })

  it('matches the more specific token first (Applebot-Extended before Applebot)', () => {
    // substring matching must not let "Applebot" shadow "Applebot-Extended"
    const info = detectAI('Mozilla/5.0 (compatible; Applebot-Extended/1.0)')
    expect(info?.userAgent).toBe('Applebot-Extended')
    expect(info?.type).toBe('training')
  })
})
