// The backup stage: flat cut-out string puppets in SVG. Same interface as stage.js.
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

// One puppet as a still picture, for the title and end cards.
export function portrait(who, mood = 'plain', look = 0) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-150 -500 300 390');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax');
  svg.innerHTML = '<g/>';
  const puppet = new Puppet(who, svg.firstChild);
  puppet.pose(MOODS[mood], { lookX: look, jaw: mood === 'angry' ? 0.8 : 0 });
  puppet.now = puppet.goal;
  puppet.draw();
  return svg;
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
  <path d="M-1600-1500H1600V0H-1600Z" fill="#0d5555"/>
  ${Array.from({ length: 24 }, (_, i) => `<path d="M${-1150 + i * 100}-1500V0" stroke="#0a4949" stroke-width="44"/>`).join('')}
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
  <path d="M-1600 0H1600V600H-1600Z" fill="#5c0f22"/><path d="M-1600 0H1600V11H-1600Z" fill="#e9a92f"/>
  ${Array.from({ length: 17 }, (_, i) => `<path d="M${-960 + i * 120} 34l34 17l-34 17l-34-17Z" fill="#e9a92f" opacity=".75"/>`).join('')}`;

const CSS = `.flat{position:absolute;inset:0;overflow:hidden;background:#083a3e}.flat svg{position:absolute;inset:0;width:100%;height:100%;display:block}
  .flat .shade{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,#0000 45%,#1a0310b3)}
  .flat .tags{font:700 46px Mukta,sans-serif;text-anchor:middle;transition:opacity .3s}.flat:has(.words span) .tags{opacity:.12}
  .flat .words{position:absolute;inset:14% 6% auto;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 18px;font:700 clamp(30px,5vw,68px)/1.2 Mukta,sans-serif}
  .flat .words span{padding:2px 16px;background:#fff0c9;color:#35101b;border-radius:4px;box-shadow:0 6px 16px #0008;transition:transform .7s cubic-bezier(.5,0,1,.6),opacity .7s}
  .flat .words .gone{transform:translateY(60vh) rotate(24deg);opacity:0}`;

export async function createStage(root, { calm = false } = {}) {
  const box = document.createElement('div');
  box.className = 'flat';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<style>${CSS}</style><svg class="film"><g class="cam">${SET}<g class="strings" fill="none" stroke="#fff3d3" stroke-width="2.4" opacity=".85"></g>
    <g class="shadows" fill="#2b0410" opacity=".55"></g><g class="cast"></g><g class="tags"></g></g>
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
  let width = 1, height = 1, talking = null, mood = 'plain', target = null, tied = null, fallen = null, loud = 0, frame, last = 0;

  const look = (from, to) => Math.sign(cast[to].x - cast[from].x);
  function arrange() {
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
    const wide = Math.min(width / (height > width ? 655 : 900), height / 735);
    // A tied puppet needs room for its labels.
    move.zoom.goal = target ? (target === tied ? Math.min(width / 780, height / (cast[tied].ties.length > 2 ? 760 : 690)) : Math.min(width / 330, height / 440)) : wide;
    move.x.goal = target ? cast[target].x : 0;
    move.y.goal = target ? (target === tied ? (cast[tied].ties.length > 2 ? -350 : -315) : -245) : 66 - height / 2 / wide;
    if (calm || !last) for (const s of [move.x, move.y, move.zoom]) s.now = s.goal;
  }

  function draw(ms) {
    frame = requestAnimationFrame(draw);
    if (root.closest('[inert]')) return; // hidden behind the title or end card
    const time = ms / 1000;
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
    async fall(who) {
      if (!cast[who]) return;
      fallen = who;
      arrange();
      await wait(900);
    },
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
      height = root.clientHeight || 1;
      const gap = height > width ? 212 : 300;
      cast.mummy.x = -gap;
      cast.dadi.x = gap;
      const side = Math.max(34, Math.min(width * 0.1, 150)), top = Math.max(38, height * 0.09);
      const red = i => (i % 2 ? '#8d0d2b' : '#b31537');
      const drape = flip => `<g transform="translate(${flip > 0 ? 0 : width} 0) scale(${flip} 1)">${[0, 1, 2, 3].map(i => {
        const a = side * i / 4, b = side * (i + 1) / 4;
        return `<path d="M${a} 0H${b + 1}Q${b * 0.55} ${height * 0.62} ${b * 0.8} ${height}H${a * 0.8}Q${a * 0.55} ${height * 0.62} ${a} 0Z" fill="${red(i)}"/>`;
      }).join('')}<path d="M0 ${height * 0.6}H${side * 0.62}V${height * 0.6 + 13}H0Z" fill="#ffd264"/></g>`;
      const n = Math.max(5, Math.round(width / 130)), w = width / n;
      $('.curtains').innerHTML = drape(1) + drape(-1) + Array.from({ length: n }, (_, i) =>
        `<path d="M${i * w} 0H${(i + 1) * w}V${top * 0.5}Q${(i + 0.5) * w} ${top * 1.7} ${i * w} ${top * 0.5}Z" fill="${red(i)}" stroke="#ffd264" stroke-width="4"/>`).join('') + `<path d="M0 0H${width}V9H0Z" fill="#ffd264"/>`;
      shadows.forEach(el => { el.setAttribute('rx', 128); el.setAttribute('ry', 15); el.setAttribute('cy', 10); });
      arrange();
      frameUp();
    },
    dispose() { cancelAnimationFrame(frame); box.remove(); },
  };
  stage.resize();
  frame = requestAnimationFrame(draw);
  return stage;
}
