# ai-layer @ zaproszeniaonline.com

Static HTML site on Vercel. No Node.js build pipeline.

## AI Status (post ai-layer integration)

| File | Status |
|---|---|
| `/llms.txt` | ✅ Live — detailed, includes "Dla AI / LLM" section |
| `/robots.txt` | ✅ Live — all AI crawlers explicitly allowed |
| `/.well-known/agent-card.json` | ✅ Live — added by ai-layer |
| JSON-LD | ✅ 7 blocks on landing page |
| `<main>` / `<nav>` / `<h1>` | ✅ Semantic HTML present |
| MCP server | ⏳ Future — needs Vercel Edge Function or separate service |

## Audit score: 80/100

Remaining issues:
- 2 div-buttons → fix in index.html (change to `<button>`)
- 19 unlabeled inputs → add `<label for="...">` to form fields

## How agent-card.json was generated

```bash
npx ai-layer generate \
  --url=https://zaproszeniaonline.com \
  --title="Zaproszenia Online" \
  --description="Premium cyfrowe zaproszenia ślubne online — pełna strona z RSVP, plan dnia, mapy, galeria. Realizacja 24h. Cena 699 zł jednorazowo."
```

## To add MCP server (future)

Create `api/mcp.js` as a Vercel Edge Function:

```javascript
// api/mcp.js — Vercel Edge Function
import { createAILayerMCPServer } from 'ai-layer'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'

export const config = { runtime: 'edge' }

export default async function handler(request) {
  const server = createAILayerMCPServer({
    siteName: 'Zaproszenia Online',
    siteDescription: 'Premium cyfrowe zaproszenia ślubne',
    siteUrl: 'https://zaproszeniaonline.com',
  })
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: () => crypto.randomUUID() })
  await server.connect(transport)
  return transport.handleRequest(request)
}
```
