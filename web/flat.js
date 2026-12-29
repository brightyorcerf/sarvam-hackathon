// The backup stage: flat cut-out string puppets in SVG. Same interface as stage.js.
import { clamp, measure, mix, money, saying, smooth } from './stage/motion.js';

const wait = ms => new Promise(done => setTimeout(done, ms));
const CAST = ['mummy', 'papa', 'dadi'];
let made = 0;

// ---------- how each puppet is cut out ----------
// Origin is the hem on the floor, y goes up as negative numbers. Heads turn around the neck.
const SKIN = { mummy: ['#d18a55', '#b06d3e'], papa: ['#b8764a', '#935831'], dadi: ['#dca474', '#bd8455'] };
const FACE = 'M-60-104C-62-164 62-164 60-104C60-52 38-6 0-4C-38-6-60-52-60-104Z';
const EYE = 'M-23 3C-13-17 13-19 25-4C13 14-11 15-23 3Z';
const JAW = 'M-25-38H25C25-19 15-4 0-4S-25-19-25-38Z';

const beads = (x, y, n, dx, dy, r, fill) => Array.from({ length: n }, (_, i) =>
  `<circle cx="${x + dx * i}" cy="${y + dy * i}" r="${r}" fill="${fill}"/>`).join('');

const BODY = {
  mummy: `<path d="M-44-252C-72-180-62-150-122 0Q0 30 122 0C62-150 72-180 44-252Z" fill="#d3135a"/>
    <path d="M0-252H44C72-180 62-150 122 0Q62 15 0 15Z" fill="#a80b47"/>
    <path d="M-122 0Q0 30 122 0L115-22Q0 8-115-22Z" fill="#f6b73c"/><path d="M-111-34Q0-4 111-34" fill="none" stroke="#f6b73c" stroke-width="4"/>
    <path d="M-44-252Q0-224 44-252L58-196Q0-172-58-196Z" fill="#0d7f63"/>
    <path d="M50-252Q-6-196-86-86L-66-60Q20-150 74-206Z" fill="#ef3a7c"/><path d="M-86-86L-66-60Q20-150 74-206" fill="none" stroke="#f6b73c" stroke-width="8"/>
    ${beads(-34, -46, 5, 26, 0, 6, '#f6b73c')}
    <path d="M-28-246Q0-206 28-246" fill="none" stroke="#f6b73c" stroke-width="8"/><circle cy="-222" r="9" fill="#0d7f63" stroke="#f6b73c" stroke-width="5"/>`,
  papa: `<path d="M-52-252C-66-180-66-120-96 0Q0 24 96 0C66-120 66-180 52-252Z" fill="#f0a51e"/>
    <path d="M0-252H52C66-180 66-120 96 0Q50 12 0 12Z" fill="#cc7f0c"/>
    <path d="M-52-252C-64-190-68-140-76-92Q-38-84-8-84V-236Z" fill="#8a1a3c"/><path d="M52-252C64-190 68-140 76-92Q38-84 8-84V-236Z" fill="#6b1230"/>
    <path d="M-22-256L0-214L22-256Z" fill="#fff1d2"/>${beads(-15, -200, 4, 0, 30, 5, '#f6b73c')}
    <path d="M30-190H56L52-166H32Z" fill="#6b1230" stroke="#f6b73c" stroke-width="3"/><path d="M33-190L40-206L46-190L54-204L55-190Z" fill="#23a094"/>`,
  dadi: `<path d="M-46-252C-78-180-70-120-116 0Q0 28 116 0C70-120 78-180 46-252Z" fill="#fbf3e0"/>
    <path d="M0-252H46C78-180 70-120 116 0Q60 14 0 14Z" fill="#e2d5bd"/>
    <path d="M-116 0Q0 28 116 0L110-20Q0 8-110-20Z" fill="#1b63ab"/><path d="M-107-31Q0-2 107-31" fill="none" stroke="#1b63ab" stroke-width="4"/>
    <path d="M46-250Q0-180-92-110L-78-78Q28-160 72-200Z" fill="#fffaf0"/><path d="M-92-110L-78-78Q28-160 72-200" fill="none" stroke="#1b63ab" stroke-width="9"/>
    <path d="M-26-248Q0-178 26-248" fill="none" stroke="#7b4a26" stroke-width="7" stroke-dasharray="1 9" stroke-linecap="round"/>`,
};
const BACK = {
  mummy: `<g data-part="bun"><circle cx="38" cy="-160" r="35" fill="#20131a"/><circle cx="38" cy="-160" r="35" fill="none" stroke="#fff8e6" stroke-width="13" stroke-dasharray="2 13" stroke-linecap="round"/><circle cx="38" cy="-160" r="15" fill="#33202a"/></g>
    <path d="M-68-86C-80-184 80-184 68-86L52-58H-52Z" fill="#20131a"/>`,
  papa: '<path d="M-64-94C-72-150-50-168 0-168S72-150 64-94L56-72H-56Z" fill="#1b1416"/>',
  dadi: `<path d="M-78-6C-104-196 104-196 78-6Q40 14 0 14T-78-6Z" fill="#f1e6cf"/><path d="M-78-6C-104-196 104-196 78-6" fill="none" stroke="#1b63ab" stroke-width="10"/>
    <path d="M-67-84C-74-172 74-172 67-84Z" fill="#cfc8d6"/>`,
};
const FRONT = {
  mummy: `<path d="M-61-100C-62-150-34-158 0-156C-22-142-46-128-61-100ZM61-100C62-150 34-158 0-156C22-142 46-128 61-100Z" fill="#20131a"/>
    <path d="M0-157V-136" stroke="#e0202f" stroke-width="6" stroke-linecap="round"/><circle cy="-122" r="8.5" fill="#e0202f"/>
    <circle cx="13" cy="-57" r="8" fill="none" stroke="#f6b73c" stroke-width="3"/>
    ${[-62, 62].map(x => `<g transform="translate(${x}-68)"><circle r="6" fill="#f6b73c"/><path d="M-12 22Q0-2 12 22Z" fill="#f6b73c"/>${beads(-8, 27, 3, 8, 0, 3.4, '#0d7f63')}</g>`).join('')}`,
  papa: `<path d="M54-132C84-112 80-60 92-22L70-30L62-14C56-60 60-96 46-126Z" fill="#d4481d"/><path d="M4-186C-8-216 8-236 30-240C24-228 40-226 48-214C38-210 36-196 22-184Z" fill="#ffc940" stroke="#d4481d" stroke-width="4"/>
    <path d="M-70-122C-82-152-56-164-48-172C-40-198 44-198 50-170C64-162 80-150 70-122Q0-146-70-122Z" fill="#e4581f"/>
    <path d="M-68-132Q-10-172 54-164M-52-168Q10-190 62-150M-40-184Q14-196 46-176" fill="none" stroke="#ffc940" stroke-width="9" stroke-linecap="round"/><path d="M-70-122Q0-146 70-122" fill="none" stroke="#a83312" stroke-width="5"/>
    <circle cx="4" cy="-154" r="10" fill="#0d7f63" stroke="#ffd264" stroke-width="5"/>`,
  dadi: `<path d="M-60-104C-60-150-30-156 0-154C-26-144-46-130-60-104ZM60-104C60-150 30-156 0-154C26-144 46-130 60-104Z" fill="#cfc8d6"/>
    <path d="M-20-131Q0-137 20-131M-14-123Q0-128 14-123M-47-52Q-37-44-36-32M47-52Q37-44 36-32" fill="none" stroke="#a56c40" stroke-width="3" stroke-linecap="round"/>`,
};
// Things that come loose when the strings go slack.
const LOOSE = {
  mummy: '',
  papa: `<path d="M0-52C-12-66-34-64-46-50C-54-41-66-42-70-56C-80-36-60-20-38-24C-20-27-8-34 0-42C8-34 20-27 38-24C60-20 80-36 70-56C66-42 54-41 46-50C34-64 12-66 0-52Z" fill="#17100f"/>
    <path d="M-10-50C-22-58-34-55-42-47M10-50C22-58 34-55 42-47" fill="none" stroke="#54413c" stroke-width="3" stroke-linecap="round"/>`,
  dadi: `<g fill="#cfe8f033" stroke="#33262c" stroke-width="6"><circle cx="-28" cy="-90" r="30"/><circle cx="28" cy="-90" r="30"/></g><path d="M-6-96Q0-101 6-96M-58-94L-66-98M58-94L66-98" stroke="#33262c" stroke-width="6" fill="none"/>
    <path d="M-46-104L-32-114M10-104L24-114" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
};
const SLEEVE = { mummy: ['#0d7f63', '#f6b73c'], papa: ['#f0a51e', '#cc7f0c'], dadi: ['#fbf3e0', '#1b63ab'] };
const ARM = [84, 78];

const arm = (who, side) => `<g data-part="arm${side}"><path d="M0 0V${ARM[0]}" stroke="${SLEEVE[who][0]}" stroke-width="30" stroke-linecap="round"/>
  <g transform="translate(0 ${ARM[0]})"><g data-part="fore${side}"><path d="M0 0V${ARM[1] - 14}" stroke="${who === 'papa' ? SLEEVE.papa[0] : SKIN[who][0]}" stroke-width="22" stroke-linecap="round"/>
  <path d="M-12 ${ARM[1] - 22}H12" stroke="${who === 'mummy' ? '#e0202f' : SLEEVE[who][1]}" stroke-width="8"/>${who === 'mummy' ? `<path d="M-12 ${ARM[1] - 33}H12" stroke="#f6b73c" stroke-width="7"/>` : ''}
  <g transform="translate(0 ${ARM[1]})" fill="${SKIN[who][0]}" stroke="${SKIN[who][1]}" stroke-width="2"><path d="M-14-10C-17 8-12 27-6 27S0 14 0 14S2 30 7 27S15 6 13-10Z"/><path d="M-12-4C-26 0-25 13-20 14S-12 8-9 6Z"/></g>
  </g></g><circle r="6" fill="#f6b73c"/></g>`;

function markup(who) {
  const id = `cut${++made}`, [skin, shade] = SKIN[who];
  const eye = side => `<g transform="translate(${side * 28}-92)"><g data-part="lid">
    <clipPath id="${id}e${side}"><path d="${EYE}" transform="scale(${side} 1)"/></clipPath>
    <path d="${EYE}" transform="scale(${side} 1)" fill="#fffaf0"/>
    <g clip-path="url(#${id}e${side})"><g data-part="pupil"><circle r="11.5" fill="#170d10"/><circle cx="-4" cy="-5" r="3.4" fill="#fff"/></g></g>
    <path d="${EYE}" transform="scale(${side} 1)" fill="none" stroke="#170d10" stroke-width="5" stroke-linejoin="round"/></g></g>`;
  const brow = side => `<g transform="translate(${side * 29}-117) scale(${side} 1)"><path data-part="brow" d="M-20 4Q2-12 27 2" fill="none" stroke="${who === 'dadi' ? '#f6f1f7' : '#170d10'}" stroke-width="${who === 'papa' ? 11 : 7.5}" stroke-linecap="round"/></g>`;
  return `<g data-part="body">${BODY[who]}</g>
    <g data-part="head">${BACK[who]}<path d="M-15-14H15V20H-15Z" fill="${shade}"/><path d="${FACE}" fill="${skin}"/>
      <clipPath id="${id}f"><path d="${FACE}"/></clipPath><path d="M0-170H70V0H0Z" fill="${shade}" opacity=".5" clip-path="url(#${id}f)"/>
      <circle cx="-40" cy="-60" r="11" fill="#e8573f" opacity=".32"/><circle cx="40" cy="-60" r="11" fill="#e8573f" opacity=".32"/>
      <path d="${JAW}" fill="#3a0a12"/><path data-part="gap" d="M-23-39H23V-20H-23Z" fill="#3a0a12"/>
      <g data-part="jaw"><path d="${JAW}" fill="${skin}" stroke="${shade}" stroke-width="3"/><path d="M-19-33Q0-26 19-33" stroke="#a02339" stroke-width="8" stroke-linecap="round" fill="none"/></g>
      <path d="M-20-41Q0-48 20-41" stroke="#a02339" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M2-92C4-76 15-66 9-60Q0-54-8-61" fill="none" stroke="${shade}" stroke-width="5" stroke-linecap="round"/>
      ${eye(-1)}${eye(1)}${brow(-1)}${brow(1)}${FRONT[who]}<g data-part="loose">${LOOSE[who]}</g>
      <circle cy="-162" r="6" fill="#f6b73c"/></g>
    ${arm(who, 'L')}${arm(who, 'R')}
`;
}

// ---------- poses ----------
// Arms are [upper arm, forearm] directions in degrees: 0 hangs down, 90 points away from the body, 180 up.
const REST = {
  y: 0, turn: 0, squash: 1, head: 0, nod: 0, Lu: 38, Lf: 62, Ru: 38, Rf: 62, brow: 0, browTurn: 0, open: 1,
  lookX: 0, lookY: 0, jaw: 0, looseX: 0, looseY: 0, looseTurn: 0, bun: 0, slack: 0,
};
const MOODS = {
  plain: { Lu: 40, Lf: 74, Ru: 52, Rf: 118, brow: -3 },
  angry: { Lu: 58, Lf: -56, Ru: 112, Rf: 158, brow: 5, browTurn: 24, open: 1.12, head: -5, turn: -3 },
  fear: { Lu: 74, Lf: 226, Ru: 74, Rf: 226, brow: -13, browTurn: -20, open: 1.25, nod: 8, squash: 0.95 },
  sad: { Lu: 26, Lf: -34, Ru: 112, Rf: 214, brow: -7, browTurn: -26, open: 0.72, head: 12, nod: 5, turn: 3 },
  proud: { Lu: 60, Lf: -56, Ru: 58, Rf: 122, brow: -10, browTurn: 5, open: 0.8, head: -7, nod: -8, squash: 1.04 },
};
const FLOP = {
  mummy: { y: 6, turn: -17, squash: 0.52, head: -72, nod: 20, Lu: 96, Lf: 78, Ru: 24, Rf: 70, brow: -8, open: 0.12, jaw: 1, bun: 54, slack: 1 },
  papa: { y: 4, turn: 12, squash: 0.44, head: 40, nod: 30, Lu: 84, Lf: 98, Ru: 88, Rf: 66, brow: -12, open: 0.1, jaw: 0.8, looseX: 74, looseY: 34, looseTurn: 62, slack: 1 },
  dadi: { y: 8, turn: 20, squash: 0.48, head: 66, nod: 24, Lu: 100, Lf: 122, Ru: 62, Rf: 84, brow: -6, open: 0.14, jaw: 0.9, looseX: 8, looseY: 44, looseTurn: 24, slack: 1 },
};

// Which limb each fact holds up: right hand, left hand, head, shoulders. Then how it drops when the string snaps.
const TAGS = [[185, -500], [-185, -500], [0, -596], [230, -640], [-230, -640]];
const LIFTED = { Lu: 104, Lf: 158, Ru: 104, Rf: 158, brow: -5 };
const DROP = [
  { Ru: 8, Rf: 4, turn: 9, lookX: 1, lookY: 0.6 }, { Lu: 8, Lf: 4, turn: -9, lookX: -1, lookY: 0.6 },
  { head: 46, nod: 26, lookY: 0.8 }, { squash: 0.84, turn: 7 }, { squash: 0.84, turn: -7 },
];

class Puppet {
  constructor(who, group, strings) {
    this.group = group;
    group.innerHTML = markup(who);
    this.part = {};
    for (const el of group.querySelectorAll('[data-part]')) (this.part[el.dataset.part] ??= []).push(el);
    this.strings = strings;
    this.ties = [];
    this.x = 0;
    this.now = { ...REST };
    this.goal = { ...REST };
    this.speed = Object.fromEntries(Object.keys(REST).map(key => [key, 0]));
  }
  pose(...changes) { this.goal = Object.assign({}, REST, ...changes); }
  step(dt, calm) {
    const [pull, drag] = calm ? [160, 26] : this.goal.slack ? [150, 11] : [210, 15];
    for (const key in this.now) {
      const eyes = key.startsWith('look') || key === 'jaw';
      this.speed[key] += ((this.goal[key] - this.now[key]) * (eyes ? 420 : pull) - this.speed[key] * (eyes ? 38 : drag)) * dt;
      this.now[key] += this.speed[key] * dt;
    }
  }
  draw(time = 0, loud = 0) {
    const p = this.now, set = (name, value) => this.part[name]?.forEach(el => el.setAttribute('transform', value));
    const beat = Math.sin(time * 11) * loud;
    const y = p.y - loud * 13, turn = p.turn + (time && Math.sin(time * 1.3 + this.x) * 1.1 * (1 - p.slack)) + beat * 2;
    const neck = -250 * p.squash;
    this.group.setAttribute('transform', `translate(${this.x} ${y}) rotate(${turn})`);
    set('body', `scale(${Math.min(1.3, 2 - p.squash)} ${p.squash})`);
    set('head', `translate(0 ${neck + p.nod}) rotate(${p.head + beat * 5})`);
    const at = (deg, length) => [Math.sin(deg * Math.PI / 180) * length, Math.cos(deg * Math.PI / 180) * length];
    const hands = ['L', 'R'].map((side, i) => {
      const flip = i ? 1 : -1, upper = p[`${side}u`] + beat * 7, fore = p[`${side}f`] + beat * 15;
      set(`arm${side}`, `translate(${flip * 48} ${neck + 20}) scale(${flip} 1) rotate(${-upper})`);
      set(`fore${side}`, `rotate(${upper - fore})`);
      const [ax, ay] = at(upper, ARM[0]), [bx, by] = at(fore, ARM[1]);
      return [flip * (48 + ax + bx), neck + 20 + ay + by];
    });
    set('brow', `translate(0 ${p.brow}) rotate(${p.browTurn})`);
    set('lid', `scale(1 ${Math.max(0.06, p.open)})`);
    set('pupil', `translate(${p.lookX * 10} ${p.lookY * 7})`);
    const jaw = Math.max(0, p.jaw) * 19;
    set('jaw', `translate(0 ${jaw})`);
    set('gap', `translate(0 ${jaw - 6})`);
    set('loose', `translate(${p.looseX} ${p.looseY}) rotate(${p.looseTurn} 0 -60)`);
    set('bun', `translate(${p.bun * 0.5} ${p.bun}) rotate(${p.bun * 2} 38 -160)`);
    if (!this.strings) return;
    const shoulders = [[48, neck + 24], [-48, neck + 24]], crown = at(180 - p.head, 162), points = [hands[1], hands[0], [crown[0], neck + p.nod + crown[1]], ...shoulders];
    const a = turn * Math.PI / 180;
    const buzz = Math.sin(time * 60) * loud * 5, slack = Math.max(0, p.slack), top = -900;
    const place = ([px, py]) => [this.x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)];
    // Plain strings hold whatever has no fact tied to it.
    this.strings.setAttribute('d', [[1, -96], [2, 0], [0, 96]].filter(([i]) => !this.ties[i]).map(([i, dx]) => {
      const [hx, hy] = place(points[i]), tx = this.x + dx;
      return `M${tx} ${top}C${tx + slack * 90 + buzz} ${top + (hy - top) * 0.45} ${hx - slack * 130 - buzz} ${hy - (hy - top) * (0.3 - slack * 0.32)} ${hx} ${hy}`;
    }).join(''));
    this.ties.forEach((tie, i) => {
      const [dx, dy] = TAGS[i], tx = this.x + dx, [hx, hy] = place(points[i]), sway = Math.sin(time * 2.4) * 5;
      tie.line.setAttribute('d', tie.broken
        ? `M${tx} ${top}L${tx} ${dy - 34}M${hx} ${hy}q${Math.sign(dx) * 16 || 16} -34 34 -18`
        : `M${tx} ${top}L${tx} ${dy - 34}M${tx} ${dy + 34}Q${tx + buzz} ${(dy + hy) / 2} ${hx} ${hy}`);
      tie.tag.setAttribute('transform', `translate(${tx} ${dy - 34}) rotate(${tie.broken ? 16 + sway : 0})`);
    });
  }
}

// ---------- the set ----------
const arch = (x, width, top) => {
  const w = width / 2, y = top + w * 0.95;
  return `M${x - w} 0V${y}Q${x - w} ${y - w * 0.34} ${x - w * 0.72} ${y - w * 0.3}Q${x - w * 0.7} ${y - w * 0.68} ${x - w * 0.36} ${y - w * 0.62}Q${x - w * 0.26} ${y - w * 0.86} ${x} ${top}Q${x + w * 0.26} ${y - w * 0.86} ${x + w * 0.36} ${y - w * 0.62}Q${x + w * 0.7} ${y - w * 0.68} ${x + w * 0.72} ${y - w * 0.3}Q${x + w} ${y - w * 0.34} ${x + w} ${y}V0Z`;
};
const marigolds = Array.from({ length: 19 }, (_, i) => {
  const a = (178 - i * 176 / 18) * Math.PI / 180;
  return `<g transform="translate(${Math.cos(a) * 92} ${Math.sin(a) * 214 - 104})"><circle r="13" fill="${i % 2 ? '#ff8a00' : '#ffb300'}"/><circle r="6" fill="${i % 2 ? '#ffb300' : '#ff8a00'}"/></g>`;
}).join('');
const flame = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-9 0H9V30H-9Z" fill="#fff3d3"/><path d="M0-30C14-12 10-1 0-1S-14-12 0-30Z" fill="#ffd257"/><circle cy="-10" r="46" fill="#ffd257" opacity=".13"/></g>`;

const SET = `
  <path d="M-1600-1500H1600V0H-1600Z" fill="#20277a"/>
  ${Array.from({ length: 24 }, (_, i) => `<path d="M${-1150 + i * 100}-1500V0" stroke="#1a2066" stroke-width="44"/>`).join('')}
  ${[-1000, -680, -345, 345, 680, 1000].map(x => `<path d="${arch(x, 270, -520)}" fill="#083a3e" stroke="#e9a92f" stroke-width="12"/><path d="${arch(x, 226, -486)}" fill="none" stroke="#e9a92f" stroke-width="3" opacity=".6"/>`).join('')}
  <path d="${arch(0, 360, -432)}" fill="#7a1035" stroke="#e9a92f" stroke-width="16"/><path d="${arch(0, 304, -392)}" fill="none" stroke="#e9a92f" stroke-width="4"/>
  ${[-512, -188, 188, 512].map(x => `<g transform="translate(${x} 0)"><path d="M-17-470H17V0H-17Z" fill="#e9a92f"/><path d="M3-470H17V0H3Z" fill="#b97712"/><path d="M-27-492H27V-466H-27ZM-27-26H27V0H-27Z" fill="#ffd264"/></g>`).join('')}
  <g transform="translate(0-574)"><path d="M-98-122H98V118H-98Z" fill="#b97712"/><path d="M-90-114H90V110H-90Z" fill="#ffd264"/><path d="M-74-98H74V94H-74Z" fill="#d9c8a0"/>
    <g transform="translate(0 76) scale(.86)"><path d="M-80 20C-70-10-40-20 0-20S70-10 80 20Z" fill="#5e4a3c"/><path d="${FACE}" fill="#a98a69"/>
      <path d="M-66-104C-84-176 84-176 66-104Q0-140-66-104Z" fill="#8a2f45"/><path d="M-62-112Q0-160 62-122" stroke="#b5566b" stroke-width="9" fill="none"/>
      ${[-28, 28].map(x => `<g transform="translate(${x}-88)"><ellipse rx="21" ry="13" fill="#f7efdc"/><circle data-grandpa="" r="8" fill="#2a1c1c"/><path d="M-24-22Q0-32 24-22" stroke="#f7efdc" stroke-width="9" fill="none" stroke-linecap="round"/></g>`).join('')}
      <path d="M0-50C-16-64-50-58-66-34C-44-34-14-26 0-38C14-26 44-34 66-34C50-58 16-64 0-50Z" fill="#f7efdc"/><path d="M-12-22Q0-18 12-22" stroke="#6d4a3a" stroke-width="5" fill="none"/></g>
    ${marigolds}</g>
  <g transform="translate(0-880)"><path d="M0-700V0" stroke="#e9a92f" stroke-width="7"/><circle r="17" fill="#ffd264"/><path d="M-150-6Q-120 62 0 62T150-6M-84-10Q-70 38 0 38T84-10" fill="none" stroke="#e9a92f" stroke-width="10"/>
    ${[-150, -84, 0, 84, 150].map(x => flame(x, x ? -38 : -30)).join('')}${beads(-120, 74, 9, 30, 0, 6, '#fff3d3')}</g>
  <path d="M-1600 0H1600V1500H-1600Z" fill="#5c0f22"/><path d="M-1600 0H1600V11H-1600Z" fill="#e9a92f"/>
  ${Array.from({ length: 17 }, (_, i) => `<path d="M${-960 + i * 120} 34l34 17l-34 17l-34-17Z" fill="#e9a92f" opacity=".75"/>`).join('')}`;

// ---------- doing what the answer says ----------
// Every picture is drawn new from the seconds t, as { back, front, x, y, face }: behind the puppet, before it, where it stands, how it feels.
const LONG = 4.2;
const FEEL = {
  calm: { lookX: 1, Lu: 30, Lf: 60, Ru: 34, Rf: 80 },
  pour: { lookX: 1, lookY: 0.4, Lu: 30, Lf: 60, Ru: 74, Rf: 98 },
  shrug: { Lu: 58, Lf: 118, Ru: 58, Rf: 118, head: 11, brow: -14, browTurn: -14, open: 1.1 },
  glad: { Lu: 122, Lf: 164, Ru: 122, Rf: 164, brow: -10, squash: 1.04 },
  low: { Lu: 14, Lf: 6, Ru: 70, Rf: 196, head: 12, nod: 10, brow: -7, browTurn: -26, open: 0.75, lookY: 1 },
  wow: { Lu: 108, Lf: 176, Ru: 108, Rf: 176, brow: -15, browTurn: -10, open: 1.3 },
  dull: { Lu: 12, Lf: 8, Ru: 12, Rf: 8, head: 10, nod: 14, brow: 2, browTurn: -14, open: 0.22 },
};
const chance = i => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1;
const range = (n, draw) => Array.from({ length: Math.max(0, Math.round(n)) }, (_, i) => draw(i)).join('');
const petals = t => (t <= 0 ? '' : range(34, i => {
  const y = Math.min(14 + chance(i + 60) * 40, -640 + (t - chance(i) * 0.6) * 520);
  return `<ellipse cx="${(chance(i + 30) - 0.5) * 640}" cy="${y}" rx="11" ry="6" fill="${['#ff8a00', '#ffc31c', '#ff5a1e'][i % 3]}" transform="rotate(${y > 0 ? 0 : t * 200 + i * 40} ${(chance(i + 30) - 0.5) * 640} ${y})"/>`;
}));
const note = (x, y, turn, text) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-46-22H46V22H-46Z" fill="#93cf8c" stroke="#114a26" stroke-width="3"/><text y="9" font-size="25" fill="#114a26">${text}</text></g>`;
const sky = day => { // [top, bottom, height of the sun]
  const a = (day - 0.25) * 2 * Math.PI, h = Math.sin(a), low = Math.exp(-h * h * 9) > 0.4;
  return [...(low ? (Math.cos(a) > 0 ? ['#a993c4', '#ffc08a'] : ['#6a3a9a', '#ff7a3c']) : h > 0 ? ['#3f86e0', '#bfe2ff'] : ['#0b1038', '#2a2f6e']), h];
};
const DOES = {
  pour(m, { amount, high }, t, time) {
    const none = m.at === 'none', end = 1 + 0.4 * m.part + 1.4 * m.over, go = none ? 0 : smooth(0.9, end, t), top = -290, line = 0.55, share = none ? 0 : (line * amount) / high;
    const level = 130 * Math.min(1, share) * go, spill = share > 1 ? smooth(0.3, 1, go) : 0, flood = smooth(0.42, 1, m.over) * 210 * smooth(0.3, 1, go), tip = none ? 0 : smooth(0.4, 0.9, t) * (1 - smooth(end, end + 0.3, t)), on = amount > 0 && tip > 0.95;
    const bottle = `<g transform="translate(${mix(40, 112, tip)} ${mix(-215, top - 40, tip)}) rotate(${tip * 112})"><path d="M-12 0H12V30Q34 42 34 62V170H-34V62Q-34 42-12 30Z" fill="#7a2c0c"/><path d="M-34 78H34V140H-34Z" fill="#fff4d8"/><text y="118" font-size="20" fill="#b3122f">SYRUP</text><path d="M-14 0H14V12H-14Z" fill="#f6b73c"/></g>`;
    const wave = range(61, i => `L${-3000 + i * 100} ${-flood + Math.sin(i * 1.1 + time * 3) * Math.min(9, flood / 6)}`);
    return {
      x: -120, y: flood > 60 ? -(flood - 60) * 0.6 : 0,
      face: none ? (t > 0.7 ? 'shrug' : 'calm') : m.over > 0.3 && go > 0.4 ? 'wow' : t < end + 0.3 ? 'pour' : m.at === 'right' ? 'glad' : m.at === 'low' ? 'low' : 'wow',
      front: `<path d="M60-150H200V-136H140V-14H176V0H84V-14H120V-136H60Z" fill="#1b7468" stroke="#f6b73c" stroke-width="4"/>
        <path d="M86 ${-152 - level}H174V-152H86Z" fill="#7b2fd6"/><path d="M78 ${-152 - 130 * line}H182V${-152 - 130 * line * Math.min(1, m.first)}H78Z" fill="#2fe08a55" stroke="#0c7a48" stroke-width="4"/>
        <path d="M84-284V-152H176V-284" fill="#e8f6ff22" stroke="#eaf6ff" stroke-width="6"/>
        ${spill ? `<path d="M76-288H184V${-288 + 138 * spill}H76Z" fill="#7b2fd6"/><ellipse cx="130" cy="6" rx="${spill * 130}" ry="${spill * 15}" fill="#7b2fd6"/>` : ''}
        ${on ? `<path d="M${126 - 5 - m.over * 6} ${top - 36}H${126 + 5 + m.over * 6}V${-152 - level}H${126 - 5 - m.over * 6}Z" fill="#7b2fd6"/>` : ''}${flood > 1 && t > end + 0.3 ? '' : bottle}
        ${flood > 1 ? `<path d="M-3000 60${wave}L3000 60Z" fill="#7b2fd6" opacity=".86"/><g transform="translate(212 ${-flood + Math.sin(time * 3) * 6}) rotate(${Math.sin(time * 2.4) * 6})" fill="#ffc81e"><ellipse rx="44" ry="25"/><circle cx="28" cy="-34" r="22"/><path d="M48-38L70-30L48-24Z" fill="#f0641e"/><circle cx="34" cy="-39" r="4" fill="#140a0c"/></g>` : ''}`,
    };
  },
  wait(m, { amount, unit, low, high }, t, time) {
    const none = m.at === 'none', n = none ? 0 : Math.max(0, amount), run = n * smooth(0.4, 3, t), old = m.over * smooth(0.8, 3.1, t), days = unit === 'days', leave = m.at === 'low' ? 1 + 0.9 * m.part : 9;
    const at = (turn, r) => `${Math.sin(turn * 2 * Math.PI) * r} ${-Math.cos(turn * 2 * Math.PI) * r}`, speed = Math.min(8, n / 700) * (t > 0.5 && t < 2.9 ? 1 : 0), come = m.at === 'right' ? 2.5 : m.at === 'low' ? 3.1 : 99;
    const clock = `<circle r="104" fill="#c4142e" stroke="#f6b73c" stroke-width="10"/><circle r="90" fill="#fff6e2"/>${high <= 60 ? `<path d="M0 0L${at(low / 60, 90)}A90 90 0 0 1 ${at(high / 60, 90)}Z" fill="#7fdca6"/>` : ''}${range(12, i => `<path d="M${at(i / 12, 74)}L${at(i / 12, 86)}" stroke="#2a0714" stroke-width="6"/>`)}
      ${range(speed, i => `<path d="M0 0L${at(run / 60 - i * 0.07, 72)}" stroke="#2a0714" stroke-width="10" opacity=".16"/>`)}<path d="M0 0L${at(10 / 12 + run / 720, 46)}" stroke="#c4142e" stroke-width="10" stroke-linecap="round"/><path d="M0 0L${at(run / 60, 74)}" stroke="#2a0714" stroke-width="7" stroke-linecap="round"/>`;
    const page = `<path d="M-90-100H90V100H-90Z" fill="#fff6e2" stroke="#8a4a1c" stroke-width="10"/><path d="M-86-96H86V-50H-86Z" fill="#c4142e"/><text y="-62" font-size="34" fill="#fff">DAY</text><text y="54" font-size="${run >= 1000 ? 54 : 88}" fill="#2a0714">${Math.round(run).toLocaleString('en-IN')}</text>`;
    return {
      x: t > leave ? -140 - smooth(0, 1.6, t - leave) * 1500 : -140, y: 0,
      face: none ? (t > 0.7 ? 'shrug' : 'calm') : m.at === 'right' ? (t > 2.8 ? 'glad' : 'calm') : m.at === 'high' && t > 1.4 ? 'dull' : 'calm',
      front: `<path d="M132-250H148V-14H176V0H104V-14H132Z" fill="#f6b73c"/><g transform="translate(140-330)">${days ? page : clock}</g>
        ${old > 0.01 ? `<path d="M-196-296Q-140-262-84-296Q-88 ${-270 + old * 150}-140 ${-262 + old * 250}Q-192 ${-270 + old * 150}-196-296Z" fill="#f1efea" stroke="#bdb8ae" stroke-width="4"/>
          <g fill="none" stroke="#fff" stroke-width="2.5" opacity="${smooth(0.2, 0.7, old)}">${range(5, i => { const p = (a, r) => `${36 + Math.sin(a * 0.39) * r} ${-438 + Math.cos(a * 0.39) * r}`, r = 26 + i * 25; return `<path d="M36-438L${p(i, 140)}M${p(0, r)}${range(4, k => `Q${p(k + 0.5, r * 0.84)} ${p(k + 1, r)}`)}"/>`; })}</g>
          ${range(5, i => `<ellipse cx="${-220 + i * 110}" cy="14" rx="${90 * old}" ry="${26 * old}" fill="#b8a488"/>`)}` : ''}
        ${!days && t > come ? `<g transform="translate(${m.at === 'low' ? -140 : 0} ${16 - (1 - smooth(0, 0.4, t - come)) * 700})"><path d="M-52-84H52V0H-52Z" fill="#0b7d6a"/><path d="M-10-84H10V0H-10ZM-52-52H52V-34H-52Z" fill="#ffc31c"/><path d="M0-84C-46-128-50-74 0-84C46-128 50-74 0-84" fill="none" stroke="#ffc31c" stroke-width="10"/></g>` : ''}`,
    };
  },
  pay(m, { amount }, t, time) {
    const none = m.at === 'none', have = money(none ? 0 : Math.max(0, amount)), many = m.at === 'high', drop = i => (1 - smooth(0, 0.4, t - 0.5 - i)) * 700, coins = have.coins + (have.piece ? 1 : 0), top = -166;
    const coin = (x, y, cut = 1) => `<svg x="${x - 34}" y="${y - 68}" width="${68 * cut}" height="68" viewBox="0 0 ${68 * cut} 68"><circle cx="34" cy="34" r="31" fill="#f3b63a" stroke="#9a5a08" stroke-width="5"/><text x="34" y="48" font-size="40" fill="#7a4204">₹</text></svg>`;
    let table = '', row = have.bundles, wide = Math.ceil((Math.sqrt(8 * row + 1) - 1) / 2);
    if (coins) table = range(coins, i => coin((i - (coins - 1) / 2) * Math.min(80, 420 / coins), top - drop(i * 0.15), i < have.coins ? 1 : clamp(have.piece, 0.15, 0.9)));
    if (have.notes) table = range(have.notes, i => { const a = have.notes < 2 ? 0 : (i / (have.notes - 1) - 0.5) * Math.min(130, have.notes * 14); return note(Math.sin(a * Math.PI / 180) * 80, top - 4 - Math.cos(a * Math.PI / 180) * 80 - drop(i * 0.08), a - 90, amount < 5000 ? '₹100' : '₹500'); });
    for (let y = 0, k = 0; row > 0; y++, wide--) for (let x = 0, n = Math.min(wide, row); x < n; x++, row--, k++) table += note((x - (n - 1) / 2) * 98, top - 24 - y * 48 - drop(k * 0.12), 0, '₹500') + `<path d="M${(x - (n - 1) / 2) * 98 - 40} ${top - 46 - y * 48 - drop(k * 0.12)}h10v44h-10Z" fill="#c4142e"/>`;
    const grow = smooth(0.5, 2.7, t), w = (150 + 240 * m.over) * grow, h = (60 + 260 * m.over) * grow;
    const heap = many ? `<path d="M${-w} 24C${-w * 0.8} ${-h * 1.1} ${w * 0.8} ${-h * 1.1} ${w} 24Z" fill="#5f9a5c"/>` + range(26 + 74 * m.over, i => {
      const u = chance(i) * 2 - 1, v = chance(i + 200) ** 0.7, x = u * w * 0.92, y = 14 - v * h * 0.86 * (1 - u ** 4), fall = (1 - smooth(0, 0.5, t - 0.4 - chance(i + 90) * 1.9)) * 800;
      return fall > 799 ? '' : i % 7 ? note(x, y - fall, (chance(i + 50) - 0.5) * 70, '₹500') : coin(x, y + 30 - fall);
    }) : '';
    return {
      x: 0, y: 0, face: none ? (t > 0.7 ? 'shrug' : 'calm') : many ? (t > 0.9 ? 'wow' : 'calm') : t < 1.8 ? 'calm' : m.at === 'right' ? 'glad' : 'low',
      front: many ? heap : `<path d="M-250-166H250V-146H214V0H196V-146H-196V0H-214V-146H-250Z" fill="#7a0f28" stroke="#f6b73c" stroke-width="4"/>${table}`,
    };
  },
  board(m, { amount, low }, t, time) {
    const none = m.at === 'none', [top, under, sun] = sky((((none ? low : amount) % 1440) + 1440) % 1440 / 1440), OUT = 1100, right = m.at === 'right', a = (((none ? low : amount) % 1440) / 1440 - 0.25) * 2 * Math.PI;
    const x = right ? OUT * (1 - smooth(0.1, 1.2, t)) : m.at === 'low' ? OUT * (1 - 2 * smooth(1.5, 3.3, t)) : m.at === 'high' ? -OUT * smooth(0.1, 1.5, t) : OUT, inside = right && t > 1.7, shown = Math.abs(x) < OUT - 1;
    const back = `<path d="M-460-660H460V0H-460Z" fill="${top}" stroke="#f6b73c" stroke-width="12"/><path d="M-454-420H454V0H-454Z" fill="${under}" opacity=".55"/><path d="M-454-240H454V0H-454Z" fill="${under}"/>
      ${sun > -0.25 ? `<circle cx="${-Math.cos(a) * 300}" cy="${-170 - sun * 330}" r="46" fill="${sun > 0.35 ? '#fff3c4' : '#ff9a2e'}"/>` : `<circle cx="250" cy="-500" r="40" fill="#fff6d8"/><circle cx="268" cy="-510" r="34" fill="${top}"/>${range(22, i => `<circle cx="${(chance(i) - 0.5) * 860}" cy="${-640 + chance(i + 40) * 330}" r="3" fill="#fff"/>`)}`}
      <path d="M-454-130Q-230-210 0-140T454-150V0H-454Z" fill="${sun > 0.35 ? '#5fae4c' : sun > -0.25 ? '#6b5538' : '#1c2a3a'}"/>${right && shown ? `<path d="M${x - 330}-470H${x + 330}V-50H${x - 330}Z" fill="#8a5636"/>` : ''}`;
    const bus = shown ? `<g transform="translate(${x} ${Math.sin(time * 34) * (x ? 3 : 1)})"><path fill-rule="evenodd" d="M-320-480H320Q345-480 345-450V-50H-345V-450Q-345-480-320-480ZM-290-430H-150V-70H-290ZM-110-430H80V-240H-110ZM120-430H300V-240H120Z" fill="#e8401c" stroke="#ffc31c" stroke-width="7"/>${right ? '' : '<path d="M-287-427H-153V-73H-287ZM-107-427H77V-243H-107ZM123-427H297V-243H123Z" fill="#8a5636"/>'}
      <path d="M-147-216H342V-196H-147Z" fill="#ffc31c"/><path d="M-147-100H342V-53H-147Z" fill="#0b7d6a"/><text x="90" y="-134" font-size="40" fill="#fff1cf">CITY BUS</text>
      ${[-215, 215].map(at => `<g transform="translate(${at}-44) rotate(${x / 0.8})"><circle r="46" fill="#17131a"/><circle r="22" fill="#f6b73c"/><path d="M-22 0H22" stroke="#17131a" stroke-width="6"/></g>`).join('')}</g>` : '';
    const stop = '<path d="M322-300H332V0H322Z" fill="#f1dcae"/><circle cx="327" cy="-320" r="34" fill="#0d4fa8" stroke="#f6b73c" stroke-width="6"/><path d="M309-334H345V-308H309Z" fill="#fff"/>';
    return {
      back, front: bus + stop + (m.at === 'low' && t > 1 && t < 3 ? range(3, i => `<text x="${60 + i * 34}" y="${-430 - i * 44 - Math.sin(time * 3 + i) * 6}" font-size="${36 + i * 12}" fill="#fff">z</text>`) : ''),
      over: !inside, x: right ? mix(-60, -15, smooth(1.2, 2.2, t)) : m.at === 'high' ? mix(560, 0, smooth(0.1, 1.8, t)) : -60, y: inside ? -62 : right ? -Math.sin(clamp((t - 1.3) / 0.5, 0, 1) * Math.PI) * 60 : 0,
      face: none ? (t > 0.7 ? 'shrug' : 'calm') : right ? (t > 1.2 ? 'glad' : 'calm') : m.at === 'low' ? (t < 0.8 ? 'calm' : t < 3 ? 'dull' : 'wow') : t < 1.9 ? 'wow' : 'low',
    };
  },
};
const DOER = { pour: 'dadi', wait: 'papa', pay: 'mummy', board: 'dadi' };

const CSS = `.flat{position:absolute;inset:0;overflow:hidden;background:#083a3e}.flat svg{position:absolute;inset:0;width:100%;height:100%;display:block}
  .flat .shade{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,#0000 45%,#1a0310b3)}
  .flat .does{font-family:'Anek Latin','Anek Devanagari',sans-serif;font-weight:800;text-anchor:middle}
  .flat .tags{font:700 46px 'Anek Latin','Anek Devanagari',sans-serif;text-anchor:middle;transition:opacity .3s}.flat:has(.words span) .tags{opacity:.12}
  .flat .words{position:absolute;inset:14% 6% auto;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 18px;font:700 clamp(30px,5vw,68px)/1.2 'Anek Latin','Anek Devanagari',sans-serif}
  .flat .words span{padding:2px 16px;background:#fff0c9;color:#35101b;border-radius:4px;box-shadow:0 6px 16px #0008;transition:transform .7s cubic-bezier(.5,0,1,.6),opacity .7s}
  .flat .words .good{background:#0b7d50;color:#fff}
  .flat .words .gone{transform:translateY(60vh) rotate(24deg);opacity:0}`;

export async function createStage(root, { calm = false, under = () => 0 } = {}) {
  const box = document.createElement('div');
  box.className = 'flat';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<style>${CSS}</style><svg class="film"><g class="cam">${SET}<g class="does back"></g><g class="strings" fill="none" stroke="#fff3d3" stroke-width="2.4" opacity=".85"></g>
    <g class="shadows" fill="#2b0410" opacity=".55"></g><g class="cast"></g><g class="does front"></g><g class="tags"></g></g>
    <g class="curtains"></g></svg><div class="shade"></div><div class="words"></div>`;
  root.append(box);
  const $ = name => box.querySelector(name);
  const add = (parent, tag) => $(parent).appendChild(document.createElementNS('http://www.w3.org/2000/svg', tag));
  const cam = $('.cam'), words = $('.words');
  const grandpa = box.querySelectorAll('[data-grandpa]');
  const cast = Object.fromEntries(CAST.map(who => [who, new Puppet(who, add('.cast', 'g'), add('.strings', 'path'))]));
  const shadows = CAST.map(() => add('.shadows', 'ellipse'));
  const spring = (pull, drag, now) => ({ now, goal: now, speed: 0, pull, drag });
  const move = { x: spring(130, 20, 0), y: spring(130, 20, 0), zoom: spring(130, 19, 1), grandpa: spring(300, 30, 0) };
  let titled = false, width = 1, height = 1, talking = null, mood = 'plain', target = null, tied = null, fallen = null, loud = 0, frame, last = 0, doing = null;

  const look = (from, to) => Math.sign(cast[to].x - cast[from].x);
  function arrange() {
    if (doing) return;
    move.grandpa.goal = talking || target ? Math.sign(cast[talking ?? target].x) : 0;
    for (const who of CAST) {
      const puppet = cast[who];
      if (who === fallen) puppet.pose(FLOP[who]);
      else if (who === tied) puppet.pose(LIFTED, ...puppet.ties.map((tie, i) => tie.broken && DROP[i]), puppet.ties.some(tie => tie.broken) && { brow: -14, browTurn: -20, open: 1.3 });
      else if (who === talking) puppet.pose(MOODS[mood] ?? MOODS.plain);
      else if (talking) puppet.pose({ lookX: look(who, talking), head: look(who, talking) * 7, brow: -9, open: 1.15, turn: -look(who, talking) * (mood === 'angry' ? 7 : 2) });
      else if (target && target !== who) puppet.pose({ lookX: look(who, target), head: look(who, target) * 5 });
      else puppet.pose(target ? { brow: -14, open: 1.35, squash: 1.03 } : { lookX: { mummy: 1, papa: 0.6, dadi: -1 }[who] });
    }
  }
  function frameUp() {
    if (doing) {
      move.zoom.goal = Math.min(width / (doing.kind === 'board' ? (width > height ? 740 : 830) : 580), height / 765);
      move.x.goal = 0;
      move.y.goal = -332;
      if (calm) for (const s of [move.x, move.y, move.zoom]) s.now = s.goal;
      return;
    }
    const wide = Math.min(width / (height > width ? 655 : 900), height / 735);
    // A tied puppet needs room for its labels.
    move.zoom.goal = target ? (target === tied ? Math.min(width / 780, height / (cast[tied].ties.length > 2 ? 760 : 690)) : Math.min(width / 330, height / 440)) : titled && width > height ? wide * 0.8 : wide;
    move.x.goal = target ? cast[target].x : titled && width > height ? -width * 0.21 / (wide * 0.8) : 0; // the title needs the left side
    move.y.goal = target ? (target === tied ? (cast[tied].ties.length > 2 ? -350 : -315) : -245) : 66 - height / 2 / wide;
    if (calm || !last) for (const s of [move.x, move.y, move.zoom]) s.now = s.goal;
  }

  // The picture of the answer. Once it is over only the syrup keeps moving, so nothing is drawn for nothing.
  function doIt(time) {
    const t = calm ? LONG : Math.max(0, time - doing.from), puppet = cast[doing.who];
    if (doing.over && doing.kind !== 'pour') return;
    doing.over = t > LONG;
    const now = DOES[doing.kind](doing.m, doing, t, calm ? 0 : time), front = $('.does.front');
    $('.does.back').innerHTML = now.back ?? '';
    // At the bus stop the puppet stands before the bus, until it is inside.
    if (now.over) $('.cast').before(front); else $('.cast').after(front);
    front.innerHTML = now.front + (doing.m.at === 'right' ? petals(t - 2.3) : '');
    puppet.x = now.x;
    if (doing.face !== now.face) puppet.pose(FEEL[doing.face = now.face]);
    puppet.goal.y = now.y;
  }

  function draw(ms) {
    frame = requestAnimationFrame(draw);
    const time = ms / 1000;
    if (doing) doIt(time);
    let left = Math.min(0.05, time - last);
    last = time;
    // Small steps keep the stiff springs steady on slow phones.
    for (; left > 0; left -= 1 / 120) {
      const dt = Math.min(left, 1 / 120);
      for (const s of Object.values(move)) { s.speed += ((s.goal - s.now) * s.pull - s.speed * s.drag) * dt; s.now += s.speed * dt; }
      for (const who of CAST) cast[who].step(dt, calm);
    }
    const blinker = !fallen && time % 3.7 < 0.12 ? CAST[Math.floor(time / 3.7) % 3] : null;
    CAST.forEach((who, i) => {
      const puppet = cast[who], open = puppet.now.open, acting = who === talking;
      if (blinker === who) puppet.now.open = 0;
      puppet.goal.jaw = acting ? Math.min(1, loud * 1.25) : who === fallen ? FLOP[who].jaw : 0;
      puppet.draw(calm ? 0 : time, acting ? loud * (calm ? 0.25 : 1) : 0);
      puppet.now.open = open;
      shadows[i].setAttribute('cx', puppet.x);
    });
    grandpa.forEach(el => el.setAttribute('cx', move.grandpa.now * 9));
    cam.setAttribute('transform', `translate(${width / 2} ${height / 2}) scale(${move.zoom.now}) translate(${-move.x.now} ${-move.y.now})`);
  }

  const find = key => tied && cast[tied].ties.find(tie => tie.key === key);
  function write(tie, label, colour) {
    tie.label = label;
    tie.line.setAttribute('stroke', colour);
    tie.line.setAttribute('stroke-width', 6);
    tie.tag.innerHTML = `<rect y="0" height="68" rx="8" stroke="#35101b" stroke-width="4" fill="${colour}"/><text y="50" fill="${colour === '#ffc940' ? '#35101b' : '#fff'}"></text>`;
    const [box, text] = tie.tag.children;
    text.textContent = label;
    // Long labels shrink, so two hands' labels never meet.
    const wide = text.getBBox().width, fit = Math.min(1, 240 / wide);
    text.style.fontSize = `${46 * fit}px`;
    box.setAttribute('width', wide * fit + 36);
    box.setAttribute('x', -(wide * fit + 36) / 2);
  }

  const stage = {
    title(on) { titled = on; frameUp(); },
    focus(who) { target = cast[who] ? who : null; arrange(); frameUp(); },
    speak(who, feeling) { if (!cast[who]) return; talking = who; mood = feeling; fallen = null; arrange(); },
    level(v) { loud = v; },
    quiet() { talking = null; loud = 0; arrange(); },
    strings(who, facts) {
      stage.clearStrings();
      if (!cast[who]) return;
      tied = who;
      cast[who].ties = facts.slice(0, TAGS.length).map(({ key, label }) => {
        const tie = { key, broken: false, line: add('.tags', 'path'), tag: add('.tags', 'g') };
        tie.line.setAttribute('fill', 'none');
        write(tie, label, '#ffc940');
        return tie;
      });
      arrange();
      frameUp();
    },
    async snap(key) {
      const tie = find(key);
      if (!tie) return;
      tie.broken = true;
      write(tie, tie.label, '#d61f2c');
      if (!calm) Object.assign(cast[tied].speed, { y: 260, turn: 60 });
      arrange();
      await wait(700);
    },
    async tie(key, label) {
      const tie = find(key);
      if (!tie) return;
      words.replaceChildren();
      fallen = null;
      tie.broken = false;
      write(tie, label ?? tie.label, '#1f9d57');
      if (!calm) cast[tied].speed.y = -420;
      arrange();
      await wait(700);
    },
    async shrink(texts) {
      let left = [];
      const hang = text => { left = text.split(' ').map(word => Object.assign(document.createElement('span'), { textContent: word })); words.replaceChildren(...left); };
      hang(texts[0]);
      for (const text of texts.slice(1)) {
        await wait(700);
        // Skipped or replayed: these words are no longer on the stage.
        if (left[0]?.parentNode !== words) return;
        const next = text.split(' '), kept = left.filter(span => span.textContent === next[0] && next.shift());
        for (const span of left) if (!kept.includes(span)) span.classList.add('gone');
        await wait(calm ? 100 : 700);
        if (left[0]?.parentNode !== words) return;
        if (next.length) hang(text); // the piece was cut inside a word
        else { left = kept; words.replaceChildren(...left); }
      }
      await wait(500);
    },
    /** Does literally what the answer says. kind: pour, wait, pay or board. amount null is a shrug. The end of it stays up until unact(). */
    async act({ kind, unit, amount, low, high }) {
      if (!DOES[kind] || !box.isConnected) return;
      stage.unact();
      stage.clearStrings();
      stage.quiet();
      const who = DOER[kind], text = saying(amount, unit), wide = Math.max(120, text.length * 30 + 40), size = Math.min(1, 540 / wide);
      doing = { kind, unit, low, high, amount: amount ?? 0, who, from: performance.now() / 1000, m: { ...measure({ kind, amount, low, high }), first: low / high } };
      CAST.forEach((name, i) => { for (const el of [cast[name].group, cast[name].strings, shadows[i]]) el.style.display = name === who ? '' : 'none'; });
      const label = add('.tags', 'g');
      label.setAttribute('transform', `translate(0 -600) scale(${size})`);
      label.innerHTML = `<path d="M-${wide / 2}-36H${wide / 2}V36H-${wide / 2}Z" fill="#fff1cf" stroke="#c97f0c" stroke-width="6" stroke-linejoin="round"/><text y="17" font-size="50" fill="#2a0714">${text}</text>`;
      doing.label = label;
      frameUp();
      await new Promise(done => { doing.done = done; setTimeout(done, LONG * 1000); });
    },
    unact() {
      if (!doing) return;
      doing.done?.();
      doing.label.remove();
      doing = null;
      $('.cast').after($('.does.front'));
      for (const el of box.querySelectorAll('.does')) el.replaceChildren();
      CAST.forEach((name, i) => { for (const el of [cast[name].group, cast[name].strings, shadows[i]]) el.style.display = ''; });
      stage.resize();
    },
    async fall(who) {
      if (!cast[who]) return;
      fallen = who;
      arrange();
      await wait(900);
    },
    spell(text) { if (words.children.length) words.replaceChildren(Object.assign(document.createElement('span'), { textContent: text, className: 'good' })); },
    async bow(who) {
      if (!cast[who]) return;
      fallen = null;
      words.replaceChildren();
      cast[who].pose(who === tied && LIFTED, { squash: 0.84, head: 0, nod: 44, lookY: 1, open: 0.3 });
      await wait(800);
      arrange();
      await wait(500);
    },
    clearStrings() {
      if (tied) for (const { line, tag } of cast[tied].ties) { line.remove(); tag.remove(); }
      if (tied) cast[tied].ties = [];
      tied = fallen = null;
      words.replaceChildren();
      arrange();
      frameUp();
    },
    resize() {
      width = root.clientWidth || 1;
      const full = root.clientHeight || 1;
      height = full - Math.min(under(), full * 0.6); // what the page covers at the bottom only shows the floor
      const gap = height > width ? 212 : 300;
      cast.mummy.x = -gap;
      cast.dadi.x = gap;
      const side = Math.max(34, Math.min(width * 0.1, 150)), top = Math.max(38, height * 0.09);
      const red = i => (i % 2 ? '#8d0d2b' : '#b31537');
      const drape = flip => `<g transform="translate(${flip > 0 ? 0 : width} 0) scale(${flip} 1)">${[0, 1, 2, 3].map(i => {
        const a = side * i / 4, b = side * (i + 1) / 4;
        return `<path d="M${a} 0H${b + 1}Q${b * 0.55} ${full * 0.62} ${b * 0.8} ${full}H${a * 0.8}Q${a * 0.55} ${full * 0.62} ${a} 0Z" fill="${red(i)}"/>`;
      }).join('')}<path d="M0 ${full * 0.6}H${side * 0.62}V${full * 0.6 + 13}H0Z" fill="#ffd264"/></g>`;
      const n = Math.max(5, Math.round(width / 130)), w = width / n;
      $('.curtains').innerHTML = drape(1) + drape(-1) + Array.from({ length: n }, (_, i) =>
        `<path d="M${i * w} 0H${(i + 1) * w}V${top * 0.5}Q${(i + 0.5) * w} ${top * 1.7} ${i * w} ${top * 0.5}Z" fill="${red(i)}" stroke="#ffd264" stroke-width="4"/>`).join('') + `<path d="M0 0H${width}V9H0Z" fill="#ffd264"/>`;
      shadows.forEach(el => { el.setAttribute('rx', 128); el.setAttribute('ry', 15); el.setAttribute('cy', 10); });
      arrange();
      frameUp();
    },
    dispose() { doing?.done?.(); cancelAnimationFrame(frame); box.remove(); },
  };
  // Anything else the puppets are asked to do ends the answer first.
  for (const name of ['speak', 'strings', 'fall', 'bow']) { const run = stage[name]; stage[name] = (...a) => { stage.unact(); return run(...a); }; }
  stage.resize();
  frame = requestAnimationFrame(draw);
  return stage;
}
