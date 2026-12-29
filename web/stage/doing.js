import { THREE, paint, matte, gold, texture, canvas, sheet, turned, at, fuse, ball, ring, tube, scatter, dice } from './kit.js'
import { makeTag } from './facts.js'
import { clamp, measure, mix, money, saying, smooth } from './motion.js'

const { PI, sin, cos, min, max, round, floor } = Math
export const LONG = 4.2 // seconds for one answer
const FONT = '"Anek Latin", "Anek Devanagari", "Nirmala UI", system-ui, sans-serif'
const O = new THREE.Object3D(), SHUT = new THREE.Matrix4().makeScale(0, 0, 0)
const put = (mesh, i, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(sx, sy, sz); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix) }
const many = (geometry, material, n) => { const m = new THREE.InstancedMesh(geometry, material, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, SHUT); return m }
const basic = o => new THREE.MeshBasicMaterial(o)
const group = (...parts) => new THREE.Group().add(...parts)
/** A drop that lands with one small bounce. k runs 0..1. */
const land = k => k < 0.7 ? 1 - (k / 0.7) ** 2 : 0.09 * (1 - ((k - 0.85) / 0.15) ** 2)

/** Faces for the puppets, in the words of stage.js. */
export const FACE = {
  busy: { hx: 0.12, brow: 0.01, lid: 0.95 },
  glad: { hx: -0.06, y: 0.06, brow: 0.035, curve: 1.3, lid: 0.8 },
  low: { hx: 0.22, tx: 0.08, y: -0.05, brow: 0.02, slant: -0.45, lid: 0.8, curve: -1 },
  wow: { y: 0.08, tx: -0.08, hx: -0.04, brow: 0.055, slant: -0.12, lid: 1.32, pupil: 0.6, curve: -0.5 },
  dull: { hx: 0.12, tx: 0.08, y: -0.06, hz: 0.1, brow: -0.005, slant: -0.25, lid: 0.45, curve: -0.6 },
}
/** Hands by side of the picture: L and R are [x out from the body, y above the waist, z]. */
const hands = (p, L, R) => { const [a, b] = p.side > 0 ? [R, L] : [L, R], o = {}; if (a) [o.ax, o.ay, o.az] = a; if (b) [o.bx, o.by, o.bz] = b; return o }
const UP = [0.4, 0.86, 0.22], OPEN = [0.52, 0.3, 0.26], CHEEK = [0.13, 0.6, 0.38]
/** The hand position that touches a place on the stage. */
const reach = (p, x, y, z, side) => { const k = p.root.scale.x; return [(x - p.home) / k * side, y / k - 0.98, (z - p.depth) / k] }
const shrug = p => { p.pose({ ...hands(p, OPEN, OPEN), y: 0.1, hz: 0.22, tx: -0.05, brow: 0.05, slant: -0.25, lid: 1.05, curve: -0.55 }); p.gaze(0, 0.1); p.kick({ y: 2.5 }) }
const turn = (p, a) => { p.s.ty.to = a * 0.7; p.s.hy.to = a * 0.6; p.gaze(clamp(a * 1.5, -0.9, 0.9), 0) }

// ---------- pour ----------
function pour() {
  const TX = 0.5, TZ = 0.75, TOP = 0.72, CUP = 0.7, R = 0.25, LINE = 0.55
  const syrup = paint('#7b2fd6', { roughness: 0.12, transparent: true, opacity: 0.9, emissive: '#35107a', emissiveIntensity: 0.55, side: THREE.DoubleSide })
  const table = fuse(paint('#1b5a52'), [at(turned([[0.001, 0], [0.3, 0], [0.3, 0.06], [0.1, 0.14], [0.07, 0.4], [0.14, 0.6], [0.4, TOP - 0.05], [0.4, TOP], [0.001, TOP]], 32, true), TX, 0, TZ)])
  const rim = fuse(gold, [at(ring(0.4, 0.022), TX, TOP - 0.02, TZ, PI / 2), at(ring(0.3, 0.02), TX, 0.05, TZ, PI / 2)])
  const glass = new THREE.Mesh(at(new THREE.CylinderGeometry(R + 0.02, R, CUP, 40, 1, true), TX, TOP + CUP / 2, TZ), new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.08, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); glass.renderOrder = 12
  const lip = fuse(paint('#eaf6ff'), [at(ring(R + 0.02, 0.011), TX, TOP + CUP, TZ, PI / 2)], { cast: false })
  // The right amount is a green band round the glass, with a gold line at each end.
  const band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.024, R + 0.024, 1, 40, 1, true), basic({ color: '#2fe08a', transparent: true, opacity: 0.16, depthWrite: false })), lines = [0, 1].map(() => fuse(basic({ color: '#0c7a48' }), [at(ring(R + 0.026, 0.009), 0, 0, 0, PI / 2)], { cast: false }))
  band.position.set(TX, 0, TZ); band.renderOrder = 13
  const inside = fuse(paint('#6a24c4', { roughness: 0.4, clearcoat: 0.3, emissive: '#4a1498', emissiveIntensity: 0.7 }), [new THREE.CylinderGeometry(R, R - 0.012, 1, 32).translate(0, 0.5, 0)], { cast: false }), coat = fuse(syrup, [new THREE.CylinderGeometry(R + 0.045, R + 0.06, 1, 32, 1, true).translate(0, -0.5, 0)], { cast: false })
  inside.position.set(TX, TOP + 0.012, TZ); coat.position.set(TX, TOP + CUP + 0.01, TZ)
  const flow = fuse(syrup, [new THREE.CylinderGeometry(0.03, 0.022, 1, 12).translate(0, -0.5, 0)], { cast: false })
  const pool = fuse(syrup, [at(ball(1, 40, 12), 0, 0, 0, 0, 0, 0, 1, 0.045, 1)], { cast: false }); pool.position.set(TX, 0.01, TZ + 0.1)
  const drips = many(new THREE.CapsuleGeometry(0.022, 0.12, 3, 8), syrup, 9)
  const label = texture(canvas(1024, 288, (c, W, H) => {
    c.fillStyle = '#fff4d8'; c.fillRect(0, 0, W, H); c.fillStyle = '#b3122f'; c.fillRect(0, 0, W, 40); c.fillRect(0, H - 40, W, 40)
    c.textAlign = 'center'; c.font = `800 118px ${FONT}`; for (const x of [W / 4, W * 3 / 4]) c.fillText('SYRUP', x, 186)
  }))
  // The bottle's origin is its mouth.
  const bottle = group(
    fuse(paint('#6b2408', { roughness: 0.15 }), [turned([[0.001, -0.92], [0.18, -0.92], [0.2, -0.88], [0.2, -0.38], [0.17, -0.28], [0.075, -0.2], [0.07, 0]], 32)]),
    fuse(matte('#fff', { map: label }), [new THREE.CylinderGeometry(0.206, 0.206, 0.36, 32, 1, true).rotateY(PI / 2).translate(0, -0.62, 0)]), fuse(gold, [at(ring(0.076, 0.018), 0, -0.02, 0, PI / 2)]))
  const duck = group(fuse(paint('#ffc81e'), [at(ball(0.2), 0, 0.09, 0, 0, 0, 0, 1.25, 0.75, 0.95), at(ball(0.13), 0.14, 0.3, 0), at(ball(0.09), -0.25, 0.16, 0, 0, 0, 0.6, 1, 0.5, 0.8)]), fuse(paint('#f0641e'), [at(ball(0.06), 0.27, 0.28, 0, 0, 0, 0, 1.3, 0.5, 1)]), fuse(paint('#140a0c'), [0.09, -0.09].map(z => at(ball(0.022, 8, 6), 0.21, 0.35, z))))
  // Syrup over the whole stage: a surface that waves and a front that follows the edge of the stage.
  const NX = 44, NZ = 12, edge = u => { const x = u * 2 - 1; return [x * 7, 1.5 + (1 - x * x) * 0.6] }
  const sea = new THREE.Mesh(sheet(NX, NZ, (u, v) => { const [x, z] = edge(u); return [x, 0, mix(z, -2.3, v)] }), syrup), face = new THREE.Mesh(sheet(NX, 1, (u, v) => { const [x, z] = edge(u); return [x, v, z] }), syrup)
  sea.frustumCulled = face.frustumCulled = false; sea.renderOrder = face.renderOrder = 11
  const pos = sea.geometry.attributes.position, nor = sea.geometry.attributes.normal, front = face.geometry.attributes.position
  const G = group(table, rim, glass, lip, band, ...lines, inside, coat, flow, pool, drips, bottle, duck, sea, face)
  const petals = makePetals(); G.add(petals.mesh)
  let end = 0
  return {
    group: G, who: 'dadi', stand: [-0.52, 0.3], cam: { wide: [0, 1.75, 4.2, 3.75], tall: [0, 1.75, 2.75, 3.75] }, tag: [0.72, 2.72],
    start({ p, m, low, high, amount }) {
      const a = LINE * CUP * min(1, low / high), b = LINE * CUP; end = 1 + (m.at === 'none' || !amount ? 0 : 0.5 + 0.35 * m.part + 1.5 * m.over)
      band.scale.y = max(0.02, b - a); band.position.y = TOP + 0.012 + (a + b) / 2; lines.forEach((l, i) => l.position.set(TX, TOP + 0.012 + (i ? b : a), TZ))
      const hold = (y, more = {}) => { p.pose({ ...FACE.busy, ...hands(p, [0.2, 0.36, 0.44], reach(p, 0.02, y, TZ, 1)), ...more }); turn(p, 0.42); p.gaze(0.7, -0.5) }
      if (m.at === 'none') return [[0.05, () => { p.pose({}); turn(p, 0.4); p.gaze(0.8, -0.4) }], [0.8, () => shrug(p)], [1.9, () => { p.s.hz.to = -0.2 }]]
      return [
        [0.02, () => hold(1.15)], [0.55, () => hold(1.6)],
        ...m.over > 0.3 ? [[1.7, () => { hold(1.6, { ...FACE.wow, ...hands(p, UP, reach(p, 0.02, 1.6, TZ, 1)) }); p.jawDrop = 0.6; p.gasp = true; p.kick({ y: 2.5 }) }]] : [],
        [end + 0.35, () => {
          if (m.at === 'right') { p.pose({ ...FACE.glad, ...hands(p, CHEEK, [0.4, 0.5, 0.4]) }); turn(p, 0.1); p.kick({ y: 3 }) }
          else if (m.at === 'low') { p.pose({ ...FACE.low, ...hands(p, [0.36, 0.05, 0.2], CHEEK), tx: 0.2 }); turn(p, 0.6); p.gaze(0.8, -0.8) }
          else if (m.over > 0.6) p.pose({ ...FACE.wow, ...hands(p, UP, UP) })
          else { p.pose({ ...FACE.wow, ...hands(p, CHEEK, CHEEK) }); p.gaze(0.7, -0.8) }
        }],
        [end + 0.9, () => { p.gasp = false; if (m.at !== 'low') p.gaze(0, 0.05) }],
      ]
    },
    show({ p, m, amount, high, calm, wide }, t, time) {
      petals.fall(m.at === 'right' ? t - end - 0.4 : 0, calm, 4)
      const none = m.at === 'none' || !amount, tip = none && m.at === 'none' ? 0 : smooth(0.6, 1, t) * (1 - smooth(end, end + 0.35, t)), k = none ? 0 : smooth(1, end, t), cup = min(CUP - 0.02, max(amount ? 0.022 : 0, LINE * CUP * (amount || 0) / high))
      // Nothing to pour: the bottle stands on the floor. Pouring: it is lifted, tipped and put away again.
      const up = m.at === 'none' ? 0 : smooth(0.05, 0.6, t), away = smooth(end + 0.2, end + 0.75, t), rest = m.over > 0.6 ? 5 : 0
      bottle.position.set(mix(mix(-0.12, 0.1, up), TX - 0.03, tip) + away * 0.0, mix(mix(0.93, 1.7, up), TOP + CUP + 0.24, tip) * (1 - away) + away * (0.93 + rest), mix(1.35, TZ, up * (1 - away))); bottle.rotation.z = -1.95 * tip
      const full = min(1, k * (m.over ? 1.6 + 2.5 * m.over : 1)), high1 = cup * full
      inside.visible = high1 > 0.004; inside.scale.y = max(0.001, high1)
      const on = !none && t > 0.92 && t < end + 0.04, top = bottle.position.y - 0.02
      flow.visible = on; flow.position.set(TX - 0.01, top, TZ); const fat = 0.55 + 1.3 * m.over; flow.scale.set(fat, max(0.05, top - TOP - 0.02 - high1), fat)
      const spill = LINE * amount / high > 1 ? smooth(0.22, 1, k) : 0
      coat.visible = spill > 0.02; coat.scale.y = max(0.01, CUP * smooth(0, 0.35, spill))
      pool.visible = spill > 0.2 && m.over < 0.5; pool.scale.setScalar(max(0.01, smooth(0.2, 1, spill) * (0.35 + 1.4 * m.over))); pool.scale.y = 1
      for (let i = 0; i < 9; i++) { const a = i * 2.4, f = (time * 1.6 + i * 0.37) % 1; if (spill > 0.25 && (t < end + 0.7 || m.over > 0.3 && i % 3 === 0)) put(drips, i, TX + cos(a) * 0.41, TOP * (1 - f * f), TZ + sin(a) * 0.41); else drips.setMatrixAt(i, SHUT) } drips.instanceMatrix.needsUpdate = true
      const flood = smooth(0.42, 1, m.over) * 1.12 * smooth(0.3, 1, k); sea.visible = face.visible = duck.visible = flood > 0.02
      if (flood > 0.25) { const bob = calm ? 0 : sin(time * 2.6) * 0.05; p.s.y.to = (flood - 0.25) * 0.55 + bob; p.s.tz.to = calm ? 0 : sin(time * 1.9) * 0.13 }
      if (!sea.visible) return
      const wave = calm ? 0 : min(0.07, flood * 0.3), W = x => sin(x * 1.7 + time * 2.7), row = NX + 1
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, flood + wave * (W(x) * 0.6 + sin(z * 2.3 - time * 3.1 + x) * 0.4)); const dx = -wave * 1.02 * cos(x * 1.7 + time * 2.7), dz = -wave * 0.92 * cos(z * 2.3 - time * 3.1 + x), l = Math.hypot(dx, 1, dz); nor.setXYZ(i, dx / l, 1 / l, dz / l) }
      for (let i = 0; i < row; i++) front.setY(row + i, pos.getY(i))
      pos.needsUpdate = nor.needsUpdate = front.needsUpdate = true
      duck.position.set((wide ? 1.32 : 1.08) + (calm ? 0 : sin(time * 0.9) * 0.08), flood + wave * W(1.3) * 0.7, 1); duck.rotation.set(0, 0.35 + sin(time * 0.7) * 0.2, calm ? 0 : sin(time * 2.7) * 0.12); duck.scale.setScalar(smooth(0.1, 0.6, flood) * 1.15 + 0.001)
    },
  }
}

// ---------- the painted sky, for waiting and for the bus ----------
function makeSky() {
  const u = { uDay: { value: 0.3 } }
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 5).translate(0, 2.5, 0), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float uDay;
      float hash(vec2 q){ return fract(sin(dot(q, vec2(12.99, 78.23))) * 43758.5); }
      float hill(float x, float a, float b){ return a + .16 * sin(x * b) + .09 * sin(x * b * 2.3 + 1.); }
      void main(){
        float a = 6.28318 * (uDay - .25), h = sin(a), day = smoothstep(-.12, .3, h), low = exp(-h * h * 9.), eve = step(cos(a), 0.), up = clamp((p.y - .8) / 3.6, 0., 1.);
        vec3 c = mix(mix(vec3(.05, .06, .2), vec3(.012, .014, .07), up), mix(vec3(.55, .8, 1.), vec3(.1, .34, .85), up), day);
        vec3 glow = mix(mix(vec3(1.3, .62, .3), vec3(.75, .42, .62), up), mix(vec3(1.2, .26, .06), vec3(.3, .07, .36), up), eve);
        c = mix(c, glow, low * .92);
        vec2 sun = vec2(-cos(a) * 2., 1.25 + h * 2.6), moon = vec2(cos(a) * 2., 1.25 - h * 2.4);
        float d = length(p - sun), m = length(p - moon);
        c += vec3(1., .5, .2) * exp(-d * d * 1.6) * .5 * step(-.3, h); c = mix(c, mix(vec3(2., 1.7, 1.), vec3(2.1, .75, .2), low), smoothstep(.36, .33, d));
        float shade = smoothstep(.29, .27, length(p - moon - vec2(.13, .08)));
        c = mix(c, vec3(1.25, 1.2, 1.), smoothstep(.31, .29, m) * (1. - shade) * (1. - day) * (1. - low));
        vec2 g = p * 5., i = floor(g); float s = hash(i); c += vec3(1.) * step(.86, s) * smoothstep(.13, .02, length(fract(g) - .3 - .4 * vec2(hash(i + 3.), hash(i + 7.)))) * (1. - day) * (1. - low * .7) * up * 1.6;
        float lit = .22 + .78 * max(day, low * .5);
        c = mix(c, mix(vec3(.14, .24, .36), vec3(.42, .16, .2), low) * lit, smoothstep(.01, -.01, p.y - hill(p.x, 1.35, 1.1)));
        c = mix(c, mix(vec3(.12, .32, .1), vec3(.24, .13, .06), low * .7) * lit, smoothstep(.01, -.01, p.y - hill(p.x + 4., .95, .8)));
        gl_FragColor = vec4(c, 1.);
      }` }))
  const G = group(cloth, fuse(gold, [tube([[-3.8, 5, 0.03], [3.8, 5, 0.03]], 0.05, 4), tube([[-3.75, 0.05, 0.03], [3.75, 0.05, 0.03]], 0.05, 4), ...[-3.7, 3.7].map(x => tube([[x, 0, 0.03], [x, 5, 0.03]], 0.04, 4))], { cast: false }))
  G.position.z = -0.5
  return { group: G, day(d) { u.uDay.value = d - floor(d) }, drop(t) { G.position.y = 5.5 * (1 - smooth(0, 0.45, t)) } }
}

/** Marigold petals: every right answer ends with them. */
function makePetals() {
  const N = 54, r = dice(5), shape = sheet(3, 3, (u, v) => { const x = (u - 0.5) * 0.12 * (1 - (v - 0.5) ** 2 * 2.4), y = (v - 0.5) * 0.16; return [x, y, x * x * 5 + y * y * 3] })
  const mesh = many(shape, matte('#fff', { side: THREE.DoubleSide, emissive: '#7a2600', emissiveIntensity: 0.4 }), N), tint = ['#ff8a00', '#ffc31c', '#ff5a1e'].map(c => new THREE.Color(c)), spots = Array.from({ length: N }, () => Array.from({ length: 6 }, r))
  spots.forEach((_, i) => mesh.setColorAt(i, tint[i % 3])); mesh.frustumCulled = false
  return { mesh, fall(t, calm, spread) {
    mesh.visible = t > 0; if (t <= 0) return
    spots.forEach(([a, b, c, d, e, f], i) => {
      const y = 4.4 - max(0, (calm ? 9 : t) - c * 0.7) * (2.2 + d), down = max(0.03, y), on = y > 0.03, w = on ? min(9, t * 3 + e * 9) : e * 9
      put(mesh, i, (a - 0.5) * spread + (on ? sin(w) * 0.12 : sin(e * 9) * 0.12), down, 0.75 + b * 0.9, on ? w : PI / 2, on ? w * 0.7 : 0, f * 6)
    })
    mesh.instanceMatrix.needsUpdate = true
  } }
}

// ---------- wait ----------
function waitFor(sky) {
  const CX = 0.72, CY = 1.86, CZ = 0.1, R = 0.6
  const dial = canvas(512, 512, () => {}), map = texture(dial)
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 48), matte('#fff', { map, roughness: 0.4, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.22 })); face.position.z = 0.07
  const smear = new THREE.Mesh(new THREE.CircleGeometry(R * 0.82, 48), basic({ transparent: true, depthWrite: false, map: texture(canvas(256, 256, (c, W) => { const g = c.createConicGradient(0, W / 2, W / 2); for (let i = 0; i <= 6; i++) { g.addColorStop(i / 6, 'rgba(40,10,25,.75)'); if (i < 6) g.addColorStop((i + 0.5) / 6, 'rgba(40,10,25,.12)') } c.fillStyle = g; c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.fill() })) })); smear.position.z = 0.09
  const hand = (l, w, color, z) => { const h = group(fuse(paint(color), [at(new THREE.CapsuleGeometry(w, l, 4, 10), 0, l / 2 - 0.04, 0)], { cast: false })); h.position.z = z; return h }
  const big = hand(0.42, 0.024, '#2a0714', 0.12), small = hand(0.27, 0.032, '#b3122f', 0.105)
  const bell = s => at(turned([[0.001, 0.17], [0.1, 0.14], [0.15, 0.04], [0.17, 0]], 22), s * 0.36, R - 0.02, 0, 0, 0, -s * 0.55)
  const bells = fuse(gold, [bell(-1), bell(1)]), clock = group(fuse(paint('#c4142e'), [at(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.13, 48), 0, 0, 0, PI / 2)]), fuse(gold, [at(ring(R + 0.03, 0.045, 12, 60), 0, 0, 0.06), at(ball(0.045), 0, 0, 0.14)]), bells, face, smear, big, small)
  // A calendar for days: one leaf after another flies off.
  const page = canvas(384, 384, () => {}), pageMap = texture(page), write = n => {
    const c = page.getContext('2d'); c.fillStyle = '#fff6e2'; c.fillRect(0, 0, 384, 384); c.fillStyle = '#c4142e'; c.fillRect(0, 0, 384, 92); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = `800 62px ${FONT}`; c.fillText('DAY', 192, 68)
    const text = n.toLocaleString('en-IN'); c.fillStyle = '#2a0714'; c.font = `800 ${text.length > 5 ? 84 : text.length > 3 ? 120 : 190}px ${FONT}`; c.fillText(text, 192, text.length > 3 ? 280 : 306); pageMap.needsUpdate = true
  }
  const leafShape = sheet(6, 6, (u, v) => [(u - 0.5) * 1.06, -v * 1.06, sin(v * 2) * 0.12]), leaves = many(leafShape, matte('#fff6e2', { side: THREE.DoubleSide, emissive: '#6a5a3a', emissiveIntensity: 0.3 }), 9)
  const pageMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), matte('#fff', { map: pageMap, emissive: '#fff', emissiveMap: pageMap, emissiveIntensity: 0.22 })); pageMesh.position.z = 0.075
  const calendar = group(fuse(paint('#8a4a1c'), [new THREE.BoxGeometry(1.24, 1.26, 0.12)]), pageMesh, fuse(gold, [-0.3, 0.3].map(x => at(ring(0.07, 0.018, 8, 20), x, 0.58, 0.08, 0, PI / 2)), { cast: false }), leaves)
  const post = fuse(gold, [at(turned([[0.001, 0], [0.34, 0], [0.32, 0.07], [0.08, 0.16], [0.05, 0.5], [0.09, 0.62], [0.05, 0.75], [0.05, 1.3]], 24), 0, 0, 0)]); post.position.set(CX, 0, CZ - 0.02)
  // What the puppet waited for.
  const box = group(fuse(paint('#0b7d6a'), [new THREE.BoxGeometry(0.66, 0.5, 0.5).translate(0, 0.25, 0)]), fuse(paint('#ffc31c'), [new THREE.BoxGeometry(0.13, 0.51, 0.51).translate(0, 0.25, 0), new THREE.BoxGeometry(0.67, 0.51, 0.11).translate(0, 0.25, 0), ...[-1, 1].map(s => at(ring(0.1, 0.034, 10, 22), s * 0.11, 0.57, 0, 0, 0, s * 0.5, 1, 0.75, 1)), at(ball(0.055), 0, 0.53, 0)]))
  const cord = fuse(basic({ color: '#ffe3ae' }), [new THREE.CylinderGeometry(0.008, 0.008, 8, 5).translate(0, 4.5, 0)], { cast: false }); box.add(cord)
  // Long waits: a beard, cobwebs, a spider and dust.
  const hair = paint('#eceae6', { roughness: 0.6, clearcoat: 0.25, side: THREE.DoubleSide, emissive: '#b0aca4', emissiveIntensity: 0.4 }), beard = fuse(hair, [sheet(44, 24, (u, v) => { const s = u * 2 - 1, w = 0.33 * (1 - v ** 1.6 * 0.86); return [s * w + 0.035 * sin(v * 9) * v, -v, 0.36 - s * s * 0.2 + 0.022 * sin(u * 24 + v * 5) * (1 - v * 0.4) + 0.07 * sin(v * PI)] })]); beard.position.set(0, -0.2, 0)
  const web = texture(canvas(512, 512, (c, W) => {
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3.5; const n = 7, a = i => PI / 2 * i / (n - 1)
    for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(cos(a(i)) * W, sin(a(i)) * W); c.stroke() }
    for (let k = 1; k < 8; k++) for (let i = 0; i < n - 1; i++) { const r = k * W / 8.4, m = (a(i) + a(i + 1)) / 2; c.beginPath(); c.moveTo(cos(a(i)) * r, sin(a(i)) * r); c.quadraticCurveTo(cos(m) * r * 0.86, sin(m) * r * 0.86, cos(a(i + 1)) * r, sin(a(i + 1)) * r); c.stroke() }
  }))
  // [corner x, y, z, size, turn]: the threads fan out down and right from the corner.
  const webs = [[CX - R - 0.04, CY + R, CZ + 0.22, 0.85, 0], [CX + R + 0.06, CY - 0.4, CZ + 0.2, 0.9, -PI / 2], [CX - 0.04, CY - R, CZ + 0.05, 1.1, -PI / 2], [-0.3, 2.9, 0.1, 0.9, 0]].map(([x, y, z, s, r]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, -0.5, 0), basic({ map: web, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.rotation.z = r; m.userData.s = s; m.renderOrder = 14; return m })
  const spider = group(fuse(paint('#1b1016'), [ball(0.055), at(ball(0.035), 0, -0.06, 0), ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(i => tube([[0, 0, 0], [s * 0.09, 0.06 - i * 0.03, 0.02], [s * 0.13, -0.02 - i * 0.04, 0.02]], 0.007, 6))), at(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), 0, 0.5, 0)]))
  const heaps = fuse(matte('#b8a488', { roughness: 1 }), [[-1.05, 0.9, 0.5], [-0.1, 0.95, 0.42], [0.72, 0.7, 0.75], [1.35, 0.8, 0.45], [-0.55, 1.15, 0.6], [0.35, 1.2, 0.5]].map(([x, z, s]) => at(ball(s, 20, 8), x, 0, z, 0, 0, 0, 1, 0.24, 0.6)))
  const petals = makePetals(), G = group(clock, calendar, post, box, beard, ...webs, spider, heaps, petals.mesh)
  clock.position.set(CX, CY, CZ); calendar.position.set(CX, CY, CZ)
  let last = -1, leaving = 9
  const black = '#0e0808'
  return {
    group: G, sky, who: 'papa', stand: [-0.62, 0.35], cam: { wide: [0, 2, 4.2, 4.3], tall: [0, 2, 2.85, 4.2] }, tag: [0.72, 3.12],
    start({ p, m, unit, low, high }) {
      const days = unit === 'days'; clock.visible = !days; calendar.visible = days; last = -1; p.head.add(beard); leaving = m.at === 'low' ? 1 + 0.9 * m.part : 9
      const c = dial.getContext('2d'); c.fillStyle = '#fff6e2'; c.fillRect(0, 0, 512, 512); c.translate(256, 256)
      if (high <= 60) { c.fillStyle = '#7fdca6'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 250, low / 30 * PI - PI / 2, max(high / 30, low / 30 + 0.05) * PI - PI / 2); c.fill() }
      c.fillStyle = '#2a0714'; c.font = `800 58px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) c.fillText(i, sin(i * PI / 6) * 196, -cos(i * PI / 6) * 196 + 4); for (let i = 0; i < 60; i++) { c.rotate(PI / 30); c.fillRect(-2, -248, i % 5 === 4 ? 7 : 3, i % 5 === 4 ? 16 : 9) } c.setTransform(1, 0, 0, 1, 0, 0); map.needsUpdate = true
      const watch = () => { p.pose({ ...FACE.busy, ...hands(p, [0.22, 0.1, 0.36], [0.2, 0.1, 0.38]), hx: -0.05, curve: 0.4 }); turn(p, 0.5); p.gaze(0.85, 0.15) }
      if (m.at === 'none') return [[0.05, watch], [0.9, () => shrug(p)], [2, () => { p.s.hz.to = -0.2 }]]
      if (m.at === 'low') return [[0.05, watch], [leaving - 0.35, () => { p.pose({ ...FACE.dull, ...hands(p, [0.4, 0.3, 0.3], [0.3, 0.1, 0.2]), hz: 0 }); turn(p, -1.1); p.kick({ y: 2 }) }], ...[0.3, 0.6, 0.9].map(s => [leaving + s, () => p.kick({ y: 3, tz: s === 0.6 ? 2 : -2 })])]
      if (m.at === 'right') return [[0.05, watch], [1.7, () => { p.s.hz.to = 0.08; p.gaze(0.3, 0.1) }], [3, () => { p.pose({ ...FACE.glad, ...hands(p, UP, UP) }); turn(p, days ? 0.1 : 0.25); p.kick({ y: 6 }) }]]
      return [[0.05, watch], [1.1, () => { p.pose({ ...FACE.dull, ...hands(p, [0.3, 0.05, 0.25], CHEEK) }); turn(p, 0.3) }], [2.1, () => { p.pose({ ...FACE.dull, ...hands(p, [0.36, 0, 0.12], [0.36, 0, 0.12]), lid: mix(0.5, 0.2, m.over), hx: 0.2, hz: 0.16, y: -0.08 - 0.12 * m.over }); turn(p, 0.1) }], [3.2, () => { p.s.lid.to = 0.7; p.gaze(0.1, 0.1) }]]
    },
    show({ p, m, amount, unit, calm }, t, time) {
      const n = m.at === 'none' ? 0 : max(0, amount), run = smooth(0.4, 3, t), days = unit === 'days', gone = n * run
      sky.drop(t)
      // The sun may cross the sky twice a second at most, so a wild number never flashes.
      const turns = days ? n : n / 1440, shown = calm ? turns % 1 : min(turns, 4); sky.day(0.42 + shown * run)
      if (days) {
        const day = round(gone); if (day !== last && (day === n || calm || floor(t * 12) !== floor((t - 0.02) * 12) || last < 0)) { last = day; write(day) }
        const fly = min(n, 9 * (0.3 + 0.7 * m.part) + 0); for (let i = 0; i < 9; i++) { const k = (t - 0.5 - i * 0.27) / 0.9; if (i >= min(fly, n) || k <= 0 || k >= 1 || calm) leaves.setMatrixAt(i, SHUT); else put(leaves, i, k * k * (i % 2 ? 1.1 : -0.6), 0.52 + sin(k * 3) * 0.5 - k * k * 2.6, 0.12 + k * 1.1, -k * 3, k * (i % 2 ? 2 : -2), k * 1.4, 1 - k * 0.3) } leaves.instanceMatrix.needsUpdate = true
      } else {
        const speed = n / 60 * 0.58 * (t > 0.4 && t < 3 ? sin((t - 0.4) / 2.6 * PI) : 0), blur = clamp((speed - 2.2) / 5, 0, 1)
        big.rotation.z = -gone / 60 * PI * 2; small.rotation.z = -gone / 720 * PI * 2 - 10 * PI / 6; big.visible = blur < 0.7 || calm
        smear.material.opacity = calm ? 0 : blur * 0.8; smear.rotation.z = -time * 7; const ringing = m.at === 'right' && t > 2.95 && t < 3.7 && !calm
        clock.rotation.z = ringing ? sin(time * 60) * 0.035 : blur * (calm ? 0 : sin(time * 40) * 0.02)
      }
      const old = m.over * smooth(0.8, 3.1, t); beard.visible = old > 0.01; beard.scale.set(0.6 + 0.4 * smooth(0, 0.35, old), 0.12 + 1.25 * old, 1)
      p.stache.children.concat(p.stache).forEach(s => s.material?.color.set(black).lerp(hair.color, smooth(0.05, 0.6, old)))
      webs.forEach((w, i) => { const k = smooth(0.25 + i * 0.12, 0.6 + i * 0.12, old); w.visible = k > 0; w.scale.setScalar(max(0.001, k * w.userData.s)) })
      spider.visible = old > 0.45; const drop = 0.25 + 0.75 * smooth(0.45, 1, old) + (calm ? 0 : sin(time * 1.3) * 0.06); spider.position.set(0.05, 2.75 - drop, 0.55); spider.scale.setScalar(1.25)
      heaps.visible = old > 0.12; heaps.scale.set(1, smooth(0.12, 1, old) * 1.2 + 0.001, 1)
      const come = m.at === 'right' ? 2.55 : m.at === 'low' ? 3.15 : 99, k = clamp((t - come) / 0.6, 0, 1); box.visible = !days && k > 0; box.position.set(m.at === 'low' ? -0.55 : -0.02, land(k) * 4, 1.15); cord.visible = k < 1
      petals.fall(m.at === 'right' ? t - 2.8 : 0, calm, 4)
      if (t > leaving) p.home = -0.62 - smooth(0, 1.9, t - leaving) * 6
    },
    stop({ p }) { beard.removeFromParent(); G.add(beard); p.stache.children.concat(p.stache).forEach(s => s.material?.color.set(black)) },
  }
}

// ---------- pay ----------
function pay() {
  const TOP = 0.8, TZ = 0.95, r = dice(23)
  const face = texture(canvas(256, 256, (c, W) => { c.fillStyle = '#f3b63a'; c.fillRect(0, 0, W, W); c.strokeStyle = '#9a5a08'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); c.fillStyle = '#7a4204'; c.font = `800 150px ${FONT}`; c.textAlign = 'center'; c.fillText('₹', 128, 182) }))
  const note = (bg, ink, text) => texture(canvas(512, 256, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = c.fillStyle = ink; c.lineWidth = 9; c.strokeRect(14, 14, W - 28, H - 28); c.globalAlpha = 0.35; c.lineWidth = 4; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(140, H / 2, 24 + i * 9, 88, i * PI / 9, 0, 7); c.stroke() }
    c.globalAlpha = 1; c.font = `800 104px ${FONT}`; c.textAlign = 'center'; c.fillText(text, 366, 165)
  }))
  const hundred = note('#b79bf0', '#3a1c80', '₹100'), fives = note('#93cf8c', '#114a26', '₹500')
  const paper = map => matte('#fff', { map, side: THREE.DoubleSide, roughness: 0.65, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.12 })
  const shiny = new THREE.MeshStandardMaterial({ map: face, metalness: 0.55, roughness: 0.3, emissive: '#6a3a00', emissiveIntensity: 0.35 }), coinShape = (from = 0, arc = PI * 2) => fuse(shiny, [at(new THREE.CylinderGeometry(0.17, 0.17, 0.045, 36, 1, false, from, arc), 0, 0, 0, PI / 2).rotateZ(PI / 2)])
  const table = group(fuse(paint('#7a0f28'), [new THREE.BoxGeometry(1.7, 0.09, 0.62).translate(0, TOP - 0.045, TZ)]), fuse(gold, [tube([[-0.86, TOP - 0.05, TZ + 0.31], [0.86, TOP - 0.05, TZ + 0.31]], 0.03, 4), ...[-0.72, 0.72].flatMap(x => [-0.2, 0.2].map(z => at(turned([[0.001, 0], [0.06, 0], [0.035, 0.1], [0.06, 0.4], [0.03, 0.55], [0.05, TOP - 0.08]], 12), x, 0, TZ + z)))]))
  const coins = Array.from({ length: 9 }, () => coinShape()), pieces = {}
  const half = share => { const k = round(clamp(share, 0.1, 0.9) * 10); if (!pieces[k]) { pieces[k] = coinShape(PI - k / 10 * PI, k / 10 * PI * 2); G.add(pieces[k]) } return pieces[k] }
  const flat = (w, h) => sheet(6, 3, (u, v) => [(u - 0.5) * w, (v - 0.5) * h, 0.012 * sin(u * 5)])
  const fan = [hundred, fives].map(m => many(flat(0.62, 0.3), paper(m), 20))
  const edge = texture(canvas(64, 64, (c, W) => { c.fillStyle = '#dfe2d2'; c.fillRect(0, 0, W, W); c.fillStyle = '#8f9a86'; for (let i = 0; i < 64; i += 4) c.fillRect(0, i, W, 1.5) })), side = matte('#fff', { map: edge }), brick = () => new THREE.BoxGeometry(0.5, 0.25, 0.13)
  const sides = [side, side, side, side, paper(fives), side], bundles = many(brick(), sides, 10), straps = many(new THREE.BoxGeometry(0.075, 0.262, 0.142).translate(-0.045, 0, 0), matte('#c4142e'), 10)
  // The heap: loose notes, bundles and coins lying on a hidden mound.
  const N = 230, B = 26, C = 46, mound = fuse(matte('#5f9a5c'), [sheet(30, 14, (u, v) => { const a = u * PI * 2, q = v * PI / 2; return [cos(a) * cos(q), sin(q), sin(a) * cos(q)] })]), drift = many(flat(0.5, 0.25), paper(fives), N), slabs = many(brick(), sides, B), loose = many(new THREE.CylinderGeometry(0.12, 0.12, 0.035, 20), shiny, C)
  mound.material.side = THREE.DoubleSide
  const spots = Array.from({ length: N + B + C }, () => [r(), r(), r(), r(), r(), r()]), petals = makePetals(), up = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3(), q = new THREE.Quaternion()
  const G = group(table, ...coins, ...fan, bundles, straps, mound, drift, slabs, loose, petals.mesh)
  const all = [[drift, 0, N], [slabs, N, B], [loose, N + B, C]]
  return {
    group: G, who: 'mummy', stand: [0, 0.15], cam: { wide: [0, 1.95, 4.4, 4.1], tall: [0, 1.95, 2.7, 3.9] }, tag: [0, 3.16],
    start({ p, m }) {
      p.s.hx.to = 0.1; for (const k in pieces) pieces[k].visible = false
      const down = (face = {}, L = [0.34, 0.2, 0.4], R = L) => { p.pose({ ...FACE.busy, ...face, ...hands(p, L, R) }); turn(p, 0); p.gaze(0, -0.8) }
      if (m.at === 'none') return [[0.05, () => down()], [0.8, () => shrug(p)], [1.9, () => { p.s.hz.to = -0.2 }]]
      if (m.at === 'right') return [[0.05, () => down()], [2.3, () => { p.pose({ ...FACE.glad, ...hands(p, [0.13, 0.34, 0.42], [0.13, 0.34, 0.42]) }); p.gaze(0, 0.05); p.kick({ y: 4 }) }], [3.1, () => p.kick({ hx: 5 })]]
      if (m.at === 'low') return [[0.05, () => down()], [1.6, () => { down(FACE.low, [0.36, 0.05, 0.2], CHEEK) }], [2.7, () => { p.gaze(0, 0.1); p.s.hz.to = 0.25; p.s.brow.to = 0.04 }]]
      return [[0.05, () => down()], [1, () => { down(FACE.wow, UP, UP); p.jawDrop = 0.5; p.gasp = true; p.gaze(0, 0.7) }], [2.4, () => { p.pose({ ...FACE.wow, ...hands(p, UP, UP), curve: 0.2, y: 0.12 * m.over }); p.gaze(-0.6, -0.4) }], [3, () => { p.gasp = false; p.gaze(0.6, -0.4) }], [3.6, () => p.gaze(0, 0.05)]]
    },
    show({ p, m, amount, calm }, t, time) {
      const many = m.at === 'high', have = m.at === 'none' ? money(0) : money(max(0, amount)), T = calm ? 9 : t; table.visible = !many
      const total = have.coins + (have.piece ? 1 : 0), gap = min(0.42, 1.5 / max(1, total)), come = (i, n) => clamp((T - 0.6 - i * min(0.22, 1.3 / n)) / 0.5, 0, 1)
      const coin = (c, i, dx) => { const k = come(i, total), x = (i - (total - 1) / 2) * gap; c.visible = !many && k > 0; c.position.set(x + dx - (1 - smooth(0, 1, k)) * 1.2, TOP + 0.17 + (1 - k) ** 2 * 0.4, TZ + 0.06); c.rotation.z = (1 - k) * 6 + (calm || k < 1 ? 0 : 0.05 * sin(time * 3 + i)) }
      coins.forEach((c, i) => { if (i < have.coins) coin(c, i, 0); else c.visible = false })
      if (have.piece) { const h = half(have.piece); coin(h, have.coins, 0); h.rotation.z += 0.12 }
      fan.forEach((f, j) => { const n = !many && (amount < 5000) === (j === 0) ? have.notes : 0; f.visible = n > 0; for (let i = 0; i < 20; i++) { const k = come(i, n), a = n < 2 ? 0 : (0.5 - i / (n - 1)) * min(2.1, n * 0.24); if (i >= n || k <= 0) f.setMatrixAt(i, SHUT); else put(f, i, -sin(a) * 0.4, TOP + 0.03 + cos(a) * 0.4 + (1 - k) ** 2 * 2.5, TZ - 0.1 + i * 0.013, 0, 0, a + PI / 2) } f.instanceMatrix.needsUpdate = true })
      const rows = []; for (let left = have.bundles, w = Math.ceil((Math.sqrt(8 * left + 1) - 1) / 2); left > 0; w--) { rows.push(min(w, left)); left -= w }
      let i = 0; bundles.visible = straps.visible = !many && have.bundles > 0
      if (bundles.visible) { rows.forEach((n, y) => { for (let x = 0; x < n; x++, i++) { const k = come(i, have.bundles); for (const b of [bundles, straps]) if (k <= 0) b.setMatrixAt(i, SHUT); else put(b, i, (x - (n - 1) / 2) * 0.53, TOP + 0.13 + y * 0.256 + land(k) * 2.4, TZ) } }); for (; i < 10; i++) { bundles.setMatrixAt(i, SHUT); straps.setMatrixAt(i, SHUT) } bundles.instanceMatrix.needsUpdate = straps.instanceMatrix.needsUpdate = true }
      // Too much: it rains money, and the heap grows with the answer.
      mound.visible = drift.visible = slabs.visible = loose.visible = many
      if (many) {
        const grow = smooth(0.6, 2.8, T), W = 0.75 + 1.15 * m.over, H = 0.35 + 1.5 * m.over, D = 0.75 + 0.35 * m.over, z = 0.5, share = 0.25 + 0.75 * m.over
        mound.scale.set(W * grow + 0.001, H * grow + 0.001, D * grow + 0.001); mound.position.set(0, -0.02, z)
        for (const [mesh, from, n] of all) {
          for (let i = 0; i < n; i++) {
            const [a, b, c, d, e, f] = spots[from + i], k = clamp((T - 0.5 - c * 2) / 0.55, 0, 1); if (i > n * share || k <= 0) { mesh.setMatrixAt(i, SHUT); continue }
            const an = a * PI * 1.1 - 0.05 * PI, up1 = Math.asin(b), x = cos(an) * cos(up1), y = sin(up1), zz = sin(an) * cos(up1), s = mix(0.3, 1.02, smooth(0.6, 2.8, max(T, 1.1 + c * 2)))
            nrm.set(x / W, y / H + 0.12, zz / D).normalize(); q.setFromUnitVectors(up, nrm); O.quaternion.copy(q)
            O.rotateZ((d - 0.5) * (mesh === drift ? 1.6 : 1)); O.rotateX((e - 0.5) * 0.7); O.rotateY((f - 0.5) * 0.7); if (mesh === loose) O.rotateX(PI / 2)
            if (k < 1) O.rotateX((1 - k) * 5)
            O.position.set(x * W * s, y * H * s + 0.03 + (1 - k * k) * 4, z + zz * D * s + 0.03); O.scale.setScalar(1); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix)
          }
          mesh.instanceMatrix.needsUpdate = true
        }
        if (!calm && m.over > 0.6 && t > 2.4) { p.s.ax.to = 0.4 + 0.08 * sin(time * 9); p.s.bx.to = 0.4 - 0.08 * sin(time * 9) }
      }
      petals.fall(m.at === 'right' ? t - 2.3 : 0, calm, 4)
    },
  }
}

// ---------- board ----------
function board(sky) {
  const L = 4.2, H = 2.62, FZ = 0.78, DOOR = [-1.5, -0.62], WINS = [[-0.42, 0.68], [0.86, 1.86]], LOW = 1.32, HIGH = 2.3
  const art = texture(canvas(1024, 640, (c, W, HH) => {
    const X = x => (x + L / 2) / L * W, Y = y => HH - (y - 0.2) / (H - 0.2) * HH
    c.fillStyle = '#e8401c'; c.fillRect(0, 0, W, HH); c.fillStyle = '#ffc31c'; c.fillRect(0, Y(1.24), W, 26); c.fillRect(0, Y(2.42), W, 12); c.fillStyle = '#0b7d6a'; c.fillRect(0, Y(0.52), W, HH)
    const flower = (x, y, s) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ff9ec4' : '#fff1cf'; c.beginPath(); c.arc(x + cos(i * PI / 3) * s, y + sin(i * PI / 3) * s, s * 0.62, 0, 7); c.fill() } c.fillStyle = '#ffc31c'; c.beginPath(); c.arc(x, y, s * 0.6, 0, 7); c.fill() }
    for (const x of [-0.3, 0, 1.55, 1.85]) flower(X(x), Y(0.86), 25)
    c.fillStyle = '#fff1cf'; c.font = `800 60px ${FONT}`; c.textAlign = 'center'; c.fillText('CITY BUS', X(0.78), Y(0.86) + 21)
  }))
  const rect = (s, x0, x1, y0, y1, k = 0.12) => { s.moveTo(x0 + k, y0); s.lineTo(x1 - k, y0); s.quadraticCurveTo(x1, y0, x1, y0 + k); s.lineTo(x1, y1 - k); s.quadraticCurveTo(x1, y1, x1 - k, y1); s.lineTo(x0 + k, y1); s.quadraticCurveTo(x0, y1, x0, y1 - k); s.lineTo(x0, y0 + k); s.quadraticCurveTo(x0, y0, x0 + k, y0); return s }
  const shape = rect(new THREE.Shape(), -L / 2, L / 2, 0.24, H, 0.3); shape.holes.push(rect(new THREE.Path(), ...DOOR, 0.36, HIGH, 0.08), ...WINS.map(([a, b]) => rect(new THREE.Path(), a, b, LOW, HIGH, 0.12)))
  const skin = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 6 }), uv = skin.attributes.uv, sp = skin.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, sp.getX(i) / L + 0.5, (sp.getY(i) - 0.2) / (H - 0.2))
  const frame = (a, b, y0, y1) => tube([[a, y0, 0], [(a + b) / 2, y0, 0], [b, y0, 0], [b, (y0 + y1) / 2, 0], [b, y1, 0], [(a + b) / 2, y1, 0], [a, y1, 0], [a, (y0 + y1) / 2, 0]].map(([x, y]) => [x, y, FZ + 0.02]), 0.035, 60, true)
  const inner = matte('#7a4a34', { emissive: '#ff9a4a', emissiveIntensity: 0.28, side: THREE.DoubleSide })
  const wheels = [-1.62 + 0.0, 1.35].map((x, i) => { const w = group(fuse(matte('#17131a'), [at(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 28), 0, 0, 0, PI / 2)]), fuse(gold, [at(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 6), 0, 0, 0, PI / 2), at(ring(0.24, 0.02), 0, 0, 0.1)], { cast: false })); w.position.set(i ? x : -1.78, 0.36, FZ + 0.08); if (!i) w.scale.setScalar(0.92); return w })
  const bus = group(fuse(paint('#fff', { map: art }), [skin.translate(0, 0, FZ - 0.07)]), fuse(inner, [new THREE.PlaneGeometry(L - 0.3, 2.2).translate(0, 1.4, -0.38), at(new THREE.PlaneGeometry(L - 0.2, 1.2), 0, 0.36, 0.15, -PI / 2)], { cast: false }),
    fuse(paint('#fff1cf'), [new THREE.BoxGeometry(L - 0.35, 0.1, 1.15).translate(0, H - 0.02, 0.2), ...[-1, 1].map(s => new THREE.BoxGeometry(0.08, 2.1, 1.12).translate(s * (L / 2 - 0.06), 1.35, 0.18))]), fuse(gold, [frame(...DOOR, 0.36, HIGH), ...WINS.map(w => frame(...w, LOW, HIGH)), at(ball(0.11), -L / 2 + 0.02, 0.72, FZ - 0.12), tube([[-1.9, H + 0.1, 0.5], [0, H + 0.12, 0.5], [1.9, H + 0.1, 0.5]], 0.025, 8), at(ring(0.1, 0.02), 1.98, 0.7, FZ, 0, 0.6)]), ...wheels)
  const lamp = fuse(basic({ color: new THREE.Color('#ffe2a0').multiplyScalar(2) }), [at(ball(0.085), -L / 2 - 0.04, 0.72, FZ - 0.12)], { cast: false }); bus.add(lamp)
  bus.traverse(o => { o.castShadow = false }) // or it would be dark inside, and nobody could see who got on
  const flowers = []; for (let i = 0; i <= 26; i++) { const x = -1.9 + i / 26 * 3.8; flowers.push([x, H - 0.02 - 0.11 * Math.abs(sin(i / 26 * PI * 4)), FZ + 0.06, 1, i]) } bus.add(scatter(new THREE.IcosahedronGeometry(0.06, 1), matte('#ff9a00', { emissive: '#7a2600', emissiveIntensity: 0.5 }), flowers))
  const sign = texture(canvas(256, 256, (c) => { c.fillStyle = '#0d4fa8'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(52, 62, 152, 110, 18); c.fill(); c.fillStyle = '#0d4fa8'; c.fillRect(68, 80, 54, 42); c.fillRect(134, 80, 54, 42); c.fillStyle = '#fff'; for (const x of [88, 168]) { c.beginPath(); c.arc(x, 180, 20, 0, 7); c.fill() } }))
  const stop = group(fuse(paint('#f1dcae'), [at(turned([[0.001, 0], [0.2, 0], [0.18, 0.06], [0.04, 0.1], [0.035, 2.0]], 16), 0, 0, 0)]), fuse(gold, [at(ring(0.27, 0.03), 0, 2.2, 0.02)]), new THREE.Mesh(new THREE.CircleGeometry(0.27, 32).translate(0, 2.2, 0.03), matte('#fff', { map: sign, emissive: '#fff', emissiveMap: sign, emissiveIntensity: 0.3 })))
  const smoke = many(ball(0.22, 12, 9), matte('#d8cbb8', { transparent: true, opacity: 0.75 }), 9), petals = makePetals()
  const zed = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), basic({ transparent: true, depthWrite: false, map: texture(canvas(128, 128, c => { c.fillStyle = '#fff'; c.strokeStyle = '#2a0714'; c.lineWidth = 12; c.lineJoin = 'round'; c.font = `800 120px ${FONT}`; c.textAlign = 'center'; c.strokeText('z', 64, 98); c.fillText('z', 64, 98) })) })); m.renderOrder = 15; return m })
  const OUT = 7.2, STAND = -0.5, G = group(bus, stop, smoke, petals.mesh, ...zed)
  return {
    group: G, sky, who: 'dadi', stand: [STAND, 1.45], crowd: [3.15, 1.1], cam: { wide: [0, 1.95, 5, 4.4], tall: [0.05, 1.95, 3.5, 4.5] }, tag: [0, 3.22],
    start({ p, m }) {
      const stand = (face = FACE.busy) => { p.pose({ ...face, ...hands(p, [0.2, 0.08, 0.36], [0.2, 0.08, 0.36]), hx: 0 }) }
      if (m.at === 'none') return [[0.05, () => { stand(); turn(p, -0.4) }], [0.7, () => turn(p, 0.4)], [1.3, () => shrug(p)], [2.3, () => { p.s.hz.to = -0.2 }]]
      if (m.at === 'right') return [[0.05, () => { stand(); turn(p, 0.6) }], [0.9, () => { p.pose({ ...FACE.glad, ...hands(p, [0.3, 0.1, 0.3], UP) }) }], [1.45, () => { turn(p, -0.5); p.kick({ y: 5 }) }], [2.5, () => { p.pose({ ...FACE.glad, ...hands(p, [0.3, 0.1, 0.3], [0.34, 0.78, 0.3]) }); turn(p, 0); p.gaze(0, 0.05); p.kick({ y: 3 }) }]]
      if (m.at === 'low') return [[0.05, () => { stand(); turn(p, 0.5) }], [0.8, () => { p.pose({ ...FACE.dull, ...hands(p, [0.3, 0, 0.16], [0.3, 0, 0.16]), lid: 0.05, hx: 0.32, hz: 0.24 }); p.s.lid.to = 0.2 }], [3.1, () => { p.pose({ ...FACE.wow, ...hands(p, UP, UP) }); turn(p, -0.8); p.kick({ y: 6 }) }]]
      return [[0.02, () => { p.pose({ ...FACE.wow, ...hands(p, UP, [0.4, 0.4, 0.3]), tz: 0.1 }); turn(p, -0.8) }], ...[0.4, 0.7, 1, 1.3].map((s, i) => [s, () => p.kick({ y: 3.4, tz: i % 2 ? 2 : -2 })]), [2, () => { p.pose({ ...FACE.low, ...hands(p, [0.36, 0, 0.12], [0.36, 0, 0.12]) }); turn(p, -0.6) }], [3, () => { turn(p, 0); p.gaze(0, 0.1); p.s.hz.to = 0.2 }]]
    },
    show({ p, m, amount, low, calm, wide }, t, time) {
      sky.drop(t); sky.day((m.at === 'none' ? low : amount) / 1440)
      // The bus comes from the right and leaves to the left. Late: it is just going. Early: it passes a sleeper.
      let x = OUT, hop = 0, roll = 0
      if (m.at === 'right') { x = OUT * (1 - smooth(0.1, 1.15, t)); hop = smooth(1.45, 1.95, t); roll = smooth(1.95, 2.5, t) }
      if (m.at === 'low') x = OUT - 2 * OUT * smooth(1.5, 3.3, t)
      if (m.at === 'high') x = -OUT * smooth(0.15, 1.5, t) ** 1.3
      if (m.at !== 'right') roll = 0
      const drive = Math.abs(x) > 0.01 && Math.abs(x) < OUT - 0.01
      bus.visible = Math.abs(x) < OUT - 0.01; bus.position.set(x, calm ? 0 : (drive ? 0.03 * Math.abs(sin(time * 17)) : 0.012 * sin(time * 26)), 0); bus.rotation.z = drive && !calm ? 0.012 * sin(time * 11) : 0; wheels.forEach(w => { w.rotation.z = -x / 0.36 })
      stop.position.set(wide ? 2.5 : 1.45, 0, 1.25)
      if (m.at === 'right') { // in through the door, then along to the window
        const door = (DOOR[0] + DOOR[1]) / 2; p.home = mix(mix(STAND, door, smooth(1.2, 1.7, t)), 0.13, roll); p.depth = mix(1.45, 0.12, hop); p.s.y.to = 0.22 * hop + sin(clamp((t - 1.45) / 0.5, 0, 1) * PI) * 0.25
      }
      if (m.at === 'high') p.home = mix(wide ? 3 : 2.4, 0.1, smooth(0.1, 1.7, t))
      for (let i = 0; i < 9; i++) { const k = (time * 0.9 + i / 9) % 1, fade = drive && t > 0.2 ? 1 : 0; if (!fade || calm) smoke.setMatrixAt(i, SHUT); else put(smoke, i, x + L / 2 + 0.1 + k * 1.5, 0.28 + k * 0.5 + (i % 3) * 0.08, FZ + (i % 2) * 0.3, 0, 0, 0, sin(k * PI) * 0.9 + 0.01) } smoke.instanceMatrix.needsUpdate = true
      zed.forEach((z, i) => { const k = ((calm ? 0.5 : time * 0.6) + i / 3) % 1; z.visible = m.at === 'low' && t > 1.1 && t < 3.1; z.position.set(STAND + 0.42 + k * 0.4, 2.05 + k * 0.75, 1.9); z.material.opacity = sin(k * PI); z.scale.setScalar(0.6 + k * 0.7) })
      petals.fall(m.at === 'right' ? t - 2.4 : 0, calm, 5)
    },
  }
}

/** The things the player's answer is done with. Each kind is built the first time it is needed. */
export class Doing {
  constructor(world) { this.world = world; this.made = {}; this.on = null; this.t = 0; this.tag = null }
  /** Returns what still has to be compiled, or null. */
  build(kind) {
    if (this.made[kind]) return null
    const fresh = new THREE.Group()
    if (kind === 'wait' || kind === 'board') { this.sky ??= makeSky(); if (!this.sky.group.parent) { this.sky.group.visible = false; this.world.add(this.sky.group) } }
    const k = this.made[kind] = { pour, wait: waitFor, pay, board }[kind](this.sky); fresh.add(k.group); this.world.add(fresh); k.group.visible = false
    return fresh
  }
  who(kind) { return this.made[kind].who }
  start(spec, p, { calm, wide }) {
    const k = this.kind = this.made[spec.kind]; this.t = 0; this.on = { ...spec, p, calm, wide, m: measure(spec) }
    k.group.visible = true; if (k.sky) k.sky.group.visible = true
    this.tag = makeTag(saying(spec.amount, spec.unit), 'held', true); this.cord = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 6).translate(0, 3.3, 0), basic({ color: '#ffe3ae' })); this.cord.renderOrder = 19; this.tag.mesh.add(this.cord); this.world.add(this.tag.mesh)
    return k.start(this.on)
  }
  /** Where everyone stands: the one who acts near the middle, the others at the sides. */
  spot(p) {
    const k = this.kind; if (p.name === k.who) return k.stand
    const [far, z] = k.crowd ?? [2.55, 0.5], x = this.aspect >= 1 ? min(far, k.cam.wide[3] * this.aspect / 2 - 0.58) : far, left = p.name === 'mummy' || p.name === 'papa' && k.who === 'mummy'
    return [left ? -x : x, z]
  }
  step(dt) { if (this.on) this.t += dt }
  /** view: width of the picture in puppet units, the camera, and seconds. */
  draw(camera, across, time) {
    if (!this.on) return
    const { on, t } = this, { mesh, wide } = this.tag, [x, y] = this.kind.tag, size = min(on.wide ? 0.5 : 0.42, across * 0.9 / wide), k = smooth(0.05, 0.4, t), far = across / 2 - wide * size / 2 - 0.05
    mesh.visible = true; mesh.scale.setScalar(size); mesh.position.set(clamp(x, -far, far), y + (1 - k) * 2.5 + (k < 1 ? 0 : 0.06 * Math.exp(-(t - 0.4) * 5) * sin((t - 0.4) * 22)), 1.2); mesh.quaternion.copy(camera.quaternion)
    this.kind.show(on, t, time)
  }
  stop() {
    if (!this.on) return
    const { mesh } = this.tag; mesh.removeFromParent(); for (const m of [mesh, this.cord]) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose() }
    this.kind.stop?.(this.on); this.kind.group.visible = false; if (this.kind.sky) this.kind.sky.group.visible = false
    this.on = null
  }
}
