interface AILayerConfig {
    siteName: string;
    siteDescription: string;
    siteUrl: string;
    sitemapUrl?: string;
    cleanForAI?: boolean;
    mcpEnabled?: boolean;
    llmsTxtEnabled?: boolean;
    agentCardEnabled?: boolean;
    llmsTxtContent?: string;
    pages?: Array<{
        url: string;
        title: string;
        description?: string;
    }>;
}
declare function handleAILayerRequest(request: Request, config: AILayerConfig, fetchOrigin: (req: Request) => Promise<Response>): Promise<Response | null>;

export { type AILayerConfig, handleAILayerRequest };
