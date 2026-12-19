import * as THREE from 'three';
import { clamp, reduced } from './lib.js';
export { THREE };

// Small render-on-demand stage. `tick(dt, t)` returns true while something still moves.
export function stage(box, { fov = 32, tick = () => false, yaw = 0, pitch = 0, dist = 10, target = [0, 0, 0],
  limits = {}, orbit = true, shadows = true, label = '' } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    box.classList.add('no-gl');
    box.insertAdjacentHTML('beforeend', '<p class="gl-note">The 3D view needs WebGL. Everything it shows is also in the lists on this page.</p>');
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  const cv = renderer.domElement;
  box.prepend(cv);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 400);
  const L = { minPitch: -1.2, maxPitch: 1.2, minYaw: -Infinity, maxYaw: Infinity, minDist: dist * .6, maxDist: dist * 1.6, ...limits };
  // `wide` is the aspect ratio the scene was framed for: narrower boxes step back to keep it in view.
  const s = { scene, camera, renderer, canvas: cv, yaw, pitch, dist, target: new THREE.Vector3(...target), fit: 1, wide: 1, moved: 0 };
  let dirty = true, seen = true, last = performance.now();
  s.touch = () => { dirty = true; };
  s.size = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    s.fit = Math.max(1, s.wide / camera.aspect);
    camera.updateProjectionMatrix();
    dirty = true;
  };
  new ResizeObserver(s.size).observe(box);
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; dirty = true; }).observe(box);
  s.place = () => {
    const d = s.dist * s.fit, c = Math.cos(s.pitch);
    camera.position.set(s.target.x + d * Math.sin(s.yaw) * c, s.target.y + d * Math.sin(s.pitch), s.target.z + d * Math.cos(s.yaw) * c);
    camera.lookAt(s.target);
    camera.updateMatrixWorld();
  };
  if (orbit) {
    let p = null;
    const turn = (dx, dy) => {
      s.yaw = clamp(s.yaw - dx, L.minYaw, L.maxYaw);
      s.pitch = clamp(s.pitch + dy, L.minPitch, L.maxPitch);
      dirty = true;
    };
    cv.style.touchAction = 'pan-y';
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', label + ' Use the arrow keys to turn it, plus and minus to zoom.');
    cv.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; s.moved = 0; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      s.moved += Math.abs(dx) + Math.abs(dy);
      turn(dx * .008, dy * .006);
      p = [e.clientX, e.clientY];
    });
    const up = () => { p = null; };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('keydown', e => {
      const k = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
      if (k) { e.preventDefault(); turn(...k); }
      const z = { '+': .9, '=': .9, '-': 1.1 }[e.key];
      if (z) { e.preventDefault(); s.dist = clamp(s.dist * z, L.minDist, L.maxDist); dirty = true; }
    });
  } else {
    cv.setAttribute('aria-hidden', 'true');
  }
  const ray = new THREE.Raycaster(), v = new THREE.Vector2();
  s.pick = (e, objs) => {
    const r = cv.getBoundingClientRect();
    v.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(v, camera);
    return ray.intersectObjects(objs, true)[0];
  };
  // Screen position of a world point, in CSS pixels inside the box.
  s.project = p => {
    const q = p.clone().project(camera);
    return [(q.x + 1) / 2 * box.clientWidth, (1 - q.y) / 2 * box.clientHeight, q.z];
  };
  s.draw = () => { s.place(); renderer.render(scene, camera); s.after?.(); };
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!seen || document.hidden || !box.clientWidth) return;
    const moving = tick(dt, now / 1000, s);
    if (moving || dirty) { dirty = false; s.draw(); }
  }
  queueMicrotask(() => { s.size(); requestAnimationFrame(loop); });
  return s;
}

export function sun(scene, { color = 0xffffff, power = 2.4, at = [4, 8, 6], range = 8, map = 1024 } = {}) {
  const l = new THREE.DirectionalLight(color, power);
  l.position.set(...at);
  l.castShadow = true;
  l.shadow.mapSize.set(map, map);
  Object.assign(l.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: .5, far: 60 });
  l.shadow.bias = -.0006;
  l.shadow.normalBias = .03;
  scene.add(l);
  return l;
}
export const still = () => reduced.matches;
