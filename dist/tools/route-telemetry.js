/**
 * Tool: aiethos_get_route_telemetry (Paid Plan Included — 0 credits)
 * Connects a route or local file path directly to BigQuery-synced GSC/GA4 AI-referral metrics,
 * live crawler hits, deduplicated Drift Sentinel alerts, and open prioritized remediations.
 */
import { z } from "zod";
export const RouteTelemetryInputSchema = z.object({
    route: z
        .string()
        .optional()
        .describe("Site route or URL (e.g., '/services', '/compare/aiethos-vs-scrunch', 'https://www.aiethos.ai/evidence')."),
    file_path: z
        .string()
        .optional()
        .describe("Local repository file path (e.g., 'app/compare/aiethos-vs-scrunch/page.tsx'); auto-normalized to a route."),
    domain: z
        .string()
        .optional()
        .describe("Optional subscription domain filter (e.g., 'aiethos.ai')."),
    subscription_id: z
        .string()
        .optional()
        .describe("Optional subscription account UUID."),
    window_days: z
        .number()
        .int()
        .min(1)
        .max(90)
        .default(30)
        .describe("Lookback window in days (1–90, default 30)."),
});
export async function handleGetRouteTelemetry(input, client) {
    const target = input.route?.trim() || input.file_path?.trim() || "/";
    const data = await client.getRouteTelemetry(target, input.domain, input.subscription_id, input.window_days);
    const m = data.metrics;
    const referrerLines = Object.entries(m.aiReferrersBreakdown);
    const botLines = Object.entries(m.crawlerBreakdown);
    const lines = [
        `## 📊 Route AI-Revenue & Telemetry: \`${data.normalizedRoute}\` (\`${data.domain}\`)`,
        `*Lookback:* ${m.windowDays} days | *Credits Charged:* 0 (Included on Paid Plans) | *Remaining Credits:* ${data.remainingCredits}`,
        "",
        `### 1. BigQuery Search & AI Referral Attribution (${m.metricRowsMatched} daily row(s))`,
        `- **GSC Impressions / Clicks / CTR:** ${m.gscImpressions} imp / ${m.gscClicks} clicks (${m.gscCtrPct}%)` +
            (m.zeroClickShiftSuspected ? " — ⚠️ **Zero-Click AI Shift Suspected**" : ""),
        `- **GA4 AI Referral Sessions / Conversions:** ${m.ga4AiReferralSessions} AI session(s) -> **${m.ga4Conversions} conversion(s)**`,
        referrerLines.length > 0
            ? `- **AI Referrer Breakdown:** ${referrerLines.map(([src, cnt]) => `\`${src}\`: ${cnt}`).join(", ")}`
            : `- **AI Referrer Breakdown:** None recorded in window`,
        m.topQueries.length > 0
            ? `- **Top Queries:** ${m.topQueries.slice(0, 5).map((q) => `"${q.query}" (${q.impressions})`).join(" | ")}`
            : "",
        "",
        `### 2. AI Crawler Hits (Edge Beacon + Daily Rollup)`,
        `- **Total Bot Hits:** ${m.crawlerBotHits} | **HTTP >=400 Errors:** ${m.crawlerErrorHits}`,
        botLines.length > 0
            ? `- **By Crawler:** ${botLines.map(([bot, cnt]) => `\`${bot}\`: ${cnt}`).join(", ")}`
            : `- **By Crawler:** No hits recorded`,
        "",
        `### 3. Open Drift Sentinel Alerts (${data.openAlerts.length})`,
        ...(data.openAlerts.length > 0
            ? data.openAlerts.map((al, i) => `${i + 1}. **[${al.severity.toUpperCase()}]** ${al.title} (seen **${al.occurrenceCount}x**${al.routeMatch ? ", exact route" : ", domain-wide"})\n   - Action: ${al.recommendedAction}`)
            : ["✅ No open drift alerts targeting this route."]),
        "",
        `### 4. Prioritized Open Remediations (${data.openRemediations.length})`,
        ...(data.openRemediations.length > 0
            ? data.openRemediations.map((rem, i) => `${i + 1}. **[${rem.priority.toUpperCase()} • ${rem.dynamicPriorityScore}/100]** ${rem.title} (${rem.routeMatch ? "exact route" : "domain"})\n   - Schema: \`${rem.recommendedSchema}\` | Fix command: \`aiethos_get_remediation_fix(remediation_id='${rem.id}')\``)
            : ["✅ No open remediation items pending."]),
    ].filter((l) => l !== "");
    return {
        content: [{ type: "text", text: lines.join("\n") }],
    };
}
//# sourceMappingURL=route-telemetry.js.map