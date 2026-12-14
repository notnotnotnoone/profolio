export type ProjectId =
  | 'flexrouter'
  | 'studio0'
  | 'completionist'
  | 'clamshell'
  | 'smarter-shuffle'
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
  /** YYYY-MM, the month of the repo's first commit */
  shipped: string
  primary: LinkSlot
  repo: LinkSlot
  palette: Palette
}

/** Other-projects cards carry a punchy summary, expanded README description, stack tags, and screenshot. */
export type ArchiveProject = Project & {
  line: string
  details: string
  stack: string[]
  screenshot: string
  screenshotAlt: string
}

const NO_LIVE: LinkSlot = { label: 'no live site' }
const repo = (name: string): LinkSlot => ({ label: 'Repo ↗', href: `https://github.com/notnotnotnoone/${name}` })

export const FLAGSHIPS: [Project, Project, Project] = [
  {
    id: 'flexrouter',
    name: 'flexrouter',
    shipped: '2026-05',
    primary: { label: 'Live ↗', href: 'https://notnotnotnoone.github.io/flexrouter/' },
    repo: repo('flexrouter'),
    // near-black, emerald, cyan, violet, coral
    palette: ['#0B0F14', '#10B981', '#22D3EE', '#8B5CF6', '#FF6B5B'],
  },
  {
    id: 'studio0',
    name: 'STUDIO/0',
    shipped: '2026-12',
    primary: { label: 'Live ↗', href: 'https://studio0-gamma.vercel.app' },
    repo: repo('studio0'),
    // white, tangerine, butter yellow, sky blue, mint
    palette: ['#FFFFFF', '#FF8A3D', '#FFE08A', '#7CC4FF', '#A8E6CF'],
  },
  {
    id: 'completionist',
    name: 'Completionist',
    shipped: '2026-09',
    primary: { label: 'Download ↗', href: 'https://github.com/notnotnotnoone/completionist/releases' },
    repo: repo('completionist'),
    // highway green, construction-cone amber, asphalt
    palette: ['#006B3F', '#FF9F1C', '#2B2D31', '#F4F1E8', '#5A5F66'],
  },
]

// Newest first (full first-commit date breaks same-month ties).
export const ARCHIVE: ArchiveProject[] = [
  {
    id: 'smarter-shuffle',
    name: 'Smarter Shuffle',
    line: 'A headless Spotify queue hijacker, multi-band discovery pool, and audio-forensics engine with a live 3D Song Galaxy.',
    details:
      'Hijacks active Spotify playback from desktop, mobile, or CarPlay while keeping a standing pool of near, mid, far, and forgotten-library tracks ready off the queue path. Grades scrub-back replays and skips with zero-LLM Rocchio taste math, runs locally or 24/7 on Modal T4 GPUs with MuQ-MuLan audio embeddings, and visualizes clusters as navigable solar systems and asteroid belts.',
    stack: ['Python 3.11', 'React 19 + R3F', 'MuQ-MuLan', 'Modal GPU', 'FastAPI'],
    screenshot: '/screenshots/smarter-shuffle.png',
    screenshotAlt: 'Smarter Shuffle 3D Song Galaxy showing solar-system clusters, Decision Log, and Next Pick scores',
    shipped: '2026-12',
    primary: NO_LIVE,
    repo: repo('smarter-shuffle'),
    palette: ['#0B0D14', '#4DE5C7', '#5EA2FF', '#FFB963', '#FF6B8B'],
  },
  {
    id: 'clamshell',
    name: 'Clamshell',
    line: 'Windows lid-shut companion that keeps your coding agent alive on battery while freezing bloat and holding your hotspot.',
    details:
      'Turns lid-shut into Coma Mode: caps CPU power to 25% (or 15% in Deep Coma), suspends background desktop bloat, pings your phone hotspot every 80 seconds so it never drops, and reaps orphaned headless browsers while protecting your terminal and agent ancestor chain. Includes a live TUI (coma tui), dry-run inspection, and a coma check hook that teaches agents to work heads-down without waiting.',
    stack: ['Go 1.26', 'Windows API', 'Bubble Tea TUI', 'Single Binary'],
    screenshot: '/screenshots/clamshell.png',
    screenshotAlt: 'Clamshell TUI displaying Normal Mode battery status and enter coma action',
    shipped: '2026-12',
    primary: NO_LIVE,
    repo: repo('clamshell'),
    palette: ['#131B2E', '#9EC5FF', '#F2A65A', '#34D399', '#1F2937'],
  },
  {
    id: 'clausbook',
    name: 'ClausBook',
    line: "Santa's 3D desk under the northern lights, where every object on the table opens a full interactive app.",
    details:
      'An offline, zero-build operating system built across 130+ pull requests with shared design tokens across every desk object. Pick up the Telescope for a 764-star Polar Observatory, the Book for a 3D Wishlist Globe, the Atlas for Santa Tracker, the Ticker for sprint telemetry, or Santa’s Laptop for ClausBook’s parody web (Elfdeed, Sleddit, Elfipedia, and Claus Street).',
    stack: ['HTML / CSS / JS', 'Three.js', 'Zero Build', 'Offline OS'],
    screenshot: '/screenshots/clausbook.png',
    screenshotAlt: "Santa's 3D desk under the northern lights with ClausBook, Telescope, Mug, and Santa Tracker",
    shipped: '2026-12',
    primary: { label: 'Live ↗', href: 'https://notnotnotnoone.github.io/santa-workplace/' },
    repo: repo('santa-workplace'),
    palette: ['#0E1B3D', '#C8102E', '#F5E6C8', '#3FD6A5', '#7A5CFF'],
  },
  {
    id: 'ytphone',
    name: 'ytphone',
    line: 'Downloads YouTube videos and playlists and beams them straight to your phone over Wi-Fi with a QR code.',
    details:
      'A single-file Windows Textual TUI powered by yt-dlp, Deno, and ffmpeg. Paste any video or playlist URL to convert tracks to cover-art-tagged MP3s or MP4s, bundle playlists into a resumable HTTP Range zip, skip deleted/private videos cleanly, and scan the terminal QR code on your phone—no cables, cloud, or companion app.',
    stack: ['Python 3.10+', 'Textual TUI', 'yt-dlp', 'ffmpeg', 'LAN HTTP'],
    screenshot: '/screenshots/ytphone.gif',
    screenshotAlt: 'ytphone terminal demo converting a playlist to MP3 and displaying a Wi-Fi QR code',
    shipped: '2026-12',
    primary: NO_LIVE,
    repo: repo('ytphone'),
    palette: ['#0C0C0C', '#FF3B30', '#F2F2F2', '#00C2A8', '#FFC857'],
  },
  {
    id: 'ai-sync',
    name: 'ai-sync',
    line: 'One hub for coding agents—syncs MCP servers, skills, and shared instructions across Claude, Codex, Gemini, and Opencode.',
    details:
      'Preview-first configuration hub living in ~/.ai-sync. Translates per-agent quirks (Gemini httpUrl, Opencode command arrays, Codex TOML), preserves destination-only skills additively, isolates provider-specific overlays, snapshots originals before every --apply with atomic rollback, and updates only managed instruction blocks.',
    stack: ['Python 3.11+', 'CLI', 'MCP Config', 'Atomic Backups'],
    screenshot: '/screenshots/ai-sync.png',
    screenshotAlt: 'ai-sync status and sync preview output across Claude, Codex, Gemini, and Opencode',
    shipped: '2026-10',
    primary: NO_LIVE,
    repo: repo('ai-sync'),
    palette: ['#10151C', '#4F8CFF', '#E8EDF3', '#34D399', '#F59E0B'],
  },
  {
    id: 'roadmap-gen',
    name: 'Roadmap-Gen',
    line: 'A zero-dependency, Git-versioned highway roadmap and task board built for AI agents to drive and humans to read offline.',
    details:
      'Drops a self-contained HTML/CSS/JS viewer (Highway Map + filterable IDE-style Task Board) and a stdlib Python CLI directly into any repo—no SaaS tabs, no bundler, works over file://. Includes five Day/Night themes (Evergreen, Blueprint, Neon, Minimal, Sunset), token-efficient agent briefings, and pre-commit roadmap validation.',
    stack: ['Python stdlib', 'HTML / CSS / JS', 'Offline file://', '5 Themes'],
    screenshot: '/screenshots/roadmap-gen.png',
    screenshotAlt: 'Roadmap-Gen Evergreen Highway Map showing destination sign, telemetry ticker, and milestone exits',
    shipped: '2026-10',
    primary: NO_LIVE,
    repo: repo('roadmap-gen'),
    palette: ['#1F2937', '#16A34A', '#FBBF24', '#F9FAFB', '#60A5FA'],
  },
  {
    id: 'stash',
    name: 'STASH',
    line: 'Personal AI inventory for storage boxes: photograph what is inside, browse 3D embedding maps, and ask grounded questions.',
    details:
      'Auto-seeds 2,111 demo items across 85 boxes in a Three.js UMAP/PCA 3D map with Light, Dark, and Simulation themes. Uses SQLite + sqlite-vec and token-budget nearest-first context fill (instead of brittle top-k) so any OpenAI-compatible or local Ollama model cites exact box IDs without hallucinating ownership.',
    stack: ['FastAPI', 'React + Three.js', 'sqlite-vec', 'PCA / UMAP'],
    screenshot: '/screenshots/stash.png',
    screenshotAlt: 'STASH 3D inventory map showing clustered storage box items and grounded chat bar',
    shipped: '2026-07',
    primary: NO_LIVE,
    repo: repo('stash'),
    palette: ['#1A1613', '#D9A441', '#F3E9D8', '#7FB069', '#B5543C'],
  },
  {
    id: 'agora',
    name: 'AGORA',
    line: 'Puts one moral dilemma to every free-tier LLM at once via flexrouter, streams their votes, and pits dissenters against the majority.',
    details:
      'A live Next.js showcase holding zero API keys—every request routes through local flexrouter using X-Flexrouter-Exclude so each model votes once with hedged racing and live failover traces. After streaming a TL;DR verdict, Round 2 locks minority and majority voters onto their exact models for a 5-turn Persuade or Symmetric debate.',
    stack: ['Next.js 16', 'TypeScript', 'SSE Streams', 'flexrouter'],
    screenshot: '/screenshots/agora.png',
    screenshotAlt: 'AGORA live run with consensus bar, per-model votes, failover traces, and Round 2 debate',
    shipped: '2026-05',
    primary: NO_LIVE,
    repo: repo('agora'),
    palette: ['#F2EBDD', '#8C2F39', '#2F4858', '#C9A227', '#5B8E7D'],
  },
]
