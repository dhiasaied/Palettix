"""Paints the Craquel still life: ray-marched reference, then brush strokes, then 360 years of cracks.
Run: python art/paint.py   ->  art/*.webp (bundled into js/craquel.js)"""
import numpy as np, cv2, time, os
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf
rng = np.random.default_rng(1662)
W, H = 1600, 1280
w, h = 600, 480

# ---------- reference scene ----------
def n3(a): return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)
def smin(a, b, k):
    t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - t) + a * t - k * t * (1 - t)
def rot(p, ax, ay):
    c, s = np.cos(ax), np.sin(ax); x, y, z = p[..., 0], p[..., 1], p[..., 2]
    x, y = c * x + s * y, -s * x + c * y
    c, s = np.cos(ay), np.sin(ay)
    return np.stack([x, c * y + s * z, -s * y + c * z], -1)
def ell(p, r):
    r = np.array(r); k0 = np.linalg.norm(p / r, axis=-1); k1 = np.linalg.norm(p / r**2, axis=-1)
    return k0 * (k0 - 1) / (k1 + 1e-9)
def pear(p, c, ax, ay, s=1.):
    q = rot(p - np.array(c), ax, ay) / s
    b = np.linalg.norm(q * [1, 1.06, 1], axis=-1) - .5
    t = np.linalg.norm(q - [0.03, .6, 0], axis=-1) - .25
    d = smin(b, t, .42)
    d = d + .035 * np.exp(-((q[..., 0] - .03)**2 + q[..., 2]**2) / .006) * (q[..., 1] > .5)
    y = np.clip(q[..., 1], .8, 1.12)
    st = np.sqrt((q[..., 0] - .03 - (y - .8)**2 * .9)**2 + (q[..., 1] - y)**2 + q[..., 2]**2) - .028
    return d * s, st * s
PROF_Y = np.array([0, .06, .25, .6, 1., 1.35, 1.7, 1.95, 2.15, 2.28])
PROF_R = np.array([.36, .42, .58, .74, .72, .52, .32, .29, .35, .4])
def jug(p):
    q = p - np.array([-.62, 0, -.55]); r = np.hypot(q[..., 0], q[..., 2])
    R = np.interp(q[..., 1], PROF_Y, PROF_R)
    R = .25 * np.interp(q[..., 1] - .06, PROF_Y, PROF_R) + .5 * R + .25 * np.interp(q[..., 1] + .06, PROF_Y, PROF_R)
    body = np.maximum((r - R) * .72, np.maximum(q[..., 1] - 2.28, -q[..., 1]))
    inner = np.maximum((r - (R - .05)) * .72, 1.75 - q[..., 1]); body = np.maximum(body, -inner)
    a = np.array([q[..., 0] + .52, q[..., 1] - 1.45]); e = np.hypot(a[0] * 1.25, a[1] * .82) - .5
    hd = np.sqrt(np.maximum(0, np.abs(e) - .02)**2 + q[..., 2]**2) - .06
    hd = np.where(q[..., 0] < -.2, hd, 1.)
    return smin(body, hd * .8, .05)
def cloth_h(x, z):
    f = .05 * np.sin(x * 5.2 + z * 2.1 + np.sin(z * 4)) + .035 * np.sin(x * 9 - z * 5 + 1.3 * np.sin(x * 3)) + .03 * np.sin(z * 11 + x * 3.1)
    m = 1 / (1 + np.exp(-(x - .05 + .35 * np.sin(z * 2.3)) * 14))
    return (f + .07) * m, m
def scene(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    ch, m = cloth_h(x, z)
    front = 1.25 + .07 * np.sin(x * 8.5 + y * 1.2) * m + .05 * np.sin(x * 15 + 2) * m
    table = np.maximum(y - ch, z - front) * .6
    p1, s1 = pear(p, [.55, .53, .25], -.12, .05)
    p2, s2 = pear(p, [1.5, .47, .0], -1.32, .5, .92)
    lem = rot(p - np.array([.0, .31, .78]), .25, -.15)
    le = ell(lem, [.36, .27, .27]); le = smin(le, ell(lem - np.array([.36, 0, 0]), [.1, .07, .07]), .09)
    k = rot(p - np.array([-.95, .04, 1.12]), .04, 0); k = np.stack([k[..., 0] * np.cos(.4) - k[..., 2] * np.sin(.4), k[..., 1], k[..., 0] * np.sin(.4) + k[..., 2] * np.cos(.4)], -1)
    d = np.abs(k) - np.array([.62, .012, .06]); blade = np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(d.max(-1), 0) - .006
    hk = np.sqrt((np.clip(np.abs(k[..., 0] - .9) - .28, 0, None))**2 + k[..., 1]**2 + k[..., 2]**2) - .055
    al = np.stack([table, jug(p), p1, p2, np.minimum(s1, s2), le, blade, hk], 0)
    return al
def dist(p): return scene(p).min(0)
cam, tgt = np.array([.25, 1.75, 6.6]), np.array([.22, .82, 0])
fw = n3(tgt - cam); rt = n3(np.cross(fw, [0, 1, 0])); up = np.cross(rt, fw)
X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2)
rd = n3(fw + (X * .345)[..., None] * rt + (Y * .276)[..., None] * up)
t = np.full((h, w), 4.2)
for _ in range(110): t = np.minimum(t + dist(cam + rd * t[..., None]) * .85, 14)
P = cam + rd * t[..., None]; hit = t < 13; ids = scene(P).argmin(0)
E = .004; N = n3(np.stack([dist(P + np.eye(3)[i] * E) - dist(P - np.eye(3)[i] * E) for i in range(3)], -1))
Lp = np.array([-4.2, 5.2, 4.2]); Ld = n3(Lp - P); sh = np.ones((h, w)); s = np.full((h, w), .04)
for _ in range(46):
    d = dist(P + N * .02 + Ld * s[..., None]); sh = np.minimum(sh, np.clip(9 * d / s, 0, 1)); s += np.clip(d, .03, .25)
ao = np.zeros((h, w))
for i in range(1, 6): ao += (i * .09 - dist(P + N * i * .09)) * .62**i
ao = np.clip(1 - 2.6 * ao, .12, 1)
no = gf(rng.normal(size=(h, w)), 7); no /= no.std(); n2 = gf(rng.normal(size=(h, w)), 26); n2 /= n2.std()
cm = cloth_h(P[..., 0], P[..., 2])[1]
hexc = lambda s: (np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)]) / 255)**2.2
C = np.zeros((h, w, 3))
def setc(i, c): m = ids == i; C[m] = np.broadcast_to(c, (h, w, 3))[m]
wood, linen = hexc('6b4326'), hexc('efe4cd')
setc(0, wood * (1 + .16 * np.sin(P[..., 2] * 40 + no * 1.5))[..., None] * (1 - cm[..., None]) + linen * cm[..., None])
band = ((np.abs(P[..., 1] - 1.12) < .05) | (np.abs(P[..., 1] - .42) < .035))[..., None]
pat = ((np.sin(np.arctan2(P[..., 0] + .62, P[..., 2] + .55) * 9) * .13 + .77 - P[..., 1])**2 < .0011)[..., None]
setc(1, np.where(band | pat, hexc('2c4a86'), hexc('cfd3cf')))
blush = np.clip((P[..., 0] - .6) * 1.7 + no * .16, 0, 1)[..., None]
setc(2, hexc('b79a2c') * (1 - blush) + hexc('a8401f') * blush)
blush2 = np.clip((P[..., 1] - .5) * 1.8 + no * .2 + .2, 0, 1)[..., None]
setc(3, hexc('8f8a2c') * (1 - blush2) + hexc('b8862a') * blush2)
setc(4, hexc('3b2413')); setc(5, hexc('e2b21f') * (1 + .05 * no[..., None])); setc(6, hexc('b9bcbc')); setc(7, hexc('2a1a12'))
dif = np.clip((N * Ld).sum(-1), 0, 1) * sh; V = -rd; Hh = n3(Ld + V); nh = np.clip((N * Hh).sum(-1), 0, 1)
sky = .5 + .5 * N[..., 1]
col = C * (dif[..., None] * np.array([2.5, 2.2, 1.75]) + (ao * sky)[..., None] * np.array([.13, .14, .17]) + (ao * np.clip(N[..., 0], 0, 1))[..., None] * np.array([.14, .09, .05]))
for i, (a, p) in {1: (.95, 90), 2: (.2, 26), 3: (.2, 26), 5: (.28, 30), 6: (1.3, 30), 7: (.25, 30)}.items(): col += ((ids == i) * a * nh**p * sh)[..., None] * np.array([1, .95, .85])
bg = hexc('2b2218') * (1 + 1.5 * np.exp(-((X - .42)**2 * 1.6 + (Y - .25)**2 * 2)))[..., None] * (1 + .1 * n2 + .05 * no)[..., None]
col = np.where(hit[..., None], col, bg * .9)
col = np.clip(col * 1.12 / (1 + col * .35), 0, 1)**(1 / 2.2)
print('reference', time.perf_counter(), flush=True)

ref = cv2.resize((col * 255).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC).clip(0, 255)

# ---------- strokes ----------
can = np.full((H, W, 3), (62, 44, 30), np.float32); hgt = np.zeros((H, W), np.float32)
lum = ref.mean(-1)
edge = cv2.resize((ids + 1.0 * hit).astype(np.float32), (W, H), interpolation=cv2.INTER_NEAREST)
for size, thr in ((64, 0), (34, 5), (17, 8), (9, 11), (5, 17)):
    tg = gf(ref, (size * .28, size * .28, 0)); sl = gf(lum, size * .5 + 2)
    gy, gx = np.gradient(sl); ang = np.arctan2(gy, gx) + np.pi / 2
    weak = np.hypot(gx, gy) < .12
    ang = np.where(weak, .6 + .7 * np.sin(np.arange(W) / 210.)[None] + .5 * np.cos(np.arange(H) / 170.)[:, None], ang)
    print('layer', size, time.perf_counter(), flush=True)
    err = np.abs(gf(can, (size * .3, size * .3, 0)) - tg).mean(-1)
    st = size * .55; yy, xx = np.mgrid[0:H:st, 0:W:st]; pts = np.stack([xx.ravel(), yy.ravel()], -1) + rng.uniform(-st / 2, st / 2, (xx.size, 2)); rng.shuffle(pts)
    for x, y in pts:
        xi, yi = int(np.clip(x, 0, W - 1)), int(np.clip(y, 0, H - 1))
        if err[yi, xi] < thr: continue
        c = tg[yi, xi] + rng.normal(0, 4.5, 3) * .5 + rng.normal(0, 4.5)
        L = size * rng.uniform(1.5, 3.4); n = max(3, int(size / 2.4)); a = ang[yi, xi]; path = []
        px, py = x - np.cos(a) * L / 2, y - np.sin(a) * L / 2; c0 = tg[yi, xi]
        for k in range(7):
            qx, qy = int(np.clip(px, 0, W - 1)), int(np.clip(py, 0, H - 1))
            if size < 40 and np.abs(tg[qy, qx] - c0).mean() > 26:
                if len(path) > 1: break
                path = []
            else: path.append((px, py))
            a2 = ang[qy, qx]; a2 = a2 + np.pi * np.round((a - a2) / np.pi); a = a * .4 + a2 * .6
            px += np.cos(a) * L / 6; py += np.sin(a) * L / 6
        if len(path) < 2: continue
        path = np.array(path); dx, dy = path[-1] - path[0]; m = np.hypot(dx, dy) + 1e-6; nx, ny = -dy / m, dx / m
        load = .35 + .65 * (max(0, c.mean()) / 255)**1.1
        for b in range(n):
            o = (b / (n - 1) - .5) * size * .92; pp = ((path + [nx * o, ny * o]) * 8).astype(np.int32).reshape(-1, 1, 2)
            cc = np.clip(c + rng.normal(0, 5.5), 0, 255); ridge = load * (.5 + .5 * rng.random()) + (.45 * load if b in (0, n - 1) else 0)
            th = max(1, int(size / n) + 1)
            cv2.polylines(can, [pp], False, cc.tolist(), th, cv2.LINE_AA, 3); cv2.polylines(hgt, [pp], False, float(ridge), th, cv2.LINE_AA, 3)
can = can * .9 + gf(ref, (1.2, 1.2, 0)) * .1
hgt = gf(hgt, .8)
weave = .5 + .25 * np.sin(np.arange(W) * 2 * np.pi / 5.2)[None] + .25 * np.sin(np.arange(H) * 2 * np.pi / 5.2)[:, None]

# ---------- cracks ----------
def warp(sig, amp):
    f = [gf(rng.normal(size=(H, W)), sig) for _ in range(2)]; return [g / g.std() * amp for g in f]
Yp, Xp = np.mgrid[0:H, 0:W].astype(np.float32)
def net(cell, wamp, aniso=1.):
    a, b = warp(9, wamp); n = int(W * H / cell**2); s = np.stack([rng.uniform(-60, W + 60, n), rng.uniform(-60, H + 60, n)], -1) * [aniso, 1]
    d, _ = cKDTree(s).query(np.stack([(Xp + a).ravel() * aniso, (Yp + b).ravel()], -1), k=2, workers=-1); return (d[:, 1] - d[:, 0]).reshape(H, W)
big, small = net(62, 5.5, .8), net(25, 2.6)
dens = gf(rng.normal(size=(H, W)), 120); dens = (dens - dens.min()) / np.ptp(dens)
dens = np.clip(dens * .9 + .75 * np.exp(-(((Xp - 330) / 260)**2 + ((Yp - 250) / 210)**2)), 0, 1)
wl = np.clip(.8 + .5 * gf(rng.normal(size=(H, W)), 14) / .02 * .35, .25, 1.5)
cr = np.clip(1 - big / (1.3 + 1.5 * dens) / wl, 0, 1) * np.clip(dens * 1.8, .3, 1) + np.clip(1 - small / 1.5, 0, 1) * np.clip((dens - .5) * 2.6, 0, 1) * .8
bx = 800 + 7 * np.sin(Yp / 90) + gf(rng.normal(size=(H, W)), 22) * 260
cr = np.clip(np.maximum(cr, np.clip(1 - np.abs(Xp - bx) / 1.7, 0, 1) * .8 * (gf(rng.normal(size=(H, W)), 30) > -.004)), 0, 1)
cr = gf(cr, .55)
cup = np.exp(-big / 7.) * np.clip(dens * 1.4 - .15, 0, 1)
height = np.clip(.18 + hgt * .42 + weave * .05 * (1 - np.clip(hgt, 0, 1)) + cup * .34 - cr * .55, 0, 1)

# ---------- condition masks: R = old retouching, G = new loss ----------
def blob(cx, cy, rx, ry, rough=.35, sig=16):
    q = gf(rng.normal(size=(H, W)), sig); q /= q.std(); return np.clip((1 - np.hypot((Xp - cx) / rx, (Yp - cy) / ry) + q * rough) * 7, 0, 1)
ret = np.maximum.reduce([blob(560, 620, 70, 95), blob(1330, 330, 120, 60, .3, 22), blob(250, 1010, 60, 34), blob(1010, 180, 46, 60)])
edges = np.clip((big - 1) / 2, 0, 1)
new = np.maximum(blob(1235, 1010, 46, 34, .55, 8), blob(1300, 1052, 15, 12, .5, 6)); new = np.clip(new * (.3 + edges), 0, 1)
scr = np.clip(1 - np.abs(Yp - (118 + (Xp - 600) * .22 + 2 * np.sin(Xp / 40))) / 2.2, 0, 1) * ((Xp > 600) & (Xp < 850)) * (gf(rng.normal(size=(H, W)), 6) > -.02)
save = lambda n, a, q: cv2.imwrite(f'art/{n}.webp', np.clip(a, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
save('color', can[..., ::-1], 88); save('height', height * 255, 90); save('cracks', cr * 255, 84)
save('retouch', ret * 255, 60); save('loss', gf(np.maximum(new, scr * .75), .7) * 255, 84)

