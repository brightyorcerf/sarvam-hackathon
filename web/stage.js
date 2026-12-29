import { THREE } from './stage/kit.js'
import { Puppet } from './stage/puppet.js'
import { buildSet, light, studio } from './stage/set.js'
import { makeClapper, makeHand, makeNote, Strings } from './stage/props.js'
import { Facts, Words } from './stage/facts.js'
import { makePost } from './stage/post.js'
import { Doing, FACE, LONG } from './stage/doing.js'
import { Crawl, Spring, clamp, mix, smooth } from './stage/motion.js'

const NAMES = ['mummy', 'papa', 'dadi']
const STEP = 1 / 120
const DEPTH = [0.3, -0.25, 0.35] // how near the front each puppet stands

// Hand a is nearer the middle of the set, b is the outer one. Angles in radians, distances in puppet units.
const ACT = {
  plain: { ax: 0.42, ay: 0.36, az: 0.34, tx: 0.05, brow: 0.012, curve: 0.25, lid: 0.95 },
  angry: { ax: 0.62, ay: 0.68, az: 0.34, bx: 0.27, by: 0.05, bz: 0.13, tx: 0.24, hx: 0.05, y: 0.03, z: 0.22, brow: -0.034, slant: 0.42, lid: 0.78, curve: -1, pupil: 0.8, shake: 0.55 },
  fear: { ax: 0.11, ay: 0.63, az: 0.42, bx: 0.11, by: 0.6, bz: 0.42, tx: -0.2, z: -0.25, y: 0.13, hx: 0.06, brow: 0.05, slant: -0.3, lid: 1.3, curve: -0.8, pupil: 0.5, shake: 1 },
  sad: { ax: 0.1, ay: 0.36, az: 0.32, bx: 0.42, by: 0.98, bz: 0.2, tx: -0.2, tz: 0.2, hx: -0.16, hz: 0.24, y: -0.07, brow: 0.02, slant: -0.5, lid: 0.42, curve: -1.25 },
  proud: { ax: 0.05, ay: 0.42, az: 0.31, bx: 0.3, by: 0.1, bz: 0.06, tx: -0.32, hx: -0.26, y: 0.07, brow: 0.042, slant: 0.1, lid: 0.5, curve: 1.2 },
}
// How the other two take it. look: -1 turns away from the speaker.
const REACT = {
  plain: { look: 1 },
  angry: { look: 0.8, lean: 0.24, ax: 0.3, ay: 0.5, az: 0.34, bx: 0.34, by: 0.42, bz: 0.3, lid: 1.25, brow: 0.045, slant: -0.15, curve: -0.5, pupil: 0.65, y: 0.05 },
  fear: { look: 1, lean: -0.14, brow: 0.03, slant: 0.2, lid: 1.05, curve: -0.35, hz: 0.16 },
  sad: { look: 0.8, lean: -0.1, ax: 0.08, ay: 0.38, az: 0.3, brow: 0.015, slant: -0.4, lid: 0.7, curve: -0.8, hz: -0.2 },
  proud: { look: -0.7, lean: 0.05, brow: 0.02, slant: 0.05, lid: 0.45, curve: -0.6, hx: -0.12, bx: 0.27, by: 0.06, bz: 0.1 },
}
// Three different ways to land. Wait = the beat before each one notices the strings are gone.
const HEAPS = {
  mummy: { wait: 0, jaw: 0.9, x: 0.02, y: -0.72, z: 0.35, tx: 0.25, tz: -1.3, hx: -0.2, hz: -0.25, ax: 0.5, ay: 0.55, az: 0.3, bx: 0.45, by: 0.7, bz: 0.35, lid: 0.75, brow: 0.04, slant: -0.3, curve: -0.4, cross: 1 },
  papa: { wait: 0.05, jaw: 0.75, x: 0, y: -0.7, z: 0, tx: -0.1, tz: 0.08, hx: 0.12, hz: 0.24, ax: 0.6, ay: 0.0, az: 0.35, bx: 0.6, by: 0.0, bz: 0.35, lid: 0.6, brow: 0, curve: -1, cap: -0.24, capTilt: 0.13, cross: 0.4 },
  dadi: { wait: 0.17, jaw: 1, x: 0.0, y: -0.74, z: 0.3, tx: 0.2, tz: 1.35, hx: -0.25, hz: 0.2, ax: 0.5, ay: 0.7, az: 0.3, bx: 0.5, by: 0.6, bz: 0.3, lid: 0.9, brow: 0.05, slant: -0.3, curve: 0.5, cap: -0.12, capTilt: 0.5, cross: 1 },
}

/** under() is how many pixels at the bottom of the canvas lie behind the captions: the set runs on down there, the action stays above. */
export async function createStage(host, { calm = false, under = () => 0 } = {}) {
  let canvas = host, made = false
  if (!(host instanceof HTMLCanvasElement)) { canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;width:100%;height:100%'; host.append(canvas); made = true }
  canvas.setAttribute('aria-hidden', 'true') // the captions tell the story
  let renderer
  // Without a real graphics chip this set would crawl, so fail here and let the flat puppets play.
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !new URLSearchParams(location.search).has('software') }) }
  catch (e) { if (made) canvas.remove(); throw e }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NoToneMapping // the last pass does it
  renderer.info.autoReset = false

  const world = new THREE.Scene(); world.background = new THREE.Color('#14060d')
  const env = studio(renderer); world.environment = env.texture; world.environmentIntensity = 0.62
  world.add(buildSet())
  const lights = light(world)
  const camera = new THREE.PerspectiveCamera(20, 16 / 9, 1, 60); world.add(camera)
  const post = makePost(renderer, camera)

  const cast = Object.fromEntries(NAMES.map((n, i) => {
    const p = new Puppet(n, [1, 1.05, 0.9][i]); p.side = [1, 1, -1][i]; p.depth = DEPTH[i]; world.add(p.root)
    p.landed = hit => { if (!calm) bump = Math.max(bump, hit * 0.012) }
    return [n, p]
  }))
  const all = Object.values(cast), strings = new Strings(12); world.add(strings.mesh)
  const facts = new Facts(world), words = new Words(camera), doing = new Doing(world), crawl = new Crawl()
  const clap = makeClapper(), hand = makeHand(), paper = makeNote()
  camera.add(clap.group); world.add(hand, paper.group); clap.group.visible = hand.visible = paper.group.visible = false

  // Camera: where it looks (x, y) and how much it must fit (w, h).
  const cam = { x: new Spring(0, 0.85, 0.85), y: new Spring(1.95, 0.85, 0.85), w: new Spring(6.6, 0.85, 0.9), h: new Spring(5, 0.85, 0.9), yaw: new Spring(0, 0.6, 0.8), focus: new Spring(0, 1.4, 1) }
  const clapY = new Spring(1.4, 4.2, 0.62), clapArm = new Spring(0.62, 9, 0.35), grey = new Spring(0, 1.5, 1)
  let focused = null, watching = null, speaker = null, down = false, loud = 0, bump = 0, time = 0, noting = null, handGo = 0
  let raf = 0, last = 0, spare = 0, dead = false, wide = true, scale = 1, slow = [], late = 0, fine = 0, raises = 0, lost = false, titled = false, wideness = 0, tall = 0, aside = 0, acting = 0, odd = 0, forgiven = false

  // ---------- small timeline ----------
  let queue = []
  const later = (sec, group, run) => queue.push({ at: time + sec, group, run })
  /** Runs steps [seconds, fn], resolves at the end, or at once if something else takes over. */
  const play = (group, steps, total) => {
    drop(group)
    if (dead) return Promise.resolve()
    return new Promise(done => { for (const [t, f] of steps) later(t, group, f); queue.push({ at: time + total, group, run: done, done }) })
  }
  const drop = group => { const gone = queue.filter(q => q.group === group); queue = queue.filter(q => q.group !== group); gone.forEach(q => q.done?.()) }

  // ---------- acting ----------
  const known = who => NAMES.includes(who)
  const headX = p => p.home + p.s.x.to
  function turnTo(p, x, k = 1) {
    const d = clamp((x - p.home) * 0.34 * k, -0.55, 0.55)
    p.s.ty.to = d * 0.7; p.s.hy.to = d * 0.6; p.gaze(clamp(d * 1.5, -0.9, 0.9), 0)
  }
  function rest(p) { p.pose({}); p.flat = p.bowing = false; p.cross = 0; p.heap = null; p.cap.to = p.capTilt.to = 0; turnTo(p, focused && focused !== p.name ? cast[focused].home : 0, 0.5) }
  function standUp(kick = 5.5) {
    drop('cut'); down = false; clapY.to = 1.4
    all.forEach((p, i) => { rest(p); p.kick({ y: kick * (1 - i * 0.08), ay: 11, by: 9, hx: -5, hz: (i - 1) * 5, tz: (i - 1) * -3 }); p.cap.v = 5 })
    strings.list.forEach(s => strings.pull(s))
  }
  const threads = p => { const i = all.indexOf(p) * 4; return strings.list.slice(i, i + 4) }
  function collapse(p, extra = 0) {
    const h = HEAPS[p.name]; threads(p).forEach(s => strings.drop(s, Math.random))
    p.bowing = false; p.jawDrop = h.jaw; p.slack = true; p.s.y.to = p.s.y.x; p.hang = true; p.fall({ ...h, x: h.x + extra }, h.wait)
  }
  function raise(p) { rest(p); p.kick({ y: 5.5, ay: 11, by: 9, hx: -5 }); p.cap.v = 5; threads(p).forEach(s => strings.pull(s)) }
  const fallen = () => down || all.some(p => p.flat)
  /** Where the word cards hang: beside the puppet, or above it on a phone. In pixels from the middle of the picture. */
  function wordBox() {
    if (!wide) return { x: 0, y: tall * 0.33, w: wideness * 0.94, h: tall * 0.26, most: 76 }
    // Clear of everyone's face if there is room for that, else just clear of the speaker.
    const p = facts.p, per = tall / Math.max(cam.h.to, cam.w.to / camera.aspect), last = p ? (cast.dadi.home - p.home) * per : 0, right = wideness * 0.48
    const left = Math.max(tall * 0.36 - aside, Math.min(last - aside + tall * 0.2, right - 340)), w = Math.min(660, right - left)
    return { x: left + w / 2, y: tall * -0.03, w, h: tall * 0.6, most: 92 }
  }
  /** Puts everyone where they belong. glide: they swing over there, instead of being there at once. */
  function places(glide) {
    NAMES.forEach((n, i) => {
      const p = cast[n], [x, z] = doing.on ? doing.spot(p) : [(i - 1) * (wide ? 1.5 : 1.16), DEPTH[i]]
      if (glide) { p.s.x.x += p.home - x; p.s.z.x += p.depth - z }
      p.home = x; p.depth = z
    })
  }
  function aimCamera(who, close = false, near = false) {
    if (doing.on) { const [x, y, w, h] = doing.kind.cam[wide ? 'wide' : 'tall']; cam.x.to = x; cam.y.to = y; cam.w.to = w; cam.h.to = h; cam.yaw.to = 0; cam.focus.to = 0.7; aside = 0; return }
    const p = cast[who], narrow = camera.aspect < 0.8
    if (!p && titled) { cam.x.to = narrow ? 0 : -1.42; cam.y.to = narrow ? 3.45 : 2.02; cam.w.to = narrow ? 3.7 : 5.6; cam.h.to = 4.5; cam.yaw.to = narrow ? 0 : 0.1; cam.focus.to = 0; return }
    if (!p) { cam.x.to = 0; cam.y.to = narrow ? 1.7 : 1.83; cam.w.to = narrow ? 3.8 : 6; cam.h.to = 4.7; cam.yaw.to = 0; cam.focus.to = 0; return }
    const k = p.root.scale.x
    if (facts.p === p && !close && !near && tall) {
      const line = words.list.length, h = facts.height(p, tall, camera.aspect, 2.2) / (line && !wide ? 0.68 : 1), seen = Math.max(h, 2.2 / camera.aspect)
      // The puppet steps aside for the words, but the picture stays on the set, which ends 7 units out.
      aside = line && wide ? Math.min(wideness * 0.24, Math.max(0, 7 - p.home - seen * camera.aspect / 2) * tall / seen) : 0
      cam.x.to = p.home + aside * seen / tall; cam.y.to = seen / 2 - 0.1; cam.w.to = 2.2; cam.h.to = h; cam.yaw.to = 0; cam.focus.to = p.depth + 0.2
      return
    }
    cam.x.to = p.home * (close ? 0.99 : 0.95); cam.y.to = (close ? 2.02 : near ? 1.68 : 1.58) * k; cam.w.to = close ? 1.55 : narrow ? 1.8 : 2.3; cam.h.to = close ? 1.75 : near ? 2.15 : 2.5
    cam.yaw.to = close ? 0 : -Math.sign(p.home) * 0.12; cam.focus.to = p.depth + 0.2
  }

  const api = {
    /** The shot behind the title and the last page: everyone in the picture, with room for words on the left (or above, on a phone). */
    title(on) { titled = !!on; if (!watching) aimCamera(focused) },
    focus(who = null) { focused = known(who) ? who : null; if (!watching) aimCamera(focused) },
    speak(who, mood = 'plain') {
      if (!known(who)) return
      if (down) standUp()
      if (noting) endNote()
      if (cast[who].flat) raise(cast[who])
      const act = ACT[mood] ?? ACT.plain, back = REACT[mood] ?? REACT.plain, me = cast[who]
      speaker = who
      all.forEach(p => {
        if (p.flat) return
        p.cross = 0; p.bowing = false
        if (p === me) {
          const to = who === 'papa' ? 0.35 : 0
          p.pose({ ...act, tz: (act.tz ?? 0) * p.side, hz: (act.hz ?? 0) * p.side })
          if (who === 'papa' && mood === 'proud') p.pose({ ...act, ax: 0.27, ay: 0.06, az: 0.1, bx: 0.36, by: 0.68, bz: 0.36, tz: 0, hz: 0 }) // twirls the moustache
          turnTo(p, to, mood === 'angry' ? 1.2 : 0.6)
          p.gaze(mood === 'sad' ? 0.1 : clamp((to - p.home) * 0.4, -0.7, 0.7), mood === 'sad' ? 0.9 : mood === 'proud' ? -0.3 : 0)
          p.kick({ y: mood === 'sad' ? -1.5 : 2.4, hx: -2 })
        } else {
          const away = Math.sign(p.home - me.home) || 1
          p.pose({ ...back, tz: -(back.lean ?? 0) * away, hz: (back.hz ?? 0) * away })
          turnTo(p, me.home, back.look)
          if (mood === 'proud') p.gaze(-away * 0.95, 0.1) // side-eye: head away, eyes back
          if (mood === 'angry') p.kick({ y: 3, tz: -away * 3, ay: 6, by: 5 })
        }
      })
    },
    level(v) { loud = clamp(+v || 0, 0, 1) },
    quiet() { speaker = null; loud = 0; if (!down && !doing.on) all.forEach(p => { if (p.name !== noting && !p.flat) rest(p) }) },
    cut() {
      if (watching) api.secret(null)
      if (noting) endNote()
      api.clearStrings(); drop('action'); speaker = null; loud = 0; down = true
      clapY.x = 0.9; clapY.v = 0; clapY.to = 0; clapArm.x = clapArm.to = 0.62; clapArm.v = 0; clap.group.visible = true
      aimCamera(null)
      return play('cut', [
        [0.11, () => { clapArm.to = 0; clapArm.v = -16 }],
        [0.17, () => {
          if (!calm) { bump = 0.09; post.u.uFlash.value = 0.1 }
          all.forEach(p => collapse(p, wide ? 0 : Math.sign(p.home) * 0.36))
        }],
        [1.5, () => { clapY.to = 1.4 }],
      ], 0.95)
    },
    action() {
      if (watching) api.secret(null)
      if (noting) endNote()
      speaker = null; loud = 0
      standUp(7.5); aimCamera(focused)
      return play('action', [[0.32, () => all.forEach(p => p.kick({ hy: (Math.random() - 0.5) * 5 }))]], 0.7)
    },
    note(who) {
      if (!known(who)) return Promise.resolve()
      if (watching) api.secret(null)
      if (fallen()) standUp()
      if (noting) endNote()
      noting = who; speaker = null; loud = 0
      const p = cast[who], side = p.side
      const peek = all.filter(q => q !== p)
      hand.visible = paper.group.visible = true; handGo = 0; paper.k = 0; paper.held = false; paper.gone = 0; paper.t = 0
      rest(p); p.s.hx.to = 0.12; p.s.lid.to = 1.05; turnTo(p, p.home + side * 1.6); aimCamera(who, false, true)
      peek.forEach(q => { q.pose({ hz: 0.1 }); turnTo(q, p.home, 1) })
      return play('note', [
        [0.42, () => { p.pose({ ax: 0.13, ay: 0.42, az: 0.44, hx: 0.3, lid: 1, brow: 0.02 }); p.gaze(side * 0.4, -0.8) }],
        [0.6, () => { paper.held = true; p.kick({ y: 0.8 }) }],
        [0.72, () => { p.pose({ ax: 0.2, ay: 0.33, az: 0.42, bx: 0.2, by: 0.33, bz: 0.42, hx: 0.36, tx: 0.08, lid: 0.8, brow: -0.01 }); turnTo(p, p.home); p.gaze(-0.7, -1) }],
        [0.95, () => p.gaze(0.7, -1)], [1.1, () => p.gaze(-0.7, -1)], [1.25, () => p.gaze(0.7, -1)],
        // Reads it, and wishes it had not.
        [1.42, () => { p.pose({ ax: 0.2, ay: 0.24, az: 0.36, bx: 0.2, by: 0.24, bz: 0.36, hx: -0.06, tx: -0.1, y: 0.1, lid: 1.32, pupil: 0.45, brow: 0.055, slant: -0.25, curve: -0.9, shake: 0.6 }); p.gaze(0, 0.05); p.jawDrop = 0.75; p.gasp = true; p.kick({ y: 3.5, hx: -5 }) }],
        [1.72, () => { p.s.y.to = -0.06; p.s.hx.to = 0.12; p.s.y.v = -2.2; p.gasp = false; paper.gone = 1 }],
        [1.9, () => { p.s.y.to = 0.02 }],
        [2.05, () => endNote()],
      ], 2.06)
    },
    secret(who = null) {
      const next = known(who) ? who : null
      if (next && fallen()) { standUp(); all.forEach(p => { for (const k in p.s) p.s[k].snap(p.s[k].to) }); strings.list.forEach(s => { s.tight = 1 }) }
      if (noting) endNote()
      watching = next; drop('eyes')
      all.forEach(p => {
        p.frozen = !!next
        // Only the watching eyes write the keep-my-colour mask.
        for (const e of p.face.eyes) e.m.blendDstAlpha = p.name === next ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor
      })
      grey.to = next ? 1 : 0
      aimCamera(next ?? focused, !!next)
      if (!next) { all.forEach(p => { p.look.forEach(l => { l.hz = 7 }); turnTo(p, speaker ? cast[speaker].home : 0, 0.5) }); return }
      const p = cast[next]
      p.gaze(p.look[0].x, p.look[1].x)
      later(0.42, 'eyes', () => { p.look.forEach(l => { l.hz = 1.5; l.damp = 0.85 }); p.stare = true })
    },
    /** Ties one labelled string for each fact to this puppet, and takes away any earlier ones. */
    strings(who, list) {
      if (dead) return
      api.clearStrings()
      if (!known(who) || !list?.length) return
      if (down) standUp(); else if (cast[who].flat) raise(cast[who])
      facts.set(cast[who], list)
      if (!watching) aimCamera(focused)
    },
    snap(key) {
      const f = facts.find(key), p = facts.p
      if (dead || !f || f.kind === 'lost') return Promise.resolve()
      return play('fact:' + key, [
        [0, () => { f.strain = 1 }],
        [0.34, () => { facts.snap(f); if (!calm) bump = Math.max(bump, 0.03); if (!p.slack) { p.jawDrop = 0.7; p.gasp = true; p.kick({ y: -2.4, hx: -3, brow: 0.5 }) } }],
        [0.95, () => { p.gasp = false }],
      ], 1.4)
    },
    tie(key, label) {
      const f = facts.find(key), p = facts.p
      if (dead || !f) return Promise.resolve()
      const from = words.place(Math.tan(camera.fov * Math.PI / 360), tall)
      p.gasp = false; facts.tie(f, label, from)
      if (from) { drop('shrink'); words.clear(); if (!watching) aimCamera(focused) }
      const late = from ? 0.45 : 0
      return play('fact:' + key, [[late + 0.85, () => { if (p.flat) raise(p) }]], late + 1.5)
    },
    shrink(texts) {
      if (dead || !texts?.length) return Promise.resolve()
      words.hang(texts); if (!watching) aimCamera(focused)
      const start = 1.15, each = 0.8, steps = texts.slice(1).map((_, i) => [start + i * each, () => words.next(i + 1)]), end = start + steps.length * each
      return play('shrink', [...steps, [end, () => words.blame()]], end + 0.7)
    },
    /** What is left hanging turns into the words that work. */
    spell(text) { if (!dead) words.spell(text) },
    fall(who) {
      const p = cast[who]
      if (dead || !known(who) || down || p.flat) return Promise.resolve()
      if (watching) api.secret(null)
      if (noting) endNote()
      if (speaker === who) { speaker = null; loud = 0 }
      const over = HEAPS[who].tz
      collapse(p, !wide && Math.abs(over) > 1 ? Math.sign(over) * 0.5 : 0); p.flat = true // lands inside a narrow picture
      return play('fall:' + who, [], 1.4)
    },
    bow(who) {
      const p = cast[who]
      if (dead || !known(who)) return Promise.resolve()
      if (watching) api.secret(null)
      if (noting) endNote()
      if (down) standUp(); else if (p.flat) raise(p)
      if (speaker === who) { speaker = null; loud = 0 }
      p.pose({ tx: 0.42, hx: 0.12, ax: 0.1, ay: 0.24, az: 0.3, bx: 0.5, by: 0.16, bz: 0.1, y: -0.04, lid: 0.35, curve: 1 }); p.gaze(0, -0.4); p.bowing = true
      // Something else may have taken the puppet over by then.
      return play('bow:' + who, [[1.1, () => { if (p.bowing) rest(p) }]], 1.75)
    },
    /** Does literally what the answer says. kind: pour, wait, pay or board. amount null is a shrug. The end of it stays up until unact(). */
    async act({ kind, unit, amount, low, high }) {
      if (dead || !['pour', 'wait', 'pay', 'board'].includes(kind)) return
      api.unact(); api.clearStrings()
      if (watching) api.secret(null)
      if (noting) endNote()
      if (fallen()) standUp()
      speaker = null; loud = 0
      const mine = ++acting, limit = new Promise(r => setTimeout(r, 5000)), fresh = doing.build(kind)
      // New shaders are built off to the side, so the first answer does not freeze the picture.
      if (fresh) { renderer.setRenderTarget(post.scene); await Promise.race([renderer.compileAsync(fresh, camera, world), new Promise(r => setTimeout(r, 700))]).catch(() => {}) }
      if (dead || mine !== acting) return
      const p = cast[doing.who(kind)], steps = doing.start({ kind, unit, amount, low, high }, p, { calm, wide })
      all.forEach(q => { rest(q); if (q !== p) { q.s.lid.to = 1.05; turnTo(q, 0, 0.7) } }); places(true); aimCamera(null)
      // The other two see it a moment later.
      const how = { right: 'glad', high: 'wow', low: 'low' }[doing.on.m.at]
      if (how) steps.push([2.9, () => all.forEach(q => { if (q !== p) { q.pose({ ...FACE[how], tx: 0 }); turnTo(q, 0, 0.7) } })])
      return Promise.race([play('act', steps, LONG), limit]) // the clock of the show runs late when frames take seconds
    },
    unact() {
      acting++
      if (dead || !doing.on) return
      doing.stop(); drop('act')
      all.forEach(p => { p.gasp = false; rest(p) }); places(true); aimCamera(watching ?? focused, !!watching)
    },
    /** True when even without any detail this machine is too slow for the full set: swap in the flat puppets. */
    get struggling() { return crawl.struggling },
    clearStrings() {
      if (dead) return
      for (const f of facts.list) drop('fact:' + f.key)
      drop('shrink')
      if (facts.p) facts.p.gasp = false
      facts.clear(); words.clear(); if (!watching) aimCamera(focused)
    },
    resize() {
      const w = canvas.clientWidth || canvas.width, full = canvas.clientHeight || canvas.height, h = full - Math.min(under(), full * 0.6)
      if (!w || !full) return
      wideness = w; tall = h; facts.px = clamp(Math.min(w, h) * 0.1, 38, 54)
      camera.setViewOffset(w, h, 0, 0, w, full) // also sets the aspect
      wide = camera.aspect >= 1
      doing.aspect = camera.aspect
      if (doing.on) doing.on.wide = wide
      places()
      const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.25e6 / (w * full))) * scale
      renderer.setPixelRatio(1); renderer.setSize(Math.round(w * ratio), Math.round(full * ratio), false)
      post.size(Math.round(w * ratio), Math.round(full * ratio), full / h)
      aimCamera(watching ?? focused, !!watching)
      for (const k in cam) if (!last) cam[k].snap(cam[k].to)
    },
    /** Stops drawing while the stage is off screen. */
    pause(on) { paused = on; wake() },
    dispose() {
      if (dead) return
      dead = true; cancelAnimationFrame(raf); clearInterval(idle); document.removeEventListener('visibilitychange', wake)
      queue.splice(0).forEach(q => q.done?.())
      world.traverse(o => { o.geometry?.dispose(); o.customDepthMaterial?.dispose(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose() } })
      env.dispose(); post.dispose(); renderer.dispose()
      if (made) canvas.remove()
    },
    /** For the demo page only. */
    stats: () => ({ scale, rich: post.u.uRich.value, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, size: [canvas.width, canvas.height], down, watching, noting, bare: crawl.bare }),
  }
  // Anything else the puppets are asked to do ends the answer first.
  for (const name of ['speak', 'cut', 'action', 'note', 'secret', 'strings', 'fall', 'bow']) { const run = api[name]; api[name] = (...a) => { api.unact(); return run(...a) } }
  function endNote() { const p = cast[noting]; noting = null; p.gasp = false; hand.visible = paper.group.visible = false; drop('note'); if (!down) { p.s.shake.to = 0; p.s.pupil.to = 0.8; p.s.ax.to = p.s.bx.to = 0.34; p.s.ay.to = p.s.by.to = 0.05; p.s.az.to = p.s.bz.to = 0.16 } }

  // ---------- every frame ----------
  const v = new THREE.Vector3(), w = new THREE.Vector3()
  let nextGlance = 2
  function simulate(dt) {
    time += dt
    const due = queue.filter(q => q.at <= time)
    if (due.length) { queue = queue.filter(q => q.at > time); due.sort((a, b) => a.at - b.at).forEach(q => q.run()) }
    for (const k in cam) cam[k].step(dt)
    clapY.step(dt); clapArm.step(dt); grey.step(dt)
    if (clapArm.x < 0) { clapArm.x = 0; clapArm.v *= -0.25 }
    bump *= Math.exp(-dt * 9); post.u.uFlash.value *= Math.exp(-dt * 16)
    for (const p of all) {
      if (p.stare && p.frozen) {
        p.pivot.updateWorldMatrix(true, false); v.copy(camera.position); p.pivot.worldToLocal(v)
        p.gaze(clamp(v.x / v.z * 1.9, -1, 1), clamp((v.y - 0.5) / v.z * 1.9, -0.8, 0.8))
      } else p.stare = false
      if (!p.frozen || p.name === watching) p.eyesStep(dt)
      if (p.frozen) continue
      if (p.hang) { if (!p.heap) p.hang = false; else p.s.y.v = 0 }
      p.step(dt, loud, speaker === p.name, calm)
    }
    if (noting) handGo += dt
    doing.step(dt)
    if (!watching) { strings.step(dt, time); facts.step(dt, time, calm) }
    if (words.list.length) words.step(dt, tall)
    if (!down && !watching && !noting && !doing.on && (nextGlance -= dt) < 0) {
      nextGlance = 1.2 + Math.random() * 2.2
      const p = all[Math.floor(Math.random() * 3)]
      if (p.name !== speaker && !p.flat) p.gaze((Math.random() - 0.5) * 1.6, (Math.random() - 0.4) * 0.5)
    }
  }
  function draw() {
    // Camera first: it decides what the eyes and strings face.
    const tan = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(cam.h.x / 2 / tan, cam.w.x / 2 / tan / camera.aspect)
    const drift = calm ? 0 : 0.05, a = cam.yaw.x + Math.sin(time * 0.31) * drift * 0.35
    const jx = bump * Math.sin(time * 83), jy = bump * Math.sin(time * 97 + 1)
    camera.position.set(cam.x.x + Math.sin(a) * dist + jx, cam.y.x + dist * 0.055 + Math.sin(time * 0.43) * drift + jy, Math.cos(a) * dist)
    camera.lookAt(cam.x.x + jx * 0.5, cam.y.x + jy, 0)
    camera.updateMatrixWorld()
    const focusAt = dist - cam.focus.x
    post.u.uFocus.value = focusAt; post.u.uRange.value = 0.11 * focusAt - 0.35 * smooth(0, 1, 6 / focusAt)

    all.forEach((p, i) => {
      p.place(); p.root.updateMatrixWorld(true)
      const k = p.root.scale.x
      ;[-1, 1].forEach((s, j) => {
        const h = strings.list[i * 4 + j], g = strings.list[i * 4 + 2 + j]
        h.hide = facts.owns(p, 2); g.hide = facts.owns(p, j)
        p.pivot.localToWorld(h.end.set(s * 0.2, 0.5 + p.crown * (p.hat ? 1.02 : 0.86), 0)); h.top.set(p.home + s * 0.34, 7.6, p.depth - 0.1)
        p.torso.localToWorld(g.end.copy(p.hold[j])); g.top.set(p.home + s * 0.85 * k, 7.6, p.depth + 0.3)
        if (speaker === p.name && loud > 0.3) { h.hum = Math.max(h.hum, loud * 0.016); g.hum = Math.max(g.hum, loud * 0.022) }
      })
    })
    strings.draw(camera.position, 0.0058)
    const unit = 2 * tan * (dist - (facts.p?.depth ?? 0) - 0.36) / tall
    doing.draw(camera, 2 * tan * (dist - 1.2) * camera.aspect, time)
    facts.draw({ camera, unit, middle: cam.x.x, half: unit * wideness / 2, time, calm })
    if (words.list.length) { words.layout(wordBox()); words.draw(tan, tall) }

    // Clapperboard rides on the lens, so it reads the same in every framing.
    const zz = 4, high = 2 * zz * tan, across = high * camera.aspect, size = Math.min(high * 0.3, across * 0.5)
    clap.group.visible = clapY.x < 1.3
    clap.group.scale.setScalar(size); clap.group.position.set(wide ? 0 : 0, (wide ? 0.33 : 0.3) * high + clapY.x * high * 0.8, -zz); clap.group.rotation.set(-0.06, 0.05, 0.05 + clapY.v * 0.012)
    clap.arm.rotation.z = clapArm.x

    if (noting) {
      const p = cast[noting], side = p.side
      // The spot where the note changes hands, then follows the puppet's own hands.
      v.set(p.home + side * 0.24, 1.36 * p.root.scale.x, p.depth + 0.62)
      const go = smooth(0, 0.46, handGo) * (1 - smooth(0.72, 1.12, handGo))
      hand.position.set(mix(p.home + side * 1.9, v.x + side * 0.12, go), mix(-0.6, v.y - 0.1, go), mix(4.4, v.z + 0.12, go))
      hand.rotation.set(0.62, side * 0.62, side * -0.5, 'YXZ'); hand.scale.setScalar(0.85)
      const n = paper.group
      if (!paper.held) { n.position.set(-0.05, 0.02, -0.2).applyEuler(hand.rotation).multiplyScalar(0.85).add(hand.position); n.position.z += 0.05; n.rotation.set(-0.1, side * -0.2, 0.15) }
      else {
        w.copy(p.hold[side < 0 ? 0 : 1]); if (handGo > 0.75) w.add(p.hold[side < 0 ? 1 : 0]).multiplyScalar(0.5)
        w.z += 0.13; w.y += 0.09; p.torso.localToWorld(w); n.position.lerp(w, 0.3); n.rotation.set(-0.42, 0, 0)
      }
      paper.k = mix(paper.k, paper.held && !paper.gone ? 1 : 0, 0.16); paper.open(paper.k)
      n.scale.setScalar(paper.gone ? Math.max(0.001, n.scale.x * 0.8) : 1.35)
    }
    const flick = calm ? 1 : 1 + 0.05 * Math.sin(time * 11) * Math.sin(time * 7.3)
    lights.lamp.intensity = 6 * flick
    post.u.uGrey.value = clamp(grey.x, 0, 1); post.u.uTime.value = calm ? 0 : time % 10
    if (watching || grey.x > 0.01) { const p = cast[watching ?? focused ?? 'papa']; p.pivot.localToWorld(v.set(0, 0.5, 0)).project(camera); if (watching) post.u.uEye.value.set(v.x / 2 + 0.5, v.y / 2 + 0.5) }
    renderer.info.reset()
    post.render(world)
  }
  /** Lowers the picture size when frames are late, and drops blur and corners last. */
  function pace(ms) {
    if (crawl.frame(ms)) { // everything goes at once: small picture, no blur, and shadows only now and then
      scale = 0.5; post.u.uRich.value = 0; renderer.shadowMap.autoUpdate = false; slow = []; late = fine = 0; api.resize(); return
    }
    // It was only a bad moment, such as another program starting: give the detail back, once.
    if (crawl.bare && !forgiven && fine > 4) { forgiven = true; crawl.bare = false; fine = 0; scale = 0.7; post.u.uRich.value = 1; renderer.shadowMap.autoUpdate = true; api.resize() }
    if (crawl.bare && ++odd % 4 === 0) renderer.shadowMap.needsUpdate = true
    if (ms >= 250) return
    slow.push(ms); if (slow.length < 40) return
    const mid = slow.sort((a, b) => a - b)[20]; slow = []
    // One slow second is often just another program. Two in a row is this machine.
    late = mid < 20 ? 0 : late + 1; fine = mid < 17.5 ? fine + 1 : 0
    if (fine > 14 && scale < 1 && raises < 2) { fine = 0; raises++; scale = Math.min(1, scale / 0.85); api.resize() }
    if (late < 2) return
    late = 0
    if (scale > 0.5) { scale = Math.max(0.5, scale * (mid > 40 ? 0.7 : 0.85)); api.resize() } else post.u.uRich.value = 0
  }
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const ms = last ? now - last : 16; last = now
    pace(Math.min(ms, 1000))
    // After a long frame, catch up: the voice did not wait either.
    spare += Math.min(ms / 1000, 1)
    while (spare >= STEP) { simulate(STEP); spare -= STEP }
    draw()
  }
  // A hidden tab stops everything; coming back continues from the same moment.
  // But a promise may not wait for the tab: with something still to finish, time goes on without pictures.
  let beat = 0, paused = false
  const idle = setInterval(() => {
    const now = performance.now(), gone = Math.min((now - beat) / 1000, 5); beat = now
    if (document.hidden || lost || paused) for (let t = 0; t < gone && queue.length; t += STEP) simulate(STEP)
  }, 250)
  const wake = () => { cancelAnimationFrame(raf); if (!document.hidden && !dead && !lost && !paused) { last = 0; slow = []; crawl.pause(); raf = requestAnimationFrame(frame) } }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; cancelAnimationFrame(raf) })
  canvas.addEventListener('webglcontextrestored', () => { lost = false; wake() })
  document.addEventListener('visibilitychange', wake)

  api.resize(); all.forEach(rest); 
  // Shaders depend on where they draw, so build them for the real targets. The first frame can then start clean.
    try { renderer.setRenderTarget(post.scene); clap.group.visible = hand.visible = paper.group.visible = true; words.hang(['.']); words.list[0].tag.mesh.visible = words.list[0].cord.visible = true; await renderer.compileAsync(world, camera); await post.ready() } catch (e) { api.dispose(); throw e }
  if (dead) return api
  hand.visible = paper.group.visible = false; words.clear()
  draw(); strings.step(STEP, 0); 
  // Reading one pixel waits for the graphics driver, so callers get a set that is really ready.
  const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  last = 0; wake()
  return api
}
