import { $, $$, views, say, lerp, clamp } from './lib.js';
import { stage, THREE, still } from './stage.js';

const DEPT = { LX: 'Lights', SQ: 'Sound', FLY: 'Flies', DR: 'Stage right' };
// look: what the audience sees after the cue. Values drive the stage model.
const CUES = [
  { c: 'LX 40', what: 'House out', t: 'House lights out, moon on the quay', s: { house: 0, moon: 1 } },
  { c: 'SQ 12', what: 'Harbour', t: 'Water and distant bells', s: {} },
  { c: 'FLY 3', what: 'Lantern in', t: 'Lantern comes in, downstage left', s: { lantern: 1 } },
  { c: 'LX 41', what: 'Lantern lit', t: 'Warm pool under the lantern', s: { flame: 1, moon: .55 } },
  { c: 'LX 42', what: 'Window', t: 'Upstairs window comes on', s: { window: 1 } },
  { c: 'DR A', what: 'Door', t: 'House door opens', s: { door: 1 } },
  { c: 'SQ 13', what: 'Storm', t: 'Thunder, far then near', s: {} },
  { c: 'LX 43', what: 'Lightning', t: 'Cold flashes from the left', s: { storm: 1, moon: .2, flame: .5 } },
  { c: 'FLY 4', what: 'Sail in', t: 'Torn sail drops behind the house', s: { sail: 1 } },
  { c: 'LX 44', what: 'Blackout', t: 'Everything out on her last word', s: { storm: 0, moon: 0, flame: 0, window: 0 } },
];
// Original text. `>` marks a stage direction; [[n|words]] is where cue n is called.
const TEXT = [
  [null, '>[[0|The house goes dark.]] A quay at night. Ropes, a stair, one tall house.'],
  [null, '>[[1|Water against stone.]]'],
  ['MAREN', 'You said you would be home before the tide. The tide has been and gone.'],
  ['ISAK', 'The lamps were late. All of them, all the way to the point. [[2|Here. Hold this one.]]'],
  [null, '>He reaches up. The lantern comes down to meet his hand.'],
  ['MAREN', 'It is heavier than it looks.'],
  ['ISAK', 'That is the oil. [[3|Now light it.]]'],
  [null, '>She does. For the first time we see both their faces.'],
  ['MAREN', 'Father is awake. [[4|Look.]]'],
  [null, '>They both look up at the house.'],
  ['ISAK', 'Then he has heard every word we said.'],
  ['MAREN', 'He always has. [[5|He is coming down.]]'],
  [null, '>The door. Nobody in it.'],
  ['ISAK', 'Maren. [[6|That is not your father.]]'],
  ['MAREN', 'It is only weather.'],
  ['ISAK', '[[7|Get away from the water!]]'],
  [null, '>White light. [[8|Something enormous falls behind the house.]]'],
  ['MAREN', 'It is the Ingrid. It is her sail. They came back for the light, and the light was [[9|late.]]'],
];
let at = 0, stood = false, ready = new Set(), timers = [], t0 = null, held = false, heldAt = 0;
const runs = [];
const dept = c => c.split(' ')[0];

// ---------- script ----------
$('#script').innerHTML = TEXT.map(([who, t]) => {
  const dir = t.startsWith('>'), cues = [...t.matchAll(/\[\[(\d+)\|/g)].map(m => +m[1]);
  const body = t.replace(/^>/, '').replace(/\[\[(\d+)\|([^\]]+)\]\]/g, '<mark data-m="$1">$2</mark>');
  return `${who ? `<div class="ln who"><span></span><p class="nm">${who}</p></div>` : ''}<div class="ln" ${cues.length ? `data-c="${cues[0]}"` : ''}>${cues.length ? `<button class="cue" data-i="${cues[0]}">${CUES[cues[0]].c}<span class="sr">, ${CUES[cues[0]].what}. Jump here</span></button>` : '<span></span>'}<p class="${dir ? 'dir' : ''}">${dir ? `(${body})` : body}</p></div>`;
}).join('');
$('#script').addEventListener('click', e => { const b = e.target.closest('.cue'); if (b) jump(+b.dataset.i); });

function jump(i) {
  clear(); at = i; stood = false;
  snap(); paint(true);
  say(`Next is ${CUES[i].c}`);
}
function clear() { timers.forEach(clearTimeout); timers = []; ready.clear(); }

function paint(scroll) {
  const q = CUES[at];
  $$('.cue').forEach(b => { const i = +b.dataset.i; b.className = `cue ${i < at ? 'gone' : i === at ? (stood ? 'stby' : 'next') : ''}`; });
  $$('.ln').forEach(l => l.classList.toggle('at', +l.dataset.c === at));
  const st = $('#stand'), go = $('#go'), all = q && ready.size === crewFor(q).length;
  st.classList.toggle('on', stood);
  st.disabled = !q;
  $('small', st).textContent = !q ? 'End of scene' : stood ? 'Standing by. Press to cancel' : 'Stand by';
  $('span', st).textContent = q ? `${q.c}, ${q.what}` : 'All cues run';
  go.disabled = !(stood && all);
  $('#go-s').textContent = !q ? '' : !stood ? 'Stand by first' : all ? q.t : `Waiting for ${crewFor(q).filter(d => !ready.has(d)).map(d => DEPT[d]).join(' and ')}`;
  $('#look').textContent = stood ? `After GO: ${q.t}` : at ? CUES[at - 1].t : 'Interval. House lights on';
  $('#crew').innerHTML = Object.entries(DEPT).map(([k, n]) => {
    const inv = q && stood && crewFor(q).includes(k), ran = !stood && at && dept(CUES[at - 1].c) === k;
    const s = inv ? (ready.has(k) ? ['ok', 'Standing by'] : ['wait', 'Called']) : ran ? ['ran', `Ran ${CUES[at - 1].c}`] : ['', nextFor(k)];
    return `<li class="${s[0]}"><i></i><b>${n}</b><span>${s[1]}</span></li>`;
  }).join('');
  if (scroll) { const l = $(`.ln[data-c="${Math.min(at, CUES.length - 1)}"]`), b = $('#script'); b.scrollTo({ top: l.offsetTop - b.offsetTop - b.clientHeight * .36, behavior: still() ? 'auto' : 'smooth' }); }
}
// A cue right after another is stood by together with it, so both operators must answer.
const crewFor = q => { const i = CUES.indexOf(q), n = CUES[i + 1]; return [...new Set([dept(q.c), ...(n && ['FLY', 'DR'].includes(dept(n.c)) && i === 7 ? [dept(n.c)] : [])])]; };
const nextFor = k => { const n = CUES.slice(at).find(c => dept(c.c) === k); return n ? `Next ${n.c}` : 'Finished'; };

$('#stand').addEventListener('click', () => {
  const q = CUES[at];
  if (!q) return;
  clear();
  stood = !stood;
  if (stood) crewFor(q).forEach((d, i) => timers.push(setTimeout(() => { ready.add(d); paint(); say(`${DEPT[d]} standing by`); }, (d === 'FLY' ? 1500 : 650) + i * 500)));
  aim(stood ? { ...now(at - 1), ...q.s } : now(at - 1), stood ? .35 : 1);
  paint();
});
function go() {
  const q = CUES[at];
  if (!q || $('#go').disabled || held) return;
  t0 ??= performance.now();
  runs.push({ ...q, at: (performance.now() - t0) / 1000 });
  at++; stood = false; clear();
  aim(now(at - 1), 1);
  paint(true); report();
  say(`${q.c} go. ${q.t}`);
  $('#stand').focus({ preventScroll: true });
}
$('#go').addEventListener('click', go);
addEventListener('keydown', e => {
  if (document.body.dataset.at !== 'call' || held || e.target.matches('input,textarea')) return;
  if (e.code === 'Space' && !e.repeat) {
    // Space always means GO on this desk, whatever has focus.
    e.preventDefault();
    if (!$('#go').disabled) go(); else if (!stood) $('#stand').click();
  }
});
addEventListener('keyup', e => { if (e.code === 'Space' && document.body.dataset.at === 'call' && !held && e.target.matches('button')) e.preventDefault(); });

$('#stop').addEventListener('click', () => { held = true; heldAt = performance.now(); $('#held').hidden = false; $('#resume').focus(); });
$('#resume').addEventListener('click', () => { held = false; if (t0) t0 += performance.now() - heldAt; $('#held').hidden = true; $('#stand').focus(); });
$('#held').addEventListener('keydown', e => { if (e.key === 'Tab') e.preventDefault(); if (e.key === 'Escape') $('#resume').click(); });
$('#dim').addEventListener('input', e => document.body.style.setProperty('--b', e.target.value / 100));
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
setInterval(() => { if (t0 && !held) $('#clock').textContent = mmss((performance.now() - t0) / 1000); }, 250);

// ---------- stage model ----------
const START = { house: 1, moon: 0, lantern: 0, flame: 0, window: 0, door: 0, storm: 0, sail: 0 };
const now = i => CUES.slice(0, i + 1).reduce((a, c) => ({ ...a, ...c.s }), START);
let cur = { ...START }, goal = { ...START }, speed = 1;
function aim(g, k) { goal = k === 1 ? g : Object.fromEntries(Object.keys(START).map(x => [x, lerp(now(at - 1)[x], g[x], k)])); st3?.touch(); }
function snap() { goal = now(at - 1); cur = { ...goal }; st3?.touch(); }
const st3 = stage($('#stage'), { fov: 30, dist: 15.5, yaw: .12, pitch: .16, target: [0, 1.95, 0], label: 'Model of the stage as the audience sees it.', limits: { minYaw: -.6, maxYaw: .6, minPitch: 0, maxPitch: .7 }, tick });
const L = {};
if (st3) {
  st3.wide = 1.45;
  const s = st3.scene;
  s.background = new THREE.Color('#050505');
  const M = (c, r = .9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const box = (w, h, d, x, y, z, m, p = s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const wood = M('#6b5848'), dark = M('#24211f'), wall = M('#b9b2a6'), red = M('#7d1c14');
  box(10, .3, 7, 0, -.15, 0, M('#4d4037'));
  for (let i = -9; i <= 9; i++) box(.015, .302, 7, i * .52, -.149, 0, dark).castShadow = false;
  L.cyc = box(13, 7, .1, 0, 3, -3.6, M('#8fa3b8'));
  for (const x of [-5.1, 5.1]) { box(1.2, 6.6, .5, x, 3, 3.2, red); box(.1, 5.2, 2, x * .9, 2.6, .2, dark); }
  box(11.4, 1.1, .5, 0, 5.75, 3.2, red);
  for (let i = -17; i <= 17; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1.1, 12), red); f.position.set(i * .31, 5.72, 3.42); s.add(f); }
  // house flat with stair, door and window
  const h = new THREE.Group(); h.position.set(2, 0, -1.3); s.add(h);
  const sh = new THREE.Shape([[-1.5, 0], [1.5, 0], [1.5, 3.5], [0, 4.7], [-1.5, 3.5]].map(p => new THREE.Vector2(...p)));
  for (const [x, y, w, hh] of [[-.95, .62, .8, 1.5], [.28, 2.35, .72, .9]]) sh.holes.push(new THREE.Path([[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]].map(p => new THREE.Vector2(...p))));
  const front = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: false }), wall); front.castShadow = front.receiveShadow = true; h.add(front);
  for (let i = 0; i < 3; i++) box(1.1, .21 * (i + 1), .3, -.55, .105 * (i + 1), 1 - i * .3, wood, h);
  L.pane = box(.72, .9, .03, .64, 2.8, 0, new THREE.MeshStandardMaterial({ color: '#222', emissive: '#ffc46b', emissiveIntensity: 0 }), h); L.pane.castShadow = false;
  box(.04, .9, .08, .64, 2.8, .12, wood, h); box(.72, .04, .08, .64, 2.8, .12, wood, h);
  L.door = new THREE.Group(); L.door.position.set(-.95, .62, .1); h.add(L.door); box(.8, 1.5, .06, .4, .75, 0, M('#3b4a50'), L.door);
  for (let i = 0; i < 4; i++) box(.2 + i * .06, .9 - i * .12, .2, -4 + i * .5, .45 - i * .06, -1.9 + i * .1, wood);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.28, .32, .7, 20), wood); bar.position.set(-3.3, .35, .2); bar.castShadow = true; s.add(bar);
  // two actors
  const actor = (x, z, c, t) => { const g = new THREE.Group(); g.position.set(x, 0, z); const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .27, 1.15, 20), M(c)); b.position.y = .58; const hd = new THREE.Mesh(new THREE.SphereGeometry(.14, 20, 16), M('#d9b49a')); hd.position.y = 1.32; const a = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .5, 6, 10), M(c)); a.position.set(.2 * t, 1.1, .1); a.rotation.z = -.9 * t; [b, hd, a].forEach(o => { o.castShadow = true; g.add(o); }); s.add(g); };
  actor(-1.9, 1, '#8b98a8', 1); actor(-.75, 1.2, '#a08560', -1);
  L.lantern = new THREE.Group(); s.add(L.lantern);
  L.glass = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, .26, 8), new THREE.MeshStandardMaterial({ color: '#775', emissive: '#ffb14d', emissiveIntensity: 0 })); L.lantern.add(L.glass);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.18, .14, 8), dark); cap.position.y = .2; const line = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 6, 5), M('#999')); line.position.y = 3.2; L.lantern.add(cap, line);
  const sg = new THREE.PlaneGeometry(5, 4, 24, 18), pa = sg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, Math.sin(x * 2.2 + y) * .13 + Math.cos(y * 2.6) * .1); if (y < -1.8) pa.setY(i, y + Math.abs(Math.sin(x * 5)) * .7); } sg.computeVertexNormals();
  L.sail = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#cfc7b6', side: 2, roughness: 1 })); L.sail.castShadow = L.sail.receiveShadow = true; s.add(L.sail);
  const spot = (c, p, t, a) => { const l = new THREE.SpotLight(c, 0, 0, a, .5, 1.2); l.position.set(...p); l.target.position.set(...t); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0008; s.add(l, l.target); return l; };
  L.house = new THREE.HemisphereLight('#fff2dd', '#6b5848', 1.6);
  L.moon = spot('#86a8ff', [-5, 7.5, 4], [.5, .5, -1], .62);
  L.flash = spot('#e6f0ff', [-7, 5, 1], [2, 2, -1.5], .6);
  L.flame = new THREE.PointLight('#ffa23d', 0, 7, 1.3); L.flame.castShadow = true; L.lantern.add(L.flame); L.flame.position.y = -.25;
  L.win = new THREE.PointLight('#ffc46b', 0, 5, 1.4); L.win.position.set(2.64, 2.8, -.4);
  L.sky = new THREE.HemisphereLight('#5f7cc4', '#0a0a12', 0);
  s.add(L.house, L.win, L.sky);
}
function tick(dt, t) {
  if (!L.sky) return false;
  let far = 0;
  for (const k in cur) { const d = goal[k] - cur[k]; far += Math.abs(d); cur[k] = Math.abs(d) < .002 || still() ? goal[k] : cur[k] + d * Math.min(1, dt * ({ lantern: 1.6, sail: 5, door: 2.4 }[k] || 3.4)); }
  const storm = cur.storm > .05 && !still();
  // Slow, irregular flashes: never more than two a second.
  const f = storm ? Math.pow(Math.max(0, Math.sin(t * 2.1) * Math.sin(t * .77 + 1)), 5) : 0;
  L.house.intensity = cur.house * 1.7;
  L.moon.intensity = cur.moon * 130;
  L.sky.intensity = cur.moon * .75 + cur.storm * .25;
  L.flash.intensity = cur.storm * (30 + f * 260);
  L.flame.intensity = cur.flame * (9 + (still() ? 0 : Math.sin(t * 9) * .35));
  L.glass.material.emissiveIntensity = cur.flame * 3;
  L.win.intensity = cur.window * 6;
  L.pane.material.emissiveIntensity = cur.window * 1.8;
  L.lantern.position.set(-1.33, lerp(5.6, 1.75, cur.lantern), 1.15);
  L.door.rotation.y = -cur.door * 1.9;
  L.sail.position.set(1.2, lerp(8.2, 3.1, cur.sail), -2.6);
  L.sail.rotation.z = -.16 * cur.sail;
  return far > .003 || storm || (cur.flame > .1 && !still());
}
$('#colour').addEventListener('click', e => { const on = $('#stage').classList.toggle('col'); e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? 'Back to red' : 'Show true colour'; });

// ---------- before the show ----------
const CALLS = [['18:55', 'The half', 1], ['19:10', 'The quarter', 1], ['19:20', 'The five', 0], ['19:25', 'Act one beginners', 0]];
function calls() {
  $('#calls').innerHTML = CALLS.map((c, i) => `<li><b>${c[0]}</b>${c[1]}<button data-i="${i}" ${c[2] ? 'disabled' : ''}>${c[2] ? 'Called' : 'Call it'}</button></li>`).join('');
}
$('#calls').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const c = CALLS[b.dataset.i]; c[2] = 1; calls(); say(`${c[1]} called to all dressing rooms`); });
const CH = ['Cue lights answered from every position', 'Lantern line run in and out', 'House door opens clear of the stair', 'Safety curtain shown', 'Fire exits checked with front of house'];
$('#checks').innerHTML = CH.map((c, i) => `<li><label><input type="checkbox" ${i < 3 ? 'checked' : ''}>${c}</label></li>`).join('');
const cs = () => { const n = $$('#checks :not(:checked)').filter(x => x.matches('input')).length; $('#checks-s').textContent = n ? `${n} left before the house can open` : 'Clear to open the house'; };
$('#checks').addEventListener('change', cs);

// ---------- report ----------
function report() {
  $('#r-facts').textContent = runs.length ? `${runs.length} of ${CUES.length} cues run. Last one at ${mmss(runs.at(-1).at)}.` : 'No cues run yet. Call the scene and times appear here.';
  $('#r-table').innerHTML = `<thead><tr><th scope="col">Cue</th><th scope="col">What happened</th><th scope="col">Time</th></tr></thead><tbody>${CUES.map((c, i) => `<tr><td>${c.c}</td><td>${c.t}</td><td>${runs.findLast(r => r.c === c.c) ? mmss(runs.findLast(r => r.c === c.c).at) : i < at ? 'Skipped' : ''}</td></tr>`).join('')}</tbody>`;
}
$('#r-send').addEventListener('click', async () => {
  const t = `Show 34, act two\n${runs.map(r => `${mmss(r.at)}  ${r.c}  ${r.t}`).join('\n')}\n\n${$('#r-note').value}`;
  try { await navigator.clipboard.writeText(t); $('#r-msg').textContent = 'Copied. Paste it into tonight’s email.'; } catch { $('#r-msg').textContent = 'This browser blocked copying. Select the notes and copy them by hand.'; }
});
calls(); cs(); report(); paint(false); snap();
views(n => { if (n === 'call') st3?.touch(); if (n === 'report') report(); });
