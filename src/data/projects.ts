export type ProjectId =
  | 'flexrouter'
  | 'studio0'
  | 'completionist'
  | 'agora'
  | 'stash'
  | 'ai-sync'
  | 'roadmap-gen'
  | 'ytphone'
  | 'clausbook'

/** No href = dimmed, non-clickable. */
export type LinkSlot = { label: string; href?: string }

export type Palette = [string, string, string, string, string]

export type Project = {
  id: ProjectId
  name: string
  line: string
  /** YYYY-MM, the month of the repo's first commit */
  shipped: string
  primary: LinkSlot
  repo: LinkSlot
  palette: Palette
}

const NO_LIVE: LinkSlot = { label: 'no live site' }
const repo = (name: string): LinkSlot => ({ label: 'Repo ↗', href: `https://github.com/notnotnotnoone/${name}` })

export const FLAGSHIPS: [Project, Project, Project] = [
  {
    id: 'flexrouter',
    name: 'flexrouter',
    line: 'Stacks free-tier LLM APIs behind one OpenAI-compatible local endpoint, with failover, key rotation and spend caps.',
    shipped: '2026-05',
    primary: { label: 'Live ↗', href: 'https://notnotnotnoone.github.io/' },
    repo: repo('flexrouter'),
    // near-black, emerald, cyan, violet, coral
    palette: ['#0B0F14', '#10B981', '#22D3EE', '#8B5CF6', '#FF6B5B'],
  },
  {
    id: 'studio0',
    name: 'STUDIO/0',
    line: 'A pixel-grid studio for building and testing AI-assisted work.',
    shipped: '2026-12',
    primary: { label: 'Live ↗', href: 'https://studio0-gamma.vercel.app' },
    repo: repo('studio0'),
    // white, tangerine, butter yellow, sky blue, mint
    palette: ['#FFFFFF', '#FF8A3D', '#FFE08A', '#7CC4FF', '#A8E6CF'],
  },
  {
    id: 'completionist',
    name: 'Completionist',
    line: 'Editor-style autocomplete for every Windows textbox: Tab to accept, Enter stays Enter.',
    shipped: '2026-09',
    primary: { label: 'Download ↗', href: 'https://github.com/notnotnotnoone/completionist/releases' },
    repo: repo('completionist'),
    // highway green, construction-cone amber, asphalt
    palette: ['#006B3F', '#FF9F1C', '#2B2D31', '#F4F1E8', '#5A5F66'],
  },
]

// Newest first (full first-commit date breaks same-month ties).
export const ARCHIVE: Project[] = [
  {
    id: 'clausbook',
    name: 'ClausBook',
    line: "Santa's 3D desk under the northern lights, where each object opens a small interactive app.",
    shipped: '2026-12',
    primary: { label: 'Live ↗', href: 'https://notnotnotnoone.github.io/santa-workplace/' },
    repo: repo('santa-workplace'),
    palette: ['#0E1B3D', '#C8102E', '#F5E6C8', '#3FD6A5', '#7A5CFF'],
  },
  {
    id: 'ytphone',
    name: 'ytphone',
    line: 'Downloads YouTube videos and playlists and sends them to your phone over Wi-Fi with a QR code.',
    shipped: '2026-12',
    primary: NO_LIVE,
    repo: repo('ytphone'),
    palette: ['#0C0C0C', '#FF3B30', '#F2F2F2', '#00C2A8', '#FFC857'],
  },
  {
    id: 'ai-sync',
    name: 'ai-sync',
    line: 'Syncs MCP servers, skills and instructions across Claude, Codex, Gemini and Opencode.',
    shipped: '2026-10',
    primary: NO_LIVE,
    repo: repo('ai-sync'),
    palette: ['#10151C', '#4F8CFF', '#E8EDF3', '#34D399', '#F59E0B'],
  },
  {
    id: 'roadmap-gen',
    name: 'Roadmap-Gen',
    line: 'A Git-versioned highway roadmap and task board with no dependencies, readable offline.',
    shipped: '2026-10',
    primary: NO_LIVE,
    repo: repo('roadmap-gen'),
    palette: ['#1F2937', '#16A34A', '#FBBF24', '#F9FAFB', '#60A5FA'],
  },
  {
    id: 'stash',
    name: 'STASH',
    line: 'An inventory for storage boxes: photograph them, browse items on a 3D map, and ask questions about what is inside.',
    shipped: '2026-07',
    primary: NO_LIVE,
    repo: repo('stash'),
    palette: ['#1A1613', '#D9A441', '#F3E9D8', '#7FB069', '#B5543C'],
  },
  {
    id: 'agora',
    name: 'AGORA',
    line: 'Puts one moral dilemma to many free-tier LLMs at once, shows their votes, and lets the dissenters debate.',
    shipped: '2026-05',
    primary: NO_LIVE,
    repo: repo('agora'),
    palette: ['#F2EBDD', '#8C2F39', '#2F4858', '#C9A227', '#5B8E7D'],
  },
]
