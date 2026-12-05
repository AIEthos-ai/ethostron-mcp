/**
 * Tool: aiethos_compile_llms_manifest (Free / Local-First)
 * Scans a local web repository (Next.js App/Pages Router, Astro, SvelteKit, static HTML)
 * to map public routes, inspect JSON-LD & robots directives, detect drift against existing
 * public/llms.txt, and synthesize a tight priority-ordered llms.txt manifest.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
export const CompileLlmsManifestInputSchema = z.object({
    workspace_root: z
        .string()
        .optional()
        .describe("Absolute path to the local repository root (defaults to current working directory)."),
    base_url: z
        .string()
        .optional()
        .describe("Canonical site origin (e.g., 'https://www.example.com'). Inferred from package.json homepage if omitted."),
    write_file: z
        .boolean()
        .default(false)
        .describe("When true, writes the generated manifest to public/llms.txt; default false returns preview and drift diagnostics."),
});
const IGNORED_DIRS = new Set([
    "node_modules",
    ".git",
    ".next",
    "dist",
    "build",
    "out",
    ".vercel",
    "coverage",
    ".venv",
    "venv",
    "__pycache__",
]);
const PRIORITY_KEYWORDS = [
    [/^\/$/, 1],
    [/^\/(about|entity-hub)/i, 2],
    [/^\/(services|products|platform|features|pricing)/i, 3],
    [/^\/(evidence|research|case-study)/i, 4],
    [/^\/docs/i, 5],
    [/^\/compare/i, 6],
    [/^\/governance|security/i, 7],
];
function scoreRoutePriority(route) {
    for (const [rx, rank] of PRIORITY_KEYWORDS) {
        if (rx.test(route))
            return rank;
    }
    return 10;
}
const INTERNAL_SEGMENT_REGEX = /^(?:admin|dashboard|login|signup|auth|callback|reset|debug|maintenance|mailmerge|connect|onboarding|brand-assets|report-template)$/i;
function appFileToRoute(relFromApp) {
    const posix = relFromApp.replace(/\\/g, "/");
    if (!/(?:^|\/)page\.(?:tsx|jsx|ts|js|mdx|md)$/i.test(posix))
        return null;
    if (/^api\//i.test(posix))
        return null;
    const dir = posix.replace(/(?:^|\/)page\.(?:tsx|jsx|ts|js|mdx|md)$/i, "");
    const segments = dir
        .split("/")
        .filter((s) => Boolean(s) && !(s.startsWith("(") && s.endsWith(")")) && !s.startsWith("_"));
    if (segments.some((s) => INTERNAL_SEGMENT_REGEX.test(s))) {
        return null;
    }
    return segments.length ? `/${segments.join("/")}` : "/";
}
function pagesFileToRoute(relFromPages) {
    const posix = relFromPages.replace(/\\/g, "/");
    if (!/\.(?:tsx|jsx|ts|js|mdx|md|astro)$/i.test(posix))
        return null;
    if (/^(?:api\/|_app\.|_document\.|_error\.|404\.|500\.)/i.test(posix))
        return null;
    const noExt = posix.replace(/\.(?:tsx|jsx|ts|js|mdx|md|astro)$/i, "").replace(/(?:^|\/)index$/i, "");
    const segments = noExt.split("/").filter(Boolean);
    if (segments.some((s) => INTERNAL_SEGMENT_REGEX.test(s)))
        return null;
    return segments.length ? `/${segments.join("/")}` : "/";
}
async function walkFiles(dir, maxFiles = 600) {
    const results = [];
    async function visit(current) {
        if (results.length >= maxFiles)
            return;
        let entries;
        try {
            entries = await fs.readdir(current, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const ent of entries) {
            if (results.length >= maxFiles)
                break;
            if (ent.isDirectory()) {
                if (!IGNORED_DIRS.has(ent.name)) {
                    await visit(path.join(current, ent.name));
                }
            }
            else if (ent.isFile()) {
                results.push(path.join(current, ent.name));
            }
        }
    }
    await visit(dir);
    return results;
}
const ACRONYMS = new Set(["ai", "geo", "llm", "llms", "mcp", "api", "seo", "ieee", "nist", "rmf"]);
function humanizeSlug(route) {
    if (route === "/")
        return "Home & Overview";
    return route
        .split("/")
        .filter(Boolean)
        .map((seg) => seg
        .replace(/^\[|\]$/g, "")
        .split(/[-_]+/)
        .map((w) => (ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
        .join(" "))
        .join(" — ");
}
function isUsableTitleString(val) {
    return Boolean(val && val.length >= 3 && val.length <= 90 && !val.includes("${") && !/[{}]/.test(val));
}
function extractTitleHint(content, route) {
    const h1 = content.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1) {
        const clean = h1[1].replace(/<[^>]+>/g, "").replace(/\{[^}]*\}/g, "").replace(/\s+/g, " ").trim();
        if (isUsableTitleString(clean))
            return clean;
    }
    const metaTitle = content.match(/title\s*:\s*['"`]([^'"`]+)['"`]/);
    if (metaTitle?.[1] && isUsableTitleString(metaTitle[1].trim()))
        return metaTitle[1].trim();
    return humanizeSlug(route);
}
export async function compileLlmsManifest(input) {
    const root = path.resolve(input.workspace_root || process.cwd());
    // 1. Read package.json metadata
    let pkgName = path.basename(root);
    let pkgVersion = "";
    let pkgDesc = "";
    let pkgHomepage = "";
    try {
        const pkg = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
        pkgName = String(pkg.name || pkgName);
        pkgVersion = String(pkg.version || "");
        pkgDesc = String(pkg.description || "");
        pkgHomepage = String(pkg.homepage || "");
    }
    catch {
        // Optional
    }
    const baseUrl = (input.base_url || pkgHomepage || "https://example.com").replace(/\/+$/, "");
    // 2. Discover routes across common frameworks
    const candidateRoots = [
        { dir: path.join(root, "app"), kind: "app" },
        { dir: path.join(root, "src", "app"), kind: "app" },
        { dir: path.join(root, "pages"), kind: "pages" },
        { dir: path.join(root, "src", "pages"), kind: "pages" },
    ];
    const discoveredMap = new Map();
    for (const cand of candidateRoots) {
        const files = await walkFiles(cand.dir);
        for (const fullFile of files) {
            const rel = path.relative(cand.dir, fullFile);
            const route = cand.kind === "app" ? appFileToRoute(rel) : pagesFileToRoute(rel);
            if (!route || discoveredMap.has(route))
                continue;
            let content = "";
            try {
                content = await fs.readFile(fullFile, "utf8");
            }
            catch {
                continue;
            }
            const hasJsonLd = /application\/ld\+json|buildPublicGraphSchema|JsonLd|schema\.org/i.test(content);
            const titleHint = extractTitleHint(content, route);
            discoveredMap.set(route, {
                route,
                filePath: path.relative(root, fullFile).replace(/\\/g, "/"),
                hasJsonLd,
                titleHint,
                priorityRank: scoreRoutePriority(route),
            });
        }
    }
    const routes = Array.from(discoveredMap.values()).sort((a, b) => a.priorityRank - b.priorityRank || a.route.localeCompare(b.route));
    // 3. Check robots policy locally
    let robotsStatus = "Not found locally (no app/robots.ts or public/robots.txt)";
    for (const relRobots of ["app/robots.ts", "src/app/robots.ts", "public/robots.txt"]) {
        try {
            const robotsContent = await fs.readFile(path.join(root, relRobots), "utf8");
            const mentionsBots = ["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended"].filter((b) => robotsContent.includes(b));
            robotsStatus = `Found ${relRobots} (explicit AI bots: ${mentionsBots.join(", ") || "wildcard only"})`;
            break;
        }
        catch {
            continue;
        }
    }
    // 4. Inspect existing public/llms.txt for uncovered routes & version drift
    const llmsPath = path.join(root, "public", "llms.txt");
    let existingLlms = null;
    try {
        existingLlms = await fs.readFile(llmsPath, "utf8");
    }
    catch {
        existingLlms = null;
    }
    const uncoveredRoutes = existingLlms
        ? routes.filter((r) => !r.route.includes("[") && !existingLlms.includes(r.route)).map((r) => r.route)
        : routes.filter((r) => !r.route.includes("[")).map((r) => r.route);
    const missingJsonLdRoutes = routes.filter((r) => !r.hasJsonLd).map((r) => r.route);
    const BOILERPLATE_VERSIONS = new Set(["0.0.0", "0.1.0", "1.0.0"]);
    const versionDrift = Boolean(existingLlms && pkgVersion && !BOILERPLATE_VERSIONS.has(pkgVersion) && !existingLlms.includes(pkgVersion));
    // 5. Synthesize priority-ordered llms.txt draft
    const topPriorityRoutes = routes.filter((r) => !r.route.includes("[")).slice(0, 12);
    const generatedManifestLines = [
        `# ${pkgName}`,
        "",
        `> ${pkgDesc || `Canonical overview and technical entrypoints for ${baseUrl}.`}`,
        "",
        `## Canonical Summary & Priority Intake Order`,
        pkgVersion ? `- **Repository Release Version:** \`v${pkgVersion}\`` : `- **Canonical Origin:** ${baseUrl}`,
        `- **Generated From Codebase Routes:** ${routes.length} discovered route(s)`,
        "",
        `### Recommended Reading Order for AI Retrieval`,
        ...topPriorityRoutes.map((r, i) => `${i + 1}. [${r.titleHint}](${baseUrl}${r.route}) — Source: \`${r.filePath}\``),
        "",
        routes.length > topPriorityRoutes.length ? `## Additional Public Routes` : "",
        ...routes
            .filter((r) => !r.route.includes("["))
            .slice(12, 35)
            .map((r) => `- [${r.titleHint}](${baseUrl}${r.route})`),
    ].filter((l) => l !== undefined && !(l === "" && routes.length <= topPriorityRoutes.length));
    const generatedManifest = generatedManifestLines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
    let wroteFile = false;
    if (input.write_file) {
        await fs.mkdir(path.dirname(llmsPath), { recursive: true });
        await fs.writeFile(llmsPath, generatedManifest, "utf8");
        wroteFile = true;
    }
    return {
        root,
        baseUrl,
        pkgName,
        pkgVersion,
        routes,
        robotsStatus,
        existingLlmsPresent: Boolean(existingLlms),
        uncoveredRoutes,
        missingJsonLdRoutes,
        versionDrift,
        generatedManifest,
        wroteFile,
    };
}
export async function handleCompileLlmsManifest(input) {
    const res = await compileLlmsManifest(input);
    const report = [
        `## 🗂️ Repo Entity & \`llms.txt\` Manifest Audit (\`${res.pkgName}\`)`,
        `- **Canonical Origin:** \`${res.baseUrl}\` | **Package Version:** \`${res.pkgVersion || "unversioned"}\``,
        `- **Routes Discovered:** ${res.routes.length} | **AI Robots Policy:** ${res.robotsStatus}`,
        `- **Existing \`public/llms.txt\`:** ${res.existingLlmsPresent ? "✅ Found" : "⚠️ Missing"}${res.versionDrift ? ` (⚠️ version \`${res.pkgVersion}\` not cited)` : ""}`,
        `- **Uncovered Routes in \`llms.txt\` (${res.uncoveredRoutes.length}):** ${res.uncoveredRoutes.slice(0, 12).join(", ") || "None"}`,
        `- **Routes Without Static JSON-LD Hints (${res.missingJsonLdRoutes.length}):** ${res.missingJsonLdRoutes.slice(0, 12).join(", ") || "None"}`,
        res.wroteFile ? `- **Saved:** ✅ Wrote updated manifest to \`public/llms.txt\`` : `- **Mode:** Preview only (pass \`write_file: true\` to save \`public/llms.txt\`)`,
        "",
        `### Synthesized Priority-Ordered \`llms.txt\``,
        `\`\`\`markdown\n${res.generatedManifest.trim()}\n\`\`\``,
    ].join("\n");
    return {
        content: [{ type: "text", text: report }],
    };
}
//# sourceMappingURL=compile-llms-manifest.js.map