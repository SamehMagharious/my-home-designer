// Floors made as separate pages that are one place: floors.json says "partOf" and where the door is. Both parts use the same metres,
// so one plan can show both, and a spot on it belongs to one of them
export const place = (floors, id) => { const main = floors.find(f => f.id === id)?.partOf || id; return floors.filter(f => f.ready && (f.id === main || f.partOf === main)); };
const outer = (floors, id) => place(floors, id).find(f => f.partOf), within = (o, x, z) => o.plan.some(([a, b, w, h]) => x >= a && x < a + w && z >= b && z < b + h);

/* near the door between the parts: where it leads and what to call it */
export function door(floors, id, x, z) { const o = outer(floors, id); if (!o || Math.hypot(x - o.door.at[0], z - o.door.at[1]) > 2) return null; return id === o.id ? { to: o.partOf, say: o.door.in } : { to: o.id, say: o.door.out }; }
/* where you stand, and look, just after coming through that door */
export const threshold = (floors, id) => { const o = outer(floors, id); return id === o.id ? o.door.outside : o.door.inside; };

/* adds the other part's plan to the one on the page. html: the other part's page; look: what is chosen there */
export function joinPlan(d, floors, id, html, look, go) {
  const svg = d.querySelector('#map'), o = outer(floors, id), other = place(floors, id).find(f => f.id !== id), NS = 'http://www.w3.org/2000/svg', own = svg.viewBox.baseVal, V = { x: own.x, y: own.y, w: own.width, h: own.height };
  const src = new DOMParser().parseFromString(/<svg id="map"[\s\S]*?<\/svg>/.exec(html)[0], 'text/html').querySelector('svg'), first = JSON.parse(/"options": ?(\{[^}]*\})/.exec(html)?.[1] || '{}'), chosen = Object.fromEntries(Object.entries(first).map(([g, L]) => [g, L.includes(look?.[g]) ? look[g] : L[0]]));
  const mk = (t, a) => { const e = d.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; }, [mine, theirs] = [mk('g'), mk('g')], me = svg.querySelector('#me');
  src.querySelector('#me')?.remove(); for (const e of src.querySelectorAll('[data-p]')) if (!Object.values(chosen).includes(e.dataset.p)) e.remove(); for (const g in chosen) theirs.dataset[g] = chosen[g];
  theirs.append(...[...src.childNodes].map(n => d.importNode(n, true))); mine.append(...[...svg.childNodes].filter(n => n !== me));
  const clip = mk('clipPath', { id: 'joined' }); clip.append(...o.plan.map(([x, y, width, height]) => mk('rect', { x, y, width, height }))); (id === o.id ? mine : theirs).setAttribute('clip-path', 'url(#joined)'); // the garden's drawing stops at the house
  svg.prepend(clip, ...(id === o.id ? [mine, theirs] : [theirs, mine])); const b = src.getAttribute('viewBox').split(' ').map(Number), x = Math.min(V.x, b[0]), y = Math.min(V.y, b[1]), w = Math.max(V.x + V.w, b[0] + b[2]) - x, h = Math.max(V.y + V.h, b[1] + b[3]) - y; svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  /* the page reads a click by the size its own plan had, so a click is passed on as if it still had that size */
  let passing = false; svg.parentNode.addEventListener('click', e => { if (passing || !svg.contains(e.target)) return; e.stopPropagation(); const r = svg.getBoundingClientRect(), px = x + (e.clientX - r.left) / r.width * w, pz = y + (e.clientY - r.top) / r.height * h;
    if (within(o, px, pz) !== (id === o.id)) return go(other.id, { x: px, z: pz }); passing = true; svg.dispatchEvent(new d.defaultView.MouseEvent('click', { clientX: r.left + (px - V.x) / V.w * r.width, clientY: r.top + (pz - V.y) / V.h * r.height })); passing = false; }, true);
}
