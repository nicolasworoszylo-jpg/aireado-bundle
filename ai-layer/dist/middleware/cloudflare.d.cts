import { AILayerConfig } from './edge.cjs';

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

interface CloudflareEnv {
    [key: string]: unknown;
}
type ExecutionContext = any;
declare function createAILayerWorker(config: AILayerConfig): {
    fetch(request: Request, env: CloudflareEnv, ctx: ExecutionContext): Promise<Response>;
};
declare function wrapFetchWithAILayer(originalFetch: (req: Request, env: CloudflareEnv, ctx: ExecutionContext) => Promise<Response>, config: AILayerConfig): (request: Request, env: CloudflareEnv, ctx: ExecutionContext) => Promise<Response>;

export { AILayerConfig, type CloudflareEnv, createAILayerWorker, wrapFetchWithAILayer };
