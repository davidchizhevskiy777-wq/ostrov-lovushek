# Лица, бороды, одежда и доспехи. Всё считается от тела, поэтому подходит и гному, и орку.
import numpy as np
from body import *
from atlas import hair_uv, brow_uv, card_uv
R3 = lambda s: np.random.default_rng(s)
class Folk(Man):
    # ---------- лицо ----------
    LID = {'*eyes/eye-height1-decr': .5, '*eyes/eye-height2-decr': .62, '*eyes/eye-height3-decr': .5}
    def marks(s):
        if hasattr(s, 'cy'): return
        P = s.P; s.cy = P[747, 1]; s.ey = s.D.joint(P, 'eye.L____head')[1]; s.h = s.ey - s.cy; s.hc = s.j('Head') + np.array([0, .4 * s.h, .035 * s.k]); s.headsel = np.zeros(len(P), bool); s.headsel[:13380] = np.isin(s.D.reg[:13380], (0, 1)); s.torsel = np.zeros(len(P), bool); s.torsel[:13380] = np.isin(s.D.reg[:13380], (1, 2, 3)); s.u = np.abs(P[:, 0]) / s.h; s.v = (P[:, 1] - s.cy) / s.h; T = tris(s.D.F)[0]; s.HT = T[s.headsel[T].all(1)]; ear = (s.u > .665) & (s.v > .6) & (s.v < 1.25); s.HTn = s.HT[~ear[s.HT].any(1)]
    dim = None
    def shadeface(s, V): # под шлемом и капюшоном темнее
        if s.dim is None: return 1.
        s.marks(); v = (V[:, 1] - s.cy) / s.h; f = np.clip((V[:, 2] - s.hc[2]) / (.075 * s.k), 0, 1); return np.where(v > -.4, 1 - s.dim * np.clip(.35 + .65 * np.clip(v - .55, 0, 1) + .8 * (1 - f), 0, 1), 1.)
    def face(s, eye='eye', brow=0, browcol='hair', neck=True, feet=False, fine=False, arms=False, chest=False, low=True, hide=0):
        s.marks(); D = s.D; f = D.reg[D.F].min(1); keep = [0, 1] + ([9, 8] if feet else []) + ([4, 5] if arms else []) + ([2, 3] if chest else []) + ([6] if fine else []); m = np.isin(f, keep)
        if not chest: m |= (f == 2) & (s.P[D.F][:, :, 1].min(1) > s.j('Neck')[1] - .075 * s.k) & (np.abs(s.P[D.F][:, :, 0]).max(1) < .13 * s.k) # вырез у шеи
        P = s.P; C = P[D.F].mean(1); C0 = D.P0[D.F].mean(1); inner = (np.abs(C0[:, 0]) < .3) & (C0[:, 2] < 1.33) & (C0[:, 2] > -.1) & (C0[:, 1] > 6.35) & (C0[:, 1] < 7.0); m &= ~inner # рот и нос изнутри не видны
        if hide: v = (C[:, 1] - s.cy) / s.h; m &= ~((f == 0) & ((C[:, 2] < s.hc[2] + .03 * s.k) | (v > hide)))
        s.skin(m)
        if not fine and low: s.lowhands()
        P = s.P
        for i, S in enumerate(SIDES): # глаз: полушарие с выпуклым зрачком
            V, q, t, uv, sz, R, w, m_ = D.proxy('eyes_high-poly', P); side = V[:, 0] > 0 if S == 'L' else V[:, 0] < 0; c = (V[side].max(0) + V[side].min(0)) / 2; r = (V[side].max(0) - V[side].min(0))[1] / 2; f_ = D.joint(P, f'eye.{S}____tail') - D.joint(P, f'eye.{S}____head'); f_ /= np.linalg.norm(f_); f_ = f_ * [1, 1, 1] + [0, -.03, 0]; f_ /= np.linalg.norm(f_); x = np.cross([0, 1, 0], f_); x /= np.linalg.norm(x); y = np.cross(f_, x); G, uvs = [], []
            for a in np.linspace(0, 1.5, 9):
                for b in np.linspace(0, 2 * np.pi, 15): bul = 1 + .05 * max(0, 1 - (a / .5) ** 2); G.append(c + r * bul * (f_ * np.cos(a) + (x * np.cos(b) + y * np.sin(b)) * np.sin(a))); uvs.append([.5 + .5 * np.cos(b) * a / 1.5, .5 + .5 * np.sin(b) * a / 1.5])
            G = np.array(G); Q = np.array([[i_ * 15 + j, i_ * 15 + j + 1, i_ * 15 + 16 + j, i_ * 15 + 15 + j] for i_ in range(8) for j in range(14)]); s.add(G, Q[:, ::-1], 'Head', 'eye', eye, np.full(len(G), .9), np.array(uvs), (G - c) / r)
        if brow is not None: s.proxy('eyebrows_' + ['eyebrow001', 'eyebrow006', 'eyebrow010', 'eyebrow012'][brow], 'hair', browcol, push=.0012, uvf=lambda uv: brow_uv(uv) - [0, brow * .125], ao=0)
        return s
    def onhead(s, a, y, far=.3): # точка поверхности головы в направлении a на высоте y
        a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); O = np.stack([np.zeros(a.size), y.ravel(), np.full(a.size, s.hc[2])], 1); Dn = np.stack([np.sin(a.ravel()), np.zeros(a.size), np.cos(a.ravel())], 1); return s.cast(O, Dn, None, s.P, s.HTn).reshape(a.shape)
    def cards(s, root, dirs, L, wid, W, col, kind=0, seg=4, curl=0., grav=.0, nrm=None, seed=1, shade=.75, spread=.0, lift=0.):
        """пучки волос: root точки, dirs направление роста, L длина, wid ширина"""
        r = R3(seed); n = len(root); L = np.broadcast_to(np.asarray(L, float), (n,)) * s.k; wid = np.broadcast_to(np.asarray(wid, float), (n,)) * s.k; kinds = np.broadcast_to(np.asarray(kind), (n,)); V, UV, N, WW, AO, Q = [], [], [], [], [], []; nrm = dirs if nrm is None else nrm
        for i in range(n):
            p = root[i].copy(); d = dirs[i] / np.linalg.norm(dirs[i]); nn = nrm[i] / np.linalg.norm(nrm[i]); x = np.cross(d, nn); x = x / max(np.linalg.norm(x), 1e-6); tw = r.uniform(-.5, .5); x = x * np.cos(tw) + nn * np.sin(tw); ph = r.uniform(0, 6.3); b0 = len(V) * 1; sh = r.uniform(.78, 1.05); d = d + x * r.normal(0, spread)
            for j in range(seg + 1):
                t = j / seg; w = wid[i] * (.75 + .5 * t - .65 * t * t) * .5; c = np.sin(ph + t * curl) * wid[i] * .7 * (1 if curl else 0); q = p + x * c + nn * (np.cos(ph + t * curl) * wid[i] * .5 * (1 if curl else 0)); V += [q - x * w, q + x * w]; UV += [card_uv(int(kinds[i]), 0., t), card_uv(int(kinds[i]), 1., t)]; m = nn * .8 + np.array([0, .25, 0]); m = m / np.linalg.norm(m); N += [m - x * .45, m + x * .45]; AO += [(shade + (1 - shade) * t) * sh * .82] * 2; WW += [W[i]] * 2
                if j: k = b0 + j * 2; Q.append([k - 2, k - 1, k + 1, k])
                d = d + np.array([0, -grav, 0]) * (1 / seg) + nn * lift / seg; d /= np.linalg.norm(d); p = p + d * L[i] / seg
        N = np.array(N); N /= np.linalg.norm(N, axis=1, keepdims=True); return s.add(np.array(V), np.array(Q), np.array(WW), 'hair', col, np.array(AO), np.array(UV), N)
    def scatter(s, sel, n, seed=1, P=None): # случайные точки на выбранной части головы
        T = s.HT[sel[s.HT].all(1)]; P = s.P; A = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); r = R3(seed); t = T[r.choice(len(T), n, p=A / A.sum())]; u, v = r.random(n), r.random(n); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; w = np.stack([1 - u - v, u, v], 1)[..., None]; N = (s.N[t] * w).sum(1); return (P[t] * w).sum(1), N / np.linalg.norm(N, axis=1, keepdims=True), (s.W[t] * w).sum(1)
    def beardmask(s, side=1.02):
        s.marks(); u, v = s.u, s.v; top = np.interp(u, [0, .12, .24, .36, .5, .6, .68], [.33, .36, .5, .56, .68, .86, side]); m = s.headsel & (v < top) & (v > -.3) & (s.P[:, 2] > s.hc[2] + (.012 if side > .8 else .03) * s.k) & (s.N[:, 1] < .75); m &= ~((v > .37) & (v < .7) & (u < .2)); m &= ~((v < -.02) & (s.P[:, 2] < s.hc[2] + .03 * s.k)); return m
    def beard(s, L=.05, col='beard', n=330, side=1.02, curl=0., kinds=(0, 1), must=True, seed=3, grav=.8, wid=.016, base=True):
        """короткая и средняя борода: слой у кожи и пучки"""
        m = s.beardmask(side)
        if base: s.shell(m, lambda P: .0025 + .10 * min(L, .06) * np.clip((.5 - s.v[:13380]) * 1.6, 0, 1), 'hair', col, it=2, hem=0)
        p, N, W = s.scatter(m, n, seed); v = (p[:, 1] - s.cy) / s.h; l = L * np.interp(v, [-.3, 0, .5, 1], [.8, 1., .55, .22]) * R3(seed + 1).uniform(.75, 1.2, n); d = N * .55 + np.array([0, -.8, .1]); k = R3(seed + 2).choice(kinds, n); s.cards(p + N * .001 * s.k, d, l, wid, W, col, k, seg=3, curl=curl, grav=grav, nrm=N, seed=seed, shade=.6, spread=.2)
        if must: s.moustache(min(L * 1.1, .05), col, seed + 5, curl)
        return s
    def moustache(s, L=.045, col='beard', seed=8, curl=0., n=60, droop=.8, thick=.011):
        s.marks(); m = s.headsel & (s.v > .53) & (s.v < .625) & (s.u < .27) & (s.P[:, 2] > s.hc[2] + .05 * s.k) & (s.N[:, 1] < .55); p, N, W = s.scatter(m, n, seed); sx = np.sign(p[:, 0] + R3(seed).normal(0, .001, n)); out = np.clip(np.abs(p[:, 0]) / (.2 * s.h), .15, 1); d = np.stack([sx * (.75 + .3 * out), -droop * (.35 + .75 * out), .45 * np.ones(n)], 1); return s.cards(p + N * .002 * s.k, d, L * R3(seed + 1).uniform(.7, 1.15, n), thick, W, col, R3(seed).choice([0, 1, 4], n), seg=4, grav=droop * .8, nrm=N * .6 + [0, .2, .6], curl=curl, seed=seed, shade=.75)
    def bigbeard(s, L=.3, col='beard', wide=1.7, point=.5, thick=.035, seed=4, cards=260, curl=0., wave=.5, kinds=(0, 3, 1), must=.09, split=0):
        """длинная борода: объём, который лежит на груди, и пряди поверх"""
        s.marks(); m = 23; n = 15; an = np.linspace(-wide, wide, m); t = np.linspace(0, 1, n) ** .9; ax = np.abs(an); top = np.interp(ax, [0, .3, .55, .9, 1.3, 1.8], [.33, .37, .5, .6, .86, 1.0]); tip = np.interp(ax / wide, [0, .25, .5, .8, 1], [1, .93, .7, .34, .1]) ** (1 / max(.2, point * 2)); Y = np.zeros((n, m)); R = np.zeros((n, m)); ytop = s.cy + top * s.h; ybot = s.cy - L * s.k * tip - .012 * s.k
        if split: ybot += L * s.k * .16 * np.exp(-(an / .12) ** 2)
        for i in range(n): Y[i] = ytop + (ybot - ytop) * t[i]
        A = np.broadcast_to(an, (n, m)); rf = s.onhead(A, np.maximum(Y, s.cy + .02 * s.h)); rf = np.where(np.isnan(rf), .06 * s.k, rf); T = tris(s.D.F)[0]; T = T[s.torsel[T].all(1)]; O = np.stack([np.zeros(n * m), Y.ravel(), np.full(n * m, s.hc[2])], 1); Dn = np.stack([np.sin(A.ravel()), np.zeros(n * m), np.cos(A.ravel())], 1); rt = s.cast(O, Dn, None, s.P, T).reshape(n, m); rt = np.where(np.isnan(rt), 0, rt); below = np.clip((s.cy - Y) / (L * s.k), 0, 1); th = thick * s.k * np.minimum(1, t[:, None] * 5) * (.55 + .45 * np.cos(an / wide * 1.5)) * (1 - .55 * below); R = np.maximum(rf * (1 - .18 * below) + th, (rt + .035 * s.k) * (Y < s.cy + .1 * s.h)); 
        for _ in range(3): Q = np.pad(R, 1, mode='edge'); R = np.maximum((Q[:-2, 1:-1] + Q[2:, 1:-1] + Q[1:-1, :-2] + Q[1:-1, 2:]) / 4 * .6 + R * .4, rf + .001 * s.k)
        R[0] = rf[0] + .0005 * s.k; rr = R3(seed); w1 = wave * .004 * s.k; R = R + w1 * np.sin(an * 21 + 1.3 * np.sin(t[:, None] * 7)) * np.minimum(1, t[:, None] * 4); G = np.stack([np.sin(A) * R, Y, s.hc[2] + np.cos(A) * R], -1); shr = 1 - .45 * below ** 1.5 * (.4 + point); G[..., 0] *= shr
        jaw, hd = ID['Jaw'], ID['Head']; W = np.zeros((n, m, NB)); up = np.clip((Y - s.cy) / s.h / .6, 0, 1); W[..., hd] = .25 + .7 * up; W[..., jaw] = (.75 - .7 * up) * (1 - below * .4); W[..., ID['Chest']] = below * .3; W /= W.sum(-1, keepdims=True); ao = .55 + .45 * np.minimum(1, t[:, None] * 2) + .12 * np.sin(an * 21 + 1.3 * np.sin(t[:, None] * 7)); s.grid(G, W.reshape(-1, NB), 'hair', col, thick=.02, ao=ao, closed=False)
        i = rr.integers(1, n - 3, cards); j = rr.integers(1, m - 1, cards); f = rr.random((cards, 2)); g = lambda a, b: G[a, b]; p = g(i, j) * (1 - f[:, :1]) + g(i + 1, j) * f[:, :1]; p = p + (g(i, np.minimum(j + 1, m - 1)) - g(i, j)) * f[:, 1:]; d = G[np.minimum(i + 3, n - 1), j] - g(i, j); N = np.stack([np.sin(an[j]), np.full(cards, .1), np.cos(an[j])], 1); left = np.linalg.norm(G[n - 1, j] - p, axis=1) / s.k; l = np.minimum(left + .03 + .03 * rr.random(cards), .06 + rr.random(cards) * .1); s.cards(p + N * .003 * s.k, d + N * .02 * s.k, l, .02, W[i, j], col, rr.choice(kinds, cards), seg=5, curl=curl, grav=.25, nrm=N, seed=seed + 1, shade=.8, spread=.12)
        e = np.arange(m); e = np.concatenate([e] * 4); p = G[n - 2, e]; N = np.stack([np.sin(an[e]), np.zeros(len(e)), np.cos(an[e])], 1); s.cards(p, np.stack([-p[:, 0] * 1.5, np.full(len(e), -1.), N[:, 2] * .1], 1), .05 + .05 * rr.random(len(e)), .022, W[n - 2, e], col, rr.choice(kinds, len(e)), seg=4, curl=curl, nrm=N, seed=seed + 2, shade=.8)
        if must: s.moustache(must, col, seed + 7, curl, 80, 1.15, .011)
        s.bG = G; return s
    def braid(s, p0, p1, r=.016, col='beard', W='Jaw', bulge=(0, 0, .02), ring=None, turns=None):
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float); L = np.linalg.norm(p1 - p0); n = max(5, int(L / (r * s.k * 1.5))); t = np.linspace(0, 1, n * 4 + 1); pts = p0 + (p1 - p0) * t[:, None] + np.asarray(bulge) * s.k * np.sin(t * np.pi)[:, None]; rad = r * (1 - .45 * t) * (.72 + .28 * np.abs(np.sin(t * n * np.pi))); s.tube(pts, rad, W if isinstance(W, dict) else {W: 1}, 'hair', col, m=8, flat=.75, ao=None)
        if ring: q = p0 + (p1 - p0) * .84; s.tube([q, q + (p1 - p0) * .09], r * .85, W if isinstance(W, dict) else {W: 1}, ring, ring, m=10)
        return s
    def hair(s, f, col='hair', **k):
        name = 'hair_' + f; uvf = None if f == 'culturalibre_hair_05' else hair_uv(name); s.proxy(name, 'hair', col, uvf=uvf, ao=.6, **k); return s
    def fluff(s, col='hair', n=260, L=.05, curl=0., wid=.018, kinds=(0, 1), lift=.35, seed=31, sel=None, down=.7): # пряди поверх причёски
        p0 = [p for p in s.parts if p['k'] == 1 and p['col'] == col and len(p['V']) > 300][-1]; V, T = p0['V'], p0['T']; s.marks(); c = V[T].mean(1); A = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); A = A * ((c - s.hc) * p0['N'][T].mean(1)).sum(1).clip(0, 1e9) ** .0 * (((c - s.hc) * p0['N'][T].mean(1)).sum(1) > 0)
        if sel is not None: A = A * sel(c)
        r = R3(seed); t = T[r.choice(len(T), n, p=A / A.sum())]; w = r.dirichlet([1, 1, 1], n)[..., None]; p = (V[t] * w).sum(1); N = (p0['N'][t] * w).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True); W = (p0['W'][t] * w).sum(1); d = np.array([0, -down, 0]) + (p - s.hc) * [1, 0, 1] * 3 + r.normal(0, .35, (n, 3)); d -= N * (d * N).sum(1, keepdims=True) * .9; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); return s.cards(p - N * .003 * s.k, d + N * lift, L * r.uniform(.7, 1.25, n), wid, W, col, r.choice(kinds, n), seg=4, curl=curl, grav=.6, nrm=N, seed=seed, shade=.7, spread=.15)
    def fringe(s, col='hair', L=.028, n=420, top=1.18, seed=21, curl=0., wid=.014, kinds=(0, 1), front=False): # волосы вокруг лысины
        s.marks(); z = s.P[:, 2] - s.hc[2]; m = s.headsel & (s.v < top) & (s.v > .42) & (z < np.where(s.v > .95, .012, -.012) * s.k) & ~((s.u > .70) & (s.v < 1.25) & (z > -.03 * s.k)); p, N, W = s.scatter(m, n, seed); return s.cards(p + N * .001 * s.k, N * .45 + [0, -1., 0], L * R3(seed).uniform(.7, 1.2, n), wid, W, col, R3(seed).choice(kinds, n), seg=4, grav=.6, nrm=N, curl=curl, seed=seed, shade=.6)
    # ---------- одежда ----------
    def yy(s, a, b=None, f=0.): return s.j(a)[1] + ((s.j(b)[1] - s.j(a)[1]) * f if b else f * s.k)
    def torso_cut(s, V, d=.0): return abs(s.j('UpperArmL')[0]) + d * s.k - np.abs(V[:, 0]) + .12 * (V[:, 1] - s.yy('UpperArmL'))
    def sleeve(s, V, seg, t): # оставить рукав до доли t плеча ('UpperArm') или предплечья ('LowerArm')
        f = np.full(len(V), -9.)
        for S in SIDES:
            a, b = s.j(seg + S), s.j(('LowerArm' if seg == 'UpperArm' else 'Wrist') + S); L = np.linalg.norm(b - a); q = t * L - (V - a) @ (b - a) / L; f = np.maximum(f, np.where((V[:, 0] > 0) == (S == 'L'), q, -9))
        return np.maximum(f, s.torso_cut(V, .0))
    def shin(s, t): return s.yy('LowerLegL', 'FootL', t)
    def trousers(s, col='legs', kind='linen', to=.8, w=0.):
        y0 = s.shin(to); top = s.yy('Hips') + .09 * s.k; return s.proxy('outfit_male_worksuit01', kind, col, sel=lambda V: np.abs(V[:, 0]) < .40 * s.k, cut=lambda V: np.minimum(top - V[:, 1], V[:, 1] - y0), hem=.006, w=w)
    def tights(s, col='legs', kind='linen', to=1., d=.004, w=0.):
        y0 = s.shin(to); top = s.yy('Hips') + .09 * s.k; return s.shell(s.dom('Body', 'Hips', 'UpperLeg', 'LowerLeg', 'Foot', 'Abdomen'), d, kind, col, it=10, w=w, cut=lambda P: np.minimum(top - P[:, 1], P[:, 1] - y0))
    def shirt(s, col='shirt', kind='linen', w=0., low=None, push=0., arm=None):
        low = s.yy('UpperLegL') + .02 * s.k if low is None else low; return s.proxy('outfit_male_casualsuit03', kind, col, cut=lambda V: np.minimum(V[:, 1] - low, 9. if arm is None else s.sleeve(V, *arm)), push=push, w=w, hem=.005)
    def tunic(s, col='tunic', kind='wool', push=.006, sleeves=True, hem=0., w=0., flare=0., arm=None, low=None, open_=0., col2=None, over=.005):
        hy = s.yy('Hips'); yn = s.yy('Neck'); yc = s.yy('Chest')
        def mv(V):
            V = V.copy(); f = np.clip((hy - V[:, 1]) / (.45 * s.k), 0, 1.4); a = np.arctan2(V[:, 0], V[:, 2]); g = 1 + f * (flare + .055 * np.sin(a * 9 + 1.7 * np.sin(a * 2)) + .03 * np.sin(a * 17 + 2)); V[:, 0] *= g; V[:, 2] = s.j('Hips')[2] + (V[:, 2] - s.j('Hips')[2]) * g; V[:, 1] = np.where(V[:, 1] < hy, hy + (V[:, 1] - hy) * (1 + hem), V[:, 1]); return V
        def ct(V):
            f = np.full(len(V), 9.)
            if not sleeves: f = np.minimum(f, s.torso_cut(V, .012))
            if arm: f = np.minimum(f, s.sleeve(V, *arm))
            if low is not None: f = np.minimum(f, V[:, 1] - low)
            if open_: f = np.minimum(f, np.where(V[:, 2] > s.j('Hips')[2], np.abs(V[:, 0]) - open_ * s.k * (.35 + 1.9 * np.clip((V[:, 1] - hy) / (yn - hy), 0, 1) ** 2), 9))
            return f
        if not col2: return s.proxy('outfit_wdg_mycenaean_tunic', kind, col, push=push, move=mv, w=w, cut=ct, hem=.007, over=over, sleeveless=not sleeves)
        for c, sg in ((col, 1), (col2, -1)): s.proxy('outfit_wdg_mycenaean_tunic', kind, c, push=push, move=mv, w=w, cut=lambda V: np.minimum(ct(V), V[:, 0] * sg), hem=.007, over=over, sleeveless=not sleeves)
        return s
    def around(s, ys, an, c=None, lim=.36, only=None): # радиус одежды вокруг тела на высотах ys
        c = s.j('Hips')[2] if c is None else c; pp = [p for p in s.parts if p['k'] >= 10 and (only is None or p['col'] in only)]; b = np.cumsum([0] + [len(p['V']) for p in pp]); V = np.concatenate([p['V'] for p in pp]); T = np.concatenate([p['T'] + q for p, q in zip(pp, b)]); T = T[(np.abs(V[T][:, :, 0]) < lim * s.k).all(1)]; ys, an = np.asarray(ys, float), np.asarray(an, float); n, m = len(ys), len(an); O = np.stack([np.zeros(n * m), np.repeat(ys, m), np.full(n * m, c)], 1); Dn = np.tile(np.stack([np.sin(an), np.zeros(m), np.cos(an)], 1), (n, 1)); R = s.cast(O, Dn, None, V, T).reshape(n, m)
        for i in range(n): g = np.isnan(R[i]); R[i][g] = np.interp(an[g], an[~g], R[i][~g]) if (~g).any() else .15 * s.k
        return R
    def panel(s, col, kind='linen', top=None, low=None, a=1.0, a1=None, off=.012, back=False, w=0., stripe=None, n=16, m=17, wt=None):
        """полотнище спереди или сзади: фартук, накидка с гербом"""
        top = s.yy('Neck', None, -.1) if top is None else top; low = s.shin(.05) if low is None else low; ys = np.linspace(top, low, n); a1 = a if a1 is None else a1; hy = s.yy('UpperLegL'); G = np.zeros((n, m, 3)); u = np.linspace(-1, 1, m); c = s.j('Hips')[2]; base = np.linspace(-1.35, 1.35, 25) + (np.pi if back else 0); R = s.around(np.maximum(ys, hy + .01), base, c)
        for i in range(n):
            if ys[i] < hy: R[i] = np.maximum(R[i], R[i - 1] + .004 * s.k)
        for _ in range(3): Q = np.pad(R, 1, mode='edge'); R = np.maximum(R, (Q[:-2, 1:-1] + Q[2:, 1:-1] + Q[1:-1, :-2] + Q[1:-1, 2:]) / 4)
        for i in range(n): f = i / (n - 1); an = u * (a + (a1 - a) * f) + (np.pi if back else 0); r = np.interp(an, base, R[i]) + (off + .010 * f * np.sin(u * 7 + 1) * f) * s.k; G[i] = np.stack([np.sin(an) * r, np.full(m, ys[i]), c + np.cos(an) * r], 1)
        W = np.zeros((n, m, NB)); y = ys[:, None]; up = np.clip((y - s.yy('Hips')) / (s.yy('Chest') - s.yy('Hips')), 0, 1); lo = np.clip((hy + .05 * s.k - y) / (.25 * s.k), 0, 1) * .75; W[..., ID['Chest']] = up; W[..., ID['Hips']] = (1 - up) * (1 - lo); W[..., ID['UpperLegL']] = (1 - up) * lo * np.clip(G[..., 0] / (.12 * s.k) + .5, 0, 1); W[..., ID['UpperLegR']] = (1 - up) * lo * (1 - np.clip(G[..., 0] / (.12 * s.k) + .5, 0, 1)); W = W.reshape(-1, NB)
        if not stripe: return s.grid(G, W, kind, col, thick=.006, w=w, closed=False)
        q = m // 2; k = max(1, m // 10); lohi = [(0, q - k, col), (q - k, q + k, stripe), (q + k, m - 1, col)]
        for a_, b_, c_ in lohi: s.grid(G[:, a_:b_ + 1], W.reshape(n, m, NB)[:, a_:b_ + 1].reshape(-1, NB), kind, c_, thick=.006, w=w, closed=False)
        return s
    def robe(s, col='robe', kind='wool', push=.004, w=0., lift=0., sash=True):
        def mv(V): V = V.copy(); V[:, 1] = np.maximum(V[:, 1], .025 * s.k) + lift; return V
        return s.proxy('outfit_mindfront_kimono', kind, col, push=push, move=mv, w=w)
    def boots(s, col='boots', top=.55, kind='leather', cuff=True, w=.2, sole='sole'):
        """сапоги: ботинок и голенище; top доля голени"""
        s.proxy('shoes_shoes02', kind, col, push=.002, w=w)
        for S in SIDES:
            a, b = s.j('LowerLeg' + S), s.j('Foot' + S); t0 = 1 - top; ts = np.linspace(t0, 1.0, 9); sel = s.dom('LowerLeg' + S, 'Foot' + S); fl = lambda t, an: .009 + .008 * np.clip((t0 + .14 - t) / .14, 0, 1) + .0025 * np.sin(an * 5 + t * 26); W = {'LowerLeg' + S: 1}; G = s.rings(a, b, (0, 0, 1), sel, ts, 20, fl, 2); WW = np.zeros((9, 21, NB)); k = np.clip((ts - .9) / .1, 0, 1)[:, None] * .5; WW[..., ID['LowerLeg' + S]] = 1 - k; WW[..., ID['Foot' + S]] = k; s.grid(G, WW.reshape(-1, NB), kind, col, thick=.006, w=w)
            if cuff: s.grid(s.rings(a, b, (0, 0, 1), sel, [t0 - .02, t0 + .03, t0 + .13], 20, lambda t, an: .017 + .006 * (t < t0), 2), W, kind, col, thick=.006, w=w)
        return s
    def waist(s, y=None, wid=.045, off=.014, col='belt', kind='leather', buckle='gold', over=None, tail=True, w=.3):
        """пояс поверх того, что уже надето"""
        y = s.yy('Hips') + .055 * s.k if y is None else y; an = np.linspace(-np.pi, np.pi, 37); c = np.array([0, y, s.j('Hips')[2]]); R = s.around([y - wid * .5 * s.k, y, y + wid * .5 * s.k], an, c[2], lim=.30).max(0); R[-1] = R[0] = max(R[0], R[-1])
        for _ in range(3): q = np.concatenate([R[-2:-1], R, R[1:2]]); R = np.maximum(R, (q[:-2] + q[2:]) / 2 * .5 + R * .5)
        G = np.stack([np.stack([np.sin(an) * (R + o * s.k), np.full(37, y + h * wid * s.k), c[2] + np.cos(an) * (R + o * s.k)], 1) for h, o in ((-.5, off * .2), (-.5, off), (.5, off), (.5, off * .2))]); W = {'Hips': .6, 'Abdomen': .4}; s.grid(G, W, kind, col, thick=0, w=w); zf = c[2] + R[18] + off * s.k; s.wz = zf; s.wy = y; s.wR = (an, R, c)
        if buckle:
            b = wid * .62
            for dx, dy, hx, hy in ((0, b, b * 1.1, .005), (0, -b, b * 1.1, .005), (b * 1.05, 0, .005, b), (-b * 1.05, 0, .005, b), (.3 * b, 0, b * .75, .0035)): s.box([dx * s.k, y + dy * s.k, zf + .003 * s.k], [[hx, 0, 0], [0, hy, 0], [0, 0, .005]], W, buckle, buckle)
        if tail: x0 = -.05 * s.k; g = np.array([[[x0 + (i - .5) * wid * .8 * s.k - .012 * s.k * t * 4, y - t * .19 * s.k, zf + (.004 + .006 * np.sin(t * 3)) * s.k] for i in (0, .5, 1)] for t in np.linspace(0, 1, 6)]); s.grid(g, W, kind, col, thick=.004, w=w)
        return s
    def pouch(s, a=1.1, col='belt', w=.4, r=.045):
        an, R, c = s.wR; q = np.interp(a, an, R) + .03 * s.k; p = np.array([np.sin(a) * q, s.wy - .06 * s.k, c[2] + np.cos(a) * q]); s.dome(p, (np.sin(a), 0, np.cos(a)), (0, -1, 0), (r, r * 1.15, .035), {'Hips': .8, ('UpperLegL' if a > 0 else 'UpperLegR'): .2}, 'leather', col, a=1.75, n=6, m=12, w=w); return s
    def sleevecuff(s, col, kind='leather', t0=.62, t1=.97, off=.012, segs=16, flare=.006, w=.3):
        for S in SIDES: s.limb('LowerArm' + S, 'Wrist' + S, s.dom('LowerArm' + S), np.linspace(t0, t1, 5), segs, lambda t, a: off + flare * (t0 + .1 - t) / .1 * (t < t0 + .1), {'LowerArm' + S: 1}, kind, col, thick=.004, w=w)
        return s
    def cape(s, col='cape', kind='wool', L=.95, wide=1.0, fur=None, w=0., over=.03, open_=1.75, folds=7):
        """плащ за спиной: сетка от плеч вниз"""
        yt = s.yy('Neck') + .015 * s.k; n, m = 16, 25; an = np.linspace(-open_, open_, m); c = s.j('Chest'); T = tris(s.D.F)[0]; V = np.concatenate([p['V'] for p in s.parts]); G = np.zeros((n, m, 3)); hy = s.yy('Hips'); bk = lambda y: (lambda q: q.min() if len(q) else c[2] - .1 * s.k)(V[(np.abs(V[:, 1] - y) < .05 * s.k) & (np.abs(V[:, 0]) < .16 * s.k), 2]); zb = min(bk(y) for y in np.linspace(hy, s.yy('Chest') + .1 * s.k, 5)); sh = abs(s.j('UpperArmL')[0]) + .075 * s.k
        for i in range(n):
            t = i / (n - 1); y = yt - t * L * s.k
            for j, a in enumerate(an):
                f = np.sin(a); g = np.cos(a); w1 = (.085 * s.k + (sh - .085 * s.k) * min(1, t * 6.5) ** .7) * (1 + .22 * t * wide); fold = .034 * s.k * min(1, t * 3) * np.sin(a * folds + .8 * np.sin(a * 3)) * (.5 + t); z = c[2] - (.05 * s.k + (c[2] - zb + over * s.k - .05 * s.k) * min(1, t * 5) ** .8) * (g if g > 0 else g * .35) - .05 * s.k * t * g - fold; drop = .05 * s.k * abs(f) ** 1.5 * min(1, t * 6.5); G[i, j] = [f * w1, max(y - drop * (1 - t), .03 * s.k), z]
        W = np.zeros((n, m, NB)); t = np.linspace(0, 1, n)[:, None]; sx = np.sin(an)[None]; lo = np.clip((t - .42) / .5, 0, 1); W[..., ID['Chest']] = 1 - lo * .55; W[..., ID['Hips']] = lo * .35; W[..., ID['UpperLegL']] = lo * .2 * np.clip(sx * 1.2 + .5, 0, 1); W[..., ID['UpperLegR']] = lo * .2 * np.clip(-sx * 1.2 + .5, 0, 1); W /= W.sum(-1, keepdims=True); s.grid(G, W.reshape(-1, NB), kind, col, thick=.008, w=w, closed=False, flip=False, ao=.62 + .38 * np.clip(np.cos(an * folds + .8 * np.sin(an * 3)) * .5 + .5, 0, 1)[None] * np.minimum(1, t * 3) + .0); V2 = G - 0; s.capeG = G
        if fur: pts = [G[1, j] + [0, .012 * s.k, 0] for j in range(m)]; s.tube(pts, .042, 'Chest', 'fur', fur, m=10)
        return s
    def hood_down(s, col='cape', kind='wool'): # откинутый капюшон валиком на спине
        n = 15; a = np.linspace(-2.2, 2.2, n); y = s.yy('Neck') + .01 * s.k; pts = [[np.sin(x) * .115 * s.k, y - .03 * s.k * np.cos(x / 2.2 * 1.5) + .0, s.j('Neck')[2] - np.cos(x) * .105 * s.k + .0] for x in a]; return s.tube(pts, .02 + .028 * np.cos(a / 2.2 * 1.45), 'Chest', kind, col, m=10, flat=1.25)
    def hood(s, col='cape', kind='wool', off=.022):
        s.marks(); y0 = s.cy - .06 * s.k; y1 = s.P[:13380, 1].max(); G = s.rings([0, y0, s.hc[2] - .005 * s.k], [0, y1 + .02 * s.k, s.hc[2] - .03 * s.k], (0, 0, 1), s.headsel, np.linspace(0, 1.0, 13), 32, lambda t, a: off + .02 * np.clip(-np.cos(a), 0, 1) * (1 - t) + .03 * (1 - t) ** 3, 3, .02); G[-1] = G[-1].mean(0) + [0, .02 * s.k, -.01 * s.k]; an = np.linspace(-np.pi, np.pi, 33); t = np.linspace(0, 1, 13); op = lambda i, j: abs(an[j] + np.pi / 32) < .95 * np.interp(t[i], [0, .2, .55, .8, .86], [.9, 1, 1, .7, 0]); return s.grid(G, {'Head': .8, 'Neck': .2}, kind, col, thick=.012, drop=op)
    def mantle(s, col='cape', kind='wool', L=.2, off=.02, w=0., jag=0): # пелерина на плечи
        n, m = 8, 33; an = np.linspace(-np.pi, np.pi, m); G = np.zeros((n, m, 3)); c = s.j('Neck'); sh = abs(s.j('UpperArmL')[0]) + .06 * s.k; yt = c[1] + .02 * s.k; V = np.concatenate([p['V'] for p in s.parts if p['k'] >= 10] or [s.P[:13380]])
        for i in range(n):
            t = i / (n - 1); e = min(1, t * 1.5) ** .75
            for j, a in enumerate(an): x = np.sin(a) * (.075 * s.k + (sh - .075 * s.k) * e); z = np.cos(a) * (.075 * s.k + (.155 * s.k - .075 * s.k) * e) + off * s.k * np.cos(a); y = yt - t * L * s.k * (1 + (jag * .12 * (j % 2)) * (t > .9)) - (0 if t < .3 else 0) - .01 * s.k * np.cos(a) ** 2 * t; G[i, j] = [x, y, c[2] + z]
        r = np.hypot(G[..., 0], G[..., 2] - c[2]); aa = np.arctan2(G[..., 0], G[..., 2] - c[2]); va = np.arctan2(V[:, 0], V[:, 2] - c[2]); vr = np.hypot(V[:, 0], V[:, 2] - c[2])
        for i in range(n):
            q = (V[:, 1] > G[i, 0, 1] - .03 * s.k) & (V[:, 1] < G[i, 0, 1] + .03 * s.k) & (np.abs(V[:, 0]) < sh)
            for j in range(m):
                d = q & (np.abs((va - an[j] + np.pi) % (2 * np.pi) - np.pi) < .14)
                if d.any(): k = max(r[i, j], vr[d].max() + off * .8 * s.k); G[i, j, 0] = np.sin(an[j]) * k; G[i, j, 2] = c[2] + np.cos(an[j]) * k
        for _ in range(2): G[1:-1] = G[1:-1] * .5 + (G[:-2] + G[2:]) * .25; g = G[:, :-1]; G[:, :-1] = g * .5 + (np.roll(g, 1, 1) + np.roll(g, -1, 1)) * .25; G[:, -1] = G[:, 0]
        W = np.zeros((n, m, NB)); x = np.clip((np.abs(G[..., 0]) / sh - .55) / .5, 0, 1) * .55; W[..., ID['Chest']] = 1 - x; W[..., ID['ShoulderL']] = x * (G[..., 0] > 0); W[..., ID['ShoulderR']] = x * (G[..., 0] <= 0); return s.grid(G, W.reshape(-1, NB), kind, col, thick=.008, w=w)
    # ---------- доспехи ----------
    def mailshirt(s, col='mail', arms=.98, d=.01, skirt=True, neck=True, legs=False):
        t = s.dom('UpperArm', 'LowerArm', 'Shoulder', 'Chest', 'Torso', 'Abdomen', 'Hips', 'Body', 'Neck'); P = s.P; lim = np.ones(len(P), bool)
        for S in SIDES: a, b = s.j('LowerArm' + S), s.j('Wrist' + S); lim &= ~(((P - a) @ (b - a) / ((b - a) @ (b - a)) > arms) & s.dom('LowerArm' + S, 'Wrist' + S))
        lim &= P[:, 1] < s.yy('Neck') + (.055 if neck else .0) * s.k; lim &= P[:, 1] > s.yy('UpperLegL') - .02 * s.k; s.shell(t & lim & (~s.dom('Wrist')), d, 'mail', col, it=8)
        if skirt: hy = s.yy('Hips'); s.proxy('outfit_wdg_mycenaean_tunic', 'mail', col, push=.004, sel=lambda V: (V[:, 1] < hy + .05 * s.k) & (V[:, 1] > s.yy('LowerLegL') + .12 * s.k))
        return s
    def cuirass(s, col='steel', kind='steel', w=0., off=.022, ridge=.014, fauld=3, waist=.0):
        A, B = s.j('Hips') + [0, .045 * s.k, 0], s.j('Neck') + [0, .005 * s.k, -.01 * s.k]; ts = np.r_[np.linspace(-.02, .2, 3), np.linspace(.3, .97, 13)]
        def of(t, a): f = np.exp(-(a / .22) ** 2); return off + ridge * f * np.sin(np.clip(t, 0, 1) * np.pi) ** .6 + .02 * np.exp(-((t - .52) / .28) ** 2) * np.clip(np.cos(a), 0, 1) + .012 * np.clip((.04 - t) / .06, 0, 1)
        G = s.rings(A, B, (0, 0, 1), s.torsel & (np.abs(s.P[:, 0]) < abs(s.j('UpperArmL')[0]) - .012 * s.k), ts, 40, of, 5); W = np.zeros((len(ts), 41, NB)); f = np.clip((ts - .25) / .35, 0, 1)[:, None]; W[..., ID['Chest']] = f; W[..., ID['Torso']] = 1 - f; s.grid(G, W.reshape(-1, NB), kind, col, thick=.006, w=w); s.cuG = G
        for i in range(fauld): t0 = -.03 - i * .115; s.grid(s.rings(A, B, (0, 0, 1), s.dom('Body', 'Hips', 'UpperLeg', 'Abdomen'), [t0 + .035, t0 - .02, t0 - .11], 36, lambda t, a: off + .008 + .009 * i + .012 * (t0 + .035 - t) / .145, 4, .15), {'Hips': .55, 'Body': .45}, kind, col, thick=.005, w=w)
        return s
    def tassets(s, col='steel', kind='steel', w=0., L=.45, off=.045):
        for S in SIDES:
            a, b = s.j('UpperLeg' + S), s.j('LowerLeg' + S); sg = 1 if S == 'L' else -1
            for i in range(3): t0 = .08 + i * L / 3.4; s.grid(s.rings(a, b, (sg * .45, 0, 1), s.dom('UpperLeg' + S, 'Body'), [t0, t0 + .02, t0 + L / 3 + .02], 12, lambda t, an: off - .004 * i + .006 * (t > t0 + .05), 3, .1, -.95, .95), {'UpperLeg' + S: .8, 'Body': .2}, kind, col, thick=.005, w=w)
        return s
    def legplates(s, col='steel', kind='steel', w=0., feet=True, thigh=True, trim=None):
        for S in SIDES:
            a, k, f = s.j('UpperLeg' + S), s.j('LowerLeg' + S), s.j('Foot' + S); sl = s.dom('LowerLeg' + S)
            if thigh: s.grid(s.rings(a, k, (0, 0, 1), s.dom('UpperLeg' + S), np.linspace(.3, .9, 7), 22, lambda t, an: .013 + .004 * np.exp(-(an / .15) ** 2), 4), {'UpperLeg' + S: 1}, kind, col, thick=.005, w=w)
            s.grid(s.rings(k, f, (0, 0, 1), sl, np.linspace(.12, .93, 9), 22, lambda t, an: .012 + .008 * np.exp(-(an / .16) ** 2) + .01 * np.clip((.2 - t) / .08, 0, 1) + .008 * np.clip((t - .85) / .08, 0, 1), 3), {'LowerLeg' + S: 1}, kind, col, thick=.005, w=w)
            d = (k - a) / np.linalg.norm(k - a); s.dome(k + np.array([0, 0, .035]) * s.k, (0, .0, 1), (0, 1, 0), (.072, .088, .05), {'UpperLeg' + S: .5, 'LowerLeg' + S: .5}, kind, trim or col, a=1.5, n=6, m=16, w=w, thick=.004); s.dome(k + np.array([.07 if S == 'L' else -.07, 0, .005]) * s.k, (1 if S == 'L' else -1, 0, 0), (0, 1, 0), (.05, .05, .018), {'UpperLeg' + S: .5, 'LowerLeg' + S: .5}, kind, trim or col, n=4, m=12, w=w, thick=0)
            if feet: pass
        if feet: s.proxy('shoes_shoes02', kind, col, push=.005, w=w, it=2)
        return s
    def armplates(s, col='steel', kind='steel', w=0., trim=None, paul=1., upper=True, hands='steel'):
        for S in SIDES:
            sg = 1 if S == 'L' else -1; a, e, h = s.j('UpperArm' + S), s.j('LowerArm' + S), s.j('Wrist' + S); d = (e - a) / np.linalg.norm(e - a)
            if upper: s.grid(s.rings(a, e, (0, 0, 1), s.dom('UpperArm' + S), np.linspace(.35, .88, 5), 18, lambda t, an: .012, 3), {'UpperArm' + S: 1}, kind, col, thick=.004, w=w)
            s.grid(s.rings(e, h, (0, 0, 1), s.dom('LowerArm' + S), np.linspace(.14, .9, 7), 18, lambda t, an: .011 + .004 * np.clip((.25 - t) / .1, 0, 1), 3), {'LowerArm' + S: 1}, kind, col, thick=.004, w=w)
            bk = np.array([sg * .55, .25, -.8]); bk -= d * (bk @ d); s.dome(e + bk / np.linalg.norm(bk) * .012 * s.k, bk, d, (.056, .062, .05), {'UpperArm' + S: .5, 'LowerArm' + S: .5}, kind, trim or col, a=1.6, n=5, m=14, w=w)
            if paul: # наплечник: купол и пластины под ним
                up = np.array([sg * .72, .69, 0]); fr = np.array([0, 0, 1.]); c = a + np.array([sg * .012, .012, 0]) * s.k
                for i in range(3, -1, -1): q = c + d * (.026 + .034 * i) * s.k * paul; r = (.082 - .003 * i) * (.8 + .2 * paul); s.dome(q, up - d * .12 * i, fr, (r * 1.02, r * 1.12, .062 * paul), {'UpperArm' + S: .55 + .1 * i, 'Shoulder' + S: .45 - .1 * i}, kind, (trim or col) if i == 0 else col, a=1.42, n=6, m=20, w=w, thick=.005)
            if hands:
                s.grid(s.rings(e, h, (0, 0, 1), s.dom('LowerArm' + S, 'Wrist' + S), [.72, .74, .97, 1.03], 18, lambda t, an: .016 + .03 * np.clip((.97 - t) / .25, 0, 1), 3), {'LowerArm' + S: .8, 'Wrist' + S: .2}, kind, col, thick=.004, w=w)
        return s
    def gloves(s, col='gloves', kind='leather', push=.004, w=.2):
        n0 = len(s.parts); s.lowhands(); p = s.parts.pop(); V = p['V'] + p['N'] * push * s.k; return s.add(V, p['T'], p['W'], kind, col, p['ao'], None, p['N'], w)
    # ---------- шлемы ----------
    def helm(s, style='barbute', col='steel', kind='steel', w=0., trim=None, off=.021, plume=None):
        s.marks(); y1 = s.P[:13380, 1].max(); y0 = s.cy - .035 * s.h; H = y1 - y0; A, B = np.array([0, y0, s.hc[2]]), np.array([0, y1, s.hc[2] - .012 * s.k]); m = 40; an = np.linspace(-np.pi, np.pi, m + 1); sel = s.headsel & ~((s.u > .62) & (s.v > .6) & (s.v < 1.25)); eye = (s.ey - y0) / H
        ts = np.r_[np.linspace(-.04, eye - .055, 6), eye - .028, eye + .028, np.linspace(eye + .07, .97, 9)]; prof = lambda t, a: off + .008 * np.exp(-(np.abs(a) / .13) ** 2) + .012 * np.clip(-t * 6 + .3, 0, 1)
        if style == 'visor': prof0 = prof; prof = lambda t, a: prof0(t, a) + np.exp(-(a / .62) ** 2) * np.interp(t, [-.05, .1, eye - .12, eye, eye + .12, 1], [.018, .032, .05, .03, .006, 0])
        gp = {'barbute': lambda t: float(np.interp(t, [-.05, .12, eye - .20, eye - .09, eye - .02, eye + .045, eye + .085], [.34, .20, .19, .44, .68, .55, .0])), 'open': lambda t: float(np.interp(t, [-.05, .05, eye - .2, eye, eye + .08, eye + .15, eye + .17], [.55, .74, .92, .96, .85, .45, .0]))}.get(style)
        if style == 'open' or style == 'barbute': ts = np.r_[np.linspace(-.04, eye - .14, 6), eye - .09, eye - .05, eye - .015, eye + .02, eye + .05, eye + .075, eye + (.17 if style == 'open' else .1), np.linspace(eye + (.24 if style == 'open' else .2), .97, 7)]
        G = s.rings(A, B, (0, 0, 1), sel, ts, m, prof, 5, .09, gap=gp); fr = 0 if gp else m // 2; bkc = m // 2 if gp else 0
        if gp:
            for i in np.flatnonzero(ts > eye + (.16 if style == 'open' else .09)): G[i, 0] = G[i, -1] = (G[i, 0] + G[i, -1]) / 2
        cap = []; top = G[-1]; c = top.mean(0) + [0, .022 * s.k, 0] # свод
        for f in (.93, .8, .6, .35, 0): cap.append(c + (top - c) * f + np.array([0, .020 * s.k * (1 - f ** 2), 0]) * 1.0)
        G = np.concatenate([G, np.array(cap)]); nn = len(G); tt = np.r_[ts, np.ones(5) * 1.2]; mid = lambda i: (tt[i] + tt[min(i + 1, nn - 1)]) / 2; aj = lambda j: abs(an[j] + np.pi / m)
        if gp: dr = None
        elif style == 'visor': dr = lambda i, j: aj(j) < .85 and eye - .028 <= mid(i) <= eye + .028 and aj(j) > .06
        elif style == 'cap': dr = lambda i, j: mid(i) < eye + (.13 if aj(j) < 1.2 else .02)
        elif style == 'nasal': dr = lambda i, j: mid(i) < eye + .13 and not (aj(j) < .13 and mid(i) > eye - .2)
        else: dr = None
        W = {'Head': 1}; s.grid(G, W, kind, col, thick=.007, w=w, drop=dr, closed=False if gp else None); s.hmG = G;
        if gp: # ободок вокруг лица
            up = int(np.argmin(np.abs(ts - (eye + (.17 if style == 'open' else .1))))); e = np.concatenate([G[:up + 1, 0], G[:up + 1, -1][::-1]]); s.tube(e, .0055, W, 'gold' if trim else kind, trim or col, m=6)
        top = G[-1].mean(0); g = trim or col
        if style in ('nasal', 'cap'): i = int(np.argmin(np.abs(ts - (eye + .14)))); s.grid(np.stack([G[i] * [1.02, 1, 1.02] - [0, .012 * s.k, s.hc[2] * .02], G[i] * [1.045, 1, 1.045] + [0, 0, -s.hc[2] * .045], G[i + 1] * [1.03, 1, 1.03] - [0, 0, s.hc[2] * .03]]), W, 'gold' if trim else kind, g, thick=.004, w=w)
        if style in ('barbute', 'visor', 'open', 'nasal'): # гребень
            pts = [(lambda q: q)(G[i, fr]) for i in range(int(np.argmin(np.abs(ts - eye - .1))), nn - 1)] + [top] + [G[i, bkc] for i in range(nn - 2, 5, -1)]; s.tube(np.array(pts) + 0, .0065, W, 'gold' if trim else kind, g, m=6, flat=1.6)
        if style == 'visor':
            for S in (-1, 1): s.dome(G[7, m // 2 + S * 11] + [S * .003, .01 * s.k, 0], (S, 0, 0), (0, 1, 0), (.02, .02, .012), W, 'gold' if trim else kind, g, n=4, m=10, thick=0)
            for S in (-1, 1): # дырочки для дыхания
                for i in range(4):
                    for q in range(3): v = G[2 + i, m // 2 + S * (2 + q)]; N = np.array([S * .5, 0, .87]); s.box(v + N * .0005, [[.0018, 0, 0], [0, .006, 0], [0, 0, .001]], W, 'leather', 'dark')
        if plume:
            r = R3(9); n = 190; f = r.random(n); base = np.array([G[int(nn - 2 - x * 0), 0] for x in range(1)])[0]; path = [top + [0, .004, 0], top + np.array([0, .05, -.03]) * s.k, top + np.array([0, .075, -.10]) * s.k, top + np.array([0, .05, -.18]) * s.k, top + np.array([0, -.04, -.23]) * s.k]; path = np.array(path); x = f * 3.99; i = x.astype(int); p = path[i] + (path[i + 1] - path[i]) * (x - i)[:, None] + r.normal(0, .008, (n, 3)) * s.k; d = (path[i + 1] - path[i]) / np.linalg.norm(path[i + 1] - path[i], axis=1)[:, None] * .7 + r.normal(0, .35, (n, 3)) + [0, -.15, 0]; s.cards(p, d, r.uniform(.06, .12, n), .03, s.rig(n, {'Head': 1}), plume, r.choice([0, 1, 3], n), seg=4, grav=.9, nrm=np.cross(d, r.normal(0, 1, (n, 3))), seed=11, shade=.7)
        return s
    def kettle(s, col='steel', w=.3): # железная шляпа стражника
        s.marks(); y = s.ey + .30 * s.h; c = np.array([0, y, s.hc[2] - .004 * s.k]); r = .098 * s.k + 0; sx, sz = r * .98, r * 1.2; pr = [(1.62, -.022), (1.6, -.028), (1.3, -.006), (1.06, .006), (1.03, .02), (1.0, .05), (.9, .088), (.66, .118), (.34, .134), (0, .14)]; an = np.linspace(-np.pi, np.pi, 33); G = np.array([[[np.sin(a) * sx * q, y + h * s.k, c[2] + np.cos(a) * sz * q] for a in an] for q, h in pr]); return s.grid(G, {'Head': 1}, 'steel', col, w=w, closed=True)
    def hat(s, pr, col, kind='wool', y=.42, wx=.98, wz=1.2, lean=0., w=.2, tip=None, m=32): # шляпа: профиль (радиус, высота)
        s.marks(); y0 = s.ey + y * s.h; r = .098 * s.k; an = np.linspace(-np.pi, np.pi, m + 1); G = []
        for q, h in pr: b = np.array([0, y0 + h * s.k, s.hc[2] - .004 * s.k - lean * max(0, h) * s.k]) + (0 if tip is None else np.asarray(tip) * s.k * max(0, h) ** 2 * 30); G.append(b + np.stack([np.sin(an) * r * wx * q, .006 * s.k * np.sin(an * 3 + h * 40) * min(1, q), np.cos(an) * r * wz * q], 1))
        return s.grid(np.array(G), {'Head': 1}, kind, col, w=w, closed=True)
    def crown(s, col='gold', n=8, y=.46, h=.055, gem='gem'):
        s.marks(); y0 = s.ey + y * s.h; r = .100 * s.k; m = n * 6; an = np.linspace(-np.pi, np.pi, m + 1); sp = np.abs(((np.arange(m + 1) % 6) - 3) / 3.); top = .022 + h * sp ** 1.6; f = lambda q, hh: np.stack([np.sin(an) * r * .98 * q, y0 + hh * s.k * np.ones(m + 1), s.hc[2] - .004 * s.k + np.cos(an) * r * 1.21 * q], 1); G = np.array([f(1.03, -.002 * np.ones(m + 1)), f(1.07, .0 * an), f(1.07, .02 + 0 * an), f(1.05, .022 + 0 * an), f(1.09, top)]); s.grid(G, {'Head': 1}, 'gold', col, w=0, closed=True, thick=.004)
        for i in range(n): a = -np.pi + (i * 6 + 3) / m * 2 * np.pi; c = np.array([np.sin(a) * r * 1.05, y0 + .011 * s.k, s.hc[2] - .004 * s.k + np.cos(a) * r * 1.30]); s.dome(c, (np.sin(a), 0, np.cos(a)), (0, 1, 0), (.008, .008, .006), {'Head': 1}, 'horn', gem, n=4, m=8, thick=0)
        return s
    def horns(s, col='horn', L=.16, y=.75, out=1., up=1., r=.02):
        s.marks()
        for S in (-1, 1): b = np.array([S * .095 * s.k, s.ey + y * s.h, s.hc[2] + .01 * s.k]); t = np.linspace(0, 1, 9)[:, None]; p = b + s.k * L * (t * [S * out, .1, .0] + t ** 2 * [-S * .45, up * .9, .25]); s.tube(p, r * (1 - t[:, 0] * .93), {'Head': 1}, 'horn', col, m=9)
        return s
    def tusks(s, L=.035, r=.0055, col='horn'):
        s.marks(); c = (s.P[342] + s.P[466]) / 2
        for S in (-1, 1): t = np.linspace(0, 1, 6)[:, None]; b = np.array([S * .024 * s.h / .115, c[1] - .004 * s.k, c[2] - .010 * s.k]); s.tube(b + s.k * L * (t * [S * .22, 1, .28] + t ** 2 * [-S * .05, 0, -.25]), r * (1 - .85 * t[:, 0] ** 1.5), {'Jaw': 1}, 'horn', col, m=7)
        return s
    def strap(s, a0=.55, a1=-.65, y0=.0, y1=.0, col='belt', wid=.045, off=.008): # ремень через плечо
        n = 26; t = np.linspace(0, 2 * np.pi, n + 1); yt, yb = s.yy('Neck') - .005 * s.k, s.yy('Hips') + .03 * s.k; y = (yt + yb) / 2 + (yt - yb) / 2 * np.cos(t); an = np.sin(t) * 0 + np.where(t < np.pi, 1, -1) * 0; xs = np.interp(np.cos(t), [-1, 1], [-.13, .11]) * s.k; front = np.sin(t) >= 0; G = np.zeros((n + 1, 3, 3)); c = s.j('Hips')[2]
        for i in range(n + 1):
            for q, e in enumerate((-.5, 0, .5)):
                x = xs[i] + e * wid * s.k * .8; yy = y[i] + e * wid * s.k * .6; O = np.array([[x, yy, c]]); D_ = np.array([[0, 0, 1. if front[i] else -1.]]); pp = [p for p in s.parts if p['k'] >= 10 and len(p['T']) > 60 or p['k'] == 0]; b = np.cumsum([0] + [len(p['V']) for p in pp]); 
                if i == 0 and q == 0: s._pv = np.concatenate([p['V'] for p in pp]); T = np.concatenate([p['T'] + w for p, w in zip(pp, b)]); s._pt = T[(np.abs(s._pv[T][:, :, 0]) < .2 * s.k).all(1)]
                h = s.cast(O, D_, None, s._pv, s._pt, .3 * s.k)[0]; h = .06 * s.k if np.isnan(h) else h; G[i, q] = [x, yy, c + D_[0, 2] * (h + off * s.k)]
        return s.grid(G, np.repeat(s.near(G[:, 1], s.torsel), 3, 0), 'leather', col, thick=.005, w=.4, closed=False)
    # ---------- оружие и вещи ----------
    def hold(s, S='R'): return (s.j('Middle1' + S) + s.j('Wrist' + S)) / 2, 'Wrist' + S
    def sword_hip(s, S='L', L=.78, col='steel', sheath='belt', hilt='gold'): # меч в ножнах на поясе
        sg = 1 if S == 'L' else -1; an, R, c = s.wR; a = sg * 1.35; q = np.interp(a, an, R) + .035 * s.k; p = np.array([np.sin(a) * q, s.wy - .02 * s.k, c[2] + np.cos(a) * q + .04 * s.k]); d = np.array([sg * .16, -.93, -.34]); d /= np.linalg.norm(d); x = np.cross(d, [0, 0, 1.]); x /= np.linalg.norm(x); y = np.cross(d, x); W = {'Hips': .75, 'UpperLeg' + S: .25}; e = lambda t: p + d * t * s.k
        s.tube([e(0), e(L * .5), e(L * .95), e(L)], [.024, .022, .016, .008], W, 'leather', sheath, m=8, flat=.45, up=y); s.tube([e(L * .9), e(L + .015)], [.019, .008], W, hilt, hilt, m=8, flat=.5, up=y); s.tube([e(-.0), e(.05)], .027, W, hilt, hilt, m=8, flat=.5, up=y); s.box(e(-.018), [y * .092, d * .011, x * .011], W, hilt, hilt); s.tube([e(-.025), e(-.13)], .013, W, 'leather', 'dark', m=8); s.dome(e(-.135), -d, y, (.022, .022, .018), W, hilt, hilt, a=2.6, n=6, m=10, thick=0); return s
