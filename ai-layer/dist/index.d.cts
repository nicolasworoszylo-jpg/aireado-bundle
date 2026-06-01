import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
export { AILayerConfig, handleAILayerRequest } from './middleware/edge.cjs';
export { CloudflareEnv, createAILayerWorker, wrapFetchWithAILayer } from './middleware/cloudflare.cjs';

interface AIAgentInfo {
    name: string;
    vendor: string;
    type: 'training' | 'browsing' | 'search';
    userAgent: string;
}
declare const AI_CRAWLERS: AIAgentInfo[];
declare function detectAI(userAgent: string): AIAgentInfo | null;
declare function isAIRequest(userAgent: string): boolean;
declare function isBrowsingBot(userAgent: string): boolean;
declare function isTrainingBot(userAgent: string): boolean;
declare function robotsTxtDirectives(options?: {
    allowTraining?: boolean;
    allowBrowsing?: boolean;
}): string;

interface CleanPage {
    title: string;
    markdown: string;
    excerpt: string;
    url: string;
    byline: string | null;
    publishedTime: string | null;
    siteName: string | null;
    lang: string | null;
    wordCount: number;
}
declare function cleanHtmlToMarkdown(html: string, url: string): CleanPage;
declare function formatCleanPage(page: CleanPage): string;
declare function fetchAndClean(url: string): Promise<CleanPage>;

interface AuditIssue {
    severity: 'error' | 'warning' | 'info';
    code: string;
    message: string;
    count?: number;
}
interface AuditResult {
    url: string;
    score: number;
    issues: AuditIssue[];
    passed: string[];
}
declare function auditHtml(html: string, url: string): AuditResult;
declare function formatAuditReport(result: AuditResult): string;

interface LlmsTxtConfig {
    sitemapUrl: string;
    title: string;
    description: string;
    excludePaths?: string[];
    includePaths?: string[];
    maxPages?: number;
}
interface SitemapEntry$1 {
    url: string;
    title?: string;
    description?: string;
    lastmod?: string;
    section?: string;
}
interface LlmsOutput {
    llmsTxt: string;
    llmsFullTxt: string;
    entries: SitemapEntry$1[];
}
declare function generateLlmsTxt(config: LlmsTxtConfig): Promise<LlmsOutput>;
declare function generateLlmsTxtFromPages(pages: Array<{
    url: string;
    title: string;
    description?: string;
}>, config: {
    title: string;
    description: string;
}): string;

interface AgentCardConfig {
    siteName: string;
    siteDescription: string;
    siteUrl: string;
    version?: string;
    mcpEnabled?: boolean;
    skills?: AgentSkill[];
}
interface AgentSkill {
    id: string;
    name: string;
    description: string;
}
interface AgentCard {
    schemaVersion: string;
    name: string;
    description: string;
    url: string;
    version: string;
    capabilities: {
        streaming: boolean;
        pushNotifications: boolean;
        stateTransitionHistory: boolean;
    };
    skills: Array<{
        id: string;
        name: string;
        description: string;
        inputModes: string[];
        outputModes: string[];
    }>;
    endpoints: {
        mcp?: string;
        a2a?: string;
        llmsTxt?: string;
    };
}
declare function generateAgentCard(config: AgentCardConfig): AgentCard;
declare function agentCardToJson(card: AgentCard): string;

interface MCPServerConfig {
    siteName: string;
    siteDescription: string;
    siteUrl: string;
    sitemapUrl?: string;
    pages?: Array<{
        url: string;
        title: string;
        description: string;
    }>;
}
declare function createAILayerMCPServer(config: MCPServerConfig): McpServer;
declare function runMCPStdio(config: MCPServerConfig): Promise<void>;

interface EnhanceOptions {
    /** Fix div/span with onclick/role=button → <button> */
    fixDivButtons?: boolean;
    /** Add aria-label to unlabeled inputs */
    fixUnlabeledInputs?: boolean;
    /** Wrap body content in <main> if missing */
    addMainWrapper?: boolean;
    /** Add lang="pl" (or detected lang) to <html> if missing */
    fixLangAttr?: boolean;
    /** Add cursor:pointer to clickable elements missing it */
    fixCursorPointer?: boolean;
    /** Ensure minimum touch target size via inline style */
    fixTouchTargets?: boolean;
    /** Detected language code (default: 'pl') */
    lang?: string;
}
interface EnhanceResult {
    html: string;
    changes: string[];
    unchanged: boolean;
}
declare function enhanceHtml(html: string, options?: EnhanceOptions): EnhanceResult;

interface JsonLdConfig {
    siteUrl: string;
    siteName: string;
    siteDescription?: string;
    orgEmail?: string;
    orgPhone?: string;
    orgAddress?: string;
    injectOrganization?: boolean;
    injectBreadcrumbs?: boolean;
    injectFaq?: boolean;
    injectArticle?: boolean;
    injectWebsite?: boolean;
}
declare function injectJsonLd(html: string, config: JsonLdConfig): {
    html: string;
    injected: string[];
};

interface SitemapEntry {
    url: string;
    lastmod?: string;
    changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
    priority?: number;
}
declare function generateSitemapXml(entries: SitemapEntry[]): string;
declare function scanHtmlDir(dir: string, baseUrl: string, options?: {
    excludePatterns?: string[];
    includeIndex?: boolean;
}): SitemapEntry[];
declare function patchRobotsTxt(existing: string, siteUrl: string): {
    content: string;
    patched: boolean;
};
declare function generateDefaultRobotsTxt(siteUrl: string): string;

interface InstallOptions {
    dir: string;
    siteUrl: string;
    siteName: string;
    siteDescription: string;
    sitemapUrl?: string;
    orgEmail?: string;
    orgPhone?: string;
    lang?: string;
    /** Transform HTML files in-place */
    transformHtml?: boolean;
    /** Inject JSON-LD into HTML files */
    injectJsonLd?: boolean;
    /** Patch robots.txt */
    patchRobots?: boolean;
    /** Generate sitemap.xml if not present */
    generateSitemap?: boolean;
    /** Skip prompt for overwrite confirmation */
    force?: boolean;
    /** Verbose logging */
    verbose?: boolean;
}
interface InstallResult {
    generated: string[];
    transformed: number;
    skipped: string[];
    errors: string[];
    auditScoreBefore: number;
    auditScoreAfter: number;
}
declare function install(options: InstallOptions): Promise<InstallResult>;

type Tier = 'free' | 'pro' | 'team';
interface LicensePayload {
    /** Buyer email - what the key was issued to. */
    email: string;
    /** Entitlement level. */
    tier: Tier;
    /** Number of sites/projects the key covers, or 'unlimited'. */
    sites?: number | 'unlimited';
    /** Issued-at, unix seconds. */
    iat: number;
    /** Expiry, unix seconds. Omitted = perpetual license. */
    exp?: number;
}
interface VerifyResult {
    valid: boolean;
    tier: Tier;
    payload?: LicensePayload;
    reason?: string;
}
/**
 * Feature -> minimum tier required. Everything not listed is free.
 * Pro features are the ones that run on the user's own machine/CI, so they
 * cost the maintainer nothing to ship.
 */
declare const FEATURES: {
    readonly audit: "free";
    readonly generate: "free";
    readonly transform: "free";
    readonly install: "free";
    readonly serve: "free";
    readonly init: "free";
    readonly ci: "free";
    readonly 'generate:full': "pro";
    readonly 'audit:json': "pro";
    readonly 'audit:baseline': "pro";
    readonly presets: "pro";
    readonly 'jsonld:full': "pro";
    readonly whitelabel: "team";
    readonly 'report:compare': "team";
    readonly 'report:html': "team";
    readonly resell: "team";
    readonly seats: "team";
};
type Feature = keyof typeof FEATURES;
/** Verify a license key string offline. Never throws. */
declare function verifyLicense(key: string | null | undefined): VerifyResult;
/** Resolve the active license key from the standard locations. */
declare function resolveLicenseKey(explicit?: string | null): string | null;
/** Current entitlement tier (free if no valid key). */
declare function getActiveTier(explicit?: string | null): Tier;
/** Does `tier` unlock `feature`? */
declare function hasFeature(feature: Feature, tier: Tier): boolean;
/** Throwable gate for CLI/programmatic use. Returns null when allowed. */
declare function gate(feature: Feature, explicit?: string | null): {
    allowed: boolean;
    required: Tier;
    current: Tier;
};

export { type AIAgentInfo, AI_CRAWLERS, type AgentCard, type AgentCardConfig, type AuditIssue, type AuditResult, type CleanPage, type EnhanceOptions, type EnhanceResult, FEATURES, type Feature, type InstallOptions, type InstallResult, type JsonLdConfig, type LicensePayload, type LlmsOutput, type LlmsTxtConfig, type MCPServerConfig, type SitemapEntry$1 as SitemapEntry, type SitemapEntry as SitemapFileEntry, type Tier, type VerifyResult, agentCardToJson, auditHtml, cleanHtmlToMarkdown, createAILayerMCPServer, detectAI, enhanceHtml, fetchAndClean, formatAuditReport, formatCleanPage, gate, generateAgentCard, generateDefaultRobotsTxt, generateLlmsTxt, generateLlmsTxtFromPages, generateSitemapXml, getActiveTier, hasFeature, injectJsonLd, install, isAIRequest, isBrowsingBot, isTrainingBot, patchRobotsTxt, resolveLicenseKey, robotsTxtDirectives, runMCPStdio, scanHtmlDir, verifyLicense };
