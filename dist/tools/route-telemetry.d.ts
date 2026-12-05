/**
 * Tool: aiethos_get_route_telemetry (Paid Plan Included — 0 credits)
 * Connects a route or local file path directly to BigQuery-synced GSC/GA4 AI-referral metrics,
 * live crawler hits, deduplicated Drift Sentinel alerts, and open prioritized remediations.
 */
import { z } from "zod";
import { EthosTronClient } from "../client.js";
export declare const RouteTelemetryInputSchema: z.ZodObject<{
    route: z.ZodOptional<z.ZodString>;
    file_path: z.ZodOptional<z.ZodString>;
    domain: z.ZodOptional<z.ZodString>;
    subscription_id: z.ZodOptional<z.ZodString>;
    window_days: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    window_days: number;
    domain?: string | undefined;
    subscription_id?: string | undefined;
    route?: string | undefined;
    file_path?: string | undefined;
}, {
    domain?: string | undefined;
    subscription_id?: string | undefined;
    route?: string | undefined;
    window_days?: number | undefined;
    file_path?: string | undefined;
}>;
export type RouteTelemetryInput = z.infer<typeof RouteTelemetryInputSchema>;
export declare function handleGetRouteTelemetry(input: RouteTelemetryInput, client: EthosTronClient): Promise<{
    content: {
        type: "text";
        text: string;
    }[];
}>;
