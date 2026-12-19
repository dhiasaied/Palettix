import { $, $$, clamp, reduced } from './lib.js';
import { stage, sun, THREE, still } from './stage.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// The palette is drawn in the pixel space of the reference picture (1024 square),
// then laid flat on the table. PITCH is the angle that picture was taken from.
const PITCH = .9, K = 100;
const flat = ([x, y]) => new THREE.Vector2((x - 512) / K, -(y - 505) / (K * Math.sin(PITCH)));
const EDGE = [[132, 535], [150, 570], [195, 581], [250, 572], [300, 581], [327, 612], [326, 650], [312, 690], [314, 735], [348, 763], [410, 773], [520, 768], [640, 740], [740, 690], [820, 620], [870, 550], [893, 470], [886, 400], [855, 335], [800, 278], [720, 236], [620, 214], [520, 216], [420, 240], [330, 276], [250, 323], [185, 385], [145, 455], [129, 500]];
const HOLE = { at: [443, 568], r: .68 };
// One well of paint for each product, clockwise from the left.
const WELLS = {
  handspoke: [0x1450c4, 213, 478], craquel: [0x0a8f8d, 291, 372], holdpoint: [0x148746, 416, 299], promptside: [0xe8443e, 562, 278],
  candlelist: [0xf07a10, 704, 312], reluma: [0xf0bd08, 803, 408], afterlabel: [0xe84a8f, 777, 539], closepass: [0x6c2ba6, 650, 645],
};
const R = .63, TOP = .34;

const links = $$('#wells a'), hint = $('#hint'), box = $('#palette');
const wells = [];
let near = null, aimX = 0, aimY = 0, born = performance.now();

const st = stage(box, { fov: 24, dist: 18.4, pitch: PITCH, target: [-.02, 0, .12], orbit: false, shadows: true, tick });
if (st) build(); else document.body.classList.add('flat');

function blob() {
  // A spoonful of paint: steep rounded rim, a turned hollow, a small peak where the knife lifted.
  const rings = 44, segs = 96, pos = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) {
    const p = i / rings, a = j / segs * Math.PI * 2, c = Math.cos(a - p * 4.2);
    const body = .2 * Math.sqrt(1 - p ** 7) + .05 * (1 - p * p);
    const hollow = -.032 * Math.exp(-(((p - .3) / .15) ** 2)) * (.45 + .55 * c);
    const peak = .035 * Math.exp(-((p / .11) ** 2));
    pos.push(Math.cos(a) * p * R, body + hollow + peak, Math.sin(a) * p * R);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + (j + 1) % segs, c = a + segs, d = b + segs;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function slab(depth, bevel, grow, color, rough) {
  const s = new THREE.Shape(new THREE.CatmullRomCurve3(EDGE.map(flat).map(v => new THREE.Vector3(v.x, v.y, 0)), true, 'centripetal').getPoints(260).slice(0, -1).map(v => new THREE.Vector2(v.x, v.y)));
  const h = flat(HOLE.at), hole = new THREE.Path();
  hole.absarc(h.x, h.y, HOLE.r, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: grow - bevel, bevelSegments: 10, curveSegments: 96 });
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: rough, envMapIntensity: 1 }));
  m.castShadow = m.receiveShadow = true;
  st.scene.add(m);
  return m;
}

function build() {
  const { scene, renderer } = st;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture;
  pm.dispose();
  st.wide = 1.1;
  // White enamel on a brown board, as in the picture.
  slab(.1, .05, .05, 0x7d5038, .62).position.y = -.2;
  slab(.03, .17, .085, 0xd6d4cf, .42).position.y = TOP - .18;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .24 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.26;
  ground.receiveShadow = true;
  scene.add(ground);
  const l = sun(scene, { at: [-5, 10, -3.5], range: 6.5, power: 1.55, map: 2048 });
  l.shadow.radius = 22;
  l.shadow.blurSamples = 22;
  scene.environmentIntensity = .62;
  const g = blob();
  links.forEach((a, i) => {
    const [color, x, y] = WELLS[a.dataset.id], v = flat([x, y]);
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: .26, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1 }));
    m.position.set(v.x, TOP - .005, -v.y);
    m.rotation.y = .5;
    m.castShadow = true;
    scene.add(m);
    wells.push({ a, m, up: 0, size: still() ? 1 : 0, wait: .15 + i * .07 });
  });
  st.after = label;
}

// Keep each real link exactly over its paint, at any window size.
const q = new THREE.Vector3();
function label() {
  for (const w of wells) {
    q.copy(w.m.position);
    const [x, y] = st.project(q);
    q.x += R * room();
    const r = st.project(q)[0] - x;
    Object.assign(w.a.style, { left: x + 'px', top: y + 'px', width: r * 2 + 'px', height: r * 1.66 + 'px' });
  }
  box.parentElement.classList.add('ready');
}

// Smaller spoonfuls on a phone leave space for the names.
const room = () => box.clientWidth < 620 ? .78 : 1;

function tick(dt) {
  if (!wells.length) return false;
  let moving = false;
  const t = (performance.now() - born) / 1000, quick = still();
  for (const w of wells) {
    const up = near === w.a ? 1 : 0, size = t > w.wait || quick ? 1 : 0;
    for (const [k, to] of [['up', up], ['size', size]]) {
      const d = to - w[k];
      if (Math.abs(d) < .002) { w[k] = to; continue; }
      w[k] = quick ? to : w[k] + d * Math.min(1, dt * 9);
      moving = true;
    }
    if (t < w.wait) moving = true;
    const s = Math.max(.001, w.size) * room() * (1 + w.up * .09);
    w.m.scale.set(s, s * (1 + w.up * .35), s);
  }
  if (!quick) for (const [k, to] of [['yaw', aimX * .07], ['pitch', PITCH + aimY * .05]]) {
    const d = to - st[k];
    if (Math.abs(d) > .0005) { st[k] += d * Math.min(1, dt * 5); moving = true; }
  }
  return moving;
}

addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  aimX = clamp(e.clientX / innerWidth * 2 - 1, -1, 1);
  aimY = clamp(e.clientY / innerHeight * 2 - 1, -1, 1);
});

const rest = hint.innerHTML;
function show(a) {
  near = a;
  hint.replaceChildren();
  if (!a) { hint.innerHTML = rest; return; }
  const b = document.createElement('b');
  b.textContent = a.textContent;
  hint.append(b, $(`#${a.dataset.id} .what`).textContent);
}
for (const a of links) {
  a.addEventListener('pointerenter', () => show(a));
  a.addEventListener('pointerleave', () => show(null));
  a.addEventListener('focus', () => show(a));
  a.addEventListener('blur', () => show(null));
  // The paint floods the page, then the product opens.
  a.addEventListener('click', e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduced.matches) return;
    e.preventDefault();
    const r = a.getBoundingClientRect(), f = $('#flood');
    f.style.setProperty('--x', r.left + r.width / 2 + 'px');
    f.style.setProperty('--y', r.top + r.height / 2 + 'px');
    f.style.background = getComputedStyle(a).getPropertyValue('--paint');
    f.classList.add('on');
    setTimeout(() => { location.href = a.href; }, 480);
  });
}
addEventListener('pageshow', () => $('#flood').classList.remove('on'));
