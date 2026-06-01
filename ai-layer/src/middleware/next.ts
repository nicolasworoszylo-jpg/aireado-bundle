/**
 * Next.js middleware integration for ai-layer.
 *
 * Usage in middleware.ts:
 *   import { createAILayerMiddleware } from 'ai-layer/next'
 *   export const middleware = createAILayerMiddleware({ ... })
 *   export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
 */
// @ts-ignore - next is a peer dependency
import { type NextRequest, NextResponse } from 'next/server.js'
import type { AILayerConfig } from './edge.js'
import { handleAILayerRequest } from './edge.js'

export { type AILayerConfig }

export function createAILayerMiddleware(config: AILayerConfig) {
  return async function middleware(request: NextRequest): Promise<NextResponse | Response> {
    // Provide a fetch function that passes to next/server origin
    const fetchOrigin = async (req: Request): Promise<Response> => {
      return fetch(req)
    }

    const result = await handleAILayerRequest(request as unknown as Request, config, fetchOrigin)
    if (result) return result as unknown as NextResponse

    return NextResponse.next()
  }
}
