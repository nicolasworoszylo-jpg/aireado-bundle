#!/usr/bin/env node
// ai-layer CLI
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/generators/llms-txt.ts
var llms_txt_exports = {};
__export(llms_txt_exports, {
  generateLlmsTxt: () => generateLlmsTxt,
  generateLlmsTxtFromPages: () => generateLlmsTxtFromPages
});
async function parseSitemap(url, visited = /* @__PURE__ */ new Set()) {
  if (visited.has(url)) return [];
  visited.add(url);
  try {
    const res = await fetch(url, { headers: { "User-Agent": "ai-layer/0.1 sitemap-parser" } });
    if (!res.ok) return [];
    const text = await res.text();
    if (text.includes("<sitemapindex")) {
      const matches2 = text.match(/<loc>([^<]+)<\/loc>/g) ?? [];
      const childUrls = matches2.map((m) => m.replace(/<\/?loc>/g, "").trim());
      const nested = await Promise.all(childUrls.map((u) => parseSitemap(u, visited)));
      return nested.flat();
    }
    const matches = text.match(/<loc>([^<]+)<\/loc>/g) ?? [];
    return matches.map((m) => m.replace(/<\/?loc>/g, "").trim());
  } catch {
    return [];
  }
}
async function fetchPageMeta(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "ai-layer/0.1 meta-fetcher" },
      signal: AbortSignal.timeout(5e3)
    });
    if (!res.ok) return { title: url, description: "" };
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch?.[1]?.trim() ?? "";
    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) ?? html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i) ?? html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
    const description = descMatch?.[1]?.trim() ?? "";
    return { title, description };
  } catch {
    return { title: url, description: "" };
  }
}
function urlToSection(url, baseUrl) {
  try {
    const path = new URL(url).pathname;
    if (path === "/" || path === "") return "Main";
    const parts = path.split("/").filter(Boolean);
    if (parts.length === 0) return "Main";
    return parts[0].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return "Pages";
  }
}
async function generateLlmsTxt(config) {
  const {
    sitemapUrl,
    title,
    description,
    excludePaths = [],
    includePaths = [],
    maxPages = 200
  } = config;
  const baseUrl = new URL(sitemapUrl).origin;
  let allUrls = await parseSitemap(sitemapUrl);
  if (excludePaths.length > 0) {
    allUrls = allUrls.filter((u) => !excludePaths.some((p) => u.includes(p)));
  }
  if (includePaths.length > 0) {
    allUrls = allUrls.filter((u) => includePaths.some((p) => u.includes(p)));
  }
  allUrls = allUrls.slice(0, maxPages);
  const entries = [];
  for (let i = 0; i < allUrls.length; i += 10) {
    const batch = allUrls.slice(i, i + 10);
    const metas = await Promise.all(batch.map((u) => fetchPageMeta(u)));
    batch.forEach((url, idx) => {
      entries.push({
        url,
        title: metas[idx].title || url,
        description: metas[idx].description,
        section: urlToSection(url, baseUrl)
      });
    });
  }
  const sections = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const sec = entry.section ?? "Pages";
    if (!sections.has(sec)) sections.set(sec, []);
    sections.get(sec).push(entry);
  }
  const llmsLines = [
    `# ${title}`,
    "",
    `> ${description}`,
    ""
  ];
  for (const [section, sectionEntries] of sections) {
    llmsLines.push(`## ${section}`);
    for (const entry of sectionEntries) {
      const desc = entry.description ? `: ${entry.description}` : "";
      llmsLines.push(`- [${entry.title}](${entry.url})${desc}`);
    }
    llmsLines.push("");
  }
  const fullLines = [
    `# ${title} - Full Content`,
    "",
    `> ${description}`,
    `> Source: ${baseUrl}`,
    `> Generated: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    "",
    "---",
    ""
  ];
  for (const entry of entries) {
    fullLines.push(`## ${entry.title}`);
    fullLines.push(`URL: ${entry.url}`);
    if (entry.description) fullLines.push(entry.description);
    fullLines.push("");
  }
  return {
    llmsTxt: llmsLines.join("\n"),
    llmsFullTxt: fullLines.join("\n"),
    entries
  };
}
function generateLlmsTxtFromPages(pages, config) {
  const lines = [
    `# ${config.title}`,
    "",
    `> ${config.description}`,
    "",
    "## Pages"
  ];
  for (const page of pages) {
    const desc = page.description ? `: ${page.description}` : "";
    lines.push(`- [${page.title}](${page.url})${desc}`);
  }
  return lines.join("\n") + "\n";
}
var init_llms_txt = __esm({
  "src/generators/llms-txt.ts"() {
    "use strict";
  }
});

// src/generators/agent-card.ts
var agent_card_exports = {};
__export(agent_card_exports, {
  agentCardToJson: () => agentCardToJson,
  generateAgentCard: () => generateAgentCard
});
function generateAgentCard(config) {
  const {
    siteName,
    siteDescription,
    siteUrl,
    version = "1.0.0",
    mcpEnabled = true,
    skills = DEFAULT_SKILLS
  } = config;
  const base = siteUrl.replace(/\/$/, "");
  return {
    schemaVersion: "1.0",
    name: siteName,
    description: siteDescription,
    url: base,
    version,
    capabilities: {
      streaming: mcpEnabled,
      pushNotifications: false,
      stateTransitionHistory: false
    },
    skills: skills.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      inputModes: ["text"],
      outputModes: ["text", "data"]
    })),
    endpoints: {
      ...mcpEnabled ? { mcp: `${base}/mcp` } : {},
      a2a: `${base}/.well-known/agent-card.json`,
      llmsTxt: `${base}/llms.txt`
    }
  };
}
function agentCardToJson(card) {
  return JSON.stringify(card, null, 2);
}
var DEFAULT_SKILLS;
var init_agent_card = __esm({
  "src/generators/agent-card.ts"() {
    "use strict";
    DEFAULT_SKILLS = [
      {
        id: "search_content",
        name: "Search site content",
        description: "Full-text search across all pages on this website"
      },
      {
        id: "get_page",
        name: "Get page content",
        description: "Retrieve clean Markdown content of any page by URL"
      },
      {
        id: "list_pages",
        name: "List all pages",
        description: "Get a structured list of all pages on this website"
      }
    ];
  }
});

// src/detector/ai-agents.ts
var ai_agents_exports = {};
__export(ai_agents_exports, {
  AI_CRAWLERS: () => AI_CRAWLERS,
  detectAI: () => detectAI,
  isAIRequest: () => isAIRequest,
  isBrowsingBot: () => isBrowsingBot,
  isTrainingBot: () => isTrainingBot,
  robotsTxtDirectives: () => robotsTxtDirectives
});
function detectAI(userAgent) {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  return AI_CRAWLERS.find((bot) => ua.includes(bot.userAgent.toLowerCase())) ?? null;
}
function isAIRequest(userAgent) {
  return detectAI(userAgent) !== null;
}
function isBrowsingBot(userAgent) {
  const info = detectAI(userAgent);
  return info?.type === "browsing" || info?.type === "search";
}
function isTrainingBot(userAgent) {
  const info = detectAI(userAgent);
  return info?.type === "training" === true;
}
function robotsTxtDirectives(options = {}) {
  const { allowTraining = true, allowBrowsing = true } = options;
  const lines = ["# AI Crawlers - generated by ai-layer"];
  for (const bot of AI_CRAWLERS) {
    const allow = bot.type === "training" ? allowTraining : allowBrowsing;
    lines.push(`
User-agent: ${bot.userAgent}`);
    lines.push(allow ? "Allow: /" : "Disallow: /");
  }
  return lines.join("\n");
}
var AI_CRAWLERS;
var init_ai_agents = __esm({
  "src/detector/ai-agents.ts"() {
    "use strict";
    AI_CRAWLERS = [
      // OpenAI
      { userAgent: "GPTBot", name: "GPT", vendor: "openai", type: "training" },
      { userAgent: "ChatGPT-User", name: "ChatGPT", vendor: "openai", type: "browsing" },
      { userAgent: "OAI-SearchBot", name: "OpenAI Search", vendor: "openai", type: "search" },
      // Anthropic
      { userAgent: "ClaudeBot", name: "Claude", vendor: "anthropic", type: "training" },
      { userAgent: "Claude-User", name: "Claude", vendor: "anthropic", type: "browsing" },
      { userAgent: "Claude-SearchBot", name: "Claude Search", vendor: "anthropic", type: "search" },
      { userAgent: "anthropic-ai", name: "Anthropic", vendor: "anthropic", type: "training" },
      // Google
      { userAgent: "Google-Extended", name: "Gemini", vendor: "google", type: "training" },
      { userAgent: "Google-CloudVertexBot", name: "Vertex AI", vendor: "google", type: "training" },
      { userAgent: "Googlebot", name: "Google", vendor: "google", type: "search" },
      // Perplexity
      { userAgent: "PerplexityBot", name: "Perplexity", vendor: "perplexity", type: "search" },
      { userAgent: "Perplexity-User", name: "Perplexity", vendor: "perplexity", type: "browsing" },
      // Meta
      { userAgent: "Meta-ExternalAgent", name: "Meta AI", vendor: "meta", type: "training" },
      { userAgent: "Meta-ExternalFetcher", name: "Meta AI", vendor: "meta", type: "browsing" },
      { userAgent: "FacebookBot", name: "Meta", vendor: "meta", type: "training" },
      // Apple (Extended must precede Applebot for substring matching)
      { userAgent: "Applebot-Extended", name: "Apple AI", vendor: "apple", type: "training" },
      { userAgent: "Applebot", name: "Siri", vendor: "apple", type: "search" },
      // Amazon
      { userAgent: "Amazonbot", name: "Amazon", vendor: "amazon", type: "training" },
      { userAgent: "bedrockbot", name: "Bedrock", vendor: "amazon", type: "training" },
      // ByteDance
      { userAgent: "Bytespider", name: "ByteDance", vendor: "bytedance", type: "training" },
      { userAgent: "TikTokSpider", name: "TikTok", vendor: "bytedance", type: "training" },
      // Other AI vendors
      { userAgent: "cohere-ai", name: "Cohere", vendor: "cohere", type: "browsing" },
      { userAgent: "cohere-training-data-crawler", name: "Cohere", vendor: "cohere", type: "training" },
      { userAgent: "MistralAI-User", name: "Mistral", vendor: "mistral", type: "browsing" },
      { userAgent: "DeepSeekBot", name: "DeepSeek", vendor: "deepseek", type: "training" },
      { userAgent: "YouBot", name: "You.com", vendor: "you", type: "search" },
      { userAgent: "PetalBot", name: "Huawei", vendor: "huawei", type: "search" },
      { userAgent: "DuckAssistBot", name: "DuckDuckGo AI", vendor: "ddg", type: "search" },
      // Dataset / training crawlers
      { userAgent: "CCBot", name: "Common Crawl", vendor: "commoncrawl", type: "training" },
      { userAgent: "AI2Bot", name: "Ai2", vendor: "ai2", type: "training" },
      { userAgent: "Diffbot", name: "Diffbot", vendor: "diffbot", type: "training" },
      { userAgent: "ImagesiftBot", name: "ImageSift", vendor: "imagesift", type: "training" },
      { userAgent: "Timpibot", name: "Timpi", vendor: "timpi", type: "training" }
    ];
  }
});

// src/license/keys.ts
var SIGNING_PUBLIC_KEY, LICENSE_PREFIX;
var init_keys = __esm({
  "src/license/keys.ts"() {
    "use strict";
    SIGNING_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAf1EyYw1koPFMnkzfXHn+9yw9i5cvtlzQbnIoiuc2c8Y=
-----END PUBLIC KEY-----
`;
    LICENSE_PREFIX = "AIL1";
  }
});

// src/license/index.ts
var license_exports = {};
__export(license_exports, {
  FEATURES: () => FEATURES,
  TIER_RANK: () => TIER_RANK,
  gate: () => gate,
  getActiveTier: () => getActiveTier,
  hasFeature: () => hasFeature,
  resolveLicenseKey: () => resolveLicenseKey,
  verifyLicense: () => verifyLicense
});
import { verify, createPublicKey } from "crypto";
import { readFileSync, existsSync } from "fs";
import { homedir } from "os";
import { join, resolve } from "path";
function base64urlToBuffer(s) {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - s.length % 4);
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}
function verifyLicense(key) {
  if (!key || typeof key !== "string") {
    return { valid: false, tier: "free", reason: "no key" };
  }
  const parts = key.trim().split(".");
  if (parts.length !== 3 || parts[0] !== LICENSE_PREFIX) {
    return { valid: false, tier: "free", reason: "malformed key" };
  }
  const [, payloadB64, sigB64] = parts;
  try {
    const pub = createPublicKey(SIGNING_PUBLIC_KEY);
    const ok = verify(null, Buffer.from(payloadB64, "utf8"), pub, base64urlToBuffer(sigB64));
    if (!ok) return { valid: false, tier: "free", reason: "bad signature" };
    const payload = JSON.parse(base64urlToBuffer(payloadB64).toString("utf8"));
    if (!payload.tier || !(payload.tier in TIER_RANK)) {
      return { valid: false, tier: "free", reason: "unknown tier" };
    }
    if (payload.exp && payload.exp * 1e3 < Date.now()) {
      return { valid: false, tier: "free", payload, reason: "expired" };
    }
    return { valid: true, tier: payload.tier, payload };
  } catch (e) {
    return { valid: false, tier: "free", reason: "verify error: " + e.message };
  }
}
function resolveLicenseKey(explicit) {
  if (explicit) return explicit;
  if (process.env.AI_LAYER_LICENSE) return process.env.AI_LAYER_LICENSE;
  try {
    const cfgPath = resolve(process.cwd(), "ai-layer.config.json");
    if (existsSync(cfgPath)) {
      const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
      if (cfg.license) return cfg.license;
    }
  } catch {
  }
  try {
    const filePath = join(homedir(), ".ai-layer", "license");
    if (existsSync(filePath)) return readFileSync(filePath, "utf8").trim();
  } catch {
  }
  return null;
}
function getActiveTier(explicit) {
  return verifyLicense(resolveLicenseKey(explicit)).tier;
}
function hasFeature(feature, tier) {
  return TIER_RANK[tier] >= TIER_RANK[FEATURES[feature]];
}
function gate(feature, explicit) {
  const current = getActiveTier(explicit);
  const required = FEATURES[feature];
  return { allowed: hasFeature(feature, current), required, current };
}
var TIER_RANK, FEATURES;
var init_license = __esm({
  "src/license/index.ts"() {
    "use strict";
    init_keys();
    TIER_RANK = { free: 0, pro: 1, team: 2 };
    FEATURES = {
      // free core
      "audit": "free",
      "generate": "free",
      "transform": "free",
      "install": "free",
      "serve": "free",
      "init": "free",
      "ci": "free",
      // pro
      "generate:full": "pro",
      // llms-full.txt deep content generation
      "audit:json": "pro",
      // machine-readable audit output
      "audit:baseline": "pro",
      // score regression tracking in CI
      "presets": "pro",
      // framework preset packs (next/astro/hydrogen)
      "jsonld:full": "pro",
      // full Schema.org suite vs basic set
      // team / agency (the reseller tier: unlimited client sites, ships nothing the maintainer hosts)
      "whitelabel": "team",
      // white-label, client-ready reports (your logo, your accent)
      "report:compare": "team",
      // competitor batch comparison in the report
      "report:html": "team",
      // branded HTML/PDF client deliverable
      "resell": "team",
      // right to deliver audits to clients as a paid service
      "seats": "team"
      // multi-seat activation
    };
  }
});

// src/clean/audit.ts
var audit_exports = {};
__export(audit_exports, {
  auditHtml: () => auditHtml,
  formatAuditReport: () => formatAuditReport
});
import { JSDOM } from "jsdom";
function auditHtml(html, url) {
  const dom = new JSDOM(html, { url });
  const doc = dom.window.document;
  const issues = [];
  const passed = [];
  const hasMain = !!doc.querySelector("main");
  const hasNav = !!doc.querySelector("nav");
  const hasHeader = !!doc.querySelector("header");
  const hasFooter = !!doc.querySelector("footer");
  const hasArticle = !!doc.querySelector("article, section");
  if (!hasMain) issues.push({ severity: "error", code: "NO_MAIN", message: "Missing <main> element - AI agents cannot identify primary content" });
  else passed.push("<main> present");
  if (!hasNav) issues.push({ severity: "warning", code: "NO_NAV", message: "Missing <nav> element - AI agents cannot identify navigation" });
  else passed.push("<nav> present");
  if (!hasHeader) issues.push({ severity: "warning", code: "NO_HEADER", message: "Missing <header> element" });
  else passed.push("<header> present");
  if (!hasFooter) issues.push({ severity: "info", code: "NO_FOOTER", message: "Missing <footer> element" });
  if (!hasArticle) issues.push({ severity: "info", code: "NO_ARTICLE", message: "No <article> or <section> - content blocks not semantically marked" });
  const h1s = doc.querySelectorAll("h1");
  if (h1s.length === 0) issues.push({ severity: "error", code: "NO_H1", message: "Missing <h1> - AI agents use this as the page topic" });
  else if (h1s.length > 1) issues.push({ severity: "warning", code: "MULTIPLE_H1", message: `Multiple <h1> (${h1s.length}) - AI agents expect a single main topic per page`, count: h1s.length });
  else passed.push("Single <h1> present");
  const divButtons = Array.from(doc.querySelectorAll("div, span")).filter((el) => {
    const role = el.getAttribute("role");
    const onclick = el.getAttribute("onclick");
    const cls = typeof el.className === "string" ? el.className : "";
    const enhanced = el.getAttribute("data-ai-enhanced");
    const ariaHidden = el.getAttribute("aria-hidden");
    if (ariaHidden === "true") return false;
    if (enhanced === "button") return false;
    if (role === "button" && el.getAttribute("tabindex")) return false;
    if (el.querySelector('button, a[href], input[type="submit"]')) return false;
    const hasButtonClass = /\b(btn|button|cta-btn|cta-button)\b/i.test(cls);
    return role === "button" || !!onclick || hasButtonClass;
  });
  if (divButtons.length > 0) {
    issues.push({ severity: "error", code: "DIV_BUTTONS", message: `${divButtons.length} clickable <div>/<span> elements found - AI agents cannot identify these as interactive. Use <button> or <a>.`, count: divButtons.length });
  } else {
    passed.push("No div-buttons detected");
  }
  const inputs = doc.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"])');
  const unlabeledInputs = Array.from(inputs).filter((input) => {
    const id = input.getAttribute("id");
    const ariaLabel = input.getAttribute("aria-label");
    const ariaLabelledby = input.getAttribute("aria-labelledby");
    const hasLabel = id ? Array.from(doc.querySelectorAll("label[for]")).some((l) => l.getAttribute("for") === id) : false;
    return !hasLabel && !ariaLabel && !ariaLabelledby;
  });
  if (unlabeledInputs.length > 0) {
    issues.push({ severity: "warning", code: "UNLABELED_INPUTS", message: `${unlabeledInputs.length} input(s) without labels - AI agents cannot determine field purpose`, count: unlabeledInputs.length });
  } else if (inputs.length > 0) {
    passed.push("All inputs have labels");
  }
  const images = doc.querySelectorAll("img");
  const noAlt = Array.from(images).filter((img) => !img.getAttribute("alt"));
  if (noAlt.length > 0) {
    issues.push({ severity: "warning", code: "IMAGES_NO_ALT", message: `${noAlt.length} image(s) missing alt text - AI cannot understand visual content`, count: noAlt.length });
  } else if (images.length > 0) {
    passed.push("All images have alt text");
  }
  const jsonLd = doc.querySelectorAll('script[type="application/ld+json"]');
  if (jsonLd.length === 0) {
    issues.push({ severity: "error", code: "NO_JSON_LD", message: "No JSON-LD structured data - AI citation engines rely on Schema.org markup" });
  } else {
    passed.push(`JSON-LD present (${jsonLd.length} block${jsonLd.length > 1 ? "s" : ""})`);
  }
  const metaDesc = doc.querySelector('meta[name="description"]');
  if (!metaDesc?.getAttribute("content")) {
    issues.push({ severity: "warning", code: "NO_META_DESCRIPTION", message: "Missing meta description - AI uses this for page summaries" });
  } else {
    passed.push("Meta description present");
  }
  issues.push({ severity: "info", code: "CHECK_LLMS_TXT", message: "Verify /llms.txt exists - run: curl " + url.replace(/\/$/, "") + "/llms.txt" });
  issues.push({ severity: "info", code: "CHECK_ROBOTS", message: "Verify robots.txt includes AI crawler directives (GPTBot, ClaudeBot, PerplexityBot)" });
  const bodyText = (doc.body?.textContent ?? "").replace(/\s+/g, " ").trim();
  const wordCount = bodyText ? bodyText.split(" ").length : 0;
  const externalLinks = Array.from(doc.querySelectorAll('a[href^="http"]')).filter((a) => {
    try {
      return new URL(a.href).host !== new URL(url).host;
    } catch {
      return false;
    }
  });
  if (externalLinks.length === 0) {
    issues.push({ severity: "info", code: "NO_EXTERNAL_CITATIONS", message: "No outbound citations \u2014 AI engines favour pages that cite sources (Princeton KDD 2024: up to +115% citation rate). Link authoritative sources." });
  } else {
    passed.push(`Outbound citations present (${externalLinks.length})`);
  }
  const hasStats = /\b\d{2,}\b/.test(bodyText) || /\d+([.,]\d+)?\s*%/.test(bodyText);
  if (!hasStats) {
    issues.push({ severity: "info", code: "NO_STATISTICS", message: "Few or no statistics \u2014 concrete numbers raise AI citation likelihood (Princeton: +41%)." });
  }
  if (!/<blockquote/i.test(html) && !/[“”].{12,}[“”]/.test(bodyText)) {
    issues.push({ severity: "info", code: "NO_QUOTES", message: "No quotations \u2014 quoting sources raises AI citation likelihood (Princeton: +28%)." });
  }
  const scriptCount = doc.querySelectorAll("script[src], script:not([type])").length;
  if (wordCount < 50 && scriptCount >= 3) {
    issues.push({ severity: "info", code: "SPA_RISK", message: "Very little text but many scripts \u2014 likely a client-rendered SPA. AI crawlers do not run JavaScript, so they may see almost nothing. Add server-side rendering or prerendering." });
  }
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warnCount = issues.filter((i) => i.severity === "warning").length;
  const score = Math.max(0, 100 - errorCount * 15 - warnCount * 5);
  return { url, score, issues, passed };
}
function formatAuditReport(result) {
  const lines = [
    `
\u{1F50D} AI-Friendliness Audit: ${result.url}`,
    `Score: ${result.score}/100
`
  ];
  const errors = result.issues.filter((i) => i.severity === "error");
  const warnings = result.issues.filter((i) => i.severity === "warning");
  const infos = result.issues.filter((i) => i.severity === "info");
  if (errors.length > 0) {
    lines.push("\u274C Errors (fix these first):");
    errors.forEach((i) => lines.push(`  [${i.code}] ${i.message}`));
    lines.push("");
  }
  if (warnings.length > 0) {
    lines.push("\u26A0\uFE0F  Warnings:");
    warnings.forEach((i) => lines.push(`  [${i.code}] ${i.message}`));
    lines.push("");
  }
  if (infos.length > 0) {
    lines.push("\u2139\uFE0F  Info:");
    infos.forEach((i) => lines.push(`  [${i.code}] ${i.message}`));
    lines.push("");
  }
  if (result.passed.length > 0) {
    lines.push("\u2705 Passed:");
    result.passed.forEach((p) => lines.push(`  ${p}`));
  }
  return lines.join("\n");
}
var init_audit = __esm({
  "src/clean/audit.ts"() {
    "use strict";
  }
});

// src/generators/sitemap.ts
var sitemap_exports = {};
__export(sitemap_exports, {
  generateDefaultRobotsTxt: () => generateDefaultRobotsTxt,
  generateSitemapXml: () => generateSitemapXml,
  patchRobotsTxt: () => patchRobotsTxt,
  scanHtmlDir: () => scanHtmlDir
});
import { readdirSync, statSync } from "fs";
import { join as join2, extname, relative } from "path";
function generateSitemapXml(entries) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  ];
  for (const e of entries) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(e.url)}</loc>`);
    if (e.lastmod) lines.push(`    <lastmod>${e.lastmod}</lastmod>`);
    if (e.changefreq) lines.push(`    <changefreq>${e.changefreq}</changefreq>`);
    if (e.priority != null) lines.push(`    <priority>${e.priority.toFixed(1)}</priority>`);
    lines.push("  </url>");
  }
  lines.push("</urlset>");
  return lines.join("\n") + "\n";
}
function scanHtmlDir(dir, baseUrl, options = {}) {
  const { excludePatterns = [], includeIndex = false } = options;
  const defaultExclude = ["404", "demo", "magda-tomek", "dziekujemy", "platnosc", "vendor", "fonts", "node_modules", ".well-known"];
  const allExclude = [...defaultExclude, ...excludePatterns];
  const entries = [];
  const files = walkDir(dir);
  const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
  for (const file of files) {
    if (extname(file) !== ".html") continue;
    const rel = relative(dir, file);
    if (allExclude.some((ex) => rel.toLowerCase().includes(ex.toLowerCase()))) continue;
    const stat = statSync(file);
    const lastmod = stat.mtime.toISOString().split("T")[0];
    let urlPath = "/" + rel.replace(/\\/g, "/").replace(/\.html$/, "");
    if (urlPath.endsWith("/index")) urlPath = urlPath.replace(/\/index$/, "") || "/";
    const depth = urlPath.split("/").filter(Boolean).length;
    const priority = depth === 0 ? 1 : depth === 1 ? 0.8 : 0.6;
    entries.push({
      url: baseUrl.replace(/\/$/, "") + urlPath,
      lastmod,
      changefreq: depth === 0 ? "weekly" : "monthly",
      priority
    });
  }
  return entries.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}
function walkDir(dir) {
  const results = [];
  try {
    for (const entry of readdirSync(dir)) {
      const full = join2(dir, entry);
      if (entry.startsWith(".") || entry.startsWith("_")) continue;
      if (statSync(full).isDirectory()) {
        results.push(...walkDir(full));
      } else {
        results.push(full);
      }
    }
  } catch {
  }
  return results;
}
function escapeXml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function patchRobotsTxt(existing, siteUrl) {
  const AI_BOTS = AI_CRAWLERS.map((c) => c.userAgent);
  const alreadyPresent = AI_BOTS.filter((bot) => existing.toLowerCase().includes(bot.toLowerCase()));
  if (alreadyPresent.length >= AI_BOTS.length * 0.6) {
    return { content: existing, patched: false };
  }
  const missing = AI_BOTS.filter((bot) => !existing.toLowerCase().includes(bot.toLowerCase()));
  const lines = [
    "",
    "# \u2500\u2500 AI crawlers (generated by ai-layer) \u2500\u2500"
  ];
  for (const bot of missing) {
    lines.push(`User-agent: ${bot}`);
    lines.push("Allow: /");
    lines.push("");
  }
  const sitemapLine = `
Sitemap: ${siteUrl.replace(/\/$/, "")}/sitemap.xml`;
  const hasSitemap = existing.toLowerCase().includes("sitemap:");
  const patched = existing.trimEnd() + "\n" + lines.join("\n") + (hasSitemap ? "" : sitemapLine) + "\n";
  return { content: patched, patched: true };
}
function generateDefaultRobotsTxt(siteUrl) {
  const head = [
    "# robots.txt - generated by ai-layer",
    "User-agent: *",
    "Allow: /",
    "",
    "# AI crawlers (allow all - maximize AI search citations)"
  ];
  const bots = [];
  for (const bot of AI_CRAWLERS) {
    bots.push(`User-agent: ${bot.userAgent}`);
    bots.push("Allow: /");
    bots.push("");
  }
  return head.join("\n") + "\n" + bots.join("\n") + `Sitemap: ${siteUrl.replace(/\/$/, "")}/sitemap.xml
`;
}
var init_sitemap = __esm({
  "src/generators/sitemap.ts"() {
    "use strict";
    init_ai_agents();
  }
});

// src/enhancer/html-enhancer.ts
var html_enhancer_exports = {};
__export(html_enhancer_exports, {
  enhanceHtml: () => enhanceHtml
});
import { JSDOM as JSDOM2 } from "jsdom";
function enhanceHtml(html, options = {}) {
  const {
    fixDivButtons = true,
    fixUnlabeledInputs = true,
    addMainWrapper = true,
    fixLangAttr = true,
    lang = "pl"
  } = options;
  const dom = new JSDOM2(html);
  const doc = dom.window.document;
  const changes = [];
  {
    const head = doc.head;
    if (head && !doc.querySelector('link[href*="llms.txt"]')) {
      const link = doc.createElement("link");
      link.setAttribute("rel", "alternate");
      link.setAttribute("type", "text/plain");
      link.setAttribute("href", "/llms.txt");
      link.setAttribute("title", "LLM-readable content index");
      head.insertBefore(link, head.firstChild);
      changes.push('Added <link rel="alternate" href="/llms.txt">');
    }
  }
  if (fixLangAttr && !doc.documentElement.getAttribute("lang")) {
    doc.documentElement.setAttribute("lang", lang);
    changes.push(`Added lang="${lang}" to <html>`);
  }
  if (addMainWrapper && !doc.querySelector("main")) {
    const body = doc.body;
    if (body) {
      const contentEls = Array.from(body.children).filter((el) => {
        const tag = el.tagName.toLowerCase();
        return !["header", "nav", "footer", "script", "style", "noscript"].includes(tag);
      });
      if (contentEls.length > 0) {
        const main = doc.createElement("main");
        const firstContent = contentEls[0];
        body.insertBefore(main, firstContent);
        contentEls.forEach((el) => main.appendChild(el));
        changes.push("Wrapped main content in <main>");
      }
    }
  }
  if (fixDivButtons) {
    const candidates = doc.querySelectorAll('div[onclick], span[onclick], div[role="button"], span[role="button"]');
    let converted = 0;
    for (const el of Array.from(candidates)) {
      const hasSemanticChild = el.querySelector("button, a, input, select, textarea");
      if (!hasSemanticChild) {
        if (!el.getAttribute("role")) el.setAttribute("role", "button");
        if (!el.getAttribute("tabindex")) el.setAttribute("tabindex", "0");
        const label = el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 50);
        if (label && !el.getAttribute("aria-label")) el.setAttribute("aria-label", label);
        el.setAttribute("data-ai-enhanced", "button");
        converted++;
      }
    }
    if (converted > 0) changes.push(`Fixed ${converted} div/span button(s) with ARIA roles`);
  }
  if (fixUnlabeledInputs) {
    const inputs = doc.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), textarea, select');
    let fixed = 0;
    for (const input of Array.from(inputs)) {
      const id = input.getAttribute("id");
      const hasLabel = id ? Array.from(doc.querySelectorAll("label[for]")).some((l) => l.getAttribute("for") === id) : false;
      const hasAriaLabel = !!input.getAttribute("aria-label") || !!input.getAttribute("aria-labelledby");
      if (!hasLabel && !hasAriaLabel) {
        const placeholder = input.getAttribute("placeholder");
        const name = input.getAttribute("name");
        const type = input.getAttribute("type") ?? "text";
        const nearbyLabel = findNearbyLabel(input);
        const value = input.getAttribute("value");
        const isChoice = type === "radio" || type === "checkbox";
        const choiceLabel = isChoice && value ? `${humanizeFieldName(name ?? "")} - ${humanizeFieldName(value)}` : null;
        const inferredLabel = nearbyLabel ?? placeholder ?? choiceLabel ?? humanizeFieldName(name ?? type);
        input.setAttribute("aria-label", inferredLabel);
        input.setAttribute("data-ai-enhanced", "label");
        fixed++;
      }
    }
    if (fixed > 0) changes.push(`Added aria-label to ${fixed} unlabeled input(s)`);
  }
  {
    const images = doc.querySelectorAll("img:not([alt])");
    let fixed = 0;
    for (const img of Array.from(images)) {
      const src = img.getAttribute("src") ?? "";
      const filename = src.split("/").pop()?.split(".")[0] ?? "";
      const alt = humanizeFieldName(filename) || "Image";
      img.setAttribute("alt", alt);
      img.setAttribute("data-ai-enhanced", "alt");
      fixed++;
    }
    if (fixed > 0) changes.push(`Added alt text to ${fixed} image(s)`);
  }
  {
    const interactive = doc.querySelectorAll('button:not([disabled]), [role="button"], summary');
    let fixed = 0;
    for (const el of Array.from(interactive)) {
      const style = el.getAttribute("style") ?? "";
      if (!style.includes("cursor")) {
        el.setAttribute("style", style + (style ? "; " : "") + "cursor:pointer");
        fixed++;
      }
    }
    if (fixed > 0) changes.push(`Added cursor:pointer to ${fixed} interactive element(s)`);
  }
  const resultHtml = dom.serialize();
  return {
    html: resultHtml,
    changes,
    unchanged: changes.length === 0
  };
}
function findNearbyLabel(el) {
  let node = el.previousSibling;
  while (node) {
    if (node.nodeType === 3) {
      const text = node.textContent?.trim();
      if (text && text.length < 60) return text;
    } else if (node.nodeType === 1) {
      const tag = node.tagName?.toLowerCase();
      if (["label", "span", "p", "div", "strong", "b", "td", "th"].includes(tag)) {
        const text = node.textContent?.trim();
        if (text && text.length < 60) return text;
      }
      break;
    }
    node = node.previousSibling;
  }
  return null;
}
function humanizeFieldName(name) {
  return name.replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
}
var init_html_enhancer = __esm({
  "src/enhancer/html-enhancer.ts"() {
    "use strict";
  }
});

// src/enhancer/json-ld.ts
var json_ld_exports = {};
__export(json_ld_exports, {
  injectJsonLd: () => injectJsonLd
});
import { JSDOM as JSDOM3 } from "jsdom";
function injectJsonLd(html, config) {
  const dom = new JSDOM3(html, { url: config.siteUrl });
  const doc = dom.window.document;
  const injected = [];
  const existingTypes = getExistingSchemaTypes(doc);
  const schemas = [];
  if (config.injectWebsite !== false && !existingTypes.has("WebSite")) {
    const h1Text = doc.querySelector("h1")?.textContent?.trim() ?? "";
    const metaDesc = doc.querySelector('meta[name="description"]')?.content ?? "";
    const speakableCssSelectors = ["h1", "[data-speakable]", ".hero-title", "#faq"].filter(
      (sel) => !!doc.querySelector(sel)
    );
    const websiteSchema = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: config.siteName,
      url: config.siteUrl,
      description: config.siteDescription ?? metaDesc,
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${config.siteUrl}/?s={search_term_string}` },
        "query-input": "required name=search_term_string"
      }
    };
    if (speakableCssSelectors.length > 0) {
      websiteSchema.speakable = {
        "@type": "SpeakableSpecification",
        cssSelector: speakableCssSelectors
      };
    }
    schemas.push(websiteSchema);
    injected.push("WebSite");
  }
  if (config.injectOrganization !== false && !existingTypes.has("Organization") && !existingTypes.has("LocalBusiness")) {
    const org = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: config.siteName,
      url: config.siteUrl,
      description: config.siteDescription ?? ""
    };
    if (config.orgEmail) org.email = config.orgEmail;
    if (config.orgPhone) org.telephone = config.orgPhone;
    if (config.orgAddress) org.address = { "@type": "PostalAddress", addressCountry: "PL", streetAddress: config.orgAddress };
    const logoEl = doc.querySelector('img[class*="logo"], img[alt*="logo"], img[alt*="Logo"], header img');
    if (logoEl?.src) org.logo = logoEl.src;
    const socialLinks = extractSocialLinks(doc);
    if (socialLinks.length > 0) org.sameAs = socialLinks;
    schemas.push(org);
    injected.push("Organization");
  }
  if (config.injectBreadcrumbs !== false && !existingTypes.has("BreadcrumbList")) {
    const breadcrumbs = extractBreadcrumbs(doc, config.siteUrl);
    if (breadcrumbs.length > 1) {
      schemas.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs.map((b, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: b.name,
          item: b.url
        }))
      });
      injected.push("BreadcrumbList");
    }
  }
  if (config.injectFaq !== false && !existingTypes.has("FAQPage")) {
    const qaPairs = extractQAPairs(doc);
    if (qaPairs.length >= 2) {
      schemas.push({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: qaPairs.map((qa) => ({
          "@type": "Question",
          name: qa.question,
          acceptedAnswer: { "@type": "Answer", text: qa.answer }
        }))
      });
      injected.push(`FAQPage (${qaPairs.length} Q&A)`);
    }
  }
  if (config.injectArticle !== false && !existingTypes.has("Article") && !existingTypes.has("BlogPosting")) {
    const article = doc.querySelector("article");
    const timeEl = doc.querySelector("time[datetime]");
    const h1 = doc.querySelector("h1");
    const headline = h1?.textContent?.trim() ?? "";
    if (article && headline) {
      const metaDesc = doc.querySelector('meta[name="description"]')?.content;
      const ogImage = doc.querySelector('meta[property="og:image"]')?.content;
      const publishedMeta = doc.querySelector('meta[property="article:published_time"]')?.content;
      const ogTitle = doc.querySelector('meta[property="og:title"]')?.content;
      const canonicalUrl = doc.querySelector('link[rel="canonical"]')?.href ?? doc.querySelector('meta[property="og:url"]')?.content ?? config.siteUrl;
      const schema = {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: ogTitle ?? headline,
        url: canonicalUrl,
        description: metaDesc ?? config.siteDescription ?? "",
        publisher: { "@type": "Organization", name: config.siteName, url: config.siteUrl },
        author: { "@type": "Organization", name: config.siteName }
      };
      const dateStr = publishedMeta ?? timeEl?.getAttribute("datetime") ?? null;
      if (dateStr) {
        schema.datePublished = dateStr;
        schema.dateModified = dateStr;
      }
      if (ogImage) {
        schema.image = { "@type": "ImageObject", url: ogImage };
      }
      schemas.push(schema);
      injected.push("Article");
    }
  }
  if (schemas.length > 0) {
    const head = doc.head ?? doc.querySelector("head");
    if (head) {
      for (const schema of schemas) {
        const script = doc.createElement("script");
        script.type = "application/ld+json";
        script.textContent = JSON.stringify(schema, null, 2);
        head.appendChild(script);
      }
    }
  }
  return { html: dom.serialize(), injected };
}
function getExistingSchemaTypes(doc) {
  const types = /* @__PURE__ */ new Set();
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const s of Array.from(scripts)) {
    try {
      const data = JSON.parse(s.textContent ?? "");
      const nodes = Array.isArray(data) ? data : [data];
      for (const node of nodes) {
        if (!node || typeof node !== "object") continue;
        if (node["@type"]) types.add(node["@type"]);
        if (Array.isArray(node["@graph"])) {
          for (const item of node["@graph"]) {
            if (item && item["@type"]) types.add(item["@type"]);
          }
        }
      }
    } catch {
    }
  }
  return types;
}
function extractSocialLinks(doc) {
  const socialDomains = ["facebook.com", "instagram.com", "twitter.com", "x.com", "linkedin.com", "tiktok.com", "youtube.com", "pinterest.com"];
  const links = doc.querySelectorAll("a[href]");
  return Array.from(links).map((a) => a.href).filter((href) => socialDomains.some((d) => href.includes(d))).filter((href, i, arr) => arr.indexOf(href) === i).slice(0, 8);
}
function extractBreadcrumbs(doc, siteUrl) {
  const breadcrumbEl = doc.querySelector('nav[aria-label*="breadcrumb" i], ol.breadcrumb, [itemtype*="BreadcrumbList"]');
  if (breadcrumbEl) {
    const items = breadcrumbEl.querySelectorAll('li, [itemprop="itemListElement"]');
    const result = [];
    for (const item of Array.from(items)) {
      const link = item.querySelector("a[href]");
      const name = link?.textContent?.trim() ?? item.textContent?.trim() ?? "";
      const url = link?.href ?? siteUrl;
      if (name) result.push({ name, url });
    }
    if (result.length > 1) return result;
  }
  return [];
}
function extractQAPairs(doc) {
  const pairs = [];
  const details = doc.querySelectorAll("details");
  for (const detail of Array.from(details)) {
    const summary = detail.querySelector("summary");
    if (!summary) continue;
    const question = summary.textContent?.trim() ?? "";
    const answer = Array.from(detail.childNodes).filter((n) => n !== summary).map((n) => n.textContent?.trim()).filter(Boolean).join(" ").slice(0, 500);
    if (question && answer) pairs.push({ question, answer });
  }
  const dts = doc.querySelectorAll("dt");
  for (const dt of Array.from(dts)) {
    const dd = dt.nextElementSibling;
    if (dd?.tagName.toLowerCase() !== "dd") continue;
    const question = dt.textContent?.trim() ?? "";
    const answer = dd.textContent?.trim().slice(0, 500) ?? "";
    if (question && answer) pairs.push({ question, answer });
  }
  const faqSection = doc.querySelector('[id*="faq" i], [class*="faq" i], section[aria-label*="FAQ" i]');
  if (faqSection) {
    const headings = faqSection.querySelectorAll("h2, h3, h4, strong");
    for (const h of Array.from(headings)) {
      const question = h.textContent?.trim() ?? "";
      if (!question.includes("?") && question.length < 10) continue;
      const answer = h.nextElementSibling?.textContent?.trim().slice(0, 500) ?? "";
      if (question && answer) pairs.push({ question, answer });
    }
  }
  if (pairs.length < 2) {
    const headings = doc.querySelectorAll("h2, h3");
    for (const h of Array.from(headings)) {
      const text = h.textContent?.trim() ?? "";
      if (!text.endsWith("?") || text.length < 10) continue;
      const next = h.nextElementSibling;
      if (!next) continue;
      const answer = next.textContent?.trim().slice(0, 500) ?? "";
      if (answer.length > 20) pairs.push({ question: text, answer });
    }
  }
  const seen = /* @__PURE__ */ new Set();
  return pairs.filter((p) => {
    if (seen.has(p.question)) return false;
    seen.add(p.question);
    return true;
  }).slice(0, 20);
}
var init_json_ld = __esm({
  "src/enhancer/json-ld.ts"() {
    "use strict";
  }
});

// src/cli/install.ts
var install_exports = {};
__export(install_exports, {
  install: () => install
});
import { existsSync as existsSync2, readFileSync as readFileSync3, writeFileSync, mkdirSync } from "fs";
import { join as join3, relative as nodeRelative } from "path";
function log(msg, verbose = false, isVerbose = false) {
  if (isVerbose && !verbose) return;
  process.stdout.write(msg + "\n");
}
async function install(options) {
  const {
    dir,
    siteUrl,
    siteName,
    siteDescription,
    lang = "pl",
    transformHtml = true,
    injectJsonLd: doInjectJsonLd = true,
    patchRobots: doPatchRobots = true,
    generateSitemap: doGenerateSitemap = true,
    verbose = false
  } = options;
  const result = {
    generated: [],
    transformed: 0,
    skipped: [],
    errors: [],
    auditScoreBefore: 0,
    auditScoreAfter: 0
  };
  const base = siteUrl.replace(/\/$/, "");
  log(`
\u{1F916} ai-layer install - ${siteName}`);
  log(`   Directory: ${dir}`);
  log(`   URL: ${siteUrl}
`);
  const indexHtml = findIndexHtml(dir);
  if (indexHtml) {
    try {
      const html = readFileSync3(indexHtml, "utf-8");
      const audit = auditHtml(html, siteUrl);
      result.auditScoreBefore = audit.score;
      log(`   Baseline AI score: ${audit.score}/100`);
    } catch {
    }
  }
  const sitemapPath = join3(dir, "sitemap.xml");
  if (!existsSync2(sitemapPath) && doGenerateSitemap) {
    log("  Generating sitemap.xml\u2026");
    const entries = scanHtmlDir(dir, siteUrl);
    const xml = generateSitemapXml(entries);
    writeFileSync(sitemapPath, xml, "utf-8");
    result.generated.push("sitemap.xml");
    log(`  \u2713 sitemap.xml (${entries.length} URLs)`);
  } else if (existsSync2(sitemapPath)) {
    log("  \u2713 sitemap.xml (exists)", verbose, true);
    result.skipped.push("sitemap.xml (already exists)");
  }
  const llmsPath = join3(dir, "llms.txt");
  if (!existsSync2(llmsPath)) {
    log("  Generating llms.txt\u2026");
    try {
      if (options.sitemapUrl) {
        const { llmsTxt, llmsFullTxt, entries } = await generateLlmsTxt({
          sitemapUrl: options.sitemapUrl,
          title: siteName,
          description: siteDescription
        });
        writeFileSync(llmsPath, llmsTxt, "utf-8");
        writeFileSync(join3(dir, "llms-full.txt"), llmsFullTxt, "utf-8");
        result.generated.push("llms.txt", "llms-full.txt");
        log(`  \u2713 llms.txt + llms-full.txt (${entries.length} pages)`);
      } else {
        const pages = scanHtmlDir(dir, siteUrl).map((e) => ({
          url: e.url,
          title: extractTitleFromHtml(dir, e.url, siteUrl),
          description: ""
        }));
        const txt = generateLlmsTxtFromPages(pages, { title: siteName, description: siteDescription });
        writeFileSync(llmsPath, txt, "utf-8");
        result.generated.push("llms.txt");
        log(`  \u2713 llms.txt (${pages.length} pages from HTML scan)`);
      }
    } catch (err2) {
      result.errors.push(`llms.txt: ${err2}`);
      log(`  \u2717 llms.txt failed: ${err2}`);
    }
  } else {
    log("  \u2713 llms.txt (exists)", verbose, true);
    result.skipped.push("llms.txt (already exists)");
  }
  const wellKnownDir = join3(dir, ".well-known");
  const agentCardPath = join3(wellKnownDir, "agent-card.json");
  mkdirSync(wellKnownDir, { recursive: true });
  if (!existsSync2(agentCardPath)) {
    log("  Generating .well-known/agent-card.json\u2026");
    const card = generateAgentCard({ siteName, siteDescription, siteUrl });
    writeFileSync(agentCardPath, agentCardToJson(card), "utf-8");
    result.generated.push(".well-known/agent-card.json");
    log("  \u2713 .well-known/agent-card.json");
  } else {
    result.skipped.push("agent-card.json (already exists)");
  }
  if (doPatchRobots) {
    const robotsPath = join3(dir, "robots.txt");
    if (existsSync2(robotsPath)) {
      const existing = readFileSync3(robotsPath, "utf-8");
      const { content, patched } = patchRobotsTxt(existing, siteUrl);
      if (patched) {
        writeFileSync(robotsPath, content, "utf-8");
        result.generated.push("robots.txt (patched)");
        log("  \u2713 robots.txt - patched with AI crawler directives");
      } else {
        log("  \u2713 robots.txt (AI bots already present)", verbose, true);
        result.skipped.push("robots.txt (already has AI bots)");
      }
    } else {
      writeFileSync(robotsPath, generateDefaultRobotsTxt(siteUrl), "utf-8");
      result.generated.push("robots.txt (generated)");
      log("  \u2713 robots.txt - generated with AI crawler directives");
    }
  }
  const vercelJsonPath = join3(dir, "vercel.json");
  if (existsSync2(vercelJsonPath)) {
    try {
      const vercelCfg = JSON.parse(readFileSync3(vercelJsonPath, "utf-8"));
      const headers = vercelCfg.headers ?? [];
      const hasAgentCard = headers.some((h) => h.source?.includes("agent-card"));
      if (!hasAgentCard) {
        headers.unshift({
          source: "/.well-known/agent-card.json",
          headers: [
            { key: "Content-Type", value: "application/json; charset=utf-8" },
            { key: "Access-Control-Allow-Origin", value: "*" },
            { key: "Cache-Control", value: "public, max-age=3600, s-maxage=86400" }
          ]
        });
        vercelCfg.headers = headers;
        writeFileSync(vercelJsonPath, JSON.stringify(vercelCfg, null, 4) + "\n", "utf-8");
        result.generated.push("vercel.json (patched)");
        log("  \u2713 vercel.json - added agent-card.json CORS headers");
      }
    } catch (err2) {
      log(`  \u26A0 Could not patch vercel.json: ${err2}`);
    }
  }
  if (transformHtml || doInjectJsonLd) {
    const htmlFiles = scanHtmlDir(dir, siteUrl).map((e) => {
      const path = urlToFilePath(dir, e.url, siteUrl);
      return path;
    }).filter(Boolean);
    log(`
  Transforming ${htmlFiles.length} HTML file(s)\u2026`);
    for (const filePath of htmlFiles) {
      try {
        let html = readFileSync3(filePath, "utf-8");
        const fileUrl = filePathToUrl(filePath, dir, siteUrl);
        let changed = false;
        if (transformHtml) {
          const enhanced = enhanceHtml(html, { lang });
          if (!enhanced.unchanged) {
            html = enhanced.html;
            changed = true;
            log(`    \u21B3 Enhanced ${relative2(dir, filePath)}: ${enhanced.changes.join(", ")}`, verbose, true);
          }
        }
        if (doInjectJsonLd) {
          const { html: injectedHtml, injected } = injectJsonLd(html, {
            siteUrl: fileUrl,
            siteName,
            siteDescription,
            orgEmail: options.orgEmail,
            orgPhone: options.orgPhone
          });
          if (injected.length > 0) {
            html = injectedHtml;
            changed = true;
            log(`    \u21B3 JSON-LD in ${relative2(dir, filePath)}: ${injected.join(", ")}`, verbose, true);
          }
        }
        if (changed) {
          writeFileSync(filePath, html, "utf-8");
          result.transformed++;
        }
      } catch (err2) {
        result.errors.push(`${filePath}: ${err2}`);
        log(`  \u2717 Failed to transform ${filePath}: ${err2}`);
      }
    }
    log(`  \u2713 Transformed ${result.transformed} HTML file(s)`);
  }
  const configPath = join3(dir === "." ? process.cwd() : dir, "ai-layer.config.json");
  if (!existsSync2(configPath)) {
    const cfg = {
      siteUrl,
      siteName,
      siteDescription,
      lang,
      sitemapUrl: options.sitemapUrl ?? `${base}/sitemap.xml`
    };
    writeFileSync(configPath, JSON.stringify(cfg, null, 2) + "\n", "utf-8");
    result.generated.push("ai-layer.config.json");
  }
  if (indexHtml && (transformHtml || doInjectJsonLd)) {
    try {
      const html = readFileSync3(indexHtml, "utf-8");
      const audit = auditHtml(html, siteUrl);
      result.auditScoreAfter = audit.score;
    } catch {
    }
  }
  log("\n\u{1F4CA} Summary:");
  log(`   Generated: ${result.generated.length} files`);
  log(`   Transformed: ${result.transformed} HTML files`);
  if (result.skipped.length > 0) log(`   Skipped: ${result.skipped.join(", ")}`);
  if (result.errors.length > 0) log(`   Errors: ${result.errors.length}`);
  if (result.auditScoreBefore > 0) {
    log(`   AI Score: ${result.auditScoreBefore}/100 \u2192 ${result.auditScoreAfter}/100 \u2728`);
  }
  try {
    const changes = [];
    if (result.auditScoreBefore > 0) {
      const d = result.auditScoreAfter - result.auditScoreBefore;
      changes.push(`AI readiness score: ${result.auditScoreBefore}/100 -> ${result.auditScoreAfter}/100 (${d >= 0 ? "+" : ""}${d}).`);
    }
    if (result.transformed > 0) changes.push(`Cleaned the HTML structure and embedded Schema.org JSON-LD in ${result.transformed} page(s) so AI crawlers can parse and cite the content.`);
    for (const g of result.generated) {
      const base2 = g.split(/[\\/]/).pop() || g;
      if (base2 === "sitemap.xml") changes.push("Added sitemap.xml so AI crawlers can discover every page.");
      else if (base2 === "robots.txt") changes.push("Patched robots.txt with explicit AI-crawler directives.");
      else if (base2 === "agent-card.json") changes.push("Published agent-card.json (A2A) describing what the site can do for autonomous agents.");
      else if (base2 === "llms.txt" || base2 === "llms-full.txt") changes.push("Generated llms.txt for developer agents (Cursor, Claude Code); note: AI search crawlers largely ignore it.");
    }
    if (changes.length) {
      const md = [
        "# What changed (ai-layer)",
        "",
        "Plain-language summary you can forward to your developer.",
        "",
        ...changes.map((c) => `- ${c}`),
        "",
        "Every change is additive and reversible. Re-run `ai-layer audit` to confirm the new score.",
        ""
      ].join("\n");
      const changesPath = join3(dir, "CHANGES.md");
      writeFileSync(changesPath, md, "utf-8");
      result.generated.push(changesPath);
      log(`   Wrote ${changesPath} (forward this to the client's dev)`);
    }
  } catch {
  }
  log("\n\u2705 ai-layer install complete\n");
  return result;
}
function findIndexHtml(dir) {
  const candidates = ["index.html", "public/index.html", "dist/index.html", "out/index.html"];
  for (const c of candidates) {
    const p = join3(dir, c);
    if (existsSync2(p)) return p;
  }
  return null;
}
function extractTitleFromHtml(dir, url, siteUrl) {
  const filePath = urlToFilePath(dir, url, siteUrl);
  if (!filePath || !existsSync2(filePath)) return url;
  try {
    const html = readFileSync3(filePath, "utf-8");
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match?.[1]?.trim() ?? url;
  } catch {
    return url;
  }
}
function urlToFilePath(dir, url, siteUrl) {
  try {
    const base = new URL(siteUrl);
    const target = new URL(url);
    const path = target.pathname.replace(base.pathname.replace(/\/$/, ""), "");
    const htmlPath = path === "/" || path === "" ? "index.html" : path.replace(/^\//, "") + ".html";
    const full = join3(dir, htmlPath);
    return existsSync2(full) ? full : null;
  } catch {
    return null;
  }
}
function filePathToUrl(filePath, dir, siteUrl) {
  const rel = relative2(dir, filePath).replace(/\\/g, "/");
  const path = "/" + rel.replace(/\.html$/, "").replace(/\/index$/, "");
  return siteUrl.replace(/\/$/, "") + (path === "/index" ? "/" : path);
}
function relative2(from, to) {
  return nodeRelative(from, to);
}
var init_install = __esm({
  "src/cli/install.ts"() {
    "use strict";
    init_llms_txt();
    init_agent_card();
    init_sitemap();
    init_html_enhancer();
    init_json_ld();
    init_audit();
  }
});

// src/clean/readability.ts
import { JSDOM as JSDOM4 } from "jsdom";
import { Readability } from "@mozilla/readability";
import TurndownService from "turndown";
function cleanHtmlToMarkdown(html, url) {
  const dom = new JSDOM4(html, { url });
  const doc = dom.window.document;
  const jsonLd = extractJsonLd(doc);
  const metaDate = doc.querySelector('meta[property="article:published_time"]')?.content ?? (typeof jsonLd?.datePublished === "string" ? jsonLd.datePublished : null);
  const reader = new Readability(doc, {
    charThreshold: 20,
    keepClasses: false
  });
  const article = reader.parse();
  if (!article) {
    const bodyText = dom.window.document.body?.textContent?.trim() ?? "";
    return {
      title: doc.title ?? "",
      markdown: bodyText,
      excerpt: bodyText.slice(0, 200),
      url,
      byline: null,
      publishedTime: null,
      siteName: null,
      lang: null,
      wordCount: bodyText.split(/\s+/).filter(Boolean).length
    };
  }
  const markdown = td.turndown(article.content ?? "");
  const wordCount = markdown.split(/\s+/).filter(Boolean).length;
  return {
    title: article.title ?? "",
    markdown,
    excerpt: article.excerpt ?? markdown.slice(0, 200),
    url,
    byline: typeof article.byline === "string" ? article.byline : null,
    publishedTime: metaDate,
    siteName: typeof article.siteName === "string" ? article.siteName : null,
    lang: typeof article.lang === "string" ? article.lang : null,
    wordCount
  };
}
function formatCleanPage(page) {
  const meta = [];
  if (page.publishedTime) meta.push(`Date: ${page.publishedTime}`);
  if (page.byline) meta.push(`Author: ${page.byline}`);
  if (page.siteName) meta.push(`Site: ${page.siteName}`);
  const header = [
    `# ${page.title}`,
    `URL: ${page.url}`,
    ...meta,
    "",
    ""
  ].join("\n");
  return header + page.markdown;
}
function extractJsonLd(doc) {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of Array.from(scripts)) {
    try {
      const data = JSON.parse(script.textContent ?? "");
      if (data && typeof data === "object") return data;
    } catch {
    }
  }
  return null;
}
async function fetchAndClean(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "ai-layer/0.1 (AI-friendly content extractor)",
      "Accept": "text/html,application/xhtml+xml"
    }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const html = await res.text();
  return cleanHtmlToMarkdown(html, url);
}
var td;
var init_readability = __esm({
  "src/clean/readability.ts"() {
    "use strict";
    td = new TurndownService({
      headingStyle: "atx",
      codeBlockStyle: "fenced",
      bulletListMarker: "-"
    });
    td.addRule("tables", {
      filter: ["table"],
      replacement: (_content, node) => {
        const el = node;
        const rows = Array.from(el.querySelectorAll("tr"));
        if (rows.length === 0) return "";
        const lines = rows.map((row) => {
          const cells = Array.from(row.querySelectorAll("th, td"));
          return "| " + cells.map((c) => c.textContent?.trim().replace(/\n/g, " ") ?? "").join(" | ") + " |";
        });
        if (lines.length > 1) {
          const cols = rows[0].querySelectorAll("th, td").length;
          lines.splice(1, 0, "|" + " --- |".repeat(cols));
        }
        return "\n\n" + lines.join("\n") + "\n\n";
      }
    });
  }
});

// src/mcp/server.ts
var server_exports = {};
__export(server_exports, {
  createAILayerMCPServer: () => createAILayerMCPServer,
  runMCPStdio: () => runMCPStdio
});
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
function createAILayerMCPServer(config) {
  const server = new McpServer({
    name: `${config.siteName} AI Layer`,
    version: "0.1.0"
  });
  server.tool(
    "get_page",
    "Get clean Markdown content of a page from this website",
    {
      url: z.string().url().describe("Full URL of the page to retrieve")
    },
    async ({ url }) => {
      const baseUrl = new URL(config.siteUrl);
      let targetUrl;
      try {
        targetUrl = new URL(url);
      } catch {
        return { isError: true, content: [{ type: "text", text: "Error: invalid URL" }] };
      }
      const sameOrigin = targetUrl.protocol === baseUrl.protocol && targetUrl.host === baseUrl.host;
      if (!/^https?:$/.test(targetUrl.protocol) || !sameOrigin) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error: URL must be on ${baseUrl.origin}` }]
        };
      }
      try {
        const page = await fetchAndClean(url);
        return {
          content: [{ type: "text", text: formatCleanPage(page) }]
        };
      } catch (err2) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error fetching page: ${err2}` }]
        };
      }
    }
  );
  server.tool(
    "search_content",
    "Search for content across this website",
    {
      query: z.string().min(2).describe("Search query"),
      limit: z.number().int().min(1).max(20).default(5).describe("Max results to return")
    },
    async ({ query, limit }) => {
      try {
        const llmsUrl = config.siteUrl.replace(/\/$/, "") + "/llms.txt";
        const res = await fetch(llmsUrl);
        if (!res.ok) throw new Error("llms.txt not found");
        const text = await res.text();
        const linkRegex = /\[([^\]]+)\]\(([^)]+)\)([^\n]*)/g;
        const results = [];
        let match;
        const queryLower = query.toLowerCase();
        const terms = queryLower.split(/\s+/).filter(Boolean);
        while ((match = linkRegex.exec(text)) !== null) {
          const [, title, url, desc] = match;
          const combined = `${title} ${url} ${desc}`.toLowerCase();
          const score = terms.filter((t) => combined.includes(t)).length;
          if (score > 0) {
            results.push({ title, url, description: desc.replace(/^: /, "").trim() });
          }
        }
        const sorted = results.sort((a, b) => {
          const scoreA = terms.filter((t) => `${a.title} ${a.description}`.toLowerCase().includes(t)).length;
          const scoreB = terms.filter((t) => `${b.title} ${b.description}`.toLowerCase().includes(t)).length;
          return scoreB - scoreA;
        }).slice(0, limit);
        if (sorted.length === 0) {
          return {
            content: [{ type: "text", text: `No results found for: "${query}"` }]
          };
        }
        const output = sorted.map((r, i) => `${i + 1}. [${r.title}](${r.url})${r.description ? "\n   " + r.description : ""}`).join("\n\n");
        return {
          content: [{ type: "text", text: `Search results for "${query}":

${output}` }]
        };
      } catch (err2) {
        return {
          isError: true,
          content: [{ type: "text", text: `Search error: ${err2}` }]
        };
      }
    }
  );
  server.tool(
    "list_pages",
    "Get a structured list of all pages on this website",
    {
      section: z.string().optional().describe("Filter by section (optional)")
    },
    async ({ section }) => {
      try {
        const llmsUrl = config.siteUrl.replace(/\/$/, "") + "/llms.txt";
        const res = await fetch(llmsUrl);
        if (!res.ok) throw new Error("llms.txt not available");
        const text = await res.text();
        let content = text;
        if (section) {
          const lines = text.split("\n");
          const start = lines.findIndex((l) => l.toLowerCase().includes("## " + section.toLowerCase()));
          if (start !== -1) {
            const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
            content = lines.slice(start, end === -1 ? void 0 : end).join("\n");
          }
        }
        return {
          content: [{ type: "text", text: content }]
        };
      } catch (err2) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error: ${err2}` }]
        };
      }
    }
  );
  server.resource(
    "site_info",
    `info://${new URL(config.siteUrl).hostname}/about`,
    async () => ({
      contents: [{
        uri: `info://${new URL(config.siteUrl).hostname}/about`,
        text: `# ${config.siteName}

${config.siteDescription}

URL: ${config.siteUrl}`,
        mimeType: "text/markdown"
      }]
    })
  );
  return server;
}
async function runMCPStdio(config) {
  const server = createAILayerMCPServer(config);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
var init_server = __esm({
  "src/mcp/server.ts"() {
    "use strict";
    init_readability();
  }
});

// src/cli/index.ts
import { readFileSync as readFileSync4, writeFileSync as writeFileSync2, mkdirSync as mkdirSync2, existsSync as existsSync3 } from "fs";
import { resolve as resolve3, dirname } from "path";
import { fileURLToPath } from "url";
var __dirname = dirname(fileURLToPath(import.meta.url));
var args = process.argv.slice(2);
var command = args[0];
function flag(name) {
  const arg = args.find((a) => a.startsWith(`--${name}=`) || a === `--${name}`);
  if (!arg) return null;
  if (arg.includes("=")) return arg.split("=").slice(1).join("=");
  const next = args[args.indexOf(arg) + 1];
  return next?.startsWith("--") ? null : next ?? null;
}
function log2(msg) {
  process.stdout.write(msg + "\n");
}
function err(msg) {
  process.stderr.write("\u2717 " + msg + "\n");
}
async function loadConfig() {
  const configPath = resolve3(process.cwd(), "ai-layer.config.json");
  if (existsSync3(configPath)) {
    return JSON.parse(readFileSync4(configPath, "utf-8"));
  }
  return {};
}
async function cmdGenerate() {
  const { generateLlmsTxt: generateLlmsTxt2, generateLlmsTxtFromPages: generateLlmsTxtFromPages2 } = await Promise.resolve().then(() => (init_llms_txt(), llms_txt_exports));
  const { generateAgentCard: generateAgentCard2, agentCardToJson: agentCardToJson2 } = await Promise.resolve().then(() => (init_agent_card(), agent_card_exports));
  const { robotsTxtDirectives: robotsTxtDirectives2 } = await Promise.resolve().then(() => (init_ai_agents(), ai_agents_exports));
  const cfg = await loadConfig();
  const sitemapUrl = flag("sitemap") ?? cfg["sitemapUrl"] ?? null;
  const url = flag("url") ?? cfg["siteUrl"];
  const title = flag("title") ?? cfg["siteName"] ?? "My Site";
  const description = flag("description") ?? cfg["siteDescription"] ?? "";
  const outDir = flag("out") ?? ".";
  if (!url) {
    err("--url is required (e.g. --url=https://example.com)");
    process.exit(1);
  }
  log2(`
Generating AI layer files for: ${url}
`);
  let llmsTxt;
  if (sitemapUrl) {
    log2("  Fetching sitemap\u2026");
    const result = await generateLlmsTxt2({ sitemapUrl, title, description });
    llmsTxt = result.llmsTxt;
    if (args.includes("--full")) {
      const { gate: gate2 } = await Promise.resolve().then(() => (init_license(), license_exports));
      const g = gate2("generate:full");
      if (g.allowed) {
        writeFileSync2(resolve3(outDir, "llms-full.txt"), result.llmsFullTxt, "utf-8");
        log2(`  \u2713 llms-full.txt (${result.entries.length} pages)`);
      } else {
        log2(`  \u293F llms-full.txt skipped - --full requires ai-layer Pro (current tier: ${g.current}). Run: ai-layer license`);
      }
    }
  } else {
    llmsTxt = `# ${title}

> ${description}

## Pages
- [Home](${url}/): ${description}
`;
    log2("  \u2139 No --sitemap provided - generating minimal llms.txt");
  }
  writeFileSync2(resolve3(outDir, "llms.txt"), llmsTxt, "utf-8");
  log2("  \u2713 llms.txt");
  const wellKnownDir = resolve3(outDir, ".well-known");
  mkdirSync2(wellKnownDir, { recursive: true });
  const card = generateAgentCard2({ siteName: title, siteDescription: description, siteUrl: url });
  writeFileSync2(resolve3(wellKnownDir, "agent-card.json"), agentCardToJson2(card), "utf-8");
  log2("  \u2713 .well-known/agent-card.json");
  const robotsSnippet = robotsTxtDirectives2();
  writeFileSync2(resolve3(outDir, "robots-ai-snippet.txt"), robotsSnippet, "utf-8");
  log2("  \u2713 robots-ai-snippet.txt (merge into your robots.txt)");
  log2(`
\u2705 Done. Add these files to your project root and deploy.
`);
}
async function cmdAudit() {
  const { auditHtml: auditHtml2, formatAuditReport: formatAuditReport2 } = await Promise.resolve().then(() => (init_audit(), audit_exports));
  const url = args[1] ?? flag("url");
  if (!url) {
    err("Usage: ai-layer audit <url>");
    process.exit(1);
  }
  const jsonMode = args.includes("--json");
  if (!jsonMode) log2(`
Auditing: ${url}
`);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "ai-layer/0.2 auditor" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const result = auditHtml2(html, url);
    if (args.includes("--json")) {
      const { gate: gate2 } = await Promise.resolve().then(() => (init_license(), license_exports));
      const g = gate2("audit:json");
      if (!g.allowed) {
        err(`audit --json requires ai-layer Pro (current tier: ${g.current}). Run: ai-layer license`);
        process.exit(1);
      }
      log2(JSON.stringify(result, null, 2));
      return;
    }
    log2(formatAuditReport2(result));
    process.stdout.write("\nChecking AI files\u2026\n");
    const checks = ["/llms.txt", "/.well-known/agent-card.json", "/robots.txt"];
    const base = new URL(url).origin;
    for (const path of checks) {
      try {
        const r = await fetch(base + path, { headers: { "User-Agent": "ai-layer/0.1" } });
        log2(`  ${r.ok ? "\u2713" : "\u2717"} ${base + path} - HTTP ${r.status}`);
      } catch {
        log2(`  \u2717 ${base + path} - unreachable`);
      }
    }
  } catch (e) {
    err(`Failed to audit: ${e}`);
    process.exit(1);
  }
}
async function cmdInstall() {
  const { install: install2 } = await Promise.resolve().then(() => (init_install(), install_exports));
  const cfg = await loadConfig();
  const dir = flag("dir") ?? ".";
  const url = flag("url") ?? cfg["siteUrl"];
  const title = flag("title") ?? cfg["siteName"] ?? "";
  const description = flag("description") ?? cfg["siteDescription"] ?? "";
  if (!url || !title) {
    err("Usage: ai-layer install --url=<url> --title=<name> [--description=<text>] [--dir=<path>] [--sitemap=<url>]");
    err("  --url       Site URL (required)");
    err("  --title     Site name (required)");
    err("  --description  One-sentence site description");
    err("  --dir       Directory to scan (default: .)");
    err("  --sitemap   Sitemap URL for llms.txt generation");
    err("  --org-email Contact email (optional, for JSON-LD)");
    err("  --org-phone Contact phone (optional, for JSON-LD)");
    err("  --no-html   Skip HTML transformation");
    err("  --no-jsonld Skip JSON-LD injection");
    err("  --no-robots Skip robots.txt patching");
    err("  --no-sitemap Skip sitemap.xml generation");
    err("  --lang      HTML lang attribute (default: pl)");
    process.exit(1);
  }
  await install2({
    dir: resolve3(dir),
    siteUrl: url,
    siteName: title,
    siteDescription: description,
    sitemapUrl: flag("sitemap") ?? cfg["sitemapUrl"],
    orgEmail: flag("org-email") ?? void 0,
    orgPhone: flag("org-phone") ?? void 0,
    lang: flag("lang") ?? "pl",
    transformHtml: !args.includes("--no-html"),
    injectJsonLd: !args.includes("--no-jsonld"),
    patchRobots: !args.includes("--no-robots"),
    generateSitemap: !args.includes("--no-sitemap"),
    verbose: args.includes("--verbose") || args.includes("-v")
  });
}
async function cmdTransform() {
  const { enhanceHtml: enhanceHtml2 } = await Promise.resolve().then(() => (init_html_enhancer(), html_enhancer_exports));
  const { injectJsonLd: injectJsonLd2 } = await Promise.resolve().then(() => (init_json_ld(), json_ld_exports));
  const { scanHtmlDir: scanHtmlDir2 } = await Promise.resolve().then(() => (init_sitemap(), sitemap_exports));
  const { readFileSync: rfs, writeFileSync: wfs } = await import("fs");
  const { relative: rel } = await import("path");
  const cfg = await loadConfig();
  const dir = resolve3(flag("dir") ?? ".");
  const url = flag("url") ?? cfg["siteUrl"];
  const title = flag("title") ?? cfg["siteName"] ?? "My Site";
  const description = flag("description") ?? cfg["siteDescription"] ?? "";
  const lang = flag("lang") ?? "pl";
  const noEnhance = args.includes("--no-enhance");
  const noJsonLd = args.includes("--no-jsonld");
  if (!url) {
    err("--url is required");
    process.exit(1);
  }
  const entries = scanHtmlDir2(dir, url);
  log2(`
Transforming ${entries.length} HTML files in ${dir}\u2026
`);
  let count = 0;
  for (const entry of entries) {
    const path = entry.url.replace(url.replace(/\/$/, ""), "");
    const htmlPath = path === "/" || path === "" ? "index.html" : path.replace(/^\//, "") + ".html";
    const { join: j } = await import("path");
    const { existsSync: ex } = await import("fs");
    const filePath = j(dir, htmlPath);
    if (!ex(filePath)) continue;
    try {
      let html = rfs(filePath, "utf-8");
      let changed = false;
      const changes = [];
      if (!noEnhance) {
        const r = enhanceHtml2(html, { lang });
        if (!r.unchanged) {
          html = r.html;
          changed = true;
          changes.push(...r.changes);
        }
      }
      if (!noJsonLd) {
        const r = injectJsonLd2(html, { siteUrl: entry.url, siteName: title, siteDescription: description });
        if (r.injected.length > 0) {
          html = r.html;
          changed = true;
          changes.push(...r.injected.map((s) => `JSON-LD:${s}`));
        }
      }
      if (changed) {
        wfs(filePath, html, "utf-8");
        count++;
        log2(`  \u2713 ${rel(dir, filePath)}: ${changes.join(", ")}`);
      }
    } catch (e) {
      err(`Failed to transform ${filePath}: ${e}`);
    }
  }
  log2(`
\u2705 Transformed ${count}/${entries.length} HTML files
`);
}
async function cmdServe() {
  const { runMCPStdio: runMCPStdio2 } = await Promise.resolve().then(() => (init_server(), server_exports));
  const cfg = await loadConfig();
  const url = flag("url") ?? cfg["siteUrl"];
  const title = flag("title") ?? cfg["siteName"] ?? "My Site";
  const description = flag("description") ?? cfg["siteDescription"] ?? "";
  if (!url) {
    err("--url is required");
    process.exit(1);
  }
  log2(`Starting MCP stdio server for: ${url}`);
  log2("Connect with: npx @modelcontextprotocol/inspector\n");
  await runMCPStdio2({
    siteName: title,
    siteDescription: description,
    siteUrl: url
  });
}
async function cmdInit() {
  const configPath = resolve3(process.cwd(), "ai-layer.config.json");
  if (existsSync3(configPath)) {
    log2("ai-layer.config.json already exists.");
    return;
  }
  const { createInterface } = await import("readline");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((res) => rl.question(q, res));
  log2("\n\u{1F916} ai-layer setup\n");
  const siteUrl = await ask("Site URL (e.g. https://example.com): ");
  const siteName = await ask("Site name: ");
  const siteDescription = await ask("Site description (1 sentence for AI): ");
  const sitemapUrl = await ask(`Sitemap URL [${siteUrl}/sitemap.xml]: `) || `${siteUrl}/sitemap.xml`;
  rl.close();
  const config = { siteUrl, siteName, siteDescription, sitemapUrl };
  writeFileSync2(configPath, JSON.stringify(config, null, 2) + "\n", "utf-8");
  log2("\n\u2713 ai-layer.config.json created");
  log2("\nNext steps:");
  log2("  npx ai-layer generate    \u2190 generate llms.txt + agent-card.json");
  log2("  npx ai-layer audit " + siteUrl + "   \u2190 check AI-friendliness");
  log2("  npx ai-layer serve       \u2190 test MCP server\n");
}
async function cmdCi() {
  const { auditHtml: auditHtml2 } = await Promise.resolve().then(() => (init_audit(), audit_exports));
  const url = args[1] ?? flag("url");
  const min = Number(flag("min") ?? 80);
  if (!url) {
    err("Usage: ai-layer ci <url> [--min=80]");
    process.exit(1);
  }
  try {
    const res = await fetch(url, { headers: { "User-Agent": "ai-layer/0.2 ci" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = auditHtml2(await res.text(), url);
    const ok = result.score >= min;
    log2(`ai-layer ci: ${url} \u2192 ${result.score}/100 (threshold ${min}) - ${ok ? "PASS \u2713" : "FAIL \u2717"}`);
    if (!ok) {
      result.issues.filter((i) => i.severity === "error").forEach((i) => err(`[${i.code}] ${i.message}`));
      process.exit(1);
    }
  } catch (e) {
    err(`ci failed: ${e}`);
    process.exit(1);
  }
}
async function cmdLicense() {
  const { verifyLicense: verifyLicense2, resolveLicenseKey: resolveLicenseKey2 } = await Promise.resolve().then(() => (init_license(), license_exports));
  const sub = args[1];
  if (sub === "activate") {
    const key = args[2];
    if (!key) {
      err("Usage: ai-layer license activate <KEY>");
      process.exit(1);
    }
    const r2 = verifyLicense2(key);
    if (!r2.valid) {
      err(`Invalid license key: ${r2.reason}`);
      process.exit(1);
    }
    const { mkdirSync: mkdirSync3, writeFileSync: wfs } = await import("fs");
    const { homedir: homedir2 } = await import("os");
    const { join: join4 } = await import("path");
    const dir = join4(homedir2(), ".ai-layer");
    mkdirSync3(dir, { recursive: true });
    wfs(join4(dir, "license"), key.trim() + "\n", { mode: 384 });
    log2(`\u2713 Activated ${r2.tier} license for ${r2.payload?.email}`);
    return;
  }
  const r = verifyLicense2(resolveLicenseKey2());
  log2("\nai-layer license");
  log2(`  tier:    ${r.tier}${r.valid ? "" : " (no valid key - running free tier)"}`);
  if (r.payload?.email) log2(`  issued:  ${r.payload.email}`);
  if (r.payload?.exp) log2(`  expires: ${new Date(r.payload.exp * 1e3).toISOString().slice(0, 10)}`);
  log2("\n  Pro unlocks: generate --full, audit --json, framework presets, full JSON-LD suite");
  log2("  Upgrade:     https://ai-layer.dev/pro\n");
}
function cmdHelp() {
  log2(`
ai-layer - make any website AI-friendly

COMMANDS:
  install [options]              Full one-command AI-friendly setup (recommended)
  init                           Interactive setup \u2192 ai-layer.config.json
  generate [options]             Generate llms.txt, agent-card.json, robots snippet
  transform [options]            Transform HTML files in-place (semantic + JSON-LD)
  audit <url>                    Audit a website for AI-friendliness
  ci <url> [--min=80]            Audit and exit non-zero below threshold (CI gate)
  serve [options]                Start MCP stdio server (for testing)
  license [activate <KEY>]       Show tier or activate a Pro/Team key
  help                           Show this help

PRO (needs a license key - run: ai-layer license):
  generate --full                Also write llms-full.txt (deep, long-context)
  audit <url> --json             Machine-readable audit output for pipelines

OPTIONS (install/transform):
  --dir=<path>                   Directory to scan (default: .)
  --url=<url>                    Site URL (required)
  --title=<name>                 Site name (required)
  --description=<text>          Site description
  --sitemap=<url>                Sitemap URL (for llms.txt generation)
  --org-email=<email>            Contact email (for JSON-LD Organization)
  --org-phone=<phone>            Contact phone (for JSON-LD Organization)
  --lang=<code>                  HTML lang attribute (default: pl)
  --no-html                      Skip semantic HTML enhancement
  --no-jsonld                    Skip JSON-LD injection
  --no-robots                    Skip robots.txt patching
  --no-sitemap                   Skip sitemap.xml generation
  --verbose, -v                  Verbose output

OPTIONS (generate/serve):
  --url=<url>                    Site URL
  --sitemap=<url>                Sitemap URL (for llms.txt generation)
  --title=<name>                 Site name
  --description=<text>          Site description
  --out=<dir>                    Output directory (default: .)

EXAMPLES:
  npx ai-layer install --dir=./dist --url=https://example.com --title="My Site" --description="..."
  npx ai-layer init
  npx ai-layer generate --url=https://zaproszeniaonline.com --sitemap=https://zaproszeniaonline.com/sitemap.xml
  npx ai-layer transform --dir=./public --url=https://zaproszeniaonline.com --title="Zaproszenia Online"
  npx ai-layer audit https://zaproszeniaonline.com
  npx ai-layer serve --url=https://zaproszeniaonline.com
`);
}
switch (command) {
  case "install":
    await cmdInstall();
    break;
  case "transform":
    await cmdTransform();
    break;
  case "generate":
    await cmdGenerate();
    break;
  case "audit":
    await cmdAudit();
    break;
  case "ci":
    await cmdCi();
    break;
  case "serve":
    await cmdServe();
    break;
  case "init":
    await cmdInit();
    break;
  case "license":
    await cmdLicense();
    break;
  case "help":
  case "--help":
  case "-h":
  default:
    cmdHelp();
}
