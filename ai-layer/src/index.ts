// AI Layer - main exports
export { detectAI, isAIRequest, isBrowsingBot, isTrainingBot, robotsTxtDirectives, AI_CRAWLERS } from './detector/ai-agents.js'
export type { AIAgentInfo } from './detector/ai-agents.js'

export { cleanHtmlToMarkdown, formatCleanPage, fetchAndClean } from './clean/readability.js'
export type { CleanPage } from './clean/readability.js'

export { auditHtml, formatAuditReport } from './clean/audit.js'
export type { AuditResult, AuditIssue } from './clean/audit.js'

export { generateLlmsTxt, generateLlmsTxtFromPages } from './generators/llms-txt.js'
export type { LlmsTxtConfig, LlmsOutput, SitemapEntry } from './generators/llms-txt.js'

export { generateAgentCard, agentCardToJson } from './generators/agent-card.js'
export type { AgentCardConfig, AgentCard } from './generators/agent-card.js'

export { createAILayerMCPServer, runMCPStdio } from './mcp/server.js'
export type { MCPServerConfig } from './mcp/server.js'

export { handleAILayerRequest } from './middleware/edge.js'
export type { AILayerConfig } from './middleware/edge.js'

export { createAILayerWorker, wrapFetchWithAILayer } from './middleware/cloudflare.js'
export type { CloudflareEnv } from './middleware/cloudflare.js'

export { enhanceHtml } from './enhancer/html-enhancer.js'
export type { EnhanceOptions, EnhanceResult } from './enhancer/html-enhancer.js'

export { injectJsonLd } from './enhancer/json-ld.js'
export type { JsonLdConfig } from './enhancer/json-ld.js'

export { generateSitemapXml, scanHtmlDir, patchRobotsTxt, generateDefaultRobotsTxt } from './generators/sitemap.js'
export type { SitemapEntry as SitemapFileEntry } from './generators/sitemap.js'

export { install } from './cli/install.js'
export type { InstallOptions, InstallResult } from './cli/install.js'

export { verifyLicense, resolveLicenseKey, getActiveTier, hasFeature, gate, FEATURES } from './license/index.js'
export type { Tier, LicensePayload, VerifyResult, Feature } from './license/index.js'
