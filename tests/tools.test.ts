import { describe, it, expect, vi, beforeEach } from "vitest";
import { GeoQuickscanInputSchema, handleGeoQuickscan } from "../src/tools/geo-quickscan.js";
import { PreviewFixInputSchema, handlePreviewFix } from "../src/tools/preview-fix.js";
import { CheckCitationsInputSchema, handleCheckCitations } from "../src/tools/check-citations.js";
import { EthosTronClient } from "../src/client.js";

describe("EthosTron MCP Tools (Zero-Knowledge Thin Client)", () => {
  let client: EthosTronClient;

  beforeEach(() => {
    // Mock global fetch to return structured backend responses
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/public/mcp/quickscan")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            domain: "example.com",
            url: "https://example.com",
            geo_score: 72,
            crawler_status: { gptBot: "allowed", perplexityBot: "allowed", claudeBot: "allowed", googleExtended: "allowed" },
            schema_health: { hasJsonLd: true, detectedTypes: ["Organization"], missingRecommendedTypes: [] },
            direct_answer_readability: { invertedPyramidDetected: true, openingParagraphWordCount: 52, status: "optimal", recommendation: "Good" },
            critical_gaps: [],
            claim_url: "https://aiethos.ai/activate?domain=example.com",
          }),
        });
      }

      if (url.includes("/public/mcp/preview-fix")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            topic: "Deterministic Hallucination Prevention",
            target_url: "https://example.com/solutions/security",
            synthesized_markdown: "#### Proposed Foundational Inverted Pyramid Lead:\nExample Corp delivers deterministic security.",
            word_count: 52,
            recommended_schema: "Organization",
            winning_topology_applied: "entity_definition",
            activation_url: "https://aiethos.ai/activate?claim_token=test",
            quality_evaluation: { groundingStatus: "Empirically Verified On-Page" },
          }),
        });
      }

      if (url.includes("/public/mcp/check-citations")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            brand_name: "Logan Family Properties",
            industry_category: "Property Management",
            citation_share_estimate: "75%",
            top_competitors_cited: ["AppFolio", "Buildium"],
            recent_model_presence: { openai: true, gemini: true, claude: true },
            claim_url: "https://aiethos.ai/activate",
          }),
        });
      }

      if (url.includes("/api/v1/mcp/audits/deep")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            job_id: "job_deep_test_1",
            status: "processing",
            estimated_duration_seconds: 90,
            pages_targeted: 250,
            plan_tier: "Enterprise Plan",
            plan_page_limit: 250,
            dashboard_live_url: "https://aiethos.ai/dashboard/audits",
            polling_instruction: "Poll aiethos_check_job_status(job_id='job_deep_test_1')",
            remaining_credits: 900,
          }),
        });
      }

      if (url.includes("/api/v1/mcp/remediations")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            {
              id: "rem_101",
              title: "Expand Homepage Inverted Pyramid Lead",
              description: "Lead is too short.",
              priority: "high",
              status: "planned",
              dynamic_priority_score: 92,
              remediation_action: "ADD_FOUNDATIONAL_BLOCK",
              recommended_schema: "Organization",
              target_page_url: "https://example.com",
            },
          ]),
        });
      }

      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    client = new EthosTronClient("http://mock-backend", "ae_live_mock_token_for_tests");
  });

  it("should validate and execute aiethos_geo_quickscan via backend client", async () => {
    const input = GeoQuickscanInputSchema.parse({
      url: "https://example.com",
      brand_name: "Example Corp",
    });

    const result = await handleGeoQuickscan(input, client);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    expect(result.content[0].text).toContain("AI Ethos GEO Quick-Scan: `example.com`");
    expect(result.content[0].text).toContain("**Overall GEO Readiness Score:** 72 / 100");
    expect(result.content[0].text).toContain("Claim Your Domain on AI Ethos");
  });

  it("should validate and execute aiethos_preview_ethostron_fix via backend client", async () => {
    const input = PreviewFixInputSchema.parse({
      url: "https://example.com/solutions/security",
      gap_topic: "Deterministic Hallucination Prevention",
      intent_category: "definitive_architecture",
    });

    const result = await handlePreviewFix(input, client);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].text).toContain("EthosTron Live Sample Auto-Fix");
    expect(result.content[0].text).toContain("**Recommended Schema.org Type:** `Organization`");
    expect(result.content[0].text).toContain("**Factual Grounding Status:** ✅ `Empirically Verified On-Page`");
  });

  it("should validate and execute aiethos_check_llm_citations with real competitor benchmark", async () => {
    const input = CheckCitationsInputSchema.parse({
      brand_name: "Logan Family Properties",
      industry_category: "Property Management",
    });

    const result = await handleCheckCitations(input, client);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].text).toContain("AI Ethos LLM Citation Benchmark: `Logan Family Properties`");
    expect(result.content[0].text).toContain("AppFolio");
  });

  it("should execute paid tool listRemediations with active API key", async () => {
    const remediations = await client.listRemediations("high", 5);
    expect(remediations).toHaveLength(1);
    expect(remediations[0].title).toBe("Expand Homepage Inverted Pyramid Lead");
    expect(remediations[0].dynamicPriorityScore).toBe(92);
  });

  it("should omit max_pages on dispatchDeepScan when not provided so backend resolves tier limits", async () => {
    const job = await client.dispatchDeepScan(undefined, false);
    expect(job.pagesTargeted).toBe(250);
    expect(job.planTier).toBe("Enterprise Plan");
    expect(job.planPageLimit).toBe(250);

    const fetchMock = global.fetch as unknown as ReturnType<typeof vi.fn>;
    const lastCall = fetchMock.mock.calls.at(-1);
    const body = JSON.parse(String(lastCall?.[1]?.body || "{}"));
    expect(body).not.toHaveProperty("max_pages");
    expect(body.include_subdomains).toBe(false);

    await client.dispatchDeepScan(40, true);
    const explicitCall = fetchMock.mock.calls.at(-1);
    const explicitBody = JSON.parse(String(explicitCall?.[1]?.body || "{}"));
    expect(explicitBody.max_pages).toBe(40);
    expect(explicitBody.include_subdomains).toBe(true);
  });

  it("should simulate JS-disabled bot view and flag CSR blindspots & optimal leads", async () => {
    const { SimulateBotViewInputSchema, handleSimulateBotView } = await import("../src/tools/simulate-bot-view.js");

    const csrInput = SimulateBotViewInputSchema.parse({
      html: '<html><head><title>CSR App</title></head><body><div id="__next"></div><script src="/a.js"></script><script src="/b.js"></script><script src="/c.js"></script><script src="/d.js"></script></body></html>',
      bot_agent: "GPTBot",
      compare_rendered_text: "AIEthos enterprise GEO pricing plans start at $39 per month for multi-model tracking and remediation.",
    });
    const csrResult = await handleSimulateBotView(csrInput);
    expect(csrResult.content[0].text).toContain("RAG-Eye Bot X-Ray");
    expect(csrResult.content[0].text).toContain("Empty SPA/SSR hydration root container");
    expect(csrResult.content[0].text).toContain("Client-JS Blindspot");

    const optimalWords = Array.from({ length: 50 }, (_, i) => `word${i}`).join(" ");
    const ssrInput = SimulateBotViewInputSchema.parse({
      html: `<html><head><title>SSR Page</title><link rel="canonical" href="https://example.com/pricing"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","@id":"https://example.com/pricing#product"}</script></head><body><h1>Pricing</h1><p>${optimalWords}</p></body></html>`,
      bot_agent: "PerplexityBot",
    });
    const ssrResult = await handleSimulateBotView(ssrInput);
    expect(ssrResult.content[0].text).toContain("50 words (**OPTIMAL**");
    expect(ssrResult.content[0].text).toContain("Product");
  });

  it("should compile local Next.js repo routes into priority-ordered llms.txt and detect version drift", async () => {
    const os = await import("node:os");
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const { CompileLlmsManifestInputSchema, handleCompileLlmsManifest } = await import("../src/tools/compile-llms-manifest.js");

    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "ethostron-llms-"));
    try {
      await fs.writeFile(
        path.join(tmpRoot, "package.json"),
        JSON.stringify({ name: "demo-site", version: "2.1.0", homepage: "https://demo.example.com" }),
        "utf8"
      );
      await fs.mkdir(path.join(tmpRoot, "app", "(marketing)", "services"), { recursive: true });
      await fs.mkdir(path.join(tmpRoot, "app", "debug", "email-previews"), { recursive: true });
      await fs.mkdir(path.join(tmpRoot, "app", "governance", "glamdring"), { recursive: true });
      await fs.writeFile(
        path.join(tmpRoot, "app", "page.tsx"),
        `export default function Home() { return <main><h1>Demo Home</h1></main>; }`,
        "utf8"
      );
      await fs.writeFile(
        path.join(tmpRoot, "app", "(marketing)", "services", "page.tsx"),
        `export default function Services() { return <main><h1>Enterprise Services</h1><script type="application/ld+json">{}</script></main>; }`,
        "utf8"
      );
      await fs.writeFile(
        path.join(tmpRoot, "app", "debug", "email-previews", "page.tsx"),
        `export default function Debug() { return <main><h1>Debug</h1></main>; }`,
        "utf8"
      );
      await fs.writeFile(
        path.join(tmpRoot, "app", "governance", "glamdring", "page.tsx"),
        `export const metadata = { title: \`\${PAPER_TITLE} | Demo\` }; export default function Glam() { return <div />; }`,
        "utf8"
      );
      await fs.mkdir(path.join(tmpRoot, "public"), { recursive: true });
      await fs.writeFile(path.join(tmpRoot, "public", "llms.txt"), `# demo-site v1.0.0\n- /\n`, "utf8");

      const parsed = CompileLlmsManifestInputSchema.parse({ workspace_root: tmpRoot, write_file: false });
      const res = await handleCompileLlmsManifest(parsed);
      expect(res.content[0].text).toContain("version `2.1.0` not cited");
      expect(res.content[0].text).toContain("/services");
      expect(res.content[0].text).toContain("https://demo.example.com/services");
      expect(res.content[0].text).not.toContain("/debug/email-previews");
      expect(res.content[0].text).not.toContain("${PAPER_TITLE}");
      expect(res.content[0].text).toContain("Governance — Glamdring");
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("should execute aiethos_get_route_telemetry and read EthosTron MCP resources", async () => {
    const { RouteTelemetryInputSchema, handleGetRouteTelemetry } = await import("../src/tools/route-telemetry.js");
    const { ETHOSTRON_RESOURCES, readEthosTronResource } = await import("../src/resources/workspace-resources.js");

    const origFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/api/v1/mcp/telemetry/route")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            normalized_route: "/evidence",
            domain: "aiethos.ai",
            credits_deducted: 0,
            remaining_credits: 500,
            metrics: {
              window_days: 30,
              metric_rows_matched: 12,
              gsc_impressions: 620,
              gsc_clicks: 7,
              gsc_ctr_pct: 1.13,
              ga4_page_views: 55,
              ga4_sessions: 40,
              ga4_ai_referral_sessions: 14,
              ga4_conversions: 3,
              ai_referrers_breakdown: { "chatgpt.com": 10, "perplexity.ai": 4 },
              top_queries: [{ query: "bigquery geo telemetry", impressions: 80 }],
              crawler_bot_hits: 22,
              crawler_breakdown: { GPTBot: 14, PerplexityBot: 8 },
              crawler_error_hits: 0,
              zero_click_shift_suspected: true,
            },
            open_alerts: [
              {
                id: "al-1",
                anomaly_type: "competitor_incursion",
                severity: "warning",
                title: "Competitor Citation Incursion",
                target_url: "https://www.aiethos.ai/evidence",
                occurrence_count: 4,
                recommended_action: "Publish schema proof.",
                route_match: true,
              },
            ],
            open_remediations: [],
          }),
        });
      }
      if (url.includes("/api/v1/mcp/workspace/context")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            organization_id: "org-1",
            company_name: "AIEthos LLC",
            domain: "aiethos.ai",
            website: "https://www.aiethos.ai",
            verified_facts: ["Canonical Entity: AIEthos LLC (https://www.aiethos.ai)"],
            open_remediations: [],
            open_alerts: [],
          }),
        });
      }
      return origFetch(url as any);
    });

    try {
      const tel = await handleGetRouteTelemetry(
        RouteTelemetryInputSchema.parse({ file_path: "app/evidence/page.tsx", window_days: 30 }),
        client
      );
      expect(tel.content[0].text).toContain("Route AI-Revenue & Telemetry: `/evidence`");
      expect(tel.content[0].text).toContain("Zero-Click AI Shift Suspected");
      expect(tel.content[0].text).toContain("seen **4x**");

      expect(ETHOSTRON_RESOURCES).toHaveLength(4);
      const staticRes = await readEthosTronResource("aiethos://rules/geo-inverted-pyramid", client);
      expect(staticRes.contents[0].text).toContain("45–65 word");

      const wsRes = await readEthosTronResource("aiethos://workspace/canonical-facts", client);
      expect(wsRes.contents[0].text).toContain("AIEthos LLC");
    } finally {
      global.fetch = origFetch;
    }
  });
});
