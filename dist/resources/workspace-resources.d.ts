/**
 * MCP Resources (aiethos://...)
 * Exposes read-only GEO engineering rules (free) and authenticated workspace
 * telemetry/remediations/drift context (paid) directly to IDE agents.
 */
import { EthosTronClient } from "../client.js";
export interface McpResourceDescriptor {
    uri: string;
    name: string;
    description: string;
    mimeType: string;
}
export declare const ETHOSTRON_RESOURCES: McpResourceDescriptor[];
export declare function readEthosTronResource(uri: string, client: EthosTronClient): Promise<{
    contents: {
        uri: string;
        mimeType: string;
        text: string;
    }[];
}>;
