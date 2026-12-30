export type ProjectId =
  | 'flexrouter'
  | 'studio0'
  | 'tokensuite'
  | 'tokenshare'
  | 'tokensolve'
  | 'tokenbuild'
  | 'completionist'
  | 'brain'
  | 'reshuffle'
  | 'audiostream'
  | 'coma'
  | 'ytphone'
  | 'synced'
  | 'roadmap'
  | 'farmtofridge'
  | 'stash'
  | 'agora'
  | 'projectos'
  | 'lynxhorizon'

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

/** One of the three apps in the Token Suite, which has a deck of its own below the first. */
export const TOKENSHARE: Project = {
  id: 'tokenshare',
  name: 'TokenShare',
  shipped: '2026-12',
  primary: { label: 'Download ↗', href: 'https://github.com/notnotnotnoone/tokenshare/releases/latest' },
  repo: repo('tokenshare'),
  // pale studio ground, then the friends' colours: orange, violet, green, blue
  palette: ['#E9E8EA', '#FF7A1A', '#9D74FF', '#8FD925', '#3FA9FF'],
}

/** The two that aren't out yet, so there is nothing to link to. */
const SOON = { primary: { label: 'Not out yet' }, repo: { label: 'No repo yet' } }

export const TOKENSOLVE: Project = {
  id: 'tokensolve',
  name: 'TokenSolve',
  shipped: '2026-12',
  ...SOON,
  // night, the line's orange, brick grey, the Referee's blue, Lean's white
  palette: ['#0B0B0D', '#FF8A2B', '#6D6D78', '#3A2BFF', '#EDEDF4'],
}

export const TOKENBUILD: Project = {
  id: 'tokenbuild',
  name: 'TokenBuild',
  shipped: '2026-12',
  ...SOON,
  // the night, then the crew's yellow, pink and green, and white
  palette: ['#1D1566', '#FFD84D', '#FF9AD5', '#7BE3A0', '#F4E9FF'],
}

/** The Token Suite's apps, in the order its deck shows them. */
export const SUITE = [TOKENSHARE, TOKENSOLVE, TOKENBUILD]

export const FLAGSHIPS: [Project, Project, Project, Project, Project] = [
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
    id: 'tokensuite',
    name: 'The Token Suite',
    shipped: '2026-12',
    // TokenShare is the only one of the three that is out.
    primary: { label: 'TokenShare ↗', href: TOKENSHARE.primary.href },
    repo: TOKENSHARE.repo,
    palette: TOKENSHARE.palette,
  },
  {
    id: 'completionist',
    name: 'Completionist',
    shipped: '2026-09',
    primary: { label: 'Download ↗', href: 'https://github.com/notnotnotnoone/completionist/releases' },
    repo: repo('completionist'),
    // highway green, construction-cone amber, asphalt
    palette: ['#006B3F', '#FF9F1C', '#1F9D6A', '#F4F1E8', '#5A5F66'],
  },
  {
    id: 'lynxhorizon',
    name: 'lynxhorizon-1',
    shipped: '2026-12',
    primary: { label: 'Weights ↗', href: 'https://huggingface.co/notnotnotnoone/lynxhorizon-1' },
    repo: repo('agent-eta'),
    // cobalt, chalk white, orange, cream, shaded cobalt
    palette: ['#1C3FB0', '#E8EDFF', '#FF6A3D', '#F5F0E6', '#3458CC'],
  },
]

// Strongest first. ytphone stays off the end: its red would run into the finale's orange.
export const ARCHIVE: ArchiveProject[] = [
  {
    id: 'projectos',
    name: 'ProjectOS',
    line: 'A map of your app’s ideas that shows which agent chat did what, and where you left off.',
    details:
      'A window onto your agents, not another runner: each chat reports in one command and becomes a sticker on every idea it touched. Ideas carry their current and next roadmap task, flowcharts show the choices worth arguing about, and a hackathon mode turns the same map into a shared board for a team.',
    stack: ['Node', 'React', 'TypeScript', 'Zero-dep server'],
    screenshot: '/screenshots/projectos.png',
    screenshotAlt: 'ProjectOS map with ideas, their current roadmap tasks, version buttons and agent chat stickers',
    shipped: '2026-12',
    primary: NO_LIVE,
    repo: repo('hackathonOS'),
    palette: ['#F7FBFD', '#2E7BFF', '#12263A', '#2DD4BF', '#FBBF24'],
  },
  {
    id: 'coma',
    name: 'coma',
    line: 'Windows lid-shut companion that keeps your coding agent alive on battery while freezing bloat and holding your hotspot.',
    details:
      'Turns lid-shut into Coma Mode: caps CPU power to 25% (or 15% in Deep Coma), suspends background desktop bloat, pings your phone hotspot every 80 seconds so it never drops, and reaps orphaned headless browsers while protecting your terminal and agent ancestor chain. Includes a live TUI (coma tui), dry-run inspection, and a coma check hook that teaches agents to work heads-down without waiting.',
    stack: ['Go 1.26', 'Windows API', 'Bubble Tea TUI', 'Single Binary'],
    screenshot: '/screenshots/coma.png',
    screenshotAlt: 'coma TUI displaying Normal Mode battery status and enter coma action',
    shipped: '2026-12',
    primary: NO_LIVE,
    repo: repo('clamshell'),
    palette: ['#131B2E', '#9EC5FF', '#F2A65A', '#34D399', '#1F2937'],
  },
  {
    id: 'reshuffle',
    name: 'reshuffle',
    line: 'A headless Spotify queue hijacker, multi-band discovery pool, and audio-forensics engine with a live 3D Song Galaxy.',
    details:
      'Hijacks active Spotify playback from desktop, mobile, or CarPlay while keeping a standing pool of near, mid, far, and forgotten-library tracks ready off the queue path. Grades scrub-back replays and skips with zero-LLM Rocchio taste math, runs locally or 24/7 on Modal T4 GPUs with MuQ-MuLan audio embeddings, and visualizes clusters as navigable solar systems and asteroid belts.',
    stack: ['Python 3.11', 'React 19 + R3F', 'MuQ-MuLan', 'Modal GPU', 'FastAPI'],
    screenshot: '/screenshots/reshuffle.png',
    screenshotAlt: 'reshuffle 3D Song Galaxy showing solar-system clusters, Decision Log, and Next Pick scores',
    shipped: '2026-12',
    primary: NO_LIVE,
    repo: repo('smarter-shuffle'),
    palette: ['#0B0D14', '#4DE5C7', '#5EA2FF', '#FFB963', '#FF6B8B'],
  },
  {
    id: 'audiostream',
    name: 'audiostream',
    line: 'Hear your PC through your phone. Scan one code, no app, no sign-up; the sound goes straight over your home Wi-Fi.',
    details:
      'The website sends Opus at 256 kbps through a sealed note held for a minute, while the Windows app streams raw audio at about 3 Mbps with no server at all. The phone page is a live view of the stream: a 3D sound landscape, delay held in reserve, the notes playing, stereo width, every 2.5 ms piece of sound, Wi-Fi arrivals, timing spread and a Fast-to-Smooth buffer that rides out freezes.',
    stack: ['Go', 'WebRTC', 'Opus', 'Web Audio', 'Windows app'],
    screenshot: '/screenshots/audiostream.png',
    screenshotAlt:
      "Audiostream's PC page with a QR code beside the phone's live sound landscape, delay, notes, stereo and buffer controls",
    shipped: '2026-12',
    primary: { label: 'Live ↗', href: 'https://audiostream-app.vercel.app' },
    repo: repo('audiostream'),
    palette: ['#14161A', '#E0530F', '#FFB24A', '#F0F1F4', '#1F6FD6'],
  },
  {
    id: 'brain',
    name: 'brain',
    line: 'A 362-million-parameter Llama-type model, fine-tuned to finish the word you are typing.',
    details:
      'Built for Completionist. 35 small language models filled in the same 600 blanks, four finalists were fine-tuned on 2 million tokens of real writing on one Colab T4, and SmolLM2-360M won: 185 keystrokes saved per 100 words, against 26 for a plain word list. It is small enough to run on a laptop CPU as a 271 MB file.',
    stack: ['PyTorch', 'LoRA', 'SmolLM2-360M', 'llama.cpp GGUF', 'Colab T4'],
    screenshot: '/screenshots/brain.png',
    screenshotAlt: 'the trained model finishing a sentence, beside a chart of keystrokes saved: word list 26, GPT-2 143, before training 178, after training 185',
    shipped: '2026-12',
    primary: { label: 'Weights ↗', href: 'https://huggingface.co/notnotnotnoone/completionist-brain' },
    repo: repo('completionist-brain'),
    palette: ['#17112B', '#B79CFF', '#FF9F1C', '#F4F1E8', '#5FCB8E'],
  },
  {
    id: 'farmtofridge',
    name: 'farm-to-fridge',
    line: 'A receipt shows what your groceries cost in dollars. This shows what they cost in greenhouse gas.',
    details:
      'Scan a barcode, search 443 foods, or photograph a receipt, and get one total for the basket, split into farm, factory, packaging, transport, store, and home. Every food becomes a patch of land in a 3D world, and a bigger patch means more emissions. The figures come from Agribalyse, a public French database of average footprints, never from AI, which only matches products, reads receipts, suggests meals, and guesses brand owners.',
    stack: ['React + Three.js', 'TypeScript', 'Hono API', 'Agribalyse 3.1', 'Open Food Facts'],
    screenshot: '/screenshots/farm-to-fridge.png',
    screenshotAlt: 'Farm to Fridge showing 1 kg of peanut butter at about 4.1 kg CO2e, drawn as a 3D path from farm to factory, packaging, transport, store and home',
    shipped: '2026-12',
    primary: { label: 'Live ↗', href: 'https://farm-to-fridge.vercel.app/#demo' },
    repo: repo('farm-to-fridge'),
    palette: ['#4F58F8', '#FFD23F', '#FF6B1A', '#FFFFFF', '#111A72'],
  },
  {
    id: 'stash',
    name: 'stash',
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
    name: 'agora',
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
  {
    id: 'roadmap',
    name: 'roadmap',
    line: 'A zero-dependency, Git-versioned roadmap and task board built for AI agents to drive and humans to read offline.',
    details:
      'Drops a self-contained HTML/CSS/JS viewer (map-style roadmap + filterable IDE-style Task Board) and a stdlib Python CLI directly into any repo—no SaaS tabs, no bundler, works over file://. Includes six Day/Night themes (ProjectOS, Evergreen, Blueprint, Neon, Minimal, Sunset), token-efficient agent briefings, and pre-commit roadmap validation.',
    stack: ['Python stdlib', 'HTML / CSS / JS', 'Offline file://', '6 Themes'],
    screenshot: '/screenshots/roadmap.png',
    screenshotAlt: "roadmap's Evergreen theme showing a destination sign, telemetry ticker, and milestone exits",
    shipped: '2026-10',
    primary: NO_LIVE,
    repo: repo('roadmap-gen'),
    palette: ['#1F2937', '#16A34A', '#FBBF24', '#F9FAFB', '#60A5FA'],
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
    id: 'synced',
    name: 'synced',
    line: 'One hub for coding agents—syncs MCP servers, skills, and shared instructions across Claude, Codex, Gemini, and Opencode.',
    details:
      'Preview-first configuration hub kept in one dotfolder. Translates per-agent quirks (Gemini httpUrl, Opencode command arrays, Codex TOML), preserves destination-only skills additively, isolates provider-specific overlays, snapshots originals before every --apply with atomic rollback, and updates only managed instruction blocks.',
    stack: ['Python 3.11+', 'CLI', 'MCP Config', 'Atomic Backups'],
    screenshot: '/screenshots/synced.png',
    screenshotAlt: 'synced status and sync preview output across Claude, Codex, Gemini, and Opencode',
    shipped: '2026-10',
    primary: NO_LIVE,
    repo: repo('ai-sync'),
    palette: ['#10151C', '#4F8CFF', '#E8EDF3', '#34D399', '#F59E0B'],
  },
]
