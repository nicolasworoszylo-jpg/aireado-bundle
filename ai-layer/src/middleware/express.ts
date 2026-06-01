/**
 * Express.js middleware integration for ai-layer.
 *
 * Usage:
 *   import { aiLayer } from 'ai-layer/express'
 *   app.use(aiLayer({ siteName: 'My Site', ... }))
 */
import type { AILayerConfig } from './edge.js'
import { handleAILayerRequest } from './edge.js'

export { type AILayerConfig }

export function aiLayer(config: AILayerConfig) {
  return async function(req: any, res: any, next: () => void) {
    const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`
    const headers: Record<string, string> = {}
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') headers[key] = value
    }

    const request = new Request(url, { method: req.method, headers })

    const fetchOrigin = async (): Promise<Response> => {
      // For Express, we can't easily re-fetch self - skip clean layer in Express
      return new Response('', { status: 200 })
    }

    try {
      const result = await handleAILayerRequest(request, config, fetchOrigin)
      if (result) {
        res.status(result.status)
        result.headers.forEach((value: string, key: string) => res.setHeader(key, value))
        const body = await result.text()
        res.send(body)
        return
      }
    } catch (err) {
      // On error, fall through to next middleware
    }

    next()
  }
}
