// Run by hand: node scripts/copy-roadmap.mjs <path to completionist/docs/roadmap/roadmap.js>
// Reads the Roadmap-Gen output once and writes the trimmed data the strip needs.
// Never run at build time. The source folder is read-only.
import { readFileSync, writeFileSync } from 'node:fs'
import vm from 'node:vm'

const SRC = process.argv[2]
if (!SRC) {
  console.error('usage: node scripts/copy-roadmap.mjs <path to completionist/docs/roadmap/roadmap.js>')
  process.exit(1)
}
const OUT = new URL('../src/demos/completionist/roadmap.json', import.meta.url)

const ctx = { window: {} }
vm.runInNewContext(readFileSync(SRC, 'utf8'), ctx)
const d = ctx.window.COMPLETIONIST_ROADMAP
if (!d?.releases) throw new Error('roadmap.js did not define COMPLETIONIST_ROADMAP')

const tasksBy = {}
for (const t of d.tasks) if (t.shippedIn && t.status !== 'dropped') tasksBy[t.shippedIn] = (tasksBy[t.shippedIn] ?? 0) + 1

const out = {
  project: d.project,
  updated: d.updated,
  highways: d.highways.map(({ id, title, blurb, opens }) => ({ id, title, blurb, ...(opens ? { opens } : {}) })),
  releases: d.releases.map((r) => ({
    version: r.version,
    status: r.status,
    title: r.title,
    ...(r.date ? { date: r.date } : {}),
    highways: r.highways ?? [],
    tasks: tasksBy[r.version] ?? 0,
  })),
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
console.log(`wrote ${out.releases.length} releases, ${out.highways.length} highways`)
