/**
 * Sound, off until the visitor turns it on. Everything is synthesised, so there is nothing to load.
 * Each flagship has its own voice: a digital blip, a soft pixel chirp, an acrylic chime, a road thump, a paper tick.
 */
type Cue = 'open' | 'land' | 'knock' | 'pick' | 'next'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let air: { gain: GainNode; filter: BiquadFilterNode } | null = null
let noise: AudioBuffer | null = null
let on = false
let lastKnock = 0
let wind = 0
let windAt = 0
let sent = 0

export const soundOn = () => on

export async function setSound(next: boolean): Promise<void> {
  on = next
  if (!next) {
    if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.04)
    return
  }
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    const limit = ctx.createDynamicsCompressor()
    master.connect(limit).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // One endless bed of air; motion opens it up.
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.8
    filter.frequency.value = 200
    const gain = ctx.createGain()
    gain.gain.value = 0
    src.connect(filter).connect(gain).connect(master)
    src.start()
    air = { gain, filter }
  }
  await ctx.resume()
  master!.gain.setTargetAtTime(0.55, ctx.currentTime, 0.05)
  play('pick', 0)
}

/** Air rushing past; `speed` is roughly 0..0.4 (progress per second). */
export function whoosh(speed: number): void {
  if (!on || !ctx || !air) return
  const now = ctx.currentTime
  const dt = Math.min(0.1, Math.max(0, now - windAt))
  windAt = now
  const k = Math.min(1, speed * 4)
  // Smooth the input itself (fast to rise, slow to fall) so a jittery speed never reaches the
  // audio params as steps; the params then glide on top of that, so there is no zipper noise.
  const tc = k > wind ? 0.07 : 0.22
  wind += (k - wind) * (1 - Math.exp(-dt / tc))
  if (Math.abs(wind - sent) < 0.002) return
  sent = wind
  air.gain.gain.setTargetAtTime(wind * 0.32, now, 0.06)
  // Pitch is perceived in ratios, so the filter opens exponentially (180 Hz up to ~1.7 kHz).
  air.filter.frequency.setTargetAtTime(180 * Math.pow(9.3, wind), now, 0.06)
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
  if (!ctx || !master) return
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function hiss(freq: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass'): void {
  if (!ctx || !master || !noise) return
  const t = ctx.currentTime
  const s = ctx.createBufferSource()
  s.buffer = noise
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(master)
  s.start(t, Math.random())
  s.stop(t + dur + 0.02)
}

/** `n` is the flagship index, or 0..1 impact strength for a knock. */
export function play(cue: Cue, n = 0): void {
  if (!on || !ctx) return
  if (cue === 'knock') {
    const now = performance.now()
    if (now - lastKnock < 35) return
    lastKnock = now
    tone('triangle', 190 + Math.random() * 130, 70, 0.13, 0.08 + n * 0.5)
    hiss(1900, 0.03, 0.04 + n * 0.2)
  } else if (cue === 'land') {
    // a slab dropped on a stone floor: weight, body, and the smack of contact
    tone('sine', 92 - n * 5, 27, 0.75, 0.95)
    tone('triangle', 128 - n * 7, 44, 0.24, 0.4)
    hiss(240, 0.3, 0.6, 'lowpass')
    hiss(1300, 0.03, 0.22, 'lowpass')
  } else if (cue === 'next') {
    hiss(1100, 0.16, 0.16)
    tone('triangle', 330 + n * 40, 300 + n * 40, 0.12, 0.12)
  } else if (cue === 'pick') {
    tone('sine', 520, 780, 0.09, 0.2)
  } else if (n === 0) {
    ;[880, 1320, 1760].forEach((f, i) => tone('square', f, f, 0.05, 0.07, i * 0.045))
  } else if (n === 1) {
    ;[523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.14, 0.13, i * 0.05))
  } else if (n === 2) {
    // two sheets of acrylic touching
    tone('sine', 1180, 1180, 0.22, 0.11)
    tone('sine', 1770, 1770, 0.3, 0.07, 0.07)
    hiss(5200, 0.03, 0.12, 'highpass')
  } else if (n === 3) {
    tone('sine', 110, 46, 0.3, 0.6)
    hiss(420, 0.22, 0.3, 'lowpass')
  } else {
    hiss(3800, 0.05, 0.3, 'highpass')
    tone('sine', 247, 247, 0.35, 0.16, 0.03)
  }
}
