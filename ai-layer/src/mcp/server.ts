import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { fetchAndClean, formatCleanPage } from '../clean/readability.js'
import { generateLlmsTxt } from '../generators/llms-txt.js'

export interface MCPServerConfig {
  siteName: string
  siteDescription: string
  siteUrl: string
  sitemapUrl?: string
  // Optional pre-loaded page index for faster search
  pages?: Array<{ url: string; title: string; description: string }>
}

export function createAILayerMCPServer(config: MCPServerConfig): McpServer {
  const server = new McpServer({
    name: `${config.siteName} AI Layer`,
    version: '0.1.0',
  })

  // Tool: get_page - fetch and clean any page from this site
  server.tool(
    'get_page',
    'Get clean Markdown content of a page from this website',
    {
      url: z.string().url().describe('Full URL of the page to retrieve'),
    },
    async ({ url }) => {
      // Security: only allow http(s) URLs on this exact origin (scheme + host + port).
      // Checking only hostname would let attackers reach other ports / schemes (SSRF).
      const baseUrl = new URL(config.siteUrl)
      let targetUrl: URL
      try {
        targetUrl = new URL(url)
      } catch {
        return { isError: true, content: [{ type: 'text' as const, text: 'Error: invalid URL' }] }
      }
      const sameOrigin = targetUrl.protocol === baseUrl.protocol && targetUrl.host === baseUrl.host
      if (!/^https?:$/.test(targetUrl.protocol) || !sameOrigin) {
        return {
          isError: true,
          content: [{ type: 'text' as const, text: `Error: URL must be on ${baseUrl.origin}` }],
        }
      }

      try {
        const page = await fetchAndClean(url)
        return {
          content: [{ type: 'text' as const, text: formatCleanPage(page) }],
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text' as const, text: `Error fetching page: ${err}` }],
        }
      }
    }
  )

  // Tool: search_content - search across site (via llms.txt + DuckDuckGo site: query)
  server.tool(
    'search_content',
    'Search for content across this website',
    {
      query: z.string().min(2).describe('Search query'),
      limit: z.number().int().min(1).max(20).default(5).describe('Max results to return'),
    },
    async ({ query, limit }) => {
      // Simple search: fetch llms.txt and filter by query terms
      try {
        const llmsUrl = config.siteUrl.replace(/\/$/, '') + '/llms.txt'
        const res = await fetch(llmsUrl)
        if (!res.ok) throw new Error('llms.txt not found')
        const text = await res.text()

        // Extract links from llms.txt markdown
        const linkRegex = /\[([^\]]+)\]\(([^)]+)\)([^\n]*)/g
        const results: Array<{ title: string; url: string; description: string }> = []
        let match

        const queryLower = query.toLowerCase()
        const terms = queryLower.split(/\s+/).filter(Boolean)

        while ((match = linkRegex.exec(text)) !== null) {
          const [, title, url, desc] = match
          const combined = `${title} ${url} ${desc}`.toLowerCase()
          const score = terms.filter(t => combined.includes(t)).length
          if (score > 0) {
            results.push({ title, url, description: desc.replace(/^: /, '').trim() })
          }
        }

        // Sort by relevance (number of matched terms)
        const sorted = results
          .sort((a, b) => {
            const scoreA = terms.filter(t => `${a.title} ${a.description}`.toLowerCase().includes(t)).length
            const scoreB = terms.filter(t => `${b.title} ${b.description}`.toLowerCase().includes(t)).length
            return scoreB - scoreA
          })
          .slice(0, limit)

        if (sorted.length === 0) {
          return {
            content: [{ type: 'text' as const, text: `No results found for: "${query}"` }],
          }
        }

        const output = sorted
          .map((r, i) => `${i + 1}. [${r.title}](${r.url})${r.description ? '\n   ' + r.description : ''}`)
          .join('\n\n')

        return {
          content: [{ type: 'text' as const, text: `Search results for "${query}":\n\n${output}` }],
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text' as const, text: `Search error: ${err}` }],
        }
      }
    }
  )

  // Tool: list_pages - return structured list of all pages
  server.tool(
    'list_pages',
    'Get a structured list of all pages on this website',
    {
      section: z.string().optional().describe('Filter by section (optional)'),
    },
    async ({ section }) => {
      try {
        const llmsUrl = config.siteUrl.replace(/\/$/, '') + '/llms.txt'
        const res = await fetch(llmsUrl)
        if (!res.ok) throw new Error('llms.txt not available')
        const text = await res.text()

        let content = text
        if (section) {
          // Filter to just the matching section
          const lines = text.split('\n')
          const start = lines.findIndex(l => l.toLowerCase().includes('## ' + section.toLowerCase()))
          if (start !== -1) {
            const end = lines.findIndex((l, i) => i > start && l.startsWith('## '))
            content = lines.slice(start, end === -1 ? undefined : end).join('\n')
          }
        }

        return {
          content: [{ type: 'text' as const, text: content }],
        }
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text' as const, text: `Error: ${err}` }],
        }
      }
    }
  )

  // Resource: site_info
  server.resource(
    'site_info',
    `info://${new URL(config.siteUrl).hostname}/about`,
    async () => ({
      contents: [{
        uri: `info://${new URL(config.siteUrl).hostname}/about`,
        text: `# ${config.siteName}\n\n${config.siteDescription}\n\nURL: ${config.siteUrl}`,
        mimeType: 'text/markdown',
      }],
    })
  )

  return server
}

// Stdio transport (for CLI usage: npx ai-layer serve)
export async function runMCPStdio(config: MCPServerConfig): Promise<void> {
  const server = createAILayerMCPServer(config)
  const transport = new StdioServerTransport()
  await server.connect(transport)
}
