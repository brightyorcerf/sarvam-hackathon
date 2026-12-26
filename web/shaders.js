import { LAKE, ROAD, STEP, STEPS } from './shape.js';

// Colours are linear light, not screen colours; `composite` turns them into screen colours at the very end.
const common = `
precision highp sampler2DShadow;
uniform sampler2D noiseMap; uniform sampler2DShadow shadowMap; uniform mat4 sunMatrix; uniform vec3 sunDir; uniform float time, cutY;
const vec3 DAWN = vec3(.656, .062, -.752); // where the sun is painted: lower than the light, so it can be in the picture
const vec3 SUN = vec3(5.2, 3.15, 1.65);
float ramp(float a, float b, float v) { v = clamp((v - a) / (b - a), 0., 1.); return v * v * (3. - 2. * v); } // may run downhill, unlike smoothstep
vec4 rough(vec2 p) { return texture2D(noiseMap, p * .5); }
vec4 soft(vec2 p, float blur) { return textureLod(noiseMap, p * .5, blur); }
vec3 sky(vec3 d) {
  float up = max(d.y, 0.), near = max(dot(d, DAWN), 0.);
  vec3 low = mix(vec3(.60, .50, .58), vec3(1.55, .66, .26), pow(near * .5 + .5, 4.));
  vec3 c = mix(low, vec3(.15, .25, .43), pow(1. - exp(-up * 5.0), .8));
  c += vec3(1.5, .66, .22) * pow(near, 14.) * .75 + vec3(2.8, 1.7, .75) * pow(near, 120.) + vec3(9., 6.5, 3.6) * ramp(.99930, .99965, near);
  vec2 p = d.xz / (up + .16);
  float a = soft(p * .042 + time * .00035, 1.).r, b = soft(p * vec2(.19, .11) - time * .0005, 0.).g;
  float band = soft(vec2(atan(d.x, -d.z) * .55, d.y * 3.2) + 3.7, 0.).r * .7 + soft(vec2(atan(d.x, -d.z) * 1.7, d.y * 9.) - time * .0004, 0.).g * .35; // long flat clouds near the horizon
  float cloud = max(ramp(.50, .80, a * .74 + b * .34) * ramp(.10, .26, d.y), ramp(.50, .72, band) * ramp(.0, .05, d.y) * ramp(.34, .16, d.y) * .8);
  vec3 lit = mix(vec3(.42, .36, .50), vec3(2.2, 1.02, .52), pow(near * .5 + .5, 4.)) * (1.15 - a * .5);
  return mix(c, lit, cloud * .85);
}
vec3 low(vec3 d) { return normalize(vec3(d.x, d.y * .42, d.z)); } // water shows the bright low sky, as rippled water does
float shadow(vec3 p, vec3 n) {
  vec4 q = sunMatrix * vec4(p + n * .16, 1.);
  vec3 c = q.xyz * .5 + .5;
  if (any(lessThan(c, vec3(0.))) || any(greaterThan(c, vec3(1.)))) return 1.;
  float sum = 0.;
  for (int i = 0; i < 4; i++) sum += texture(shadowMap, vec3(c.xy + (vec2(i & 1, i >> 1) - .5) * .00036, c.z - .0004));
  return sum * .25;
}
vec3 ambient(vec3 n) { return mix(vec3(.13, .115, .09), vec3(.38, .47, .68), n.y * .5 + .5) + vec3(.34, .17, .08) * max(dot(n, vec3(sunDir.x, 0., sunDir.z)), 0.); }
vec3 lit(vec3 albedo, vec3 n, float shade, float open) { return albedo * (SUN * max(dot(n, sunDir), 0.) * shade + ambient(n) * open); }
`;

export const landVertex = `
attribute vec2 place; attribute vec4 soil;
varying vec3 vPos, vN; varying vec2 vPlace; varying vec4 vSoil;
void main() { vPos = position; vN = normal; vPlace = place; vSoil = soil; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

export const landFragment = `${common}
uniform float chosen, near, healing;
varying vec3 vPos, vN; varying vec2 vPlace; varying vec4 vSoil;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 91.7); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 71.3)); }
vec2 cells(vec2 p) { // distance to the nearest crack in dried mud, and a random number for the tile
  vec2 g = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec2 c = vec2(x, y), h = hash2(g + c); float d = length(c + h - f);
    if (d < a) { b = a; a = d; id = h.x; } else b = min(b, d);
  }
  return vec2(b - a, id);
}
vec4 crown(vec2 p) { // forest from afar: which way the nearest treetop leans (xy), its random number, and how deep between trees
  vec2 g = floor(p), f = fract(p), to = vec2(0.); float a = 9., b = 9., id = 0.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec2 c = vec2(x, y), h = hash2(g + c); float d = length(c + h - f);
    if (d < a) { b = a; a = d; id = h.x; to = f - c - h; } else b = min(b, d);
  }
  return vec4(to, id, b - a);
}
void main() {
  if (vPos.y < cutY) discard;
  float s = vPlace.x, d = vPlace.y, dry = vSoil.y, wild = vSoil.z, depth = vSoil.w;
  vec3 n = normalize(vN), eye = cameraPosition - vPos; float dist = length(eye); eye /= dist;
  vec4 big = rough(vPos.xz * .011), mid = rough(vPos.xz * .06 + vPos.y * .05), fine = rough(vPos.xz * .37 + vPos.y * .31);
  vec2 face = vec2(length(vPos.xz) * atan(vPos.x, vPos.z), vPos.y * 1.3 + d * .6);
  vec4 blade = rough(face * vec2(.62, .20)), grit = rough(vPos.xz * 1.35);
  float wall = ramp(.92, .6, n.y);
  fine = mix(fine, rough(face * .33), wall); grit = mix(grit, rough(face * vec2(1.1, 1.6)), wall);
  vec2 on = wall > .5 ? face : vPos.xz; vec4 speck = (rough(on * 3.1) + rough(vec2(on.x * .62 - on.y * .79, on.x * .79 + on.y * .62) * 4.7) - 1.) * .8 + .5; float close = ramp(48., 14., dist); // finest grain, only where it can be seen
  float shade = shadow(vPos, n);

  float t = (abs(d) - ${ROAD.toFixed(2)}) / ${STEP.toFixed(2)}, level = clamp(floor(t), 0., ${(STEPS - 1).toFixed(1)}), f = t - level, soft = fwidth(t) + .012;
  float up = step(0., d), along = fract(s), blur = fwidth(s);
  float bankAt = up > .5 ? .79 : .21; // where the field meets the bank behind it (above the road) or in front (below)
  float field = up > .5 ? ramp(level > .5 ? .085 : .06, (level > .5 ? .085 : .06) + soft, f) * (1. - ramp(bankAt - soft, bankAt, f))
                        : ramp(bankAt, bankAt + soft, f) * (1. - ramp(.915 - soft, .915, f));
  field *= step(0., t) * (1. - step(${STEPS.toFixed(1)}, t)) * (1. - ramp(.02, .3, wild));

  float inField = field;
  vec3 colour = vec3(0.);
  if (wild < .97) {
  // Paddies: each terrace is divided into plots of a few clips, planted at different times.
  float lane = level + up * 20., span = 4. + floor(hash(vec2(lane, 5.)) * 6.), plotAt = (s + floor(hash(vec2(lane, 9.)) * 7.)) / span;
  vec2 plot = vec2(floor(plotAt), lane);
  float edge = min(fract(plotAt), 1. - fract(plotAt)) * span; // distance to the plot's end, in clips
  float divider = (1. - ramp(.045 + blur * .5, .075 + blur, edge + (mid.r - .5) * .05)) * field;
  float age = hash(plot + 3.1);
  float grown = age < .42 ? .10 + age * .3 : age < .72 ? .55 : .96; // seedlings in open water, half grown, full
  vec3 young = vec3(.20, .30, .045), ripe = mix(vec3(.105, .19, .028), vec3(.27, .30, .05), hash(plot + 8.8));

  // Rows: as many across a clip as it has characters per second.
  vec2 bed = vec2(along * vSoil.x, d / .52);
  float far = clamp(fwidth(bed.x) * 1.8 - .25, 0., 1.);
  float tuft = ramp(.42, .16, length(fract(bed) - .5 + (mid.rg - .5) * .3));
  float steep = 1. - max(eye.y, 0.); // plants hide more of the water at a low angle
  float cover = clamp(mix(tuft, .42, max(far, near * .5)) * mix(.35, 1.5, grown) + grown * .55 * steep + (grown > .9 ? .55 : 0.) + (fine.g - .5) * .3 * grown, 0., 1.);
  cover *= 1. - near * ramp(64., 40., dist) * (grown > .9 ? .35 : .85); // real blades stand here instead

  vec2 slosh = (rough(vPos.xz * .09 + time * vec2(.006, .004)).rg + rough(vPos.xz * .23 - time * vec2(.009, -.005)).gr - 1.) * .035;
  slosh += (grit.rg - .5) * .03 * close;
  vec3 wn = normalize(vec3(slosh.x, 1., slosh.y)), mirror = reflect(-eye, wn); mirror.y = abs(mirror.y);
  float fresnel = .20 + .80 * pow(1. - max(dot(wn, eye), 0.), 1.7);
  vec3 mud = mix(vec3(.060, .046, .032), vec3(.10, .076, .05), mid.g) * (.75 + .5 * fine.r);
  vec3 glare = field > .01 ? sky(low(mirror)) * mix(.70, 1., shade) : vec3(0.);
  // The bank behind the field is seen in the water near it.
  float inBank = up > .5 ? ramp(.45, .79, f) : ramp(.55, .21, f);
  glare = mix(glare, vec3(.035, .05, .02), inBank * .55 * (1. - fresnel * .5));
  vec3 water = lit(mud, vec3(0., 1., 0.), shade, 1.) * (1. - fresnel) + glare * fresnel;
  vec3 leaf = mix(young, ripe, ramp(.5, .95, grown)) * (.72 + .55 * mid.r) * (.8 + .4 * fine.g);
  vec3 ln = normalize(n + vec3(fine.r - .5, 0., fine.g - .5) * .9);
  float glow = pow(max(dot(-eye, sunDir), 0.), 2.) * .55 + .28; // sunlight through the leaves
  vec3 crop = lit(leaf, ln, shade, .75) + leaf * SUN * vec3(.9, 1., .35) * glow * shade;
  vec3 fields = mix(water, crop, cover);

  // Banks and rims: rough grass, darker and damp at the bottom, trodden along the top.
  vec3 bn = normalize(n + vec3(fine.r - .5, (mid.b - .5) * .5, fine.g - .5) * 1.1 + vec3(blade.b - .5, .0, blade.a - .5) * .9 + (speck.gbr - .5) * .8 * close);
  vec3 grass = mix(vec3(.034, .062, .017), vec3(.088, .135, .034), mid.r * .5 + blade.r * .7) * (.62 + .76 * blade.g) * (1. + (speck.r - .5) * 1.1 * close);
  grass = mix(grass, vec3(.17, .125, .065), ramp(.50, .72, mid.g * .6 + fine.b * .45)); // bare soil shows through
  float low = up > .5 ? ramp(.10, 0., abs(f - .80)) : ramp(.10, 0., abs(f - .19));
  vec3 bank = lit(grass * (1. - .55 * low), bn, shade, 1. - .35 * low) + grass * SUN * glow * .45 * shade;
  float rim = up > .5 ? step(.5, level) * ramp(.09, .05, f) : ramp(.91, .95, f);
  bank += lit(vec3(.16, .115, .06), bn, shade, 1.) * rim * .35;
  colour = mix(bank, fields, field * (1. - divider));

  // The road: packed earth, two wheel ruts, grass in the middle and at the ragged edges.
  float x = abs(d) + (mid.r - .5) * .5, ruts = ramp(.42, .12, abs(abs(d) - .85));
  float over = (1. - near) * .75; // from above the road is drawn a little wider and paler
  float road = (1. - ramp(${(ROAD - 0.35).toFixed(2)}, ${(ROAD + 0.05).toFixed(2)}, x - over)) * (1. - ramp(.02, .5, wild));
  vec3 dust = mix(vec3(.36, .27, .175), vec3(.47, .365, .245), fine.r * .2 + mid.g * .25 + grit.b * .3 + .12) * (1. + (speck.g - .5) * .9 * close + (grit.r - .5) * .25) * mix(1., .60, ruts * (.6 + mid.g * .4) * near) * (1. + over * .75);
  float middle = ramp(.34, .1, abs(d) + (fine.g - .5) * .5) * ramp(.25, .5, mid.b + .12) * near;
  colour = mix(colour, mix(lit(dust, normalize(n + vec3(fine.r - .5 + (grit.r - .5) * 1.2, 0., fine.g - .5 + (grit.g - .5) * 1.2) * .4 + vec3(speck.r - .5, 0., speck.b - .5) * .7 * close), shade, 1.), bank * 1.15, middle * .8), road);

  }

  // Wild ground: under and beyond the forest.
  if (wild > .02) {
    vec3 floor_ = mix(vec3(.040, .058, .018), vec3(.105, .12, .036), mid.r * .8 + fine.g * .35);
    float high = ramp(150., 196., length(vPos.xz) + (big.g - .5) * 30.);
    vec3 hill = high < .99 ? lit(floor_, normalize(n + vec3(fine.r - .5, 0., fine.g - .5) * .7), shade, 1.) : vec3(0.);
    if (high > .01) {
      vec2 bent = vPos.xz + (rough(vPos.xz * .05).rg - .5) * 7.;
      vec4 top = crown(bent * .155), low_ = crown(bent * .062 + 9.);
      float vague = ramp(.25, 1.3, fwidth(bent.x) * .155 + fwidth(bent.y) * .155); // too far to see single trees
      vec3 cn = normalize(n + vec3(top.x, 0., top.y) * 1.7 * (1. - vague) + vec3(low_.x, 0., low_.y) * .55 + vec3(fine.r - .5, 0., fine.g - .5) * .5);
      vec3 canopy = mix(vec3(.018, .042, .015), vec3(.058, .090, .024), mix(top.z, low_.z, .3 + .7 * vague) * .7 + mid.r * .3);
      canopy *= mix(ramp(.0, .42, top.w) * .75 + .25, .72, vague) * (.75 + .5 * fine.b);
      hill = mix(hill, lit(canopy, cn, shade, .9), high);
      float rock = ramp(.74, .58, n.y + (big.r - .5) * .22) * high;
      hill = mix(hill, lit(mix(vec3(.10, .092, .082), vec3(.19, .17, .15), mid.g), cn, shade, 1.), rock);
    }
    float shore = ramp(.75, .1, vPos.y - ${LAKE.toFixed(2)} + (mid.r - .5) * .6);
    hill = mix(hill, lit(vec3(.105, .078, .048) * (.7 + .5 * fine.r), n, shade, 1.), shore * (1. - high));
    colour = mix(colour, hill, ramp(.1, .75, wild + (mid.g - .5) * .5));
  }

  if (wild < .5) dry = max(dry, step(0., t) * inField * ramp(.93, .76, n.y)); // a field cannot hang off a cliff

  // Broken ground: raw red soil, cracked where it used to be a wet field.
  if (dry > .002 || depth > .002) {
    vec2 tile = cells(vPos.xz * .62 + (mid.rg - .5) * .5), small = cells(vPos.xz * 1.9 + 7.);
    float flat_ = ramp(.80, .95, n.y);
    vec3 en = normalize(n + vec3(fine.r - .5, (mid.b - .5) * .6, fine.g - .5) * 1.1 + (grit.rgb - .5) * vec3(.9, .7, .9) + (speck.grb - .5) * .9 * close);
    vec3 earth = mix(vec3(.205, .078, .040), vec3(.41, .185, .095), fine.r * .35 + grit.g * .2 + tile.y * .3 + mid.g * .25);
    float layers = rough(vec2(vPos.y * .55 + mid.r * .5, .3 + s * .02)).g; earth *= mix(1., .55 + .9 * layers, wall); // old layers of soil
    earth *= 1. + (speck.r - .5) * .8 * close;
    float streak = rough(vec2(s * .55, vPos.y * .05)).g;
    earth = mix(earth, vec3(.29, .165, .095), ramp(.45, .75, streak) * (1. - flat_));
    float gap = mix(1., ramp(.015, .085, tile.x) * mix(1., ramp(.0, .10, small.x), .45), flat_ * (1. - clamp(blur * 6., 0., .75)));
    vec3 raw = (lit(earth, en, shade, 1.) + earth * vec3(.26, .20, .18)) * mix(.22, 1., gap) * mix(1., .16, clamp(depth * 1.4, 0., 1.));
    float order = .06 + .88 * mix(tile.y, mid.r, .5); // healing spreads one tile at a time
    float bare = ramp(order - .07, order + .07, dry);
    colour = mix(colour, raw, bare);
    colour += vec3(1.3, .85, .3) * bare * (1. - bare) * .5 * healing * step(.03, dry) * step(dry, .97) * (1. - ramp(.0, .2, depth));
  }
  if (abs(s - chosen - .5) < .5 && wild < .5) colour = colour * 1.10 + vec3(1., .66, .28) * ramp(.018 + blur, .004, min(along, 1. - along)) * .32 * (1. - ramp(.05, .4, dry)) * ramp(.5, .8, n.y) * step(t, ${STEPS.toFixed(1)});
  gl_FragColor = vec4(min(colour, 24.), 1.);
}`;

export const lakeVertex = 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
export const lakeFragment = `${common}
uniform sampler2D mirrorMap; uniform vec2 screen; varying vec3 vPos;
void main() {
  vec3 eye = cameraPosition - vPos; float dist = length(eye); eye /= dist;
  vec2 a = rough(vPos.xz * .028 + time * vec2(.0035, .002)).rg - .5, b = rough(vPos.xz * .11 - time * vec2(.004, .007)).gr - .5, c = rough(vPos.xz * .45 + time * .013).rg - .5;
  float gust = ramp(.42, .66, rough(vPos.xz * .008 + time * .0012).r); // wind roughens some patches and leaves others still
  vec2 r = (a * .035 + b * .045 * ramp(420., 90., dist) + c * .05 * ramp(110., 25., dist)) * mix(.35, 1.5, gust);
  vec3 n = normalize(vec3(r.x, 1., r.y)), m = reflect(-eye, n); m.y = abs(m.y);
  vec4 seen = texture2D(mirrorMap, gl_FragCoord.xy / screen + r * vec2(.55, 1.3) * clamp(60. / dist, .15, 1.));
  vec3 image = mix(sky(low(m)), seen.rgb, seen.a);
  float fresnel = .10 + .90 * pow(1. - max(dot(n, eye), 0.), 2.1);
  vec3 body = vec3(.016, .062, .064) * (.55 + .45 * shadow(vPos, vec3(0., 1., 0.)));
  float spark = pow(max(dot(m, sunDir), 0.), 420.) * shadow(vPos, vec3(0., 1., 0.));
  vec2 way = normalize(-eye.xz + r * 1.6), sunWay = normalize(DAWN.xz);
  float street = pow(max(dot(way, sunWay), 0.), 260.) * ramp(.30, .62, rough(vPos.xz * vec2(.33, .33) + time * .02).g + r.x * 5.) * (1. - seen.a); // the sun's broken path over the water
  gl_FragColor = vec4(min(mix(body, image, fresnel) + SUN * (spark * 3. + street * .55), 24.), 1.);
}`;

// Everything planted or built is one small mesh drawn many times. \`at\` is position and size, \`look\` is turn, tint, sway and lean.
export const thingVertex = `
attribute vec4 at, look; attribute vec3 paint; attribute float bendy;
uniform float time; uniform sampler2D noiseMap;
varying vec3 vPos, vN, vPaint; varying vec2 vUv2; varying float vTint, vHigh;
void main() {
  float c = cos(look.x), s = sin(look.x);
  mat3 spin = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
  vec3 p = spin * position * at.w;
  p.x += p.y * look.w;
  vec3 gust = texture2D(noiseMap, at.xz * .006 + time * vec2(.018, .011)).rgb - .42;
  p.xz += (gust.xy + sin(time * 2.1 + at.x * 1.7 + at.z + position.y) * .06) * bendy * look.z * at.w;
  vPos = p + at.xyz; vN = spin * normal; vPaint = paint; vUv2 = uv; vTint = look.y; vHigh = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.);
}`;

export const thingFragment = `${common}
uniform sampler2D leafMap; uniform float leafy, glowing;
varying vec3 vPos, vN, vPaint; varying vec2 vUv2; varying float vTint, vHigh;
void main() {
  if (vPos.y < cutY) discard;
  float alpha = 1.;
  vec3 eye = normalize(cameraPosition - vPos), n = normalize(vN), albedo = vPaint;
  float through = 0., open = 1.;
  if (vPaint.r < 0.) { // a leaf card; its colour comes from the leaf picture
    vec4 leaf = texture2D(leafMap, vUv2);
    alpha = clamp((leaf.a - .42) / max(fwidth(leaf.a), .001) + .5, 0., 1.);
    if (alpha < .04) discard;
    vec3 a = vec3(.020, .052, .017), b = vec3(.070, .115, .026), old = vec3(.16, .115, .03);
    float patch_ = ramp(.3, .7, soft(vPos.xz * .012, 0.).r), away = clamp(distance(cameraPosition, vPos) / 420., 0., 1.);
    albedo = mix(mix(a, b, clamp(patch_ * .75 + (fract(vTint * 7.3) - .5) * .45, 0., 1.)), old, step(.975, vTint) * .6 * (1. - away)); albedo = mix(albedo, vec3(.030, .052, .040), away * .6);
    albedo *= (.55 + leaf.g * .85);
    through = .8; open = .35 + .65 * -vPaint.g;
  } else if (leafy > .5) { albedo *= .75 + .5 * rough(vPos.xz * .2 + vPos.y * .13).r; }
  else albedo *= .80 + .4 * rough(vUv2 * .35 + vTint).r;
  float shade = shadow(vPos, n), wrap = through > 0. ? .35 : 0.;
  float direct = max((dot(n, sunDir) + wrap) / (1. + wrap), 0.);
  vec3 colour = albedo * (SUN * direct * shade + ambient(n) * open);
  colour += albedo * SUN * vec3(1.05, 1., .32) * through * shade * (.10 + .75 * pow(max(dot(-eye, sunDir), 0.), 3.)) * open;
  if (glowing > .5 && vPaint.r > .9 && vPaint.b < .3) colour = vec3(3.6, 1.75, .55) * step(.3, vTint); // a lit window
  gl_FragColor = vec4(min(colour, 24.), alpha);
}`;

// Rice near the camera: real blades, standing where the ground shader paints its rows.
export const riceVertex = `
float ramp(float a, float b, float v) { v = clamp((v - a) / (b - a), 0., 1.); return v * v * (3. - 2. * v); }
attribute vec4 at, look;
uniform float time, reach; uniform sampler2D noiseMap;
varying vec3 vPos, vN; varying float vUp, vTint, vKind;
void main() {
  float c = cos(look.x), s = sin(look.x), h = position.y;
  float gone = ramp(reach, reach * .62, distance(at.xyz, cameraPosition) + fract(look.x * 9.7) * 12.);
  vec3 p = vec3(c * position.x + s * position.z, h, c * position.z - s * position.x) * at.w * gone;
  vec2 gust = texture2D(noiseMap, at.xz * .011 + time * vec2(.03, .017)).rg - .40;
  p.xz += (gust * 1.1 + sin(time * 2.6 + at.x * 2. + at.z * 1.3) * .035) * h * h * at.w;
  vPos = p + at.xyz; vUp = h; vTint = look.y; vKind = look.z;
  vN = normalize(vec3(c * normal.x + s * normal.z, 1.1, c * normal.z - s * normal.x));
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.);
}`;
export const riceFragment = `${common}
varying vec3 vPos, vN; varying float vUp, vTint, vKind;
void main() {
  if (vPos.y < cutY) discard;
  vec3 eye = normalize(cameraPosition - vPos), n = normalize(vN);
  vec3 leaf = vKind < .5 ? mix(vec3(.16, .27, .035), vec3(.13, .20, .028), vTint) : vKind < 1.5 ? mix(vec3(.12, .20, .026), vec3(.29, .31, .05), vTint) : mix(vec3(.060, .100, .022), vec3(.155, .155, .05), vTint);
  leaf *= .35 + .9 * vUp;
  float shade = shadow(vPos, n);
  vec3 colour = lit(leaf, n, shade, .35 + .65 * vUp) + leaf * SUN * vec3(1., 1., .32) * shade * (.18 + .9 * pow(max(dot(-eye, sunDir), 0.), 3.)) * vUp;
  gl_FragColor = vec4(min(colour, 24.), 1.);
}`;

export const wireVertex = 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
export const wireFragment = 'uniform float cutY; varying vec3 vPos; void main() { if (vPos.y < cutY) discard; gl_FragColor = vec4(.018, .017, .018, 1.); }';

// For the shadow map only the shape matters.
export const solid = 'void main() { gl_FragColor = vec4(1.); }';
export const cutout = `uniform sampler2D leafMap; varying vec2 vUv2; varying vec3 vPaint;
void main() { if (vPaint.r < 0. && texture2D(leafMap, vUv2).a < .5) discard; gl_FragColor = vec4(1.); }`;

export const screenVertex = 'varying vec2 vAt; void main() { vAt = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export const blurFragment = `
float ramp(float a, float b, float v) { v = clamp((v - a) / (b - a), 0., 1.); return v * v * (3. - 2. * v); }
uniform sampler2D map; uniform vec2 stride; uniform float cut; varying vec2 vAt;
void main() {
  vec3 sum = vec3(0.); float total = 0.;
  for (int i = -5; i <= 5; i++) {
    float w = exp(-float(i * i) / 9.);
    vec3 c = texture2D(map, vAt + stride * float(i)).rgb;
    sum += c * w * (cut > 0. ? ramp(cut, cut * 2.4, max(c.r, max(c.g, c.b))) : 1.); total += w;
  }
  gl_FragColor = vec4(sum / total, 1.);
}`;

// How open each spot is to the sky, from the depth picture alone. Drawn small; a 4 by 4 pattern hides the few samples and is averaged away later.
export const openFragment = `
uniform highp sampler2D depthMap; uniform mat4 unproject, projectionNow; uniform vec3 eyeAt; uniform vec2 screen; uniform float tick; varying vec2 vAt;
float ramp(float a, float b, float v) { v = clamp((v - a) / (b - a), 0., 1.); return v * v * (3. - 2. * v); }
vec3 world(vec2 uv, float z) { vec4 p = unproject * vec4(vec3(uv, z) * 2. - 1., 1.); return p.xyz / p.w; }
void main() {
  float z = texture2D(depthMap, vAt).r;
  if (z >= .99999) { gl_FragColor = vec4(1.); return; }
  vec3 p = world(vAt, z), ray = p - eyeAt; float dist = length(ray); ray /= dist;
  vec2 cell = mod(floor(gl_FragCoord.xy), 4.);
  float turn = (cell.x + mod(cell.y * 2. + floor(cell.x * .5), 4.) * 4.) / 16. * 6.283 + tick * 2.4, dark = 0.;
  float size = clamp(1.7 * projectionNow[1][1] / dist * .5, 3. / screen.y, .06);
  for (int i = 0; i < 10; i++) {
    float r = (float(i) + .6) / 10.; vec2 o = vec2(cos(turn), sin(turn)) * r * size * vec2(screen.y / screen.x, 1.); turn += 2.39996;
    vec3 q = world(vAt + o, texture2D(depthMap, vAt + o).r) - p; float l = length(q);
    dark += ramp(.15, .8, dot(q / max(l, .001), -ray)) * ramp(3.2, .5, l);
  }
  gl_FragColor = vec4(1. - min(dark / 10. * 1.3, .72));
}`;

export const airFragment = `${common}
uniform sampler2D colourMap, openMap; uniform highp sampler2D depthMap;
uniform mat4 unproject; uniform vec3 eyeAt; uniform vec2 screen; uniform float thick;
varying vec2 vAt;
vec3 world(vec2 uv, float z) { vec4 p = unproject * vec4(vec3(uv, z) * 2. - 1., 1.); return p.xyz / p.w; }
void main() {
  float z = texture2D(depthMap, vAt).r;
  vec3 p = world(vAt, z), ray = p - eyeAt; float dist = length(ray); ray /= dist;
  bool air = z >= .99999;
  vec3 colour = air ? sky(ray) : texture2D(colourMap, vAt).rgb;
  if (air) dist = 2600.;
  if (!air) { // corners and undergrowth get less light
    float open = 0.; vec2 px = .5 / screen;
    for (int i = 0; i < 4; i++) open += texture2D(openMap, vAt + (vec2(i & 1, i >> 1) * 8. - 4.) * px).r;
    colour *= open * .25;
  }
  // Air: thin blue haze everywhere, warm towards the sun, and mist lying in the valley.
  float toSun = pow(max(dot(ray, sunDir), 0.) , 3.);
  vec3 haze = mix(vec3(.17, .26, .44), vec3(1.30, .66, .34), toSun * .75), pale = mix(vec3(.40, .47, .60), vec3(1.55, .95, .62), toSun * .8);
  float dy = ray.y * dist, h = 34.;
  float amount = .00062 * exp(-(eyeAt.y + 8.) / h) * dist * (abs(dy) > .01 ? (1. - exp(-dy / h)) / (dy / h) : 1.) + dist * .00034;
  float veil = 1. - exp(-amount * thick);
  float mist = 0.;
  for (int i = 0; i < 6; i++) { // sheets of mist at fixed heights, faded where they meet the ground or the viewer
    float high = -6. + float(i) * 5.2, t = (high - eyeAt.y) / (abs(ray.y) < .0005 ? .0005 : ray.y);
    if (t < 0. || t > 900.) continue;
    vec2 q = eyeAt.xz + ray.xz * t; float r = length(q);
    float body = soft(q * .0036 + vec2(time * .0011, high * .013), 1.).r * .62 + soft(q * .0125 - time * .0016 + high * .021, 0.).g * .48;
    float where = ramp(138., 185., r) * (1. - .35 * ramp(300., 700., r)) + ramp(40., 120., q.y) * ramp(62., 18., abs(q.x)) * .8 + .025;
    mist += ramp(.40, .74, body) * where * ramp(0., 16., dist - t) * ramp(8., 60., t) * ramp(.015, .13, abs(ray.y)) * (1. - float(i) / 7.) * min(5.2 / max(abs(ray.y), .06), 40.);
  }
  float cloud = 1. - exp(-mist * .055 * thick);
  colour = mix(colour, haze, veil * (air ? .12 : 1.));
  colour = mix(colour, pale, cloud * .9);
  gl_FragColor = vec4(min(colour, 24.), 1.);
}`;

// Each frame is drawn a fraction of a pixel off from the last. Averaging them gives smooth edges on leaves and wires
// without drawing every pixel four times. Old colours that no longer fit their surroundings are pulled back in range.
export const steadyFragment = `
uniform sampler2D freshMap, pastMap; uniform highp sampler2D depthMap; uniform mat4 unproject, pastView; uniform vec2 screen; uniform float trust;
varying vec2 vAt;
vec3 pack(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); }
vec3 unpack(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), .02); }
vec3 past(vec2 uv) { // a sharp (Catmull-Rom) lookup, so a moving camera does not blur the picture
  vec2 at = uv * screen, mid = floor(at - .5) + .5, f = at - mid;
  vec2 a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), c = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (-.5 + .5 * f), bc = b + c;
  vec2 p0 = (mid - 1.) / screen, p1 = (mid + c / bc) / screen, p2 = (mid + 2.) / screen;
  vec4 sum = vec4(pack(texture2D(pastMap, vec2(p1.x, p0.y)).rgb), 1.) * bc.x * a.y + vec4(pack(texture2D(pastMap, vec2(p0.x, p1.y)).rgb), 1.) * a.x * bc.y
    + vec4(pack(texture2D(pastMap, p1).rgb), 1.) * bc.x * bc.y + vec4(pack(texture2D(pastMap, vec2(p2.x, p1.y)).rgb), 1.) * d.x * bc.y + vec4(pack(texture2D(pastMap, vec2(p1.x, p2.y)).rgb), 1.) * bc.x * d.y;
  return max(sum.rgb / sum.a, 0.);
}
void main() {
  vec2 px = 1. / screen, nearest = vAt; float z = 1.;
  vec3 fresh = vec3(0.), sum = vec3(0.), square = vec3(0.);
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec2 uv = vAt + vec2(x, y) * px; vec3 c = pack(texture2D(freshMap, uv).rgb); float depth = texture2D(depthMap, uv).r;
    if (x == 0 && y == 0) fresh = c;
    if (depth < z) { z = depth; nearest = uv; }
    sum += c; square += c * c;
  }
  vec4 p = unproject * vec4(vec3(nearest, z) * 2. - 1., 1.), was = pastView * vec4(p.xyz / p.w, 1.);
  vec2 from = was.xy / was.w * .5 + .5 + vAt - nearest;
  vec3 mean = sum / 9., spread = sqrt(max(square / 9. - mean * mean, 0.)) * 1.35 + .002;
  vec3 old = clamp(past(from), mean - spread, mean + spread);
  bool lost = was.w <= 0. || any(lessThan(from, vec2(0.))) || any(greaterThan(from, vec2(1.)));
  gl_FragColor = vec4(unpack(mix(fresh, old, lost ? 0. : trust)), 1.);
}`;

export const finishFragment = `
uniform sampler2D colourMap, bloomA, bloomB; uniform vec2 screen; varying vec2 vAt;
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 px = 1. / screen;
  vec3 colour = texture2D(colourMap, vAt).rgb;
  vec3 around = (texture2D(colourMap, vAt + vec2(px.x, 0.)).rgb + texture2D(colourMap, vAt - vec2(px.x, 0.)).rgb + texture2D(colourMap, vAt + vec2(0., px.y)).rgb + texture2D(colourMap, vAt - vec2(0., px.y)).rgb) * .25;
  colour = max(colour + clamp((colour - around) * .45, -colour * .3, colour * .3), 0.);
  colour += texture2D(bloomA, vAt).rgb * .14 + texture2D(bloomB, vAt).rgb * .20;
  vec2 corner = vAt - .5; colour *= 1. - dot(corner, corner) * .55;
  colour = film(colour * .9);
  colour = mix(vec3(dot(colour, vec3(.2126, .7152, .0722))), colour, 1.12);
  colour = pow(max(colour, 0.), vec3(1. / 2.2));
  gl_FragColor = vec4(colour + (dither(gl_FragCoord.xy) - .5) / 200., 1.);
}`;
