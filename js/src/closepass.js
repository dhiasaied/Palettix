import { $, $$, views, choice, say, clamp, lerp, ease } from './lib.js';
import { stage, sun, THREE, still } from './stage.js';
import { mesh } from 'topojson-client';
import land from 'world-atlas/land-110m.json';

// p: probability of collision. hist: one estimate per tracking update, oldest first, with a spread in powers of ten.
const E = [
  { id: 'k', us: 'Owl 7', them: 'fragment', when: 'Thursday 17:42', hrs: 31, miss: 212, p: 3.1e-4, hist: [[-4.9, 1.5], [-4.6, 1.2], [-4.2, .9], [-3.9, .6], [-3.51, .35]], incl: [97, 64],
    text: 'Tracking has improved five times since Saturday and the odds have risen each time. The fragment cannot steer.', dl: 'Last upload before the pass: Thursday 04:10, over Svalbard.',
    opts: [['Stay on course', 3.1e-4, 212, 'Costs nothing. Next tracking update in 5 hours.', 'Stay for now'], ['Small burn, 2 cm per second', 4.7e-7, 1400, '9 g of fuel, about two days of mission life.', 'Plan this burn'], ['Turn flat and use drag', 5.2e-5, 390, 'No fuel. Six hours without images.', 'Plan this turn'], ['Late burn, 6 cm per second', 1.1e-6, 900, '31 g of fuel, but two more tracking updates first.', 'Plan this burn']] },
  { id: 'm', us: 'Owl 3', them: 'Meridian 114', when: 'Friday 09:05', hrs: 46, miss: 640, p: 4.2e-5, hist: [[-5.2, 1.3], [-4.9, 1], [-4.5, .8], [-4.38, .5]], incl: [97, 53], talk: true,
    text: 'The other satellite is active and can steer. Its operator has not said whether it plans to.', dl: 'Agree with Meridian before Thursday 20:00.',
    opts: [['Stay on course', 4.2e-5, 640, 'Only safe if Meridian also stays, or moves by agreement.', 'Stay for now'], ['Small burn, 1 cm per second', 9e-8, 1900, '5 g of fuel. Tell Meridian first.', 'Plan this burn']] },
  { id: 'w', us: 'Owl 7', them: 'Aura 2, retired', when: 'Saturday 02:18', hrs: 63, miss: 3100, p: 8e-7, hist: [[-5.4, 1.4], [-5.9, 1], [-6.1, .7]], incl: [97, 82], text: 'The odds are falling as tracking improves. Nothing to do yet.', dl: 'No deadline yet.', opts: [['Stay on course', 8e-7, 3100, 'Costs nothing. We keep watching.', 'Stay for now']] },
  { id: 'b', us: 'Owl 5', them: 'bolt, 11 cm', when: 'Sunday 11:50', hrs: 97, miss: 5200, p: 2e-8, hist: [[-7.1, 1.6], [-7.7, 1.2]], incl: [97, 71], text: 'Seen twice, by one radar. The spread is wide but even its worst case is under the action line.', dl: 'No deadline yet.', opts: [['Stay on course', 2e-8, 5200, 'Costs nothing. We keep watching.', 'Stay for now']] },
];
const odds = p => { const n = 1 / p, d = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); const r = Math.round(n / d) * d; return r >= 1e6 ? `1 in ${+(r / 1e6).toFixed(1)} million` : `1 in ${r.toLocaleString('en-GB')}`; };
const km = m => m >= 1000 ? `${+(m / 1000).toFixed(1)} km` : `${m} m`;
let cur = E[0], opt = 0, mode = 'near', T = -18;
const log = [['9 Dec, 13:20', 'Owl 2 and a spent stage', '1 in 7,400', 'Small burn, 1 cm per second', 'R. Okafor, checked by L. Brandt'], ['2 Dec, 08:05', 'Owl 5 and Halcyon 9', '1 in 41,000', 'Halcyon moved, we stayed', 'L. Brandt, checked by R. Okafor'], ['21 Nov, 22:47', 'Owl 1 and a panel fragment', '1 in 160,000', 'Stayed on course', 'R. Okafor']];

function queue() {
  $('#queue').innerHTML = E.map(e => `<button data-value="${e.id}" class="${e.p > 1e-4 && e.plan === undefined ? 'hot' : ''}" aria-pressed="${e === cur}"><b>${e.us} and ${e.them.split(',')[0]}</b><i>${e.plan !== undefined ? 'Planned' : e.hrs + ' h'}</i><span>${e.when}</span><i>${odds(e.p)}</i></button>`).join('');
}
choice($('#queue'), v => { cur = E.find(e => e.id === v); opt = cur.plan ?? 0; all(); });

function all() { queue(); read(); options(); target(); }
function read() {
  const o = cur.opts[opt], p = o[1];
  $('#odds').textContent = opt ? `${odds(p)} ${cur.plan === opt ? 'after the' : 'if you'} ${o[0].startsWith('Turn') ? 'turn' : 'burn'}` : `${odds(p)} chance of collision`;
  $('#plain').textContent = cur.text;
  trend(p);
}
function trend(p) {
  const X = i => 78 + i * 62, Y = l => 14 + (-2.6 - l) / 6.2 * 148, h = cur.hist, n = h.length - 1;
  const up = h.map(([l, s], i) => `${X(i)},${Y(l + s * .6).toFixed(1)}`), dn = h.map(([l, s], i) => `${X(i)},${Y(Math.max(-8.7, l - s)).toFixed(1)}`).reverse();
  const end = Y(Math.max(-8.6, Math.log10(p))).toFixed(1);
  $('#trend').setAttribute('aria-label', `Odds at each tracking update, now ${odds(cur.p)}. Action line at 1 in 10,000.${opt ? ` With this option, ${odds(p)}.` : ''}`);
  $('#trend').innerHTML = `${[-4, -6, -8].map(l => `<path d="M78 ${Y(l)}H452" stroke="${l === -4 ? '#b5006b' : '#b9bccb'}" ${l === -4 ? 'stroke-width="1.5"' : ''}/><text x="0" y="${Y(l) + 4}" ${l === -4 ? 'style="fill:#b5006b;font-weight:600"' : ''}>${{ [-4]: '1 in 10k', [-6]: '1 in 1M', [-8]: '1 in 100M' }[l]}</text>`).join('')}
  <polygon points="${[...up, ...dn].join(' ')}" fill="#e3e7ef" stroke="#56536a" stroke-dasharray="3 3"/>
  <polyline points="${h.map(([l], i) => `${X(i)},${Y(l)}`).join(' ')}" fill="none" stroke="#1c1a26" stroke-width="2"/>
  ${h.map(([l], i) => `<circle cx="${X(i)}" cy="${Y(l)}" r="${i === n ? 5 : 3.2}" fill="#1c1a26"/>`).join('')}
  ${opt ? `<path d="M${X(n)} ${Y(h[n][0])}L${X(n) + 62} ${end}" stroke="#1c1a26" stroke-width="2" stroke-dasharray="6 5"/><circle cx="${X(n) + 62}" cy="${end}" r="6" fill="#fbfbfd" stroke="#1c1a26" stroke-width="2.5"/>` : ''}
  <text x="${X(0)}" y="186">first seen</text><text x="${X(n)}" y="186" text-anchor="middle">now</text>${opt ? `<text x="${X(n) + 62}" y="186" text-anchor="middle">after</text>` : ''}`;
}
function options() {
  $('#opts').innerHTML = cur.opts.map((o, i) => `<button class="opt" data-value="${i}" aria-pressed="${i === opt}"><b>${o[0]}</b><i>${odds(o[1])}</i><span>${o[3]}</span></button>`).join('');
  $('#dl').textContent = cur.plan !== undefined ? 'Waiting for L. Brandt to check it.' : cur.dl;
  const b = $('#commit');
  b.textContent = cur.plan === opt ? 'Planned' : cur.opts[opt][4];
  b.disabled = cur.plan === opt;
}
choice($('#opts'), v => { opt = +v; read(); target(); options(); $(`#opts [data-value="${v}"]`).focus(); });
$('#commit').addEventListener('click', () => {
  cur.plan = opt;
  const o = cur.opts[opt];
  log.unshift(['Today, 10:42', `${cur.us} and ${cur.them}`, odds(cur.p), o[0], 'You, not yet checked']);
  queue(); options(); read(); table();
  say(`${o[0]} planned for ${cur.us}. Sent for a second check.`);
});

// ---------- the scene ----------
const st = stage($('#plot'), { fov: 30, dist: 13, yaw: .62, pitch: .34, shadows: false, label: 'The two satellites passing each other, with the space each one might really be in.', limits: { minPitch: -.5, maxPitch: 1.3, minDist: 7, maxDist: 20 }, tick });
const near = new THREE.Group(), far = new THREE.Group(), G = {};
let gap = 1, gapGoal = 1, shift = 0;
const INK = 0x1c1a26, MAG = 0xb5006b;
if (st) {
  st.wide = 1.15;
  st.scene.add(near, far, new THREE.HemisphereLight(0xffffff, 0xc7cbd8, 2.4));
  sun(st.scene, { at: [5, 7, 6], power: 1.6 });
  const lineM = (c, o = 1) => new THREE.LineBasicMaterial({ color: c, transparent: o < 1, opacity: o });
  const solid = c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 });
  const box = (w, h, d, c, p, g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), solid(c)); m.position.set(...p); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), lineM(INK))); g.add(m); return m; };
  // Owl: small imaging satellite with two wings
  G.us = new THREE.Group();
  box(.34, .3, .5, 0xffffff, [0, 0, 0], G.us);
  for (const s of [-1, 1]) { box(.06, .05, .16, 0xb9bccb, [0, 0, s * .32], G.us); box(.4, .02, .78, 0x3d3a52, [0, 0, s * .8], G.us); for (let i = -1; i <= 1; i++) box(.41, .024, .012, 0xffffff, [0, 0, s * .8 + i * .2], G.us); }
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, .14, 24), solid(0x3d3a52)); lens.position.y = -.2; G.us.add(lens);
  // the other object: a bent plate, or another satellite
  G.junk = new THREE.Group();
  const bent = new THREE.CylinderGeometry(.5, .5, .62, 18, 2, true, 0, 1.5); const bm = new THREE.Mesh(bent, new THREE.MeshStandardMaterial({ color: MAG, side: 2, roughness: .7 })); bm.position.set(-.2, 0, -.35); bm.add(new THREE.LineSegments(new THREE.EdgesGeometry(bent, 20), lineM(INK))); G.junk.add(bm);
  G.other = new THREE.Group();
  box(.3, .5, .3, 0xffffff, [0, 0, 0], G.other); box(.02, .46, 1, MAG, [0, 0, .72], G.other);
  G.them = new THREE.Group(); G.them.add(G.junk, G.other);
  near.add(G.us, G.them);
  // uncertainty drawn as engraved contour shells
  const shell = (a, b, c, col, n = 9) => {
    const g = new THREE.Group(), ring = [];
    for (let i = 0; i <= 72; i++) ring.push(new THREE.Vector3(0, Math.cos(i / 36 * Math.PI), Math.sin(i / 36 * Math.PI)));
    const geo = new THREE.BufferGeometry().setFromPoints(ring);
    for (let i = 1; i < n; i++) { const t = i / n * Math.PI, l = new THREE.Line(geo, lineM(col, .6)); l.position.x = Math.cos(t); l.scale.set(1, Math.sin(t), Math.sin(t)); g.add(l); }
    for (let i = 0; i < 4; i++) { const r = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring.map(v => new THREE.Vector3(v.z, v.y, 0))), lineM(col, .6)); r.rotation.x = i * Math.PI / 4; g.add(r); }
    const fill = new THREE.Mesh(new THREE.SphereGeometry(.985, 40, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .06, depthWrite: false })); g.add(fill);
    g.scale.set(a, b, c);
    return g;
  };
  G.su = shell(1.25, .42, .5, INK); G.st = shell(2.1, .7, .85, MAG); near.add(G.su, G.st);
  const track = (col) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-14, 0, 0), new THREE.Vector3(14, 0, 0)]), new THREE.LineDashedMaterial({ color: col, dashSize: .22, gapSize: .14 })); l.computeLineDistances(); near.add(l); return l; };
  G.tu = track(INK); G.tt = track(MAG);
  G.dim = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-.16, 0, 0), new THREE.Vector3(.16, 0, 0), new THREE.Vector3(-.16, 1, 0), new THREE.Vector3(.16, 1, 0)]), lineM(MAG)); near.add(G.dim);
  // sounding grid below, so depth reads
  const grid = []; for (let i = -14; i <= 14; i++) grid.push([i, -14, i, 14], [-14, i, 14, i]);
  const gg = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(grid.flatMap(([a, b, c, d]) => [new THREE.Vector3(a * .8, -2.3, b * .8), new THREE.Vector3(c * .8, -2.3, d * .8)])), lineM(0xb4b9c9)); near.add(gg);
  G.s1 = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0xc3c8d6 })); G.s2 = G.s1.clone(); for (const s of [G.s1, G.s2]) { s.rotation.x = -Math.PI / 2; s.position.y = -2.29; near.add(s); }

  // whole orbit: an engraved globe
  const R = 2.5, v3 = (lo, la, r = R) => { const a = la * Math.PI / 180, o = lo * Math.PI / 180; return new THREE.Vector3(r * Math.cos(a) * Math.cos(o), r * Math.sin(a), -r * Math.cos(a) * Math.sin(o)); };
  const globe = new THREE.Group(); far.add(globe); G.globe = globe;
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * .994, 64, 48), new THREE.MeshBasicMaterial({ color: 0xfbfbfd })));
  const seg = []; const add = (a, b) => seg.push(a, b);
  for (let lo = -180; lo < 180; lo += 15) for (let la = -75; la < 75; la += 5) add(v3(lo, la), v3(lo, la + 5));
  for (let la = -75; la <= 75; la += 15) for (let lo = -180; lo < 180; lo += 5) add(v3(lo, la), v3(lo + 5, la));
  globe.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), lineM(0xc3c8d6)));
  for (const r of [1.001, 1.004, 1.007]) { const c = []; for (const l of mesh(land).coordinates) for (let i = 1; i < l.length; i++) c.push(v3(...l[i - 1], R * r), v3(...l[i], R * r)); globe.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(c), lineM(INK))); }
  const circ = (r, col) => { const p = []; for (let i = 0; i <= 200; i++) p.push(new THREE.Vector3(r * Math.cos(i / 100 * Math.PI), 0, r * Math.sin(i / 100 * Math.PI))); const g = new THREE.Group(); const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), lineM(col)); const tube = new THREE.Mesh(new THREE.TorusGeometry(r, .012, 8, 200), new THREE.MeshBasicMaterial({ color: col })); tube.rotation.x = Math.PI / 2; const d = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 16), new THREE.MeshBasicMaterial({ color: col })); g.add(l, tube, d); g.userData = { r, d }; far.add(g); return g; };
  G.ou = circ(R * 1.14, INK); G.ot = circ(R * 1.14 + .004, MAG);
  G.x = new THREE.Mesh(new THREE.TorusGeometry(.2, .018, 10, 48), new THREE.MeshBasicMaterial({ color: MAG })); far.add(G.x);
  st.after = label;
}
const missY = m => .5 + Math.log10(m / 150) * 1.25;
function target() {
  gapGoal = missY(cur.opts[opt][2]);
  if (!st) return;
  G.junk.visible = cur.id !== 'm' && cur.id !== 'w'; G.other.visible = !G.junk.visible;
  $('.mk .us').textContent = cur.us; $('.mk .them').textContent = cur.them; $('.mk .gap').textContent = km(cur.opts[opt][2]);
  st.touch(); time();
}
// Both orbits share the crossing direction +x at time zero.
function place() {
  const x = T * .11;
  G.us.position.set(x, gap / 2, 0); G.su.position.copy(G.us.position); G.tu.position.y = gap / 2;
  const a = 1.05, y = -gap / 2;
  G.them.position.set(-x * Math.cos(a) * 1.15, y, x * Math.sin(a) * 1.15); G.them.rotation.set(T * .05 + .7, T * .035 + .5, .5); if (G.other.visible) G.them.rotation.set(0, a, 0);
  G.st.position.copy(G.them.position); G.st.rotation.y = a; G.tt.position.y = y; G.tt.rotation.y = a;
  G.dim.position.set(0, y, 0); G.dim.scale.y = gap; G.dim.visible = Math.abs(T) < 9;
  G.s1.position.x = x; G.s1.scale.set(1.25, .5, 1); G.s2.position.set(G.them.position.x, -2.288, G.them.position.z); G.s2.scale.set(2.1, .85, 1); G.s2.rotation.z = a;
  const th = T / 60 * 1.5;
  [[G.ou, cur.incl[0], 1], [G.ot, cur.incl[1], -1]].forEach(([o, i, s]) => { o.rotation.set(s * i * Math.PI / 180, 0, 0); o.userData.d.position.set(o.userData.r * Math.cos(th), 0, o.userData.r * Math.sin(th)); });
  G.x.position.set(2.5 * 1.14, 0, 0); G.x.rotation.y = Math.PI / 2;
}
function label() {
  const isNear = mode === 'near', el = $$('.mk span'), W = $('#plot').clientWidth, H = $('#plot').clientHeight, v = new THREE.Vector3();
  const put = (e, p, dx, dy, show = true) => { const [x, y] = st.project(p), w = e.offsetWidth; e.style.visibility = show ? '' : 'hidden'; e.style.transform = `translate(${clamp(x + dx, 10, W - w - 10).toFixed(1)}px,${clamp(y + dy, 76, H - 120).toFixed(1)}px)`; };
  if (isNear) { put(el[0], v.copy(G.us.position), 30, -78); put(el[1], v.copy(G.them.position), 34, 56); put(el[2], v.set(0, 0, 0), 14, -12, Math.abs(T) < 9); } else { put(el[0], G.ou.userData.d.getWorldPosition(new THREE.Vector3()), 14, -30); put(el[1], G.ot.userData.d.getWorldPosition(new THREE.Vector3()), 14, 12, Math.abs(T) > 6); put(el[2], v, 0, 0, false); }
}
let play = still() ? 0 : 1;
function tick(dt) {
  if (!G.us) return false;
  const d = gapGoal - gap;
  gap += Math.abs(d) < .002 || still() ? d : d * Math.min(1, dt * 4);
  // opens by easing up to the moment of closest approach, then waits for the reader
  if (play > 0) { play = Math.max(0, play - dt / 4); T = lerp(0, -48, 1 - ease(1 - play)); $('#time').value = T; time(); }
  near.visible = mode === 'near'; far.visible = !near.visible;
  place();
  return Math.abs(d) > .002 || play > 0;
}
function time() { const t = +$('#time').value; $('#tt').textContent = Math.abs(t) < .6 ? `Closest approach, ${cur.when}` : `${Math.abs(Math.round(t))} seconds ${t < 0 ? 'before' : 'after'} closest approach`; $('#time').setAttribute('aria-valuetext', $('#tt').textContent); }
$('#time').addEventListener('input', e => { play = 0; T = +e.target.value; time(); st?.touch(); });
choice($('#zoom'), v => { mode = v; if (st) { st.yaw = v === 'near' ? .62 : 1.15; st.pitch = v === 'near' ? .34 : .3; st.touch(); } });

// ---------- the other operator ----------
const msgs = [['Meridian', '08:12', 'We see the same pass on Friday. Our odds are 1 in 31,000. No plan on our side yet.']];
const STEPS = [
  [['We will move. Please hold your plan', 'We will move Owl 3 by 1 cm per second on Thursday at 21:30. Please keep Meridian 114 on its current course.', 'Agreed. Meridian 114 stays on course until Friday 10:00. Send us your new track after the burn.', { mover: 'Owl 3', holder: 'Meridian 114, until Friday 10:00' }], ['Could you move instead?', 'Owl 3 has little fuel left. Could Meridian 114 move, and we stay?', 'We can. 0.5 cm per second on Thursday at 22:10. Please do not burn.', { mover: 'Meridian 114', holder: 'Owl 3, until Friday 10:00' }], ['Wait for one more tracking update', 'Can we both wait for tonight’s tracking and speak at 19:00?', 'Fine with us. We will hold until 19:00.', { mover: '', holder: 'Both, until 19:00 today' }]],
];
let deal = null;
function talk() {
  $('#thread').innerHTML = msgs.map(m => `<li class="${m[0] === 'You' ? 'me' : ''}"><b>${m[0]}, ${m[1]}</b>${m[2]}</li>`).join('');
  $('#agree').innerHTML = [['Pass', 'Friday 09:05, 640 m apart'], ['Who moves', deal?.mover], ['Who holds', deal?.holder], ['Confirmed by', deal && 'Both operators']].map(([a, b]) => `<div><dt>${a}</dt><dd class="${b ? '' : 'open'}">${b || 'Not agreed yet'}</dd></div>`).join('');
  $('#say').innerHTML = deal ? (deal.mover === 'Owl 3' ? '<button data-plan>Open Owl 3 and plan the burn</button>' : '') : STEPS[0].map((s, i) => `<button data-i="${i}">${s[0]}</button>`).join('');
}
$('#say').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.plan !== undefined) { cur = E[1]; opt = 1; all(); location.hash = 'chart'; return; }
  const s = STEPS[0][b.dataset.i];
  msgs.push(['You', '10:42', s[1]]);
  talk();
  $('#say').innerHTML = '<p>Meridian is writing…</p>';
  setTimeout(() => { msgs.push(['Meridian', '10:44', s[2]]); deal = s[3]; talk(); }, 1500);
});
function table() { $('#table').innerHTML = `<thead><tr>${['When', 'Encounter', 'Odds then', 'Decision', 'Who'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${log.map(l => `<tr>${l.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`; }

all(); talk(); table(); time();
gap = gapGoal;
views(() => st?.touch());
