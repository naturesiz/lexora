// Shared figures for the scene scripts.
const INK = '#1d1a22'
export const arm = (d, c, x, y, skin) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="12" fill="${skin}"/>`
export const faces = {
  worry: ['M-20-239l13-7M20-239l-13-7', 'M-9-204q9-8 18 0'],
  flat: ['M-20-243h13M20-243h-13', 'M-9-206h18'],
  joy: ['M-21-247q7-6 14 0M21-247q-7-6-14 0', 'M-14-212q14 20 28 0z'],
  smile: ['M-20-245h13M20-245h-13', 'M-11-209q11 10 22 0'],
  sad: ['M-21-240l13-8M21-240l-13-8', 'M-12-201q12-13 24 0'],
  angry: ['M-22-247l15 7M22-247l-15 7', 'M-11-203q11-9 22 0'],
  wow: ['M-21-249q7-7 14 0M21-249q-7-7-14 0', 'M0-213q8 0 8 8t-8 8-8-8 8-8z'],
  sleep: ['M-20-229q7 6 14 0M20-229q-7 6-14 0', 'M-6-207q6 4 12 0'],
  effort: ['M-20-240l13 5M20-240l-13 5', 'M-11-208h22v7h-22z'],
}
export const hairs = {
  short: 'M-38-232q-4-44 38-44 42 0 38 44-8-22-22-24-28 6-46-4-6 12-8 28z',
  bun: 'M-38-226q-6-50 38-50 44 0 38 50-6-26-20-30-24 8-40 2-12 8-16 28zM-14-272a15 15 0 1 1 28 0z',
  curl: 'M-40-222q-12-14 0-26-4-20 16-22 8-14 26-6 22-6 28 12 18 8 10 24 8 12-2 20-4-22-18-26-22 8-38 0-16 4-22 24z',
  long: 'M-40-170q-10-108 40-106 50-2 40 106l-14 2q4-60-10-84-22 10-36 0-12 26-6 84z',
}
/** One person, feet at (x, y), about 275 units tall at scale 1. */
export function person(x, y, s, o) {
  const f = faces[o.face], g = o.gaze ?? 0, l = o.left ?? -17, r = o.right ?? 17
  return `<g transform="translate(${x} ${y}) scale(${o.flip ? -s : s} ${s})">
<path d="M-15-96L${l}-8M15-96L${r}-8" stroke="${o.pants ?? '#26313f'}" stroke-width="25" stroke-linecap="round"/>
<path d="M${l - 13}-1q2-16 18-13l12 13zM${r - 11}-1q2-16 18-13l12 13z" fill="#151b24"/>
<path d="M-40-172Q-34-187 0-188 34-187 40-172L35-86Q0-78-35-86Z" fill="${o.top}"/><path d="M-11-204h22v18q-11 9-22 0z" fill="${o.skin}"/>
${o.hair === 'long' ? `<path d="${hairs.long}" fill="${o.hc}"/>` : ''}<ellipse cy="-230" rx="34" ry="38" fill="${o.skin}"/><circle cx="-35" cy="-227" r="7" fill="${o.skin}"/><circle cx="35" cy="-227" r="7" fill="${o.skin}"/>
<path d="${hairs[o.hair === 'long' ? 'short' : o.hair]}" fill="${o.hc}"/>
<g transform="translate(${g} 0)">${o.face === 'sleep' ? '' : `<ellipse cx="-13" cy="-229" rx="4" ry="5" fill="${INK}"/><ellipse cx="13" cy="-229" rx="4" ry="5" fill="${INK}"/>`}
<path d="${f[0]}" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/><path d="${f[1]}" stroke="#5a2222" stroke-width="3.5" fill="${/z$/.test(f[1]) ? '#7c2a2a' : 'none'}" stroke-linecap="round"/></g>${o.arms ?? ''}</g>`
}
export const bubble = (x, y, w, h, body, dots) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="#fff"/>${dots.map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}" fill="#fff"/>`).join('')}${body}`
export const tick = (x, y, s = 1) => `<path d="M${x - 12 * s} ${y}l${9 * s} ${10 * s} ${17 * s}-${21 * s}" fill="none" stroke="#1d7a52" stroke-width="${7 * s}" stroke-linecap="round" stroke-linejoin="round"/>`
export const cross = (x, y, s = 1) => `<path d="M${x - 10 * s} ${y - 10 * s}l${20 * s} ${20 * s}m0-${20 * s}l-${20 * s} ${20 * s}" stroke="#c0392b" stroke-width="${7 * s}" stroke-linecap="round"/>`
export const stroke = (d, c, w, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
export const move = (name, frames, origin = '0 0', ease = 'ease-in-out') => `@keyframes ${name}{${frames}}.play .${name}{transform-origin:${origin};animation:${name} 4s ${ease} both}`

export const A = { skin: '#f0c39f', top: '#d8503f', hair: 'long', hc: '#3a2218' }
export const B = { skin: '#b87850', top: '#2a7d5f', hair: 'curl', hc: '#241716', pants: '#1c3d63' }
export const C = { skin: '#e2a87f', top: '#23395b', hair: 'short', hc: '#6b3b1f' }

/* ---------- Compact kit for the vocabulary scenes (words.mjs) ---------- */
export const D = { skin: '#8d5a3b', top: '#e0a526', hair: 'bun', hc: '#1d1512', pants: '#3a3357' }
export const E = { skin: '#f0c39f', top: '#6b5aa8', hair: 'curl', hc: '#c9c3bd', pants: '#4a4256' }
export const F = { skin: '#e8b48c', top: '#1f8a8a', hair: 'bun', hc: '#8a3b1e', pants: '#26313f' }

// Right arm in body coordinates: elbow path and hand. The left arm is the mirror image.
const reach = {
  down: ['34-164L52-126 42-94', 41, -88], fwd: ['34-164L62-140 92-140', 98, -140], up: ['34-164L68-194 66-232', 66, -238],
  wave: ['34-164L72-176 96-204', 100, -209], point: ['34-164L70-160 104-170', 110, -171], hip: ['34-164L66-138 38-112', 33, -110],
  chin: ['34-164L60-138 20-188', 14, -193], ear: ['34-164L68-172 46-218', 42, -224], chest: ['34-164L56-130 14-130', 8, -131],
  low: ['34-164L58-130 80-108', 84, -103], table: ['34-164L58-124 40-116', 34, -114],
}
const mirror = d => 'M' + d.replace(/(^|L|(?<=\d) )(-?\d+)/g, (_, sep, x) => sep + -x)
/** p('A', x, 'down,wave', 'joy', { flip }) — arms are left,right as seen on screen before flipping. */
const people = { A, B, C, D, E, F }
export function p(who, x, arms = 'down,down', face = 'smile', o = {}) {
  const w = { ...people[who], ...o }
  const [l, r] = arms.split(',')
  const draw = (k, left) => {
    if (!reach[k]) return ''
    const [d, hx, hy] = reach[k]
    return arm(left ? mirror(d) : 'M' + d, w.top, left ? -hx : hx, hy, w.skin)
  }
  return person(x, o.y ?? 234, o.s ?? .78, { ...w, face, arms: draw(l, true) + draw(r, false) + (o.extra ?? '') })
}

export const at = (x, y, body, s = 1, r = 0) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s === 1 ? '' : ` scale(${s})`}">${body}</g>`
const f = (d, c, extra = '') => `<path d="${d}" fill="${c}"${extra}/>`
export const fill = f
const c = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`
export const dot = c
const r = (x, y, w, h, col, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''} fill="${col}"/>`
export const rect = r
const l = (d, col = INK, w = 5) => stroke(d, col, w)
export const line = l

const walls = {
  sand: ['#f4d9b8', '#c98f5b'], teal: ['#2a7a80', '#17474d'], sky: ['#bfe0ef', '#7fb069'], rose: ['#f3c3b4', '#b8654c'], mint: ['#cfe6da', '#83b39c'],
  night: ['#1d2f4f', '#122036'], lilac: ['#d9d0ea', '#8f80b5'], sun: ['#f9d77e', '#d59a3a'], grey: ['#d5dbe3', '#8d98a8'], cream: ['#f7ecd3', '#c9a877'],
  red: ['#e2725b', '#9c3d2b'], blue: ['#8fb8dc', '#4b77a5'],
}
export const bg = (n, y = 206) => f('M0 0h600v240H0z', walls[n][0]) + f(`M0 ${y}h600v${240 - y}H0z`, walls[n][1])
export const split = (a, b) => f('M0 0h300v240H0z', walls[a][0]) + f('M300 0h300v240H300z', walls[b][0]) + f('M0 206h300v34H0z', walls[a][1]) + f('M300 206h300v34H300z', walls[b][1]) + r(297, 0, 6, 240, '#fff')
export const hills = f('M0 206V150q70-50 150-10 90-70 190-6 90-46 160 4 60-30 100-6v74z', '#5f9a5a', ' opacity=".55"')

/* Props. The origin is the middle of the base unless noted. */
export const prop = {
  table: (w = 200, col = '#a4693d') => r(-w / 2, -62, w, 12, col, 3) + r(-w / 2 + 12, -50, 10, 52, '#7d4d2a') + r(w / 2 - 22, -50, 10, 52, '#7d4d2a'),
  desk: (w = 200, col = '#a4693d') => r(-w / 2, -80, w, 12, col, 3) + r(-w / 2 + 6, -68, w - 12, 72, '#7d4d2a'),
  plate: (body = '') => `<ellipse cx="0" cy="-3" rx="40" ry="8" fill="#fff"/><ellipse cx="0" cy="-5" rx="26" ry="4" fill="#dfe5ea"/>${body}`,
  apple: (col = '#d8503f') => f('M0-32q-20-7-20 13 2 20 20 20t20-20q0-20-20-13z', col) + l('M0-32q0-9 8-12', '#5e3a24', 4) + f('M4-38q10-7 16 2-9 5-16-2z', '#4f8f4a'),
  bread: () => f('M-26 0v-18q-8-16 10-18h32q18 2 10 18V0z', '#d99a4e') + l('M-12-28v14M2-28v14M16-28v14', '#a8692a', 4),
  fish: () => f('M-34-12q30-26 56 0l14-12v24l-14-12q-26 26-56 0z', '#5fa3c4') + c(-20, -14, 3, INK),
  pot: () => r(-34, -40, 68, 40, '#c94f3d', 8) + r(-40, -44, 80, 8, '#8f3325', 4) + l('M-44-28h-8M44-28h8', '#8f3325', 7),
  cup: (col = '#d8503f') => r(-14, -28, 28, 28, col, 5) + l('M14-22q12 0 10 8-2 8-10 8', col, 5),
  glass: (level = 24, col = '#5fb6dc') => f(`M-15-${level}h30L12 0h-24z`, col) + l('M-18-42L-13 0H13L18-42', '#ffffff', 4),
  book: (col = '#d8503f') => r(-18, -48, 36, 48, col, 3) + r(-18, -48, 7, 48, '#00000033') + r(-6, -38, 18, 5, '#fff'),
  open: () => f('M0-4q-22-14-46-6v-34q24-8 46 6zM0-4q22-14 46-6v-34q-24-8-46 6z', '#fff') + l('M-36-34q14-3 26 2M-36-24q14-3 26 2M36-34q-14-3-26 2M36-24q-14-3-26 2', '#8aa0ad', 3) + l('M0-38v34', '#c9b79a', 3),
  box: (col = '#c98f5b') => r(-32, -46, 64, 46, col, 2) + r(-6, -46, 12, 46, '#e8c79a') + r(-32, -46, 64, 8, '#a8713f'),
  case: (col = '#2f6f9f') => r(-32, -52, 64, 50, col, 8) + l('M-12-52v-12h24v12', INK, 5) + r(-20, -52, 6, 50, '#00000033') + r(14, -52, 6, 50, '#00000033'),
  bag: (col = '#d8503f') => f('M-26 0l4-44h44l4 44z', col) + l('M-10-44q0-16 10-16t10 16', INK, 4),
  coin: (s = 14) => c(0, 0, s, '#e0a526') + c(0, 0, s * .7, '#f7cf5e'),
  coins: n => Array.from({ length: n }, (_, i) => `<ellipse cx="0" cy="${-6 - i * 9}" rx="20" ry="7" fill="#b87d1c"/><ellipse cx="0" cy="${-9 - i * 9}" rx="20" ry="7" fill="#f2c14b"/>`).join(''),
  note: () => r(-26, -15, 52, 30, '#6fae73', 4) + c(0, 0, 8, '#d9efd6'),
  car: (col = '#d8503f') => f('M-70-14v-18q2-8 14-9l16-20q4-5 12-5h34q8 0 13 6l16 19q30 2 32 12v15z', col) + f('M-32-42l12-14h12v14zM-2-56h16l13 14H-2z', '#d9f0f7') + c(-38, -12, 13, INK) + c(-38, -12, 5, '#cfd8dc') + c(38, -12, 13, INK) + c(38, -12, 5, '#cfd8dc'),
  bus: (col = '#e0a526') => r(-86, -80, 172, 66, col, 10) + [-74, -40, -6, 28].map(x => r(x, -68, 28, 24, '#d9f0f7', 3)).join('') + r(62, -68, 18, 46, '#d9f0f7', 3) + c(-50, -12, 14, INK) + c(48, -12, 14, INK) + c(-50, -12, 5, '#cfd8dc') + c(48, -12, 5, '#cfd8dc'),
  plane: (col = '#fff') => f('M-80-6q-10-14 6-16h90q44 2 58 14-16 12-58 12h-84q-8 0-12-10z', col) + f('M-10-8L-44 30h20L30-6zM-74-20l-16-28h18l22 26z', '#d8503f') + [-30, -10, 10, 30].map(x => c(x, -14, 4, '#5fa3c4')).join(''),
  boat: (col = '#d8503f') => f('M-60-22h120l-20 24h-80z', col) + l('M0-24v-86', '#6b4a2f', 6) + f('M6-108l48 72H6zM-6-96v60h-34z', '#fff'),
  train: () => r(-90, -64, 180, 52, '#2f6f9f', 12) + [-74, -36, 2, 40].map(x => r(x, -54, 28, 20, '#d9f0f7', 4)).join('') + r(-90, -28, 180, 6, '#e0a526') + [-60, -20, 20, 60].map(x => c(x, -10, 9, INK)).join(''),
  bike: () => l('M-30-18L-8-44H22L30-18M-8-44L4-18-30-18M4-18L22-44M22-44v-10h10', '#d8503f', 5) + `<circle cx="-30" cy="-18" r="17" fill="none" stroke="${INK}" stroke-width="5"/><circle cx="30" cy="-18" r="17" fill="none" stroke="${INK}" stroke-width="5"/>`,
  house: (col = '#f2d6a2', roof = '#b34a35') => r(-42, -64, 84, 64, col) + f('M-54-62L0-108 54-62z', roof) + r(-10, -34, 22, 34, '#6b4a2f') + r(-34, -48, 18, 18, '#7cc4e0') + r(18, -48, 18, 18, '#7cc4e0'),
  tower: (w = 60, h = 130, col = '#6c7f99') => r(-w / 2, -h, w, h, col) + Array.from({ length: Math.floor((h - 16) / 22) }, (_, i) => r(-w / 2 + 9, -h + 12 + i * 22, w / 2 - 14, 11, '#f7dd8e') + r(5, -h + 12 + i * 22, w / 2 - 14, 11, '#f7dd8e')).join(''),
  factory: () => r(-60, -56, 120, 56, '#8a5a4a') + f('M-60-56l24-22v22l24-22v22l24-22v22z', '#a86c58') + r(34, -100, 18, 60, '#6b4438') + r(-44, -34, 20, 18, '#f7dd8e') + r(-10, -34, 20, 18, '#f7dd8e'),
  shop: (col = '#d8503f') => r(-60, -96, 120, 96, '#f5e6c8') + r(-50, -58, 58, 40, '#a8dbe8') + r(18, -58, 28, 58, '#6b4a2f') + [0, 1, 2, 3, 4, 5].map(i => f(`M${-66 + i * 22}-96h22v18q-11 10-22 0z`, i % 2 ? '#fff' : col)).join(''),
  tree: (s = 1) => r(-7, -50, 14, 50, '#7a5233') + c(0, -78, 34, '#4f8f4a') + c(-22, -62, 22, '#5fa257') + c(22, -62, 22, '#437c3f'),
  plant: () => f('M-18-26h36l-6 26h-24z', '#c0592b') + f('M0-26q-30-10-24-44 22 8 24 34 0-32 22-40 10 34-22 50z', '#4f8f4a'),
  flower: (col = '#d8503f') => l('M0 0v-40', '#4f8f4a', 5) + [0, 72, 144, 216, 288].map(a => `<circle cx="0" cy="-54" r="9" fill="${col}" transform="rotate(${a} 0 -44)"/>`).join('') + c(0, -44, 8, '#f7cf5e'),
  door: (col = '#a3452c') => r(-34, -130, 68, 130, '#5e3a24', 3) + r(-28, -124, 56, 124, col, 2) + r(-18, -112, 36, 40, '#00000022') + r(-18, -60, 36, 46, '#00000022') + c(18, -62, 5, '#f7cf5e'),
  window: (body = '') => r(-48, -44, 96, 88, '#fff', 4) + r(-42, -38, 84, 76, '#9fd3ea') + body + l('M0-38v76M-42 0h84', '#fff', 5),
  bed: () => r(-90, -34, 180, 24, '#fff', 8) + r(-40, -44, 130, 34, '#4b77a5', 10) + r(-98, -80, 12, 80, '#7d4d2a', 4) + r(88, -50, 10, 50, '#7d4d2a', 4) + r(-84, -52, 44, 20, '#f7ecd3', 9),
  sofa: (col = '#6b5aa8') => r(-80, -78, 160, 60, col, 16) + r(-92, -52, 26, 44, col, 12) + r(66, -52, 26, 44, col, 12) + r(-68, -38, 136, 24, '#8f80c4', 8) + r(-80, -10, 12, 10, INK) + r(68, -10, 12, 10, INK),
  chair: (col = '#7d4d2a') => r(-22, -92, 10, 92, col, 3) + r(-22, -48, 46, 10, col, 3) + r(16, -48, 8, 48, col, 3),
  laptop: (body = '') => r(-36, -50, 72, 46, '#26313f', 5) + r(-31, -45, 62, 36, '#d9f0f7') + r(-46, -5, 92, 6, '#8d98a8', 3) + body,
  phone: (body = '') => r(-20, -38, 40, 76, '#141b22', 8) + r(-15, -30, 30, 58, '#eaf4f2', 3) + body,
  screen: (body = '', w = 150) => r(-w / 2, -58, w, 100, '#26313f', 6) + r(-w / 2 + 7, -51, w - 14, 86, '#f4f7f8', 2) + body,
  board: (body = '') => r(-90, -58, 180, 112, '#8a5a3a', 4) + r(-83, -51, 166, 98, '#2c5d4f') + body,
  clock: (h, m, s = 30) => c(0, 0, s, INK) + c(0, 0, s * .86, '#fff') + `<path d="M0 0V${-s * .45}" stroke="${INK}" stroke-width="5" stroke-linecap="round" transform="rotate(${h * 30 + m / 2})"/><path d="M0 0V${-s * .68}" stroke="#d8503f" stroke-width="4" stroke-linecap="round" transform="rotate(${m * 6})"/>` + c(0, 0, 3, INK),
  /** Seven cells; `on` lists marked days, `hot` one highlighted day. */
  week: (on = [], hot = -1, mark = 'tick') => r(-126, -34, 252, 68, '#fff', 8) + r(-126, -34, 252, 16, '#d8503f', 8) + Array.from({ length: 7 }, (_, i) => r(-120 + i * 34.5, -12, 31, 38, i === hot ? '#f7cf5e' : '#e8edf0', 4) + (on.includes(i) ? (mark === 'tick' ? tick(-104 + i * 34.5, 6, .8) : mark === 'x' ? cross(-104 + i * 34.5, 7, .7) : at(-104 + i * 34.5, 18, mark, .55)) : '')).join(''),
  page: (body = '', w = 64) => r(-w / 2, -84, w, 84, '#fff', 3) + (body || l(`M${-w / 2 + 10}-68h${w - 20}M${-w / 2 + 10}-54h${w - 20}M${-w / 2 + 10}-40h${w - 20}M${-w / 2 + 10}-26h${w - 34}`, '#8aa0ad', 4)),
  letter: () => r(-28, -20, 56, 40, '#fff', 3) + l('M-26-17L0 4 26-17', '#8aa0ad', 4),
  bulb: (on = true) => c(0, -12, 20, on ? '#f7cf5e' : '#cfd8dc') + r(-9, 6, 18, 12, '#6b7785', 3) + (on ? l('M0-42v-10M28-20l9-5M-28-20l-9-5M20-36l6-8M-20-36l-6-8', '#f2a51f', 4) : ''),
  gear: (col = '#6b7785', s = 22) => [0, 45, 90, 135].map(a => `<rect x="${-s * .22}" y="${-s * 1.25}" width="${s * .44}" height="${s * 2.5}" rx="2" fill="${col}" transform="rotate(${a})"/>`).join('') + c(0, 0, s, col) + c(0, 0, s * .4, '#fff'),
  sun: (s = 26) => c(0, 0, s, '#f7b733') + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M0 ${-s - 7}v-9" stroke="#f7b733" stroke-width="5" stroke-linecap="round" transform="rotate(${a})"/>`).join(''),
  moon: () => f('M8-24a26 26 0 1 0 18 34 20 20 0 0 1-18-34z', '#f4ecd0'),
  cloud: (col = '#fff') => f('M-40 12q-16-2-14-16 2-14 18-13 4-19 24-19 18 0 23 16 20-3 24 12 2 18-15 20z', col),
  rain: (n = 5, h = 16) => Array.from({ length: n }, (_, i) => l(`M${-32 + i * 16} ${22 + (i % 2) * 8}l-4 ${h}`, '#4a90c0', 4)).join(''),
  umbrella: (col = '#d8503f') => f('M-44 0q4-44 44-46 40 2 44 46-11-9-22 0-11-9-22 0-11-9-22 0-11-9-22 0z', col) + l('M0-2v54q0 10-10 8', INK, 5),
  fire: (s = 1) => f('M0-56q28 24 18 44 8-4 8-14 16 40-26 40-40-2-24-42 4 10 10 10-4-20 14-38z', '#ef7d31') + f('M0-24q14 14 8 24-12 8-18-2-2-10 10-22z', '#f7cf5e'),
  trophy: () => f('M-22-66h44q2 34-22 40-24-6-22-40z', '#e0a526') + l('M-22-58q-16 0-12 14 4 8 14 8M22-58q16 0 12 14-4 8-14 8', '#e0a526', 5) + r(-5, -28, 10, 16, '#b87d1c') + r(-20, -12, 40, 12, '#6b4a2f', 2),
  medal: (col = '#e0a526') => f('M-14-40l10 26h8l10-26z', '#2f6f9f') + c(0, 0, 18, col) + f('M0-10l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z', '#fff'),
  star: (col = '#f7cf5e', s = 1) => f(`M0-${20 * s}l${6 * s} ${13 * s} ${14 * s} ${2 * s}-${10 * s} ${10 * s} ${3 * s} ${14 * s}-${13 * s}-${7 * s}-${13 * s} ${7 * s} ${3 * s}-${14 * s}-${10 * s}-${10 * s} ${14 * s}-${2 * s}z`, col),
  heart: (col = '#d8503f') => f('M0 18q-32-20-24-36 10-12 24 3 14-15 24-3 8 16-24 36z', col),
  bars: (hs, col = '#2f6f9f', w = 22) => hs.map((h, i) => r(i * (w + 8), -h, w, h, Array.isArray(col) ? col[i] : col, 2)).join(''),
  scale: (tilt = 0, a = '', b = '') => r(-4, -110, 8, 104, '#7a5a2a') + f('M-34 0q4-12 34-12t34 12z', '#5e431d') + `<path d="M-80 ${-108 - tilt}L80 ${-108 + tilt}" stroke="#a8782c" stroke-width="8" stroke-linecap="round"/>` +
    [[-80, -tilt, a], [80, tilt, b]].map(([x, y, body]) => at(x, y - 106, l('M0 0L-24 46M0 0L24 46', '#7a5a2a', 3) + f('M-34 46h68q-6 16-34 16t-34-16z', '#c08b34') + at(0, 46, body))).join(''),
  lens: () => l('M16 16l26 28', '#5e3a24', 10) + `<circle r="24" fill="#d9f0f7" fill-opacity=".55" stroke="#26313f" stroke-width="6"/>`,
  shield: (col = '#2f6f9f') => f('M0-40q18 12 36 10 2 48-36 70-38-22-36-70 18 2 36-10z', col) + f('M0-28q12 8 24 7 1 34-24 49z', '#ffffff44'),
  lock: (col = '#e0a526') => l('M-14-6v-14q0-16 14-16t14 16v14', '#6b7785', 7) + r(-22, -8, 44, 34, col, 5) + c(0, 6, 5, INK) + r(-2, 7, 4, 10, INK),
  key: () => `<circle cx="-16" r="12" fill="none" stroke="#e0a526" stroke-width="7"/>` + l('M-4 0h36M22 0v10M32 0v12', '#e0a526', 7),
  ladder: (h = 120) => l(`M-16 0V-${h}M16 0V-${h}` + Array.from({ length: Math.floor(h / 22) }, (_, i) => `M-16-${14 + i * 22}h32`).join(''), '#a4693d', 6),
  bricks: (cols, rows, col = '#b8654c') => Array.from({ length: rows }, (_, j) => Array.from({ length: cols }, (_, i) => r((i - cols / 2) * 32 + (j % 2) * 8, -18 - j * 18, 29, 15, col, 2)).join('')).join(''),
  flag: (col = '#d8503f') => l('M0 0v-96', '#6b4a2f', 6) + f('M3-94q20-10 34 0t30 0v38q-16 8-30 0t-34 0z', col),
  sign: (body = '', col = '#fff') => l('M0 0v-60', '#6b4a2f', 7) + r(-38, -112, 76, 56, col, 6) + body,
  warn: () => f('M0-34L38 30h-76z', '#f7b733') + r(-4, -12, 8, 22, INK, 3) + c(0, 20, 5, INK),
  gift: (col = '#d8503f') => r(-26, -40, 52, 40, col, 3) + r(-5, -40, 10, 40, '#f7cf5e') + r(-30, -48, 60, 12, '#b03a2e', 2) + l('M0-50q-18-18-18-4t18 4q18-18 18-4T0-50', '#f7cf5e', 5),
  mic: () => r(-9, -46, 18, 30, '#26313f', 9) + l('M-15-28q0 18 15 18t15-18M0-10V8', '#6b7785', 5),
  speaker: () => f('M-18-10h12l16-14v48l-16-14h-12z', '#26313f') + l('M18-10q8 10 0 20M28-18q16 18 0 36', '#26313f', 5),
  notes: () => l('M-10 14v-30l24-6v30', INK, 5) + c(-15, 15, 7, INK) + c(9, 9, 7, INK),
  medicine: () => r(-14, -34, 28, 34, '#d8503f', 5) + r(-10, -42, 20, 10, '#fff', 2) + r(-10, -26, 20, 16, '#fff', 2) + f('M-2-24h4v4h4v4h-4v4h-4v-4h-4v-4h4z', '#d8503f'),
  hour: (top = 14) => l('M-20-60h40M-20 0h40', '#7d4d2a', 7) + f('M-15-56h30q0 18-12 26 12 8 12 26h-30q0-18 12-26-12-8-12-26z', '#d9f0f7') + f(`M-10-${30 + top}h20q-3 9-10 14-7-5-10-14zM-12-4h24q-3-14-12-18-9 4-12 18z`, '#e0a526'),
  puzzle: (col = '#2f6f9f') => f('M-22-22h15q-5-13 7-13t7 13h15v15q13-5 13 7t-13 7v15h-44z', col),
  mountain: (col = '#7f8fa6') => f('M-90 0L-20-110 10-70 34-96 96 0z', col) + f('M-20-110l-22 34 14-6 10 10 12-12 16 14-0-0z', '#fff'),
  cat: (col = '#e08a3c') => f('M-24 0q-6-32 12-40h20q22 6 18 40z', col) + c(-8, -50, 17, col) + f('M-24-58l2-20 14 10zM8-58l-4-20-12 10z', col) + c(-14, -52, 2.5, INK) + c(-3, -52, 2.5, INK) + l('M24-4q22-4 14-28', col, 7),
  dog: (col = '#a4693d') => r(-28, -36, 52, 22, col, 10) + r(-24, -20, 8, 20, col) + r(12, -20, 8, 20, col) + c(30, -44, 15, col) + f('M22-56q-10 4-6 22 8 0 10-14z', '#6b4326') + c(35, -46, 2.5, INK) + c(45, -41, 4, INK) + l('M-28-32q-14-6-12-18', col, 6),
  bird: (col = '#2f6f9f') => f('M-22-8q4-18 24-18 14 0 16 12l10 4-10 4q-4 16-22 14-12-2-18-16z', col) + c(10, -14, 2.5, INK) + f('M-6-10q-12-2-18 10 14 4 20-2z', '#00000033'),
  elephant: () => r(-60, -96, 104, 66, '#8d98a8', 30) + r(-50, -44, 22, 44, '#7d8898', 5) + r(16, -44, 22, 44, '#7d8898', 5) + c(56, -86, 32, '#8d98a8') + f('M34-108q-26 2-22 34 14 10 28-6z', '#7d8898') + l('M84-80q12 20 4 52', '#8d98a8', 15) + c(66, -92, 3.5, INK),
  snail: () => f('M-34 0q-4-12 8-12h50q14 0 14-18 10 10 4 24-2 6-10 6z', '#e8c79a') + c(-4, -22, 20, '#a4693d') + l('M-4-22q8 0 6-8-8-8-16 2-4 16 10 18', '#6b4326', 4),
  bomb: () => c(0, 0, 24, INK) + r(-6, -32, 12, 10, INK) + l('M0-32q4-16 18-14', '#a4693d', 4) + at(20, -48, f('M0-9l3 6 6 3-6 3-3 6-3-6-6-3 6-3z', '#f7b733')),
  balloon: (col = '#d8503f') => `<ellipse cx="0" cy="-30" rx="24" ry="30" fill="${col}"/>` + f('M-6 0h12l-6-8z', col) + l('M0 0q8 20 0 40', '#6b7785', 3),
  bandage: () => r(-26, -9, 52, 18, '#f0c39f', 9) + r(-9, -9, 18, 18, '#fbe6d2') + c(-4, -3, 1.5, '#a86c4a') + c(4, 3, 1.5, '#a86c4a'),
  crown: () => f('M-30 0l-6-36 18 14 18-26 18 26 18-14-6 36z', '#f2c14b') + c(0, -10, 5, '#d8503f'),
  scissors: () => l('M-20-20L14 16M-20 20L14-16', '#8d98a8', 6) + `<circle cx="22" cy="-22" r="9" fill="none" stroke="#d8503f" stroke-width="6"/><circle cx="22" cy="22" r="9" fill="none" stroke="#d8503f" stroke-width="6"/>`,
  hammer: () => l('M0 40V-10', '#a4693d', 9) + r(-24, -26, 48, 20, '#6b7785', 4),
  pen: (col = '#2f6f9f') => f('M-5-40h10v36L0 6l-5-10z', col) + f('M-5-4h10L0 6z', INK),
  magnet: () => l('M-18 20v-24q0-20 18-20t18 20v24', '#d8503f', 13) + r(-25, 12, 14, 12, '#cfd8dc') + r(11, 12, 14, 12, '#cfd8dc'),
  bin: () => f('M-24-50h48l-5 50h-38z', '#6b7785') + r(-30, -58, 60, 9, '#4d5866', 3) + l('M-9-40l2 30M9-40l-2 30', '#4d5866', 4),
  hand: (skin = '#e2a87f', sleeve = '#23395b') => r(-17, 20, 34, 40, sleeve, 4) + f('M-20 24v-26q0-8 7-8V-34q0-7 6-7t6 7v-6q0-7 6-7t6 7v8q0-6 6-6t6 7v16l8-6q8-4 10 3L26 14q-6 10-14 10z', skin),
  crowd: (n = 6, cols = ['#d8503f', '#2f6f9f', '#e0a526', '#2a7d5f', '#6b5aa8']) => Array.from({ length: n }, (_, i) => at((i - (n - 1) / 2) * 34, (i % 2) * 8, f('M-17 0v-22q0-16 17-16t17 16V0z', cols[i % cols.length]) + c(0, -50, 13, ['#f0c39f', '#b87850', '#e2a87f', '#8d5a3b'][i % 4]) + f('M-13-52q0-14 13-14t13 14q-13-8-26 0z', ['#3a2218', '#241716', '#6b3b1f'][i % 3]))).join(''),
  /** Small standing figure for groups and diagrams. */
  mini: (col = '#2f6f9f', skin = '#e2a87f') => f('M-12 0v-26q0-14 12-14t12 14V0z', col) + c(0, -51, 11, skin),
}
export const P = (name, x, y, s = 1, ...args) => at(x, y, prop[name](...args), s)

/** Speech or thought bubble centred on (x, y) with a tail towards (tx, ty). */
export const say = (x, y, body, tx, ty, w = 92, h = 64, col = '#fff') => f(`M${x - 9} ${y + h / 2 - 6}L${tx} ${ty}L${x + 13} ${y + h / 2 - 6}z`, col) + r(x - w / 2, y - h / 2, w, h, col, 18) + at(x, y, body)
export const dream = (x, y, body, tx, ty, w = 96, h = 66) => r(x - w / 2, y - h / 2, w, h, '#fff', 30) + c(x + (tx - x) * .55, y + h / 2 + (ty - y - h / 2) * .4, 8, '#fff') + c(x + (tx - x) * .8, y + h / 2 + (ty - y - h / 2) * .75, 5, '#fff') + at(x, y, body)
export const arrow = (x1, y1, x2, y2, col = '#1f6f78', w = 8, bend = 0) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - bend, a = Math.atan2(y2 - my, x2 - mx), h = w * 2
  const pt = d => `${(x2 - h * Math.cos(a + d)).toFixed(1)} ${(y2 - h * Math.sin(a + d)).toFixed(1)}`
  return l(`M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}M${pt(.6)}L${x2} ${y2}L${pt(-.6)}`, col, w)
}
/** Speech as lines instead of letters, so no language gives the answer away. */
export const words = (n = 2, col = '#8aa0ad') => Array.from({ length: n }, (_, i) => l(`M-28 ${(i - (n - 1) / 2) * 13}h${i === n - 1 ? 34 : 56}`, col, 6)).join('')

/* Four-second motion. Every helper ends in the resting position, which is also the still picture. */
let css = [], n = 0
const add = (frames, body, ease = 'ease-in-out', origin = '') => {
  const name = 'a' + n++
  css.push(`@keyframes ${name}{${frames}}.play .${name}{${origin}animation:${name} 4s ${ease} both}`)
  return `<g class="${name}">${body}</g>`
}
const own = 'transform-box:fill-box;transform-origin:center;'
export const show = (t, body) => add(`0%,${t}%{opacity:0}${t + 10}%,100%{opacity:1}`, body)
export const from = (dx, dy, t0, t1, body) => add(`0%,${t0}%{transform:translate(${dx}px,${dy}px)}${t1}%,100%{transform:none}`, body)
export const pop = (t, body) => add(`0%,${t}%{opacity:0;transform:scale(.3)}${t + 9}%{opacity:1;transform:scale(1.12)}${t + 15}%,100%{opacity:1;transform:none}`, body, 'ease-out', own)
export const grow = (s, t0, t1, body, o = '50% 100%') => add(`0%,${t0}%{transform:scale(${s})}${t1}%,100%{transform:none}`, body, 'ease-in-out', `transform-box:fill-box;transform-origin:${o};`)
export const turn = (deg, t0, t1, body, o = '50% 50%') => add(`0%,${t0}%{transform:rotate(${deg}deg)}${t1}%,100%{transform:none}`, body, 'ease-in-out', `transform-box:fill-box;transform-origin:${o};`)
export const shake = (body, d = 5) => add(`0%,20%,40%,60%,80%,100%{transform:none}10%,50%,90%{transform:translateX(${d}px)}30%,70%{transform:translateX(${-d}px)}`, body)
export const bob = (body, d = 8) => add(`0%,25%,50%,75%,100%{transform:none}12%,37%,62%,87%{transform:translateY(${-d}px)}`, body)
/** Visible at first, gone in the still picture. */
export const gone = (t, body) => { const g = add(`0%,${t}%{opacity:1}${t + 10}%,100%{opacity:0}`, body); return g.replace('<g ', '<g opacity="0" ') }
export function svg(body) {
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240"><style>${css.join('')}</style>${body}</svg>\n`
  css = []; n = 0
  return out
}
