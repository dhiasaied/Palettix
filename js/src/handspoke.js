import { $, $$, views, choice, say, download, clamp, reduced } from './lib.js';
import { stage, sun, THREE } from './stage.js';

// ---------- drawn people with two-bone arms, standing in for video ----------
const NS = 'http://www.w3.org/2000/svg';
const REST = { L: [165, 372, 0], R: [235, 372, 0] };
const POSES = [
  { L: [150, 285, .9], R: [262, 232, 1] }, { L: [176, 262, 0], R: [226, 262, 0] }, { L: [128, 232, 1], R: [272, 232, 1] },
  { L: [170, 300, .4], R: [246, 190, .2] }, { L: [186, 236, 1], R: [214, 290, 1] }, { L: [140, 300, 0], R: [214, 214, .6] },
];
function person(box, { skin, hair, top, style }) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 400 420');
  s.setAttribute('class', 'person');
  s.setAttribute('aria-hidden', 'true');
  const hairBack = { bob: `<path d="M136 120c0-52 26-82 64-82s64 30 64 82v46c0 12-8 18-18 18h-92c-10 0-18-6-18-18z" fill="${hair}"/>`, bun: `<circle cx="200" cy="34" r="30" fill="${hair}"/><path d="M144 122c0-48 22-76 56-76s56 28 56 76z" fill="${hair}"/>`, short: '' }[style];
  const hairFront = { bob: `<path d="M152 116c4-36 24-52 50-52 24 0 42 16 46 52-30-2-60-14-70-32-4 16-14 28-26 32z" fill="${hair}"/>`, bun: `<path d="M152 112c2-38 24-54 48-54s46 16 48 54c-14-14-32-24-48-24s-34 10-48 24z" fill="${hair}"/>`, short: `<path d="M148 118c-6-46 18-72 54-72 34 0 58 24 50 72-6-18-12-28-20-34-22 8-48 8-64 0-10 8-16 18-20 34z" fill="${hair}"/>` }[style];
  s.innerHTML = `${hairBack}
  <path d="M178 160h44v62h-44z" fill="${skin[1]}"/>
  <path d="M98 420V262c0-34 22-54 56-60l24-6c8 20 36 20 44 0l24 6c34 6 56 26 56 60v158z" fill="${top[0]}"/>
  <path d="M178 196c8 20 36 20 44 0l8 2c-8 34-52 34-60 0z" fill="${top[1]}"/>
  <ellipse cx="200" cy="122" rx="50" ry="60" fill="${skin[0]}"/>${hairFront}
  <g class="face" stroke="${hair}" stroke-width="4.5" stroke-linecap="round" fill="none"><path class="brow" d="M172 106q8-5 16 0M212 106q8-5 16 0"/><path class="eyes" d="M180 122v3M220 122v3"/><path class="mouth" d="M186 150q14 9 28 0"/></g>
  ${['L', 'R'].map(k => `<g class="arm" data-k="${k}"><path class="up" stroke="${top[2]}" stroke-width="46" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path class="lo" stroke="${skin[0]}" stroke-width="25" stroke-linecap="round" fill="none"/><g class="hand"><circle r="18" fill="${skin[0]}"/>${[0, 1, 2, 3, 4].map(() => `<path stroke="${skin[0]}" stroke-width="10" stroke-linecap="round"/>`).join('')}</g></g>`).join('')}`;
  box.prepend(s);
  const me = { s, cur: structuredClone(REST), to: REST, signing: false, t: 0, n: Math.floor(box.id.length), awake: true };
  me.draw = () => {
    for (const k of ['L', 'R']) {
      const [x, y, open] = me.cur[k], sh = k === 'L' ? [122, 258] : [278, 258], side = k === 'L' ? -1 : 1;
      const dx = x - sh[0], dy = y - sh[1], raw = Math.hypot(dx, dy);
      // arms pointing at the viewer look shorter, so near hands shorten the arm instead of raising the elbow
      const a = clamp(raw * .68, 54, 92), b = clamp(raw * .68, 54, 88), d = clamp(raw, 20, a + b - 1);
      const ang = Math.atan2(dy, dx), bend = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
      const t = ang - side * -bend * -1;
      const e1 = [sh[0] + a * Math.cos(ang + side * -bend), sh[1] + a * Math.sin(ang + side * -bend)];
      const e2 = [sh[0] + a * Math.cos(t + side * bend * 2), sh[1] + a * Math.sin(t + side * bend * 2)];
      // elbows stay low and outside the body
      const out = e => side * e[0] + e[1] * .35, el = out(e1) > out(e2) ? e1 : e2;
      const g = $(`[data-k=${k}]`, s), mid = [el[0] + (x - el[0]) * .28, el[1] + (y - el[1]) * .28];
      $('.up', g).setAttribute('d', `M${sh}L${el}L${mid}`);
      $('.lo', g).setAttribute('d', `M${mid}L${x} ${y}`);
      const dir = Math.atan2(y - el[1], x - el[0]);
      $('.hand', g).setAttribute('transform', `translate(${x} ${y}) rotate(${dir * 180 / Math.PI})`);
      $$('.hand path', g).forEach((f, i) => {
        if (i === 4) { f.setAttribute('d', `M0 0L${8 + open * 6} ${side * (20 + open * 10)}`); return; }
        const sp = (i - 1.5) * (.12 + open * .26), len = 24 + open * 17;
        f.setAttribute('d', `M${6 * Math.cos(sp)} ${(i - 1.5) * 8}L${len * Math.cos(sp)} ${(i - 1.5) * 8 + len * Math.sin(sp)}`);
      });
    }
  };
  me.sign = on => { me.signing = on; me.to = on ? POSES[me.n % POSES.length] : REST; me.t = 0; if (reduced.matches) { me.cur = structuredClone(me.to); me.draw(); } };
  me.draw();
  people.push(me);
  return me;
}
const people = [];
let last = performance.now();
requestAnimationFrame(function run(now) {
  requestAnimationFrame(run);
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  if (reduced.matches) return;
  for (const p of people) {
    if (!p.s.getClientRects().length) continue;
    if (p.signing && !paused && (p.t += dt) > .62) { p.t = 0; p.to = POSES[++p.n % POSES.length]; }
    let far = 0;
    for (const k of ['L', 'R']) for (let i = 0; i < 3; i++) { const d = p.to[k][i] - p.cur[k][i]; far += Math.abs(d); p.cur[k][i] += d * Math.min(1, dt * 9); }
    if (far > .3) p.draw();
  }
});

const IMANI = { skin: ['#8a5136', '#744029'], hair: '#1d0f0a', top: ['#33190f', '#4a2819', '#3f2115'], style: 'bun' };
const TOMAS = { skin: ['#e8b492', '#d39b78'], hair: '#5a3014', top: ['#33190f', '#4a2819', '#3f2115'], style: 'short' };
const DOC = { skin: ['#f3cbb0', '#e0b294'], hair: '#8c4a22', top: ['#ffffff', '#9ec9e6', '#eef6fb'], style: 'bob' };
let paused = false, guide = IMANI, guideName = 'Imani';
let hello = person($('#p-hello'), IMANI), int = person($('#p-int'), IMANI);
const doc = person($('#p-doc'), DOC);
hello.sign(true);
let film;

// ---------- before ----------
const pref = { lang: 'British Sign Language', who: 'any' };
function match() {
  const man = pref.who === 'man', off = pref.lang === 'Captions only';
  if ((man ? TOMAS : IMANI) !== guide) {
    guide = man ? TOMAS : IMANI;
    guideName = man ? 'Tomas' : 'Imani';
    for (const p of [hello, int, film]) if (p) { people.splice(people.indexOf(p), 1); p.s.remove(); }
    hello = person($('#p-hello'), guide);
    int = person($('#p-int'), guide);
    if (film) film = person($('.card.vid'), guide);
  }
  hello.sign(!off);
  $('#match').textContent = off ? 'No interpreter today. A person will type live captions, and you can add one at any time.' : `${guideName} will interpret in ${pref.lang}. Trained for medical visits, and ready now.`;
  $('#int-name').textContent = off ? 'No interpreter, captions only' : `${guideName}, interpreter`;
  int.s.style.opacity = off ? .25 : 1;
}
choice($('#lang'), v => { pref.lang = v; match(); });
choice($('#who'), v => { pref.who = v; match(); });
choice($('#size'), v => document.documentElement.style.setProperty('--cap', v + 'px'));

// ---------- the conversation ----------
const tendon = '<svg viewBox="0 0 74 74" aria-hidden="true"><path d="M10 64V36a20 20 0 0 1 20-20h8" fill="none" stroke="#b9dcf2" stroke-width="13" stroke-linecap="round"/><circle cx="46" cy="24" r="16" fill="#fff"/><path d="M34 8q22-4 30 18" fill="none" stroke="#f7c9b6" stroke-width="7" stroke-linecap="round"/></svg>';
const gel = '<svg viewBox="0 0 74 74" aria-hidden="true"><path d="M22 16h30l5 46H17z" fill="#fff"/><path d="M29 4h16v12H29z" fill="#b9dcf2"/><path d="M24 40h26" stroke="#33190f" stroke-width="5"/></svg>';
const LINES = [
  ['doc', 'Good morning. What brings you in today?', 'Hello. What is the problem?'],
  ['you', 'My left shoulder hurts when I lift my arm.'],
  ['doc', 'Can you show me where, on the figure?', 'Touch the figure on the screen where it hurts.', '', 'map'],
  ['doc', 'This looks like rotator cuff tendinopathy.', 'A tendon in your shoulder is sore and swollen. It is not torn.', tendon],
  ['doc', 'I’d suggest ibuprofen, 400 milligrams three times a day.', 'A painkiller tablet. One at breakfast, one at lunch, one at dinner.'],
  ['you', 'I already take a tablet for blood pressure. Is that safe?'],
  ['doc', 'Good that you said so. They can interact, so let’s use a topical gel instead.', 'No tablets. Rub a gel on your shoulder, three times a day.', gel],
  ['doc', 'Before you go, tell me how you’ll use it.', 'Sign it back to me, so I know I explained it well.'],
  ['you', 'Gel on the shoulder, morning, midday and evening. No tablets.'],
];
let at = 0, plain = false;
function line(announce = true) {
  const [who, text, easy, art, act] = LINES[at];
  const label = who === 'you' ? 'You' : plain ? 'Dr Lindqvist, in other words' : 'Dr Lindqvist';
  const t = plain ? easy : text;
  $('#caption').innerHTML = `<b>${label}</b>${plain && art ? `<div class="plain">${art}<span>${t}</span></div>` : t}`;
  $('#p-doc').classList.toggle('talking', who === 'doc');
  $('#p-int').classList.toggle('talking', who === 'doc' && pref.lang !== 'Captions only');
  int.sign(who === 'doc' && pref.lang !== 'Captions only');
  $('#lost').disabled = who === 'you' || plain;
  $('#lost').style.opacity = $('#lost').disabled ? .5 : 1;
  $('#next').textContent = at === LINES.length - 1 ? 'Finish' : 'Next';
  $('.map').style.outline = act === 'map' ? '6px solid #33190f' : '';
  if (paused) hold(false);
}
function hold(on) {
  paused = on;
  $('#pause span').textContent = on ? 'Carry on' : 'Wait';
  if (on) { $('#caption').innerHTML = '<b>The room is waiting</b>Take your time. Dr Lindqvist can see that you asked for a pause.'; $$('.talking').forEach(t => t.classList.remove('talking')); }
}
$('#next').addEventListener('click', () => { if (at === LINES.length - 1) { at = 0; plain = false; line(); location.hash = 'after'; return; } at++; plain = false; line(); });
$('#lost').addEventListener('click', () => { plain = true; line(); $('#again').focus(); });
$('#again').addEventListener('click', () => { const c = $('#caption'); c.animate([{ opacity: .2 }, { opacity: 1 }], 400); line(); });
$('#pause').addEventListener('click', () => { if (paused) { hold(false); line(); } else hold(true); });

// ---------- body map ----------
const PARTS = [];
const part = (name, ...shapes) => PARTS.push({ name, shapes });
const both = (name, make) => { part('Left ' + name, ...make(1)); part('Right ' + name, ...make(-1)); };
// Capsule: [x1,y1,z1, x2,y2,z2, radius]. Left is +x, as on the patient's own body.
part('Head', [0, 3.5, .02, 0, 3.56, .02, .3]);
part('Neck', [0, 2.98, -.02, 0, 3.2, 0, .145]);
part('Chest', [-.2, 2.55, .03, .2, 2.55, .03, .33], [-.16, 2.3, .04, .16, 2.3, .04, .33]);
part('Upper back', [-.2, 2.56, -.08, .2, 2.56, -.08, .32], [-.15, 2.28, -.07, .15, 2.28, -.07, .32]);
part('Belly', [-.11, 2.02, .03, .11, 2.02, .03, .315], [-.14, 1.76, .03, .14, 1.76, .03, .315]);
part('Lower back', [-.1, 2.0, -.07, .1, 2.0, -.07, .3], [-.14, 1.74, -.07, .14, 1.74, -.07, .31]);
both('shoulder', s => [[s * .5, 2.69, 0, s * .6, 2.6, 0, .19]]);
both('upper arm', s => [[s * .68, 2.42, 0, s * .77, 2.1, 0, .135]]);
both('elbow', s => [[s * .8, 1.96, 0, s * .82, 1.9, 0, .125]]);
both('forearm', s => [[s * .85, 1.76, .03, s * .92, 1.45, .08, .108]]);
both('hand', s => [[s * .95, 1.25, .1, s * .98, 1.08, .12, .095]]);
both('hip', s => [[s * .2, 1.48, 0, s * .23, 1.4, 0, .25]]);
both('thigh', s => [[s * .24, 1.2, .02, s * .25, .72, .02, .195]]);
both('knee', s => [[s * .25, .5, .04, s * .25, .42, .04, .15]]);
both('shin', s => [[s * .25, .22, .01, s * .25, -.22, 0, .128]]);
both('foot', s => [[s * .25, -.5, .0, s * .28, -.53, .24, .095]]);
const sel = $('#part');
sel.innerHTML = '<option value="">Touch the figure or choose</option>' + PARTS.map(p => `<option>${p.name}</option>`).join('');
let spin = 0, target = 0;
const body = stage($('#body'), { fov: 24, dist: 12.4, yaw: 0, pitch: .04, target: [0, 1.55, 0], label: 'Figure of a body. Touch where it hurts, or use the list below.', limits: { minPitch: -.3, maxPitch: .5 },
  tick: dt => { const d = target - spin; if (!body || Math.abs(d) < .002) return false; const k = reduced.matches ? d : d * Math.min(1, dt * 7); spin += k; body.yaw += k; return true; } });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75 }), hotMat = new THREE.MeshStandardMaterial({ color: 0xa3122a, roughness: .6 }), overMat = new THREE.MeshStandardMaterial({ color: 0x8fc2e3, roughness: .7 });
if (body) {
  body.wide = .62;
  for (const p of PARTS) {
    p.g = new THREE.Group();
    p.g.userData.p = p;
    for (const [a, b, c, d, e, f, r] of p.shapes) {
      const A = new THREE.Vector3(a, b, c), B = new THREE.Vector3(d, e, f), v = B.clone().sub(A);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, v.length(), 12, 30), skinMat);
      m.position.copy(A).add(B).multiplyScalar(.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
      m.castShadow = m.receiveShadow = true;
      if (p.name === 'Head') m.scale.set(.86, 1.14, .98);
      p.g.add(m);
    }
    body.scene.add(p.g);
  }
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, .08, 64), new THREE.MeshStandardMaterial({ color: 0xb9dcf2, roughness: .9 }));
  disc.position.y = -.68;
  disc.receiveShadow = true;
  body.scene.add(disc, new THREE.HemisphereLight(0xffffff, 0x8fb6d0, 1.5));
  sun(body.scene, { at: [3, 6, 5], range: 3.4, power: 1.9 });
  const hit = e => { let o = body.pick(e, PARTS.map(p => p.g))?.object; while (o && !o.userData.p) o = o.parent; return o?.userData.p; };
  body.canvas.addEventListener('pointerup', e => { if (body.moved < 6) { const p = hit(e); if (p) { sel.value = p.name; choose(); } } });
  body.canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) { const p = hit(e); if (p !== hover) { hover = p; paintBody(); } } });
  body.canvas.addEventListener('pointerleave', () => { hover = null; paintBody(); });
}
let hover = null, kind = '', level = 0;
function paintBody() {
  if (!body) return;
  for (const p of PARTS) p.g.children.forEach(m => { m.material = p.name === sel.value ? hotMat : p === hover ? overMat : skinMat; });
  body.touch();
}
function choose() {
  paintBody();
  const b = /back/i.test(sel.value), seeing = Math.cos(body?.yaw ?? 0) < 0;
  if (body && sel.value && b !== seeing && (b || /Chest|Belly/.test(sel.value))) turn();
  ok();
}
function turn() { target += Math.PI; $('#flip').textContent = Math.round(target / Math.PI) % 2 ? 'See the front' : 'See the back'; }
$('#flip').addEventListener('click', turn);
sel.addEventListener('change', choose);
const KINDS = { Sharp: '<path d="M4 22 11 6l4 11 4-9 4 14"/>', Burning: '<path d="M13 3c1 6 7 8 7 14a7 7 0 0 1-14 0c0-4 3-5 3-9 2 1 3 3 4 5"/>', Dull: '<path d="M3 15c3-7 7-7 10 0s7 7 10 0"/>', Tingling: '<path d="M6 7v.1M13 5v.1M20 8v.1M9 14v.1M17 14v.1M6 21v.1M13 21v.1M20 21v.1"/>' };
$('#kind').innerHTML = Object.entries(KINDS).map(([k, d]) => `<button data-value="${k}" aria-pressed="false"><svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>${k}</button>`).join('');
choice($('#kind'), v => { kind = v; ok(); });
$('#lvl').innerHTML = Array.from({ length: 10 }, (_, i) => `<button data-value="${i + 1}" aria-pressed="false" aria-label="${i + 1} of 10"><i style="height:${12 + i * 4.2}px"></i></button>`).join('');
choice($('#lvl'), v => { level = +v; $('#lvl-t').textContent = `How strong? ${v} of 10`; $$('#lvl button').forEach((b, i) => b.classList.toggle('on', i < level)); ok(); });
function ok() { $('#show').disabled = !(sel.value && kind && level); }
$('#show').addEventListener('click', () => {
  const t = `${sel.value}. ${kind} pain, ${level} out of 10.`;
  $('#caption').innerHTML = `<b>You showed the doctor</b>${t}`;
  $('#p-doc').classList.add('talking');
  $('.map').style.outline = '';
  spot = sel.value.toLowerCase();
  agreed();
});
let spot = 'left shoulder';

// ---------- after ----------
const sunIcon = { Morning: '<path d="M8 40h38M15 40a12 12 0 0 1 24 0" /><path d="M27 12v8M10 22l5 5M44 22l-5 5"/>', Midday: '<circle cx="27" cy="27" r="11"/><path d="M27 4v6M27 44v6M4 27h6M44 27h6"/>', Evening: '<path d="M38 33A16 16 0 1 1 22 12a13 13 0 0 0 16 21z"/>' };
const CH = { 'The gel': 'Three times a day: morning, midday and evening. Use a line as long as your finger.', 'Lifting': 'Do not lift anything above your shoulder for two weeks.', 'Coming back': 'Come back on 30 December. Come sooner if your hand goes numb.' };
function agreed() {
  $('#agreed').innerHTML = `
  <article class="card med"><h2>Rub the gel on your ${/shoulder|arm|elbow|knee|neck|back|hip|thigh|shin|foot|hand/.test(spot) ? spot : 'left shoulder'}</h2><p>Three times a day, for seven days. Tap each one when it is done today.</p>
  <div class="day">${Object.entries(sunIcon).map(([k, d]) => `<button aria-pressed="false"><svg viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>${k}<span>Not yet</span></button>`).join('')}</div></article>
  <article class="card no"><h2>No ibuprofen tablets</h2><p>They can raise your blood pressure and work against the tablet you already take.</p><button class="link" data-ask="No ibuprofen tablets">Ask about this</button></article>
  <article class="card vid"><h2>Watch it in sign</h2><p class="vidcap" id="vidcap" aria-live="polite">${CH['The gel']}</p><div class="chaps" id="chaps">${Object.keys(CH).map((k, i) => `<button data-value="${k}" aria-pressed="${!i}">${k}</button>`).join('')}</div></article>
  <article class="card back"><h2>See Dr Lindqvist again on 30 December, 10:20</h2><p>${guideName} is booked too. If your hand goes numb or weak, do not wait for this visit.</p><button class="link" data-ask="Next visit">Ask about this</button></article>`;
  if (film) people.splice(people.indexOf(film), 1);
  film = person($('.card.vid'), guide);
  film.sign(true);
  choice($('#chaps'), v => { $('#vidcap').textContent = CH[v]; film.n += 2; film.sign(true); });
  $$('.day button').forEach(b => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); $('span', b).textContent = on ? 'Done' : 'Not yet'; }));
  $$('[data-ask]').forEach(b => b.addEventListener('click', () => { b.textContent = 'Question sent. You will get a signed answer today.'; b.disabled = true; say(b.textContent); }));
}
$('#save').addEventListener('click', () => download('visit-summary.txt', `What we agreed, 16 December\n\n1. Rub the gel on your ${spot}. Morning, midday and evening, for seven days.\n2. No ibuprofen tablets. They can raise your blood pressure.\n3. ${CH.Lifting}\n4. ${CH['Coming back']}\n`));

// ---------- help now ----------
const dlg = $('#sos');
$('#help').addEventListener('click', () => { $$('#sos-opts button').forEach(b => b.setAttribute('aria-pressed', false)); $('#sos-msg').textContent = 'Show this screen to anyone near you.'; dlg.showModal(); });
choice($('#sos-opts'), (_, b) => { $('#sos-msg').textContent = `“${b.textContent}” is on the nurses’ screen. Someone is coming to room 4.`; });
$('.close').addEventListener('click', () => dlg.close());

match(); line(); ok(); agreed();
views();
