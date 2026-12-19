// Behaviour shared by the eight products. Nothing visual lives here.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => 1 - Math.pow(1 - clamp(t), 3);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let live;
export function say(msg) {
  if (!live) {
    live = document.createElement('div');
    live.setAttribute('role', 'status');
    live.className = 'sr';
    document.body.append(live);
  }
  live.textContent = '';
  setTimeout(() => { live.textContent = msg; }, 40);
}

// Views are <section data-view="name">; links are <a href="#name" data-go>.
export function views(onShow = () => {}) {
  const all = $$('[data-view]');
  const names = all.map(v => v.dataset.view);
  function show(first) {
    const raw = location.hash.slice(1);
    if (raw && !names.includes(raw)) return;
    const name = raw || names[0];
    all.forEach(v => { v.hidden = v.dataset.view !== name; });
    $$('a[data-go]').forEach(a => {
      if (a.getAttribute('href') === '#' + name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.body.dataset.at = name;
    if (!first) {
      scrollTo(0, 0);
      const h = $(`[data-view="${name}"] h1, [data-view="${name}"] h2`);
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
    onShow(name);
  }
  addEventListener('hashchange', () => show(false));
  show(true);
}

// Single-choice group: arrow keys move focus, aria-pressed marks the choice.
export function choice(root, onPick) {
  const items = () => $$('button', root);
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    items().forEach(x => x.setAttribute('aria-pressed', x === b));
    onPick(b.dataset.value, b);
  });
  root.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    const l = items(), i = l.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    l[(i + d + l.length) % l.length].focus();
  });
}

export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
