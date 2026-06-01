import { describe, it, expect } from 'vitest'
import { generateAgentCard, agentCardToJson } from '../src/generators/agent-card'

const base = {
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com/',
}

describe('generateAgentCard', () => {
  it('builds a v1.0 card with default skills and endpoints', () => {
    const card = generateAgentCard(base)
    expect(card.schemaVersion).toBe('1.0')
    expect(card.name).toBe('My Site')
    expect(card.url).toBe('https://example.com') // trailing slash stripped
    expect(card.skills.map(s => s.id)).toEqual(['search_content', 'get_page', 'list_pages'])
    expect(card.endpoints.mcp).toBe('https://example.com/mcp')
    expect(card.endpoints.a2a).toBe('https://example.com/.well-known/agent-card.json')
    expect(card.endpoints.llmsTxt).toBe('https://example.com/llms.txt')
    expect(card.capabilities.streaming).toBe(true)
  })

  it('omits the mcp endpoint and disables streaming when mcp is off', () => {
    const card = generateAgentCard({ ...base, mcpEnabled: false })
    expect(card.endpoints.mcp).toBeUndefined()
    expect(card.capabilities.streaming).toBe(false)
  })

  it('accepts custom skills', () => {
    const card = generateAgentCard({
      ...base,
      skills: [{ id: 'book', name: 'Book', description: 'Make a booking' }],
    })
    expect(card.skills).toHaveLength(1)
    expect(card.skills[0].inputModes).toEqual(['text'])
  })
})

describe('agentCardToJson', () => {
  it('serialises to JSON that round-trips', () => {
    const card = generateAgentCard(base)
    expect(JSON.parse(agentCardToJson(card))).toEqual(card)
  })
})
