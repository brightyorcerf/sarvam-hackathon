import { THREE, paint, matte, gold, texture, canvas, sheet, turned, at, fuse, ball } from './kit.js'

const { PI, sin, cos } = Math

/** Clapperboard. The arm hinges at the left; arm.rotation.z = 0 is shut. */
export function makeClapper() {
  const g = new THREE.Group(), arm = new THREE.Group()
  const face = canvas(1024, 720, (c, W, H) => {
    c.fillStyle = '#14161c'; c.fillRect(0, 0, W, H); c.strokeStyle = c.fillStyle = '#fff4dc'; c.lineWidth = 7
    c.strokeRect(24, 24, W - 48, H - 48); for (const y of [470, 590]) { c.beginPath(); c.moveTo(24, y); c.lineTo(W - 24, y); c.stroke() }
    for (const x of [350, 690]) { c.beginPath(); c.moveTo(x, 470); c.lineTo(x, 590); c.stroke() }
    c.textAlign = 'center'; c.fillStyle = '#ff3b2f'; c.font = '900 330px "Arial Black", Impact, sans-serif'; c.fillText('CUT!', W / 2, 385)
    c.fillStyle = '#fff4dc'; c.font = '700 56px "Nirmala UI", "Noto Sans Devanagari", sans-serif'; c.fillText('सीन 1', 187, 550); c.fillText('टेक 307', 520, 550); c.fillText('डब्बा कांड', 845, 550)
    c.fillText('थोड़ा और ओवर करो', W / 2, 664)
  })
  const stripes = texture(canvas(512, 64, (c, W, H) => { for (let i = -1; i < 9; i++) { c.fillStyle = i % 2 ? '#fff4dc' : '#101014'; c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64 + 64, 0); c.lineTo(i * 64 + 104, H); c.lineTo(i * 64 + 40, H); c.fill() } }))
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.055), new THREE.MeshBasicMaterial({ map: texture(face) })); board.position.set(0, -0.6, 0.041)
  const wood = paint('#4a1c0c'), bar = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.17, 0.075), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: stripes }), wood]); return m }
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.11, 0.075), wood); back.position.y = -0.6
  const low = bar(); low.position.y = 0.03
  const high = bar(); high.position.x = 0.77; high.position.y = 0.09; arm.position.set(-0.77, 0.12, 0); arm.add(high)
  g.add(back, board, low, arm); g.traverse(o => { o.castShadow = false; o.renderOrder = 5 })
  return { group: g, arm }
}

/** Folded note: two halves on a hinge. open 0..1. */
export function makeNote() {
  const g = new THREE.Group(), ink = texture(canvas(256, 256, (c, W, H) => {
    c.fillStyle = '#fff6d8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#7a1020'; c.lineWidth = 9; c.lineCap = 'round'
    for (let y = 50; y < 230; y += 40) { c.beginPath(); c.moveTo(26, y); for (let x = 26; x < 225 - (y % 3) * 24; x += 12) c.lineTo(x, y + sin(x * 0.4 + y) * 9); c.stroke() }
  }))
  const m = matte('#fff', { map: ink, side: THREE.DoubleSide, emissive: '#fff1c8', emissiveIntensity: 0.25 }), half = [-1, 1].map(s => {
    const h = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.25), m); p.position.x = 0.085 * s; p.castShadow = true; h.add(p); g.add(h); return h
  })
  return { group: g, open: k => half.forEach((h, i) => { h.rotation.y = (i ? 1 : -1) * -(1 - k) * 1.5 - (i ? 0.18 : -0.18) * k }) }
}

/** The director's hand: far bigger than the puppets. Fingers point to -z, sleeve runs to +z. */
export function makeHand() {
  const g = new THREE.Group(), skin = paint('#d08a58', { roughness: 0.55, clearcoat: 0.25 })
  const bone = (pts, r0, r1) => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), f = c.computeFrenetFrames(16)
    return sheet(14, 22, (u, v) => {
      const k = Math.min(16, Math.round(v * 16)), p = c.getPoint(v), knuckle = 1 + 0.09 * Math.exp(-((v - 0.5) ** 2) / 0.006), a = -u * PI * 2
      const r = (r0 + (r1 - r0) * v) * knuckle * Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (v - 0.86) / 0.14) ** 2)), q = f.normals[k].clone().multiplyScalar(cos(a) * r).addScaledVector(f.binormals[k], sin(a) * r)
      return [p.x + q.x, p.y + q.y, p.z + q.z]
    })
  }
  g.add(fuse(skin, [
    at(ball(0.2, 24, 16), 0.02, 0, 0.42, 0.1, 0, 0, 1.05, 0.52, 1.25),
    bone([[-0.13, 0.03, 0.32], [-0.15, 0.1, 0.12], [-0.08, 0.04, -0.06]], 0.066, 0.05), bone([[-0.03, 0.05, 0.28], [-0.03, 0.12, 0.05], [-0.02, 0.03, -0.12]], 0.068, 0.05),
    bone([[0.08, 0.04, 0.28], [0.1, 0.1, 0.08], [0.1, 0.0, -0.04]], 0.064, 0.048), bone([[0.18, 0.02, 0.34], [0.21, 0.06, 0.18], [0.2, -0.03, 0.08]], 0.054, 0.04),
    bone([[-0.15, -0.04, 0.44], [-0.19, -0.1, 0.18], [-0.06, -0.05, -0.05]], 0.076, 0.054), at(turned([[0.13, 0], [0.12, 0.5]], 20), 0.02, 0, 0.55, PI / 2, 0, 0, 1, 1, 0.75),
  ]))
  g.add(fuse(matte('#f7f2e6'), [at(turned([[0.15, 0], [0.17, 0.02], [0.17, 0.16]], 24), 0.02, 0, 0.74, PI / 2, 0, 0, 1, 1, 0.8)]))
  g.add(fuse(matte('#15131c', { roughness: 0.65 }), [at(turned([[0.18, 0], [0.2, 0.03], [0.24, 1], [0.3, 6]], 24), 0.02, 0, 0.84, PI / 2, 0, 0, 1, 1, 0.85)]))
  g.add(fuse(gold, [at(ball(0.035, 12, 8), -0.14, 0.05, 0.84)]))
  return g
}

/** Puppet strings as thin ribbons facing the lens. Tight ones hum, cut ones fall in loops. */
export class Strings {
  constructor(count, n = 16, tinted = false) {
    this.n = n
    this.list = Array.from({ length: count }, () => ({ p: new Float32Array(n * 3), q: new Float32Array(n * 3), tight: 1, slack: false, hum: 0, hide: false, tint: null, top: new THREE.Vector3(), end: new THREE.Vector3(), seg: 0.3 }))
    const idx = []; for (let s = 0; s < count; s++) for (let i = 0; i < n - 1; i++) { const a = (s * n + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    const g = new THREE.BufferGeometry(); this.pos = new THREE.Float32BufferAttribute(new Float32Array(count * n * 6), 3); this.pos.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.pos); g.setIndex(idx)
    if (tinted) { this.col = new THREE.Float32BufferAttribute(new Float32Array(count * n * 6), 3); g.setAttribute('color', this.col) }
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: tinted ? '#fff' : new THREE.Color('#ffe3ae').multiplyScalar(0.85), vertexColors: tinted, side: THREE.DoubleSide })); this.mesh.frustumCulled = false
  }
  step(dt, time) {
    const n = this.n
    for (const s of this.list) {
      if (s.hide) continue
      const { p, q, top, end } = s
      if (s.slack) {
        for (let i = 0; i < n - 1; i++) for (let k = 0; k < 3; k++) { const j = i * 3 + k, v = (p[j] - q[j]) * 0.985; q[j] = p[j]; p[j] += v - (k === 1 ? 26 * dt * dt : 0) }
        p.set([end.x, end.y, end.z], (n - 1) * 3)
        for (let it = 0; it < 5; it++) for (let i = 0; i < n - 1; i++) {
          const a = i * 3, b = a + 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.hypot(x, y, z) || 1e-4
          if (d > s.seg) { const free = i === n - 2 ? 1 : 0.5, m = (d - s.seg) / d; p[a] += x * m * free; p[a + 1] += y * m * free; p[a + 2] += z * m * free; if (free < 1) { p[b] -= x * m * 0.5; p[b + 1] -= y * m * 0.5; p[b + 2] -= z * m * 0.5 } }
          if (p[a + 1] < 0.02) { p[a + 1] = 0.02; q[a] += (p[a] - q[a]) * 0.5; q[a + 2] += (p[a + 2] - q[a + 2]) * 0.5 }
        }
      } else {
        s.tight = Math.min(1, s.tight + dt * 9); s.hum *= Math.exp(-dt * 7)
        for (let i = 0; i < n; i++) { const t = i / (n - 1), w = s.hum * sin(t * PI) * sin(time * 95 + i), a = i * 3, k = s.tight; for (const [o, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const v = top[ax] + (end[ax] - top[ax]) * t + (o ? 0 : w); p[a + o] += (v - p[a + o]) * k; q[a + o] = p[a + o] } }
      }
    }
  }
  drop(s, rand) { s.slack = true; s.seg = s.top.distanceTo(s.end) / (this.n - 1); for (let i = 0; i < this.n - 1; i++) { s.q[i * 3] += (rand() - 0.5) * 0.05; s.q[i * 3 + 2] += (rand() - 0.6) * 0.04 } }
  pull(s) { if (s.slack) { s.slack = false; s.tight = 0.06 } s.hum = 0.05 }
  draw(eye, width) {
    const o = this.pos.array, a = new THREE.Vector3(), b = new THREE.Vector3(); let j = 0
    for (const s of this.list) for (let i = 0; i < this.n; i++) {
      const m = i * 3, e = Math.min(i, this.n - 2) * 3
      a.set(s.p[e + 3] - s.p[e], s.p[e + 4] - s.p[e + 1], s.p[e + 5] - s.p[e + 2]); b.set(eye.x - s.p[m], eye.y - s.p[m + 1], eye.z - s.p[m + 2]); a.cross(b).normalize()
      if (s.tint) for (const k of [j, j + 3]) s.tint.toArray(this.col.array, k)
      const fat = s.hide ? 0 : width
      for (const k of [-fat, fat]) { o[j++] = s.p[m] + a.x * k; o[j++] = s.p[m + 1] + a.y * k; o[j++] = s.p[m + 2] + a.z * k }
    }
    this.pos.needsUpdate = true; if (this.col) this.col.needsUpdate = true
  }
}
