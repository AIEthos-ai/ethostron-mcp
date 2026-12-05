/**
 * Tool: aiethos_simulate_bot_view (Free / Local-First)
 * "RAG-Eye" Bot X-Ray Simulator: Fetches localhost, staging, or public URLs
 * (or parses raw HTML) with zero JavaScript execution to show exactly what
 * GPTBot, PerplexityBot, ClaudeBot, and Google-Extended ingest.
 */
import { z } from "zod";
export declare const BotAgentEnum: z.ZodEnum<["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended"]>;
export declare const SimulateBotViewInputSchema: z.ZodEffects<z.ZodObject<{
    url: z.ZodOptional<z.ZodString>;
    html: z.ZodOptional<z.ZodString>;
    bot_agent: z.ZodDefault<z.ZodEnum<["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended"]>>;
    compare_rendered_text: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    bot_agent: "GPTBot" | "PerplexityBot" | "ClaudeBot" | "Google-Extended";
    url?: string | undefined;
    html?: string | undefined;
    compare_rendered_text?: string | undefined;
}, {
    url?: string | undefined;
    html?: string | undefined;
    bot_agent?: "GPTBot" | "PerplexityBot" | "ClaudeBot" | "Google-Extended" | undefined;
    compare_rendered_text?: string | undefined;
}>, {
    bot_agent: "GPTBot" | "PerplexityBot" | "ClaudeBot" | "Google-Extended";
    url?: string | undefined;
    html?: string | undefined;
    compare_rendered_text?: string | undefined;
}, {
    url?: string | undefined;
    html?: string | undefined;
    bot_agent?: "GPTBot" | "PerplexityBot" | "ClaudeBot" | "Google-Extended" | undefined;
    compare_rendered_text?: string | undefined;
}>;
export type SimulateBotViewInput = z.infer<typeof SimulateBotViewInputSchema>;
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
export declare function analyzeStaticHtmlForBot(html: string, options: {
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
}): BotViewAnalysis;
export declare function handleSimulateBotView(input: SimulateBotViewInput): Promise<{
    content: {
        type: "text";
        text: string;
    }[];
}>;
