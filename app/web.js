// Stands in for the Mac program when the app is a website: the floors come from floors.json, saved designs stay in this browser. There is no chat here.
const KEY = 'home-designer.designs', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }, heard = {};
const tell = (type, v) => heard[type]?.forEach(f => f({ data: JSON.stringify(v) }));
const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { throw new Error('This browser has no room left for saved designs. Delete one first.'); } tell('designs', v); };
const api = {
  'api/look'() { return {}; }, // only the Mac app keeps it in the project
  'api/designs'(b) {
    const all = read(), name = String(b.name || '').trim().slice(0, 60); if (!name) throw new Error('Give it a name.');
    if (all.some(d => d.floor === b.floor && d.id !== b.id && d.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a design called “${name}”.`);
    const old = all.find(d => d.id === b.id); if (old) old.name = name; else all.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), floor: b.floor, name, choices: b.choices || {}, picture: b.picture || null, at: Date.now() }); write(all); return {};
  },
  'api/designs/delete'(b) { write(read().filter(d => d.id !== b.id)); return {}; },
};
export const post = async (p, b = {}) => { if (!api[p]) throw new Error('This works in the Mac app only.'); return api[p](b); };
export function events() {
  const e = { addEventListener: (t, f) => (heard[t] ||= []).push(f) };
  fetch('floors.json', { cache: 'no-cache' }).then(r => r.json()).then(floors => { tell('designs', read()); tell('state', { floors, site: new URL('.', location.href).href, /* the first page passes a shared design on to design.html */ chat: [], queue: [], claude: { ok: true }, jobs: [] }); }).catch(() => e.onerror?.());
  addEventListener('storage', x => x.key === KEY && tell('designs', read())); return e;
}

/* what was loaded once stays on this device (sw.js); on a computer the other floors are fetched quietly once the first one is ready */
navigator.serviceWorker?.register('sw.js').catch(() => {});
export async function ahead(floors, now) {
  const c = navigator.connection; if (!navigator.serviceWorker || matchMedia('(pointer:coarse)').matches || c?.saveData || (c?.effectiveType && c.effectiveType !== '4g')) return; await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) return;
  for (const f of floors) if (f.id !== now) for (const u of f.first || []) { while (document.hidden) await new Promise(r => setTimeout(r, 2000)); await fetch(u, { priority: 'low' }).then(r => r.arrayBuffer()).catch(() => {}); }
}
