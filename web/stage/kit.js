import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export { THREE }
export const GOLD = '#f0b040'

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  return c
}
export function texture(c, { srgb = true, repeat } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (repeat) t.repeat.set(...repeat)
  t.anisotropy = 4
  return t
}

/** Repeatable randomness, so the set looks the same on every visit. */
export function dice(seed = 7) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
}

export const paint = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.9, clearcoatRoughness: 0.16, ...o })
export const matte = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o })
export const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.27 })

/**
 * Cloth with real gold thread. draw(ctx, w, h, pen) runs twice, once for colour and once for shine:
 * pen(colour) is plain cloth, pen(colour, true) is metal.
 */
export function brocade(w, h, draw, { repeat, ...o } = {}) {
  const map = texture(canvas(w, h, (c, W, H) => draw(c, W, H, col => col)), { repeat })
  const orm = texture(canvas(w, h, (c, W, H) => draw(c, W, H, (_, metal) => metal ? 'rgb(0,80,235)' : 'rgb(0,205,0)')), { srgb: false, repeat })
  return new THREE.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, side: THREE.DoubleSide, ...o })
}

/** Geometry from a function of u, v in 0..1 returning [x, y, z]. */
export function sheet(nu, nv, fn, uvFn) {
  const pos = [], uv = [], idx = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = fn(i / nu, j / nv); pos.push(...p)
    uv.push(...(uvFn ? uvFn(p, i / nu, j / nv) : [i / nu, j / nv]))
  }
  const w = nu + 1
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i
    idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // A closed shape has two vertices on its seam. Give both the same normal, or a dark line shows.
  const n = g.attributes.normal
  for (let j = 0; j <= nv; j++) {
    const a = j * w, b = a + nu
    if (Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) > 1e-4) continue
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z)
  }
  return g
}

/** Turned shape from [radius, y] points, with corners softened by a spline. */
export function turned(points, seg = 28, sharp = false) {
  const p = points.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y))
  return new THREE.LatheGeometry(sharp ? p : new THREE.SplineCurve(p).getPoints(points.length * 5), seg)
}

export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)))

/** One mesh from many shapes: fewer draw calls. */
export function fuse(material, parts, { cast = true, receive = true } = {}) {
  const g = parts.map(p => {
    const q = p.index ? p.toNonIndexed() : p
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k)
    return q
  })
  const m = new THREE.Mesh(g.length > 1 ? mergeGeometries(g) : g[0], material)
  m.castShadow = cast; m.receiveShadow = receive
  return m
}
export const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h)
export const ring = (r, t, a = 10, b = 36) => new THREE.TorusGeometry(r, t, a, b)
export const tube = (pts, r, seg = 40, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg, r, 8, closed)

/** Many copies of one shape at [x, y, z, scale]. */
export function scatter(geometry, material, spots, cast = false) {
  const m = new THREE.InstancedMesh(geometry, material, spots.length), t = new THREE.Object3D()
  spots.forEach(([x, y, z, s = 1, r = 0], i) => { t.position.set(x, y, z); t.scale.setScalar(s); t.rotation.set(r, r * 1.7, r * 0.6); t.updateMatrix(); m.setMatrixAt(i, t.matrix) })
  m.castShadow = cast
  return m
}
