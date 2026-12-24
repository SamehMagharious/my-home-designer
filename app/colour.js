// Own colours and palettes. A colour belongs to one area of one floor ('*' = everywhere on it) and sits on the calculated light, like the ready-made colours.
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gam = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055, clamp = x => Math.min(1, Math.max(0, x));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), hex = c => '#' + c.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
// OKLab: distances in it match what the eye sees
const lab = c => { const [r, g, b] = c.map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const unlab = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => gam(Math.max(0, v))); };
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const HEX = /^#[0-9a-f]{6}$/i;

/* ---------- reading a palette: a picture, an Adobe .ase file, or any text with colour codes ---------- */
function main8(px) { // px: list of OKLab colours. Groups them, most different first
  const n = px.length; if (!n) return []; const C = [px.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0])]; C[0] = px.reduce((b, p) => far(p, C[0]) < far(b, C[0]) ? p : b); const d = px.map(p => far(p, C[0]));
  const tally = new Map(); for (const p of px) { const k = p.map(v => Math.round(v * 20)).join(); tally.set(k, (tally.get(k) || 0) + 1); } const w = px.map(p => tally.get(p.map(v => Math.round(v * 20)).join()) / n);
  while (C.length < 10) { let i = 0, b = -1; for (let j = 0; j < n; j++) { const v = d[j] * d[j] * Math.sqrt(w[j]); if (v > b) { b = v; i = j; } } if (d[i] < .05) break; C.push(px[i]); for (let j = 0; j < n; j++) d[j] = Math.min(d[j], far(px[j], px[i])); }
  let N = []; for (let r = 0; r < 14; r++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of px) { let k = 0, b = 9; for (let i = 0; i < C.length; i++) { const v = far(p, C[i]); if (v < b) { b = v; k = i; } } const s = S[k]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; } S.forEach((s, i) => { if (s[3]) C[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }); N = S.map(s => s[3] / n); }
  const out = []; for (const i of C.map((_, i) => i).sort((a, b) => N[b] - N[a])) if (N[i] > .012 && !out.some(o => far(o, C[i]) < .055)) out.push(C[i]); return out.slice(0, 8);
}
async function picture(f) {
  const m = await createImageBitmap(f), k = Math.min(1, 150 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.max(1, m.width * k); c.height = Math.max(1, m.height * k); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = m.width > 400; g.drawImage(m, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, at = (x, y) => { const i = (Math.floor(y) * c.width + Math.floor(x)) * 4; return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; }; let px = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push(lab([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]));
  const e = [at(0, 0), at(c.width - 1, 0), at(0, c.height - 1), at(c.width - 1, c.height - 1)].map(lab); // a white card around the colours is paper, not a colour
  if (e.every(q => q[0] > .97 && Math.hypot(q[1], q[2]) < .02)) { const rest = px.filter(p => !(p[0] > .97 && Math.hypot(p[1], p[2]) < .02)); if (rest.length > px.length * .08) px = rest; } return main8(px).map(p => hex(unlab(p)));
}
function ase(b) {
  const v = new DataView(b), out = []; let p = 12; for (let n = v.getUint32(8); n-- && p + 6 <= v.byteLength;) { const type = v.getUint16(p), end = p + 6 + v.getUint32(p + 2); if (type === 1) { const m = String.fromCharCode(...new Uint8Array(b, p + 8 + v.getUint16(p + 6) * 2, 4)).trim();
    if (m === 'RGB') out.push(hex([x2(v, p, 0), x2(v, p, 1), x2(v, p, 2)])); else if (m === 'Gray') out.push(hex([0, 0, 0].map(() => x2(v, p, 0)))); else if (m === 'CMYK') { const k = 1 - x2(v, p, 3); out.push(hex([0, 1, 2].map(i => (1 - x2(v, p, i)) * k))); } else if (m === 'LAB') { const L = x2(v, p, 0) * 100, fy = (L + 16) / 116, h = t => t ** 3 > .008856 ? t ** 3 : (t - 16 / 116) / 7.787, X = .9642 * h(fy + x2(v, p, 1) / 500), Y = h(fy), Z = .8249 * h(fy - x2(v, p, 2) / 200); out.push(hex([3.1339 * X - 1.6169 * Y - .4906 * Z, -.9788 * X + 1.9161 * Y + .0335 * Z, .0719 * X - .229 * Y + 1.4052 * Z].map(c => gam(Math.max(0, c))))); } } p = end; } return out;
}
const x2 = (v, p, i) => v.getFloat32(p + 8 + v.getUint16(p + 6) * 2 + 4 + i * 4);
export async function readPalette(f) {
  let c; if (/^image\//.test(f.type)) c = await picture(f); else { const b = await f.arrayBuffer(); if (b.byteLength > 2e6) throw new Error('That file is too large for a palette.'); c = b.byteLength > 12 && String.fromCharCode(...new Uint8Array(b, 0, 4)) === 'ASEF' ? ase(b) : [...new TextDecoder().decode(b).matchAll(/(?:#|0x|\b)([0-9a-f]{6})\b/gi)].map(m => '#' + m[1].toLowerCase()); }
  c = [...new Set(c.map(x => x.toLowerCase()))].slice(0, 12); if (!c.length) throw new Error('No colours found in that file.'); return c.sort((a, b) => lab(rgb(b))[0] - lab(rgb(a))[0]);
}

/* ---------- putting colours on a floor ---------- */
const ZONES = { bath: ['bath', 'lobby'] }; // areas made of more than one part of the house
export const areaOf = zone => Object.keys(ZONES).find(k => ZONES[k].includes(zone)) || zone;
export function colours(a) {
  const W = a.world, I = W.info, parts = []; // every material of the floor with the object and room it belongs to
  const scan = () => { parts.length = 0; for (const n in W.els) (W.els[n].traverse ? W.els[n] : W.els[n].g || W.els[n].group)?.traverse(q => { for (const o of [q.material].flat()) if (o?.isMeshStandardMaterial && o.userData.own) parts.push([n, String(o.userData.own.m).split('#')[0], I.elements[n]?.zone, o]); }); };
  const of = (key, scope) => { if (!parts.length) scan(); const f = I.finishes.find(x => x.key === key), all = parts.filter(([n, m]) => f?.on?.[m] && (f.on[m] === '*' || f.on[m].includes(n))); if (scope === '*') return all; const z = ZONES[scope] || [scope], here = all.filter(p => z.includes(p[2])); return here.length ? here : all; };
  function paint(key, scope, c) { const f = I.finishes.find(x => x.key === key), t = f.choices[W.finish[key] || 0]?.tex; for (const [, m, , o] of of(key, scope)) { const avg = I.avg[t && I.mats[m][0] ? t : I.mats[m][0]]; o.color.set(c); if (avg) { o.color.r /= avg[0]; o.color.g /= avg[1]; o.color.b /= avg[2]; } } }
  const own = {}, set0 = W.setFinish; // {finish: {area: colour}}
  const again = key => { for (const s of Object.keys(own[key] || {}).sort((x, y) => (y === '*') - (x === '*'))) paint(key, s, own[key][s]); };
  W.setFinish = async (key, i) => { await set0(key, i); again(key); a.wake?.(); };
  W.late = async () => { parts.length = 0; for (const k of new Set([...Object.keys(W.finish).filter(k => W.finish[k]), ...Object.keys(own)])) await W.setFinish(k, W.finish[k] || 0); }; // furniture that arrives later takes the chosen colours
  const put = async (key, scope, c) => { const o = own[key] ||= {}; if (scope === '*') for (const s in o) delete o[s]; if (c) o[scope] = c; else delete o[scope]; if (!Object.keys(o).length) delete own[key]; await W.setFinish(key, W.finish[key] || 0); };
  const now = (key, scope) => own[key]?.[scope] || own[key]?.['*'] || null;
  const plain = (key, scope) => { const x = now(key, scope); if (x) return x; const c = I.finishes.find(f => f.key === key).choices[W.finish[key] || 0], s = c?.color || c?.swatch; return HEX.test(s) ? s : null; };
  return { own, put, now, usable: key => !!I.finishes.find(f => f.key === key)?.on && of(key, '*').length > 0, get: () => structuredClone(own), async load(v = {}) { for (const k of new Set([...Object.keys(own), ...Object.keys(v)])) { delete own[k]; if (v[k] && I.finishes.some(f => f.key === k)) own[k] = { ...v[k] }; await W.setFinish(k, W.finish[k] || 0); } },
    /* a palette on a whole area: light colours on walls, each textile and front gets the palette colour closest in depth, spread so all colours are used */
    async spread(scope, keys, pal) { const P = pal.map(h => ({ h, l: lab(rgb(h)), n: 0 })), L = keys.filter(k => !/floor|steps|mural|paint|metal|rug|stone|brick|pietra|^bar$/i.test(k)).map(k => ({ k, c: plain(k, scope) })).filter(x => x.c).map(x => ({ ...x, l: lab(rgb(x.c)) }));
      const chroma = l => Math.hypot(l[1], l[2]); L.sort((x, y) => /wall|panel/i.test(y.k) - /wall|panel/i.test(x.k) || chroma(y.l) - chroma(x.l)); const top = P.reduce((b, p) => p.l[0] > b.l[0] ? p : b);
      for (const x of L) { if (/wall|panel/i.test(x.k)) { top.n += .5; const q = top.l, k = Math.max(q[0], .87); await put(x.k, scope, q[0] >= .87 ? top.h : hex(unlab([k, q[1] * .45, q[2] * .45]))); continue; } const soft = /accent|cushion|throw|puff|bench/i.test(x.k); let b = null, bd = 9; for (const p of P) { const v = Math.abs(p.l[0] - x.l[0]) * (soft ? .5 : 1) + p.n * .16 - (soft ? chroma(p.l) * 1.2 : 0); if (v < bd) { bd = v; b = p; } } b.n++; await put(x.k, scope, b.h); } return L.length; } };
}
