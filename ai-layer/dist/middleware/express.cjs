// ai-layer — MIT License — make any website AI-friendly
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/middleware/express.ts
var express_exports = {};
__export(express_exports, {
  aiLayer: () => aiLayer
});
module.exports = __toCommonJS(express_exports);

// src/detector/ai-agents.ts
var AI_CRAWLERS = [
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
function detectAI(userAgent) {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  return AI_CRAWLERS.find((bot) => ua.includes(bot.userAgent.toLowerCase())) ?? null;
}
function isBrowsingBot(userAgent) {
  const info = detectAI(userAgent);
  return info?.type === "browsing" || info?.type === "search";
}

// src/clean/readability.ts
var import_jsdom = require("jsdom");
var import_readability = require("@mozilla/readability");
var import_turndown = __toESM(require("turndown"), 1);
var td = new import_turndown.default({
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
function cleanHtmlToMarkdown(html, url) {
  const dom = new import_jsdom.JSDOM(html, { url });
  const doc = dom.window.document;
  const jsonLd = extractJsonLd(doc);
  const metaDate = doc.querySelector('meta[property="article:published_time"]')?.content ?? (typeof jsonLd?.datePublished === "string" ? jsonLd.datePublished : null);
  const reader = new import_readability.Readability(doc, {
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

// src/generators/agent-card.ts
var DEFAULT_SKILLS = [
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

// src/middleware/edge.ts
async function handleAILayerRequest(request, config, fetchOrigin) {
  const url = new URL(request.url);
  const path = url.pathname;
  const ua = request.headers.get("user-agent") ?? "";
  if (path === "/llms.txt" && config.llmsTxtEnabled !== false) {
    const content = config.llmsTxtContent ?? generateDefaultLlmsTxt(config);
    return new Response(content, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-AI-Layer": "llms-txt"
      }
    });
  }
  if (path === "/.well-known/agent-card.json" && config.agentCardEnabled !== false) {
    const card = generateAgentCard({
      siteName: config.siteName,
      siteDescription: config.siteDescription,
      siteUrl: config.siteUrl,
      mcpEnabled: config.mcpEnabled !== false
    });
    return new Response(agentCardToJson(card), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600",
        "Access-Control-Allow-Origin": "*",
        "X-AI-Layer": "agent-card"
      }
    });
  }
  if (path === "/.well-known/mcp.json") {
    const base = config.siteUrl.replace(/\/$/, "");
    return new Response(JSON.stringify({
      mcpVersion: "2025-11-25",
      endpoints: { http: `${base}/mcp`, sse: `${base}/mcp` }
    }, null, 2), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
    });
  }
  if (path === "/mcp" && config.mcpEnabled !== false) {
    const base = config.siteUrl.replace(/\/$/, "");
    return new Response(JSON.stringify({
      jsonrpc: "2.0",
      error: {
        code: -32e3,
        message: "MCP HTTP transport requires a Node.js server. Run `npx ai-layer serve` or use ai-layer/express middleware.",
        data: { mcpServerUrl: `${base}/mcp`, hint: "add ai-layer/express to your Node.js backend" }
      }
    }), {
      status: 200,
      headers: { "Content-Type": "application/json", "X-AI-Layer": "mcp-discovery" }
    });
  }
  if (config.cleanForAI !== false && isBrowsingBot(ua)) {
    const originResponse = await fetchOrigin(request);
    if (originResponse.headers.get("content-type")?.includes("text/html")) {
      const html = await originResponse.text();
      try {
        const page = cleanHtmlToMarkdown(html, request.url);
        const markdown = formatCleanPage(page);
        return new Response(markdown, {
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            "X-AI-Layer": "clean-markdown",
            "X-AI-Layer-Words": String(page.wordCount),
            "Cache-Control": originResponse.headers.get("cache-control") ?? "public, max-age=300"
          }
        });
      } catch {
        return originResponse;
      }
    }
    return originResponse;
  }
  return null;
}
function generateDefaultLlmsTxt(config) {
  const base = config.siteUrl.replace(/\/$/, "");
  const lines = [
    `# ${config.siteName}`,
    "",
    `> ${config.siteDescription}`,
    ""
  ];
  if (config.pages && config.pages.length > 0) {
    lines.push("## Pages");
    for (const page of config.pages) {
      const desc = page.description ? `: ${page.description}` : "";
      lines.push(`- [${page.title}](${page.url})${desc}`);
    }
  } else {
    lines.push("## Site");
    lines.push(`- [Home](${base}/): ${config.siteDescription}`);
  }
  lines.push("");
  lines.push(`> MCP endpoint: ${base}/mcp`);
  lines.push(`> Agent card: ${base}/.well-known/agent-card.json`);
  return lines.join("\n") + "\n";
}

// src/middleware/express.ts
function aiLayer(config) {
  return async function(req, res, next) {
    const url = `${req.protocol}://${req.get("host")}${req.originalUrl}`;
    const headers = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === "string") headers[key] = value;
    }
    const request = new Request(url, { method: req.method, headers });
    const fetchOrigin = async () => {
      return new Response("", { status: 200 });
    };
    try {
      const result = await handleAILayerRequest(request, config, fetchOrigin);
      if (result) {
        res.status(result.status);
        result.headers.forEach((value, key) => res.setHeader(key, value));
        const body = await result.text();
        res.send(body);
        return;
      }
    } catch (err) {
    }
    next();
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  aiLayer
});
//# sourceMappingURL=express.cjs.map