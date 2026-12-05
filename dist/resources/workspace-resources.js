/**
 * MCP Resources (aiethos://...)
 * Exposes read-only GEO engineering rules (free) and authenticated workspace
 * telemetry/remediations/drift context (paid) directly to IDE agents.
 */
import { CONFIG } from "../config.js";
export const ETHOSTRON_RESOURCES = [
    {
        uri: "aiethos://rules/geo-inverted-pyramid",
        name: "EthosTron GEO Engineering Standard",
        description: "Static GEO ruleset covering 45–65 word Inverted Pyramid leads, zero-deictic extractability, Schema.org @id/sameAs graphs, and AI crawler policies.",
        mimeType: "text/markdown",
    },
    {
        uri: "aiethos://workspace/canonical-facts",
        name: "Workspace Canonical Facts & Glamdring Baseline",
        description: "[PAID TIER] Verified brand identity, audit score, Glamdring score, and grounded assertions from your AIEthos workspace to prevent LLM hallucinations.",
        mimeType: "application/json",
    },
    {
        uri: "aiethos://workspace/open-remediations",
        name: "Workspace Open Remediations",
        description: "[PAID TIER] Live ranked list of open GEO remediation items synced from your AIEthos dashboard.",
        mimeType: "application/json",
    },
    {
        uri: "aiethos://workspace/drift-alerts",
        name: "Workspace Active Drift Sentinel Alerts",
        description: "[PAID TIER] Active citation drift, AI referral drop, and competitor incursion alerts including occurrence_count.",
        mimeType: "application/json",
    },
];
const STATIC_GEO_RULES_MARKDOWN = `# EthosTron GEO Engineering Standard

1. **Direct-Answer Inverted Pyramid Beneath \`<h1>\`**:
   - Place a definitive 45–65 word lead block immediately beneath the primary \`<h1>\`.
   - Sentence 1 defines the entity name and exact category.
   - Sentence 2 cites concrete technical capabilities, metrics, or architectural traits grounded in primary repo docs.
   - Avoid deictic words ("above", "below", "on this page", "this page") so snippets extract cleanly standalone.

2. **Crawler & Static SSR Integrity**:
   - Permit \`GPTBot\`, \`PerplexityBot\`, \`ClaudeBot\`, and \`Google-Extended\` in \`robots.txt\` / \`app/robots.ts\`.
   - Render canonical definitions, headings, and JSON-LD in static server HTML (SSR/SSG) rather than client-only JS.

3. **Schema.org Microdata & Entity Disambiguation**:
   - Emit valid \`application/ld+json\` graphs using stable \`@id\` URIs and authoritative \`sameAs\` links (GitHub, npm, Wikidata, Crunchbase, LinkedIn).

4. **Glamdring Deterministic Scoring (WP-02)**:
   - \`Composite = 0.30 * GVI + 0.25 * GTI + 0.20 * GEI + 0.25 * GCI\`
`;
export async function readEthosTronResource(uri, client) {
    if (uri === "aiethos://rules/geo-inverted-pyramid") {
        return {
            contents: [
                {
                    uri,
                    mimeType: "text/markdown",
                    text: STATIC_GEO_RULES_MARKDOWN,
                },
            ],
        };
    }
    if (uri === "aiethos://workspace/canonical-facts" ||
        uri === "aiethos://workspace/open-remediations" ||
        uri === "aiethos://workspace/drift-alerts") {
        if (!CONFIG.apiKey && !client.hasApiKey()) {
            return {
                contents: [
                    {
                        uri,
                        mimeType: "application/json",
                        text: JSON.stringify({
                            error: "AIETHOS_API_KEY not configured",
                            message: `Set AIETHOS_API_KEY to access ${uri}, or activate your domain at ${CONFIG.activationUrl}.`,
                        }, null, 2),
                    },
                ],
            };
        }
        const ctx = await client.getWorkspaceContext();
        if (uri === "aiethos://workspace/canonical-facts") {
            return {
                contents: [
                    {
                        uri,
                        mimeType: "application/json",
                        text: JSON.stringify({
                            companyName: ctx.companyName,
                            domain: ctx.domain,
                            website: ctx.website,
                            plan: ctx.plan,
                            latestAuditScore: ctx.latestAuditScore,
                            latestAuditDate: ctx.latestAuditDate,
                            glamdringCompositeScore: ctx.glamdringCompositeScore,
                            glamdringGradeTier: ctx.glamdringGradeTier,
                            verifiedFacts: ctx.verifiedFacts,
                        }, null, 2),
                    },
                ],
            };
        }
        if (uri === "aiethos://workspace/open-remediations") {
            return {
                contents: [
                    {
                        uri,
                        mimeType: "application/json",
                        text: JSON.stringify({
                            domain: ctx.domain,
                            count: ctx.openRemediations.length,
                            remediations: ctx.openRemediations,
                        }, null, 2),
                    },
                ],
            };
        }
        return {
            contents: [
                {
                    uri,
                    mimeType: "application/json",
                    text: JSON.stringify({
                        domain: ctx.domain,
                        count: ctx.openAlerts.length,
                        alerts: ctx.openAlerts,
                    }, null, 2),
                },
            ],
        };
    }
    throw new Error(`Unknown EthosTron resource URI: ${uri}`);
}
//# sourceMappingURL=workspace-resources.js.map