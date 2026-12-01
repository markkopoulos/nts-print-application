/**
 * Builds the Mockup Studio garment artwork (front + back SVG for every garment).
 *
 *   node tools/apparel/build.mjs
 *
 * Every SVG uses the same 600 x 650 viewBox (print areas in catalog.js are % of it).
 * The fabric is any element with class "garment-color-fill" (studio.js paints it);
 * everything else is neutral black/white shading, so one artwork works for every colour.
 * Layers: soft floor shadow → fabric → sleeve/torso volume → folds → seams & stitching
 * → rib knit → trims (collars, zips, buttons, pockets, reflective tape) → knit grain → edge.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../../public/assets/apparel/', import.meta.url));
mkdirSync(OUT, { recursive: true });

/* ---------------- path helpers ---------------- */
const r1 = n => Math.round(n * 10) / 10;
const mx = x => r1(600 - x);
/** cubic segments → closed path, mirrored around x = 300. half = { start, segs } (top centre → bottom centre) */
function sym(start, segs) {
  const pts = [start];
  const cs = [];
  let prev = start;
  for (const s of segs) {
    const c = s[0] === 'L' ? [prev[0], prev[1], s[1], s[2], s[1], s[2]] : s;
    cs.push(c); prev = [c[4], c[5]]; pts.push(prev);
  }
  let d = `M${start[0]} ${start[1]}`;
  cs.forEach(c => { d += `C${c.join(' ')}`; });
  for (let i = cs.length - 1; i >= 0; i--) {
    const c = cs[i], p0 = pts[i];
    d += `C${mx(c[2])} ${c[3]} ${mx(c[0])} ${c[1]} ${mx(p0[0])} ${p0[1]}`;
  }
  return d + 'Z';
}
/** mirror an absolute path (M L C Q Z only) around x = 300 */
function mir(d) {
  return d.replace(/([MLCQ])([^MLCQZ]*)/gi, (_, cmd, args) => {
    const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    for (let i = 0; i < n.length; i += 2) n[i] = mx(n[i]);
    return cmd + n.join(' ');
  });
}
const both = d => [d, mir(d)];
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------- silhouettes ---------------- */
const NECKS = {
  crew:  { start: [300, 70], segs: [[322, 70, 342, 64, 356, 58]], np: [356, 58] },
  polo:  { start: [300, 44], segs: [[322, 44, 344, 46, 356, 52]], np: [356, 52] },
  hood:  { start: [300, 74], segs: [[322, 74, 344, 66, 360, 60]], np: [360, 60] },
  stand: { start: [300, 26], segs: [[324, 26, 346, 31, 358, 40], ['L', 360, 62]], np: [360, 62] },
  vneck: { start: [300, 64], segs: [[320, 64, 336, 59, 348, 55]], np: [348, 55] },
  vcollar: { start: [300, 34], segs: [[324, 34, 344, 38, 354, 46], ['L', 356, 60]], np: [356, 60] }
};
const shoulder = (np, sp) => [lerp(np[0], sp[0], 0.42), lerp(np[1], sp[1], 0.42) + 3, lerp(np[0], sp[0], 0.76), lerp(np[1], sp[1], 0.76) + 1, sp[0], sp[1]];

const BODIES = {
  tee: np => [
    shoulder(np, [414, 92]),
    [456, 108, 514, 170, 550, 230],
    [536, 246, 518, 260, 502, 272],
    [480, 258, 458, 242, 442, 232],
    [444, 330, 447, 470, 448, 598],
    [404, 603, 346, 606, 300, 606]
  ],
  long: np => [
    shoulder(np, [414, 92]),
    [462, 110, 494, 180, 504, 290],
    [510, 370, 514, 460, 516, 540],
    ['L', 518, 590],
    [500, 596, 482, 597, 464, 594],
    ['L', 462, 543],
    [460, 440, 456, 330, 444, 238],
    [445, 330, 447, 470, 448, 598],
    [404, 603, 346, 606, 300, 606]
  ],
  sweat: np => [
    shoulder(np, [422, 98]),
    [470, 118, 502, 190, 512, 300],
    [518, 380, 522, 460, 522, 534],
    [521, 539, 517, 542, 514, 545],
    ['L', 512, 593],
    [496, 598, 480, 599, 466, 596],
    ['L', 466, 547],
    [462, 440, 458, 330, 448, 244],
    [452, 340, 456, 460, 457, 556],
    [453, 566, 447, 578, 445, 601],
    [400, 605, 346, 606, 300, 606]
  ],
  jacket: np => [ // softshell: straight hem, elastic cuffs, longer body
    shoulder(np, [424, 98]),
    [472, 118, 504, 190, 514, 300],
    [520, 380, 522, 470, 522, 548],
    ['L', 521, 592],
    [503, 598, 484, 599, 466, 596],
    ['L', 466, 549],
    [462, 440, 458, 330, 448, 244],
    [452, 340, 456, 470, 458, 606],
    [410, 612, 350, 613, 300, 613]
  ],
  vest: np => [
    shoulder(np, [392, 80]),
    [398, 150, 414, 236, 448, 286],
    [450, 380, 452, 480, 452, 600],
    [406, 605, 348, 607, 300, 607]
  ],
  workvest: np => [
    shoulder(np, [398, 84]),
    [402, 150, 418, 232, 452, 280],
    [455, 380, 457, 480, 457, 604],
    [408, 610, 348, 611, 300, 611]
  ]
};

/* ---------------- shared defs ---------------- */
function defs(id, extra = '') {
  return `<defs>
  <filter id="${id}-sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="${id}-b3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="${id}-b6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.05"/>
  </filter>
  <linearGradient id="${id}-sides" gradientUnits="userSpaceOnUse" x1="140" y1="0" x2="460" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".30"/><stop offset=".13" stop-color="#000" stop-opacity=".10"/>
    <stop offset=".32" stop-color="#000" stop-opacity="0"/><stop offset=".68" stop-color="#000" stop-opacity="0"/>
    <stop offset=".87" stop-color="#000" stop-opacity=".10"/><stop offset="1" stop-color="#000" stop-opacity=".30"/>
  </linearGradient>
  <radialGradient id="${id}-chest" gradientUnits="userSpaceOnUse" cx="300" cy="210" r="210">
    <stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="${id}-hemfade" gradientUnits="userSpaceOnUse" x1="0" y1="440" x2="0" y2="615">
    <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/>
  </linearGradient>
  <radialGradient id="${id}-pit" gradientUnits="objectBoundingBox" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#000" stop-opacity=".30"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="${id}-armL" gradientUnits="userSpaceOnUse" x1="414" y1="0" x2="526" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".2" stop-color="#000" stop-opacity=".22"/><stop offset=".36" stop-color="#000" stop-opacity=".06"/>
    <stop offset=".55" stop-color="#fff" stop-opacity=".07"/><stop offset=".82" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".30"/>
  </linearGradient>
  <linearGradient id="${id}-armS" gradientUnits="userSpaceOnUse" x1="490" y1="136" x2="466" y2="262">
    <stop offset="0" stop-color="#fff" stop-opacity=".09"/><stop offset=".45" stop-color="#000" stop-opacity=".02"/><stop offset="1" stop-color="#000" stop-opacity=".30"/>
  </linearGradient>
  <linearGradient id="${id}-metal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f7f8fa"/><stop offset=".45" stop-color="#c3c7cd"/><stop offset=".55" stop-color="#9aa0a8"/><stop offset="1" stop-color="#e2e5e9"/>
  </linearGradient>
  <linearGradient id="${id}-tape" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#eef0f2"/><stop offset=".35" stop-color="#c9cdd2"/><stop offset=".6" stop-color="#aeb3b9"/><stop offset="1" stop-color="#d9dce0"/>
  </linearGradient>
  <pattern id="${id}-teeth" width="8" height="5" patternUnits="userSpaceOnUse">
    <rect x=".6" y="0" width="3.6" height="2.7" rx=".6" fill="#d9dce0"/><rect x="3.8" y="2.5" width="3.6" height="2.7" rx=".6" fill="#a7adb5"/>
  </pattern>
  <pattern id="${id}-tapegrid" width="5" height="5" patternUnits="userSpaceOnUse">
    <circle cx="2.5" cy="2.5" r=".7" fill="#fff" fill-opacity=".55"/>
  </pattern>
  ${extra}
</defs>`;
}

/* ---------------- drawing primitives ---------------- */
const FILL = 'class="garment-color-fill" fill="#2b2d33"';
const fab = (d, extra = '') => `<path ${FILL} d="${d}" ${extra}/>`;
const shade = (d, o, extra = '') => `<path d="${d}" fill="#000" fill-opacity="${o}" ${extra}/>`;
const light = (d, o, extra = '') => `<path d="${d}" fill="#fff" fill-opacity="${o}" ${extra}/>`;
/** soft fold: blurred valley + thin lit ridge just above it */
const fold = (id, d, o = 0.16, w = 7) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round" filter="url(#${id}-b3)"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${(o * 0.55).toFixed(3)}" stroke-width="${(w * 0.45).toFixed(1)}" stroke-linecap="round" transform="translate(-2.5 -2.5)" filter="url(#${id}-b3)"/>`;
const folds = (id, list, o, w) => list.flatMap(both).map(d => fold(id, d, o, w)).join('');
/** seam: dark groove + light stitch row beside it */
const seam = (d, off = [0, 3.2], dash = '3.2 2.6') =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".30" stroke-width="1.5" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="1" transform="translate(${off[0] * 0.3} ${off[1] * 0.3 + 1})"/>` +
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.1" stroke-dasharray="${dash}" transform="translate(${off[0]} ${off[1]})"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".9" stroke-dasharray="${dash}" transform="translate(${off[0] + 0.5} ${off[1] + 0.6})"/>`;
const seams = (list, off) => list.flatMap(both).map(d => seam(d, off)).join('');
/** stitch row only (topstitching) */
const stitch = (d, o = 0.2) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="1.1" stroke-dasharray="3.2 2.6"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o * 0.8}" stroke-width=".9" stroke-dasharray="3.2 2.6" transform="translate(.5 .7)"/>`;
const stitches = (list, o) => list.flatMap(both).map(d => stitch(d, o)).join('');
/** rib knit: fine ribs drawn as a dashed stroke along the band's centre line */
const rib = (d, w) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".17" stroke-width="${w}" stroke-dasharray="1.3 2.4"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".06" stroke-width="${w}" stroke-dasharray=".7 3" stroke-dashoffset="-1.6"/>`;
const ribs = (list, w) => list.flatMap(both).map(d => rib(d, w)).join('');

function zipper(id, x, y0, y1, { slider = true, color = 'dark' } = {}) {
  return `<g>
    <rect x="${x - 6}" y="${y0}" width="12" height="${y1 - y0}" fill="#000" fill-opacity="${color === 'dark' ? 0.32 : 0.22}"/>
    <rect x="${x - 3.6}" y="${y0}" width="7.2" height="${y1 - y0}" fill="url(#${id}-teeth)" opacity=".9"/>
    <path d="M${x - 6} ${y0}V${y1}M${x + 6} ${y0}V${y1}" stroke="#000" stroke-opacity=".35" stroke-width="1"/>
    ${stitch(`M${x - 10} ${y0 + 4}V${y1 - 2}`, 0.2)}${stitch(`M${x + 10} ${y0 + 4}V${y1 - 2}`, 0.2)}
    ${slider ? `<rect x="${x - 6.5}" y="${y0 - 1}" width="13" height="17" rx="3.5" fill="url(#${id}-metal)" stroke="#5d636b" stroke-width=".8"/>
    <path d="M${x - 3} ${y0 + 14}h6l1.4 22a4 4 0 0 1-8.8 0z" fill="url(#${id}-metal)" stroke="#5d636b" stroke-width=".8"/>
    <rect x="${x - 1.5}" y="${y0 + 22}" width="3" height="9" rx="1.5" fill="#000" fill-opacity=".35"/>` : ''}
  </g>`;
}
function button(id, x, y, r = 5.2) {
  return `<g><circle cx="${x}" cy="${y + 1.2}" r="${r}" fill="#000" fill-opacity=".28" filter="url(#${id}-b3)"/>
    <circle cx="${x}" cy="${y}" r="${r}" ${FILL}/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".12" stroke="#000" stroke-opacity=".38" stroke-width=".9"/>
    <circle cx="${x - 1.6}" cy="${y - 1.4}" r="1" fill="#000" fill-opacity=".55"/><circle cx="${x + 1.6}" cy="${y - 1.4}" r="1" fill="#000" fill-opacity=".55"/>
    <circle cx="${x - 1.6}" cy="${y + 1.6}" r="1" fill="#000" fill-opacity=".55"/><circle cx="${x + 1.6}" cy="${y + 1.6}" r="1" fill="#000" fill-opacity=".55"/></g>`;
}
/** reflective tape strip following a path (silver, micro-bead texture, sewn edges) */
function tape(id, d, w = 22) {
  return `<g>
    <path d="${d}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="${w + 4}" filter="url(#${id}-b3)" transform="translate(0 2)"/>
    <path d="${d}" fill="none" stroke="url(#${id}-tape)" stroke-width="${w}"/>
    <path d="${d}" fill="none" stroke="#c4c8cd" stroke-width="${w}" stroke-opacity=".55"/>
    <path d="${d}" fill="none" stroke="url(#${id}-tapegrid)" stroke-width="${w}" opacity=".7"/>
    <path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="${w * 0.22}" transform="translate(0 ${-w * 0.22})"/>
    <path d="${d}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="${w}" stroke-dasharray="1 9" />
  </g>`;
}
const tapes = (id, list, w) => list.flatMap(both).map(d => tape(id, d, w)).join('');

/* ---------------- garment recipes ----------------
 * Each recipe returns { sil (outline path), back?: same, layers(front|back) } where layers is SVG.
 */
const TORSO = {
  tee: sym([300, 60], [[340, 60, 380, 70, 414, 92], [420, 140, 428, 190, 442, 232], [444, 330, 447, 470, 448, 598], [404, 603, 346, 606, 300, 606]]),
  long: sym([300, 60], [[340, 60, 380, 70, 414, 92], [426, 150, 434, 200, 444, 238], [445, 330, 447, 470, 448, 598], [404, 603, 346, 606, 300, 606]]),
  sweat: sym([300, 60], [[340, 60, 386, 74, 422, 98], [432, 150, 440, 200, 448, 244], [452, 340, 456, 460, 457, 556], [453, 566, 447, 578, 445, 601], [400, 605, 346, 606, 300, 606]]),
  jacket: sym([300, 60], [[340, 60, 388, 74, 424, 98], [434, 150, 442, 200, 448, 244], [452, 340, 456, 470, 458, 606], [410, 612, 350, 613, 300, 613]])
};

function volume(id, kind) {
  const longArm = kind === 'long' || kind === 'sweat' || kind === 'jacket';
  const grad = `url(#${id}-${longArm ? 'armL' : 'armS'})`;
  const arm = longArm ? 'M400 80H534V604H400Z' : 'M400 76L580 200L530 300L410 260Z';
  let s = `<g clip-path="url(#${id}-clip)">`;
  if (kind !== 'vest') s += `<g mask="url(#${id}-arms)"><path d="${arm}" fill="${grad}"/><path d="${arm}" fill="${grad}" transform="matrix(-1 0 0 1 600 0)"/></g>`;
  s += `</g><g clip-path="url(#${id}-torso)">
    <rect x="130" y="20" width="340" height="610" fill="url(#${id}-sides)"/>
    <rect x="130" y="20" width="340" height="610" fill="url(#${id}-chest)"/>
    <rect x="130" y="20" width="340" height="610" fill="url(#${id}-hemfade)"/>
    <ellipse cx="446" cy="${kind === 'vest' ? 300 : 262}" rx="34" ry="70" fill="url(#${id}-pit)"/>
    <ellipse cx="154" cy="${kind === 'vest' ? 300 : 262}" rx="34" ry="70" fill="url(#${id}-pit)"/>
  </g>`;
  return s;
}

/** front crew neckline: inside of the back neck + ribbed collar band */
function crewFront(id) {
  const inner = 'M244 58C256 92 276 100 300 100C324 100 344 92 356 58C342 64 322 70 300 70C278 70 258 64 244 58Z';
  const band = 'M244 58C256 92 276 100 300 100C324 100 344 92 356 58L366 62C352 102 328 112 300 112C272 112 248 102 234 62Z';
  return `${fab(inner)}${shade(inner, 0.5)}
    <path d="M250 62C270 70 330 70 350 62" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="5" filter="url(#${id}-b3)"/>
    <rect x="287" y="72" width="26" height="12" rx="1.5" fill="#f4f4f1" fill-opacity=".92"/><path d="M291 77h18M293 80.5h14" stroke="#8b8f96" stroke-width="1"/>
    <path d="M238 66C252 112 348 112 362 66C352 120 248 120 238 66Z" fill="#000" fill-opacity=".22" filter="url(#${id}-b3)"/>
    ${fab(band)}${rib('M239 60C252 98 274 106 300 106C326 106 348 98 361 60', 11)}
    <path d="${band}" fill="#000" fill-opacity=".06"/>
    <path d="M244 58C256 92 276 100 300 100C324 100 344 92 356 58" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.2"/>
    ${stitch('M235 64C250 112 350 112 365 64', 0.22)}`;
}
function crewBack(id) {
  const band = 'M244 58C262 66 282 70 300 70C318 70 338 66 356 58L364 64C344 76 322 80 300 80C278 80 256 76 236 64Z';
  return `<path d="M240 66C262 84 338 84 360 66" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="6" filter="url(#${id}-b3)"/>
    ${fab(band)}${rib('M240 61C262 72 282 75 300 75C318 75 338 72 360 61', 9)}${stitch('M238 68C262 82 338 82 362 68', 0.2)}`;
}

function poloFront(id, longSleeve) {
  const backCollar = 'M244 54C262 40 338 40 356 54C346 64 324 70 300 70C276 70 254 64 244 54Z';
  const leafR = 'M302 98C322 84 342 66 356 50C368 56 378 64 386 72C376 98 358 122 342 140C330 122 316 108 302 98Z';
  const plk = 'M287 98H313V214H287Z';
  return `${fab(backCollar)}${shade(backCollar, 0.42)}
    ${rib('M248 52C266 42 334 42 352 52', 6)}
    ${fab(plk)}<path d="${plk}" fill="#000" fill-opacity=".05"/>
    <path d="M287 98V214H313V98" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.3"/>
    <path d="M287 214C292 220 308 220 313 214" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.2"/>
    ${stitch('M291 104V208M309 104V208M291 208C296 213 304 213 309 208', 0.22)}
    ${button(id, 300, 128)}${button(id, 300, 160)}${button(id, 300, 192)}
    ${both(leafR).map(d => `<path d="${d}" fill="#000" fill-opacity=".3" filter="url(#${id}-b3)" transform="translate(0 4)"/>`).join('')}
    ${both(leafR).map(d => fab(d) + `<path d="${d}" fill="url(#${id}-chest)"/>` + `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.1"/>`).join('')}
    ${stitches(['M307 100C326 87 344 70 357 56M357 56C366 61 374 67 381 74M381 74C371 98 355 120 341 134'], 0.2)}
    ${ribs(['M305 104C324 91 344 72 358 57'], 4)}`;
}
function poloBack(id) {
  const band = 'M240 50C262 40 338 40 360 50L368 70C344 80 322 84 300 84C278 84 256 80 232 70Z';
  return `<path d="M236 74C262 92 338 92 364 74" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="7" filter="url(#${id}-b3)"/>
    ${fab(band)}<path d="${band}" fill="url(#${id}-chest)"/>${rib('M236 60C262 56 338 56 364 60', 18)}
    <path d="${band}" fill="none" stroke="#000" stroke-opacity=".26" stroke-width="1.1"/>${stitch('M236 66C262 76 338 76 364 66', 0.2)}`;
}

function hoodFront(id, { zip = false } = {}) {
  const shell = 'M226 112C204 62 232 6 300 4C368 6 396 62 374 112C350 92 326 86 300 86C274 86 250 92 226 112Z';
  const inside = 'M246 118C236 70 258 26 300 24C342 26 364 70 354 118L300 152Z';
  const rimR = 'M300 24C342 26 364 70 354 118C344 130 326 142 300 156';
  return `<path d="${shell}" fill="#000" fill-opacity=".25" filter="url(#${id}-b6)" transform="translate(0 6)"/>
    ${fab(shell)}<path d="${shell}" fill="url(#${id}-chest)"/>
    <path d="M226 112C204 62 232 6 300 4C368 6 396 62 374 112" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="10" filter="url(#${id}-b6)"/>
    ${fab(inside)}${shade(inside, 0.62)}
    <path d="M262 112C256 76 270 44 300 40C330 44 344 76 338 112" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="14" filter="url(#${id}-b6)"/>
    ${seam('M300 26V6', [3, 0])}
    ${both(rimR).map(d => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="18" filter="url(#${id}-b3)" transform="translate(0 2)"/>`).join('')}
    ${both(rimR).map(d => `<path d="${d}" fill="none" class="garment-color-fill" style="" stroke-width="15"/>`).join('').replace(/class="garment-color-fill" style=""/g, 'class="garment-stroke"')}
    ${both(rimR).map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="15"/>` + stitch(d.replace(/^M300 24/, 'M300 31'), 0.2)).join('')}
    ${zip ? '' : drawstrings(id)}`;
}
function drawstrings(id) {
  const cords = ['M284 150C282 186 285 222 283 262', 'M316 150C318 190 315 226 317 270'];
  return cords.map((d, i) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="7" filter="url(#${id}-b3)" transform="translate(2 3)"/>
    <path d="${d}" fill="none" stroke="#efefea" stroke-width="5.5" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="#b9bab4" stroke-width="5.5" stroke-dasharray="1.2 2.2" stroke-opacity=".5"/>
    <rect x="${i ? 313.5 : 280.5}" y="${i ? 266 : 258}" width="7" height="17" rx="2" fill="url(#${id}-metal)" stroke="#6b7078" stroke-width=".7"/>`).join('') +
    `<circle cx="284" cy="146" r="5" fill="#000" fill-opacity=".45"/><circle cx="316" cy="146" r="5" fill="#000" fill-opacity=".45"/>
     <circle cx="284" cy="146" r="5" fill="none" stroke="url(#${id}-metal)" stroke-width="2"/><circle cx="316" cy="146" r="5" fill="none" stroke="url(#${id}-metal)" stroke-width="2"/>`;
}
function hoodBack(id) {
  const shape = 'M226 74C216 26 254 4 300 4C346 4 384 26 374 74C370 142 348 196 300 206C252 196 230 142 226 74Z';
  return `<path d="${shape}" fill="#000" fill-opacity=".3" filter="url(#${id}-b6)" transform="translate(0 8)"/>
    ${fab(shape)}<path d="${shape}" fill="url(#${id}-chest)"/>
    <path d="${shape}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="12" filter="url(#${id}-b6)"/>
    ${folds(id, ['M330 40C344 80 348 130 338 180'], 0.12, 8)}
    ${seam('M300 8C302 80 302 140 300 204', [3, 0])}
    <path d="${shape}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.2"/>`;
}

function standCollar(id, { tall = false } = {}) {
  const t = tall ? 22 : 26;
  const band = `M300 ${t}C324 ${t} 346 ${t + 5} 358 ${t + 14}L360 62C346 74 324 80 300 80C276 80 254 74 240 62L242 ${t + 14}C254 ${t + 5} 276 ${t} 300 ${t}Z`;
  return `<path d="M240 66C262 92 338 92 360 66" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="8" filter="url(#${id}-b3)"/>
    ${fab(band)}<path d="${band}" fill="url(#${id}-chest)"/>
    <path d="M244 ${t + 16}C262 ${t + 6} 338 ${t + 6} 356 ${t + 16}" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="5"/>
    <path d="M360 62C346 74 324 80 300 80C276 80 254 74 240 62" fill="none" stroke="#000" stroke-opacity=".32" stroke-width="1.4"/>
    ${stitch(`M246 ${t + 19}C262 ${t + 9} 338 ${t + 9} 354 ${t + 19}`, 0.2)}
    <path d="${band}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1"/>`;
}
function standCollarBack(id, { tall = false } = {}) {
  const t = tall ? 22 : 26;
  const band = `M300 ${t}C324 ${t} 346 ${t + 5} 358 ${t + 14}L360 62C346 70 324 74 300 74C276 74 254 70 240 62L242 ${t + 14}C254 ${t + 5} 276 ${t} 300 ${t}Z`;
  return `<path d="M240 64C262 84 338 84 360 64" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="7" filter="url(#${id}-b3)"/>
    ${fab(band)}<path d="${band}" fill="url(#${id}-chest)"/>
    <path d="M360 62C346 70 324 74 300 74C276 74 254 70 240 62" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.3"/>
    ${stitch(`M246 ${t + 19}C262 ${t + 9} 338 ${t + 9} 354 ${t + 19}`, 0.2)}`;
}

function kangaroo(id) {
  const p = 'M210 418C240 410 360 410 390 418L414 552C376 560 224 560 186 552Z';
  return `<path d="${p}" fill="#000" fill-opacity=".22" filter="url(#${id}-b3)" transform="translate(0 3)"/>
    ${fab(p)}<path d="${p}" fill="url(#${id}-chest)"/><path d="${p}" fill="#000" fill-opacity=".04"/>
    ${both('M390 418L414 552').map(d => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="5" filter="url(#${id}-b3)" transform="translate(-4 0)"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="1.4"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1.6" transform="translate(-2.4 0)"/>`).join('')}
    <path d="M210 418C240 410 360 410 390 418" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.3"/>
    ${stitch('M214 424C242 417 358 417 386 424', 0.2)}${stitches(['M384 424L406 546'], 0.2)}`;
}
function splitPockets(id) {
  return both('M310 420L378 420L404 552L312 552').map(d => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="5" filter="url(#${id}-b3)"/>
    <path d="${d}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.3"/>`).join('') +
    stitches(['M314 426L374 426L398 546'], 0.2) +
    both('M378 420L404 552').map(d => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="4" filter="url(#${id}-b3)" transform="translate(-3 0)"/>`).join('');
}
function weltPockets(id) {
  return both('M346 448L396 432').map(d => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="4" stroke-linecap="round" filter="url(#${id}-b3)"/>
    <path d="${d}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>`).join('') +
    both('M344 452L398 436').map(d => zipLine(id, d)).join('');
}
function zipLine(id, d) {
  return `<path d="${d}" fill="none" stroke="url(#${id}-teeth)" stroke-width="4" opacity=".75"/>`;
}

function hivisTeeTapes(id, side) {
  // two hoops around the body, a band on each sleeve and braces over the shoulders
  let s = tapes(id, ['M300 420C350 420 400 418 448 416', 'M300 520C350 520 400 518 448 516'], 22);
  s += tapes(id, ['M470 160C492 178 512 198 528 222'], 16);
  s += side === 'front'
    ? tapes(id, ['M384 80C384 200 386 330 388 420'], 20)
    : tapes(id, ['M384 80C370 200 330 300 300 418'], 20);
  return s;
}
function hivisVestTapes(id, side) {
  let s = tapes(id, ['M300 450C352 450 404 448 452 446', 'M300 540C352 540 404 538 452 536'], 24);
  s += side === 'front' ? tapes(id, ['M374 76C376 200 378 340 380 450'], 22) : tapes(id, ['M374 76C360 220 330 340 300 448'], 22);
  return s;
}

function cargoPocket(id, x, y, w, h, { flap = true, chest = false } = {}) {
  const body = `M${x} ${y}H${x + w}V${y + h - 6}Q${x + w} ${y + h} ${x + w - 6} ${y + h}H${x + 6}Q${x} ${y + h} ${x} ${y + h - 6}Z`;
  const fh = chest ? 20 : 26;
  const fl = `M${x - 3} ${y - 6}H${x + w + 3}V${y + fh - 6}Q${x + w + 3} ${y + fh} ${x + w - 3} ${y + fh}H${x + 3}Q${x - 3} ${y + fh} ${x - 3} ${y + fh - 6}Z`;
  return `<path d="${body}" fill="#000" fill-opacity=".26" filter="url(#${id}-b3)" transform="translate(0 3)"/>
    ${fab(body)}<path d="${body}" fill="url(#${id}-chest)"/><path d="${body}" fill="none" stroke="#000" stroke-opacity=".32" stroke-width="1.2"/>
    ${stitch(`M${x + 4} ${y + 6}V${y + h - 6}Q${x + 4} ${y + h - 4} ${x + 8} ${y + h - 4}H${x + w - 8}Q${x + w - 4} ${y + h - 4} ${x + w - 4} ${y + h - 6}V${y + 6}`, 0.22)}
    ${flap ? `<path d="${fl}" fill="#000" fill-opacity=".3" filter="url(#${id}-b3)" transform="translate(0 4)"/>${fab(fl)}<path d="${fl}" fill="#fff" fill-opacity=".05"/>
    <path d="${fl}" fill="none" stroke="#000" stroke-opacity=".34" stroke-width="1.2"/>${stitch(`M${x + 1} ${y + fh - 7}H${x + w - 1}`, 0.22)}` : ''}`;
}

/* ---------------- assemble ---------------- */
function svg(id, sil, body, extraDefs = '', extraSil = []) {
  const silAll = [sil, ...extraSil];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 650" width="100%" height="100%">
${defs(id, `<clipPath id="${id}-clip">${silAll.map(d => `<path d="${d}"/>`).join('')}</clipPath>${extraDefs}`)}
<ellipse cx="300" cy="628" rx="200" ry="14" fill="#000" opacity=".16" filter="url(#${id}-sh)"/>
${silAll.map(d => `<path d="${d}" fill="#000" opacity=".2" filter="url(#${id}-sh)" transform="translate(0 10)"/>`).join('')}
${fab(sil)}
${body}
<g clip-path="url(#${id}-clip)"><rect width="600" height="650" filter="url(#${id}-grain)" opacity=".13"/></g>
${silAll.map(d => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.3"/>`).join('')}
</svg>`;
}
const torsoClip = (id, d) => `<clipPath id="${id}-torso"><path d="${d}"/></clipPath><mask id="${id}-arms" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="650"><rect width="600" height="650" fill="#fff"/><path d="${d}" fill="#000"/></mask>`;

/* folds & seams per body kind */
const TEE_FOLDS = ['M436 266C424 292 410 306 392 316', 'M332 600C334 576 335 556 333 536', 'M394 598C395 582 393 568 390 556'];
const LONG_FOLDS = ['M436 270C424 296 410 310 392 320', 'M332 600C334 576 335 556 333 536', 'M394 598C395 582 393 568 390 556'];
const ELBOW = ['M466 320C480 330 494 330 506 322', 'M464 350C478 362 494 362 508 352', 'M466 500C480 510 498 510 514 502', 'M466 520C480 530 498 530 514 522'];
const SWEAT_RIB_FOLDS = ['M326 556C328 540 330 528 328 512', 'M362 556C364 538 362 526 360 512', 'M402 556C404 540 402 530 400 516'];

function teeLayers(id, side, { sleeveRib = false } = {}) {
  const hem = side === 'front' ? 'M300 592C346 592 404 589 447 584' : 'M300 592C346 592 404 589 447 584';
  let s = volume(id, 'tee');
  s += folds(id, TEE_FOLDS, 0.12, 7);
  s += folds(id, ['M478 180C492 200 500 220 503 244'], 0.1, 6);
  s += seams(['M356 58C380 70 398 82 414 92', 'M414 92C420 140 428 190 442 230'], [3, 0]);
  s += stitches([hem, 'M300 586C346 586 404 583 447 578'], 0.2);
  if (sleeveRib) {
    s += ribs(['M543 238C530 252 515 262 500 268'], 14);
    s += seams(['M536 224C524 238 510 250 494 258'], [0, 0]);
  } else {
    s += stitches(['M541 224C528 240 512 252 496 262'], 0.2);
  }
  return s;
}
function longLayers(id, side, { cuffRib = true } = {}) {
  let s = volume(id, 'long');
  s += folds(id, LONG_FOLDS, 0.12, 7) + folds(id, ELBOW, 0.1, 6);
  s += seams(['M356 58C380 70 398 82 414 92', 'M414 92C426 150 434 200 444 238'], [3, 0]);
  s += stitches(['M300 592C346 592 404 589 447 584', 'M300 586C346 586 404 583 447 578'], 0.2);
  if (cuffRib) { s += ribs(['M464 568L517 566'], 46); s += seams(['M463 546L516 542'], [0, 0]); }
  return s;
}
function sweatLayers(id, side, { neck = 'hood' } = {}) {
  let s = volume(id, 'sweat');
  s += folds(id, LONG_FOLDS.slice(0, 1).concat(['M444 300C430 330 414 350 398 362']), 0.15, 7) + folds(id, ELBOW.map(d => d.replace(/(\d+)(?= |$|C)/g, x => x)), 0.13, 6);
  s += folds(id, SWEAT_RIB_FOLDS, 0.12, 6);
  s += seams([`M${NECKS[neck].np[0]} ${NECKS[neck].np[1]}C386 74 404 86 422 98`, 'M422 98C432 150 440 200 448 244'], [3, 0]);
  s += ribs(['M300 582C350 582 404 581 451 578'], 42) + ribs(['M466 571L513 569'], 46);
  s += seams(['M300 559C350 559 404 558 455 556', 'M466 547L514 545'], [0, 0]);
  return s;
}
function jacketLayers(id, side) {
  let s = volume(id, 'jacket');
  s += folds(id, ['M438 266C422 300 404 318 384 330', 'M444 300C430 330 414 350 398 362'], 0.14, 7) + folds(id, ELBOW, 0.12, 6);
  s += seams(['M360 62C386 74 406 86 424 98', 'M424 98C434 150 442 200 448 244'], [3, 0]);
  s += seams(['M300 596C350 596 410 594 457 592', 'M466 556L521 554'], [0, 0]);
  // panel seams typical of softshell (front princess lines / back yoke)
  s += side === 'front' ? seams(['M392 92C380 200 382 330 392 600'], [3, 0]) : seams(['M240 150C280 162 320 162 360 150'.replace('M240', 'M150').replace('360 150', '450 150')].slice(0, 1), [0, 3]);
  return s;
}
function vestLayers(id, side, kind) {
  let s = volume(id, 'vest');
  s += folds(id, ['M444 300C430 330 414 350 398 362', 'M330 600C334 560 336 530 332 498'], 0.13, 7);
  // armhole binding
  const ah = kind === 'work' ? 'M398 84C402 150 418 232 452 280' : 'M392 80C398 150 414 236 448 286';
  s += both(ah).map(d => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="8" filter="url(#${id}-b3)" transform="translate(-4 0)"/>`).join('');
  s += stitches([ah.replace(/^M(\d+) (\d+)/, (m0, a, b) => `M${+a - 6} ${+b + 2}`)], 0.22);
  s += seams([kind === 'work' ? 'M356 60C372 70 386 78 398 84' : 'M348 55C362 64 378 72 392 80'], [2, 2]);
  s += stitches(['M300 594C352 594 404 591 450 588'], 0.2);
  return s;
}

/* ---------------- garments ---------------- */
const G = {};

G.tshirt = side => {
  const id = 'ts' + side[0];
  const sil = sym(NECKS.crew.start, [...NECKS.crew.segs, ...BODIES.tee(NECKS.crew.np)]);
  return svg(id, sil, teeLayers(id, side) + (side === 'front' ? crewFront(id) : crewBack(id)), torsoClip(id, TORSO.tee));
};
G.longsleeve = side => {
  const id = 'ls' + side[0];
  const sil = sym(NECKS.crew.start, [...NECKS.crew.segs, ...BODIES.long(NECKS.crew.np)]);
  return svg(id, sil, longLayers(id, side) + (side === 'front' ? crewFront(id) : crewBack(id)), torsoClip(id, TORSO.long));
};
G.polo = side => {
  const id = 'po' + side[0];
  const sil = sym(NECKS.polo.start, [...NECKS.polo.segs, ...BODIES.tee(NECKS.polo.np)]);
  return svg(id, sil, teeLayers(id, side, { sleeveRib: true }) + (side === 'front' ? poloFront(id) : poloBack(id)), torsoClip(id, TORSO.tee));
};
G.poloLong = side => {
  const id = 'pl' + side[0];
  const sil = sym(NECKS.polo.start, [...NECKS.polo.segs, ...BODIES.long(NECKS.polo.np)]);
  return svg(id, sil, longLayers(id, side) + (side === 'front' ? poloFront(id, true) : poloBack(id)), torsoClip(id, TORSO.long));
};
G.hoodie = side => {
  const id = 'hd' + side[0];
  const sil = sym(NECKS.hood.start, [...NECKS.hood.segs, ...BODIES.sweat(NECKS.hood.np)]);
  const body = sweatLayers(id, side) + (side === 'front' ? kangaroo(id) + hoodFront(id) : hoodBack(id));
  return svg(id, sil, body, torsoClip(id, TORSO.sweat));
};
G.sweatshirt = side => {
  const id = 'sw' + side[0];
  const sil = sym(NECKS.crew.start, [...NECKS.crew.segs, ...BODIES.sweat(NECKS.crew.np)]);
  return svg(id, sil, sweatLayers(id, side, { neck: 'crew' }) + (side === 'front' ? crewFront(id) : crewBack(id)), torsoClip(id, TORSO.sweat));
};
G.zipHoodie = side => {
  const id = 'zh' + side[0];
  const sil = sym(NECKS.hood.start, [...NECKS.hood.segs, ...BODIES.sweat(NECKS.hood.np)]);
  const body = sweatLayers(id, side) + (side === 'front' ? splitPockets(id) + zipper(id, 300, 140, 600) + hoodFront(id, { zip: true }) + drawstrings(id) : hoodBack(id));
  return svg(id, sil, body, torsoClip(id, TORSO.sweat));
};
G.zipJacket = side => {
  const id = 'zj' + side[0];
  const sil = sym(NECKS.stand.start, [...NECKS.stand.segs, ...BODIES.sweat(NECKS.stand.np)]);
  const body = sweatLayers(id, side, { neck: 'stand' }) + (side === 'front' ? splitPockets(id) + standCollar(id) + zipper(id, 300, 28, 600) : standCollarBack(id));
  return svg(id, sil, body, torsoClip(id, TORSO.sweat));
};
G.softshell = side => {
  const id = 'ss' + side[0];
  const sil = sym(NECKS.stand.start, [...NECKS.stand.segs, ...BODIES.jacket(NECKS.stand.np)]);
  const body = jacketLayers(id, side) + (side === 'front' ? weltPockets(id) + standCollar(id, { tall: true }) + zipper(id, 300, 24, 608) + zipChest(id) : standCollarBack(id, { tall: true }));
  return svg(id, sil, body, torsoClip(id, TORSO.jacket));
};
function zipChest(id) {
  return `<path d="M222 204L274 190" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="6" stroke-linecap="round" filter="url(#${id}-b3)"/>
    <path d="M222 204L274 190" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
    <path d="M222 204L274 190" fill="none" stroke="url(#${id}-teeth)" stroke-width="3.5"/>
    <path d="M268 186l8 -2 2 10 -8 2z" fill="url(#${id}-metal)" stroke="#5d636b" stroke-width=".7"/><path d="M271 195l4 -1 2.5 12 -4 1z" fill="url(#${id}-metal)" stroke="#5d636b" stroke-width=".7"/>`;
}
G.hivisTee = side => {
  const id = 'ht' + side[0];
  const sil = sym(NECKS.crew.start, [...NECKS.crew.segs, ...BODIES.tee(NECKS.crew.np)]);
  return svg(id, sil, teeLayers(id, side) + `<g clip-path="url(#${id}-clip)">${hivisTeeTapes(id, side)}</g>` + (side === 'front' ? crewFront(id) : crewBack(id)), torsoClip(id, TORSO.tee));
};
G.hivisVest = side => {
  const id = 'hv' + side[0];
  const sil = sym(NECKS.vneck.start, [...NECKS.vneck.segs, ...BODIES.vest(NECKS.vneck.np)]);
  const torso = sil;
  let body = vestLayers(id, side, 'hivis') + `<g clip-path="url(#${id}-clip)">${hivisVestTapes(id, side)}</g>`;
  if (side === 'front') {
    const v = 'M252 55C264 104 284 146 300 172C316 146 336 104 348 55C336 59 320 64 300 64C280 64 264 59 252 55Z';
    body += `${fab(v)}${shade(v, 0.5)}<path d="M258 62C270 104 288 140 300 160C312 140 330 104 342 62" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="10" filter="url(#${id}-b3)"/>`;
    body += both('M252 55C264 104 284 146 300 172').map(d => `<path d="${d}" fill="none" class="garment-stroke" stroke-width="9"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="9"/>`).join('');
    body += `<path d="M300 172V600" stroke="#000" stroke-opacity=".38" stroke-width="1.6"/><path d="M296 176V598" stroke="#000" stroke-opacity=".12" stroke-width="5" filter="url(#${id}-b3)"/>`;
    body += stitch('M304 176L304 596', 0.22);
  } else {
    body += `<path d="M252 55C270 64 284 66 300 66C316 66 330 64 348 55" fill="none" class="garment-stroke" stroke-width="8"/>${stitch('M254 62C272 70 328 70 346 62', 0.2)}`;
  }
  return svg(id, sil, body, torsoClip(id, torso));
};
G.workVest = side => {
  const id = 'wv' + side[0];
  const sil = sym(NECKS.vcollar.start, [...NECKS.vcollar.segs, ...BODIES.workvest(NECKS.vcollar.np)]);
  let body = vestLayers(id, side, 'work');
  if (side === 'front') {
    body += cargoPocket(id, 330, 200, 78, 84, { chest: true }) + cargoPocket(id, 192, 200, 78, 84, { chest: true });
    body += cargoPocket(id, 318, 410, 104, 118) + cargoPocket(id, 178, 410, 104, 118);
    const collar = 'M300 34C324 34 344 38 354 46L356 62C344 72 322 78 300 78C278 78 256 72 244 62L246 46C256 38 276 34 300 34Z';
    body += `${fab(collar)}<path d="${collar}" fill="url(#${id}-chest)"/><path d="${collar}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.1"/>${stitch('M250 50C266 42 334 42 350 50', 0.2)}`;
    body += zipper(id, 300, 36, 604);
    body += `<rect x="352" y="152" width="40" height="12" rx="2" fill="#000" fill-opacity=".35"/><path d="M356 158h32" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="3 2"/>`;
  } else {
    const collar = 'M300 34C324 34 344 38 354 46L356 62C344 70 322 74 300 74C278 74 256 70 244 62L246 46C256 38 276 34 300 34Z';
    body += `${fab(collar)}<path d="${collar}" fill="url(#${id}-chest)"/><path d="${collar}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.1"/>`;
    body += seam('M196 150C250 162 350 162 404 150', [0, 3]);
  }
  return svg(id, sil, body, torsoClip(id, sil));
};

/* ---------------- write ---------------- */
let n = 0;
for (const [key, fn] of Object.entries(G)) {
  for (const side of ['front', 'back']) {
    // strokes that must follow the garment colour use class garment-stroke (studio.js paints stroke)
    const out = fn(side).replace(/class="garment-stroke"/g, 'class="garment-color-stroke" stroke="#2b2d33"').replace(/\n\s*\n/g, '\n');
    writeFileSync(OUT + (side === 'front' ? `${key}.svg` : `${key}-back.svg`), out);
    n++;
  }
}
console.log(`wrote ${n} files to ${OUT}`);
