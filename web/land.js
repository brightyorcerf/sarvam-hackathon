import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { LAKE, ROAD, STEP, STEPS, blend, noise, pointAt } from './shape.js';
import * as glsl from './shaders.js';
import * as props from './props.js';

const RADIUS = 96, WIDTH = ROAD + STEP * STEPS, SKIRT = 60; // the skirt is the forest slope around the terraces
const FOV = 40, ARC = 5.2; // the recording covers about 300 degrees; the valley opens towards the viewer in the gap
const SUN = new THREE.Vector3(0.62, 0.36, -0.70).normalize();
const TURNED = -0.35; // the opening view stands a little to one side

const { clamp, lerp } = THREE.MathUtils;
const ramp = (v, from, to) => { const t = clamp((v - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); }; // may run downhill, unlike smoothstep
const fract = (v) => v - Math.floor(v);
const hash = (x, y) => { // the same sum as hash() in the land shader, so blades stand where the ground paints a plot
  let a = fract(x * 0.1031), b = fract(y * 0.1130);
  const k = a * (b + 33.33) + b * (a + 33.33);
  a += k; b += k;
  return fract((a + b) * a * 91.7);
};

const ridges = (x, y, octaves) => { let sum = 0, size = 0.5, f = 1; for (let i = 0; i < octaves; i++) { sum += (1 - Math.abs(noise(x * f + i * 17, y * f - i * 9))) ** 2 * size; size *= 0.48; f *= 2.07; } return sum; };

// Height of the country around the valley: a river plain in front, forest hills behind, mountains far away.
function country(x, z) {
  const r = Math.hypot(x, z), front = ramp(z, -10, 70), side = Math.abs(x - Math.sin(Math.max(0, z - 40) * 0.012) * 22);
  const plain = LAKE - 2.6 + ramp(side, 11, 30) * 4.4 + Math.max(0, side - 34) * 0.07 + noise(x * 0.05, z * 0.05) * 0.8;
  const inland = lerp(1, ramp(side, 34, 120 + Math.max(0, z - 60) * 0.3), front);
  const hills = 9 + 22 * ramp(r, 118, 215) + ridges(x * 0.0065, z * 0.0065, 3) * 40 * ramp(r, 135, 330) + ridges(x * 0.0021 + 5, z * 0.0021, 5) * 96 * ramp(r, 330, 1050) + noise(x * 0.06, z * 0.06) * 2.2;
  return lerp(plain, hills, inland);
}

function columns() {
  const list = [-ROAD * 0.5, 0, ROAD * 0.5];
  for (let n = 0; n < STEPS; n++) {
    for (const f of [0, 0.035, 0.09, 0.3, 0.55, 0.79, 0.86, 0.93]) list.push(ROAD + STEP * (n + f));
    for (const f of [0, 0.07, 0.14, 0.21, 0.45, 0.7, 0.91, 0.955]) list.push(-ROAD - STEP * (n + f));
  }
  for (const f of [0, 1.2, 2.6, 4.2, 6, 8.5, 12, 16, 20, 25, 30, 36, 42, 48, 54, SKIRT]) list.push(WIDTH + f);
  for (const f of [0, 0.6, 1.3, 2.2, 3.5, 6, 9]) list.push(-WIDTH - f);
  return list.sort((a, b) => a - b);
}

export function createLand(canvas, { before, after, reduced, onPick, onTravel, onFrame }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.shadowMap.enabled = false; // shadows are drawn below, once, not every frame
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 3200), mirrored = new THREE.PerspectiveCamera();
  mirrored.matrixAutoUpdate = false;
  const count = before.length;
  const lands = before.map((land) => ({ ...land })), healed = before.map(() => 0);
  const gap = (2 * Math.PI - ARC) / 2 / ARC * count; // half the opening, measured in clips
  const turn = (s) => (s + gap) / (count + 2 * gap) * 2 * Math.PI;

  // ---- The ground ----

  function wander(s, d) { // terraces are never perfect circles
    const mouth = ramp(Math.max(-s, s - count), 0, gap * 0.5), angle = turn(s), calm = ramp(Math.abs(d), ROAD, ROAD + STEP * 2) * (1 - mouth);
    return (noise(angle * 5.5, d * 0.07) * 5 + noise(angle * 13 + 40, d * 0.1) * 1.5) * calm + noise(angle * 9, 7) * 1.6 * (1 - mouth);
  }
  function ground(s, d, drift = wander(s, d)) {
    const inside = clamp(s, 0, count), p = pointAt(lands, inside, clamp(d, -WIDTH, WIDTH));
    const out = Math.max(0, d - WIDTH), deep = Math.max(0, -d - WIDTH);
    const mouth = ramp(Math.max(-s, s - count), 0, gap * 0.5), angle = turn(s);
    const r = RADIUS + p.bend * (1 - ramp(out, 0, 34)) + d + drift;
    const x = -r * Math.sin(angle), z = r * Math.cos(angle);
    let y = p.y - ramp(deep, 0, 7 + 7 * p.dry) * 3.6; // slides leave a fan of mud in the lake
    if (out > 0) y = lerp(y + out * 0.34 + noise(x * 0.12, z * 0.12) * Math.min(1.4, out * 0.3), country(x, z), ramp(out, 0, 44));
    if (mouth > 0) y = lerp(y, country(x, z), mouth);
    return { x, y, z, dry: p.dry * (1 - ramp(out, 0, 12)) * (1 - mouth), depth: p.depth * (1 - ramp(out, 0, 5)) * (1 - mouth), wild: Math.max(ramp(out, 0, 3), ramp(deep, 0, 0.8), mouth) };
  }

  const shared = {
    noiseMap: { value: props.noiseTexture() }, leafMap: { value: props.leafTexture() }, shadowMap: { value: null }, sunMatrix: { value: new THREE.Matrix4() },
    sunDir: { value: SUN }, time: { value: 0 }, cutY: { value: -999 },
  };
  function material(vertexShader, fragmentShader, uniforms = {}, options = {}) {
    return new THREE.ShaderMaterial({ vertexShader, fragmentShader, side: THREE.DoubleSide, uniforms: { ...shared, ...uniforms }, ...options });
  }
  function add(geometry, look, shadowLook, Kind = THREE.Mesh) {
    const mesh = new Kind(geometry, look);
    mesh.frustumCulled = false;
    mesh.userData = { look, shadowLook };
    mesh.renderOrder = look.fragmentShader === glsl.thingFragment ? 0 : 1; // trees first, so the ground they hide is never shaded
    scene.add(mesh);
    return mesh;
  }

  // Broken clips, and the edges their neighbours share with them, get many more rows than smooth ones.
  const plainRows = Math.max(3, Math.round(750 / count)), tornRows = Math.max(plainRows, 26), sideRows = 44;
  const rowAt = [], firstRow = [];
  for (let i = 0; i < sideRows; i++) rowAt.push(-gap * (1 - i / sideRows));
  for (let i = 0; i < count; i++) {
    firstRow.push(rowAt.length);
    const n = [i - 1, i, i + 1].some((k) => before[k]?.broken) ? tornRows : plainRows;
    for (let k = 0; k < n; k++) rowAt.push(i + k / n);
  }
  firstRow.push(rowAt.length); rowAt.push(count);
  for (let i = 1; i <= sideRows; i++) rowAt.push(count + gap * i / sideRows);
  const across = columns(), wide = across.length, long = rowAt.length;

  function grid(rows, cols) {
    const g = new THREE.BufferGeometry(), index = new Uint32Array((rows - 1) * (cols - 1) * 6);
    for (const [name, size] of [['position', 3], ['normal', 3], ['place', 2], ['soil', 4]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(rows * cols * size), size));
    let k = 0;
    for (let row = 0; row < rows - 1; row++) for (let col = 0; col < cols - 1; col++) {
      const v = row * cols + col;
      index.set([v, v + 1, v + cols, v + 1, v + cols + 1, v + cols], k); k += 6;
    }
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
  }
  function smoothNormals(g, rows, cols, from, to) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let row = from; row < to; row++) for (let col = 0; col < cols; col++) {
      const a = (Math.max(0, row - 1) * cols + col) * 3, b = (Math.min(rows - 1, row + 1) * cols + col) * 3;
      const c = (row * cols + Math.max(0, col - 1)) * 3, d = (row * cols + Math.min(cols - 1, col + 1)) * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[c], vy = p[d + 1] - p[c + 1], vz = p[d + 2] - p[c + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      const l = (Math.hypot(x, y, z) || 1) * (y < 0 ? -1 : 1), v = (row * cols + col) * 3;
      n[v] = x / l; n[v + 1] = y / l; n[v + 2] = z / l;
    }
  }

  const geometry = grid(long, wide), { position, normal, place: where, soil } = geometry.attributes;
  const drifts = new Float32Array(wide * long); // never changes, so it is worked out once
  rowAt.forEach((s, row) => across.forEach((d, col) => { drifts[row * wide + col] = wander(s, d); }));
  function shapeRows(from, to) {
    from = Math.max(from, 0); to = Math.min(to, long);
    for (let row = from; row < to; row++) {
      const s = rowAt[row], clip = lands[clamp(Math.floor(s), 0, count - 1)];
      for (let col = 0; col < wide; col++) {
        const v = row * wide + col, d = across[col], p = ground(s, d, drifts[v]);
        position.setXYZ(v, p.x, p.y, p.z);
        where.setXY(v, s, d);
        soil.setXYZW(v, clip.rows, p.dry, p.wild, p.depth);
      }
    }
    from = Math.max(from - 1, 0); to = Math.min(to + 1, long);
    smoothNormals(geometry, long, wide, from, to);
    for (const a of [position, normal, where, soil]) { // send only the changed rows to the graphics card
      a.addUpdateRange(from * wide * a.itemSize, (to - from) * wide * a.itemSize);
      a.needsUpdate = true;
    }
  }
  shapeRows(0, long);

  const landLook = material(glsl.landVertex, glsl.landFragment, { chosen: { value: -9 }, near: { value: 0 }, healing: { value: 0 } });
  const plainShadow = material(glsl.landVertex, glsl.solid);
  const mesh = add(geometry, landLook, plainShadow);

  // A ready-made height field, for the islands in the lake and for the mountains.
  function field(rows, cols, at) {
    const g = grid(rows, cols), { position: p, place, soil: kind } = g.attributes;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const v = i * cols + j; p.setXYZ(v, ...at(i / (rows - 1), j / (cols - 1))); place.setXY(v, -50, 90); kind.setXYZW(v, 0, 0, 1, 0); }
    smoothNormals(g, rows, cols, 0, rows);
    return add(g, landLook, plainShadow);
  }
  const ISLE = { x: 5, z: -6 };
  const isle = (x, z) => { // height of the village island
    const dx = x - ISLE.x, dz = z - ISLE.z, r = Math.hypot(dx, dz * 1.25) + noise(dx * 0.09 + 3, dz * 0.09) * 5;
    return LAKE - 2.6 + ramp(r, 25, 14) * 4.1 + ramp(r, 15, 2) * 1.8 + noise(x * 0.25, z * 0.25) * 0.25;
  };
  field(90, 40, (u, v) => { const a = u * 2 * Math.PI, r = v * 36, x = ISLE.x + Math.cos(a) * r, z = ISLE.z + Math.sin(a) * r; return [x, isle(x, z), z]; });
  const EDGE = RADIUS + WIDTH + SKIRT - 9;
  field(460, 104, (u, v) => { const a = u * 2 * Math.PI, r = EDGE * (1500 / EDGE) ** (v ** 1.15), x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, country(x, z) - 0.9 * (1 - ramp(r, EDGE, EDGE + 14)), z]; });

  // ---- Things standing on the ground ----

  const roll = props.dice(11), crowds = [];
  // items: { s, d } stand on the terraces and move with them; { x, y, z } stay put.
  function crowd(shape, items, { leafy = false, glowing = false, casts = true, mirrored = true } = {}) {
    const g = shape, at = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 4), 4);
    g.setAttribute('at', at); g.setAttribute('look', look); g.instanceCount = items.length;
    const flags = { leafy: { value: +leafy }, glowing: { value: +glowing } };
    const mesh_ = add(g, material(glsl.thingVertex, glsl.thingFragment, flags), casts && material(glsl.thingVertex, leafy ? glsl.cutout : glsl.solid));
    mesh_.userData.unmirrored = !mirrored;
    const set = (item, i) => {
      const p = item.s === undefined ? item : ground(item.s, item.d), size = item.size * (item.onlyDry ? ramp(p.dry, 0.35, 0.95) : item.notDry ? 1 - ramp(p.dry, 0.1, 0.6) : 1);
      at.setXYZW(i, p.x, p.y + (item.up ?? 0), p.z, size);
      look.setXYZW(i, item.turn, item.tint ?? roll(), item.sway ?? 1, (item.lean ?? 0) + (item.tips ?? 0) * (p.dry ?? 0));
    };
    items.forEach(set);
    crowds.push({ refresh(from, to) { let hit = false; items.forEach((item, i) => { if (item.s > from && item.s < to) { set(item, i); hit = true; } }); if (hit) at.needsUpdate = look.needsUpdate = true; } });
    return mesh_;
  }

  const hamlets = [[9, 0.8], [27, 0.4], [44.5, 0.9], [63, 0.6]].map(([s, x]) => [s / 75 * count, x]); // groups of houses along the top terrace
  const nearHamlet = (s) => Math.min(...hamlets.map(([h]) => Math.abs(h - s) / count * 75));
  const broad = [], tall = [], bushes = [], palms = [], distant = [];
  for (let i = 0; i < 9000 && broad.length + tall.length < 2300; i++) {
    const s = roll(-gap, count + gap), out = 2.5 + roll() ** 1.3 * (SKIRT - 4), p = ground(s, WIDTH + out);
    const thick = noise(p.x * 0.022, p.z * 0.022) + noise(p.x * 0.07, p.z * 0.07) * 0.5 + out * 0.03;
    if (p.y < LAKE + 1.6 || thick < roll(-0.35, 0.85) || (out < 12 && nearHamlet(s) < 2.6)) continue;
    (roll() < 0.68 ? broad : tall).push({ s, d: WIDTH + out, size: roll(0.65, 1.3), turn: roll(0, 6.283), lean: roll(-0.05, 0.05) });
  }
  for (let i = 0; i < 420; i++) { // hedges and lone trees on the terrace rims
    const s = roll(0, count), up = roll() < 0.6, n = Math.floor(roll(1, STEPS)), d = (up ? 1 : -1) * (ROAD + STEP * (n + (up ? 0.9 : 0.1)));
    if (noise(s * 0.45, n * 3.1 + (up ? 0 : 50)) < 0.12) continue;
    (roll() < 0.10 ? palms : bushes).push({ s, d, size: roll(0.35, 0.8), turn: roll(0, 6.283), notDry: true });
  }
  for (const item of palms) item.size = roll(0.7, 1.05);
  for (let i = 0; i < 260; i++) { const s = roll(0, count); bushes.push({ s, d: WIDTH + roll(0.3, 3), size: roll(0.5, 1.2), turn: roll(0, 6.283), notDry: true }); }
  for (let i = 0; i < 14000 && distant.length < 5200; i++) {
    const a = roll(0, 6.283), r = EDGE + 6 + roll() ** 1.6 * 330, x = Math.sin(a) * r, z = Math.cos(a) * r, y = country(x, z);
    if (y < LAKE + 1.2 || noise(x * 0.018, z * 0.018) + noise(x * 0.06, z * 0.06) * 0.6 < roll(-0.9, 0.35)) continue;
    distant.push({ x, y, z, size: roll(0.8, 1.6), turn: roll(0, 6.283) });
  }

  const straw = [], red = [], tin = [], homes = [];
  const kinds = [straw, straw, red, tin];
  const build = (item) => { homes.push(item); kinds[Math.floor(roll(0, 4))].push({ size: roll(0.85, 1.1), sway: 0, ...item }); };
  for (let i = 0; i < 900 && homes.length < 24; i++) {
    const a = roll(0, 6.283), r = Math.sqrt(roll()) * 15, x = ISLE.x + Math.cos(a) * r, z = ISLE.z + Math.sin(a) * r / 1.25, y = isle(x, z);
    if (y < LAKE + 0.9 || homes.some((h) => Math.hypot(h.x - x, h.z - z) < 5.4)) continue;
    build({ x, y, z, turn: roll(-0.5, 0.5) + (roll() < 0.4 ? 1.57 : 0) });
  }
  for (const [s, spread] of hamlets) for (let i = 0; i < 7; i++) {
    const item = { s: s + (i - 3) * 0.72 + roll(-0.15, 0.15), d: WIDTH + 1.5 + (i % 2) * 6 + roll(0, 2.5) * spread };
    build({ ...item, turn: -turn(item.s) + Math.PI + roll(-0.25, 0.25), notDry: true });
  }
  for (let i = 0; i < 260 && palms.length < 62; i++) {
    const x = ISLE.x + roll(-19, 19), z = ISLE.z + roll(-16, 16), y = isle(x, z);
    if (y > LAKE + 0.5 && !homes.some((h) => Math.hypot(h.x - x, h.z - z) < 2.9)) (roll() < 0.42 ? palms : roll() < 0.5 ? broad : bushes).push({ x, y, z, size: roll(0.6, 1), turn: roll(0, 6.283) });
  }
  for (const [s] of hamlets) for (let i = 0; i < 5; i++) palms.push({ s: s + roll(-3, 3), d: WIDTH + roll(-0.4, 9), size: roll(0.8, 1.15), turn: roll(0, 6.283), notDry: true });

  const half = (list, k) => list.filter((_, i) => i % 2 === k);
  crowd(props.tree({ seed: 3, high: 7.4, wide: 3.5, clumps: 7, cards: 54, size: 1.2 }), half(broad, 0), { leafy: true, mirrored: false });
  crowd(props.tree({ seed: 14, high: 6.6, wide: 3.9, clumps: 6, cards: 50, size: 1.3 }), half(broad, 1), { leafy: true, mirrored: false });
  crowd(props.tree({ seed: 8, high: 9.6, wide: 2.3, clumps: 7, cards: 50, size: 1.02 }), tall, { leafy: true, mirrored: false });
  crowd(props.tree({ seed: 5, high: 2.7, wide: 1.7, clumps: 5, cards: 26, size: 0.74 }), bushes, { leafy: true, mirrored: false });
  crowd(props.tree({ seed: 31, high: 7.5, wide: 3.6, clumps: 4, cards: 16, size: 1.55 }), distant, { leafy: true, casts: false, mirrored: false });
  crowd(props.palm(4), half(palms, 0), { leafy: true });
  crowd(props.palm(9), half(palms, 1), { leafy: true });
  crowd(props.thatched(), straw, { glowing: true });
  crowd(props.tinRoofed([0.46, 0.115, 0.07], [0.52, 0.45, 0.35]), red, { glowing: true });
  crowd(props.tinRoofed([0.46, 0.48, 0.50], [0.32, 0.39, 0.37]), tin, { glowing: true });
  crowd(props.boat(), [[31, 7, 0.5], [30.5, 9.6, 0.72], [-27, -16, 2.2], [-14, 34, 1.2]].map(([x, z, a]) => ({ x, y: LAKE, z, size: 1, turn: a, sway: 0 })), {});

  const rocks = [];
  before.forEach((land, i) => { if (land.broken) for (let k = 0; k < 190; k++) { const f = roll(), d = roll(-WIDTH - 3, WIDTH), w = 0.45 - 0.4 * d / WIDTH; rocks.push({ s: i + 0.5 + roll(-w, w), d, size: 0.05 + f ** 8 * 0.5 + f * 0.13, turn: roll(0, 6.283), up: 0.05, onlyDry: true, sway: 0 }); } });
  if (rocks.length) crowd(props.boulder(2), rocks);

  // Power poles along the road. A broken clip tips its pole and drops the wire.
  const poles = [];
  for (let s = 0.5; s < count; s += Math.max(1, count / 38)) poles.push({ s, d: ROAD + 0.75, size: 1, sway: 0, tips: 0.32, turn: Math.PI / 2 - turn(s) });
  crowd(props.pole(), poles);
  const SAGS = 10, wires = new THREE.BufferGeometry(), wireAt = new THREE.BufferAttribute(new Float32Array(Math.max(1, poles.length - 1) * 2 * SAGS * 6), 3);
  wires.setAttribute('position', wireAt);
  add(wires, material(glsl.wireVertex, glsl.wireFragment), null, THREE.LineSegments);
  function hangWires() {
    const tops = poles.map((pole) => {
      const p = ground(pole.s, pole.d), a = turn(pole.s), tip = pole.tips * p.dry * 6.2;
      return [-0.65, 0.65].map((o) => new THREE.Vector3(p.x + tip - Math.sin(a) * o, p.y + 6.25, p.z + Math.cos(a) * o));
    });
    let v = 0;
    for (let i = 0; i + 1 < poles.length; i++) {
      let harm = 0;
      for (let s = Math.floor(poles[i].s); s <= Math.floor(poles[i + 1].s); s++) harm = Math.max(harm, lands[s].broken);
      for (const k of [0, 1]) for (let j = 0; j < SAGS; j++) for (const t of [j / SAGS, (j + 1) / SAGS]) {
        const p = tops[i][k].clone().lerp(tops[i + 1][k], t), cut = j < SAGS / 2, own = cut ? t : 1 - t; // a snapped wire hangs from its own pole
        p.y -= 3 * t * (1 - t);
        p.lerp(tops[cut ? i : i + 1][k].clone().lerp(tops[cut ? i + 1 : i][k], own * 0.09).setY(tops[cut ? i : i + 1][k].y - own * 8.5), ramp(harm, 0.2, 0.8));
        wireAt.setXYZ(v++, p.x, p.y, p.z);
      }
    }
    wireAt.needsUpdate = true;
  }
  hangWires();

  // Rice blades, one small batch per clip, so only the clips near the camera are drawn.
  const tuft = props.riceTuft(), riceLook = material(glsl.riceVertex, glsl.riceFragment, { reach: { value: 78 } });
  const rice = before.map((_, i) => {
    const mesh_ = add(new THREE.BufferGeometry(), riceLook, null);
    mesh_.visible = false; mesh_.userData.unmirrored = true;
    return { mesh: mesh_, clip: i, stale: true };
  });
  function plant(batch) {
    const at = [], look = [], i = batch.clip, rows = lands[i].rows, any = props.dice(i + 100);
    const put = (s, d, size, kind) => {
      const p = ground(s, d), alive = 1 - ramp(p.dry, 0.04, 0.4);
      if (alive > 0.02) { at.push(p.x, p.y - 0.03, p.z, size * alive); look.push(any(0, 6.283), any(), kind, 0); }
    };
    for (let n = 0; n < STEPS; n++) for (const up of [1, 0]) {
      const lane = n + up * 20, span = 4 + Math.floor(hash(lane, 5) * 6), shift = Math.floor(hash(lane, 9) * 7);
      const age = hash(Math.floor((i + 0.5 + shift) / span) + 3.1, lane + 3.1), from = ROAD + STEP * (n + (up ? 0.12 : 0.25)), to = ROAD + STEP * (n + (up ? 0.76 : 0.89));
      const size = age < 0.42 ? 0.34 : age < 0.72 ? 0.56 : 0.86, first = (i + shift) % span === 0, final = (i + 1 + shift) % span === 0;
      for (let bed = Math.ceil(from / 0.52 - 0.5); (bed + 0.5) * 0.52 < to; bed++) for (let k = 0; k < rows; k++) {
        const f = (k + 0.5) / rows + any(-0.012, 0.012);
        if ((first && f < 0.08) || (final && f > 0.92) || any() < 0.03) continue;
        put(i + f, (up ? 1 : -1) * ((bed + 0.5) * 0.52 + any(-0.06, 0.06)), size * any(0.82, 1.15), age < 0.42 ? 0 : 1);
      }
    }
    batch.crop = at.length / 4;
    for (let n = 0; n < STEPS; n++) for (const up of [1, 0]) for (let k = 0; k < 130; k++) put(i + any(), (up ? 1 : -1) * (ROAD + STEP * (n + (up ? any(0.77, 1.08) : any(-0.08, 0.22)))), any(0.22, 0.62), 2);
    for (let k = 0; k < 60; k++) put(i + any(), (k % 2 ? 1 : -1) * any(ROAD - 0.3, ROAD + 0.35), any(0.12, 0.42), 2);
    batch.mesh.geometry.dispose();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', tuft.attributes.position); g.setAttribute('normal', tuft.attributes.normal); g.setIndex(tuft.index);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(look), 4));
    batch.all = g.instanceCount = at.length / 4;
    batch.mesh.geometry = g;
    batch.stale = false;
  }
  let planted = 0; // while the land is healing, at most one batch is replanted per frame
  function showRice(healing) {
    let spare = healing ? 1 : 99; planted++;
    for (let k = 0; k < rice.length; k++) {
      const batch = rice[(k + planted * 7) % rice.length];
      const p = ground(batch.clip + 0.5, 0);
      const away = camera.position.distanceTo(p);
      batch.mesh.visible = away < 100;
      if (batch.mesh.visible && batch.stale && (spare-- > 0 || !batch.all)) plant(batch);
      if (batch.mesh.visible) batch.mesh.geometry.instanceCount = away < 52 ? batch.all : batch.crop; // bank grass only close by
    }
  }

  // ---- The lake, and the picture of the valley it mirrors ----

  const pixels = (w, h, options) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...options });
  const mirror = pixels(2, 2), openness = new THREE.WebGLRenderTarget(2, 2), bloomA = [pixels(2, 2), pixels(2, 2)], bloomB = [pixels(2, 2), pixels(2, 2)];
  const aired = pixels(2, 2), kept = [pixels(2, 2), pixels(2, 2)];
  const main = pixels(2, 2, { depthTexture: new THREE.DepthTexture(2, 2, THREE.UnsignedIntType) });
  const screen = { value: new THREE.Vector2() };
  const lake = add(new THREE.CircleGeometry(700, 64).rotateX(-Math.PI / 2).translate(0, LAKE, 0), material(glsl.lakeVertex, glsl.lakeFragment, { mirrorMap: { value: mirror.texture }, screen }), null);

  // ---- Shadows: the valley seen from the sun ----

  const SHADOW = 4096, sunView = new THREE.OrthographicCamera(-178, 178, 118, -118, 1, 700);
  sunView.position.copy(SUN).multiplyScalar(340); sunView.lookAt(0, 0, 0); sunView.updateMatrixWorld();
  const shadowTarget = new THREE.WebGLRenderTarget(SHADOW, SHADOW, { depthTexture: new THREE.DepthTexture(SHADOW, SHADOW, THREE.UnsignedIntType) });
  shadowTarget.depthTexture.compareFunction = THREE.LessEqualCompare;
  shadowTarget.depthTexture.minFilter = shadowTarget.depthTexture.magFilter = THREE.LinearFilter;
  shared.sunMatrix.value.multiplyMatrices(sunView.projectionMatrix, sunView.matrixWorldInverse);
  function castShadows() {
    const shown = scene.children.map((o) => o.visible);
    shared.shadowMap.value = null;
    for (const o of scene.children) { o.visible = Boolean(o.userData.shadowLook); if (o.visible) o.material = o.userData.shadowLook; }
    renderer.setRenderTarget(shadowTarget); renderer.clear(); renderer.render(scene, sunView);
    scene.children.forEach((o, i) => { o.visible = shown[i]; o.material = o.userData.look; });
    shared.shadowMap.value = shadowTarget.depthTexture;
  }

  // ---- Finishing passes ----

  const page = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  page.frustumCulled = false;
  const flat = new THREE.Camera(), pass = { depthTest: false, depthWrite: false };
  const blur = new THREE.ShaderMaterial({ vertexShader: glsl.screenVertex, fragmentShader: glsl.blurFragment, uniforms: { map: { value: null }, stride: { value: new THREE.Vector2() }, cut: { value: 0 } }, ...pass });
  const air = material(glsl.screenVertex, glsl.airFragment, {
    colourMap: { value: main.texture }, depthMap: { value: main.depthTexture }, openMap: { value: openness.texture },
    unproject: { value: new THREE.Matrix4() }, projectionNow: { value: camera.projectionMatrix }, eyeAt: { value: camera.position }, screen, thick: { value: 1 }, tick: { value: 0 },
  }, pass);
  const only = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: glsl.screenVertex, fragmentShader, uniforms, ...pass });
  const steady = only(glsl.steadyFragment, { depthMap: air.uniforms.depthMap, screen, unproject: { value: new THREE.Matrix4() }, freshMap: { value: aired.texture }, pastMap: { value: null }, pastView: { value: new THREE.Matrix4() }, trust: { value: 0 } });
  const finish = only(glsl.finishFragment, { colourMap: { value: null }, bloomA: { value: bloomA[1].texture }, bloomB: { value: bloomB[1].texture }, screen });
  const open = only(glsl.openFragment, air.uniforms);
  function paint(look, target) { page.material = look; renderer.setRenderTarget(target); renderer.render(page, flat); }
  function smear(from, to, x, y, cut) { blur.uniforms.map.value = from.texture; blur.uniforms.stride.value.set(x / to.width, y / to.height); blur.uniforms.cut.value = cut; paint(blur, to); }

  let tick = 0, fresh = true; // fresh: there is no earlier frame to blend with
  const halton = (i, base) => { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; };
  const sight = new THREE.Matrix4();
  const flip = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * LAKE, 0, 0, 1, 0, 0, 0, 0, 1);
  function render() {
    camera.updateProjectionMatrix();
    const straight = sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).clone();
    tick = (tick + 1) % 1024; air.uniforms.tick.value = tick % 8;
    camera.projectionMatrix.elements[8] += (halton(tick % 16 + 1, 2) - 0.5) * 2 / main.width;
    camera.projectionMatrix.elements[9] += (halton(tick % 16 + 1, 3) - 0.5) * 2 / main.height;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    lake.visible = false;
    mirrored.matrixWorld.multiplyMatrices(flip, camera.matrixWorld);
    mirrored.matrixWorldInverse.copy(mirrored.matrixWorld).invert();
    mirrored.projectionMatrix.copy(camera.projectionMatrix); mirrored.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrored.matrixWorldAutoUpdate = false;
    const skipped = scene.children.filter((o) => o.visible && o.userData.unmirrored);
    for (const o of skipped) o.visible = false;
    shared.cutY.value = LAKE;
    renderer.setRenderTarget(mirror); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, mirrored);
    shared.cutY.value = -999;
    for (const o of skipped) o.visible = true;
    lake.visible = true;
    renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    air.uniforms.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    paint(open, openness);
    paint(air, aired);
    const [from, to] = tick % 2 ? kept : [kept[1], kept[0]];
    steady.uniforms.pastMap.value = from.texture; steady.uniforms.trust.value = fresh ? 0 : 0.92;
    steady.uniforms.unproject.value.copy(straight).invert(); // without the shift, or still things would tremble
    paint(steady, to);
    steady.uniforms.pastView.value.copy(straight); fresh = false;
    smear(to, bloomA[0], 1, 0, 1.6); smear(bloomA[0], bloomA[1], 0, 1, 0);
    smear(bloomA[1], bloomB[0], 1.3, 0, 0); smear(bloomB[0], bloomB[1], 0, 1.3, 0);
    finish.uniforms.colourMap.value = to.texture;
    paint(finish, null);
  }

  // ---- Camera and movement ----

  let target = null; // where the camera is going, in clips; null is the whole valley
  let at = 0, swing = 0, flying = false, wantHealed = false, wait = before.map(() => 0);
  let inset = { top: 0, left: 0, right: 0, bottom: 0 }, size = { w: 1, h: 1 };
  let snap = true, frame = 0, last = 0, shadowAge = 99, sharp = 1, slow = 0, drawn = 0, moving = true, still = 0, mending = false;
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), eyeGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3();
  const spot = (s, d = 0) => { const p = ground(s, d); return new THREE.Vector3(p.x, p.y, p.z); };

  function aim() {
    if (target === null) {
      const { w, h } = size, halfTan = Math.tan(FOV * Math.PI / 360), free = Math.max(120, h - inset.top - inset.bottom), room = w - inset.left - inset.right;
      const away = Math.max(108 / (halfTan * room / h), 74 / (halfTan * free / h)) + 34, tilt = 0.345;
      const a = TURNED + swing;
      eyeGoal.set(Math.sin(a) * Math.cos(tilt), Math.sin(tilt), Math.cos(a) * Math.cos(tilt)).multiplyScalar(away);
      lookGoal.set(0, 45, -4);
      return;
    }
    const metres = count / (ARC * RADIUS), mid = at + 0.5, back = 27 * metres;
    let top = -99;
    for (let s = mid - back; s <= mid + 1; s += 0.5) top = Math.max(top, ground(clamp(s, 0, count), 0).y);
    const here = spot(mid), ahead = spot(Math.min(mid + 16 * metres, count + gap * 0.3));
    lookGoal.copy(ahead).lerp(here, 0.35); lookGoal.y = here.y * 0.6 + ahead.y * 0.2 + 4.6;
    const behind = turn(mid - back), r = RADIUS - 3;
    eyeGoal.set(-r * Math.sin(behind), top + 7.4, r * Math.cos(behind)).sub(lookGoal).applyAxisAngle(camera.up, swing).add(lookGoal);
  }

  function heal(dt) {
    let busy = false, changed = false;
    for (let i = 0; i < count; i++) {
      const goal = wantHealed ? 1 : 0;
      if (healed[i] === goal) continue;
      busy = true;
      if ((wait[i] -= dt) > 0) continue;
      healed[i] = reduced ? goal : clamp(healed[i] + Math.sign(goal - healed[i]) * dt / 1.9, 0, 1);
      lands[i] = blend(before[i], after[i], healed[i] * healed[i] * (3 - 2 * healed[i]));
      if (!before[i].broken && before[i].lift === after[i].lift && before[i].rows === after[i].rows && before[i].bend === after[i].bend) continue;
      shapeRows(firstRow[Math.max(0, i - 1)], firstRow[Math.min(count, i + 2)] + 1);
      for (const c of crowds) c.refresh(i - 1, i + 2);
      for (const j of [i - 1, i, i + 1]) if (rice[j]) rice[j].stale = true;
      changed = true;
    }
    if (changed) { hangWires(); shadowAge++; }
    return busy;
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (!moving && now - drawn < 31) return; // water and leaves alone need only half the frames
    const dt = clamp((now - last) / 1000, 0, 0.05);
    if (moving && !mending && now - drawn < 200) judge(now - drawn); // a repair is slow for the processor, and fewer pixels would not help
    last = drawn = now;
    if (!reduced) shared.time.value += dt;
    const healing = mending = heal(dt);
    landLook.uniforms.healing.value = healing ? 1 : 0;
    if (flying) {
      const near = lands[Math.min(count - 1, Math.floor(at + 1.2))].broken || lands[Math.floor(at)].broken;
      target = Math.min(count - 1, target + dt * (near ? 0.8 : 2)); // slow down where there is something to see
      at = target;
      onTravel(Math.round(at), at >= count - 1);
    } else if (target !== null) at = snap || Math.abs(target - at) > 12 ? target : at + (target - at) * (1 - Math.exp(-dt * 5));
    aim();
    const ease = snap ? 1 : 1 - Math.exp(-dt * 2.8);
    eye.lerp(eyeGoal, ease); look.lerp(lookGoal, ease);
    const close = target === null ? 0 : 1;
    landLook.uniforms.near.value += (close - landLook.uniforms.near.value) * ease;
    air.uniforms.thick.value += ((close ? 1.5 : 1) - air.uniforms.thick.value) * ease;
    snap = false;
    camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld();
    showRice(healing);
    if (shadowAge > 5 || (shadowAge && !healing)) { castShadows(); shadowAge = 0; }
    moving = healing || flying || Boolean(grab) || eye.distanceTo(eyeGoal) > 0.03 || look.distanceTo(lookGoal) > 0.03;
    render();
    onFrame();
    if (moving) still = 0;
    else if (reduced && ++still > 24) { cancelAnimationFrame(frame); frame = 0; } // no idle motion for people who asked for none
  }
  function judge(ms) { // on a slow graphics card, draw fewer pixels
    slow = slow * 0.95 + ms * 0.05;
    if (slow > 23 && sharp > 0.6) { sharp *= 0.88; slow = 14; fit(); }
  }
  function wake() { moving = true; if (!frame) { last = drawn = performance.now(); frame = requestAnimationFrame(draw); } }

  function fit() {
    const ratio = Math.min(devicePixelRatio, 1.35) * sharp;
    renderer.setPixelRatio(ratio); renderer.setSize(size.w, size.h, false);
    const w = Math.max(2, Math.round(size.w * ratio)), h = Math.max(2, Math.round(size.h * ratio));
    for (const t of [main, aired, ...kept]) t.setSize(w, h);
    fresh = true; mirror.setSize(w >> 1, h >> 1); openness.setSize(w >> 1, h >> 1);
    for (const t of bloomA) t.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    for (const t of bloomB) t.setSize(Math.max(1, w >> 4), Math.max(1, h >> 4));
    screen.value.set(w, h);
  }

  const pointer = new THREE.Vector2(), ray = new THREE.Raycaster();
  let grab = null;
  canvas.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, y: e.clientY, swing, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!grab) return;
    grab.moved ||= Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 6;
    if (grab.moved) { swing = clamp(grab.swing - (e.clientX - grab.x) * 0.004, target === null ? -0.9 : -1.2, target === null ? 1.4 : 1.2); wake(); }
  });
  canvas.addEventListener('pointercancel', () => { grab = null; });
  canvas.addEventListener('pointerup', (e) => {
    const click = grab && !grab.moved;
    grab = null;
    if (!click) return;
    pointer.set((e.clientX / size.w) * 2 - 1, 1 - (e.clientY / size.h) * 2);
    ray.setFromCamera(pointer, camera);
    const [hit] = ray.intersectObject(mesh);
    if (!hit) return;
    const s = where.getX(hit.face.a), d = where.getY(hit.face.a);
    if (s >= 0 && s <= count && d < WIDTH + 4) onPick(Math.min(count - 1, Math.floor(s + 0.001)));
  });

  return {
    resize(w, h, edges) {
      const same = size.w === w && size.h === h;
      size = { w, h }; inset = edges;
      if (!same) fit();
      camera.aspect = w / h;
      camera.setViewOffset(w, h, (inset.right - inset.left) / 2, (inset.bottom - inset.top) / 2, w, h);
      wake();
    },
    goTo(clip) {
      if ((clip === null) !== (target === null)) swing = 0;
      if (target === null && clip !== null) at = clip;
      target = clip; flying = false; snap ||= reduced;
      landLook.uniforms.chosen.value = clip ?? -9;
      wake();
    },
    fly(from) { target = at = from; swing = 0; flying = true; landLook.uniforms.chosen.value = -9; wake(); },
    stop() { flying = false; },
    setRepaired(on, from) {
      wantHealed = on;
      let order = 0;
      wait = before.map(() => 0);
      for (const i of before.map((_, k) => k).filter((k) => before[k].broken).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))) wait[i] = 0.3 + 0.8 * order++;
      wake();
    },
    broken: (clip) => lands[clip].broken > 0.3,
    // Screen position above a clip, or null when it is behind the camera.
    project(clip) {
      const p = spot(clip + 0.5, 0);
      p.y += target === null ? 7 : 5;
      p.project(camera);
      return p.z < 1 && Math.abs(p.x) < 1 ? { x: (p.x + 1) / 2 * size.w, y: (1 - p.y) / 2 * size.h } : null;
    },
  };
}
