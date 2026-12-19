import { $, $$, views, say, download, esc, ease, clamp } from './lib.js';
import { stage, sun, THREE } from './stage.js';

// risk 1: can be undone. 2: can be undone, at a cost. 3: cannot be undone.
const R = [
  { id: 'pay', risk: 3, short: 'Pay 14 suppliers', amount: '€86,420.10', agent: 'Payables agent', at: '09:42', due: 'Bank cut-off at 14:00',
    title: 'Pay 14 suppliers €86,420.10', why: 'Every invoice matches a purchase order and a delivery note. One supplier’s bank account changed since the last run.',
    flag: ['Kvist Emballage sent new bank details two days ago', 'The change came by email. Nobody has called the supplier to confirm it. This is a common pattern in invoice fraud.'],
    cols: ['Supplier', 'Account last paid', 'Account this time', 'Amount'],
    rows: [['Kvist Emballage', 'DK•• 4471', 'LT•• 9083', '€18,240.00', 'hot'], ['Halden Diesel', 'NO•• 2210', 'NO•• 2210', '€14,905.60'], ['Portus Tyres', 'DE•• 7765', 'DE•• 7765', '€6,314.50'], ['11 others', 'unchanged', 'unchanged', '€46,960.00']],
    ev: [['Email from Kvist Emballage, 14 December', 'Sent from a .co address. Every earlier invoice came from the company’s .dk address. The message asks for the change “before the next run” and gives no phone number.'], ['Purchase orders and delivery notes', '14 of 14 invoices match on quantity and price. The largest difference is €0.40, on Portus Tyres.'], ['What the agent could not check', 'It cannot phone a supplier, and it has no access to the bank’s name-matching service.']],
    q: 'Which supplier’s bank account changed?', opts: ['Halden Diesel', 'Kvist Emballage', 'Portus Tyres'], a: 1,
    head: 'This cannot be undone', consequence: 'Once the bank accepts the file, the money has left.', go: 'Hold to pay all 14', done: 'Paid 14 suppliers', edit: ['Pay 13, hold Kvist', 'Paid 13 suppliers €68,180.10, held Kvist Emballage'], idle: 'At 14:00 the run moves to tomorrow. Two early-payment discounts lapse, worth €212.' },
  { id: 'del', risk: 3, short: 'Delete 1,204 records', amount: 'Customers inactive since 2019', agent: 'Privacy agent', at: '08:15', due: 'Policy date 31 December',
    title: 'Delete 1,204 customer records for good', why: 'The retention policy says personal data goes seven years after the last shipment. These customers have passed that date.',
    flag: ['Nine of these customers have an open damage claim', 'Deleting them removes the delivery photos the claims team is still using.'],
    cols: ['What', 'Now', 'After'], rows: [['Customer records', '48,911', '47,707'], ['Delivery photos', '212,040', '206,388'], ['Open claims without photos', '0', '9', 'hot']],
    ev: [['Retention policy, section 4', 'Personal data is deleted seven years after last activity, except where a claim or legal dispute is open.'], ['The nine open claims', 'Claims 2291, 2304, 2310, 2311, 2340, 2352, 2360, 2371 and 2388. The oldest was opened in October.']],
    q: 'What would the nine open claims lose?', opts: ['Their payment history', 'Their delivery photos', 'Nothing'], a: 1,
    head: 'This cannot be undone', consequence: 'Backups are cleared in the same run.', go: 'Hold to delete 1,204', done: 'Deleted 1,204 records', edit: ['Delete 1,195, keep the nine', 'Deleted 1,195 records, kept nine with open claims'], idle: 'The records stay until someone decides. The policy date is 31 December.' },
  { id: 'wrap', risk: 2, short: 'Order 40 rolls of film', amount: '€3,180.00', agent: 'Stores agent', at: '10:05', due: 'Supplier closes at 18:00',
    title: 'Order 40 rolls of pallet film for €3,180', why: 'Stock covers four days at the current pace. Delivery takes three.',
    cols: ['What', 'Now', 'After'], rows: [['Film in stock', '22 rolls', '62 rolls'], ['Price per roll', '€74.00', '€79.50', 'chg'], ['Month’s packaging budget left', '€5,400', '€2,220']],
    ev: [['Usage, last 30 days', '5.4 rolls a day on average, up from 4.1 in November because of holiday parcels.'], ['Other quotes', 'One other supplier quoted €76.00 with nine-day delivery.']],
    q: 'What is different from the last order?', opts: ['The price went up', 'A new supplier', 'A smaller quantity'], a: 0,
    head: 'You can cancel until 18:00', consequence: 'After that the supplier charges 15%.', go: 'Place the order', done: 'Ordered 40 rolls of film', edit: ['Order 25 instead', 'Ordered 25 rolls of film for €1,987.50'], idle: 'The agent asks again tomorrow, with three days of stock left.' },
  { id: 'ref', risk: 2, short: 'Refund a late delivery', amount: '€212.40', agent: 'Service agent', at: '10:31', due: 'Customer promised a reply today',
    title: 'Refund Orla Finnegan €212.40', why: 'Her shipment arrived three days late. The contract promises the freight charge back after 48 hours.',
    cols: ['What', 'Now', 'After'], rows: [['Order 77120', 'Paid €212.40', 'Refunded in full', 'chg'], ['Refunds to this customer this year', '0', '1']],
    ev: [['Tracking history', 'Promised 9 December, 12:00. Delivered 12 December, 11:20. Held in Padborg for a customs query on our side.'], ['Contract clause 8.2', 'Freight is refunded when delivery is more than 48 hours late for reasons within our control.']],
    q: 'Why was the delivery late?', opts: ['The customer gave a wrong address', 'A customs query on our side', 'Weather'], a: 1,
    head: 'You can recall this for one hour', consequence: 'After that we would have to ask the customer for it.', go: 'Refund €212.40', done: 'Refunded Orla Finnegan €212.40', edit: null, idle: 'The customer gets a message at 17:00 saying we are still looking into it.' },
  { id: 'acc', risk: 1, short: 'Open a folder to the auditor', amount: 'Read only, until Friday', agent: 'Access agent', at: '10:48', due: 'No deadline',
    title: 'Let the auditor read “Fuel 2026” until Friday', why: 'The external auditor asked for it this morning. It is on the list you agreed in November.',
    cols: ['What', 'Now', 'After'], rows: [['People who can read', '6', '7', 'chg'], ['People who can edit', '2', '2'], ['Ends', 'no end date', 'Friday, 18:00', 'chg']],
    ev: [['Agreed audit list, 21 November', '“Fuel 2026” is item 3 of 9.']], head: 'You can undo this at any time', consequence: 'Access ends by itself on Friday.', go: 'Allow until Friday', done: 'Opened “Fuel 2026” to the auditor until Friday', edit: null, idle: 'The auditor keeps waiting. Nothing else changes.' },
  { id: 'move', risk: 1, short: 'Move the Thursday review', amount: '15:00 to 16:30', agent: 'Calendar agent', at: '11:02', due: 'Before Thursday',
    title: 'Move Thursday’s review to 16:30', why: 'The depot lead has a site visit until 16:00.',
    cols: ['What', 'Now', 'After'], rows: [['Start', 'Thursday 15:00', 'Thursday 16:30', 'chg'], ['People free', '3 of 5', '5 of 5', 'chg']],
    ev: [['Calendars', 'All five people are free from 16:30 to 17:30.']], head: 'You can undo this at any time', consequence: 'Everyone gets one updated invitation.', go: 'Move it', done: 'Moved Thursday’s review to 16:30', edit: null, idle: 'The meeting stays at 15:00 and two people miss it.' },
];
let cur = R[0], opened = performance.now(), twoStep = false, undoT;
const log = [
  ['16 Dec, 09:20', 'Pay fuel card invoice €9,118.00', 'Approved', 'Purchase order, meter log', 74],
  ['16 Dec, 08:51', 'Close 3 duplicate supplier files', 'Sent back', 'Two had different tax numbers', 112],
  ['15 Dec, 16:40', 'Refund order 76904, €88.00', 'Approved', 'Tracking history', 6],
  ['15 Dec, 16:39', 'Refund order 76881, €140.00', 'Approved', 'Tracking history', 4],
  ['15 Dec, 11:02', 'Renew warehouse insurance', 'Changed', 'Excess lowered to €2,000', 263],
];
const shapes = {
  1: '<path d="M4 13a8 8 0 1 0 3-6M4 4v5h5" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  2: '<path d="M12 5v8l5 3" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  3: '<path d="M1 12h8M15 12h8" stroke="currentColor" stroke-width="3.4"/><rect x="9" y="2" width="6" height="20" fill="currentColor"/>',
};
const svg = r => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${shapes[r]}</svg>`;
const riskWord = { 1: 'can be undone', 2: 'costly to undo', 3: 'cannot be undone' };

function tags() {
  $('#tags').innerHTML = R.map(r => `<li><button class="tag ${r.state ? 'done' : ''}" data-id="${r.id}" ${r === cur ? 'aria-current="true"' : ''}>${svg(r.risk)}<strong>${r.short}</strong><span>${r.state || r.amount}<span class="sr">, ${riskWord[r.risk]}</span></span></button></li>`).join('');
  const n = R.filter(r => !r.state).length;
  $('#n-open').textContent = n;
}
$('#tags').addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(b.dataset.id, true); });

function open(id, focus) {
  cur = R.find(r => r.id === id);
  opened = performance.now();
  tags(); sheet(); plate();
  if (focus) {
    const h = $('#sheet h1');
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
    if (innerWidth < 781) $('#sheet').scrollIntoView();
  }
}
function sheet() {
  const r = cur, n = r.cols.length;
  $('#sheet').innerHTML = `<p class="agent"><span>${r.agent} asked at ${r.at}</span><span>${r.due}</span></p>
  <h1>${r.title}</h1><p class="why">${r.why}</p>
  ${r.flag ? `<div class="flag">${svg(3)}<div><strong>${r.flag[0]}</strong>${r.flag[1]}</div></div>` : ''}
  <h2>What changes</h2>
  <table class="diff"><thead><tr>${r.cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>
  ${r.rows.map(w => `<tr class="${w[n] || ''}">${w.slice(0, n).map((c, i) => `<td data-l="${r.cols[i]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <h2>What the agent looked at</h2>
  <div class="ev">${r.ev.map(e => `<details><summary>${e[0]}</summary><p>${e[1]}</p></details>`).join('')}</div>`;
}

let ready = false, stageBox = null;
let holding = false, pull = 0, cover = 0, armed = false, st;
function plate() {
  const r = cur, p = $('#plate');
  ready = r.risk === 1;
  if (r.state) {
    stageBox?.remove();
    const next = R.find(x => !x.state);
    p.innerHTML = `<h2>${r.state}</h2><p>${r.result}</p>${next ? `<button class="btn solid" data-next="${next.id}">Next: ${next.short}</button>` : '<p>Nothing else is waiting for you.</p><a class="btn" href="#record">See the record</a>'}`;
    return;
  }
  p.innerHTML = `${r.risk === 3 ? '<div class="lever locked" id="lever"></div>' : ''}
  <div><h2>${r.head}</h2><p>${r.consequence}</p></div>
  ${r.q ? `<fieldset class="ask"><legend>${r.q}</legend>${r.opts.map((o, i) => `<label class="opt"><input type="radio" name="q" value="${i}">${o}</label>`).join('')}<p class="msg" id="msg" role="status"></p></fieldset>` : ''}
  <div class="acts">
    ${r.edit ? `<button class="btn solid" id="edit">${r.edit[0]}</button>` : ''}
    <button class="btn ${r.risk === 3 ? 'stop' : r.edit ? '' : 'solid'}" id="go" ${ready ? '' : 'disabled'}><i></i><span>${r.go}</span></button>
    <button class="btn" id="back">Send back to the agent</button>
    ${r.risk === 3 ? `<label class="alt"><input type="checkbox" id="two" ${twoStep ? 'checked' : ''}>Press twice instead of holding</label>` : ''}
  </div>
  <p class="after"><strong>If you do nothing</strong>${r.idle}</p>`;
  if (r.risk === 3) mountLever($('#lever'));
  $('#two')?.addEventListener('change', e => { twoStep = e.target.checked; armed = false; label(); });
  const go = $('#go');
  if (r.risk === 3) {
    go.addEventListener('pointerdown', press);
    go.addEventListener('keydown', e => {
      if (![' ', 'Enter'].includes(e.key)) return;
      e.preventDefault();
      if (!e.repeat) press();
    });
    ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach(t => go.addEventListener(t, release));
  } else go.addEventListener('click', () => decide('Approved', r.done));
  $('#edit')?.addEventListener('click', () => decide('Changed', r.edit[1]));
  $('#back').addEventListener('click', () => decide('Sent back', `${r.agent} will ask again with more evidence`));
  label();
}
$('#plate').addEventListener('change', e => {
  if (e.target.name !== 'q') return;
  ready = +e.target.value === cur.a;
  $('#go').disabled = !ready;
  $('#msg').textContent = ready ? (cur.risk === 3 ? 'Right. The guard is open.' : 'Right.') : 'Not quite. Look at “What changes” again.';
  $('#lever')?.classList.toggle('locked', !ready);
});
$('#plate').addEventListener('click', e => { const b = e.target.closest('[data-next]'); if (b) open(b.dataset.next, true); });

function decide(kind, text) {
  const r = cur, secs = Math.max(1, Math.round((performance.now() - opened) / 1000));
  r.state = kind;
  r.result = text + '.';
  log.unshift(['16 Dec, now', r.title, kind, kind === 'Sent back' ? 'More evidence requested' : kind === 'Changed' ? text : r.ev[0][0], secs]);
  holding = false;
  pull = 0;
  open(r.id);
  record();
  say(`${kind}. ${text}`);
  const u = $('#undo');
  clearTimeout(undoT);
  // Irreversible work gets no undo button, because it would be a lie.
  u.hidden = r.risk === 3 && kind !== 'Sent back';
  if (u.hidden) return;
  $('p', u).textContent = text;
  $('button', u).onclick = () => { r.state = null; log.shift(); u.hidden = true; open(r.id, true); record(); say('Undone'); };
  undoT = setTimeout(() => { u.hidden = true; }, 12000);
}

// ---------- the lever: effort matches consequence ----------
function label() {
  const s = $('#go span');
  if (s && cur.risk === 3) s.textContent = twoStep ? (armed ? 'Press again to confirm' : cur.go.replace('Hold to', 'Press twice to')) : cur.go;
}
function press() {
  if (!ready || cur.state) return;
  if (!twoStep) { holding = true; return; }
  if (armed) { armed = false; decide('Approved', cur.done); } else { armed = true; label(); say('Press again to confirm'); }
}
function release() { holding = false; }
function mountLever(box) {
  stageBox?.remove();
  if (!st) {
    stageBox = document.createElement('div');
    stageBox.style.cssText = 'position:absolute;inset:0';
    box.append(stageBox);
    st = buildLever(stageBox);
  } else { box.append(stageBox); st.size?.(); }
  pull = 0; cover = 0; armed = false;
  box.addEventListener('pointerdown', e => { if (ready) { box.setPointerCapture(e.pointerId); press(); } });
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);
}
function buildLever(box) {
  const s = stage(box, { fov: 26, dist: 10.5, yaw: -.5, pitch: .34, target: [0, .72, 0], orbit: false, tick });
  if (!s) return {};
  const M = (c, rough = .5, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
  const enamel = M(0x9db89f, .32), dark = M(0x151b12, .45), steel = M(0xd7dcd2, .3, .2), red = M(0xb9231a, .35);
  const add = (g, m, p, parent = s.scene) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const a = new THREE.Shape(), w = 1.55, h = 1.85, r = .22;
  a.moveTo(-w + r, -h); a.lineTo(w - r, -h); a.quadraticCurveTo(w, -h, w, -h + r); a.lineTo(w, h - r); a.quadraticCurveTo(w, h, w - r, h);
  a.lineTo(-w + r, h); a.quadraticCurveTo(-w, h, -w, h - r); a.lineTo(-w, -h + r); a.quadraticCurveTo(-w, -h, -w + r, -h);
  add(new THREE.ExtrudeGeometry(a, { depth: .2, bevelSize: .05, bevelThickness: .05, bevelSegments: 4 }), enamel, [0, -.3, 0]).rotation.x = -Math.PI / 2;
  for (const x of [-1.3, 1.3]) for (const z of [-1.6, 1.6]) {
    add(new THREE.CylinderGeometry(.1, .1, .06, 20), steel, [x, -.03, z]);
    add(new THREE.BoxGeometry(.15, .02, .03), dark, [x, 0, z]).rotation.y = x + z;
  }
  add(new THREE.BoxGeometry(.34, .03, 2.5), dark, [0, -.04, 0]);
  for (let i = 0; i <= 8; i++) add(new THREE.BoxGeometry(i % 4 ? .16 : .34, .012, .035), dark, [.62, -.04, -1.1 + i * .275]).castShadow = false;
  for (const x of [-.3, .3]) add(new THREE.CylinderGeometry(.46, .46, .14, 40, 1, false, 0, Math.PI), steel, [x, -.04, 0]).rotation.z = Math.PI / 2;
  const arm = new THREE.Group();
  s.scene.add(arm);
  add(new THREE.BoxGeometry(.2, 2, .26), steel, [0, 1, 0], arm);
  add(new THREE.CapsuleGeometry(.2, 1.15, 8, 24), red, [0, 2.05, 0], arm).rotation.z = Math.PI / 2;
  for (const x of [-.36, 0, .36]) add(new THREE.TorusGeometry(.205, .018, 8, 30), dark, [x, 2.05, 0], arm).rotation.y = Math.PI / 2;
  const guard = new THREE.Group();
  guard.position.set(0, -.02, -1.45);
  s.scene.add(guard);
  const bar = (p, q, rad = .045) => {
    const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), d = B.clone().sub(A);
    const o = add(new THREE.CapsuleGeometry(rad, d.length(), 4, 12), dark, [0, 0, 0], guard);
    o.position.copy(A).add(B).multiplyScalar(.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  for (const x of [-1.05, 1.05]) { bar([x, 0, 0], [x, 2.75, .5]); bar([x, 2.75, .5], [x, 2.75, 2.1]); bar([x, 2.75, 2.1], [x, 0, 2.75]); }
  for (const [y, z] of [[2.75, .5], [2.75, 2.1], [1.4, 2.42], [0, 2.75], [0, 0]]) bar([-1.05, y, z], [1.05, y, z]);
  const floor = add(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .22 }), [0, -.36, 0]);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  s.scene.add(new THREE.HemisphereLight(0xffffff, 0x7f9a82, 1.9));
  sun(s.scene, { at: [-4, 7, 4], range: 4, power: 2.6 });
  s.arm = arm;
  s.guard = guard;
  return s;
}
let shownP = -1, shownC = -1;
function tick(dt) {
  if (!st?.arm) return false;
  const want = ready ? 1 : 0;
  cover += (want - cover) * Math.min(1, dt * 6);
  if (Math.abs(want - cover) < .002) cover = want;
  const moved = pull !== shownP || cover !== shownC;
  st.arm.rotation.x = -.52 + ease(pull) * 1.04;
  st.guard.rotation.x = -cover * 1.75;
  shownP = pull;
  shownC = cover;
  return moved;
}
// Holding is timed apart from the 3D view, so it also works without WebGL.
let lastT = performance.now();
requestAnimationFrame(function beat(now) {
  requestAnimationFrame(beat);
  const dt = Math.min(.05, (now - lastT) / 1000 || 0);
  lastT = now;
  pull = clamp(pull + (holding ? dt / 1.7 : -dt / .35));
  $('#go')?.style.setProperty('--p', pull.toFixed(3));
  if (holding && pull >= 1) decide('Approved', cur.done);
});

// ---------- limits ----------
const agents = [
  { n: 'Payables agent', u: 'Pays matched invoices', lim: 500, seed: 3, n2: 44, mid: 2.7 },
  { n: 'Service agent', u: 'Refunds customers', lim: 100, seed: 8, n2: 39, mid: 1.9 },
  { n: 'Stores agent', u: 'Reorders supplies', lim: 1000, seed: 15, n2: 29, mid: 2.5 },
];
agents.forEach(a => {
  let s = a.seed * 977;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  a.x = Array.from({ length: a.n2 }, () => clamp(a.mid + (r() + r() + r() - 1.5) * 1.5, .7, 4.9));
  a.y = a.x.map(() => r());
  a.saved = a.lim;
});
const eur = n => '€' + Math.round(n).toLocaleString('en-GB');
const nice = v => { const p = 10 ** Math.floor(v); return Math.round(10 ** v / p * 10) / 10 * p; };
// The slider thumb is inset by half its width; the marks use the same inset so line and thumb agree.
const px = l => 11 + (l - .7) / 4.3 * 778;
function strips() {
  $('#strips').innerHTML = agents.map((a, i) => `<div class="strip"><div><h2>${a.n}</h2><p>${a.u}</p></div>
  <div class="dots"><svg viewBox="0 0 800 92" preserveAspectRatio="none" aria-hidden="true">${a.x.map((x, j) => `<rect x="${(px(x) - 2.5).toFixed(1)}" y="${(6 + a.y[j] * 56).toFixed(1)}" width="5" height="24"/>`).join('')}<path stroke="#12180f" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
  <input type="range" min="0.7" max="5" step="0.01" value="${Math.log10(a.lim)}" data-i="${i}" aria-label="${a.n}: amount it may spend alone"></div>
  <div><output></output><p class="n"></p></div></div>`).join('');
  $$('#strips input').forEach(i => i.addEventListener('input', () => { agents[i.dataset.i].lim = nice(+i.value); paint(); }));
  paint();
}
function paint() {
  let asks = 0, all = 0, changed = false;
  $$('.strip').forEach((el, i) => {
    const a = agents[i], l = Math.log10(a.lim), n = a.x.filter(x => x > l).length;
    asks += n;
    all += a.x.length;
    changed ||= a.lim !== a.saved;
    $$('rect', el).forEach((r, j) => r.setAttribute('fill', a.x[j] > l ? '#12180f' : '#a9c2aa'));
    $('path', el).setAttribute('d', `M${px(l)} -4V92`);
    $('output', el).textContent = 'up to ' + eur(a.lim);
    $('.n', el).textContent = `${n} of ${a.x.length} asked first`;
    $('input', el).setAttribute('aria-valuetext', `up to ${eur(a.lim)}, ${n} of ${a.x.length} requests would ask first`);
  });
  $('#sum').textContent = `With these limits, ${asks} of ${all} requests would have reached you, about ${(asks / 21).toFixed(1)} each working day.`;
  $('#save').disabled = !changed;
}
$('#save').addEventListener('click', () => {
  agents.forEach(a => { a.saved = a.lim; });
  paint();
  $('#sum').textContent = 'Limits saved. They apply from the next request.';
  say('Limits saved');
});

// ---------- record ----------
function record() {
  const time = s => s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s';
  $('#log').innerHTML = `<thead><tr>${['When', 'Request', 'Decision', 'Based on', 'Time spent reading'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${log.map(l => `<tr><td class="m">${l[0]}</td><td>${esc(l[1])}</td><td>${l[2]}</td><td>${esc(l[3])}</td><td class="m"><span class="bar ${l[4] < 10 ? 'fast' : ''}" style="width:${clamp(l[4] / 2.4, 3, 110)}px"></span>${time(l[4])}</td></tr>`).join('')}</tbody>`;
  const f = log.filter(l => l[4] < 10).length;
  $('#pattern').textContent = f ? `${f} decisions took under ten seconds. If a type of request never needs reading, raise the agent’s limit instead of approving it by reflex.` : '';
}
$('#csv').addEventListener('click', () => download('holdpoint-record.csv', [['When', 'Request', 'Decision', 'Based on', 'Seconds'], ...log].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv'));

tags(); sheet(); plate(); strips(); record();
views();
