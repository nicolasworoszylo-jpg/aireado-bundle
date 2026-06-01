import { AILayerConfig } from './edge.cjs';

/**
 * Express.js middleware integration for ai-layer.
 *
 * Usage:
 *   import { aiLayer } from 'ai-layer/express'
 *   app.use(aiLayer({ siteName: 'My Site', ... }))
 */

declare function aiLayer(config: AILayerConfig): (req: any, res: any, next: () => void) => Promise<void>;

export { AILayerConfig, aiLayer };
