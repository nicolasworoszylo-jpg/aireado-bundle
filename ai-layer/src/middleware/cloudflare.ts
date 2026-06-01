/**
 * Cloudflare Worker integration for ai-layer.
 *
 * Usage in worker.ts:
 *   import { createAILayerWorker } from 'ai-layer/cloudflare'
 *   export default createAILayerWorker({ siteName: '...', ... })
 *
 * Or wrap existing fetch:
 *   import { wrapFetchWithAILayer } from 'ai-layer/cloudflare'
 *   export default { fetch: wrapFetchWithAILayer(myFetch, config) }
 */
import type { AILayerConfig } from './edge.js'
import { handleAILayerRequest } from './edge.js'

export { type AILayerConfig }

export interface CloudflareEnv {
  [key: string]: unknown
}

// Cloudflare Worker execution context (available globally in Workers runtime)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ExecutionContext = any

export function createAILayerWorker(config: AILayerConfig) {
  return {
    async fetch(request: Request, env: CloudflareEnv, ctx: ExecutionContext): Promise<Response> {
      const fetchOrigin = async (req: Request): Promise<Response> => {
        // In Cloudflare Workers, fetch passes through to origin
        return fetch(req)
      }

      const result = await handleAILayerRequest(request, config, fetchOrigin)
      if (result) return result

      // Pass through to origin
      return fetch(request)
    },
  }
}

export function wrapFetchWithAILayer(
  originalFetch: (req: Request, env: CloudflareEnv, ctx: ExecutionContext) => Promise<Response>,
  config: AILayerConfig
) {
  return async (request: Request, env: CloudflareEnv, ctx: ExecutionContext): Promise<Response> => {
    const fetchOrigin = async (req: Request): Promise<Response> => {
      return originalFetch(req, env, ctx)
    }

    const result = await handleAILayerRequest(request, config, fetchOrigin)
    if (result) return result

    return originalFetch(request, env, ctx)
  }
}
