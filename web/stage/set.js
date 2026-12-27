import { mix } from './motion.js'
import { THREE, paint, matte, gold, brocade, texture, canvas, sheet, turned, at, fuse, ball, ring, tube, scatter, dice } from './kit.js'

const { PI, sin, cos, abs } = Math
const BACK = -2.5

/** Softboxes seen only as reflections: they draw the long highlights on paint and gold. */
export function studio(renderer) {
  const room = new THREE.Scene(), card = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m)
  }
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: '#2a1420', side: THREE.BackSide })))
  card('#ffe2b0', 9, 5, 3, -6, 7, 6); card('#ff9a4a', 3, 9, 1.4, 0, -5, 7); card('#86b8ff', 6, 1.2, 8, 8, 2, -2); card('#ff5f8a', 2.4, 1, 7, -9, 1, -3)
  for (let i = 0; i < 7; i++) card('#fff0cc', 14, 0.5, 0.5, i * 1.5 - 4.5, 8, 0)
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(room, 0.03)
  p.dispose(); room.traverse(o => { o.geometry?.dispose(); o.material?.dispose() })
  return t
}

/** A Rajasthani cusped arch as points from the left foot, over the top, to the right foot. */
function cusps(w, foot, spring, rise, n = 7) {
  const base = t => { const a = PI * (1 - t); return [cos(a) * w, spring + Math.pow(sin(a), 0.85) * rise * (1 + 0.14 * Math.pow(sin(a), 12))] }
  const pts = [[-w, foot]]
  for (let i = 0; i < n; i++) for (let k = 0; k <= 10; k++) {
    const t = (i + k / 10) / n, [x, y] = base(t), bump = sin(k / 10 * PI) * 0.1
    pts.push([x * (1 + bump * 0.75), y + bump * 0.75])
  }
  pts.push([w, foot])
  return pts
}

/** The huge, garlanded family photo. The guest of honour is the buffalo. */
const portrait = () => canvas(1024, 768, (c, W, H) => {
  const g = c.createRadialGradient(W / 2, H * 0.4, 60, W / 2, H / 2, 640); g.addColorStop(0, '#f3cf86'); g.addColorStop(0.6, '#b4672f'); g.addColorStop(1, '#4c1d18'); c.fillStyle = g; c.fillRect(0, 0, W, H)
  const oval = (x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill() }
  const eyes = (x, y, s, gap) => { for (const k of [-1, 1]) { oval(x + k * gap, y, s * 1.7, s, '#1a0d0a', k * 0.12); oval(x + k * gap, y, s * 1.35, s * 0.72, '#fff6e2', k * 0.12); oval(x + k * gap, y, s * 0.62, s * 0.68, '#160a06') } }
  const person = (x, y, skin, dress) => { oval(x, y + 300, 150, 190, dress); oval(x, y, 82, 100, skin) }
  person(215, 290, '#d98f4c', '#c2185b'); person(810, 270, '#a9572a', '#1a2f86')
  oval(215, 190, 50, 42, '#140b0c'); c.fillStyle = '#140b0c'; c.beginPath(); c.ellipse(215, 262, 88, 78, 0, PI, 0); c.fill(); oval(215, 262, 9, 9, '#c4001c'); eyes(215, 292, 16, 36)
  oval(810, 180, 108, 56, '#e0321c'); oval(810, 160, 78, 48, '#ffb21c'); oval(810, 172, 15, 20, '#ffe9a0'); eyes(810, 276, 14, 34)
  c.strokeStyle = '#140b0c'; c.lineCap = 'round'; c.lineWidth = 19; c.beginPath(); c.moveTo(722, 290); c.quadraticCurveTo(738, 345, 810, 318); c.quadraticCurveTo(882, 345, 898, 290); c.stroke()
  c.strokeStyle = '#8c1c22'; c.lineWidth = 7; c.beginPath(); c.moveTo(192, 350); c.quadraticCurveTo(215, 342, 238, 350); c.stroke()
  // Buffalo
  oval(512, 640, 250, 220, '#2c2630'); c.strokeStyle = '#6d6067'; c.lineWidth = 34
  for (const k of [-1, 1]) { c.beginPath(); c.moveTo(512 + k * 74, 262); c.bezierCurveTo(512 + k * 210, 270, 512 + k * 240, 130, 512 + k * 130, 118); c.stroke(); oval(512 + k * 150, 326, 62, 26, '#2c2630', k * 0.25) }
  oval(512, 360, 112, 156, '#3a323e'); oval(512, 462, 88, 66, '#8d7a80'); oval(480, 456, 12, 17, '#2a1f24'); oval(544, 456, 12, 17, '#2a1f24')
  eyes(512, 338, 21, 56); oval(512, 270, 12, 12, '#d0101c'); c.strokeStyle = '#4a383e'; c.lineWidth = 6; c.beginPath(); c.arc(512, 470, 38, 0.4, PI - 0.4); c.stroke()
  for (let i = 0; i < 26; i++) { const a = PI * i / 25; oval(512 + cos(a) * 180, 500 + sin(a) * 150, 24, 24, i % 2 ? '#ff9a0c' : '#ffcb2a') }
  c.fillStyle = 'rgba(255,240,200,.07)'; for (let i = 0; i < 60; i++) c.fillRect(0, i * 13, W, 4)
})

const velvet = color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.82, sheen: 1, sheenRoughness: 0.35, sheenColor: '#ff6a78', side: THREE.DoubleSide })

export function buildSet() {
  const set = new THREE.Group(), add = (...m) => set.add(...m), r = dice(11)

  // Marble floor with a gold-lined star, and a curved stage front.
  const marble = canvas(1024, 1024, (c, W) => {
    c.fillStyle = '#e9d6b4'; c.fillRect(0, 0, W, W)
    const n = 8, q = W / n
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2) { c.fillStyle = '#5e0f22'; c.fillRect(i * q, j * q, q, q) }
    c.globalAlpha = 0.13; for (let i = 0; i < 90; i++) { c.strokeStyle = r() > 0.5 ? '#fff' : '#3a1010'; c.lineWidth = 1 + r() * 3; let x = r() * W, y = r() * W; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) c.lineTo(x += (r() - 0.5) * 150, y += (r() - 0.3) * 90); c.stroke() }
    c.globalAlpha = 1; c.strokeStyle = '#c98a2a'; c.lineWidth = 5
    for (let i = 0; i <= n; i++) { c.strokeRect(i * q, -9, 0.1, W + 18); c.strokeRect(-9, i * q, W + 18, 0.1) }
  })
  const floorShape = new THREE.Shape(); floorShape.moveTo(-7, 3); floorShape.lineTo(-7, -1.5); floorShape.quadraticCurveTo(0, -2.7, 7, -1.5); floorShape.lineTo(7, 3)
  const floor = at(new THREE.ShapeGeometry(floorShape, 40), 0, 0, 0, -PI / 2)
  const fuv = floor.attributes.uv; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) / 4.4 + 0.5, fuv.getY(i) / 4.4)
  const casts = new Set(), last = () => set.children.at(-1)
  add(fuse(new THREE.MeshStandardMaterial({ map: texture(marble), roughness: 0.17, envMapIntensity: 0.8 }), [floor], { cast: false }))
  const floorMesh = last()
  const lip = Array.from({ length: 41 }, (_, i) => { const t = i / 40, k = 1 - t; return [-7 * k * k + 7 * t * t, 0, 1.5 * k * k + 2 * k * t * 2.7 + 1.5 * t * t] })
  add(fuse(gold, [tube(lip.map(([x, , z]) => [x, -0.05, z]), 0.075, 80), tube(lip.map(([x, , z]) => [x, -0.62, z + 0.03]), 0.05, 80)], { cast: false }))
  add(fuse(matte('#7a0f28'), [sheet(60, 2, (u, v) => { const p = lip[Math.round(u * 40)]; return [p[0], -1.6 + v * 1.55, p[2]] })], { cast: false }))
  // Shell footlights along the front.
  const feet = lip.filter((_, i) => i % 3 === 2 && i > 3 && i < 37)
  add(fuse(gold, feet.map(([x, , z]) => at(turned([[0.02, 0], [0.12, 0.05], [0.14, 0.14]], 14), x, 0, z - 0.02, 0.5)), { cast: false }))
  add(scatter(ball(0.055, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(3.2) }), feet.map(([x, , z]) => [x, 0.1, z - 0.05])))

  // Peacock wall behind three gold arches.
  const paper = brocade(512, 512, (c, W, H, pen) => {
    c.fillStyle = pen('#07656a'); c.fillRect(0, 0, W, H); c.strokeStyle = c.fillStyle = pen('#a97a2c'); c.lineWidth = 7
    for (const [x, y] of [[128, 128], [384, 384]]) for (const o of [0, 512, -512]) {
      c.beginPath(); c.moveTo(x, y - 92 + o); c.bezierCurveTo(x + 92, y - 10 + o, x + 64, y + 62 + o, x, y + 84 + o); c.bezierCurveTo(x - 64, y + 62 + o, x - 92, y - 10 + o, x, y - 92 + o); c.stroke()
      c.beginPath(); c.ellipse(x, y + 22 + o, 22, 40, 0, 0, 7); c.fill()
      for (const k of [-1, 1]) { c.beginPath(); c.arc(x + k * 128, y + o, 11, 0, 7); c.fill() }
    }
  }, { repeat: [0.75, 0.75], emissive: '#0a4a44', emissiveIntensity: 0.12 })
  add(fuse(paper, [at(new THREE.PlaneGeometry(16, 9).scale(1, 1, 1), 0, 3.5, BACK)], { cast: false }))
  const wallpaper = last(), pu = wallpaper.geometry.attributes.uv; for (let i = 0; i < pu.count; i++) pu.setXY(i, pu.getX(i) * 17, pu.getY(i) * 9.6)
  const wall = new THREE.Shape(); wall.moveTo(-8, 0); wall.lineTo(8, 0); wall.lineTo(8, 8); wall.lineTo(-8, 8)
  const arches = [[0, 1.72, 2.65, 1.75], [-3.35, 1.05, 2.2, 1.3], [3.35, 1.05, 2.2, 1.3], [-6.3, 1.05, 2.2, 1.3], [6.3, 1.05, 2.2, 1.3]], trims = []
  for (const [x, w, spring, rise] of arches) {
    const p = cusps(w, 0.001, spring, rise).map(([a, b]) => [a + x, b])
    wall.holes.push(new THREE.Path(p.map(q => new THREE.Vector2(...q))))
    for (const [grow, t, z] of [[1, 0.045, 0.53], [1.09, 0.028, 0.52]]) trims.push(tube(p.map(([a, b]) => [x + (a - x) * grow, b * (b > spring ? 1 + (grow - 1) * 0.6 : 1), BACK + z]), t, 160))
  }
  add(fuse(paint('#a3123a', { roughness: 0.5, clearcoat: 0.5 }), [new THREE.ExtrudeGeometry(wall, { depth: 0.5, bevelEnabled: false }).translate(0, 0, BACK)]))
  const wallMesh = last()
  // Pillars, beads, brackets: the serial has never heard the word "enough".
  const pillar = x => at(turned([[0.001, 0], [0.27, 0], [0.27, 0.16], [0.19, 0.24], [0.22, 0.34], [0.13, 0.5], [0.15, 1.2], [0.12, 2.1], [0.19, 2.24], [0.13, 2.32], [0.24, 2.5], [0.27, 2.66], [0.001, 2.68]], 24), x, 0, BACK + 0.66)
  const beads = []; for (const x of [-2.02, 2.02]) for (let i = 0; i < 14; i++) beads.push(at(ball(0.045, 10, 8), x + (i % 2 ? 0.1 : -0.1), 2.9 + i * 0.17, BACK + 0.54))
  add(fuse(gold, [...trims, ...[-2.02, 2.02, -4.8, 4.8].map(pillar), ...beads, tube([[-8, 5.35, BACK + 0.55], [8, 5.35, BACK + 0.55]], 0.08, 4)]))

  // The photo.
  const PY = 3.02, PW = 2.35, PH = 1.72, PZ = BACK + 0.2
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshPhysicalMaterial({ map: texture(portrait()), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.1 })); pic.material.emissiveMap = pic.material.map
  pic.position.set(0, PY, PZ); add(pic)
  const rim = (o, t, z) => tube([[-1, -1], [0, -1.015], [1, -1], [1.012, 0], [1, 1], [0, 1.02], [-1, 1], [-1.012, 0]].map(([x, y]) => [x * (PW / 2 + o), PY + y * (PH / 2 + o), PZ + z]), t, 120, true)
  const knobs = []; for (let i = 0; i < 56; i++) { const a = i / 56 * 4, k = Math.floor(a), f = (a - k) * 2 - 1, [x, y] = [[f, -1], [1, f], [-f, 1], [-1, -f]][k]; knobs.push(at(ball(0.05, 9, 7), x * (PW / 2 + 0.09), PY + y * (PH / 2 + 0.09), PZ + 0.09)) }
  add(fuse(gold, [rim(0.02, 0.05, 0.05), rim(0.17, 0.06, 0.05), ...knobs, ...[-1, 1].flatMap(s => [-1, 1].map(t => at(turned([[0.001, 0.09], [0.1, 0.07], [0.17, 0]], 8, true), s * (PW / 2 + 0.1), PY + t * (PH / 2 + 0.1), PZ + 0.06, PI / 2)))]))
  const loop = [], tassels = []
  for (let i = 0; i <= 58; i++) { const t = i / 58 * 2 - 1; loop.push([t * (PW / 2 + 0.1), PY + PH / 2 + 0.12 - (1 - t * t) * 0.42, PZ + 0.24, 1, i]) }
  for (const s of [-1, 1]) for (let i = 1; i < 19; i++) tassels.push([s * (PW / 2 + 0.12), PY + PH / 2 + 0.12 - i * 0.082, PZ + 0.24, 1 - (i > 16 ? -0.4 : 0), i])
  const flower = new THREE.IcosahedronGeometry(0.062, 1); { const p = flower.attributes.position, n = dice(3); for (let i = 0; i < p.count; i++) { const k = 0.82 + n() * 0.36; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k) } flower.computeVertexNormals() }
  const marigold = matte('#ff8a00', { emissive: '#7a2600', emissiveIntensity: 0.55 }), yellow = matte('#ffc31c', { emissive: '#7a4a00', emissiveIntensity: 0.5 })
  const mixFlowers = l => add(scatter(flower, marigold, l.filter((_, i) => i % 3)), scatter(flower, yellow, l.filter((_, i) => i % 3 === 0)))
  mixFlowers([...loop, ...tassels])

  // Sofa: carved gold back, buttoned ivory.
  const button = (x, y) => { const a = x * 5.2, b = y * 5.2, k = abs(sin((a + b) * PI / 2)) * abs(sin((a - b) * PI / 2)); return Math.pow(k, 0.4) * 0.11 }
  const top = x => 1.12 + 0.3 * Math.pow(cos(x / 1.95 * PI / 2), 0.8) + 0.05 * cos(x * 6)
  const SZ = -1.45
  add(fuse(paint('#f1dcae', { roughness: 0.55, clearcoat: 0.35 }), [sheet(150, 44, (u, v) => { const x = (u - 0.5) * 3.8, y = 0.45 + v * (top(x) - 0.45); return [x, y, SZ + button(x, y) * (v > 0.96 ? 0.2 : 1)] }), ...[-0.93, 0, 0.93].map(x => at(ball(0.5, 24, 14), x, 0.5, SZ + 0.38, 0, 0, 0, 0.93, 0.26, 0.76))]))
  casts.add(last())
  const crest = Array.from({ length: 41 }, (_, i) => { const x = (i / 40 - 0.5) * 3.86; return [x, top(x) + 0.03, SZ + 0.05] })
  add(fuse(gold, [tube(crest, 0.065, 100), ...crest.filter((_, i) => i % 2 === 0).map(p => at(ball(0.052, 10, 8), p[0], p[1] + 0.07, p[2])), at(turned([[0.001, 0.1], [0.12, 0.08], [0.24, 0]], 11, true), 0, 1.57, SZ + 0.08, PI / 2), tube([[-1.9, 0.3, SZ + 0.75], [0, 0.26, SZ + 0.82], [1.9, 0.3, SZ + 0.75]], 0.06, 30),
    ...[-1, 1].flatMap(s => [at(ring(0.17, 0.075, 12, 26), s * 1.93, 0.85, SZ + 0.55, 0, 0.25 * s), tube([[s * 1.93, 0.72, SZ + 0.55], [s * 1.98, 0.4, SZ + 0.6], [s * 1.9, 0.05, SZ + 0.72]], 0.06, 16), at(ball(0.09), s * 1.93, 0.85, SZ + 0.58)])]))

  const stand = turned([[0.001, 0], [0.34, 0], [0.34, 0.09], [0.15, 0.2], [0.11, 0.5], [0.17, 0.74], [0.35, 0.84], [0.35, 0.92], [0.001, 0.92]], 28)
  add(fuse(gold, [at(stand, -2.95, 0, -0.9)])); casts.add(last())

  // Bua ji's suitcase. She has packed for a week, and nobody has noticed yet.
  const CX = 2.64, CZ = -0.6, CW = 0.5, CH = 0.8, STRAP = 0.27, power = (v, e) => Math.sign(v) * Math.pow(abs(v), e)
  const leather = canvas(512, 420, (c, W, H) => {
    c.fillStyle = '#a8703a'; c.fillRect(0, 0, W, H)
    for (let i = 0; i < 260; i++) { c.globalAlpha = 0.12; c.strokeStyle = r() > 0.5 ? '#e9bd82' : '#4a2410'; c.lineWidth = 1 + r() * 3; const x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 26); c.stroke() }
    c.globalAlpha = 1; c.fillStyle = '#5a2412'
    for (const [x, y, a, b] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + a * 105, y); c.quadraticCurveTo(x + a * 80, y + b * 80, x, y + b * 105); c.fill() }
  })
  const bulge = x => 1 + 0.42 * sin(x / STRAP * PI / 2 + PI / 2) ** 2
  const body = sheet(72, 30, (u, v) => {
    const a = -PI / 2 - u * PI * 2, k = Math.pow(1 - Math.pow(abs(v * 2 - 1), 7), 0.3), x = CW * power(cos(a), 0.32) * (0.86 + 0.14 * k)
    return [x * (0.02 + 0.98 * Math.pow(k, 0.25)), CH * v + 0.03 * (bulge(x) - 1) * v, 0.17 * power(sin(a), 0.36) * k * bulge(x)]
  }, p => [p[0] / (2 * CW) + 0.5, p[1] / CH])
  const strap = x => { const p = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.02, 0.16], [0.14, 0.18], [0.4, 0.185], [0.66, 0.18], [0.81, 0.12], [0.83, 0], [0.81, -0.12], [0.4, -0.185], [0.02, -0.16]].map(([y, z]) => new THREE.Vector3(0, y, z)), true), 50, 0.02, 8, true); return p.scale(2.1, 1, 1).translate(x, 0, 0) }
  const luggage = new THREE.Group(); luggage.position.set(CX, 0, CZ); luggage.rotation.set(0, -0.14, 0.035); add(luggage)
  const stripe = brocade(128, 128, (c, W, H, pen) => { c.fillStyle = pen('#ff4f93'); c.fillRect(0, 0, W, H); c.fillStyle = pen('#fff0d8'); for (let i = 0; i < 4; i++) c.fillRect(i * 32, 0, 12, H) })
  // The sleeve that would not go in: out of the lid, over the edge, waving.
  const sleeve = sheet(18, 26, (u, v) => { const a = u * PI * 2, w = mix(0.05, 0.085, v) * (1 + 0.1 * sin(a * 3 + v * 14)), y = v < 0.3 ? 0.82 + 0.07 * sin(v / 0.3 * PI) : 0.82 - (v - 0.3) * 0.58, z = Math.min(0.29, v * 0.95); return [-0.38 + 0.05 * sin(v * 6) + cos(a) * w, y + (v < 0.3 ? sin(a) * w * 0.5 : 0), z + sin(a) * w * 0.5] })
  luggage.add(fuse(paint('#fff', { map: texture(leather), roughness: 0.5, clearcoat: 0.45 }), [body]), fuse(matte('#3a160c', { roughness: 0.5 }), [strap(-STRAP), strap(STRAP), tube([[-0.13, 0.8, 0], [-0.11, 0.91, 0], [0, 0.94, 0], [0.11, 0.91, 0], [0.13, 0.8, 0]], 0.024, 24)]),
    fuse(gold, [-STRAP, STRAP].flatMap(x => [at(ring(0.055, 0.013, 8, 4), x, 0.5, 0.215, 0, 0, PI / 4), at(ball(0.014, 8, 6), x, 0.36, 0.208)])), fuse(stripe, [sleeve]))
  const words = texture(canvas(384, 256, (c, W, H) => {
    c.fillStyle = '#fff3cf'; c.beginPath(); c.moveTo(60, 0); c.lineTo(W, 0); c.lineTo(W, H); c.lineTo(60, H); c.lineTo(0, H / 2); c.fill()
    c.fillStyle = '#5a2412'; c.beginPath(); c.arc(42, H / 2, 13, 0, 7); c.fill()
    c.translate(W / 2 + 22, H / 2 + 44); c.rotate(-0.06); c.textAlign = 'center'; c.fillStyle = c.strokeStyle = '#c4061f'; c.lineWidth = 5; c.lineJoin = 'round'; c.font = '800 128px "Nirmala UI", "Noto Sans Devanagari", sans-serif'; c.fillText('7 दिन', 0, 0); c.strokeText('7 दिन', 0, 0)
  }))
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.32), matte('#fff', { map: words, alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: words, emissiveIntensity: 0.16 }))
  tag.position.set(0.06, 0.5, 0.275); tag.rotation.z = -0.1; luggage.add(tag, fuse(matte('#e8d3a0'), [tube([[-0.13, 0.53, 0.275], [-0.15, 0.72, 0.24], [-0.1, 0.88, 0.03]], 0.007, 12)]))

  // The gift nobody opens: a box of soan papdi, as loud as the family.
  const sweets = canvas(512, 320, (c, W, H) => {
    c.fillStyle = '#c4061f'; c.fillRect(0, 0, W, H); c.strokeStyle = c.fillStyle = '#ffc93c'; c.lineWidth = 12; c.strokeRect(14, 14, W - 28, H - 28); c.lineWidth = 4; c.strokeRect(32, 32, W - 64, H - 64)
    for (const x of [70, W - 70]) for (const y of [70, H - 70]) for (let k = 0; k < 8; k++) { c.beginPath(); c.ellipse(x + cos(k * PI / 4) * 18, y + sin(k * PI / 4) * 18, 13, 6, k * PI / 4, 0, 7); c.fill() }
    c.textAlign = 'center'; c.font = '800 84px "Nirmala UI", "Noto Sans Devanagari", sans-serif'; c.fillText('सोन पापड़ी', W / 2, 176); c.font = '700 34px "Nirmala UI", "Noto Sans Devanagari", sans-serif'; c.fillText('शुद्ध देसी घी', W / 2, 238)
  })
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.13), [gold, gold, gold, gold, paint('#fff', { map: texture(sweets), emissive: '#ffffff', emissiveMap: texture(sweets), emissiveIntensity: 0.18 }), gold])
  box.position.set(-2.93, 1.14, -0.62); box.rotation.set(-0.12, 0.2, 0); add(box)

  // Velvet: two gathered side curtains and a swagged top, hung with flowers.
  const drape = s => sheet(110, 30, (u, v) => {
    const y = 6.2 - v * 6.2, tie = Math.exp(-((y - 1.75) ** 2) / 0.75), w = 1.75 - 1.05 * tie + (y < 1.75 ? 0.05 : 0.25 * Math.max(0, (y - 3) / 3)), f = sin(u * 62) * (0.13 - 0.05 * tie) + sin(u * 23 + 1) * 0.06
    return [s * (4.55 - u * w), y, 0.95 + f + (y < 0.1 ? 0.05 : 0)]
  })
  const swag = (x, w, d) => sheet(44, 26, (u, v) => { const t = u * 2 - 1, sag = (1 - t * t) * d; return [x + t * w, 5.15 - v * (0.55 + sag) , 1.05 + 0.14 * sin(v * 26 - t * t * 5) * (0.35 + 0.65 * (1 - t * t)) + 0.12 * v] })
  const swags = [[-3, 1.02, 0.55], [-1, 1.02, 0.62], [1, 1.02, 0.62], [3, 1.02, 0.55]]
  add(fuse(velvet('#b00d2c'), [drape(-1), drape(1), ...swags.map(a => swag(...a))]))
  const fringe = []; for (const [x, w, d] of swags) for (let i = 0; i <= 40; i++) { const t = i / 20 - 1; fringe.push(at(new THREE.CapsuleGeometry(0.018, 0.12, 2, 6), x + t * w, 5.15 - 0.62 - (1 - t * t) * d, 1.2)) }
  add(fuse(gold, [...fringe, ...[-1, 1].flatMap(s => [tube([[s * 4.62, 1.9, 1.0], [s * 4.2, 1.72, 1.24], [s * 3.86, 1.8, 1.05]], 0.05, 20), at(turned([[0.001, 0.16], [0.07, 0.1], [0.05, 0.05], [0.1, -0.02], [0.08, -0.3], [0.001, -0.3]], 14), s * 3.95, 1.5, 1.2)])], { cast: false }))

  // Two chandeliers, because one was "a bit simple".
  const flames = [], drops = [], metal = []
  for (const x of [-1.98, 1.98]) {
    const y = 3.72, z = -0.75
    metal.push(at(turned([[0.001, 1.6], [0.02, 1.58], [0.02, 0.66], [0.1, 0.56], [0.05, 0.42], [0.14, 0.26], [0.08, 0.12], [0.05, -0.1], [0.12, -0.22], [0.001, -0.34]], 18), x, y, z))
    for (const [rad, h, n] of [[0.62, 0, 10], [0.36, 0.36, 7]]) {
      metal.push(at(ring(rad, 0.024, 8, 44), x, y + h, z, PI / 2))
      for (let i = 0; i < n; i++) {
        const a = i / n * PI * 2, px = x + cos(a) * rad, pz = z + sin(a) * rad
        metal.push(tube([[x, y + h + 0.1, z], [x + cos(a) * rad * 0.55, y + h - 0.13, z + sin(a) * rad * 0.55], [px, y + h, pz]], 0.014, 10), at(turned([[0.02, 0], [0.05, 0.045], [0.018, 0.05], [0.018, 0.13]], 8, true), px, y + h, pz))
        flames.push([px, y + h + 0.18, pz])
        for (let k = 0; k < 3; k++) drops.push([px, y + h - 0.07 - k * 0.075, pz, 1 - k * 0.12, i + k])
      }
      for (let i = 0; i < 34; i++) { const a = i / 34 * PI * 2, d = abs(sin(a * n / 2)); drops.push([x + cos(a) * rad * 0.97, y + h - 0.03 - d * 0.1, z + sin(a) * rad * 0.97, 0.62, i]) }
    }
  }
  add(fuse(gold, metal, { cast: false }))
  add(scatter(at(new THREE.OctahedronGeometry(0.036), 0, 0, 0, 0, 0, 0, 1, 1.5, 1), new THREE.MeshStandardMaterial({ color: '#fff3dc', metalness: 0.75, roughness: 0.06, flatShading: true, emissive: '#ffcf8a', emissiveIntensity: 0.35 }), drops))
  const fire = scatter(at(ball(0.034, 10, 8), 0, 0, 0, 0, 0, 0, 1, 1.75, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc468').multiplyScalar(5) }), flames); add(fire)

  // Marigold strings across the top of the frame.
  const toran = []; for (const [x0, x1] of [[-4, -2], [-2, 0], [0, 2], [2, 4]]) for (let i = 0; i < 24; i++) { const t = i / 24 * 2 - 1; toran.push([x0 + (x1 - x0) * i / 24, 4.62 - (1 - t * t) * 0.32, 1.42, 1.15, i]) }
  mixFlowers(toran)
  // Near things first: the wall behind them is then never painted twice. Only the furniture casts shadows.
  set.children.forEach((m, i) => { m.renderOrder = m === wallpaper ? 9 : m === floorMesh ? 8 : m === wallMesh ? 7 : 3; m.castShadow = casts.has(m) })
  luggage.children.forEach(m => { m.castShadow = true })
  return set
}

export function light(world) {
  const key = new THREE.SpotLight('#ffd7a0', 470, 0, 0.3, 0.85, 2)
  key.position.set(-4.2, 8.2, 8.5); key.target.position.set(0, 0.9, 0.3); key.castShadow = true
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 5; key.shadow.camera.far = 18; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.025; key.shadow.radius = 4
  const rim = new THREE.DirectionalLight('#6fa4ff', 2.6); rim.position.set(5, 5, -4.5)
  const lamp = new THREE.PointLight('#ffb35c', 6, 7, 1.7); lamp.position.set(0, 4.3, 0.1)
  world.add(key, key.target, rim, lamp, new THREE.HemisphereLight('#ffcaa0', '#4a1030', 0.22))
  return { lamp }
}
