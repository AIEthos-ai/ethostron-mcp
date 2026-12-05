/**
 * Tool: aiethos_compile_llms_manifest (Free / Local-First)
 * Scans a local web repository (Next.js App/Pages Router, Astro, SvelteKit, static HTML)
 * to map public routes, inspect JSON-LD & robots directives, detect drift against existing
 * public/llms.txt, and synthesize a tight priority-ordered llms.txt manifest.
 */
import { z } from "zod";
export declare const CompileLlmsManifestInputSchema: z.ZodObject<{
    workspace_root: z.ZodOptional<z.ZodString>;
    base_url: z.ZodOptional<z.ZodString>;
    write_file: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    write_file: boolean;
    workspace_root?: string | undefined;
    base_url?: string | undefined;
}, {
    workspace_root?: string | undefined;
    base_url?: string | undefined;
    write_file?: boolean | undefined;
}>;
export type CompileLlmsManifestInput = z.infer<typeof CompileLlmsManifestInputSchema>;
export interface DiscoveredRoute {
    route: string;
    filePath: string;
    hasJsonLd: boolean;
    titleHint: string;
    priorityRank: number;
}
export declare function compileLlmsManifest(input: CompileLlmsManifestInput): Promise<{
    root: string;
    baseUrl: string;
    pkgName: string;
    pkgVersion: string;
    routes: DiscoveredRoute[];
    robotsStatus: string;
    existingLlmsPresent: boolean;
    uncoveredRoutes: string[];
    missingJsonLdRoutes: string[];
    versionDrift: boolean;
    generatedManifest: string;
    wroteFile: boolean;
}>;
export declare function handleCompileLlmsManifest(input: CompileLlmsManifestInput): Promise<{
    content: {
        type: "text";
        text: string;
    }[];
}>;
