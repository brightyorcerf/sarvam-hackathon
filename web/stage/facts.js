import { THREE, canvas, texture } from './kit.js'
import { Strings } from './props.js'
import { Spring, clamp, mix, smooth, pieces } from './motion.js'

const { sin, cos, max, min } = Math
const FONT = '"Figtree", "Mukta", "Nirmala UI", "Noto Sans Devanagari", system-ui, sans-serif'
const LOOK = {
  held: { card: '#fff1cf', ink: '#2a0714', edge: '#c97f0c', thread: '#ffb81f' },
  lost: { card: '#cf1322', ink: '#ffffff', edge: '#ffc4b8', thread: '#ff4030' },
  mended: { card: '#0b7048', ink: '#ffffff', edge: '#a5f5c8', thread: '#35d686' },
}
const TINT = Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, new THREE.Color(v.thread)]))
const CARD = 128, HEAD = 46, TAIL = 78, FULL = HEAD + CARD + TAIL // texture rows: knot, card, frayed end
const TOP = { mummy: 2.8, papa: 3.12, dadi: 2.62 } // the highest point of each puppet, in its own units
const FLY = 0.55, HOLD = 0.9 // seconds until a new label arrives, and until its limb is pulled up
const MOST = 8 // shortcut: a line with more than 8 facts shows only the first 8, raise it if a line ever needs more

/** Long labels take two lines, split at the space nearest the middle. */
function split(text) {
  const gaps = [...text.matchAll(/\s+/g)].map(m => m.index)
  if (text.length < 15 || !gaps.length) return [text]
  const cut = gaps.reduce((a, b) => Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a)
  return [text.slice(0, cut), text.slice(cut).trim()]
}

/** A card with writing on it. Its height is 1, its middle is the origin. wide = width / height. */
export function makeTag(text, kind, plain = false) {
  const look = LOOK[kind], lines = split(String(text)), font = `700 ${lines.length > 1 ? 58 : 88}px ${FONT}`
  let wide = 0; canvas(1, 1, c => { c.font = font; wide = Math.ceil(max(96, ...lines.map(l => c.measureText(l).width)) + 60) })
  const map = texture(canvas(wide, FULL, (c, W) => {
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = look.thread
    const curl = (x, y, ...p) => { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(...p); c.stroke() }
    if (kind === 'lost' && !plain) { // the string is torn off right under the card
      c.lineWidth = 7
      for (const [dx, dy] of [[-34, 50], [-14, 72], [6, 58], [26, 70], [44, 40]]) curl(W / 2, HEAD + CARD - 4, W / 2 + dx * 0.1, HEAD + CARD + dy * 0.5, W / 2 + dx * 1.5, HEAD + CARD + dy * 0.4, W / 2 + dx, HEAD + CARD + dy)
    }
    c.fillStyle = look.card; c.beginPath(); c.roundRect(5, HEAD, W - 10, CARD, 20); c.fill()
    c.strokeStyle = look.edge; c.lineWidth = 8; c.beginPath(); c.roundRect(9, HEAD + 4, W - 18, CARD - 8, 17); c.stroke()
    if (kind === 'mended' && !plain) { // a bow: this one was tied again
      c.strokeStyle = look.thread; c.lineWidth = 11; const y = HEAD - 6
      for (const s of [-1, 1]) { curl(W / 2, y, W / 2 + s * 30, y - 52, W / 2 + s * 74, y - 26, W / 2 + s * 4, y); curl(W / 2, y, W / 2 + s * 14, y + 6, W / 2 + s * 24, y + 14, W / 2 + s * 34, y + 30) }
      c.fillStyle = look.edge; c.beginPath(); c.arc(W / 2, y, 11, 0, 7); c.fill()
    }
    c.font = font; c.textAlign = 'center'; c.fillStyle = look.ink
    lines.forEach((l, i) => {
      const m = c.measureText(l), mid = HEAD + CARD / 2 + (i - (lines.length - 1) / 2) * 54
      c.fillText(l, W / 2, mid + (lines.length > 1 ? 18 : (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2))
    })
  }))
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
  // Drawn last and over everything, so no curtain or other string ever crosses the words. It still writes its depth, or the lens blur would smear it.
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide / CARD, FULL / CARD).translate(0, (CARD / 2 + HEAD - FULL / 2) / CARD, 0), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.1, depthFunc: THREE.AlwaysDepth }))
  mesh.renderOrder = plain ? 22 : 20
  return { mesh, wide: wide / CARD }
}
const scrap = m => { m.removeFromParent(); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose() }
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1)

/** The labelled strings: what the line has to keep. One puppet holds them at a time. */
export class Facts {
  constructor(world) {
    this.world = world; this.list = []; this.litter = []; this.p = null; this.unit = 0.006; this.px = 46
    this.strings = new Strings(MOST * 2, 16, true); this.strings.list.forEach(s => { s.hide = true }); world.add(this.strings.mesh)
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial(), MOST); this.beads.frustumCulled = false; this.beads.count = 0
    this.beads.setColorAt(0, TINT.held); world.add(this.beads)
  }
  find(key) { return this.list.find(f => f.key === key) }
  set(p, facts) {
    this.clear(); this.p = p
    const n = min(facts.length, MOST), inner = p.side < 0 ? 0 : 1
    // Read from the left: first fact on the left hand, last on the right, the rest hold up the head.
    this.list = facts.slice(0, MOST).map(({ key, label }, i) => ({
      key, label, kind: 'held', limb: n === 1 ? inner : i === 0 ? 0 : i === n - 1 ? 1 : 2, crown: n > 3 ? ((i - 1) / (n - 3) - 0.5) * 0.36 : 0, tag: this.add(label, 'held'),
      up: this.strings.list[i * 2], low: this.strings.list[i * 2 + 1], age: -0.12 * i, swing: new Spring(0, 0.9, 0.07), pop: 0, strain: 0, size: 1,
      tied: false, limp: false, goal: new THREE.Vector3(), at: null, pos: new THREE.Vector3(), from: new THREE.Vector3(), lens: null,
    }))
    for (const f of this.list) this.thread(f)
  }
  add(text, kind) { const t = makeTag(text, kind); t.mesh.visible = false; this.world.add(t.mesh); return t }
  thread(f) { for (const s of [f.up, f.low]) { s.hide = false; s.slack = false; s.tight = 1; s.hum = 0; s.tint = TINT[f.kind] } }
  /** True when a fact string has taken over this limb from the plain one. 0 and 1 are hands, 2 the head. */
  owns(p, limb) { return p === this.p && this.list.some(f => f.limb === limb) }
  snap(f) {
    f.age = max(f.age, HOLD + 0.01); f.kind = 'lost'; f.limp = true; f.tied = false; f.strain = 0; f.pop = 1
    scrap(f.tag.mesh); f.tag = this.add(f.label, 'lost')
    f.up.tint = f.low.tint = TINT.lost; f.low.hide = false
    f.low.top.copy(f.pos); this.strings.drop(f.low, Math.random)
    f.swing.to = f.limb === 0 ? 0.12 : -0.12; f.swing.v = f.limb === 0 ? 3.2 : -3.2
  }
  /** lens = where the mended words already hang, as a place in front of the camera. */
  tie(f, label, lens) {
    this.litter.push({ mesh: f.tag.mesh, age: 0, v: 0.8, spin: f.swing.x, turn: f.limb === 0 ? 2 : -2 })
    f.kind = 'mended'; f.label = label; f.tag = this.add(label, 'mended'); f.tied = false; f.age = lens ? -0.45 : 0; f.lens = lens; f.pop = lens ? 0.6 : 0
    f.swing.snap(0); this.thread(f)
  }
  clear() {
    for (const f of this.list) { scrap(f.tag.mesh); f.up.hide = f.low.hide = true }
    this.litter.forEach(l => scrap(l.mesh)); this.litter = []; this.list = []; this.beads.count = 0
    if (this.p) for (const k in this.p.pulls) this.p.pulls[k].to = 0
    this.p = null
  }
  /** Rows of labels over the head: one if they fit, else pairs that leave the inner strings a gap in the middle. */
  layout(unit, middle, half) {
    const { p, list } = this, n = list.length, H = this.px * unit, k = p.root.scale.x, gap = 0.3 * H, room = half * 1.92, lo = middle - room / 2, hi = middle + room / 2
    const wide = list.map(f => f.tag.wide * H), sum = wide.reduce((a, b) => a + b, 0), base = TOP[p.name] * k + 0.95 * H
    const put = (i, x, row, size = 1) => { const f = list[i]; f.goal.set(x, base + row * 1.55 * H, p.depth + 0.36); f.size = size }
    if (n === 1) { const size = min(1, room / wide[0]); put(0, clamp(p.home + (list[0].limb ? 0.5 : -0.5), lo + wide[0] * size / 2, hi - wide[0] * size / 2), 0, size); return 1 }
    if (sum + gap * (n - 1) <= room) {
      // Wide enough apart that the strings run past the face, not over it.
      const g = clamp((1.3 - sum + (wide[0] + wide[n - 1]) / 2) / (n - 1), gap, (room - sum) / (n - 1)), all = sum + g * (n - 1)
      let x = clamp(p.home - all / 2, lo, hi - all)
      wide.forEach((w, i) => { put(i, x + w / 2, 0); x += w + g })
      return 1
    }
    for (let i = 0; i < Math.ceil(n / 2); i++) {
      const j = n - 1 - i
      if (i === j) { const size = min(1, room / wide[i]); put(i, clamp(p.home, lo + wide[i] * size / 2, hi - wide[i] * size / 2), i, size); continue }
      const a = min(1, (p.home - gap / 2 - lo) / wide[i]), b = min(1, (hi - p.home - gap / 2) / wide[j])
      put(i, p.home - gap / 2 - wide[i] * a / 2, i, a); put(j, p.home + gap / 2 + wide[j] * b / 2, i, b)
    }
    return Math.ceil(n / 2)
  }
  /** Picture height, in puppet units, that shows this puppet from its feet to its labels. */
  height(p, tall, aspect, least) {
    let h = 4
    for (let i = 0; i < 4; i++) { const seen = max(h, least / aspect), rows = this.layout(seen / tall, p.home, seen * aspect / 2); h = (TOP[p.name] * p.root.scale.x + 0.1) / max(0.4, 1 - (2.3 + (rows - 1) * 1.55) * this.px / tall) }
    return h
  }
  step(dt, time, calm) {
    const { p, list } = this
    this.litter = this.litter.filter(l => { l.age += dt; l.v -= 14 * dt; l.mesh.position.y += l.v * dt; l.spin += l.turn * dt; if (l.age > 0.9) scrap(l.mesh); return l.age <= 0.9 })
    if (!list.length) return
    for (const f of list) {
      f.age += dt; f.swing.step(dt); f.pop *= Math.exp(-dt * 6)
      if (f.at) f.at.lerp(f.goal, 1 - Math.exp(-dt * 8))
      if (f.strain && !calm) f.up.hum = f.low.hum = 0.035
      if (!f.tied && f.kind !== 'lost' && f.age > HOLD) { f.tied = true; f.limp = false; f.up.hum = f.low.hum = calm ? 0 : 0.05; if (f.kind === 'mended') { f.pop = 0.8; if (!p.slack) p.kick({ y: 2.4, hz: f.limb === 0 ? 2 : -2 }) } }
    }
    const up = !p.slack && !p.heap && !p.bowing, limp = list.filter(f => f.limp), on = k => up ? k : 0, pull = p.pulls
    for (const j of [0, 1]) { const mine = list.filter(f => f.limb === j); pull['lift' + j].to = on(mine.some(f => f.tied) ? 1 : 0); pull['limp' + j].to = on(mine.some(f => f.limp) ? 1 : 0) }
    const crown = list.filter(f => f.limb === 2), gone = crown.filter(f => f.limp), lean = f => f.limb === 0 ? 1 : f.limb === 1 ? -1 : 0
    pull.nod.to = on(crown.length ? gone.length / crown.length : 0)
    pull.tilt.to = on(gone.length < crown.length ? gone.reduce((a, f) => a - Math.sign(f.crown) * 0.3, 0) : limp.reduce((a, f) => a + lean(f) * 0.12, 0))
    pull.sag.to = on(limp.length / list.length * 0.13); pull.tip.to = on(limp.reduce((a, f) => a + lean(f), 0) * 0.1)
    this.strings.step(dt, time)
    for (const f of limp) this.drape(f)
  }
  /** A broken string lies over the clothes and the head, never inside them. */
  drape(f) {
    const { p: at, q } = f.low, k = this.p.root.scale.x, x0 = this.p.root.position.x, z0 = this.p.root.position.z, waist = max(0.1, this.p.torso.position.y) * k
    this.p.pivot.localToWorld(V.set(0, 0.5, 0))
    for (let i = 0; i < this.strings.n - 1; i++) {
      const a = i * 3, y = at[a + 1], dy = (y - V.y) / (0.56 * k), head = dy * dy < 1, cx = head ? V.x : x0, cz = head ? V.z : z0
      const need = head ? 0.48 * k * Math.sqrt(1 - dy * dy) : y < waist ? (0.26 + 0.5 * Math.pow(1 - y / waist, 0.72)) * k : 0
      let x = at[a] - cx, z = at[a + 2] - cz; const r = Math.hypot(x, z)
      if (r >= need) continue
      if (z < 0.1) z = 0.1 // toward the audience
      const out = need / Math.hypot(x, z)
      q[a] += cx + x * out - at[a]; q[a + 2] += cz + z * out - at[a + 2]; at[a] = cx + x * out; at[a + 2] = cz + z * out
    }
  }
  /** view: camera, unit = puppet units per screen pixel at the labels, middle and half = what the lens sees there. */
  draw({ camera, unit, middle, half, time, calm }) {
    if (!this.list.length && !this.litter.length) { this.strings.mesh.visible = false; return }
    this.strings.mesh.visible = true; this.unit = unit
    const face = (mesh, angle) => mesh.quaternion.copy(camera.quaternion).multiply(Q.setFromAxisAngle(Z, angle))
    for (const l of this.litter) face(l.mesh, l.spin)
    if (!this.list.length) return
    const { p, list } = this, H = this.px * unit
    this.layout(unit, middle, half)
    this.beads.count = list.length
    list.forEach((f, i) => {
      f.at ??= f.goal.clone()
      // The end that holds the body.
      if (f.limb < 2) p.torso.localToWorld(W.copy(p.hold[f.limb])); else p.pivot.localToWorld(W.set(f.crown, 0.5 + p.crown * (p.hat ? 1.02 : 0.94), 0.05))
      f.low.end.copy(W)
      const fly = smooth(0, FLY, f.age), grow = smooth(FLY - 0.05, HOLD - 0.05, f.age)
      if (f.lens) { const d = V.copy(f.at).applyMatrix4(camera.matrixWorldInverse).z; f.from.set(f.lens.x * -d, f.lens.y * -d, d); camera.localToWorld(f.from) } else f.from.set(f.at.x, f.at.y + 2.4, f.at.z)
      f.pos.lerpVectors(f.from, f.at, fly)
      const s = H * mix(f.lens ? f.lens.size / this.px : f.kind === 'mended' ? 1.7 : 1, f.size, fly) * (1 + 0.3 * f.pop), m = f.tag.mesh, a = f.kind === 'lost' ? f.swing.x : 0
      m.visible = true; m.scale.setScalar(s); face(m, a)
      m.position.copy(f.pos); m.position.z += 0.03
      if (f.strain && !calm) m.position.x += sin(time * 70) * 0.012
      if (f.kind === 'lost') { // swings from the end of the string above it
        f.up.end.set(f.pos.x, f.pos.y + s * 0.5, f.pos.z)
        m.position.x += sin(a) * s * 0.5; m.position.y += (1 - cos(a)) * s * 0.5
      } else {
        f.up.end.copy(f.pos); V.copy(f.pos).sub(W); const rise = (7.6 - W.y) / max(V.y, 0.3)
        f.up.top.set(f.pos.x + clamp(W.x + V.x * rise - f.pos.x, -1.4, 1.4), 7.6, f.pos.z)
        f.low.top.copy(f.pos); f.low.end.lerpVectors(f.pos, W, grow); f.low.hide = grow < 0.01
      }
      const r = grow > 0.98 ? max(0.026, 3.6 * unit) : 0.0001
      M.compose(W, Q.identity(), V.setScalar(r)); this.beads.setMatrixAt(i, M); this.beads.setColorAt(i, TINT[f.kind])
    })
    this.beads.instanceMatrix.needsUpdate = this.beads.instanceColor.needsUpdate = true
    this.strings.draw(camera.position, max(0.011, 1.5 * unit))
  }
}
const M = new THREE.Matrix4()

/** The whole line as word cards, hung right in front of the lens. Sizes and places are in screen pixels. */
export class Words {
  constructor(camera) { this.group = new THREE.Group(); camera.add(this.group); this.list = []; this.turn = 0; this.cord = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0) }
  hang(texts) {
    this.clear(); this.turn = 0
    this.list = pieces(texts).map((w, i) => {
      const tag = makeTag(w.text, 'held', true), cord = new THREE.Mesh(this.cord.clone(), new THREE.MeshBasicMaterial({ color: '#ffe3ae', transparent: true }))
      cord.renderOrder = 21; tag.mesh.visible = cord.visible = false; this.group.add(tag.mesh, cord)
      return { ...w, tag, cord, x: 0, y: 0, size: 0, goal: null, late: i * 0.03, v: 0, spin: 0, gone: 0 }
    })
  }
  next(turn) { this.turn = turn }
  /** The last cards turn red: this is the piece that breaks it. */
  blame() { for (const w of this.alive()) { scrap(w.tag.mesh); w.tag = makeTag(w.text, 'lost', true); this.group.add(w.tag.mesh); w.size *= 1.25 } }
  spell(text) {
    const was = this.alive()[0]; if (!was?.size) return
    const { x, y, size, cord } = was, tag = makeTag(text, 'mended', true), rope = cord.clone()
    rope.geometry = cord.geometry.clone(); rope.material = cord.material.clone()
    this.clear(); this.turn = 0; tag.mesh.visible = false; this.group.add(tag.mesh, rope)
    this.list = [{ text, from: 0, until: Infinity, tag, cord: rope, x, y, size, goal: null, late: 0, v: 0, spin: 0, gone: 0 }]
  }
  alive() { return this.list.filter(w => w.from <= this.turn && this.turn <= w.until) }
  clear() { this.list.forEach(w => { scrap(w.tag.mesh); scrap(w.cord) }); this.list = [] }
  /** Middle of what is left, as slopes from the lens, so it can be found again at any depth. */
  place(tan, tall) {
    const a = this.alive(); if (!a.length) return null
    const k = 2 * tan / tall, xs = a.flatMap(w => [w.x - w.tag.wide * w.size / 2, w.x + w.tag.wide * w.size / 2])
    return { x: (min(...xs) + max(...xs)) / 2 * k, y: a[0].y * k, size: a[0].size }
  }
  layout({ x, y, w, h, most }) {
    const a = this.alive(); if (!a.length) return
    let rows, S = most
    for (; ; S -= 2) {
      rows = [[]]; let at = 0
      for (const c of a) {
        const gap = !rows.at(-1).length ? 0 : c.glued && this.alive().includes(this.list[this.list.indexOf(c) - 1]) ? 0.04 * S : 0.22 * S
        if (at && at + gap + c.tag.wide * S > w) { rows.push([]); at = 0 }
        rows.at(-1).push([c, at + (at ? gap : 0) + c.tag.wide * S / 2]); at += (at ? gap : 0) + c.tag.wide * S
        rows.at(-1).end = at
      }
      if (S <= 18 || rows.length * 1.25 * S <= h && rows.every(r => r.end <= w)) break
    }
    rows.forEach((r, j) => r.forEach(([c, cx]) => { c.goal = { x: x + cx - r.end / 2, y: y + ((rows.length - 1) / 2 - j) * 1.25 * S, size: S } }))
  }
  step(dt, tall) {
    for (const w of this.list) {
      if (w.from > this.turn || !w.goal) continue
      if ((w.late -= dt) > 0) continue
      if (!w.size) { w.x = w.goal.x; w.y = w.goal.y + tall; w.size = w.goal.size }
      if (this.turn > w.until) { w.gone += dt; w.v -= 2600 * dt; w.y += w.v * dt; w.spin += (w.x > w.goal.x ? 1 : -1) * (1 + w.tag.wide % 1) * dt; continue }
      const k = 1 - Math.exp(-dt * 9); for (const q of ['x', 'y', 'size']) w[q] += (w.goal[q] - w[q]) * k
    }
  }
  draw(tan, tall) {
    const z = 4, k = 2 * z * tan / tall
    for (const w of this.list) {
      const m = w.tag.mesh; m.visible = w.size > 0 && w.gone < 1.2; w.cord.visible = m.visible && !w.gone
      m.position.set(w.x * k, w.y * k, -z); m.scale.setScalar(w.size * k); m.rotation.z = w.spin
      w.cord.position.set(w.x * k, w.y * k, -z - 0.02); w.cord.scale.set(2.2 * k, tall * k, 1)
    }
  }
}
