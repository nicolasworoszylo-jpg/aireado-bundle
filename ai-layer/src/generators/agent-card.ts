export interface AgentCardConfig {
  siteName: string
  siteDescription: string
  siteUrl: string
  version?: string
  mcpEnabled?: boolean
  skills?: AgentSkill[]
}

export interface AgentSkill {
  id: string
  name: string
  description: string
}

// A2A Agent Card spec v1.0 (a2aproject.github.io/A2A)
export interface AgentCard {
  schemaVersion: string
  name: string
  description: string
  url: string
  version: string
  capabilities: {
    streaming: boolean
    pushNotifications: boolean
    stateTransitionHistory: boolean
  }
  skills: Array<{
    id: string
    name: string
    description: string
    inputModes: string[]
    outputModes: string[]
  }>
  endpoints: {
    mcp?: string
    a2a?: string
    llmsTxt?: string
  }
}

const DEFAULT_SKILLS: AgentSkill[] = [
  {
    id: 'search_content',
    name: 'Search site content',
    description: 'Full-text search across all pages on this website',
  },
  {
    id: 'get_page',
    name: 'Get page content',
    description: 'Retrieve clean Markdown content of any page by URL',
  },
  {
    id: 'list_pages',
    name: 'List all pages',
    description: 'Get a structured list of all pages on this website',
  },
]

export function generateAgentCard(config: AgentCardConfig): AgentCard {
  const {
    siteName,
    siteDescription,
    siteUrl,
    version = '1.0.0',
    mcpEnabled = true,
    skills = DEFAULT_SKILLS,
  } = config

  const base = siteUrl.replace(/\/$/, '')

  return {
    schemaVersion: '1.0',
    name: siteName,
    description: siteDescription,
    url: base,
    version,
    capabilities: {
      streaming: mcpEnabled,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
    skills: skills.map(s => ({
      id: s.id,
      name: s.name,
      description: s.description,
      inputModes: ['text'],
      outputModes: ['text', 'data'],
    })),
    endpoints: {
      ...(mcpEnabled ? { mcp: `${base}/mcp` } : {}),
      a2a: `${base}/.well-known/agent-card.json`,
      llmsTxt: `${base}/llms.txt`,
    },
  }
}

export function agentCardToJson(card: AgentCard): string {
  return JSON.stringify(card, null, 2)
}
