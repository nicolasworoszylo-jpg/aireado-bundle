import { defineConfig } from 'tsup'

export default defineConfig([
  // Library (ESM + CJS)
  {
    entry: {
      index: 'src/index.ts',
      'middleware/edge': 'src/middleware/edge.ts',
      'middleware/express': 'src/middleware/express.ts',
      'middleware/cloudflare': 'src/middleware/cloudflare.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: true,
    external: ['next', 'express'],
    banner: { js: '// ai-layer — MIT License — make any website AI-friendly' },
  },
  // Next.js middleware — ESM only (Next.js is ESM)
  {
    entry: { 'middleware/next': 'src/middleware/next.ts' },
    format: ['esm'],
    dts: true,
    splitting: false,
    sourcemap: true,
    external: ['next', 'next/server.js'],
    banner: { js: '// ai-layer/next — Next.js middleware' },
  },
  // CLI — ESM only (top-level await)
  {
    entry: {
      'cli/index': 'src/cli/index.ts',
      'cli/install': 'src/cli/install.ts',
    },
    format: ['esm'],
    dts: false,
    splitting: false,
    sourcemap: false,
    clean: false,
    banner: { js: '// ai-layer CLI' },
  },
])
