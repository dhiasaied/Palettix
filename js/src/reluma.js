import { $, $$, views, say, clamp } from './lib.js';
import { stage, sun, THREE, still } from './stage.js';

// Places on the island. x,z: map position. adds: new supply in MW. load: demand picked up in MW.
const N = [
  { id: 'skarn', name: 'Skarn hydro', x: -5.1, z: -2.3, adds: 180, load: 0, homes: 0, on: true, cities: 3, why: 'Started on its own batteries.' },
  { id: 'tovik', name: 'Tovik switchyard', x: -2.7, z: -1.6, load: 4, homes: 3100, from: ['skarn'], cities: 3, why: 'Opens the road to the hospital, the gas plant and the wind farm.' },
  { id: 'aldra', name: 'Aldra hospital', x: -3.1, z: 1.4, load: 22, homes: 9400, from: ['tovik'], cities: 9, why: 'Its own generators have fuel for another 3 hours 10 minutes.' },
  { id: 'helm', name: 'Port Helm gas plant', x: .1, z: 2.4, load: 14, adds: 320, homes: 0, from: ['tovik', 'aldra'], cities: 6, why: 'Needs 14 MW to start. Gives 320 MW back.' },
  { id: 'kestrel', name: 'Kestrel wind', x: -.4, z: -3.3, load: 2, adds: 90, homes: 800, from: ['tovik'], cities: 2, why: 'Wind is steady at 11 metres a second until 23:00.' },
  { id: 'brannoy', name: 'Brannoy', x: 2.5, z: .9, load: 72, homes: 61000, from: ['helm'], cities: 20, why: 'Water pumping for the whole east coast.' },
  { id: 'ost', name: 'Ostmark cable', x: 5.9, z: -1.9, load: 0, adds: 400, homes: 0, from: ['brannoy', 'marren'], cities: 2, why: 'The neighbouring grid is ready to join. Large blocks become safe afterwards.' },
  { id: 'marren', name: 'Marren city', x: 2.4, z: -1.7, load: 128, homes: 148000, from: ['kestrel', 'brannoy'], cities: 42, why: 'Picked up as one block. Heating makes the first minutes heavier than usual.' },
  { id: 'ulven', name: 'Ulven smelter', x: 5.4, z: 1.9, load: 140, homes: 12200, from: ['brannoy', 'ost'], cities: 9, why: 'The pots freeze after 5 hours without power.' },
];
const at = id => N.find(n => n.id === id);
const LINES = [];
for (const n of N) for (const f of n.from || []) LINES.push({ a: at(f), b: n });
const start = () => ({ min: 134, sel: 'tovik', log: [[134, 'Skarn hydro running, 180 MW available'], [121, 'Skarn turbine 2 started on battery'], [0, 'Whole grid lost after Ostmark cable fault']] });
let S = start();
const cap = () => N.reduce((a, n) => a + (n.on ? n.adds || 0 : 0), 0);
const use = () => N.reduce((a, n) => a + (n.on ? n.load : 0), 0) + 12;
const homes = () => N.reduce((a, n) => a + (n.on ? n.homes : 0), 0);
const ALL = N.reduce((a, n) => a + n.homes, 0);
// Teaching model: the dip grows with the size of the new load against what is running.
const dip = n => n.load / cap() * 6;
const low = n => 50 - dip(n);
const LIMIT = 49;
const state = n => n.on ? 'on' : !n.from.some(f => at(f).on) ? 'wait' : low(n) < LIMIT || use() + n.load > cap() ? 'risk' : 'can';
const clock = m => { const t = 15 * 60 + 42 + m; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const dur = m => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;

// ---------- lists ----------
function panels() {
  const open = N.filter(n => ['can', 'risk'].includes(state(n))).sort((a, b) => dip(a) - dip(b));
  const wait = N.filter(n => state(n) === 'wait');
  $('#steps').innerHTML = open.length ? open.map(n => {
    const r = state(n) === 'risk';
    return `<li><button class="step ${r ? 'risk' : ''}" data-id="${n.id}" aria-pressed="${n.id === S.sel}"><strong>${n.name}</strong><span>${n.adds ? `gives ${n.adds} MW` : `takes ${n.load} MW`}</span><span class="dip">${low(n).toFixed(2)} Hz<small>${r ? 'would trip' : 'lowest point'}</small></span></button></li>`;
  }).join('') : '<li class="done-all">The whole island has power.</li>';
  $('#steps').previousElementSibling.textContent = open.length ? (open.every(n => state(n) === 'risk') ? 'Within reach, but not safe' : 'Within reach, safest first') : 'Restoration complete';
  $('#later-h').hidden = !wait.length;
  $('#later').innerHTML = wait.map(n => `<li><b>${n.name}</b>Needs ${n.from.map(f => at(f).name).join(' or ')} first</li>`).join('');
  $('#homes').textContent = `${homes().toLocaleString('en-GB')} of ${ALL.toLocaleString('en-GB')}`;
  $('#cap').textContent = cap() + ' MW';
  $('#use').textContent = use() + ' MW';
  $('#clock').textContent = dur(S.min);
  $('#log').innerHTML = S.log.map(([m, t, bad]) => `<li class="${bad ? 'bad' : ''}"><time>${clock(m)}</time><span>${t}</span></li>`).join('');
  alarms(); note(); sim();
}
function pick(id) { S.sel = id; panels(); tint(); }
$('#steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const id = b.dataset.id; pick(id); $(`#steps [data-id=${id}]`)?.focus(); } });

// ---------- what if ----------
const curve = (d, t) => -d * 1.55 * Math.exp(-t * .55) * Math.sin(Math.min(t * 1.15, Math.PI)) - d * .16 * (1 - Math.exp(-t));
function sim() {
  const n = at(S.sel), st = state(n), el = $('#sim');
  if (st === 'on' || st === 'wait') {
    el.innerHTML = `<div><h3>${n.name}</h3><p>${st === 'on' ? (n.adds ? `Running and giving ${n.adds} MW.` : `Has power. ${n.homes.toLocaleString('en-GB')} homes connected.`) : `No live line reaches it yet. It needs ${n.from.map(f => at(f).name).join(' or ')} first.`}</p></div>`;
    return;
  }
  const d = dip(n), risk = st === 'risk', peak = Math.max(...Array.from({ length: 80 }, (_, i) => -curve(1, i / 10)));
  const y = h => 4 + (50.1 - h) / 1.5 * 70;
  const pts = Array.from({ length: 101 }, (_, i) => `${i * 3},${y(Math.max(48.6, 50 + curve(d / peak, i / 10))).toFixed(1)}`).join(' ');
  el.innerHTML = `<div><h3>${n.adds ? 'Connect' : 'Energise'} ${n.name}</h3><p>${n.why}</p>${risk ? `<p class="risk-t">Too big for ${cap()} MW. Protection would cut it off again.</p>` : ''}</div>
  <div class="well"><svg viewBox="0 0 300 78" preserveAspectRatio="none" role="img" aria-label="Predicted frequency falls to ${low(n).toFixed(2)} hertz, limit 49.00"><path d="M0 ${y(49)}H300" stroke="#ff6b7d" stroke-width="1.5" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/><path d="M0 ${y(50)}H300" stroke="#8b9191" vector-effect="non-scaling-stroke"/><polyline points="${pts}" fill="none" stroke="${risk ? '#ff6b7d' : '#ffe9b8'}" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><span>${n.load ? `Falls to ${low(n).toFixed(2)} Hz.` : 'No dip expected.'} Protection acts at 49.00.</span></div>
  <button class="do ${risk ? 'risk' : ''}" id="do">${risk ? 'Try it anyway' : n.adds ? 'Connect it' : 'Energise it'}</button>`;
  $('#do').addEventListener('click', act);
}
let event = null;
function act() {
  const n = at(S.sel), ok = state(n) === 'can', d = dip(n);
  event = { t: 0, d, ok };
  S.min += ok ? 7 : 12;
  const peak = low(n).toFixed(2);
  if (ok) {
    n.on = true;
    n.trip = false;
    n.born = performance.now();
    S.log.unshift([S.min, `${n.name} ${n.adds ? `connected, ${n.adds} MW more` : `energised, ${n.load} MW`}. Lowest ${peak} Hz`]);
    say(`${n.name} has power. ${homes().toLocaleString('en-GB')} homes connected.`);
    const nxt = N.filter(x => state(x) === 'can').sort((a, b) => dip(a) - dip(b))[0] || N.find(x => state(x) === 'risk');
    if (nxt) S.sel = nxt.id;
  } else {
    n.trip = true;
    S.log.unshift([S.min, `${n.name} tripped at 49.00 Hz. Line checked and ready again`, true]);
    say(`${n.name} tripped. Twelve minutes lost.`);
    const b = N.filter(x => state(x) === 'can')[0];
    if (b) S.sel = b.id;
  }
  panels(); tint();
  ($('#do') || $('#sim')).focus?.({ preventScroll: true });
}

// ---------- frequency trace ----------
const cv = $('#trace'), hist = new Array(240).fill(50);
let acc = 0, lastT = performance.now();
requestAnimationFrame(function run(now) {
  requestAnimationFrame(run);
  const dt = Math.min(.1, (now - lastT) / 1000);
  lastT = now;
  acc += dt;
  if (acc < .1) return;
  acc = 0;
  const t = now / 1000;
  let f = 50 + Math.sin(t * .7) * .012 + Math.sin(t * 2.3) * .008;
  if (event) {
    event.t += .14;
    f += curve(event.d / .85, event.t);
    if (!event.ok && f < 49) { event.d *= .5; event.ok = true; }
    if (event.t > 12) event = null;
  }
  hist.push(f);
  hist.shift();
  $('#hz').textContent = f.toFixed(2);
  $('.hz').classList.toggle('low', f < 49.3);
  const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(2, devicePixelRatio);
  if (!w) return;
  if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const g = cv.getContext('2d');
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, h);
  const y = v => h * .28 + (50 - v) * h * .62;
  g.lineWidth = 1;
  g.strokeStyle = '#8b9191';
  g.beginPath(); g.moveTo(0, y(50)); g.lineTo(w, y(50)); g.stroke();
  g.strokeStyle = '#ff6b7d';
  g.setLineDash([5, 4]);
  g.beginPath(); g.moveTo(0, y(49)); g.lineTo(w, y(49)); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = '#ffe9b8';
  g.lineWidth = 2.5;
  g.beginPath();
  hist.forEach((v, i) => g.lineTo(i / 239 * w, y(v)));
  g.stroke();
});

// ---------- alarms, grouped by cause ----------
const C = [
  { t: 'No supply from Tovik', d: 'Breakers, pumps and telecoms between Aldra and Port Helm.', n: 118, ids: ['tovik', 'aldra', 'helm'] },
  { t: 'Brannoy and Marren are dark', d: 'Water pressure, tunnels, street signals and lift calls.', n: 142, ids: ['brannoy', 'marren'] },
  { t: 'Ostmark cable is open', d: 'Started it all at 15:42. Repaired at 17:20 and waiting to join.', n: 37, ids: ['ost'] },
  { t: 'Sites waiting on their own', d: 'Kestrel wind and the Ulven smelter.', n: 15, ids: ['kestrel', 'ulven'] },
];
const left = c => Math.round(c.n * c.ids.filter(i => !at(i).on).length / c.ids.length);
function alarms() {
  const total = C.reduce((a, c) => a + left(c), 0), k = C.filter(left).length;
  $('#al-n').textContent = total || '';
  $('#al-h').textContent = total ? `${total} alarms, ${k} ${k === 1 ? 'cause' : 'causes'}` : 'No alarms';
  $('#causes').innerHTML = C.map(c => {
    const l = left(c), next = c.ids.find(i => !at(i).on);
    return `<article class="cause ${l ? '' : 'ok'}"><span class="n">${l}</span><h2>${c.t}</h2><p>${l ? c.d : 'Cleared.'}</p><div><div class="ticks" aria-hidden="true">${Array.from({ length: c.n }, (_, i) => `<i class="${i < l ? '' : 'off'}"></i>`).join('')}</div>${l ? `<button data-id="${next}">Show ${at(next).name} on the map</button>` : ''}</div></article>`;
  }).join('');
}
$('#causes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick(b.dataset.id); location.hash = 'restore'; } });

// ---------- handover ----------
let edited = false;
$('#note').addEventListener('input', () => { edited = true; });
function note() {
  if (edited) return;
  const dark = N.filter(n => !n.on), can = N.filter(n => state(n) === 'can').sort((a, b) => dip(a) - dip(b)), risk = N.filter(n => state(n) === 'risk');
  $('#note').value = `At ${clock(S.min)} we have ${cap()} MW available and ${use()} MW in use.\n${homes().toLocaleString('en-GB')} of ${ALL.toLocaleString('en-GB')} homes have power.\n\n${dark.length ? `Still dark: ${dark.map(n => n.name).join(', ')}.` : 'Nothing is dark.'}\n${can.length ? `Next safe step: ${can[0].name}, lowest point ${low(can[0]).toFixed(2)} Hz.` : ''}${risk.length ? `\nDo not energise yet: ${risk.map(n => n.name).join(', ')}.` : ''}${at('aldra').on ? '' : '\nAldra hospital is on its own generators.'}`;
}
$('#hand').addEventListener('click', () => {
  const s = $('#sign').value.trim().toUpperCase();
  if (!s) { $('#handed').textContent = 'Add your initials first, so the night desk knows who to call.'; $('#sign').focus(); return; }
  $('#handed').textContent = `Handed over by ${s} at ${clock(S.min)}. The night desk has the note.`;
  S.log.unshift([S.min, `Desk handed over by ${s}`]);
  panels();
});
addEventListener('keydown', e => { const v = { F1: 'restore', F2: 'alarms', F3: 'handover' }[e.key]; if (v) { e.preventDefault(); location.hash = v; } });
$('#reset').addEventListener('click', () => { N.forEach(n => { n.on = n.id === 'skarn'; n.trip = false; n.born = 0; }); S = start(); edited = false; $('#handed').textContent = ''; $('#sign').value = ''; panels(); tint(); say('Exercise restarted'); });

// ---------- the island ----------
const st = stage($('#map'), { fov: 27, dist: 22, yaw: -.18, pitch: .8, target: [-.25, 0, .2], label: 'Map of the island. Districts light up when they have power.', limits: { minPitch: .4, maxPitch: 1.3, minYaw: -1.2, maxYaw: 1.2 }, tick });
const cells = [], boxes = [];
let hex, city, lines = [];
$('#tags').innerHTML = N.map(n => `<button class="tag" data-id="${n.id}">${n.name.replace(/ (hydro|switchyard|hospital|gas plant|wind|cable|city|smelter)$/, '<i> $1</i>')}</button>`).join('');
$('#tags').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.id); });
if (st) {
  st.wide = 1.62;
  let seed = 41;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wave = (x, z) => Math.sin(x * .9 + 1.3) * Math.cos(z * 1.1 - .4) + .5 * Math.sin(x * 2.1 - z * 1.7) + .28 * Math.cos(x * 3.7 + z * 3.1);
  const R = .25, W = R * Math.sqrt(3), o = new THREE.Object3D();
  for (let j = -14; j <= 14; j++) for (let i = -20; i <= 20; i++) {
    const x = (i + (j & 1) / 2) * W, z = j * R * 1.5;
    const shore = 1 - (x / 7.9) ** 2 - (z / 4.5) ** 2 + wave(x * .8, z * .8) * .17;
    const near = N.reduce((a, n) => Math.min(a, Math.hypot(n.x - x, n.z - z)), 9);
    if (shore < .06 && near > .75) continue;
    // mountains in the north-west, around the dam
    const h = .16 + Math.max(0, shore) * .22 + Math.max(0, 1.5 - Math.hypot(x + 5.2, z + 3.2) * .5) * (1.1 + wave(x * 2, z * 2) * .45) + Math.max(0, wave(x, z)) * .1;
    const own = N.reduce((a, n) => { const d = Math.hypot(n.x - x, n.z - z) / (n.cities > 20 ? 1.35 : 1); return d < a[1] ? [n, d] : a; }, [null, 99]);
    cells.push({ x, z, h: Math.max(.12, h), n: own[0], d: own[1], k: .9 + r() * .2 });
  }
  hex = new THREE.InstancedMesh(new THREE.CylinderGeometry(R * .965, R * .965, 1, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .95 }), cells.length);
  cells.forEach((c, i) => { o.position.set(c.x, 0, c.z); o.scale.set(1, c.h, 1); o.updateMatrix(); hex.setMatrixAt(i, o.matrix); hex.setColorAt(i, new THREE.Color('#333')); });
  hex.castShadow = hex.receiveShadow = true;
  const ground = (x, z) => cells.reduce((a, c) => { const d = Math.hypot(c.x - x, c.z - z); return d < a[1] ? [c.h, d] : a; }, [0, 99])[0];
  for (const n of N) {
    n.h = ground(n.x, n.z);
    const own = cells.filter(c => c.n === n).sort((a, b) => a.d - b.d).slice(0, Math.ceil(n.cities / 1.6));
    for (let i = 0; i < n.cities * 3; i++) {
      const c = own[Math.floor(r() ** 1.5 * own.length)], s = .05 + r() * .055;
      boxes.push({ n, x: c.x + (r() - .5) * .3, z: c.z + (r() - .5) * .3, y: c.h, s, t: (.07 + r() * .16) * (n.cities > 18 ? 1.2 + 2.2 * Math.max(0, 1 - c.d / 1.1) : 1), late: r() * .9 });
    }
  }
  city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .8 }), boxes.length);
  boxes.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.scale.set(b.s, b.t, b.s); o.updateMatrix(); city.setMatrixAt(i, o.matrix); city.setColorAt(i, new THREE.Color('#555')); });
  city.castShadow = true;
  st.scene.add(hex, city);
  for (const l of LINES) {
    const A = new THREE.Vector3(l.a.x, l.a.h + .5, l.a.z), B = new THREE.Vector3(l.b.x, l.b.h + .5, l.b.z), n = Math.max(2, Math.round(A.distanceTo(B) / .85)), mat = new THREE.MeshBasicMaterial({ color: '#777' });
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const p = A.clone().lerp(B, i / n);
      p.y = Math.max(p.y, ground(p.x, p.z) + .42);
      pts.push(p);
      const g = ground(p.x, p.z), m = new THREE.Mesh(new THREE.CylinderGeometry(.012, .035, p.y - g, 4), mat);
      m.position.set(p.x, (p.y + g) / 2, p.z);
      st.scene.add(m);
    }
    for (let i = 0; i < n; i++) {
      const mid = pts[i].clone().lerp(pts[i + 1], .5);
      mid.y -= .1;
      st.scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(pts[i], mid, pts[i + 1]), 8, .016, 5), mat));
    }
    lines.push({ ...l, mat });
  }
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ opacity: .35 }));
  sea.rotation.x = -Math.PI / 2;
  sea.receiveShadow = true;
  st.scene.add(sea, new THREE.HemisphereLight(0xe8eeee, 0x3a3e3f, 1.5));
  sun(st.scene, { at: [-7, 9, -5], range: 10, power: 1.7, map: 2048 });
  st.canvas.addEventListener('pointerup', e => { if (st.moved > 6) return; const h = st.pick(e, [hex]); if (h) pick(cells[h.instanceId].n.id); });
  st.after = () => {
    $$('.tag').forEach(b => {
      const n = at(b.dataset.id), [x, y] = st.project(new THREE.Vector3(n.x, n.h + .95, n.z)), w = b.offsetWidth, W2 = $('#map').clientWidth;
      b.style.transform = `translate(${clamp(x - w / 2, 4, W2 - w - 4).toFixed(1)}px,${clamp(y - 30, 4, 9999).toFixed(1)}px)`;
    });
  };
}
let glowT = 0;
const cDark = new THREE.Color('#454a4b'), cSel = new THREE.Color('#6d7475'), cLit = new THREE.Color('#d9c596'), cCore = new THREE.Color('#ffe9b8'), bDark = new THREE.Color('#5d6364'), bLit = new THREE.Color(4, 3.5, 2.5), tmp = new THREE.Color();
function tint() {
  $$('.tag').forEach(b => { const n = at(b.dataset.id), s = state(n); b.className = `tag ${s === 'on' ? 'on' : s === 'wait' ? '' : 'can'} ${n.trip ? 'trip' : ''} ${S.sel === n.id ? 'sel' : ''}`; b.setAttribute('aria-label', `${n.name}, ${{ on: 'has power', can: 'ready', risk: 'too big for now', wait: 'waiting' }[s]}`); });
  glowT = performance.now() + 2200;
  st?.touch();
}
function tick() {
  if (!hex || !hex.instanceColor) return false;
  const now = performance.now();
  if (now > glowT + 100) return false;
  // light spreads outward from the substation
  const lit = (n, wait) => n.on ? (n.born && !still() ? clamp((now - n.born) / 900 - wait) : 1) : 0;
  cells.forEach((c, i) => {
    const on = lit(c.n, c.d * .45);
    tmp.copy(c.n.id === S.sel ? cSel : cDark).multiplyScalar(c.k);
    if (on) tmp.lerp(c.d < .8 ? cCore : cLit, on * clamp(1.15 - c.d * .24, .3, 1));
    hex.setColorAt(i, tmp);
  });
  boxes.forEach((b, i) => { tmp.copy(bDark).lerp(bLit, lit(b.n, b.late)); city.setColorAt(i, tmp); });
  lines.forEach(l => l.mat.color.set(l.a.on && l.b.on ? '#fff6dc' : '#8b9191'));
  hex.instanceColor.needsUpdate = city.instanceColor.needsUpdate = true;
  return true;
}
panels(); tint();
views(() => st?.touch());
