import { detectAI, isBrowsingBot } from '../detector/ai-agents.js'
import { cleanHtmlToMarkdown, formatCleanPage } from '../clean/readability.js'
import { generateAgentCard, agentCardToJson } from '../generators/agent-card.js'

export interface AILayerConfig {
  siteName: string
  siteDescription: string
  siteUrl: string
  sitemapUrl?: string
  // What to do with AI browsing bots
  cleanForAI?: boolean        // default: true - serve clean Markdown
  mcpEnabled?: boolean        // default: true - expose /mcp endpoint
  llmsTxtEnabled?: boolean    // default: true - serve /llms.txt
  agentCardEnabled?: boolean  // default: true - serve /.well-known/agent-card.json
  // Static llms.txt content (if you want to serve pre-generated)
  llmsTxtContent?: string
  // Custom pages list for static sites
  pages?: Array<{ url: string; title: string; description?: string }>
}

const AI_LAYER_ROUTES = ['/llms.txt', '/llms-full.txt', '/.well-known/agent-card.json', '/.well-known/mcp.json', '/mcp']

export async function handleAILayerRequest(
  request: Request,
  config: AILayerConfig,
  fetchOrigin: (req: Request) => Promise<Response>
): Promise<Response | null> {
  const url = new URL(request.url)
  const path = url.pathname
  const ua = request.headers.get('user-agent') ?? ''

  // ── Static AI files ──────────────────────────────────────────────────

  if (path === '/llms.txt' && config.llmsTxtEnabled !== false) {
    const content = config.llmsTxtContent ?? generateDefaultLlmsTxt(config)
    return new Response(content, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
        'X-AI-Layer': 'llms-txt',
      },
    })
  }

  if (path === '/.well-known/agent-card.json' && config.agentCardEnabled !== false) {
    const card = generateAgentCard({
      siteName: config.siteName,
      siteDescription: config.siteDescription,
      siteUrl: config.siteUrl,
      mcpEnabled: config.mcpEnabled !== false,
    })
    return new Response(agentCardToJson(card), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
        'X-AI-Layer': 'agent-card',
      },
    })
  }

  if (path === '/.well-known/mcp.json') {
    const base = config.siteUrl.replace(/\/$/, '')
    return new Response(JSON.stringify({
      mcpVersion: '2025-11-25',
      endpoints: { http: `${base}/mcp`, sse: `${base}/mcp` },
    }, null, 2), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    })
  }

  // ── MCP discovery endpoint (edge-compatible) ─────────────────────────
  // Full MCP server requires Node.js HTTP transport - use ai-layer/express or cli `serve`

  if (path === '/mcp' && config.mcpEnabled !== false) {
    const base = config.siteUrl.replace(/\/$/, '')
    return new Response(JSON.stringify({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'MCP HTTP transport requires a Node.js server. Run `npx ai-layer serve` or use ai-layer/express middleware.',
        data: { mcpServerUrl: `${base}/mcp`, hint: 'add ai-layer/express to your Node.js backend' },
      },
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'X-AI-Layer': 'mcp-discovery' },
    })
  }

  // ── Clean HTML layer for AI browsing bots ────────────────────────────

  if (config.cleanForAI !== false && isBrowsingBot(ua)) {
    // Pass through to origin and clean the response
    const originResponse = await fetchOrigin(request)
    if (originResponse.headers.get('content-type')?.includes('text/html')) {
      const html = await originResponse.text()
      try {
        const page = cleanHtmlToMarkdown(html, request.url)
        const markdown = formatCleanPage(page)
        return new Response(markdown, {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'X-AI-Layer': 'clean-markdown',
            'X-AI-Layer-Words': String(page.wordCount),
            'Cache-Control': originResponse.headers.get('cache-control') ?? 'public, max-age=300',
          },
        })
      } catch {
        return originResponse // fallback: serve original
      }
    }
    return originResponse
  }

  return null // not handled - pass through
}

function generateDefaultLlmsTxt(config: AILayerConfig): string {
  const base = config.siteUrl.replace(/\/$/, '')
  const lines = [
    `# ${config.siteName}`,
    '',
    `> ${config.siteDescription}`,
    '',
  ]

  if (config.pages && config.pages.length > 0) {
    lines.push('## Pages')
    for (const page of config.pages) {
      const desc = page.description ? `: ${page.description}` : ''
      lines.push(`- [${page.title}](${page.url})${desc}`)
    }
  } else {
    lines.push('## Site')
    lines.push(`- [Home](${base}/): ${config.siteDescription}`)
  }

  lines.push('')
  lines.push(`> MCP endpoint: ${base}/mcp`)
  lines.push(`> Agent card: ${base}/.well-known/agent-card.json`)

  return lines.join('\n') + '\n'
}
