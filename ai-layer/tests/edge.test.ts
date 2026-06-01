import { describe, it, expect, vi } from 'vitest'
import { handleAILayerRequest, type AILayerConfig } from '../src/middleware/edge'

const config: AILayerConfig = {
  siteName: 'My Site',
  siteDescription: 'What this site is about.',
  siteUrl: 'https://example.com',
}

const noopOrigin = async () => new Response('', { status: 200 })

describe('handleAILayerRequest', () => {
  it('serves /llms.txt without touching the origin', async () => {
    const origin = vi.fn(noopOrigin)
    const res = await handleAILayerRequest(
      new Request('https://example.com/llms.txt'),
      config,
      origin
    )
    expect(res).not.toBeNull()
    expect(res!.headers.get('content-type')).toContain('text/plain')
    expect(await res!.text()).toContain('My Site')
    expect(origin).not.toHaveBeenCalled()
  })

  it('serves the agent card as JSON', async () => {
    const res = await handleAILayerRequest(
      new Request('https://example.com/.well-known/agent-card.json'),
      config,
      noopOrigin
    )
    const body = JSON.parse(await res!.text())
    expect(body.name).toBe('My Site')
    expect(res!.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('serves the mcp discovery document', async () => {
    const res = await handleAILayerRequest(
      new Request('https://example.com/.well-known/mcp.json'),
      config,
      noopOrigin
    )
    const body = JSON.parse(await res!.text())
    expect(body.mcpVersion).toBe('2025-11-25')
  })

  it('returns null for a regular browser request', async () => {
    const res = await handleAILayerRequest(
      new Request('https://example.com/', { headers: { 'user-agent': 'Chrome/120' } }),
      config,
      noopOrigin
    )
    expect(res).toBeNull()
  })

  it('cleans HTML to Markdown for AI browsing bots', async () => {
    const origin = async () =>
      new Response(
        '<html><body><main><h1>Hello</h1><p>Real content lives here for the parser.</p></main></body></html>',
        { headers: { 'content-type': 'text/html' } }
      )
    const res = await handleAILayerRequest(
      new Request('https://example.com/page', { headers: { 'user-agent': 'ChatGPT-User/1.0' } }),
      config,
      origin
    )
    expect(res).not.toBeNull()
    expect(res!.headers.get('x-ai-layer')).toBe('clean-markdown')
    expect(res!.headers.get('content-type')).toContain('text/markdown')
  })
})
