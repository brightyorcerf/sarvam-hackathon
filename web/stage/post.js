import { THREE } from './kit.js'

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
const DEPTH = `
uniform sampler2D tDepth; uniform vec2 uClip; uniform float uFocus, uRange;
float dist(vec2 uv){ float z = textureLod(tDepth, uv, 0.).r * 2. - 1.; return 2. * uClip.x * uClip.y / (uClip.y + uClip.x - z * (uClip.y - uClip.x)); }
// Anything held up right at the lens (the clapperboard) stays sharp.
float coc(float d){ return smoothstep(.0, 1., (abs(d - uFocus) - uRange) / (uRange * 3.2)) * smoothstep(5., 6.5, d); }
`
// Corners darken where nearby depth rises above the surface. Half size, 10 samples.
const AO = `varying vec2 vUv; uniform vec2 uTan; uniform float uDrop; ${DEPTH}
vec3 at(vec2 uv){ return vec3((uv * 2. - 1.) * uTan - vec2(0., uDrop), -1.) * dist(uv); }
void main(){
  vec3 p = at(vUv); vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  float a = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))), sum = 0.;
  float r = .34 / (-p.z * uTan.y) * .5;
  for (int i = 0; i < 10; i++) {
    float k = (float(i) + .5) / 10.; a += 2.39996;
    vec3 v = at(vUv + vec2(cos(a) * uTan.y / uTan.x, sin(a)) * r * k) - p;
    float d2 = dot(v, v);
    sum += max(0., dot(v, n) - .012) / (d2 + .012) * smoothstep(.2, .02, d2);
  }
  gl_FragColor = vec4(max(0., 1. - sum * .055));
}`
// Lens blur: a spiral of taps, where sharp things may not bleed into the blur.
const LENS = `varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uPx; ${DEPTH}
void main(){
  float here = dist(vUv), c = coc(here), a = 0.; vec3 sum = min(textureLod(tScene, vUv, 0.).rgb, 6.); float w = 1.;
  for (int i = 1; i < 26; i++) {
    a += 2.39996; float r = sqrt(float(i) / 26.) * 8.;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPx; float d = dist(uv), k = coc(d);
    float ok = d < here - .3 ? smoothstep(.0, .5, k) : 1.; ok = mix(ok, ok * k, .8) + .001;
    sum += min(textureLod(tScene, uv, 0.).rgb, 6.) * ok; w += ok;
  }
  gl_FragColor = vec4(sum / w, c);
}`
const BRIGHT = `varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uPx;
void main(){ vec3 s = vec3(0.);
  for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) { vec3 c = min(textureLod(tScene, vUv + (vec2(x, y) - .5) * uPx, 0.).rgb, 12.); float l = max(c.r, max(c.g, c.b)); s += c * smoothstep(.9, 2.2, l); }
  gl_FragColor = vec4(s * .25, 1.); }`
const BLUR = `varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uPx;
void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -7; i <= 7; i++) { float g = exp(-float(i * i) / 18.); s += textureLod(tScene, vUv + uPx * float(i) * 1.6, 0.).rgb * g; w += g; } gl_FragColor = vec4(s / w, 1.); }`
const FINAL = `varying vec2 vUv; uniform sampler2D tScene, tLens, tBloom, tAo; uniform vec2 uPx; uniform float uGrey, uFlash, uTime, uRich, uAspect; uniform vec2 uEye; ${DEPTH}
void main(){
  vec4 s = textureLod(tScene, vUv, 0.); vec3 c = s.rgb;
  if (uRich > .5) {
    float ao = 0.; for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) ao += textureLod(tAo, vUv + (vec2(x, y) * 2. - 1.) * uPx * 1.9, 0.).r;
    vec4 l = textureLod(tLens, vUv, 0.); float k = max(coc(dist(vUv)), l.a * .0);
    c = mix(c, l.rgb, smoothstep(.02, .5, k)) * mix(1., ao * .25, .9);
  }
  c += textureLod(tBloom, vUv, 0.).rgb * .42;
  // Secret: the world drains to silver, a pool of light stays on the face, the painted eyes keep their colour.
  float grey = dot(c, vec3(.3, .6, .1)), pool = 1. - smoothstep(.1, .75, length((vUv - uEye) * vec2(uAspect, 1.)));
  vec3 silver = pow(vec3(grey), vec3(1.12)) * vec3(.93, .98, 1.06) * mix(.28, 1.12, pool);
  c = mix(c, silver, uGrey * s.a);
  vec2 q = vUv - .5; c *= 1. - dot(q, q) * .75;
  // ACES fit, softened so reds and golds keep their hue.
  c *= .92; vec3 t = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = mix(vec3(dot(t, vec3(.3, .6, .1))), t, 1.08);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-4), vec3(1. / 2.4)) - .055, step(.0031, c));
  c += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.99, 78.23))) * 43758.5) - .5) * .018;
  gl_FragColor = vec4(c + uFlash, 1.);
}`

/** Scene -> corners, lens blur, glow -> one final pass. rich = false drops to glow only for slow machines. */
export function makePost(renderer, camera) {
  const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o })
  const scene = target({ depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  const ao = target({ type: THREE.UnsignedByteType, format: THREE.RedFormat }), lens = target(), b1 = target(), b2 = target()
  const u = {
    tDepth: { value: scene.depthTexture }, uClip: { value: new THREE.Vector2(camera.near, camera.far) }, uFocus: { value: 12 }, uRange: { value: 1 }, uTan: { value: new THREE.Vector2() }, uDrop: { value: 0 },
    tLens: { value: lens.texture }, tBloom: { value: b1.texture }, tAo: { value: ao.texture },
    uGrey: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uRich: { value: 1 }, uAspect: { value: 1 }, uEye: { value: new THREE.Vector2(0.5, 0.5) },
  }
  const pass = (frag, src) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, uniforms: { ...u, tScene: { value: src?.texture }, uPx: { value: new THREE.Vector2() } } })
  const mAo = pass(AO), mLens = pass(LENS, scene), mBright = pass(BRIGHT, scene), mX = pass(BLUR, b1), mY = pass(BLUR, b2), mEnd = pass(FINAL, scene)
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), mEnd)
  quad.frustumCulled = false
  const flat = new THREE.Scene().add(quad)
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, camera) }
  return {
    u, scene,
    /** Builds the small shaders ahead of the first frame. */
    ready: () => Promise.all([[mAo, ao], [mLens, lens], [mBright, b1], [mX, b2], [mEnd, null]].map(([m, to]) => { quad.material = m; renderer.setRenderTarget(to); return renderer.compileAsync(flat, camera) })),
    /** more = how much taller the picture is than the part with the action, which stays at the top. */
    size(w, h, more = 1) {
      const s = (t, k) => t.setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)))
      s(scene, 1); s(ao, 2); s(lens, 2); s(b1, 6); s(b2, 6)
      // The blur is a share of the picture height, so it looks the same at every resolution.
      mLens.uniforms.uPx.value.set(1 / w, 1 / h).multiplyScalar(h / more / 720 * 1.15)
      mBright.uniforms.uPx.value.set(3 / w, 3 / h); mX.uniforms.uPx.value.set(6 / w, 0); mY.uniforms.uPx.value.set(0, 6 / h); mEnd.uniforms.uPx.value.set(1 / w, 1 / h)
      u.uAspect.value = w / h
      const t = Math.tan(camera.fov * Math.PI / 360); u.uTan.value.set(t * camera.aspect, t * more); u.uDrop.value = t * (more - 1)
    },
    render(world) {
      renderer.setRenderTarget(scene); renderer.render(world, camera)
      if (u.uRich.value) { run(mAo, ao); run(mLens, lens) }
      run(mBright, b1); run(mX, b2); run(mY, b1); run(mEnd, null)
    },
    dispose() { for (const t of [scene, ao, lens, b1, b2]) t.dispose(); scene.depthTexture.dispose(); for (const m of [mAo, mLens, mBright, mX, mY, mEnd]) m.dispose(); quad.geometry.dispose() },
  }
}
