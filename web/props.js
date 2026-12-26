// Small meshes that get drawn many times, and the two pictures the shaders read. Units are metres.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

export function dice(seed) { // the same "random" numbers on every visit, so the place never changes
  return (lo = 0, hi = 1) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return lo + (hi - lo) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}

// Four different layers of cloudy noise in one picture that repeats without a seam.
export function noiseTexture(size = 512) {
  const data = new Uint8Array(size * size * 4), roll = dice(7);
  for (let channel = 0; channel < 4; channel++) {
    const sum = new Float32Array(size * size);
    let cells = channel === 2 ? 32 : 8, strength = 1;
    for (let octave = 0; octave < 6 && cells <= size / 2; octave++, cells *= 2, strength *= 0.52) {
      const grid = Float32Array.from({ length: cells * cells }, () => roll());
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v);
        const a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j));
        const at = (p, q) => grid[(q % cells) * cells + (p % cells)];
        sum[y * size + x] += strength * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
    }
    let lo = Infinity, hi = -Infinity;
    for (const v of sum) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    sum.forEach((v, i) => { data[i * 4 + channel] = (v - lo) / (hi - lo) * 255; });
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  return map;
}

// Left half: a spray of broad leaves. Right half: one side of a palm frond. Green holds brightness, alpha the outline.
export function leafTexture() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
  const g = canvas.getContext('2d'), roll = dice(21);
  for (let i = 0; i < 120; i++) {
    const turn = roll(0, 6.283), far = Math.sqrt(roll()) * 92, tone = Math.round(roll(70, 215));
    g.save();
    g.translate(128 + Math.cos(turn) * far, 128 + Math.sin(turn) * far);
    g.rotate(turn + roll(-1.1, 1.1));
    g.fillStyle = `rgb(${tone},${tone},${tone})`;
    const long = roll(17, 32), wide = long * roll(0.24, 0.38);
    g.beginPath(); g.moveTo(-long / 2, 0); g.quadraticCurveTo(0, -wide, long / 2, 0); g.quadraticCurveTo(0, wide, -long / 2, 0); g.fill();
    g.restore();
  }
  for (let i = 0; i < 30; i++) {
    const x = 262 + i / 30 * 232, reach = 228 * roll(0.78, 1), tone = Math.round(roll(110, 215));
    g.fillStyle = `rgb(${tone},${tone},${tone})`;
    g.beginPath(); g.moveTo(x - 1.6, 250); g.quadraticCurveTo(x + 3.5, 250 - reach * 0.5, x + 15, 250 - reach); g.quadraticCurveTo(x + 9, 250 - reach * 0.4, x + 3.4, 250); g.fill();
  }
  g.fillStyle = '#b4b4b4'; g.fillRect(258, 246, 248, 10);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

class Builder {
  constructor() { this.position = []; this.normal = []; this.uv = []; this.paint = []; this.bendy = []; this.index = []; }
  point(p, n, uv, paint, bendy = 0) {
    this.position.push(...p); this.normal.push(...n); this.uv.push(...uv); this.paint.push(...paint); this.bendy.push(bendy);
    return this.position.length / 3 - 1;
  }
  quad(a, b, c, d) { this.index.push(a, b, c, a, c, d); }
  flat(points, paint, scale = 1) { // one flat face, three or four corners
    const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize().toArray();
    const wide = a.distanceTo(b) * scale, high = b.distanceTo(c) * scale, uvs = [[0, 0], [wide, 0], [wide, high], [0, high]];
    const v = points.map((p, i) => this.point(p, n, uvs[i], paint));
    this.index.push(v[0], v[1], v[2]);
    if (v.length > 3) this.index.push(v[0], v[2], v[3]);
  }
  tube(path, paint, sides = 6) { // path: [x, y, z, radius]
    let before = null;
    path.forEach(([x, y, z, r], k) => {
      const ring = [];
      for (let i = 0; i <= sides; i++) {
        const a = i / sides * 6.2832;
        ring.push(this.point([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [Math.cos(a), 0.1, Math.sin(a)], [i / sides, y], paint, y * 0.02));
      }
      if (before) for (let i = 0; i < sides; i++) this.quad(before[i], before[i + 1], ring[i + 1], ring[i]);
      before = ring;
    });
  }
  box(x, y, z, w, h, d, paint) {
    const a = x - w / 2, b = x + w / 2, c = y, e = y + h, f = z - d / 2, g = z + d / 2;
    this.flat([[a, c, g], [b, c, g], [b, e, g], [a, e, g]], paint); this.flat([[b, c, f], [a, c, f], [a, e, f], [b, e, f]], paint);
    this.flat([[b, c, g], [b, c, f], [b, e, f], [b, e, g]], paint); this.flat([[a, c, f], [a, c, g], [a, e, g], [a, e, f]], paint);
    this.flat([[a, e, g], [b, e, g], [b, e, f], [a, e, f]], paint);
  }
  done() {
    const g = new THREE.InstancedBufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['paint', 3], ['bendy', 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    g.setIndex(this.index);
    return g;
  }
}

const BARK = [0.085, 0.062, 0.042];

// A crown is a few rounded clumps, each covered in leaf cards that are lit as if the clump were a solid ball.
export function tree({ seed, high, wide, clumps, cards, size }) {
  const b = new Builder(), roll = dice(seed), balls = [];
  const lean = roll(-0.5, 0.5);
  b.tube([[0, -1.2, 0, 0.26], [lean * 0.3, high * 0.28, 0, 0.17], [lean * 0.7, high * 0.62, 0.1, 0.09]], BARK, 5);
  for (let i = 0; i < clumps; i++) {
    const turn = i * 2.4 + roll(-0.4, 0.4), up = i / Math.max(1, clumps - 1), out = wide * (0.62 - 0.42 * up) * roll(0.7, 1.1) * (i ? 1 : 0.4);
    balls.push([lean * 0.6 + Math.cos(turn) * out, high * (0.42 + 0.44 * up) + roll(-0.3, 0.3), Math.sin(turn) * out, wide * (0.52 - 0.17 * up) * roll(0.85, 1.12)]);
  }
  for (const [x, y, z] of balls) b.tube([[lean * 0.4, high * 0.34, 0, 0.09], [x * 0.9, y - 0.2, z * 0.9, 0.03]], BARK, 3);
  for (let i = 0; i < cards; i++) {
    const [x, y, z, r] = balls[i % balls.length];
    const n = new THREE.Vector3(roll(-1, 1), roll(-0.55, 1), roll(-1, 1)).normalize();
    const p = n.clone().multiplyScalar(r * roll(0.72, 1.02)).add(new THREE.Vector3(x, y, z));
    const face = n.clone().add(new THREE.Vector3(roll(-0.8, 0.8), roll(-0.3, 0.9), roll(-0.8, 0.8))).normalize();
    const u = new THREE.Vector3(roll(-1, 1), roll(-1, 1), roll(-1, 1)).cross(face).normalize(), v = face.clone().cross(u);
    const s = size * roll(0.75, 1.2), light = n.clone().add(new THREE.Vector3(x / wide, 0.25 + (y / high - 0.6), z / wide).multiplyScalar(0.8)).normalize().toArray();
    const open = THREE.MathUtils.clamp(0.25 + n.y * 0.35 + (y / high) * 0.5, 0, 1), paint = [-1, -open, 0];
    const corner = (i, j) => b.point(p.clone().addScaledVector(u, i * s).addScaledVector(v, j * s).toArray(), light, [(i + 1) / 4, (j + 1) / 2], paint, 0.25);
    b.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
  }
  return b.done();
}

export function palm(seed) {
  const b = new Builder(), roll = dice(seed), high = 8.5, lean = roll(0.7, 1.7), trunk = [];
  for (let i = 0; i <= 7; i++) { const t = i / 7; trunk.push([lean * t * t, -1 + (high + 1) * t, 0, 0.21 - 0.09 * t + (i === 0 ? 0.08 : 0)]); }
  b.tube(trunk, [0.16, 0.125, 0.09], 6);
  const fronds = 22;
  for (let i = 0; i < fronds; i++) {
    const turn = i * 2.4, rise = 1.2 - (i / fronds) * 1.9, long = roll(2.8, 3.9), c = Math.cos(turn), s = Math.sin(turn), segments = 6;
    let last = null, x = 0.05, y = 0, pitch = rise;
    for (let k = 0; k <= segments; k++) {
      const t = k / segments, wide = 0.78 * Math.sin(Math.min(1, 0.25 + t) * Math.PI * 0.92) + 0.03, fold = 0.5 + t * 0.35;
      const at = (side) => [lean + c * x - s * side * wide * Math.cos(fold), high + y - Math.abs(side) * wide * Math.sin(fold), s * x + c * side * wide * Math.cos(fold)];
      const up = new THREE.Vector3(-c * Math.sin(pitch), Math.cos(pitch), -s * Math.sin(pitch));
      const n = (side) => up.clone().add(new THREE.Vector3(-s * side, 0, c * side).multiplyScalar(0.5)).normalize().toArray();
      const paint = [-1, -0.8, 0], u = 0.51 + t * 0.47, sway = 0.3 + t * t * 1.4;
      const row = [b.point(at(-1), n(-1), [u, 0.97], paint, sway), b.point(at(0), n(0), [u, 0.02], paint, sway), b.point(at(1), n(1), [u, 0.97], paint, sway)];
      if (last) { b.quad(last[0], last[1], row[1], row[0]); b.quad(last[1], last[2], row[2], row[1]); }
      last = row;
      x += Math.cos(pitch) * long / segments; y += Math.sin(pitch) * long / segments; pitch -= 0.36;
    }
  }
  return b.done();
}

const GLASS = [0.95, 0.6, 0.2], WOOD = [0.10, 0.068, 0.045];

export function thatched() { // a steep straw roof over a raised wooden room
  const b = new Builder(), straw = [0.34, 0.265, 0.16], dark = [0.19, 0.145, 0.09];
  for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) b.box(x, -2, z, 0.2, 3.1, 0.2, WOOD);
  b.box(0, 1, 0, 3.2, 1.5, 3.2, WOOD);
  b.box(0.55, 1.25, 1.62, 0.7, 0.75, 0.05, GLASS); b.box(-1.62, 1.35, 0, 0.05, 0.6, 0.6, GLASS);
  const rings = [[2.7, 1.75], [2.72, 1.98], [1.55, 3.55], [0.42, 5.0], [0.06, 5.35]], sides = 14;
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) {
    const at = (j, [r, y]) => { const a = j / sides * 6.2832, q = r * (1 + 0.05 * Math.cos(a * 4)); return [Math.cos(a) * q, y + (k ? 0 : 0.04 * Math.sin(j * 5)), Math.sin(a) * q]; };
    const slope = new THREE.Vector3(rings[k + 1][1] - rings[k][1], rings[k][0] - rings[k + 1][0], 0).normalize();
    const p = (j, ring) => { const a = j / sides * 6.2832; return b.point(at(j, ring), [Math.cos(a) * slope.x, slope.y, Math.sin(a) * slope.x], [j * 1.7, ring[1] * 0.8], k ? straw : dark); };
    b.quad(p(i + 1, rings[k]), p(i, rings[k]), p(i, rings[k + 1]), p(i + 1, rings[k + 1]));
  }
  return b.done();
}

export function tinRoofed(roof, wall) {
  const b = new Builder(), w = 5.2, d = 3.8, h = 2.7, over = 0.55, peak = 1.35;
  b.box(0, -2.2, 0, w + 0.3, 2.35, d + 0.3, [0.17, 0.15, 0.13]);
  b.box(0, 0.1, 0, w, h, d, wall);
  for (const side of [-1, 1]) {
    const x = side * w / 2, tri = [[x, h + 0.1, side * d / 2], [x, h + 0.1, -side * d / 2], [x, h + 0.1 + peak * 0.8, 0]];
    b.flat(tri, wall);
    const X = w / 2 + over, Z = side * (d / 2 + over), low = h + 0.1 - peak * over / (d / 2) * 0.8, top = h + 0.18 + peak;
    const face = [[-X * side, low, Z], [X * side, low, Z], [X * side, top, 0], [-X * side, top, 0]];
    b.flat(face, roof); b.flat([...face].reverse().map(([a, y, z]) => [a, y - 0.09, z]), [0.07, 0.055, 0.045]);
  }
  for (const [x, wide] of [[-1.6, 0.8], [1.6, 0.8]]) { b.box(x, 1.15, d / 2 + 0.02, wide + 0.16, 1, 0.06, WOOD); b.box(x, 1.23, d / 2 + 0.05, wide, 0.84, 0.06, GLASS); }
  b.box(0, 0.1, d / 2 + 0.03, 0.95, 1.95, 0.08, WOOD); b.box(w / 2 + 0.03, 1.2, 0.2, 0.06, 0.85, 0.8, GLASS);
  b.box(0, 2.05, d / 2 + 0.75, w * 0.8, 0.07, 1.5, roof);
  for (const x of [-1.9, 1.9]) b.box(x, 0, d / 2 + 1.4, 0.11, 2.1, 0.11, WOOD);
  return b.done();
}

export function pole() {
  const b = new Builder(), grey = [0.15, 0.125, 0.10];
  b.tube([[0, -1, 0, 0.13], [0, 6.6, 0, 0.085]], grey, 6);
  b.box(0, 6.0, 0, 0.12, 0.12, 1.5, grey);
  for (const z of [-0.65, 0.65]) b.box(0, 6.12, z, 0.1, 0.17, 0.1, [0.5, 0.48, 0.44]);
  return b.done();
}

export function boulder(seed) {
  const b = new Builder(), ball = new THREE.IcosahedronGeometry(1, 2), at = ball.getAttribute('position'), roll = dice(seed), known = new Map();
  for (let i = 0; i < at.count; i += 3) {
    const points = [0, 1, 2].map((k) => {
      const p = [at.getX(i + k), at.getY(i + k), at.getZ(i + k)], key = p.map((v) => v.toFixed(3)).join();
      if (!known.has(key)) known.set(key, 0.88 + 0.22 * Math.sin(p[0] * 2.6 + p[1] * 3.3) + 0.16 * Math.sin(p[2] * 3.9 - p[0] * 2.7) + roll(-0.09, 0.09));
      return [p[0] * known.get(key) * 1.15, p[1] * known.get(key) * 0.72, p[2] * known.get(key)];
    });
    const [A, B, C] = points.map((q) => new THREE.Vector3(...q)), face = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); // half faceted, half round: worn rock
    const v = points.map((q) => b.point(q, new THREE.Vector3(...q).normalize().add(face).normalize().toArray(), [q[0] + q[1], q[2]], [0.20, 0.105, 0.065]));
    b.index.push(...v);
  }
  return b.done();
}

export function boat() {
  const b = new Builder(), paint = [0.12, 0.075, 0.045], n = 9;
  let last = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n * 2 - 1, wide = 0.62 * (1 - t ** 4) + 0.03, lift = 0.38 * t * t, x = t * 2.7;
    const row = [[-wide, 0.36 + lift], [-wide * 0.6, -0.12 + lift * 0.8], [wide * 0.6, -0.12 + lift * 0.8], [wide, 0.36 + lift]].map(([z, y], k) => b.point([x, y, z], [0, 0.35, k < 2 ? -0.9 : 0.9], [x, k], paint));
    if (last) for (let k = 0; k < 3; k++) b.quad(last[k], row[k], row[k + 1], last[k + 1]);
    last = row;
  }
  b.box(-0.6, 0.2, 0, 0.3, 0.07, 1.0, WOOD); b.box(1.0, 0.24, 0, 0.3, 0.07, 0.9, WOOD);
  return b.done();
}

export function riceTuft() { // six narrow blades, each bent outwards
  const position = [], normal = [], index = [], roll = dice(5);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + roll(-0.3, 0.3), c = Math.cos(a), s = Math.sin(a), high = roll(0.72, 1), out = roll(0.16, 0.42), w = 0.034, first = position.length / 3;
    const row = (t, half) => { const r = 0.05 + out * t * t; for (const side of half ? [-1, 1] : [0]) { position.push(c * r - s * side * half, high * t * (1 - 0.12 * t), s * r + c * side * half); normal.push(c, 0, s); } };
    row(0, w * 0.8); row(0.55, w); row(1, 0);
    index.push(first, first + 1, first + 3, first, first + 3, first + 2, first + 2, first + 3, first + 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}
