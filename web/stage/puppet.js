import { THREE, paint, matte, gold, brocade, texture, canvas, sheet, turned, at, fuse, ball, ring, tube, scatter, dice } from './kit.js'
import { Spring, elbow, clamp, mix, smooth } from './motion.js'

const { PI, sin, cos, abs, sqrt, max } = Math
const STAND = 0.98 // height of the waist when the strings are tight
const UPPER = 0.3, LOWER = 0.29
const EYE = 0.128, EYE_X = 0.158, EYE_Y = 0.035, LIP_Y = -0.245

// ---------- faces: everything painted or glued on sits on the same head shape ----------

function skull({ w = 0.4, h = 0.47, d = 0.37, jaw = 0.3 }) {
  const size = yn => {
    const s = Math.pow(max(0, 1 - Math.pow(abs(yn), 2.4)), 0.5)
    const low = smooth(0.05, -1, yn)
    return [w * s * (1 - jaw * low), d * s * (1 - jaw * 0.35 * low)]
  }
  const point = (yn, a, fat = 0) => { const [W, D] = size(yn); return [(W + fat) * cos(a), h * yn + fat * yn * 0.8, (D + fat) * sin(a)] }
  const z = (x, y) => { const [W, D] = size(clamp(y / h, -0.98, 0.98)); return D * sqrt(max(0.02, 1 - (x / W) ** 2)) }
  return { w, h, d, point, z }
}
const flatUv = p => [p[0] + 0.5, p[1] + 0.5]

/** A piece of the face as its own mesh. aP carries face-paint coordinates. */
function patch(head, x0, x1, y0, y1, off, toP) {
  const g = sheet(20, 16, (u, v) => { const x = mix(x0, x1, u), y = mix(y0, y1, v); return [x, y, head.z(x, y) + off] }, flatUv)
  const p = g.attributes.position, a = []
  for (let i = 0; i < p.count; i++) a.push(...toP(p.getX(i), p.getY(i)))
  g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 2))
  return g
}
/** A rounded, raised shape glued to the face, such as a brow. */
function blob(head, outline, dome, off = 0.004) {
  const curve = new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(56)
  const c = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length], [0, 0])
  return sheet(56, 7, (u, v) => {
    const o = curve[Math.round(u * 56)], r = cos(v * PI / 2), x = mix(c[0], o.x, r), y = mix(c[1], o.y, r)
    return [x, y, head.z(x, y) + off + dome * sqrt(1 - r * r)]
  })
}
/** A tube that gets thinner: moustache ends, curls. */
function horn(points, radii, seg = 30, flat = 1) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), f = c.computeFrenetFrames(seg)
  return sheet(12, seg, (u, v) => {
    const k = Math.round(v * seg), p = c.getPointAt(v), a = -u * PI * 2, i = v * (radii.length - 1), n = Math.min(radii.length - 2, Math.floor(i))
    const r = mix(radii[n], radii[n + 1], i - n), q = f.normals[k].clone().multiplyScalar(cos(a) * r).addScaledVector(f.binormals[k], sin(a) * r)
    return [p.x + q.x, p.y + q.y, p.z + q.z * flat]
  })
}
/** Hair, veil or cap: the head grown outward, above a hairline that depends on the direction. */
const shell = (head, line, fat, top = 1) => sheet(88, 34, (u, v) => {
  const a = -PI / 2 - u * PI * 2, yn = mix(line(sin(a), cos(a)), top, sin(v * PI / 2)) // rows crowd toward the crown, where the curve is tightest
  return head.point(yn, a, fat * Math.pow(smooth(0, 0.18, v), 0.6))
})

/** Adds painted shapes to a normal glossy material, so lamps still shine on them. */
function painted(mat, uniforms, key, decl, code) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = 'attribute vec2 aP; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP;')
    s.fragmentShader = 'varying vec2 vP;\n' + decl + '\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + code)
  }
  mat.customProgramCacheKey = () => key
  return mat
}
const EYE_CODE = `
  vec2 p = vP; p.y -= .13 * p.x; float ax = abs(p.x), aa = fwidth(p.y) * 1.1 + .001;
  float b = 1. - pow(min(ax, 1.), 2.1), wide = max(1., uLid), top = .62 * b * wide, bot = -.42 * b * mix(1., wide, .5), lid = mix(bot, top, clamp(uLid, 0., 1.));
  float ax2 = min(ax / 1.16, 1.), b2 = 1. - pow(ax2, 2.1);
  float ink = smoothstep(aa, -aa, p.y - .8 * b2 * wide) * smoothstep(-aa, aa, p.y + .57 * b2 * wide) * step(ax, 1.16);
  float wing = smoothstep(aa, -aa, abs(p.y - .03 - .2 * (p.x - .8)) - .15 * (1.75 - p.x)) * step(.75, p.x) * step(p.x, 1.75);
  float full = smoothstep(aa, -aa, p.y - top) * smoothstep(-aa, aa, p.y - bot) * step(ax, 1.);
  float open = smoothstep(aa, -aa, p.y - lid) * full;
  vec2 q = p - vec2(uLook.x * uSide * .5, uLook.y * .2 + .07); float r = length(q);
  vec3 col = vec3(.012, .008, .012);
  float crease = smoothstep(.07, .07 + aa, p.y - lid);
  col = mix(col, uShade, full * crease);
  vec3 white = mix(vec3(.95, .9, .82), vec3(.5, .4, .38), smoothstep(.35, -.02, lid - p.y) * .7);
  vec3 iris = mix(vec3(.33, .12, .03), vec3(.75, .33, .06), smoothstep(.38, .16, r));
  iris = mix(iris, vec3(.03, .01, .01), smoothstep(.31, .36, r));
  white = mix(white, iris, smoothstep(aa, -aa, r - .39));
  white = mix(white, vec3(.005), smoothstep(aa, -aa, r - .22 * uPupil));
  white = mix(white, vec3(1.6), smoothstep(aa, -aa, length(q - vec2(uSide * -.1, .14)) - .075));
  col = mix(col, white, open);
  diffuseColor = vec4(col, max(max(ink, wing), full));
  if (diffuseColor.a < .01) discard;`
const LIPS = 'uniform float uCurve, uOpen; uniform vec3 uLip; float lipLine(float x){ float k = x / .1; return uCurve * .042 * (k * k - .45); }'

function makeFace(head, skin, { lip = '#a80f22', shade = '#0e7a72', brow = '#120a0a', browFat = 1 }) {
  const g = new THREE.Group(), u = { uLid: { value: 0.85 }, uPupil: { value: 1 }, uCurve: { value: 0 }, uOpen: { value: 0 }, uLip: { value: new THREE.Color(lip) }, uShade: { value: new THREE.Color(shade) } }
  const eyes = [-1, 1].map(side => {
    const look = { value: new THREE.Vector2() }, lid = { value: 0.85 }
    const m = painted(paint('#fff', {
      roughness: 0.3, clearcoat: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      // Alpha is a mask here: the final pass keeps colour where a watching eye was drawn.
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }), { ...u, uLook: look, uLid: lid, uSide: { value: side } }, 'eye', 'uniform vec2 uLook; uniform float uLid, uPupil, uSide; uniform vec3 uShade;', EYE_CODE)
    const xs = [EYE_X - 1.25 * EYE, EYE_X + 1.75 * EYE].map(x => x * side).sort((a, b) => a - b)
    g.add(new THREE.Mesh(patch(head, xs[0], xs[1], EYE_Y - 0.9 * EYE, EYE_Y + 1.25 * EYE, 0.005, (x, y) => [(x * side - EYE_X) / EYE, (y - EYE_Y) / EYE]), m))
    return { look: look.value, lid, m }
  })
  const brows = [-1, 1].map(side => {
    const o = [[0.055, -0.012], [0.12, 0.018], [0.2, 0.026], [0.285, -0.022], [0.2, 0.052 + 0.008 * browFat], [0.11, 0.05 + 0.012 * browFat], [0.05, 0.026]].map(([x, y]) => [x * side, y + 0.178])
    if (side < 0) o.reverse()
    const m = fuse(paint(brow), [blob(head, o, 0.022 * browFat, 0.006).translate(-0.12 * side, -0.19, 0)], { cast: false })
    m.position.set(0.12 * side, 0.19, 0); g.add(m)
    return m
  })
  const inMouth = (x, y) => [x, y - LIP_Y]
  g.add(new THREE.Mesh(patch(head, -0.115, 0.115, LIP_Y - 0.15, LIP_Y + 0.055, 0.005, inMouth), painted(paint('#fff', { alphaTest: 0.5 }), u, 'mouth', LIPS, `
    float k = vP.x / .105, l = lipLine(vP.x), y = vP.y - l, up = (.03 + .012 * smoothstep(.0, .3, abs(k)) ) * (1. - k * k);
    vec3 col = vec3(.03, .004, .006);
    if (y < 0. && y > -.026 && abs(k) < .72) col = vec3(.9, .84, .72) * smoothstep(.0, .06, abs(fract(vP.x / .022) - .5));
    if (y < -.075 + k * k * .03) col = vec3(.45, .05, .06);
    if (y > 0.) col = uLip;
    diffuseColor = vec4(col, (y < up && abs(k) < 1.) ? 1. : 0.);`)))
  const jaw = new THREE.Mesh(patch(head, -0.108, 0.108, -head.h * 0.95, LIP_Y + 0.05, 0.013, inMouth), painted(skin.clone(), u, 'jaw', LIPS, `
    float k = vP.x / .1, y = vP.y - lipLine(vP.x);
    if (y > 0.) discard;
    diffuseColor.rgb = mix(diffuseColor.rgb, uLip, step(-.036 * (1. - k * k), y));
    diffuseColor.rgb *= mix(1., .12, smoothstep(.094, .1, abs(vP.x)));`))
  g.add(jaw)
  const nose = ball(1, 20, 16), p = nose.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * mix(1.1, 0.5, smooth(-0.6, 0.9, y))); p.setZ(i, p.getZ(i) * mix(1.15, 0.45, smooth(-0.7, 1, y))) }
  nose.computeVertexNormals()
  const noseMat = skin.clone(); noseMat.map = null; noseMat.color.set(skin.userData.tone)
  g.add(fuse(noseMat, [at(nose, 0, -0.07, head.z(0, -0.07) - 0.005, 0, 0, 0, 0.052, 0.115, 0.085)]))
  return { group: g, u, eyes, brows, jaw }
}

/** Painted wood: brush marks, rosy discs, and whatever else the character needs. */
function woodSkin(tone, seed, extra) {
  const c = canvas(512, 512, (x, W) => {
    const r = dice(seed); x.fillStyle = tone; x.fillRect(0, 0, W, W)
    for (let i = 0; i < 240; i++) { x.globalAlpha = 0.05; x.fillStyle = r() > 0.5 ? '#fff0c8' : '#5a1c08'; x.fillRect(r() * W, r() * W, 1 + r() * 3, 40 + r() * 200) }
    x.globalAlpha = 1
    const px = (a, b) => [(a + 0.5) * W, (0.5 - b) * W]
    for (const s of [-1, 1]) { const [a, b] = px(0.205 * s, -0.135), g = x.createRadialGradient(a, b, 4, a, b, 46); g.addColorStop(0, 'rgba(225,40,50,.62)'); g.addColorStop(0.55, 'rgba(225,45,50,.36)'); g.addColorStop(1, 'rgba(225,50,50,0)'); x.fillStyle = g; x.fillRect(a - 50, b - 50, 100, 100) }
    extra?.(x, px)
  })
  const m = paint('#fff', { map: texture(c) }); m.userData.tone = tone
  return m
}

// ---------- cloth ----------

/** Pleated skirt. The shader crumples it when the waist drops and lets the hem trail behind. */
function makeSkirt(mat, { top = 0.19, hem = 0.62, pleats = 18 }) {
  const u = { uTall: { value: 1 }, uFlare: { value: 0 }, uHem: { value: new THREE.Vector2() } }
  const g = sheet(pleats * 8, 26, (s, v) => [s, -v, 0], (_, s, v) => [s * 4, 1 - v])
  const f = x => x.toFixed(4)
  // One function places the cloth, standing or fallen, so the light can follow the folds it really has.
  const move = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = `uniform float uTall, uFlare; uniform vec2 uHem;
      vec3 cloth(float s, float t) {
        float a = s * 6.283185, low = smoothstep(.2, .7, 1. - uTall), tall = ${f(STAND)} * uTall;
        float fold = (abs(sin(a * ${f(pleats / 2)})) - .6) * mix(1., .3, low), r = mix(${f(top)}, ${f(hem)}, pow(t, .72)) + .05 * sin(t * 3.14159) + fold * .085 * smoothstep(0., .5, t);
        float roll = sin(t * 14. + sin(a * 3.) * 2. + sin(a * 5. + 1.) * 1.2) * (.7 + .3 * sin(a * 4. + 2.)), soft = smoothstep(0., .15, t);
        float wide = mix(${f(top)}, ${f(hem * 1.28)}, pow(t, .85)) * (1. + .09 * sin(a * 4. + .6) * t) + fold * .05 * t + .035 * roll * soft;
        float y = mix(-tall * t, -tall * (1. - pow(max(1. - t, 0.), 1.5)) + .1 * (.5 + .5 * roll) * soft, low);
        r = mix(r, wide, low) * (1. + uFlare * t * t);
        return vec3(r * cos(a) + uHem.x * t * t, y + max(uFlare, 0.) * t * t * .35, r * sin(a) * .86 + uHem.y * t * t);
      }\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      { float s = uv.x / 4., t = 1. - uv.y, e = .003, b = clamp(t - .012, 0., .976);
        objectNormal = normalize(cross(cloth(s + e, t) - cloth(s - e, t), cloth(s, b + .024) - cloth(s, b))); }`).replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = cloth(uv.x / 4., 1. - uv.y);')
  }
  mat.onBeforeCompile = move; mat.customProgramCacheKey = () => `skirt ${top} ${hem} ${pleats}`
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  m.customDepthMaterial.onBeforeCompile = move; m.customDepthMaterial.customProgramCacheKey = mat.customProgramCacheKey
  return { mesh: m, u }
}
const band = (c, W, H, pen, y, h) => { c.fillStyle = pen('#f0b040', true); c.fillRect(0, y * H, W, h * H) }
/** Cloth with a wide gold border at the bottom and a small repeated motif above it. */
const saree = (base, trim, motif) => brocade(512, 1024, (c, W, H, pen) => {
  c.fillStyle = pen(base); c.fillRect(0, 0, W, H)
  motif?.(c, W, H, pen)
  c.fillStyle = pen(trim); c.fillRect(0, H * 0.79, W, H * 0.21)
  band(c, W, H, pen, 0.785, 0.018); band(c, W, H, pen, 0.955, 0.045)
  c.fillStyle = pen('#f0b040', true)
  for (let i = 0; i < 8; i++) {
    const x = (i + 0.5) * W / 8, y = H * 0.878
    c.beginPath(); c.moveTo(x, y - 62); c.quadraticCurveTo(x + 32, y - 6, x, y + 58); c.quadraticCurveTo(x - 32, y - 6, x, y - 62); c.fill()
    c.beginPath(); c.arc(x + W / 16, y + 36, 8, 0, 7); c.arc(x + W / 16, y - 36, 8, 0, 7); c.fill()
  }
}, {})
const buti = (gap, size, col) => (c, W, H, pen) => {
  c.fillStyle = pen(col ?? '#f0b040', !col)
  for (let j = 0; j * gap < H * 0.78; j++) for (let i = 0; i < W / gap; i++) for (let k = 0; k < 4; k++) {
    const x = (i + (j % 2 ? 0.75 : 0.25)) * gap, y = (j + 0.5) * gap
    c.beginPath(); c.arc(x + cos(k * PI / 2) * size, y + sin(k * PI / 2) * size, size * 0.7, 0, 7); c.fill()
  }
}
const stripes = (...cols) => brocade(256, 256, (c, W, H, pen) => cols.forEach((col, i) => {
  c.fillStyle = col === 'gold' ? pen('#f0b040', true) : pen(col); const w = W / cols.length
  for (const o of [-1, 0, 1]) { c.beginPath(); c.moveTo(i * w + o * W, 0); c.lineTo((i + 1) * w + o * W + 1, 0); c.lineTo((i + 1) * w + W + o * W + 1, H); c.lineTo(i * w + W + o * W, H); c.fill() }
}))

const TORSO = [[0.17, 0], [0.19, 0.1], [0.235, 0.26], [0.25, 0.4], [0.215, 0.5], [0.11, 0.555], [0.075, 0.6]]
const torsoShape = (grow = 1) => turned(TORSO.map(([r, y]) => [r * grow, y])).scale(1, 1, 0.76)
const torsoAt = (y, a, out = 0) => {
  let i = 0; while (i < TORSO.length - 2 && TORSO[i + 1][1] < y) i++
  const r = mix(TORSO[i][0], TORSO[i + 1][0], clamp((y - TORSO[i][1]) / (TORSO[i + 1][1] - TORSO[i][1]), 0, 1)) + out
  return [r * cos(a), y, r * 0.76 * sin(a)]
}

function makeArm(side, sleeve, cuff, skinMat, bangle) {
  const upper = new THREE.Group(), lower = new THREE.Group(), hand = new THREE.Group()
  upper.add(fuse(sleeve, [turned([[0.001, 0.045], [0.07, 0.03], [0.085, -0.06], [0.07, -0.2], [0.062, -UPPER], [0.001, -UPPER - 0.03]], 18)]))
  lower.add(fuse(sleeve, [turned([[0.001, 0.045], [0.058, 0.02], [0.066, -0.08], [0.078, -LOWER + 0.07], [0.06, -LOWER + 0.055]], 18)]))
  lower.add(fuse(cuff, [at(ring(0.074, 0.013, 8, 24), 0, -LOWER + 0.075, 0, PI / 2), ...(bangle ? [0.045, 0.02].map(y => at(ring(0.058, 0.012, 8, 24), 0, -LOWER + y, 0, PI / 2)) : [])]))
  // A carved mitten: four fingers cut from one block, and a thumb.
  const finger = i => at(new THREE.CapsuleGeometry(0.0175, 0.08 - abs(i - 1.3) * 0.013, 5, 9), (i - 1.5) * 0.031, -0.142 + abs(i - 1.3) * 0.007, 0.004, 0.12, 0, (i - 1.5) * 0.07)
  hand.add(fuse(skinMat, [at(ball(0.062, 16, 12), 0, -0.062, 0, 0, 0, 0, 1.05, 1.1, 0.56), at(turned([[0.03, 0.03], [0.036, -0.03]], 12), 0, 0, 0), ...[0, 1, 2, 3].map(finger), at(new THREE.CapsuleGeometry(0.019, 0.055, 5, 9), -side * 0.07, -0.07, 0.018, 0, 0, -side * 0.65)]))
  hand.scale.setScalar(1.3) // big hands read from the back row
  return { side, upper, lower, hand }
}

// ---------- the three actors ----------

const CAST = {
  mummy(p) {
    const head = skull({ jaw: 0.33 }), skin = woodSkin('#e39a4e', 3)
    p.wear(head, skin, saree('#c90f5c', '#5a0a52', buti(64, 6)), { shade: '#0b8f86', lip: '#b30a26' }, { hem: 0.66, pleats: 20 })
    const blouse = saree('#0a7d5c', '#0a7d5c', buti(90, 7)), hair = paint('#0d080b', { roughness: 0.35 }), pink = saree('#c90f5c', '#5a0a52', buti(64, 6))
    p.torso.add(fuse(blouse, [torsoShape()]))
    p.arms(blouse, gold, skin.userData.tone, true)
    // Pallu: from the right hip over the left shoulder, then loose down the back.
    p.torso.add(fuse(pink, [sheet(30, 26, (u, v) => {
      const a = mix(2.75, 0.75, v), y = mix(0.02, 0.5, Math.pow(v, 1.25)) + (u - 0.5) * mix(0.32, 0.2, v), q = torsoAt(clamp(y, 0, 0.545), a, 0.022 + 0.011 * sin(u * 22))
      return q
    }, (_, u, v) => [v * 1.4, u])]))
    p.pallu = fuse(pink, [sheet(16, 18, (u, v) => [0.2 + (u - 0.5) * mix(0.18, 0.42, v), -v * 0.95, 0.03 * sin(u * 16) - 0.1 * sin(v * 2)], (_, u, v) => [u, 1 - v])])
    p.pallu.position.set(0, 0.53, -0.12); p.torso.add(p.pallu)
    p.head.add(fuse(hair, [shell(head, (f, s) => mix(-0.45, 0.6 - 0.12 * abs(s), smooth(-0.1, 0.72, f)), 0.032), at(ball(0.21, 26, 18), 0, 0.5, -0.17, -0.5, 0, 0, 1, 0.82, 0.95), at(ring(0.12, 0.055, 12, 30), 0, 0.6, -0.2, 1.15)]))
    // A gajra of jasmine round the bun.
    const petals = []; for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 2; petals.push([0.2 * cos(a), 0.455 + 0.075 * sin(a) , -0.13 + 0.17 * sin(a) + 0.0, 1, i]) }
    p.head.add(scatter(new THREE.IcosahedronGeometry(0.034, 1), matte('#fff6e0', { emissive: '#5a4a30', emissiveIntensity: 0.4 }), petals, true))
    p.head.add(fuse(paint('#c4001c'), [at(ball(0.052, 20, 12), 0, 0.175, head.z(0, 0.175), 0, 0, 0, 1, 1, 0.35), at(ball(1, 12, 10), 0, 0.375, 0.24, 0.8, 0, 0, 0.011, 0.012, 0.075)]))
    // Nose ring with its chain, forehead jewel, necklace.
    p.head.add(fuse(gold, [at(ring(0.056, 0.0065, 8, 30), 0.062, -0.135, head.z(0.05, -0.12) + 0.045, 0, 0.55), tube([[0.105, -0.12, 0.35], [0.22, -0.1, 0.33], [0.33, 0.0, 0.19], [0.39, 0.08, 0.05]], 0.005, 24),
      at(ball(0.03, 14, 10), 0, 0.27, head.z(0, 0.27) + 0.012, 0, 0, 0, 1, 1.2, 0.5), tube([[0, 0.29, 0.345], [0, 0.38, 0.27], [0, 0.46, 0.12]], 0.006, 14)]))
    p.torso.add(fuse(gold, [0.0, 0.05, 0.1].flatMap((d, k) => Array.from({ length: 15 }, (_, i) => { const a = PI * (0.12 + 0.76 * i / 14), dip = sin(a); return at(ball(0.016 + 0.003 * k, 8, 6), ...torsoAt(0.55 - d * 1.4 * dip - 0.012 * k, a, 0.035)) }))))
    p.rings = [-1, 1].map(s => { const g = fuse(gold, [at(ball(0.026, 12, 8), 0, 0, 0), turned([[0.001, -0.02], [0.03, -0.035], [0.06, -0.09], [0.055, -0.1], [0.001, -0.095]], 18), ...Array.from({ length: 8 }, (_, i) => at(ball(0.011, 7, 5), 0.05 * cos(i * PI / 4), -0.115, 0.05 * sin(i * PI / 4)))]); g.position.set(0.395 * s, -0.09, 0.06); p.head.add(g); return g })
  },
  papa(p) {
    const head = skull({ w: 0.405, h: 0.48, jaw: 0.2 }), skin = woodSkin('#b9602c', 5, (x, px) => { x.fillStyle = 'rgba(40,25,25,.16)'; x.beginPath(); x.ellipse(...px(0, -0.36), 150, 90, 0, 0, 7); x.fill() })
    p.wear(head, skin, saree('#f3dfae', '#b51f1f', buti(86, 5, '#d98a1c')), { shade: '#8a431c', lip: '#8c2a22', browFat: 1.9 }, { hem: 0.6, pleats: 16 })
    const kurta = saree('#f3dfae', '#f3dfae', buti(86, 5, '#d98a1c')), jacket = saree('#17277a', '#17277a', buti(50, 5))
    p.torso.add(fuse(kurta, [torsoShape()]))
    p.torso.add(fuse(jacket, [sheet(40, 14, (u, v) => torsoAt(mix(-0.06, 0.535, v), PI / 2 - 0.17 - u * (PI * 2 - 0.34), v < 0.1 ? 0.05 : 0.026), (_, u, v) => [u * 2, 0.25 + v * 0.7])]))
    p.torso.add(fuse(gold, [...[0.08, 0.19, 0.3, 0.41].map(y => at(ball(0.021, 12, 8), ...torsoAt(y, PI / 2, 0.02))), ...[-1, 1].map(s => tube(Array.from({ length: 9 }, (_, i) => torsoAt(mix(-0.05, 0.53, i / 8), PI / 2 - 0.17 * s, 0.034)), 0.012, 24))]))
    p.arms(kurta, gold, skin.userData.tone)
    p.head.add(fuse(paint('#120a08'), [shell(head, f => mix(-0.3, 0.62, smooth(-0.25, 0.35, f)), 0.022)]))
    const z = head.z(0, -0.17)
    p.stache = fuse(paint('#0e0808', { roughness: 0.35 }), [-1, 1].map(s => horn([[0.0, -0.168, z + 0.02], [0.09 * s, -0.19, z + 0.035], [0.2 * s, -0.215, z - 0.015], [0.315 * s, -0.16, z - 0.09], [0.375 * s, -0.05, z - 0.12], [0.33 * s, 0.015, z - 0.09], [0.29 * s, -0.025, z - 0.07]], [0.032, 0.062, 0.05, 0.036, 0.024, 0.014, 0.004], 40)))
    p.head.add(p.stache)
    p.head.add(fuse(gold, [-1, 1].map(s => at(ring(0.03, 0.009, 8, 18), 0.4 * s, -0.12, 0.02, 0, 0.5))))
    // Turban: fat twisted rolls, a tail and a fan. It can jump off, so it is its own piece.
    p.hat = new THREE.Group(); p.hat.position.y = 0.2; p.head.add(p.hat)
    const cloth = stripes('#e8241c', '#ffb312', '#e8241c', '#fff1cf', '#e2600c', '#ffb312')
    const roll = (r, t, y, rx, rz) => { const g = new THREE.TorusGeometry(r, t, 14, 60), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 9, q.getY(i) * 1); return at(g, 0, y, -0.02, PI / 2 + rx, rz, 0, 1, 0.94, 1.1) }
    p.hat.add(fuse(cloth, [roll(0.35, 0.095, 0.02, 0.16, 0.1), roll(0.36, 0.1, 0.12, -0.14, -0.13), roll(0.32, 0.1, 0.23, 0.1, 0.14), roll(0.22, 0.11, 0.32, -0.06, -0.08), at(ball(0.24, 24, 14), 0, 0.27, -0.02, 0, 0, 0, 1, 0.75, 1)]))
    p.hat.add(fuse(stripes('#ffb312', 'gold', '#e8241c', 'gold'), [
      sheet(28, 8, (u, v) => { const a = mix(0.5, PI - 0.7, u), r = v * 0.34; return [0.16 + cos(a) * r, 0.36 + sin(a) * r, -0.06 + 0.035 * sin(u * 44) * v] }),
      sheet(10, 16, (u, v) => [0.2 + (u - 0.5) * 0.17 + 0.16 * v, 0.05 - v * 0.85, -0.33 - 0.07 * sin(v * 3) + 0.018 * sin(u * 14)]),
    ]))
    p.hat.add(fuse(gold, [at(ball(0.06, 18, 12), 0, 0.12, 0.475, 0, 0, 0, 0.8, 1.15, 0.45), ...Array.from({ length: 10 }, (_, i) => at(ball(0.014, 8, 6), 0.062 * cos(i * PI / 5), 0.12 + 0.084 * sin(i * PI / 5), 0.475)), at(turned([[0.004, 0], [0.028, 0.09], [0.0, 0.2]], 10), 0, 0.18, 0.46, -0.15)]))
    p.hat.add(fuse(paint('#0a8a5e', { roughness: 0.1 }), [at(ball(0.03, 14, 10), 0, 0.12, 0.5, 0, 0, 0, 0.8, 1.2, 0.5)]))
  },
  dadi(p) {
    const head = skull({ w: 0.385, h: 0.43, d: 0.36, jaw: 0.16 })
    const skin = woodSkin('#e8b184', 9, (x, px) => {
      x.strokeStyle = 'rgba(120,45,20,.55)'; x.lineWidth = 3.4; x.lineCap = 'round'
      const line = (a, b, c, d, e, f) => { x.beginPath(); x.moveTo(...px(a, b)); x.quadraticCurveTo(...px(c, d), ...px(e, f)); x.stroke() }
      for (const y of [0.245, 0.275]) line(-0.12, y, 0, y + 0.022, 0.12, y)
      for (const s of [-1, 1]) { line(0.1 * s, -0.11, 0.15 * s, -0.16, 0.14 * s, -0.24); line(0.11 * s, -0.085, 0.17 * s, -0.11, 0.24 * s, -0.08); for (const d of [0, 1, 2]) line(0.315 * s, 0.03 - d * 0.02, 0.34 * s, 0.03 - d * 0.035, 0.37 * s, 0.03 - d * 0.05) }
    })
    p.wear(head, skin, saree('#efe9dc', '#6c1d8f', buti(74, 4)), { shade: '#7a2f8f', lip: '#8f1238', brow: '#8d8790', browFat: 0.8 }, { hem: 0.62, pleats: 18 })
    const white = saree('#efe9dc', '#efe9dc', buti(74, 4)), shawl = saree('#5a1a86', '#c4571a', buti(60, 5))
    p.torso.add(fuse(white, [torsoShape()]))
    p.arms(shawl, gold, skin.userData.tone)
    p.torso.add(fuse(shawl, [sheet(60, 18, (u, v) => {
      const a = PI / 2 - 0.42 - u * (PI * 2 - 0.84), y = mix(0.6, 0.08, v), r = 0.1 + 0.27 * Math.pow(v, 0.55) + 0.012 * sin(u * 70) * v
      return [r * cos(a) * 1.02, y + 0.03 * abs(cos(a)), r * sin(a) * 0.86]
    }, (_, u, v) => [u * 3, 1 - v])]))
    p.head.add(fuse(paint('#f4f1ea', { roughness: 0.5 }), [shell(head, (f, s) => mix(-0.5, 0.66 - 0.2 * abs(s), smooth(-0.1, 0.72, f)), 0.04), at(ball(0.13, 20, 14), 0, 0.36, -0.27), at(ring(0.075, 0.036, 10, 24), 0, 0.4, -0.34, 0.9)]))
    // Sari end over the head, nose studs, earrings: a grandmother from across the room.
    p.head.add(fuse(saree('#f4efe2', '#6c1d8f', buti(74, 4)), [shell(head, (f, s) => mix(-0.96, 0.86 - 0.34 * s * s, smooth(-0.2, 0.62, f)), 0.085)]))
    p.head.add(fuse(gold, [...[-1, 1].map(s => at(ball(0.017, 12, 8), 0.05 * s, -0.115, head.z(0.05, -0.115) + 0.036)), ...[-1, 1].flatMap(s => [at(ball(0.03, 12, 8), 0.375 * s, -0.12, 0.1), at(ring(0.04, 0.011, 8, 22), 0.385 * s, -0.19, 0.1, 0, 0.6)])]))
    // The aunt who knows everything: half-shut eyes, one raised brow, a small smile, a beauty spot, too much gold.
    p.air = { lid: -0.2, curve: 0.55, chin: -0.07, arch: 0.036 }
    p.head.add(fuse(paint('#1a0c0c'), [at(ball(0.014, 10, 8), 0.135, -0.2, head.z(0.135, -0.2) + 0.006)], { cast: false }))
    p.head.add(fuse(gold, [at(ball(0.034, 14, 10), 0, 0.235, head.z(0, 0.235) + 0.02, 0, 0, 0, 1, 1.25, 0.5)]))
    p.torso.add(fuse(gold, [0, 0.075].flatMap((d, k) => Array.from({ length: 13 }, (_, i) => { const a = PI * (0.16 + 0.68 * i / 12); return at(ball(0.018 + 0.006 * k, 8, 6), ...torsoAt(0.545 - d * 1.4 * sin(a), a, 0.04)) }))))
    p.glasses = new THREE.Group(); p.glasses.position.set(0, 0.02, 0.385)
    const lens = new THREE.Mesh(mergeLens(), new THREE.MeshPhysicalMaterial({ color: '#dff2ff', transparent: true, opacity: 0.13, roughness: 0.03, clearcoat: 1, depthWrite: false }))
    p.glasses.add(lens, fuse(gold, [...[-1, 1].map(s => at(ring(0.168, 0.0125, 10, 44), 0.182 * s, 0, 0, 0, 0.32 * s)), tube([[-0.03, 0.03, 0.025], [0, 0.05, 0.035], [0.03, 0.03, 0.025]], 0.011, 10), ...[-1, 1].map(s => tube([[0.342 * s, 0.03, -0.05], [0.41 * s, 0.05, -0.2], [0.4 * s, 0.03, -0.4]], 0.009, 14))]))
    p.head.add(p.glasses)
    p.torso.add(fuse(paint('#7a3212'), Array.from({ length: 24 }, (_, i) => { const a = i / 23 * PI, x = cos(a) * 0.12; return at(ball(0.017, 9, 7), x, 0.53 - 0.3 * sin(a), 0.13 + 0.12 * sin(a)) })))
  },
}
const mergeLens = () => fuse(gold, [-1, 1].map(s => at(new THREE.CircleGeometry(0.165, 36), 0.182 * s, 0, 0, 0, 0.32 * s))).geometry

// ---------- moving them ----------

const REST = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, hx: 0, hy: 0, hz: 0, ax: 0.36, ay: 0.03, az: 0.16, bx: 0.36, by: 0.03, bz: 0.16, brow: 0, slant: 0, lid: 0.86, curve: 0.1, pupil: 1, shake: 0 }
const FEEL = { x: [2.1, 0.32], y: [3.2, 0.32], z: [2.1, 0.4], tx: [2.2, 0.28], ty: [2, 0.42], tz: [1.9, 0.24], hx: [2.7, 0.26], hy: [2.6, 0.4], hz: [2.3, 0.24], brow: [6, 0.5], slant: [6, 0.5], lid: [9, 0.8], curve: [6, 0.6], pupil: [5, 0.6], shake: [6, 1], ax: [2.6, 0.27], ay: [2.6, 0.27], az: [2.6, 0.3], bx: [2.4, 0.25], by: [2.4, 0.25], bz: [2.4, 0.3] }

const NO_AIR = { lid: 0, curve: 0, chin: 0, arch: 0 }

export class Puppet {
  constructor(name, small = 1) {
    this.name = name
    this.root = new THREE.Group(); this.root.scale.setScalar(small)
    this.torso = new THREE.Group(); this.head = new THREE.Group(); this.head.position.y = 0.6
    this.root.add(this.torso)
    CAST[name](this)
    const neck = fuse(paint(this.tone), [turned([[0.085, -0.03], [0.07, 0.05], [0.08, 0.14]], 16)]); neck.position.y = 0.57
    this.torso.add(neck, this.pivot)
    this.skullUp.position.y = 0.5
    this.s = Object.fromEntries(Object.entries(FEEL).map(([k, [hz, d]]) => [k, new Spring(REST[k], hz, d)]))
    this.look = [new Spring(0, 7, 0.75), new Spring(0, 7, 0.75)]
    this.hem = [new Spring(0, 1.9, 0.22), new Spring(0, 1.9, 0.22)]
    this.swing = new Spring(0, 2.1, 0.12); this.mouth = new Spring(0, 11, 0.6); this.lag = new Spring(0, 1.7, 0.3)
    this.cap = new Spring(0, 3.4, 0.3); this.capTilt = new Spring(0, 3, 0.3)
    this.slack = false; this.wait = 0; this.home = 0; this.blink = 1 + small * 2; this.cross = 0; this.age = small * 10
    this.hold = [new THREE.Vector3(), new THREE.Vector3()]
    // What the fact strings do to the body, on top of any pose: 1 = that hand is held up, or that limb has dropped.
    this.pulls = { lift0: new Spring(0, 2.4, 0.3), lift1: new Spring(0, 2.4, 0.3), limp0: new Spring(0, 2.6, 0.24), limp1: new Spring(0, 2.6, 0.24), nod: new Spring(0, 2.2, 0.26), tilt: new Spring(0, 2.2, 0.26), sag: new Spring(0, 2.6, 0.3), tip: new Spring(0, 1.9, 0.24) }
  }
  // Called by the characters above.
  wear(head, skin, cloth, face, skirt) {
    this.tone = skin.userData.tone
    // Pivot at the neck, face half a head higher: nods look like nods.
    this.skullUp = new THREE.Group(); this.pivot = this.head; this.pivot.add(this.skullUp); this.head = this.skullUp
    const m = new THREE.Mesh(sheet(64, 40, (u, v) => head.point(mix(-1, 1, v), -PI / 2 - u * PI * 2), flatUv), skin)
    m.castShadow = m.receiveShadow = true
    this.head.add(m)
    this.face = makeFace(head, skin, face); this.head.add(this.face.group)
    this.skirt = makeSkirt(cloth, skirt); this.root.add(this.skirt.mesh)
    this.crown = head.h
  }
  arms(sleeve, cuff, tone, bangle) {
    const m = paint(tone)
    this.arm = [-1, 1].map(s => { const a = makeArm(s, sleeve, cuff, m, bangle); this.torso.add(a.upper, a.lower, a.hand); return a })
  }
  /** Hand a is the one nearer the middle of the set, b the outer one. */
  pose(p) { this.slack = false; for (const k in REST) this.s[k].to = p[k] ?? REST[k]; return this }
  kick(o) { for (const k in o) this.s[k].v += o[k] }
  gaze(x, y = 0) { this.look[0].to = x; this.look[1].to = y }
  fall(heap, wait) {
    this.wait = wait; this.heap = heap
  }
  step(dt, level, talking, calm) {
    const s = this.s, r = Math.random
    this.age += dt
    if (this.heap && (this.wait -= dt) <= 0) {
      const h = this.heap; this.heap = null; this.pose(h); this.slack = true; this.cross = h.cross ?? 0
      this.cap.to = h.cap ?? 0; this.capTilt.to = h.capTilt ?? 0; this.cap.v = h.cap ? 3.2 : 0
      this.kick({ tz: h.tz * 3, hx: -5, ay: 7, by: 7, y: 0.8 })
    }
    for (const k in s) if (k !== 'y' || !this.slack) s[k].step(dt)
    for (const k in this.pulls) this.pulls[k].step(dt)
    if (this.slack) {
      // Real falling, then two small bounces: a spring here looks like a lift.
      const y = s.y, floor = y.to
      y.v -= 27 * dt; y.x += y.v * dt
      if (y.x < floor) { const hit = -y.v; y.x = floor; y.v = hit > 1 ? hit * 0.27 : 0; if (hit > 2) { this.kick({ hx: 6, hz: hit * (r() - 0.5) * 2, ay: 2.5, by: 3 }); this.landed?.(hit) } }
    }
    const tremble = calm ? 0 : s.shake.x, t = this.age
    // A puppeteer's hand is never still: small tugs, more of them while speaking.
    if (!this.slack && !calm) {
      if (r() < dt * (talking ? 2.6 : 0.8)) { const k = talking ? 1 : 0.55; this.kick({ y: (0.5 + r()) * k, x: (r() - 0.5) * 0.9 * k, tz: (r() - 0.5) * 2.4 * k, hz: (r() - 0.5) * 2.6 * k, [r() > 0.5 ? 'ay' : 'by']: 1.6 * k }) }
    }
    if (talking) {
      const rise = level - this.lag.x; this.lag.to = level; this.lag.step(dt)
      if (rise > 0.13 && this.age - (this.beat ?? 0) > 0.17) { this.beat = this.age; const k = calm ? 0.35 : 1; this.kick({ y: 1.1 * k, hx: (r() > 0.5 ? 2.6 : -2.6) * k, ay: (1 + r()) * 1.7 * k, ax: (r() - 0.5) * 2 * k, hz: (r() - 0.5) * 2.4 * k, brow: 0.5 * k }) }
    }
    this.mouth.to = talking ? clamp(level * 1.25, 0, 1) : this.slack || this.gasp ? (this.jawDrop ?? 0.8) : 0; this.mouth.step(dt)
    this.swing.v += -s.x.v * dt * 9 + (tremble ? sin(t * 61) * tremble * dt * 14 : 0); this.swing.step(dt)
    this.hem[0].to = clamp(-s.x.v * 0.16 - s.tz.x * 0.12, -0.3, 0.3); this.hem[1].to = clamp(-s.z.v * 0.12 + s.tx.x * 0.1, -0.3, 0.3)
    this.hem[0].step(dt); this.hem[1].step(dt); this.cap.step(dt); this.capTilt.step(dt)
    if ((this.blink -= dt) < 0) this.blink = 1.6 + r() * 3.4
  }
  eyesStep(dt) { this.look[0].step(dt); this.look[1].step(dt) }
  place() {
    const s = this.s, pull = this.pulls, side = this.side, t = this.age, sh = s.shake.x, air = this.slack ? NO_AIR : this.air ?? NO_AIR
    const y = STAND + s.y.x - pull.sag.x, jig = sh * sin(t * 47) * 0.012
    this.root.position.set(this.home + s.x.x + jig, 0, this.depth + s.z.x)
    this.torso.position.set(0, max(0.1, y), 0)
    this.torso.rotation.set(s.tx.x, s.ty.x, s.tz.x + this.swing.x * 0.5 + pull.tip.x, 'YXZ')
    this.pivot.rotation.set(s.hx.x + air.chin + sh * sin(t * 53) * 0.03 + pull.nod.x * 0.5, s.hy.x, s.hz.x - this.swing.x * 0.35 + pull.tilt.x, 'YXZ')
    const k = this.skirt
    k.mesh.position.y = max(0.1, y); k.mesh.rotation.y = s.ty.x * 0.6
    k.u.uTall.value = clamp((y - 0.015) / STAND, 0.1, 1.07); k.u.uFlare.value = clamp(-s.y.v * 0.1, -0.22, 0.6); k.u.uHem.value.set(this.hem[0].x, this.hem[1].x)
    const f = this.face, blink = this.blink < 0.13 && !this.slack && !this.frozen ? abs(this.blink - 0.065) / 0.065 : 1
    f.eyes.forEach((e, i) => { e.lid.value = clamp(s.lid.x + air.lid + (this.slack && this.cross ? (i ? -0.25 : 0.15) : 0), 0, 1.35) * blink; e.look.set(clamp(this.look[0].x + (i ? -1 : 1) * this.cross * 0.8, -1, 1), clamp(this.look[1].x, -1, 1)) })
    f.u.uPupil.value = s.pupil.x; f.u.uCurve.value = clamp(s.curve.x + air.curve, -1.3, 1.3); f.u.uOpen.value = this.mouth.x
    f.jaw.position.y = -0.085 * max(0, this.mouth.x)
    f.brows.forEach((b, i) => { b.position.y = 0.19 + s.brow.x + (i ? air.arch : 0) + 0.02 * this.mouth.x; b.rotation.z = (i ? 1 : -1) * -s.slant.x })
    if (this.stache) { this.stache.position.y = -0.012 * this.mouth.x; this.stache.rotation.z = this.swing.x * 0.2 }
    if (this.hat) { this.hat.position.y = 0.2 + this.cap.x; this.hat.rotation.set(this.cap.x * -0.5, 0, this.capTilt.x) }
    if (this.glasses) { this.glasses.position.y = 0.02 + this.cap.x; this.glasses.rotation.z = this.capTilt.x }
    if (this.rings) for (const r of this.rings) r.rotation.set(-s.hx.x + s.hx.v * 0.05, 0, -s.hz.x - s.tz.x + s.hz.v * 0.07)
    if (this.pallu) this.pallu.rotation.set(-s.tx.x * 0.8 - 0.06, 0, -s.tz.x * 0.7 + this.hem[0].x * 0.4)
    this.torso.updateMatrix()
    const inv = M.copy(this.torso.matrix).invert()
    for (const a of this.arm) {
      const n = a.side === side ? 'a' : 'b', h = V.set(s[n + 'x'].x * a.side, s[n + 'y'].x, s[n + 'z'].x)
      const j = a.side < 0 ? 0 : 1, lift = pull['lift' + j].x, limp = pull['limp' + j].x
      h.set(mix(h.x, a.side * 0.46 + (h.x - a.side * 0.36) * 0.4, lift), mix(h.y, 0.5 + (h.y - 0.03) * 0.35, lift), mix(h.z, 0.24 + h.z * 0.3, lift))
      h.set(mix(h.x, a.side * 0.27, limp), mix(h.y, -0.13, limp), mix(h.z, 0.05, limp))
      // Hands never sink through the marble.
      h.applyMatrix4(this.torso.matrix); h.y = max(0.09, h.y); h.applyMatrix4(inv)
      const sh = [0.215 * a.side, 0.47, 0], to = [h.x, h.y, h.z], e = elbow(sh, to, UPPER, LOWER, [a.side * 0.75, -0.6, -0.45])
      aim(a.upper, sh, e); aim(a.lower, e, to)
      a.hand.position.set(...to); a.hand.quaternion.copy(a.lower.quaternion)
      const up = clamp((to[1] - e[1]) / LOWER, -1, 1)
      a.hand.rotateX(-0.25 - 0.35 * max(0, up)); a.hand.rotateY(a.side * -0.5)
      this.hold[a.side < 0 ? 0 : 1].set(...to)
    }
  }
}
const M = new THREE.Matrix4(), V = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), D = new THREE.Vector3()
function aim(o, from, to) { o.position.set(...from); o.quaternion.setFromUnitVectors(DOWN, D.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize()) }
