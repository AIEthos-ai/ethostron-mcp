/**
 * Tool: aiethos_simulate_bot_view (Free / Local-First)
 * "RAG-Eye" Bot X-Ray Simulator: Fetches localhost, staging, or public URLs
 * (or parses raw HTML) with zero JavaScript execution to show exactly what
 * GPTBot, PerplexityBot, ClaudeBot, and Google-Extended ingest.
 */

import { z } from "zod";
import { CONFIG } from "../config.js";

export const BotAgentEnum = z.enum([
  "GPTBot",
  "PerplexityBot",
  "ClaudeBot",
  "Google-Extended",
]);

export const SimulateBotViewInputSchema = z
  .object({
    url: z
      .string()
      .optional()
      .describe("Target URL to inspect without executing JS (supports http://localhost:3000, staging, or production URLs)."),
    html: z
      .string()
      .optional()
      .describe("Optional raw HTML snapshot to analyze locally instead of fetching a URL."),
    bot_agent: BotAgentEnum.default("GPTBot").describe(
      "AI crawler User-Agent to simulate (GPTBot, PerplexityBot, ClaudeBot, Google-Extended)."
    ),
    compare_rendered_text: z
      .string()
      .optional()
      .describe("Optional browser-hydrated plain text to quantify client-side JS blindspots."),
  })
  .refine((v) => Boolean(v.url?.trim() || v.html?.trim()), {
    message: "Provide either 'url' or 'html' to simulate the bot view.",
  });

export type SimulateBotViewInput = z.infer<typeof SimulateBotViewInputSchema>;

const BOT_USER_AGENTS: Record<z.infer<typeof BotAgentEnum>, string> = {
  GPTBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
  PerplexityBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; PerplexityBot/1.0; +https://docs.perplexity.ai/guides/perplexitybot",
  ClaudeBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +https://support.anthropic.com",
  "Google-Extended": "Mozilla/5.0 (compatible; Google-Extended/1.0; +http://www.google.com/bot.html)",
};

export interface MarkdownChunk {
  heading: string;
  chars: number;
  estimatedTokens: number;
  preview: string;
}

export interface BotViewAnalysis {
  sourceLabel: string;
  botAgent: z.infer<typeof BotAgentEnum>;
  httpStatus?: number;
  finalUrl?: string;
  ttfbMs?: number;
  xRobotsTag?: string | null;
  robotsTxtStatus?: string;
  botDirective?: "allowed" | "blocked" | "not_specified";
  sitemapStatus?: string;
  title: string | null;
  metaDescription: string | null;
  metaRobots: string | null;
  canonicalUrl: string | null;
  h1Text: string | null;
  leadWordCount: number;
  leadStatus: "optimal" | "too_short" | "too_verbose" | "missing";
  leadDeicticFlags: string[];
  jsonLdCount: number;
  jsonLdTypes: string[];
  jsonLdErrors: string[];
  hasIdOrSameAs: boolean;
  hydrationSignals: string[];
  totalVisibleWords: number;
  estimatedTotalTokens: number;
  chunks: MarkdownChunk[];
  jsBlindspotPct?: number;
  ingestionWarnings: string[];
  claimUrl?: string;
}

function normalizeInputUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?/i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return `https://${trimmed}`;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(htmlFragment: string): string {
  return decodeEntities(htmlFragment.replace(/<[^>]+>/g, " "));
}

function extractMetaContent(html: string, nameOrProp: string): string | null {
  const regex = new RegExp(
    `<meta\\b[^>]*\\b(?:name|property)=["']${nameOrProp}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>|<meta\\b[^>]*\\bcontent=["']([^"']*)["'][^>]*\\b(?:name|property)=["']${nameOrProp}["'][^>]*>`,
    "i"
  );
  const match = html.match(regex);
  return match ? decodeEntities(match[1] ?? match[2] ?? "") || null : null;
}

function evaluateRobotsTxtForBot(robotsText: string, targetBot: string): "allowed" | "blocked" | "not_specified" {
  const lines = robotsText.split(/\r?\n/);
  let currentAgents: string[] = [];
  const rulesByAgent = new Map<string, Array<{ allow: boolean; path: string }>>();

  for (const raw of lines) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (currentAgents.length && rulesByAgent.size > 0 && !rulesByAgent.has(val.toLowerCase())) {
        currentAgents = [];
      }
      const agent = val.toLowerCase();
      currentAgents.push(agent);
      if (!rulesByAgent.has(agent)) rulesByAgent.set(agent, []);
    } else if ((key === "allow" || key === "disallow") && currentAgents.length) {
      for (const ag of currentAgents) {
        const list = rulesByAgent.get(ag) || [];
        list.push({ allow: key === "allow", path: val });
        rulesByAgent.set(ag, list);
      }
    }
  }

  const checkList = (rules?: Array<{ allow: boolean; path: string }>) => {
    if (!rules || rules.length === 0) return null;
    for (const r of rules) {
      if (!r.allow && (r.path === "/" || r.path === "/*")) return "blocked" as const;
    }
    for (const r of rules) {
      if (r.allow && (r.path === "/" || r.path === "")) return "allowed" as const;
    }
    return null;
  };

  const specific = checkList(rulesByAgent.get(targetBot.toLowerCase()));
  if (specific) return specific;
  const wildcard = checkList(rulesByAgent.get("*"));
  if (wildcard) return wildcard;
  return "not_specified";
}

function collectJsonLdTypes(node: unknown, types: Set<string>, flags: { hasIdOrSameAs: boolean }): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdTypes(item, types, flags);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj["@id"] === "string" || Array.isArray(obj.sameAs) || typeof obj.sameAs === "string") {
    flags.hasIdOrSameAs = true;
  }
  if (typeof obj["@type"] === "string") {
    types.add(obj["@type"]);
  } else if (Array.isArray(obj["@type"])) {
    for (const t of obj["@type"]) if (typeof t === "string") types.add(t);
  }
  if (Array.isArray(obj["@graph"])) {
    collectJsonLdTypes(obj["@graph"], types, flags);
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k !== "@graph" && v && typeof v === "object") {
      collectJsonLdTypes(v, types, flags);
    }
  }
}

export function analyzeStaticHtmlForBot(
  html: string,
  options: {
    sourceLabel: string;
    botAgent: z.infer<typeof BotAgentEnum>;
    httpStatus?: number;
    finalUrl?: string;
    ttfbMs?: number;
    xRobotsTag?: string | null;
    robotsTxtStatus?: string;
    botDirective?: "allowed" | "blocked" | "not_specified";
    sitemapStatus?: string;
    compareRenderedText?: string;
  }
): BotViewAnalysis {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]) || null : null;
  const metaDescription = extractMetaContent(html, "description");
  const metaRobots = extractMetaContent(html, "robots");
  const canonicalMatch =
    html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["'][^>]*>/i) ||
    html.match(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\brel=["']canonical["'][^>]*>/i);
  const canonicalUrl = canonicalMatch ? decodeEntities(canonicalMatch[1]) : null;

  // Extract JSON-LD before stripping scripts
  const jsonLdTypes = new Set<string>();
  const jsonLdErrors: string[] = [];
  const idFlag = { hasIdOrSameAs: false };
  let jsonLdCount = 0;
  const ldRegex = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    jsonLdCount += 1;
    try {
      const parsed = JSON.parse(ldMatch[1].trim());
      collectJsonLdTypes(parsed, jsonLdTypes, idFlag);
    } catch (err) {
      jsonLdErrors.push(err instanceof Error ? err.message : "Invalid JSON-LD block");
    }
  }

  // Hydration / SPA blindspot detection
  const hydrationSignals: string[] = [];
  if (/<div\s+id=["'](?:__next|root|app)["'][^>]*>\s*<\/div>/i.test(html)) {
    hydrationSignals.push("Empty SPA/SSR hydration root container detected (`#__next` / `#root` / `#app` has no static HTML).");
  }
  const scriptCount = (html.match(/<script\b/gi) || []).length;

  // Strip non-content tags & chrome for Markdown chunking
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const rawBody = bodyMatch ? bodyMatch[1] : html;
  const cleanBody = rawBody
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");

  const h1Match = cleanBody.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const h1Text = h1Match ? stripTags(h1Match[1]) || null : null;

  // Inverted Pyramid lead check: first <p> after <h1> (or first <p> in cleanBody)
  const afterH1 = h1Match ? cleanBody.slice((h1Match.index ?? 0) + h1Match[0].length) : cleanBody;
  const firstPMatch = afterH1.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  const leadText = firstPMatch ? stripTags(firstPMatch[1]) : "";
  const leadWords = leadText ? leadText.split(/\s+/).filter(Boolean) : [];
  const leadWordCount = leadWords.length;
  let leadStatus: BotViewAnalysis["leadStatus"] = "missing";
  if (leadWordCount > 0) {
    if (leadWordCount < 45) leadStatus = "too_short";
    else if (leadWordCount > 65) leadStatus = "too_verbose";
    else leadStatus = "optimal";
  }

  const deicticMatches = leadText.match(/\b(above|below|on this page|this page|click here)\b/gi) || [];
  const leadDeicticFlags = Array.from(new Set(deicticMatches.map((m) => m.toLowerCase())));

  // Build heading-segmented RAG chunks
  const chunks: MarkdownChunk[] = [];
  const headingParts = cleanBody.split(/(?=<h[1-3]\b[^>]*>)/i);
  for (const part of headingParts) {
    const hMatch = part.match(/^<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);
    const heading = hMatch ? stripTags(hMatch[1]) || "(Section)" : title || "Document Top";
    const textBody = stripTags(hMatch ? part.slice(hMatch[0].length) : part);
    if (!textBody && !hMatch) continue;
    const chars = textBody.length;
    chunks.push({
      heading: heading.slice(0, 80),
      chars,
      estimatedTokens: Math.max(1, Math.ceil(chars / 4)),
      preview: textBody.slice(0, 180) + (textBody.length > 180 ? "..." : ""),
    });
  }

  const fullVisibleText = stripTags(cleanBody);
  const totalVisibleWords = fullVisibleText ? fullVisibleText.split(/\s+/).filter(Boolean).length : 0;
  const estimatedTotalTokens = Math.max(1, Math.ceil(fullVisibleText.length / 4));

  if (totalVisibleWords < 40 && scriptCount > 3) {
    hydrationSignals.push(
      `Low static SSR text (${totalVisibleWords} words across ${scriptCount} <script> tags): content may depend on client-side JS.`
    );
  }
  if (/loading\.\.\.|please enable javascript|you need to enable javascript/i.test(fullVisibleText)) {
    hydrationSignals.push("Client-rendered fallback copy ('Loading...' / 'enable JavaScript') visible in static HTML.");
  }

  let jsBlindspotPct: number | undefined;
  if (options.compareRenderedText?.trim()) {
    const renderedWords = options.compareRenderedText.trim().split(/\s+/).filter(Boolean).length;
    if (renderedWords > 0) {
      const missing = Math.max(0, renderedWords - totalVisibleWords);
      jsBlindspotPct = Math.round((missing / renderedWords) * 100);
    }
  }

  const ingestionWarnings: string[] = [];
  if (options.httpStatus && options.httpStatus >= 400) {
    ingestionWarnings.push(`HTTP ${options.httpStatus} blocks bot indexing.`);
  }
  if (options.botDirective === "blocked") {
    ingestionWarnings.push(`robots.txt explicitly blocks ${options.botAgent}.`);
  }
  if (metaRobots && /noindex/i.test(metaRobots)) {
    ingestionWarnings.push(`Meta robots tag contains 'noindex' (${metaRobots}).`);
  }
  if (options.xRobotsTag && /noindex/i.test(options.xRobotsTag)) {
    ingestionWarnings.push(`HTTP X-Robots-Tag header contains 'noindex' (${options.xRobotsTag}).`);
  }
  if (options.ttfbMs !== undefined && options.ttfbMs > 1500) {
    ingestionWarnings.push(`Slow static TTFB (${options.ttfbMs}ms > 1500ms) risks AI bot timeout truncation.`);
  }
  if (!canonicalUrl) {
    ingestionWarnings.push("Missing <link rel='canonical'> tag.");
  }
  if (jsonLdCount === 0) {
    ingestionWarnings.push("No static JSON-LD (<script type='application/ld+json'>) in server HTML.");
  } else if (jsonLdErrors.length > 0) {
    ingestionWarnings.push(`Malformed JSON-LD detected: ${jsonLdErrors[0]}`);
  }
  if (leadStatus !== "optimal") {
    ingestionWarnings.push(`Lead block beneath <h1> is ${leadWordCount} words (${leadStatus}); target is 45–65 words.`);
  }
  if (leadDeicticFlags.length > 0) {
    ingestionWarnings.push(`Deictic wording in lead block (${leadDeicticFlags.join(", ")}) reduces standalone snippet extractability.`);
  }
  ingestionWarnings.push(...hydrationSignals);

  let claimUrl: string | undefined;
  if (options.finalUrl && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(options.finalUrl)) {
    try {
      const host = new URL(options.finalUrl).hostname.replace(/^www\./, "");
      claimUrl = `${CONFIG.activationUrl}?domain=${encodeURIComponent(host)}`;
    } catch {
      claimUrl = undefined;
    }
  }

  return {
    sourceLabel: options.sourceLabel,
    botAgent: options.botAgent,
    httpStatus: options.httpStatus,
    finalUrl: options.finalUrl,
    ttfbMs: options.ttfbMs,
    xRobotsTag: options.xRobotsTag,
    robotsTxtStatus: options.robotsTxtStatus,
    botDirective: options.botDirective,
    sitemapStatus: options.sitemapStatus,
    title,
    metaDescription,
    metaRobots,
    canonicalUrl,
    h1Text,
    leadWordCount,
    leadStatus,
    leadDeicticFlags,
    jsonLdCount,
    jsonLdTypes: Array.from(jsonLdTypes),
    jsonLdErrors,
    hasIdOrSameAs: idFlag.hasIdOrSameAs,
    hydrationSignals,
    totalVisibleWords,
    estimatedTotalTokens,
    chunks: chunks.slice(0, 12),
    jsBlindspotPct,
    ingestionWarnings,
    claimUrl,
  };
}

export async function handleSimulateBotView(input: SimulateBotViewInput) {
  let analysis: BotViewAnalysis;

  if (input.url?.trim()) {
    const targetUrl = normalizeInputUrl(input.url);
    const parsedUrl = new URL(targetUrl);
    const origin = parsedUrl.origin;
    const ua = BOT_USER_AGENTS[input.bot_agent];

    const t0 = performance.now();
    const [pageResp, robotsResp, sitemapResp] = await Promise.all([
      fetch(targetUrl, {
        headers: { "User-Agent": ua, Accept: "text/html,application/xhtml+xml" },
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      }),
      fetch(`${origin}/robots.txt`, {
        headers: { "User-Agent": ua },
        signal: AbortSignal.timeout(6000),
      }).catch(() => null),
      fetch(`${origin}/sitemap.xml`, {
        method: "HEAD",
        headers: { "User-Agent": ua },
        signal: AbortSignal.timeout(6000),
      }).catch(() => null),
    ]);
    const ttfbMs = Math.round(performance.now() - t0);
    const html = await pageResp.text();

    let robotsTxtStatus = "not_found";
    let botDirective: "allowed" | "blocked" | "not_specified" = "not_specified";
    if (robotsResp && robotsResp.ok) {
      robotsTxtStatus = `${robotsResp.status} OK`;
      const robotsTxt = await robotsResp.text();
      botDirective = evaluateRobotsTxtForBot(robotsTxt, input.bot_agent);
    } else if (robotsResp) {
      robotsTxtStatus = `HTTP ${robotsResp.status}`;
    }

    const sitemapStatus = sitemapResp ? `HTTP ${sitemapResp.status}` : "unreachable";

    analysis = analyzeStaticHtmlForBot(html, {
      sourceLabel: targetUrl,
      botAgent: input.bot_agent,
      httpStatus: pageResp.status,
      finalUrl: pageResp.url || targetUrl,
      ttfbMs,
      xRobotsTag: pageResp.headers.get("x-robots-tag"),
      robotsTxtStatus,
      botDirective,
      sitemapStatus,
      compareRenderedText: input.compare_rendered_text,
    });
  } else {
    analysis = analyzeStaticHtmlForBot(String(input.html || ""), {
      sourceLabel: "raw-html-snapshot",
      botAgent: input.bot_agent,
      compareRenderedText: input.compare_rendered_text,
    });
  }

  const lines = [
    `## 🤖 RAG-Eye Bot X-Ray: \`${analysis.sourceLabel}\` (as \`${analysis.botAgent}\`)`,
    analysis.httpStatus !== undefined
      ? `- **HTTP / TTFB:** \`${analysis.httpStatus}\` (${analysis.ttfbMs}ms) | **Final URL:** \`${analysis.finalUrl}\``
      : `- **Mode:** Local static HTML inspection (JS disabled)`,
    analysis.robotsTxtStatus
      ? `- **robots.txt (\`${analysis.botAgent}\`):** \`${analysis.botDirective}\` (${analysis.robotsTxtStatus}) | **sitemap.xml:** \`${analysis.sitemapStatus}\``
      : "",
    `- **Canonical URL:** ${analysis.canonicalUrl ? `\`${analysis.canonicalUrl}\`` : "❌ Missing"} | **Meta Robots:** \`${analysis.metaRobots || "none"}\``,
    `- **Static Visible Copy:** ${analysis.totalVisibleWords} words (~${analysis.estimatedTotalTokens} tokens)` +
      (analysis.jsBlindspotPct !== undefined ? ` | **Client-JS Blindspot:** ${analysis.jsBlindspotPct}% hidden without hydration` : ""),
    "",
    `### Extracted Core Entity Signals`,
    `- **<title>:** ${analysis.title || "❌ Missing"}`,
    `- **<h1>:** ${analysis.h1Text || "❌ Missing"}`,
    `- **Lead Block Under <h1>:** ${analysis.leadWordCount} words (**${analysis.leadStatus.toUpperCase()}** — target 45–65w)`,
    `- **Static JSON-LD:** ${analysis.jsonLdCount} block(s) | **Types:** ${analysis.jsonLdTypes.join(", ") || "None"} | **\`@id\`/\`sameAs\`:** ${analysis.hasIdOrSameAs ? "✅ Present" : "⚠️ Missing"}`,
    "",
    `### Ingestion Warnings (${analysis.ingestionWarnings.length})`,
    ...(analysis.ingestionWarnings.length > 0
      ? analysis.ingestionWarnings.map((w, i) => `${i + 1}. ⚠️ ${w}`)
      : ["✅ No static JS-disabled ingestion blockers detected."]),
    "",
    `### Crawler-Visible Markdown Chunks (${analysis.chunks.length})`,
    ...analysis.chunks.map(
      (c, i) => `**${i + 1}. ${c.heading}** (~${c.estimatedTokens} tokens)\n> ${c.preview}`
    ),
    "",
    analysis.claimUrl
      ? `---\n👉 **[Claim Domain on AIEthos to simulate live 4-model citations & link BigQuery ROI](${analysis.claimUrl})**`
      : `---\n💡 *Localhost draft? Run \`aiethos_compile_llms_manifest\` on your repo or deploy a preview and run \`aiethos_get_route_telemetry\` once live.*`,
  ].filter((l) => l !== "");

  return {
    content: [{ type: "text" as const, text: lines.join("\n") }],
  };
}
