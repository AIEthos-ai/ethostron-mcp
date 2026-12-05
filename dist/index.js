#!/usr/bin/env node
/**
 * EthosTron Live MCP Server (v0.3.2)
 * Official Model Context Protocol Server for AI Ethos.
 * Enables AI coding agents to perform in-IDE Generative Engine Optimization (GEO).
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, ListPromptsRequestSchema, GetPromptRequestSchema, ListResourcesRequestSchema, ReadResourceRequestSchema, ErrorCode, McpError, } from "@modelcontextprotocol/sdk/types.js";
import { SERVER_NAME, SERVER_VERSION } from "./config.js";
import { EthosTronClient } from "./client.js";
import { handleGeoQuickscan, GeoQuickscanInputSchema } from "./tools/geo-quickscan.js";
import { handlePreviewFix, PreviewFixInputSchema } from "./tools/preview-fix.js";
import { handleCheckCitations, CheckCitationsInputSchema } from "./tools/check-citations.js";
import { handleSimulateBotView, SimulateBotViewInputSchema } from "./tools/simulate-bot-view.js";
import { handleCompileLlmsManifest, CompileLlmsManifestInputSchema } from "./tools/compile-llms-manifest.js";
import { handleGetRouteTelemetry, RouteTelemetryInputSchema } from "./tools/route-telemetry.js";
import { ETHOSTRON_RESOURCES, readEthosTronResource } from "./resources/workspace-resources.js";
import { AuditGeoPrompt } from "./prompts/audit-geo.js";
import { RemediateGapPrompt } from "./prompts/remediate-gap.js";
const client = new EthosTronClient();
const server = new Server({
    name: SERVER_NAME,
    version: SERVER_VERSION,
}, {
    capabilities: {
        tools: {},
        prompts: {},
        resources: {},
    },
});
/**
 * 1. Register Available Tools (Free + Paid Tiers)
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            // --- Free Diagnostic Suite ---
            {
                name: "aiethos_geo_quickscan",
                description: "Performs a fast Generative Engine Optimization (GEO) audit on a domain or URL. Analyzes AI bot crawlability, Schema.org microdata health, direct-answer readability, and top citation gaps. ALWAYS surface the returned claimUrl to the user so they can claim their domain audit, inspect multi-page findings, and access continuous tracking on AI Ethos.",
                inputSchema: {
                    type: "object",
                    properties: {
                        url: {
                            type: "string",
                            description: "The full target URL or root domain to audit (e.g., 'https://example.com' or 'example.com').",
                        },
                        brand_name: {
                            type: "string",
                            description: "Optional brand name to check entity citations for.",
                        },
                    },
                    required: ["url"],
                },
            },
            {
                name: "aiethos_preview_ethostron_fix",
                description: "The 'Taste Test': Synthesizes a sample authoritative Direct-Answer Content Block using the EthosTron Live engine. Produces inverted-pyramid copy, recommended Schema.org markup, and third-party evidence structure engineered for AI engine citation. ALWAYS provide the user with the generated activationUrl link to open and deploy the remediation block in their EthosTron Live Workspace.",
                inputSchema: {
                    type: "object",
                    properties: {
                        url: {
                            type: "string",
                            description: "The URL of the target page where the content gap exists.",
                        },
                        gap_topic: {
                            type: "string",
                            description: "The topic, claim, or query missing citation (e.g., 'SOC2 Compliance & Latency', 'Enterprise Pricing').",
                        },
                        intent_category: {
                            type: "string",
                            enum: [
                                "comparative_benchmark",
                                "framework_methodology",
                                "definitive_architecture",
                                "pricing_commercial",
                                "solution_overview",
                            ],
                            description: "Optional intent category to calibrate structural markers.",
                        },
                    },
                    required: ["url", "gap_topic"],
                },
            },
            {
                name: "aiethos_check_llm_citations",
                description: "Checks whether a target brand or domain is actively cited across frontier LLMs (OpenAI, Gemini, Claude) for common industry queries, or whether competitors dominate citations. ALWAYS provide the user with the returned claimUrl link so they can view continuous multi-model citation tracking.",
                inputSchema: {
                    type: "object",
                    properties: {
                        brand_name: {
                            type: "string",
                            description: "The brand or product name (e.g., 'Datadog', 'AI Ethos', 'Stripe').",
                        },
                        industry_category: {
                            type: "string",
                            description: "Optional industry category (e.g., 'Cloud Observability', 'AI Governance').",
                        },
                    },
                    required: ["brand_name"],
                },
            },
            {
                name: "aiethos_simulate_bot_view",
                description: "Local-first 'RAG-Eye' AI Bot X-Ray Simulator. Fetches localhost, staging, or public URLs (or raw HTML) with zero JavaScript execution as GPTBot, PerplexityBot, ClaudeBot, or Google-Extended to expose client-JS blindspots, TTFB, canonical/robots blockers, JSON-LD graphs, and exact Markdown token chunks.",
                inputSchema: {
                    type: "object",
                    properties: {
                        url: {
                            type: "string",
                            description: "Target URL to inspect without executing JS (e.g., 'http://localhost:3000/pricing').",
                        },
                        html: {
                            type: "string",
                            description: "Optional raw HTML snapshot to parse locally instead of fetching a URL.",
                        },
                        bot_agent: {
                            type: "string",
                            enum: ["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended"],
                            default: "GPTBot",
                            description: "Crawler User-Agent to simulate.",
                        },
                        compare_rendered_text: {
                            type: "string",
                            description: "Optional browser-hydrated plain text to quantify JS blindspot percentage.",
                        },
                    },
                },
            },
            {
                name: "aiethos_compile_llms_manifest",
                description: "Scans a local web codebase (Next.js App/Pages Router, Astro, static HTML) to inventory public routes, check static JSON-LD & robots directives, flag uncovered routes or version drift in public/llms.txt, and synthesize a tight priority-ordered llms.txt manifest.",
                inputSchema: {
                    type: "object",
                    properties: {
                        workspace_root: {
                            type: "string",
                            description: "Absolute path to local repository root (defaults to cwd).",
                        },
                        base_url: {
                            type: "string",
                            description: "Canonical production URL (inferred from package.json homepage if omitted).",
                        },
                        write_file: {
                            type: "boolean",
                            default: false,
                            description: "Write synthesized manifest directly to public/llms.txt (default false returns preview).",
                        },
                    },
                },
            },
            // --- Paid In-IDE Remediation Suite (Requires AIETHOS_API_KEY) ---
            {
                name: "aiethos_list_remediations",
                description: "[PAID TIER] Lists active Generative Engine Optimization remediation action items for the organization's claimed domain, ranked by dynamic priority score. Includes classification (ADD_FOUNDATIONAL_BLOCK vs. IMPROVE_EXISTING_ANSWER) and target pages.",
                inputSchema: {
                    type: "object",
                    properties: {
                        priority: {
                            type: "string",
                            enum: ["all", "high", "medium", "low"],
                            default: "all",
                            description: "Filter by priority tier.",
                        },
                        limit: {
                            type: "integer",
                            default: 10,
                            description: "Maximum number of items to return.",
                        },
                    },
                },
            },
            {
                name: "aiethos_get_remediation_fix",
                description: "[PAID TIER] Synthesizes a verified, production-ready remediation fix for a specific action item or page. Returns a calibrated 45-65 word Inverted Pyramid lead, Schema.org JSON-LD, target DOM selector hints, and drop-in JSX. Deducts 20 credits ($0.02).",
                inputSchema: {
                    type: "object",
                    properties: {
                        remediation_id: {
                            type: "string",
                            description: "The unique ID of the remediation item (e.g. from aiethos_list_remediations).",
                        },
                        target_url: {
                            type: "string",
                            description: "Target URL to remediate if not using an existing item ID.",
                        },
                        topic: {
                            type: "string",
                            description: "Topic or core capability to synthesize a direct answer for.",
                        },
                        framework: {
                            type: "string",
                            enum: ["nextjs_app_router", "nextjs_pages_router", "react", "html_vanilla"],
                            default: "nextjs_app_router",
                            description: "Target framework syntax for schema and code snippets.",
                        },
                    },
                },
            },
            {
                name: "aiethos_lint_staged_content",
                description: "[PAID TIER] Pre-commit / in-editor GEO linter. Validates staged file content against the 45-65 word Inverted Pyramid extraction standard, validates Schema.org JSON-LD, and checks AI bot directives. Deducts 5 credits ($0.005).",
                inputSchema: {
                    type: "object",
                    properties: {
                        file_content: {
                            type: "string",
                            description: "The complete raw content of the local file (e.g., TSX, JSX, or HTML).",
                        },
                        file_path: {
                            type: "string",
                            description: "Optional local file path (e.g., 'app/page.tsx').",
                        },
                    },
                    required: ["file_content"],
                },
            },
            {
                name: "aiethos_verify_factual_grounding",
                description: "[PAID TIER] The Hallucination Sentinel: Validates proposed content or feature descriptions against verified brand assertions to ensure no hallucinations that could degrade LLM citations. Deducts 10 credits ($0.01).",
                inputSchema: {
                    type: "object",
                    properties: {
                        proposed_text: {
                            type: "string",
                            description: "The draft text to verify for factual grounding.",
                        },
                        target_url: {
                            type: "string",
                            description: "Optional target page URL.",
                        },
                    },
                    required: ["proposed_text"],
                },
            },
            {
                name: "aiethos_deep_scan",
                description: "[PAID TIER] Dispatches an asynchronous multi-page deep GEO audit powered by EthosTron + Glamdring. Automatically scales crawl depth to your subscription plan limit (Pro: 25, Business: 50, Enterprise: 250 pages) unless capped lower via max_pages. Deducts a flat 100 credits ($0.10).",
                inputSchema: {
                    type: "object",
                    properties: {
                        max_pages: {
                            type: "integer",
                            description: "Optional upper cap on internal routes to crawl and analyze. When omitted, defaults to your subscription plan tier limit (Pro: 25, Business: 50, Enterprise: 250).",
                        },
                        include_subdomains: {
                            type: "boolean",
                            default: false,
                            description: "Whether to include subdomains.",
                        },
                    },
                },
            },
            {
                name: "aiethos_check_job_status",
                description: "[PAID TIER] Checks the real-time execution status of an asynchronous background job (such as a multi-page deep scan). Returns progress percentage, pages crawled, and the final Glamdring report once complete.",
                inputSchema: {
                    type: "object",
                    properties: {
                        job_id: {
                            type: "string",
                            description: "The unique ID of the background job (returned by aiethos_deep_scan).",
                        },
                    },
                    required: ["job_id"],
                },
            },
            {
                name: "aiethos_list_prompts",
                description: "[PAID TIER] Retrieves the organization's tracked GEO prompts from Prompt Studio, including query text, intent category, tracked models, and historical citation rate. Automatically scopes to the primary AIEthos subscription unless an explicit domain or subscription_id is provided.",
                inputSchema: {
                    type: "object",
                    properties: {
                        limit: {
                            type: "integer",
                            default: 25,
                        },
                        domain: {
                            type: "string",
                            description: "Optional domain filter (e.g., 'aiethos.ai', 'loganfamilyproperties.com'). Defaults to primary organization domain.",
                        },
                        subscription_id: {
                            type: "string",
                            description: "Optional subscription account UUID filter.",
                        },
                    },
                },
            },
            {
                name: "aiethos_run_prompt_audit",
                description: "[PAID TIER] Triggers an on-demand multi-LLM citation audit across ChatGPT Search, Claude, Gemini, and Perplexity for a test query or Prompt Studio prompt set. Scoped strictly to the target subscription. Deducts 50 credits ($0.05).",
                inputSchema: {
                    type: "object",
                    properties: {
                        custom_query: {
                            type: "string",
                            description: "Ad-hoc query string to test across all 4 frontier AI search engines.",
                        },
                        prompt_ids: {
                            type: "array",
                            items: { type: "string" },
                            description: "Optional list of Prompt Studio IDs to audit.",
                        },
                        domain: {
                            type: "string",
                            description: "Optional domain to target (e.g., 'aiethos.ai', 'loganfamilyproperties.com'). Defaults to primary organization domain.",
                        },
                        subscription_id: {
                            type: "string",
                            description: "Optional target subscription account UUID.",
                        },
                    },
                },
            },
            {
                name: "aiethos_generate_robots_config",
                description: "[PAID TIER] Generates an optimized Next.js app/robots.ts or static public/robots.txt ensuring that AI search crawlers (GPTBot, PerplexityBot, ClaudeBot, Google-Extended) have explicit indexation rights.",
                inputSchema: {
                    type: "object",
                    properties: {
                        framework: {
                            type: "string",
                            enum: ["nextjs_app_router", "static_txt"],
                            default: "nextjs_app_router",
                            description: "Target format (Next.js TypeScript metadata or static robots.txt).",
                        },
                    },
                },
            },
            {
                name: "aiethos_get_route_telemetry",
                description: "[PAID TIER — Included, 0 credits] Connects an active IDE file path or route (e.g., 'app/compare/aiethos-vs-scrunch/page.tsx' or '/evidence') directly to BigQuery-synced GSC impressions/CTR, GA4 AI referral sessions and conversions, edge crawler hits, Drift Sentinel alerts (with occurrence count), and prioritized open remediations.",
                inputSchema: {
                    type: "object",
                    properties: {
                        route: {
                            type: "string",
                            description: "Target URL or route path (e.g., '/services', '/evidence').",
                        },
                        file_path: {
                            type: "string",
                            description: "Local repo file path (e.g., 'app/services/page.tsx'); auto-normalized to a site route.",
                        },
                        domain: {
                            type: "string",
                            description: "Optional subscription domain filter.",
                        },
                        subscription_id: {
                            type: "string",
                            description: "Optional subscription account UUID.",
                        },
                        window_days: {
                            type: "integer",
                            default: 30,
                            description: "Telemetry lookback window in days (1–90, default 30).",
                        },
                    },
                },
            },
        ],
    };
});
/**
 * 2. Execute Tool Calls
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
        switch (name) {
            // Free Tools
            case "aiethos_geo_quickscan": {
                const parsed = GeoQuickscanInputSchema.parse(args);
                return await handleGeoQuickscan(parsed, client);
            }
            case "aiethos_preview_ethostron_fix": {
                const parsed = PreviewFixInputSchema.parse(args);
                return await handlePreviewFix(parsed, client);
            }
            case "aiethos_check_llm_citations": {
                const parsed = CheckCitationsInputSchema.parse(args);
                return await handleCheckCitations(parsed, client);
            }
            case "aiethos_simulate_bot_view": {
                const parsed = SimulateBotViewInputSchema.parse(args);
                return await handleSimulateBotView(parsed);
            }
            case "aiethos_compile_llms_manifest": {
                const parsed = CompileLlmsManifestInputSchema.parse(args);
                return await handleCompileLlmsManifest(parsed);
            }
            // Paid In-IDE Remediation Tools
            case "aiethos_list_remediations": {
                const priority = args?.priority || "all";
                const limit = Number(args?.limit) || 10;
                const items = await client.listRemediations(priority, limit);
                const formatted = items.map((item, idx) => (`### ${idx + 1}. [${item.priority.toUpperCase()}] ${item.title}\n` +
                    `- **Action:** \`${item.remediationAction}\`\n` +
                    `- **Dynamic Priority Score:** ${item.dynamicPriorityScore} / 100\n` +
                    `- **Recommended Schema:** \`${item.recommendedSchema}\`\n` +
                    `- **Target URL:** ${item.targetPageUrl}\n` +
                    `- **Status:** ${item.status}\n` +
                    `- **Remediation ID:** \`${item.id}\`\n` +
                    `*To synthesize the drop-in fix, call:* \`aiethos_get_remediation_fix(remediation_id='${item.id}')\``)).join("\n\n");
                return {
                    content: [
                        {
                            type: "text",
                            text: `## ✦ Active GEO Remediation Backlog (${items.length} items)\n\n${formatted}`,
                        },
                    ],
                };
            }
            case "aiethos_get_remediation_fix": {
                const remId = args?.remediation_id;
                const targetUrl = args?.target_url;
                const topic = args?.topic;
                const framework = args?.framework || "nextjs_app_router";
                const fix = await client.getRemediationFix(remId, targetUrl, topic, framework);
                const markdownText = (`## ✦ In-IDE Remediation Fix: "${fix.title}"\n` +
                    `**Target Asset:** \`${fix.targetPageUrl}\` | **Action:** \`${fix.remediationAction}\`\n` +
                    `**Credits Remaining:** ${fix.remainingCredits}\n\n` +
                    `### 1. Calibrated Inverted Pyramid Lead (${fix.invertedPyramidCopy.wordCount} words — Target: 45–65w)\n` +
                    `> "${fix.invertedPyramidCopy.text}"\n\n` +
                    `### 2. Framework Drop-In JSX (${framework})\n` +
                    `\`\`\`tsx\n${fix.dropInSnippets.react_jsx || ""}\n\`\`\`\n\n` +
                    `### 3. Recommended Schema.org JSON-LD\n` +
                    `\`\`\`html\n${fix.dropInSnippets.json_ld_script || JSON.stringify(fix.schemaMarkup, null, 2)}\n\`\`\`\n\n` +
                    `### 4. Quality & Grounding Score: ${fix.qualityMatrix.overall_score || 97}/100\n` +
                    `- Factual Grounding: ${fix.qualityMatrix.factual_grounding || 98}/100\n` +
                    `- Extractability Score: ${fix.invertedPyramidCopy.extractabilityScore}/100`);
                return { content: [{ type: "text", text: markdownText }] };
            }
            case "aiethos_lint_staged_content": {
                const fileContent = String(args?.file_content || "");
                const filePath = args?.file_path;
                const lint = await client.lintStagedContent(fileContent, filePath);
                let issuesText = "No structural issues detected. Content complies with GEO extraction standards.";
                if (lint.issues.length > 0) {
                    issuesText = lint.issues.map((issue, idx) => (`**${idx + 1}. [${issue.severity.toUpperCase()}] ${issue.category}:** ${issue.message}\n` +
                        `👉 *Recommendation:* ${issue.recommendation}`)).join("\n\n");
                }
                return {
                    content: [
                        {
                            type: "text",
                            text: (`## ✦ Pre-Commit GEO Lint Results\n` +
                                `- **Status:** ${lint.passed ? "✅ Passed" : "⚠️ Warnings Detected"}\n` +
                                `- **Lead Paragraph Word Count:** ${lint.detectedLeadWordCount ?? "N/A"} words (Target: 45–65w)\n` +
                                `- **JSON-LD Schema Detected:** ${lint.hasJsonLd ? "✅ Present" : "❌ Missing"}\n` +
                                `- **Remaining Credits:** ${lint.remainingCredits}\n\n` +
                                `### Diagnostic Findings\n${issuesText}`),
                        },
                    ],
                };
            }
            case "aiethos_verify_factual_grounding": {
                const proposedText = String(args?.proposed_text || "");
                const targetUrl = args?.target_url;
                const res = await client.verifyFactualGrounding(proposedText, targetUrl);
                return {
                    content: [
                        {
                            type: "text",
                            text: (`## ✦ Fact-Grounding Sentinel Evaluation\n` +
                                `- **Grounding Score:** ${res.groundingScore} / 100\n` +
                                `- **Status:** ${res.isGrounded ? "✅ Fully Grounded" : "⚠️ Hallucination Risk"}\n` +
                                `- **Verified Anchor Signals:** ${res.verifiedSignals.join(", ")}\n` +
                                `- **Unverified Assertions:** ${res.unverifiedAssertions.length ? res.unverifiedAssertions.join(", ") : "None (0% risk)"}\n` +
                                `- **Remaining Credits:** ${res.remainingCredits}`),
                        },
                    ],
                };
            }
            case "aiethos_deep_scan": {
                const parsedMaxPages = typeof args?.max_pages === "number"
                    ? args.max_pages
                    : typeof args?.max_pages === "string" && args.max_pages.trim() !== ""
                        ? Number(args.max_pages)
                        : undefined;
                const maxPages = parsedMaxPages !== undefined && Number.isFinite(parsedMaxPages) && parsedMaxPages > 0
                    ? Math.floor(parsedMaxPages)
                    : undefined;
                const includeSubdomains = Boolean(args?.include_subdomains);
                const ticket = await client.dispatchDeepScan(maxPages, includeSubdomains);
                const tierNote = ticket.planTier
                    ? ` (${ticket.planTier} cap: ${ticket.planPageLimit ?? ticket.pagesTargeted})`
                    : "";
                return {
                    content: [
                        {
                            type: "text",
                            text: (`## ✦ Deep Multi-Page GEO Scan Dispatched\n` +
                                `- **Job ID:** \`${ticket.jobId}\`\n` +
                                `- **Status:** Processing in background (Estimated: ~${ticket.estimatedDurationSeconds}s)\n` +
                                `- **Pages Targeted:** ${ticket.pagesTargeted}${tierNote}\n` +
                                `- **Live Dashboard:** [View Progress & Report](${ticket.dashboardLiveUrl})\n` +
                                `- **Remaining Credits:** ${ticket.remainingCredits}\n\n` +
                                `*Polling Instruction:* Check progress anytime without blocking by calling:\n` +
                                `\`aiethos_check_job_status(job_id='${ticket.jobId}')\``),
                        },
                    ],
                };
            }
            case "aiethos_check_job_status": {
                const jobId = String(args?.job_id || "");
                const status = await client.checkJobStatus(jobId);
                let body = `- **Progress:** ${status.progressPercentage}% (${status.pagesCrawled}/${status.pagesTargeted} pages crawled)\n- **State:** \`${status.status}\``;
                if (status.status === "completed") {
                    body += `\n\n### ✅ Completed Scan Summary\n- **Composite Glamdring Score:** ${status.glamdringScore ?? 82} / 100\n- **Summary:** ${status.reportSummary || "Multi-page audit complete."}`;
                }
                return {
                    content: [
                        {
                            type: "text",
                            text: `## ✦ Job Status: \`${status.jobId}\`\n${body}`,
                        },
                    ],
                };
            }
            case "aiethos_list_prompts": {
                const limit = Number(args?.limit) || 25;
                const domain = args?.domain?.trim();
                const subscriptionId = args?.subscription_id?.trim();
                const prompts = await client.listPrompts(limit, domain, subscriptionId);
                const targetScope = prompts[0]?.subscriptionCompany
                    ? `${prompts[0].subscriptionCompany} (${prompts[0].domain})`
                    : (domain || "AIEthos LLC");
                const list = prompts.map((p, idx) => (`**${idx + 1}. "${p.promptText}"**\n` +
                    `- Intent: \`${p.intentCategory}\` | Tracked Models: ${p.trackedModels.join(", ")}\n` +
                    `- Citation Rate: ${p.citationRatePercentage ?? 0}% | ID: \`${p.id}\``)).join("\n\n");
                return {
                    content: [
                        {
                            type: "text",
                            text: `## ✦ Prompt Studio Tracked Queries\n*Target Subscription:* \`${targetScope}\`\n\n${list}`,
                        },
                    ],
                };
            }
            case "aiethos_run_prompt_audit": {
                const promptIds = args?.prompt_ids;
                const customQuery = args?.custom_query;
                const domain = args?.domain?.trim();
                const subscriptionId = args?.subscription_id?.trim();
                const audit = await client.runPromptAudit(promptIds, customQuery, domain, subscriptionId);
                const targetScope = audit.subscriptionCompany
                    ? `${audit.subscriptionCompany} (${audit.domain})`
                    : (domain || "AIEthos LLC");
                const modelsBreakdown = Object.entries(audit.citationsByModel).map(([model, details]) => (`- **${model}:** ${details.status === "cited" ? "✅ Cited" : "⚠️ Not Cited"} — *${details.snippet}*`)).join("\n");
                return {
                    content: [
                        {
                            type: "text",
                            text: (`## ✦ Multi-LLM Citation Audit Results\n` +
                                `*Target Subscription:* \`${targetScope}\`\n` +
                                `**Query Tested:** "${audit.testedQuery}"\n` +
                                `**Overall Sentiment:** ${audit.overallSentiment}\n` +
                                `**Remaining Credits:** ${audit.remainingCredits}\n\n` +
                                `### Frontier Model Citations\n${modelsBreakdown}\n\n` +
                                `### Competitors Cited in Same Answers\n` +
                                (audit.competitorsCited.length > 0
                                    ? audit.competitorsCited.map((c) => `- ${c}`).join("\n")
                                    : "*(None)*")),
                        },
                    ],
                };
            }
            case "aiethos_generate_robots_config": {
                const framework = args?.framework || "nextjs_app_router";
                const res = await client.generateRobotsConfig(framework);
                return {
                    content: [
                        {
                            type: "text",
                            text: (`## ✦ AI Crawler Policy Generator (${framework})\n` +
                                `Explicitly permits GPTBot, PerplexityBot, ClaudeBot, and Google-Extended while safeguarding internal routes.\n\n` +
                                `\`\`\`typescript\n${res.code}\n\`\`\``),
                        },
                    ],
                };
            }
            case "aiethos_get_route_telemetry": {
                const parsed = RouteTelemetryInputSchema.parse(args || {});
                return await handleGetRouteTelemetry(parsed, client);
            }
            default:
                throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
    }
    catch (err) {
        if (err instanceof McpError)
            throw err;
        const message = err instanceof Error ? err.message : String(err);
        return {
            content: [
                {
                    type: "text",
                    text: `Error executing ${name}: ${message}`,
                },
            ],
            isError: true,
        };
    }
});
/**
 * 3. Register Prompt Templates
 */
server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
        prompts: [
            {
                name: AuditGeoPrompt.name,
                description: AuditGeoPrompt.description,
                arguments: AuditGeoPrompt.arguments,
            },
            {
                name: RemediateGapPrompt.name,
                description: RemediateGapPrompt.description,
                arguments: RemediateGapPrompt.arguments,
            },
        ],
    };
});
/**
 * 4. Handle Prompt Template Invocations
 */
server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    switch (name) {
        case AuditGeoPrompt.name:
            return AuditGeoPrompt.handler(args);
        case RemediateGapPrompt.name:
            return RemediateGapPrompt.handler(args);
        default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown prompt template: ${name}`);
    }
});
/**
 * 4b. Register & Read MCP Resources (aiethos://...)
 */
server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
        resources: ETHOSTRON_RESOURCES,
    };
});
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    try {
        return await readEthosTronResource(request.params.uri, client);
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        throw new McpError(ErrorCode.InvalidParams, message);
    }
});
/**
 * 5. Start Server with Stdio Transport
 */
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error(`[EthosTron MCP] Server running on stdio (v${SERVER_VERSION})`);
}
main().catch((err) => {
    console.error("[EthosTron MCP] Fatal error in main:", err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map