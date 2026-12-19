import { $, $$, views, choice, say, clamp, lerp, esc } from './lib.js';
import { stage, THREE, still } from './stage.js';
import color from '../../art/color.webp';
import height from '../../art/height.webp';
import cracks from '../../art/cracks.webp';
import retouch from '../../art/retouch.webp';
import loss from '../../art/loss.webp';

// Positions in painting space, 0..1 from the top left. `a` is the lamp angle that shows the mark best.
const MARKS = [
  { x: .205, y: .2, z: 3.2, a: 2.6, el: 9, name: 'Raised cracking', size: '17 × 13 cm', text: 'The paint has curled up at the edges of each island. It is stable, and was there in 1998.' },
  { x: .35, y: .484, z: 3.2, a: 2.2, el: 20, light: 'uv', name: 'Retouched jug', size: '7 × 9 cm', text: 'Newer paint over an old loss. It goes dark under ultraviolet because it has no old varnish on it.' },
  { x: .5, y: .72, z: 2.6, a: 3.1, el: 9, name: 'Stretcher line', size: '64 cm', text: 'The wooden bar behind the canvas has printed a line through the paint.' },
  { x: .772, y: .789, z: 4.6, a: -.5, el: 11, isNew: 1, name: 'Flaked paint', size: '22 × 16 mm', text: 'Bare ground is showing on the linen. Fragments were found at the bottom of the crate.' },
  { x: .452, y: .107, z: 4, a: 1.4, el: 9, isNew: 1, name: 'Scratch', size: '12 cm long', text: 'Shallow, in the varnish and the top of the paint. Runs beside the upper frame edge.' },
];
const DIFF = [{ m: 3, q: 'Flaked paint on the linen', t: 'Not in the Ghent photograph.' }, { m: 4, q: 'Scratch near the top edge', t: 'Not in the Ghent photograph. Ghent says their lamp may have missed it.' }];
let sel = -1, light = 'rake', view = 'look';
const ans = {};

// ---------- shader ----------
const PW = 5, PH = 4;
const U = { c: { value: null }, h: { value: null }, k: { value: null }, r: { value: null }, l: { value: null }, L: { value: new THREE.Vector3() }, lamp: { value: new THREE.Vector2(-.2, .5) }, mode: { value: new THREE.Vector3(1, 0, 0) }, split: { value: -1 }, show: { value: new THREE.Vector3() }, near: { value: 1 } };
const vert = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const frag = `precision highp float;varying vec2 u;uniform sampler2D c,h,k,r,l;uniform vec3 L,mode,show;uniform vec2 lamp;uniform float split,near;
const vec2 P=vec2(1./1600.,1./1280.);
float on(){return u.x<split?0.:1.;}
float ht(vec2 p){return texture2D(h,p).r-texture2D(l,p).r*.42*on();}
void main(){
 vec3 a=pow(texture2D(c,u).rgb,vec3(2.2));float cr=texture2D(k,u).r,re=texture2D(r,u).r,lo=texture2D(l,u).r*on();
 vec2 e=P*1.1;float h0=ht(u);
 vec2 g=vec2(ht(u+vec2(e.x,0.))-ht(u-vec2(e.x,0.)),ht(u+vec2(0.,e.y))-ht(u-vec2(0.,e.y)));
 // Daylight flattens the relief, the raking lamp exaggerates it.
 vec3 N=normalize(vec3(-g*mix(1.5,2.5,mode.x)/sqrt(near),1.));
 float sh=1.;vec2 d=normalize(L.xy)*P*2.;float rise=L.z/max(length(L.xy),.001);
 for(int i=1;i<15;i++){float f=float(i);float q=ht(u+d*f)-h0-rise*f*.15;sh=min(sh,1.-clamp(q*(3.4/near+.8),0.,1.));}
 a=mix(a,a*vec3(.2,.15,.1),cr*.62);
 a=mix(a,vec3(.72,.66,.55),lo);
 a*=mix(vec3(1.),vec3(1.06,.98,.8),1.-lo);
 float nl=max(dot(N,L),0.);vec3 H=normalize(L+vec3(0.,0.,1.));float sp=pow(max(dot(N,H),0.),38.)*(1.-lo);
 float fall=1.35/(1.+1.3*dot((u-lamp)*vec2(1.25,1.),(u-lamp)*vec2(1.25,1.)));
 float flat_=max(L.z,.22);
 vec3 rake=a*(vec3(1.,.9,.72)*nl/flat_*mix(.28,1.,sh)*fall*.92+vec3(.035,.045,.05))+vec3(1.,.92,.75)*sp*sh*fall*.16;
 vec3 day=a*(.4+.5*dot(N,normalize(vec3(-.5,.8,1.))));
 float lu=dot(a,vec3(.3,.6,.1));
 vec3 uv=vec3(.10,.30,.27)*(.45+1.5*sqrt(lu))*(.75+.35*N.x+.2*N.y);
 uv=mix(uv,vec3(.028,.018,.07),re*.9);uv=mix(uv,vec3(.42,.5,.62),lo);uv*=1.-cr*.45;
 vec3 o=rake*mode.x+day*mode.y+uv*mode.z;
 o=mix(o,vec3(.9,.62,.1),show.x*smoothstep(.2,.7,cr)*.9);
 float hat=step(.5,fract((u.x*1.25+u.y)*70.));
 o=mix(o,vec3(.11,.55,.68),show.y*smoothstep(.3,.6,re)*mix(.25,.85,hat));
 o=mix(o,vec3(1.,.14,.04),show.z*smoothstep(.25,.6,lo));
 gl_FragColor=vec4(pow(clamp(o,0.,1.),vec3(1./2.2)),1.);}`;

const st = stage($('#easel'), { fov: 26, dist: 12.2, orbit: false, label: 'The painting', tick });
const load = new THREE.TextureLoader();
const lampAt = { a: 2.75, el: 13 };
let cam = { x: 0, y: 0, z: 1 }, goal = { ...cam }, fade = new THREE.Vector3(1, 0, 0);
if (st) {
  st.canvas.setAttribute('role', 'img'); st.canvas.removeAttribute('aria-hidden');
  st.canvas.setAttribute('aria-label', 'Still life in oil: a white and blue jug, two pears, a lemon and a knife on a table with a linen cloth.');
  st.wide = 1.28;
  for (const [k, src] of Object.entries({ c: color, h: height, k: cracks, r: retouch, l: loss })) load.load(src, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; U[k].value = t; st.touch(); });
  const s = st.scene;
  s.add(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag })));
  // dark ripple frame with a thin inner slip, lit by the same lamp
  const prof = [[0, 0], [0, .1], [.05, .13], [.08, .1], [.13, .12], [.3, .25], [.36, .25], [.4, .2], [.44, .21], [.5, .12], [.5, -.12], [0, -.12]];
  const side = (len, rot, x, y) => {
    const g = new THREE.BufferGeometry(), v = [], w = len / 2;
    for (let i = 0; i < prof.length - 1; i++) { const [a, z] = prof[i], [b, y2] = prof[i + 1], A = [-w - a, a, z], B = [w + a, a, z], C = [w + b, b, y2], D = [-w - b, b, y2]; v.push(...A, ...B, ...C, ...A, ...C, ...D); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#2a1c12', roughness: .38, side: 2 })); m.rotation.z = rot; m.position.set(x, y, 0); m.castShadow = true; s.add(m);
  };
  side(PW, 0, 0, PH / 2); side(PW, Math.PI, 0, -PH / 2); side(PH, Math.PI / 2, -PW / 2, 0); side(PH, -Math.PI / 2, PW / 2, 0);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: .42 })); wall.position.z = -.13; wall.receiveShadow = true; s.add(wall);
  U.sun = new THREE.DirectionalLight('#fff0d0', 3); U.sun.castShadow = true; U.sun.shadow.mapSize.set(2048, 2048); Object.assign(U.sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .1, far: 40 }); U.sun.shadow.radius = 6;
  s.add(U.sun, new THREE.HemisphereLight('#dff', '#321', .9));
  st.after = overlay;
}
function tick(dt) {
  if (!U.sun) return false;
  let far = 0;
  const k = still() ? 1 : Math.min(1, dt * 4.5);
  for (const n in cam) { const d = goal[n] - cam[n]; far += Math.abs(d); cam[n] = Math.abs(d) < .0015 ? goal[n] : cam[n] + d * k; }
  const want = { rake: [1, 0, 0], day: [0, 1, 0], uv: [0, 0, 1] }[light];
  ['x', 'y', 'z'].forEach((n, i) => { const d = want[i] - fade[n]; far += Math.abs(d); fade[n] = Math.abs(d) < .004 ? want[i] : fade[n] + d * k; });
  U.mode.value.copy(fade); U.near.value = cam.z;
  const e = lampAt.el * Math.PI / 180, ca = Math.cos(lampAt.a), sa = Math.sin(lampAt.a);
  U.L.value.set(ca * Math.cos(e), sa * Math.cos(e), Math.sin(e)).normalize();
  U.lamp.value.set(.5 + ca * .72, .5 + sa * .72);
  U.sun.position.set(ca * 9, sa * 9, 2.4 + Math.sin(e) * 9);
  if (light !== 'rake') U.sun.position.set(-4, 8, 9);
  U.sun.intensity = light === 'uv' ? .5 : 3; U.sun.color.set(light === 'uv' ? '#8b7cff' : '#fff0d0');
  st.target.set(cam.x, cam.y, 0); st.dist = 12.2 / cam.z;
  return far > .002;
}
const toW = m => new THREE.Vector3((m.x - .5) * PW, (.5 - m.y) * PH, 0);
function overlay() {
  const W = $('#easel').clientWidth, H = $('#easel').clientHeight;
  $$('#pins button').forEach(b => { const m = MARKS[b.dataset.i], [x, y] = st.project(toW(m)); b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; b.style.visibility = x < 0 || y < 0 || x > W || y > H ? 'hidden' : ''; });
  const lp = $('#lamp'), q = Math.cos(lampAt.a) * 3.35, r = Math.sin(lampAt.a) * 2.75;
  let [x, y] = st.project(new THREE.Vector3(q, r, .3));
  x = clamp(x, 40, W - 40); y = clamp(y, 34, H - 36);
  lp.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  lp.style.setProperty('--a', `${Math.PI / 2 - lampAt.a + Math.PI}rad`);
  const w = $('#wipe');
  if (!w.hidden) {
    const a = st.project(new THREE.Vector3(-PW / 2, PH / 2, 0)), b = st.project(new THREE.Vector3(PW / 2, -PH / 2, 0)), t = $('#split').value / 100;
    w.style.setProperty('--x', `${lerp(a[0], b[0], t)}px`); w.style.setProperty('--t', `${a[1]}px`); w.style.setProperty('--h', `${b[1] - a[1]}px`);
  }
}

// ---------- lamp ----------
function swing(a) { lampAt.a = a; $('#lamp').setAttribute('aria-description', `Light comes from ${['the right', 'upper right', 'the top', 'upper left', 'the left', 'lower left', 'below', 'lower right'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]}`); st?.touch(); }
let drag = null;
const follow = e => { const r = $('#easel').getBoundingClientRect(), o = st.project(new THREE.Vector3(st.target.x, st.target.y, 0)); swing(Math.atan2(-(e.clientY - r.top - o[1]) * 1.25, e.clientX - r.left - o[0])); };
$('#lamp').addEventListener('pointerdown', e => { drag = 'lamp'; e.currentTarget.setPointerCapture(e.pointerId); });
$('#lamp').addEventListener('pointermove', e => { if (drag === 'lamp' && st) follow(e); });
$('#lamp').addEventListener('keydown', e => { const d = { ArrowLeft: .12, ArrowUp: .12, ArrowRight: -.12, ArrowDown: -.12 }[e.key]; if (d) { e.preventDefault(); swing(lampAt.a + d); } });
// On the canvas: drag moves the lamp at normal size, and moves the picture once you are closer.
let last = null;
st?.canvas.addEventListener('pointerdown', e => { drag = 'pic'; last = [e.clientX, e.clientY]; st.canvas.setPointerCapture(e.pointerId); if (view === 'compare') wipeTo(e); });
st?.canvas.addEventListener('pointermove', e => {
  if (drag !== 'pic') return;
  if (view === 'compare') return wipeTo(e);
  if (goal.z > 1.3) { const k = 2 * Math.tan(13 * Math.PI / 180) * st.dist * st.fit / $('#easel').clientHeight; goal.x = cam.x = clamp(cam.x - (e.clientX - last[0]) * k, -2.5, 2.5); goal.y = cam.y = clamp(cam.y + (e.clientY - last[1]) * k, -2, 2); last = [e.clientX, e.clientY]; st.touch(); } else if (light === 'rake') follow(e);
});
addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });
st?.canvas.addEventListener('wheel', e => { if (!e.ctrlKey && goal.z === 1 && e.deltaY > 0) return; e.preventDefault(); zoomTo(goal.z * Math.exp(-e.deltaY * .0012)); }, { passive: false });
function wipeTo(e) { const r = $('#easel').getBoundingClientRect(), a = st.project(new THREE.Vector3(-PW / 2, 0, 0))[0], b = st.project(new THREE.Vector3(PW / 2, 0, 0))[0]; $('#split').value = clamp((e.clientX - r.left - a) / (b - a), 0, 1) * 100; split(); }
function zoomTo(z) { goal.z = clamp(z, 1, 6); if (goal.z === 1) goal.x = goal.y = 0; $('#zoom').value = goal.z; st?.touch(); }
$('#zoom').addEventListener('input', e => zoomTo(+e.target.value));
$('#low').addEventListener('input', e => { lampAt.el = +e.target.value; st?.touch(); });
function setLight(v) { light = v; $$('#lights button').forEach(b => b.setAttribute('aria-pressed', b.dataset.value === v)); $('#lamp').hidden = v !== 'rake'; $('#low-l').hidden = v !== 'rake'; $('#hint').textContent = { rake: 'Drag the lamp low across the canvas. Cracks and lifted paint throw shadows long before they can be seen head on.', day: 'This is what a visitor sees. Most of the damage disappears.', uv: 'Old varnish glows green. Anything painted on later stays dark.' }[v]; st?.touch(); }
choice($('#lights'), setLight);
function split() { U.split.value = view === 'compare' ? $('#split').value / 100 : -1; st?.touch(); }
$('#split').addEventListener('input', split);

// ---------- marks ----------
$('#layers').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); U.show.value[{ c: 'x', r: 'y', l: 'z' }[b.dataset.k]] = +on; st?.touch(); });
$('#pins').innerHTML = MARKS.map((m, i) => `<button data-i="${i}" class="${m.isNew ? 'new' : ''}" aria-label="${m.name}" aria-pressed="false">${i + 1}</button>`).join('');
$('#marks').innerHTML = MARKS.map((m, i) => `<li class="${m.isNew ? 'new' : ''}"><button data-i="${i}" aria-pressed="false"><b>${i + 1}</b><b>${m.name}</b><i>${m.isNew ? 'New' : 'Known'}</i><span>${m.size}. ${m.text}</span></button></li>`).join('');
function pick(i) {
  sel = sel === i ? -1 : i;
  $$('#pins button,#marks button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === sel));
  if (sel < 0) return zoomTo(1);
  const m = MARKS[sel];
  goal.x = (m.x - .5) * PW; goal.y = (.5 - m.y) * PH; zoomTo(m.z);
  setLight(m.light || 'rake'); swing(m.a); lampAt.el = m.el; $('#low').value = m.el;
  say(`${m.name}, ${m.size}. ${m.text}`);
}
for (const id of ['#pins', '#marks']) $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); });

// ---------- compare and sign ----------
function diffs() {
  const left = DIFF.filter((_, i) => !ans[i]).length;
  $('#cmp-h').textContent = left ? `${left === 2 ? 'Two differences' : 'One more'} to settle` : 'Both differences settled';
  $('#diffs').innerHTML = DIFF.map((d, i) => `<li><h2>${d.q}</h2><p>${d.t}</p><div><button data-i="${i}" data-a="look">Look closer</button><button data-i="${i}" data-a="new" aria-pressed="${ans[i] === 'new'}">Happened in transit</button><button data-i="${i}" data-a="old" aria-pressed="${ans[i] === 'old'}">Already there</button></div></li>`).join('') + (left ? '' : '<li><a href="#report">Go to the report</a></li>');
}
$('#diffs').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = +b.dataset.i, m = MARKS[DIFF[i].m];
  if (b.dataset.a === 'look') { goal.x = (m.x - .5) * PW; goal.y = (.5 - m.y) * PH; zoomTo(m.z * .8); setLight('rake'); swing(m.a); lampAt.el = m.el; $('#split').value = m.x * 100; split(); return; }
  ans[i] = b.dataset.a; diffs(); report();
  $(`#diffs [data-i="${i}"][data-a="${b.dataset.a}"]`).focus();
  say($('#cmp-h').textContent);
});
const chain = [['Mirte Claes', 'Museum Leie, sent', '4 March, 09:20'], ['Jonas Wiik', 'Courier', '6 March, 07:45']];
let signed = false;
function report() {
  const n = DIFF.filter((_, i) => ans[i] === 'new').length, done = DIFF.every((_, i) => ans[i]);
  $('#rep-h').textContent = signed ? 'Received' : !done ? 'Not ready to sign' : n ? `Received with ${n === 1 ? 'one change' : 'two changes'}` : 'Received as it left';
  $('#found').innerHTML = DIFF.map((d, i) => `<li>${d.q}. ${{ new: 'Happened in transit. Ghent’s insurer will be told when you sign.', old: 'Already there. Ghent must confirm within two days.' }[ans[i]] || '<a href="#compare">Still to be settled</a>'}</li>`).join('');
  $('#sign-b').disabled = !done || signed; $('#name').disabled = signed;
  $('#sign').hidden = signed;
  $('#chain').innerHTML = chain.map(c => `<li><b>${esc(c[0])}</b><i>${c[2]}</i><span>${c[1]}</span></li>`).join('');
}
$('#sign').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#name').value.trim();
  if (!/\S+\s+\S+/.test(v)) { $('#sign-m').textContent = 'Write your first and last name.'; $('#name').focus(); return; }
  chain.push([v, 'Fjordgalleriet, received', '6 March, 11:30']); signed = true; report(); say('Signed. Ghent has been sent a copy.');
});
$('#print').addEventListener('click', () => print());

diffs(); report(); swing(lampAt.a);
views(n => {
  view = n;
  $('#wipe').hidden = $('#split-l').hidden = n !== 'compare';
  $('#pins').hidden = n === 'compare';
  if (n !== 'look') { sel = -1; $$('#pins button,#marks button').forEach(b => b.setAttribute('aria-pressed', false)); zoomTo(1); }
  split();
});
