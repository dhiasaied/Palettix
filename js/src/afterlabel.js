import { $, $$, views, choice, say, lerp } from './lib.js';
import { stage, sun, THREE, still } from './stage.js';

// ---------- jacket pieces, drafted flat like a real pattern ----------
// p: outline [x, y] or [x, y, cx, cy] (curve). z: layer when sewn. out: where the piece goes when cut apart.
const mirror = pts => pts.map(([x, y, cx, cy]) => cx === undefined ? [-x, y] : [-x, y, -cx, cy]);
const front = [[-.07, 1.02], [.34, 1.5, .2, 1.12], [1.02, 1.3], [1.06, .62, .84, .95], [1.14, -1.62], [-.07, -1.62]];
const sleeve = [[1.02, 1.3], [1.5, .98, 1.36, 1.28], [2.12, -1.12], [1.5, -1.3], [1.06, .62, 1.18, .2]];
const collar = [[-.02, 1.08], [.3, 1.62, .1, 1.5], [.56, 1.55], [.66, 1.02], [.34, .93]];
const pocket = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y - h + .1], [x + w - .1, y - h, x + w, y - h], [x + .1, y - h], [x, y - h + .1, x, y - h]];
const P = [
  { id: 'back', name: 'Back', mat: 'cotton', g: 196, z: -.2, out: [-3.25, .1, 0], p: [[-.34, 1.5], [.34, 1.5, 0, 1.36], [1.02, 1.3], [1.06, .62, .84, .95], [1.14, -1.62], [-1.14, -1.62], [-1.06, .62], [-1.02, 1.3, -.84, .95]], d: 'One piece, no centre seam, so it can be reused whole.' },
  { id: 'sr', name: 'Right sleeve', mat: 'cotton', g: 92, z: -.08, out: [-.35, .35, 0], p: mirror(sleeve), d: 'Set in with a flat seam that opens with one cut.' },
  { id: 'sl', name: 'Left sleeve', mat: 'cotton', g: 92, z: -.08, out: [.35, .35, 0], p: sleeve, d: 'Worn thin at the elbow. Reported on 2 December.' },
  { id: 'fr', name: 'Right front', mat: 'cotton', g: 96, z: .04, out: [-.18, 0, .1], p: mirror(front), d: 'Cut from the same cloth as the back. 310 g per square metre.' },
  { id: 'fl', name: 'Left front', mat: 'cotton', g: 96, z: .09, out: [.18, 0, .1], p: front, d: 'Carries the buttonholes and the chest pocket.' },
  { id: 'cr', name: 'Collar', mat: 'cotton', g: 24, z: .2, out: [-.15, .75, .2], p: mirror(collar), d: 'Two layers, no plastic stiffener inside.' },
  { id: 'cl', name: 'Collar', mat: 'cotton', g: 0, z: .2, out: [.15, .75, .2], p: collar, d: '', twin: 'cr' },
  { id: 'pc', name: 'Pockets', mat: 'cotton', g: 16, z: .2, out: [2.1, .5, .3], p: pocket(.36, .66, .5, .6), d: 'Sewn on top, so each comes off without opening the jacket.' },
  { id: 'p1', name: 'Pockets', mat: 'cotton', g: 0, z: .2, out: [2, -.55, .3], p: pocket(.28, -.5, .7, .82), d: '', twin: 'pc' },
  { id: 'p2', name: 'Pockets', mat: 'cotton', g: 0, z: .16, out: [3.98, -.55, .3], p: pocket(-.98, -.5, .7, .82), d: '', twin: 'pc' },
  { id: 'bt', name: 'Buttons', mat: 'corozo', g: 14, z: .22, out: [0, -.72, .5], d: 'Cut from corozo nut. Five on the front, one spare inside.', missing: true },
  { id: 'lb', name: 'Label', mat: 'label', g: 1, z: .1, out: [0, 1.15, .4], p: [[-.2, 1.36], [.2, 1.36], [.2, 1.14], [-.2, 1.14]], d: 'The woven label you scanned. It holds no battery and no chip.', missing: true },
];
const main = id => { const p = P.find(q => q.id === id); return p.twin ? P.find(q => q.id === p.twin) : p; };
const TONE = { pell: ['#b3173f', '#f4dcc0', '#fffafb'], ost: ['#23402f', '#f0ead2', '#fcfdf2'], lum: ['#e3501f', '#fff1c7', '#ffffff'] };
let pick = 'fl', apart = 0, goal = 0, mode = 'wear', brand = 'pell', swing = 0;

const st = stage($('#cloth'), { fov: 26, dist: 11.2, yaw: -.28, pitch: .1, label: 'Jacket made of separate pieces.', limits: { minYaw: -1.1, maxYaw: 1.1, minPitch: -.6, maxPitch: .7 }, tick });
const groups = [];
function cloth(base) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  // twill: short diagonal floats
  for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) {
    const k = ((x + y) / 4) % 4;
    g.fillStyle = k < 2 ? `rgba(255,255,255,${.05 + Math.random() * .07})` : `rgba(0,0,0,${.07 + Math.random() * .09})`;
    g.fillRect(x, y, 4, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.6, 2.6);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const mats = {};
function dye() {
  if (!st) return;
  const [a, b, w] = TONE[brand];
  const make = (o) => new THREE.MeshStandardMaterial({ roughness: .92, ...o });
  Object.assign(mats, { cotton: make({ map: cloth(a) }), lit: make({ map: cloth(a), emissive: a, emissiveIntensity: .42 }), corozo: make({ color: b, roughness: .45 }), label: make({ color: w }), blank: make({ color: '#ffffff', roughness: 1 }), stitch: new THREE.MeshStandardMaterial({ color: b, roughness: .8 }) });
  for (const g of groups) for (const m of g.children) if (m.userData.worn) m.material.color.set(a).lerp(new THREE.Color('#ffffff'), .62);
  paint();
}
function outline(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (const q of [...pts.slice(1), pts[0]]) q.length > 2 && q !== pts[0] ? s.quadraticCurveTo(q[2], q[3], q[0], q[1]) : s.lineTo(q[0], q[1]);
  return s;
}
if (st) {
  st.wide = 1.05;
  const stitchGeo = new THREE.CapsuleGeometry(.0085, .05, 3, 6);
  for (const p of P) {
    const g = new THREE.Group();
    g.userData.id = p.id;
    if (p.id === 'bt') {
      [.78, .25, -.28, -.81, -1.34].forEach(y => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(.092, .092, .05, 32), null);
        b.rotation.x = Math.PI / 2;
        b.position.set(.02, y, 0);
        const r = new THREE.Mesh(new THREE.TorusGeometry(.078, .018, 10, 32), null);
        r.position.set(.02, y, .025);
        g.add(b, r);
      });
    } else {
      const shape = outline(p.p);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: p.id === 'lb' ? .01 : .035, bevelSize: .022, bevelThickness: .02, bevelSegments: 3, curveSegments: 18 }), null);
      g.add(m);
      if (p.id !== 'lb') {
        // topstitching: real little threads following the edge, set in from it
        const pts = shape.getSpacedPoints(Math.round(shape.getLength() / .105));
        const cx = pts.reduce((a, q) => a + q.x, 0) / pts.length, cy = pts.reduce((a, q) => a + q.y, 0) / pts.length;
        const n = pts.length - 1, im = new THREE.InstancedMesh(stitchGeo, null, n), o = new THREE.Object3D();
        for (let i = 0; i < n; i++) {
          const a = pts[i], b = pts[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
          let nx = -dy / l, ny = dx / l;
          if ((cx - a.x) * nx + (cy - a.y) * ny < 0) { nx = -nx; ny = -ny; }
          o.position.set((a.x + b.x) / 2 + nx * .065, (a.y + b.y) / 2 + ny * .065, .058);
          o.rotation.set(0, 0, Math.atan2(dy, dx) - Math.PI / 2);
          o.updateMatrix();
          im.setMatrixAt(i, o.matrix);
        }
        im.userData.stitch = true;
        g.add(im);
      }
      if (p.id === 'sl') {
        const worn = new THREE.Mesh(new THREE.CircleGeometry(.21, 30), new THREE.MeshStandardMaterial({ color: '#f0c9d2', roughness: 1, transparent: true, opacity: .85 }));
        worn.scale.set(.75, 1.15, 1);
        worn.position.set(1.56, -.12, .064);
        worn.userData.worn = true;
        g.add(worn);
      }
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = !o.userData.stitch; o.receiveShadow = true; } });
    st.scene.add(g);
    groups.push(g);
  }
  st.scene.add(new THREE.HemisphereLight(0xffffff, 0xd98aa4, 1.7));
  sun(st.scene, { at: [-3.5, 4.5, 7], range: 5.5, power: 2.5, map: 2048 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: 0x3d0718, opacity: .2 }));
  wall.position.z = -.75;
  wall.receiveShadow = true;
  st.scene.add(wall);
  st.canvas.addEventListener('pointerup', e => {
    if (st.moved > 6) return;
    let o = st.pick(e, groups)?.object;
    while (o && !o.userData.id) o = o.parent;
    if (o) choose(main(o.userData.id).id);
  });
}
function tick(dt) {
  if (!st) return false;
  const d = goal - apart;
  if (Math.abs(d) > .0008) apart += still() ? d : d * Math.min(1, dt * 4.5); else if (apart === goal && swing === 1) return false; else { apart = goal; swing = 1; layout(); return true; }
  swing = 0;
  layout();
  return true;
}
function layout() {
  const e = apart * apart * (3 - 2 * apart);
  groups.forEach((g, i) => {
    const p = P[i];
    g.position.set(p.out[0] * e, p.out[1] * e, p.z + p.out[2] * e);
    g.rotation.z = p.id === 'sl' ? -.2 * e : p.id === 'sr' ? .2 * e : 0;
  });
  // spread pieces need more room, and the table centre shifts with them
  st.dist = lerp(11.2, 14.6, e);
  st.target.set(lerp(0, -.45, e), lerp(0, .12, e), 0);
  st.wide = lerp(1.05, 1.42, e);
  st.size();
}
function paint() {
  if (!st || !mats.cotton) return;
  groups.forEach((g, i) => {
    const p = P[i], on = main(p.id).id === pick, blank = mode === 'make' && p.missing && !asked.has(main(p.id).id);
    g.children.forEach(m => {
      if (m.userData.worn) { m.visible = mode === 'mend'; return; }
      m.material = m.userData.stitch ? mats.stitch : blank ? mats.blank : p.mat === 'cotton' ? (on ? mats.lit : mats.cotton) : mats[p.mat];
    });
  });
  st.touch();
}
$('#apart').addEventListener('input', e => { goal = +e.target.value; });
const listed = P.filter(p => !p.twin);
$('#parts').innerHTML = listed.map(p => `<button data-value="${p.id}" aria-pressed="false">${p.name}</button>`).join('');
choice($('#parts'), v => choose(v));
function choose(id) {
  pick = id;
  const p = P.find(q => q.id === id);
  $$('#parts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.value === id));
  $('#said').innerHTML = `<b>${p.name}, ${p.g} g</b>${p.d}`;
  if (mode === 'mend') mend(p);
  paint();
}

// ---------- wear ----------
const CARE = [['M5 16c3 3 5 3 8 0s5-3 8 0 5 3 8 0 5-3 8 0 4 2 5 1l-5 22H10z', '30°, every fifth wear'], ['M23 23m-15 0a15 15 0 1 0 30 0 15 15 0 1 0-30 0M10 10l26 26M36 10 10 36', 'No tumble dryer'], ['M6 34h34c0-12-8-18-18-18h-6M24 25v.1', 'Iron warm, inside out'], ['M23 6 42 39H4zM12 20l22 18M34 20 12 38', 'No bleach'], ['M8 8h30v30H8zM8 8q15 14 30 0', 'Dry on a line']];
$('#care').innerHTML = CARE.map(([d, t]) => `<li><svg viewBox="0 0 46 46" aria-hidden="true"><path d="${d}"/></svg>${t}</li>`).join('');
$('#pass').addEventListener('click', e => {
  if (e.target.dataset.sent) { e.target.textContent = 'Pass it on'; delete e.target.dataset.sent; $('#code').innerHTML = ''; say('Cancelled. The jacket is still yours.'); return; }
  e.target.dataset.sent = 1;
  e.target.textContent = 'Keep it after all';
  $('#code').innerHTML = '<b>Plum Thimble 52</b>Give the new owner these words. They work for seven days, and the jacket stays yours until they are used.';
});

// ---------- mend ----------
const REP = {
  sl: ['Elbow worn thin', ['Elbow patch, same cloth', 'Cut from 2025 offcuts, 18 × 24 cm'], ['Turn the sleeve inside out and baste the patch over the thin area.', 'Darn through both layers with cotton thread, 4 mm rows.', 'Press warm. Do not trim the patch closer than 1 cm.']],
  bt: ['Replace a button', ['Corozo button, 18 mm', 'One spare is already sewn inside the left front'], ['Unpick the spare from the inside seam.', 'Sew with a 3 mm thread shank. The cloth is thick.']],
  pc: ['Pocket corner torn', ['Bar-tack tape', '12 cm of cotton tape'], ['Unpick 3 cm on each side of the corner.', 'Lay the tape behind the jacket front and restitch through it.']],
};
const repairs = [['Right cuff resewn', 'September 2026, Atelier Nogueira']];
function mend(p) {
  const r = REP[p.id] || [`${p.name}: nothing reported`, ['Matching cloth, 50 × 50 cm', 'From the same dye lot'], ['Mark the damage with chalk before washing.', 'Choose a patch for a hole, darning for a thin area.', 'Follow the twill line so the repair bends with the cloth.']];
  $('[data-view=mend] h1').textContent = `Mend the ${p.name.toLowerCase()}`;
  $('#mend').innerHTML = `<h2>${r[0]}</h2><ol class="how">${r[2].map(t => `<li>${t}</li>`).join('')}</ol>
  <h2>What you need</h2><ul class="kit"><li><span><b>${r[1][0]}</b>${r[1][1]}</span><button class="txt" data-done="On its way">Send me this</button></li><li><span><b>Atelier Nogueira</b>1.2 km away, free on Thursday</span><button class="txt" data-done="Thursday, 11:00">Book them</button></li></ul>
  <button class="sew" id="log">Record this repair</button>`;
  $$('#mend .txt').forEach(b => b.addEventListener('click', () => { b.textContent = b.dataset.done; b.disabled = true; say(b.textContent); }));
  $('#log').addEventListener('click', e => { repairs.unshift([`${p.name} repaired`, 'Today, recorded by you']); history(); e.target.disabled = true; e.target.textContent = 'Recorded on the jacket'; say('Repair recorded'); });
}
function history() { $('#repairs').innerHTML = repairs.map(r => `<li><b>${r[0]}</b><span>${r[1]}</span></li>`).join(''); }

// ---------- recycle ----------
const total = P.reduce((a, p) => a + p.g, 0) + 9, cot = P.filter(p => p.mat === 'cotton').reduce((a, p) => a + p.g, 0);
$('#stack').innerHTML = `<div style="flex:${cot}">Cotton<br>${cot} g, ${(cot / total * 100).toFixed(0)}%</div><div style="flex:24" role="img" aria-label="Buttons 14 g, polyester thread 9 g, label 1 g"></div>`;
const STEPS = [['bt', 'Cut off the buttons', 'Corozo, 14 g. Compost or reuse'], ['lb', 'Remove the label', 'Polyester, 1 g. Scan it out first'], ['pc', 'Lift the pockets', 'Cotton, goes with the rest'], ['sl', 'Open the sleeve seams', 'Thread melts out at 160 °C']];
$('#steps').innerHTML = STEPS.map(([id, t, s]) => `<li><label><input type="checkbox" data-id="${id}"><span><b>${t}</b>${s}</span></label></li>`).join('');
$('#steps').addEventListener('change', e => { choose(e.target.dataset.id); const n = $$('#steps :checked').length; $('#apart').value = goal = n / 4; verdict(n); });
function verdict(n) { $('#verdict').textContent = n === 4 ? `Ready. Put ${cot} g in the white cotton bin, code CO-1.` : `${4 - n} ${n === 3 ? 'step' : 'steps'} left before it can go in the cotton bin.`; }

// ---------- make ----------
const asked = new Set();
const F = [['bt', 'Where the corozo nuts were harvested', 'Recyclers cannot confirm the buttons are compostable', 'Botón Manabí'], ['bt', 'Button finish', 'A coating would rule out composting', 'Botón Manabí'], ['lb', 'Label yarn', 'The sorter has to assume polyester', 'Porto Etiquetas'], ['fl', 'Water used in dyeing', 'Shoppers see “not stated”', 'Denizli mill'], ['sl', 'Thread melting point', 'Seam removal is tested by hand', 'Guimarães workshop']];
function fields() {
  $('#fields').innerHTML = `<ul class="kit" style="margin-top:22px">${F.map((f, i) => `<li><span><b>${f[1]}</b>${f[2]}</span><button class="txt" data-i="${i}" ${f.sent ? 'disabled' : ''}>${f.sent ? 'Asked' : 'Ask ' + f[3]}</button></li>`).join('')}</ul>`;
}
$('#fields').addEventListener('click', e => {
  const b = e.target.closest('[data-i]');
  if (!b) return;
  const f = F[b.dataset.i];
  f.sent = true;
  if (F.filter(x => x[0] === f[0]).every(x => x.sent)) asked.add(f[0]);
  choose(f[0]);
  fields();
  const left = F.filter(x => !x.sent).length;
  $('[data-view=make] h1').textContent = left ? `${['', 'One answer', 'Two answers', 'Three answers', 'Four answers'][left]} still missing` : 'Every question is out';
  say(`Asked ${f[3]}`);
});
choice($('#brands'), v => { brand = v; document.documentElement.dataset.brand = v; dye(); });

dye(); fields(); history(); verdict(0);
views(name => {
  mode = name;
  const to = { wear: 0, mend: 0, sort: $$('#steps :checked').length / 4 || .0, make: 1 }[name];
  $('#apart').value = goal = to;
  choose({ wear: 'fl', mend: 'sl', sort: 'bt', make: 'bt' }[name]);
});
