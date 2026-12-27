// Pure motion maths: no three.js here, so node can test it.
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Damped spring. hz = how fast it answers, damp < 1 overshoots. */
export class Spring {
  constructor(x = 0, hz = 3, damp = 0.5) { this.x = this.to = x; this.v = 0; this.hz = hz; this.damp = damp }
  step(dt) {
    const w = this.hz * 2 * Math.PI
    this.v = (this.v + (this.to - this.x) * w * w * dt) / (1 + 2 * this.damp * w * dt)
    this.x += this.v * dt
    return this.x
  }
  snap(x) { this.x = this.to = x; this.v = 0 }
}

/** Elbow of a two-bone arm from s to h, bending toward pole. Moves h in when it is out of reach. */
export function elbow(s, h, a, b, pole) {
  let d = [h[0] - s[0], h[1] - s[1], h[2] - s[2]]
  let len = Math.hypot(...d)
  if (len < 1e-4) { d = [0, -1, 0]; len = 1 } // hand on the shoulder has no direction: hang down
  const far = clamp(Math.hypot(h[0] - s[0], h[1] - s[1], h[2] - s[2]), Math.abs(a - b) + 1e-3, a + b - 1e-3)
  d = d.map(v => v / len)
  for (let i = 0; i < 3; i++) h[i] = s[i] + d[i] * far
  const along = (a * a - b * b + far * far) / (2 * far)
  const out = Math.sqrt(Math.max(0, a * a - along * along))
  const dot = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2]
  let p = pole.map((v, i) => v - d[i] * dot)
  len = Math.hypot(...p)
  if (len < 1e-4) { p = [d[1], -d[0], 0]; len = Math.hypot(...p) || 1 }
  return p.map((v, i) => s[i] + d[i] * along + (v / len) * out)
}

/**
 * Cuts the first text into cards, so each later text is reached by dropping whole cards.
 * Every card is on stage from turn `from` to turn `until`. glued = it continues the word before it.
 * A text that cannot be reached by dropping words gets new cards.
 */
export function pieces(texts) {
  const safe = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), fresh = (text, from) => [...text.split('').map(ch => ({ ch, from, until: from })), { ch: ' ' }]
  const all = texts.length ? fresh(texts[0], 0) : []
  for (let k = 1; k < texts.length; k++) {
    const alive = all.filter(c => c.ch.trim() ? c.until === k - 1 : true), line = alive.map(c => c.ch).join(''), words = texts[k].trim().split(/\s+/)
    // Whole words first, so "a" is never taken out of "take".
    const find = (source, start) => { for (const s of [`(?<!\\S)${source}(?!\\S)`, source]) { const r = new RegExp(s, 'g'); r.lastIndex = start; const m = r.exec(line); if (m) return [m.index, m.index + m[0].length] } }
    const whole = find(words.map(safe).join('\\s+'), 0)
    let spans = whole ? [whole] : []
    if (!whole) for (const w of words) { const hit = find(safe(w), spans.at(-1)?.[1] ?? 0); if (!hit) { spans = null; break } spans.push(hit) }
    if (spans) spans.forEach(([a, b]) => { for (const c of alive.slice(a, b)) if (c.ch.trim()) c.until = k })
    else all.push(...fresh(texts[k], k))
  }
  const out = []
  let before = null
  for (const c of all) {
    if (!c.ch.trim()) { before = null; continue }
    if (before && before.from === c.from && before.until === c.until) out.at(-1).text += c.ch
    else out.push({ text: c.ch, from: c.from, until: c.until, glued: !!before })
    before = c
  }
  // A comma that goes before its word does is not worth a card of its own.
  return out.filter(p => !(p.glued && /^[,;:.!?।]+$/.test(p.text)))
}
