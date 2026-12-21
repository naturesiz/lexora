// Draws the teaching-trial scenes into public/scenes. Run: node scripts/scenes/draw.mjs
// Self-contained SVG, no text, no infinite motion. Without .play each file shows its final frame.
import { writeFileSync } from 'node:fs'

const INK = '#1d1a22'
const arm = (d, c, x, y, skin) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="12" fill="${skin}"/>`
const faces = {
  worry: ['M-20-239l13-7M20-239l-13-7', 'M-9-204q9-8 18 0'],
  flat: ['M-20-243h13M20-243h-13', 'M-9-206h18'],
  joy: ['M-21-247q7-6 14 0M21-247q-7-6-14 0', 'M-14-212q14 20 28 0z'],
  smile: ['M-20-245h13M20-245h-13', 'M-11-209q11 10 22 0'],
  effort: ['M-20-240l13 5M20-240l-13 5', 'M-11-208h22v7h-22z'],
}
const hairs = {
  short: 'M-38-232q-4-44 38-44 42 0 38 44-8-22-22-24-28 6-46-4-6 12-8 28z',
  bun: 'M-38-226q-6-50 38-50 44 0 38 50-6-26-20-30-24 8-40 2-12 8-16 28zM-14-272a15 15 0 1 1 28 0z',
  curl: 'M-40-222q-12-14 0-26-4-20 16-22 8-14 26-6 22-6 28 12 18 8 10 24 8 12-2 20-4-22-18-26-22 8-38 0-16 4-22 24z',
  long: 'M-40-170q-10-108 40-106 50-2 40 106l-14 2q4-60-10-84-22 10-36 0-12 26-6 84z',
}
/** One person, feet at (x, y), about 275 units tall at scale 1. */
function person(x, y, s, o) {
  const f = faces[o.face], g = o.gaze ?? 0, l = o.left ?? -17, r = o.right ?? 17
  return `<g transform="translate(${x} ${y}) scale(${o.flip ? -s : s} ${s})">
<path d="M-15-96L${l}-8M15-96L${r}-8" stroke="${o.pants ?? '#26313f'}" stroke-width="25" stroke-linecap="round"/>
<path d="M${l - 13}-1q2-16 18-13l12 13zM${r - 11}-1q2-16 18-13l12 13z" fill="#151b24"/>
<path d="M-40-172Q-34-187 0-188 34-187 40-172L35-86Q0-78-35-86Z" fill="${o.top}"/><path d="M-11-204h22v18q-11 9-22 0z" fill="${o.skin}"/>
${o.hair === 'long' ? `<path d="${hairs.long}" fill="${o.hc}"/>` : ''}<ellipse cy="-230" rx="34" ry="38" fill="${o.skin}"/><circle cx="-35" cy="-227" r="7" fill="${o.skin}"/><circle cx="35" cy="-227" r="7" fill="${o.skin}"/>
<path d="${hairs[o.hair === 'long' ? 'short' : o.hair]}" fill="${o.hc}"/>
<g transform="translate(${g} 0)"><ellipse cx="-13" cy="-229" rx="4" ry="5" fill="${INK}"/><ellipse cx="13" cy="-229" rx="4" ry="5" fill="${INK}"/>
<path d="${f[0]}" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/><path d="${f[1]}" stroke="#5a2222" stroke-width="3.5" fill="${/z$/.test(f[1]) ? '#7c2a2a' : 'none'}" stroke-linecap="round"/></g>${o.arms ?? ''}</g>`
}
const bubble = (x, y, w, h, body, dots) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="#fff"/>${dots.map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}" fill="#fff"/>`).join('')}${body}`
const tick = (x, y, s = 1) => `<path d="M${x - 12 * s} ${y}l${9 * s} ${10 * s} ${17 * s}-${21 * s}" fill="none" stroke="#1d7a52" stroke-width="${7 * s}" stroke-linecap="round" stroke-linejoin="round"/>`
const cross = (x, y, s = 1) => `<path d="M${x - 10 * s} ${y - 10 * s}l${20 * s} ${20 * s}m0-${20 * s}l-${20 * s} ${20 * s}" stroke="#c0392b" stroke-width="${7 * s}" stroke-linecap="round"/>`
const stroke = (d, c, w, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
const move = (name, frames, origin = '0 0', ease = 'ease-in-out') => `@keyframes ${name}{${frames}}.play .${name}{transform-origin:${origin};animation:${name} 4s ${ease} both}`

const A = { skin: '#f0c39f', top: '#d8503f', hair: 'long', hc: '#3a2218' }
const B = { skin: '#b87850', top: '#2a7d5f', hair: 'curl', hc: '#241716', pants: '#1c3d63' }
const C = { skin: '#e2a87f', top: '#23395b', hair: 'short', hc: '#6b3b1f' }
const out = {}
const scene = (id, css, body) => { out[id] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240"><style>${css}</style>${body}</svg>\n` }

/* Same result, different intention: one never sees the message, the other reads it and decides not to answer. */
const phone = (x, y, body) => `<g transform="translate(${x} ${y})"><rect x="-34" y="-58" width="68" height="116" rx="12" fill="#141b22"/><rect x="-28" y="-50" width="56" height="100" rx="6" fill="#eaf4f2"/>${body}</g>`
const message = y => `<rect x="-23" y="${y}" width="46" height="28" rx="8" fill="#1f6f78"/>${stroke(`M-14 ${y + 10}h28M-14 ${y + 19}h18`, '#fff', 4)}`
scene('deliberately', move('ping', '0%,14%{opacity:0;transform:translateY(12px)}24%,100%{opacity:1;transform:none}') +
  move('read', '0%,40%{opacity:0}50%,100%{opacity:1}') + move('choose', '0%,64%{opacity:0}74%,100%{opacity:1}'),
`<path d="M0 0h297v240H0z" fill="#f6c667"/><path d="M303 0h297v240H303z" fill="#ef7d57"/><path d="M297 0h6v240h-6z" fill="#fff"/>
<path d="M0 206h297v34H0z" fill="#a65b39"/><path d="M303 206h297v34H303z" fill="#b84c2e"/>
${person(212, 236, .74, { ...B, flip: true, face: 'smile', gaze: -10, arms: arm('M-34-164L-62-138-50-112', B.top, -48, -106, B.skin) + arm('M34-164L62-138 50-112', B.top, 48, -106, B.skin) })}
<path d="M158 144h108v14H158z" fill="#fff3d3"/><path d="M211 144v14" stroke="#c78a2c" stroke-width="4"/><path d="M160 134q26-9 51 6 26-15 53-6v14H160z" fill="#fff"/><path d="M211 140v10" stroke="#c7b8a0" stroke-width="3"/>
${phone(72, 124, stroke('M-9-22q0-12 9-12t9 12l4 9h-26zM-4-8h8M-17-38l34 32', '#b03a2e', 4) + `<g class="ping">${message(8)}<circle cx="24" cy="8" r="8" fill="#d8372a"/></g>`)}
${person(526, 236, .74, { ...C, face: 'flat', gaze: -8, arms: arm('M34-164L56-126 14-116', C.top, 8, -116, C.skin) + arm('M-34-164L-62-134-72-156', C.top, -76, -162, C.skin) })}
${phone(436, 128, message(-40) + `<g class="read">${stroke('M-15 6l6 7 12-14M0 9l4 4 12-14', '#2b8fd0', 4)}</g>`)}
<g class="choose">${bubble(318, 12, 92, 58, `<path d="M340 28h48v26h-36l-12 9z" fill="#cfd8dc"/>${cross(364, 41, 1.2)}`, [])}<circle cx="424" cy="40" r="6" fill="#fff"/><circle cx="442" cy="34" r="4" fill="#fff"/></g>`)

/* One invitation, three attitudes. */
const lights = [330, 372, 414, 456, 498, 540, 582].map((x, i) => `<circle cx="${x}" cy="${46 + [0, 8, 13, 15, 13, 8, 0][i]}" r="7" fill="${['#ffd75e', '#ff7d5c', '#fff'][i % 3]}"/>`).join('')
const party = lead => `<path d="M0 0h600v240H0z" fill="#1d5a63"/><circle cx="52" cy="44" r="20" fill="#f4ecd0"/><path d="M0 150h44v-34h42v50h44v-38h50v100H0z" fill="#174a52"/>
<path d="M322 24h278v190H322z" fill="#f3a83b"/><path d="M310 12h290v18H310z" fill="#a3452c"/><path d="M352 74h74v140h-74z" fill="#fff0c2"/><path d="M0 210h600v30H0z" fill="#12393f"/><path d="M352 210h74l44 30H308z" fill="#f3a83b" opacity=".35"/>
${stroke('M318 40Q456 78 596 40', '#17353b', 3)}${lights}
${person(428, 232, .66, { ...B, flip: true, face: 'joy', gaze: 5, arms: arm('M-34-164L-54-128-44-98', B.top, -43, -92, B.skin) + arm('M34-164L72-176 96-204', B.top, 100, -209, B.skin) })}
${person(524, 233, .67, { ...C, flip: true, face: 'joy', gaze: 5, arms: arm('M-34-164L-58-190-56-222', C.top, -56, -228, C.skin) + arm('M34-164L56-128 44-98', C.top, 43, -92, C.skin) })}${lead}`
const thought = body => `<g class="think">${bubble(28, 22, 84, 60, body, [[124, 72, 6], [137, 82, 4]])}</g>`
const think = move('think', '0%,20%{opacity:0}32%,100%{opacity:1}')
const sofa = '<path d="M46 50q0-10 9-10h30q9 0 9 10v6H46z" fill="#7d62a8"/><path d="M40 52q8-4 10 4v4h40v-4q2-8 10-4v18H40z" fill="#9478c0"/>'
scene('reluctant', think + move('drag', '0%{transform:translateX(-46px)}28%,44%{transform:translateX(-14px)}58%,70%{transform:translateX(-24px)}100%{transform:none}'),
  party(`<g class="drag">${person(196, 234, .76, { ...A, face: 'worry', gaze: -6, left: -30, right: 12, arms: arm('M-34-164L-50-126-40-94', A.top, -39, -88, A.skin) + arm('M34-164L66-150 40-190', A.top, 34, -192, A.skin) })}</g>${thought(sofa)}`))
scene('reluctant-no', think + move('turn', '0%,30%{transform:translateX(40px)}100%{transform:none}'),
  party(`<g class="turn">${person(180, 234, .76, { ...A, flip: true, face: 'flat', gaze: 9, left: -26, right: 32, arms: arm('M-34-164L-54-128-52-94', A.top, -52, -88, A.skin) + arm('M34-164L56-130 64-98', A.top, 65, -92, A.skin) })}</g>${thought(cross(70, 52, 1.7))}`))
scene('reluctant-eager', think + move('hop', '0%{transform:translate(-70px,0)}20%{transform:translate(-50px,-22px)}40%{transform:translate(-32px,0)}60%{transform:translate(-14px,-22px)}80%,100%{transform:none}'),
  party(`<g class="hop">${person(214, 230, .76, { ...A, face: 'joy', gaze: 7, left: -34, right: 38, arms: arm('M-34-164L-66-196-58-232', A.top, -57, -238, A.skin) + arm('M34-164L68-194 66-232', A.top, 66, -238, A.skin) })}</g>${thought('<path d="M70 72q-30-20-22-34 10-12 22 2 12-14 22-2 8 14-22 34z" fill="#d8503f"/>')}`))

/* The object leaves its owner and must come back. */
const book = '<path d="M-24-17h48v34h-48z" fill="#e0a526"/><path d="M-24-17h9v34h-9z" fill="#a8741a"/><path d="M-6-7h22M-6 1h16" stroke="#fff3d3" stroke-width="4" stroke-linecap="round"/>'
scene('borrow', move('lend', '0%,8%{transform:translateX(-176px)}30%,66%{transform:none}94%,100%{transform:translateX(-176px)}') + move('give', '0%,4%{opacity:0}16%,100%{opacity:1}') + move('back', '0%,58%{opacity:0}70%,100%{opacity:1}'),
`<path d="M0 0h600v240H0z" fill="#cfe6df"/><path d="M0 206h600v34H0z" fill="#8fbfae"/>
<path d="M18 40h96v166H18z" fill="#8a5a3a"/><path d="M26 50h80v42H26zM26 102h80v42H26zM26 154h80v44H26z" fill="#5e3a24"/>
<path d="M32 56h12v36H32zM46 62h10v30H46zM30 110h14v34H30zM46 104h10v40H46zM60 112h12v32H60zM34 162h12v36H34z" fill="#d8503f"/><path d="M58 58h12v34H58zM84 60h12v32H84zM76 108h12v36H76zM50 160h14v38H50zM66 166h10v32H66z" fill="#2f6f9f"/><path d="M72 64h10v28H72z" fill="none" stroke="#e0a526" stroke-width="2" stroke-dasharray="4 3"/>
${person(182, 234, .78, { ...C, face: 'smile', gaze: 7, arms: arm('M-34-164L-52-126-42-94', C.top, -41, -88, C.skin) + arm('M34-164L62-140 92-140', C.top, 98, -140, C.skin) })}
${person(480, 234, .78, { ...A, flip: true, face: 'joy', gaze: 7, arms: arm('M-34-164L-52-126-42-94', A.top, -41, -88, A.skin) + arm('M34-164L62-140 92-140', A.top, 98, -140, A.skin) })}
<g class="give">${stroke('M262 74q70-42 136-4', '#1f6f78', 8)}${stroke('M380 58l20 13-22 11', '#1f6f78', 8)}</g>
<g class="back">${stroke('M398 172q-66 40-134 6', '#c0592b', 8, 'stroke-dasharray="4 15"')}${stroke('M282 192l-20-15 24-10', '#c0592b', 8)}</g>
<g class="lend"><g transform="translate(410 124)">${book}</g></g>`)

/* Reasons change a "no" into a "yes". */
scene('persuade', move('one', '0%,6%{opacity:0}14%,100%{opacity:1}') + move('two', '0%,26%{opacity:0}34%,100%{opacity:1}') + move('three', '0%,46%{opacity:0}54%,100%{opacity:1}') + move('no', '0%,64%{opacity:1}72%,100%{opacity:0}') + move('yes', '0%,68%{opacity:0}78%,100%{opacity:1}'),
`<path d="M0 0h600v240H0z" fill="#f4d9c6"/><path d="M0 206h600v34H0z" fill="#c98f6b"/>
${person(96, 234, .78, { ...A, face: 'joy', gaze: 7, arms: arm('M-34-164L-52-126-42-94', A.top, -41, -88, A.skin) + arm('M34-164L64-146 88-172', A.top, 92, -177, A.skin) })}
${person(500, 234, .78, { ...C, flip: true, face: 'smile', gaze: 7, arms: arm('M-34-164L-50-126 6-116', C.top, 12, -116, C.skin) + arm('M34-164L50-122-6-128', C.top, -12, -128, C.skin) })}
<g class="one">${bubble(184, 128, 66, 56, '<path d="M202 142h30v20h-30zM196 164h42v6h-42z" fill="#2f6f9f"/>', [[176, 140, 5]])}</g>
<g class="two">${bubble(262, 88, 66, 56, '<circle cx="295" cy="116" r="17" fill="#e0a526"/><path d="M295 106v20M289 111h9q5 5 0 6h-6q-5 5 0 6h9" fill="none" stroke="#7a5310" stroke-width="3"/>', [])}</g>
<g class="three">${bubble(340, 48, 66, 56, '<path d="M373 62l6 11 12 2-9 9 2 12-11-6-11 6 2-12-9-9 12-2z" fill="#d8503f"/>', [])}</g>
${bubble(486, -8, 74, 0, '', [])}<g class="think2">${bubble(400, 6, 58, 44, `<g class="yes">${tick(428, 29, .95)}</g>`, [[466, 40, 5]])}</g>
<g class="no" opacity="0">${cross(429, 28, 1)}</g>`)

/* The trouble is still there. The walker goes round it. */
scene('avoid', move('around', '0%{transform:translate(-396px,-12px)}25%{transform:translate(-310px,-42px)}42%{transform:translate(-230px,-66px)}58%{transform:translate(-160px,-66px)}78%{transform:translate(-70px,-32px)}100%{transform:none}'),
`<path d="M0 0h600v240H0z" fill="#bfe0ef"/><path d="M0 96h600v144H0z" fill="#7fb069"/><path d="M0 136h600v104H0z" fill="#d9c7a3"/>
<path d="M30 96V54h54v42zM22 56l35-28 35 28z" fill="#a3452c"/><path d="M520 96V46h50v50zM512 50l33-28 33 28z" fill="#2f6f9f"/>
<path d="M194 208q6-26 58-24 20-14 58-2 44 0 46 22 0 22-56 22-20 10-54 2-52 2-52-20z" fill="#6b4a2f"/><path d="M214 206q10-14 40-12 26-10 50 0 28 0 30 10-4 12-42 11-20 6-38 1-38 1-40-10z" fill="#8a6240"/><circle cx="262" cy="204" r="6" fill="#b58a5f"/><circle cx="300" cy="209" r="4" fill="#b58a5f"/>
${stroke('M92 214q52-4 90-36 78-40 190-2 50 32 82 36', '#fff', 7, 'stroke-dasharray="2 17"')}
<g class="around">${person(486, 226, .7, { ...A, face: 'smile', gaze: 8, left: -32, right: 32, arms: arm('M-34-164L-58-134-40-108', A.top, -36, -104, A.skin) + arm('M34-164L56-130 78-140', A.top, 83, -142, A.skin) })}</g>`)

/* Effort against something that barely gives way. */
scene('struggle', move('push', '0%,16%{transform:translateX(-26px)}30%{transform:translateX(-14px)}42%{transform:translateX(-22px)}60%{transform:translateX(-7px)}72%{transform:translateX(-14px)}100%{transform:none}') + move('sweat', '0%,24%{opacity:0}40%{opacity:1}52%{opacity:0}66%,100%{opacity:1}'),
`<path d="M0 0h600v240H0z" fill="#dfe3ee"/><path d="M0 238L600 142v98H0z" fill="#8d96ad"/><path d="M0 238L600 142v10L60 238z" fill="#6b748c"/>
<g class="push"><g transform="translate(200 206) rotate(4)">${person(0, 0, .68, { ...B, face: 'effort', gaze: 8, left: -62, right: -8, arms: arm('M-30-160L40-140 92-156', '#22664d', 98, -157, B.skin) + arm('M34-164L70-158 96-180', B.top, 100, -183, B.skin) })}</g>
<g transform="translate(0 25)"><circle cx="344" cy="83" r="76" fill="#7a5f4c"/><path d="M282 54q30-44 80-44-44 22-56 62-16 6-24-18z" fill="#94775f"/><path d="M350 60l26 18-8 26M314 110l22 12" fill="none" stroke="#594334" stroke-width="6" stroke-linecap="round"/></g></g>
<g class="sweat" fill="#3d8fc4"><path d="M160 40q10 14 0 18-10-4 0-18zM138 60q9 13 0 17-9-4 0-17zM174 12q9 13 0 17-9-4 0-17z"/></g>`)

/* Same block, less and less of it. The outline keeps the starting size visible. */
scene('diminish', move('melt', '0%,10%{transform:scale(2.45)}40%{transform:scale(1.9)}70%{transform:scale(1.4)}100%{transform:none}', '300px 204px', 'linear') + move('pool', '0%,14%{transform:scaleX(.3)}100%{transform:none}', '300px 206px', 'linear'),
`<path d="M0 0h600v240H0z" fill="#fbe3b0"/><path d="M0 204h600v36H0z" fill="#d9a55c"/><circle cx="500" cy="62" r="34" fill="#f39c2d"/>${stroke('M500 10v-4M500 118v-4M446 62h4M550 62h4M462 24l3 3M535 97l3 3M462 100l3-3M535 27l3-3', '#f39c2d', 8)}
<g class="pool"><ellipse cx="300" cy="208" rx="150" ry="13" fill="#7cc4e0"/><ellipse cx="276" cy="205" rx="70" ry="4" fill="#c8ecf7"/></g>
<path d="M214 46h172v158H214z" fill="none" stroke="#4f8ba3" stroke-width="5" stroke-dasharray="11 10" stroke-linejoin="round"/>
<g class="melt"><path d="M265 143q4-4 10-4h52q8 0 9 8l-1 57h-70z" fill="#9ddcf0"/><path d="M265 143q4-4 10-4h52q8 0 9 6l-14 10h-46z" fill="#d6f3fb"/><path d="M276 164v26M286 168v12" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>`)

/* Same snowballs. One has a shield, the other nothing to stop them. */
const snow = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><path d="M${x - r * .6} ${y + r * .5}q${r * .7} ${r * .5} ${r * 1.3}-${r * .3}" fill="none" stroke="#b9d3e6" stroke-width="3"/>`
scene('vulnerable', move('flyA', '0%,10%{transform:translate(-150px,-50px)}40%,100%{transform:none}', '0 0', 'ease-in') + move('flyB', '0%,40%{transform:translate(-190px,-60px)}80%,100%{transform:none}', '0 0', 'ease-in') + move('shake', '0%,50%{transform:none}60%{transform:translateX(5px)}70%{transform:translateX(-4px)}80%{transform:translateX(5px)}100%{transform:none}'),
`<path d="M0 0h297v240H0z" fill="#8db4d8"/><path d="M303 0h297v240H303z" fill="#5f86b3"/><path d="M297 0h6v240h-6z" fill="#fff"/><path d="M0 208q80-14 150-4t147-2v38H0zM303 206q90-12 150 0t147-4v38H303z" fill="#eef6fb"/>
${person(212, 234, .76, { ...B, flip: true, face: 'smile', gaze: 6, arms: arm('M-34-164L-54-128-40-98', B.top, -39, -92, B.skin) + arm('M34-164L62-132 88-134', B.top, 92, -134, B.skin) })}
<path d="M116 68q38-2 58-16 0 0 0 0v0q-2 92-24 122-28-22-34-106z" fill="#a3452c"/><path d="M126 76q24-3 39-11-3 66-18 90-16-22-21-79z" fill="#d8683f"/>
<g class="flyA">${snow(112, 92, 13)}${snow(122, 134, 12)}</g>${stroke('M92 74l-12-9M88 100l-16 2M100 154l-14 8', '#fff', 6)}
<g class="shake">${person(520, 234, .76, { ...A, flip: true, face: 'worry', gaze: 4, left: -8, right: 10, top: '#e8c4d4', pants: '#d9a9bf', arms: arm('M-34-164L-44-128 4-124', '#e8c4d4', 10, -126, A.skin) + arm('M34-164L46-130 0-140', '#dbb0c3', -6, -142, A.skin) })}</g>
<clipPath id="open"><path d="M303 0h297v240H303z"/></clipPath><g clip-path="url(#open)"><g class="flyB">${snow(444, 64, 17)}${snow(418, 122, 15)}${snow(388, 78, 13)}</g></g>${stroke('M404 44l-26-14M382 118l-30-6M354 68l-24-8', '#fff', 6)}`)

/* Equal things on the scale. A hand decides which one wins. */
const apple = x => `<path d="M${x} -36q-22-8-22 14 2 22 22 22t22-22q0-22-22-14z" fill="#d8503f"/><path d="M${x}-36q0-10 9-14" fill="none" stroke="#5e3a24" stroke-width="5" stroke-linecap="round"/><path d="M${x + 5}-44q12-8 18 2-10 6-18-2z" fill="#4f8f4a"/>`
const pan = (x, y, cls) => `<g class="${cls}"><g transform="translate(${x} ${y})">${stroke('M0-92L-50 0M0-92L50 0', '#7a5a2a', 4)}<path d="M-60 0h120q-10 26-60 26T-60 0z" fill="#c08b34"/>${apple(0)}`
scene('bias', move('beam', '0%,30%{transform:rotate(-14.5deg)}66%,100%{transform:none}', '300px 62px') + move('down', '0%,30%{transform:translate(4px,-33px)}66%,100%{transform:none}') + move('up', '0%,30%{transform:translate(-4px,33px)}66%,100%{transform:none}') + move('hand', '0%,14%{transform:translateY(-120px)}30%{transform:translateY(-33px)}66%,100%{transform:none}'),
`<path d="M0 0h600v240H0z" fill="#d9e2d0"/><path d="M0 214h600v26H0z" fill="#9db08c"/><path d="M294 62h12v140h-12z" fill="#7a5a2a"/><path d="M248 214q6-18 52-18t52 18z" fill="#5e431d"/>
<g class="beam"><path d="M168 24L432 92l-4 12L164 36z" fill="#a8782c"/></g><circle cx="300" cy="62" r="12" fill="#5e431d"/>
${pan(168, 116, 'up')}</g></g>${pan(432, 182, 'down')}</g></g>
<g class="hand"><path d="M448 0h66v66l-8 42q-4 22-32 22-26 0-28-20z" fill="#23395b"/><path d="M444 76h72l-4 40q-2 12-12 14l-24 18q-10 6-13-3-2-7 7-12l-20-2q-10-2-9-14z" fill="#e2a87f"/><path d="M444 66h74v16h-74z" fill="#fff"/></g>`)

for (const [id, svg] of Object.entries(out)) writeFileSync(new URL(`../../public/scenes/${id}.svg`, import.meta.url), svg)
console.log(Object.entries(out).map(([id, s]) => `${id} ${s.length}`).join('\n'))
