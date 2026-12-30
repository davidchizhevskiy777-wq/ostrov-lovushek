# Человек как набор деталей: тело, одежда, доспехи, волосы. Каждая деталь: точки, треугольники, кости, материал, цвет.
import numpy as np
from mh import *
from skel import *
SIDES = 'LR'; FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
NAMES = ['Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Jaw']; PAR = [-1, 0, 1, 2, 3, 4, 5, 6]
SRCN = ['Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Head']; HEADJ = [None, 'spine05', 'spine04', 'spine03', 'spine02', 'neck01', 'head', 'jaw']; TAILJ = [None] * 8
for S in SIDES:
    def bn(n, p, src, h, t): NAMES.append(n + S); PAR.append(NAMES.index(p + S if p + S in NAMES else p)); SRCN.append(src + '.' + S); HEADJ.append((h, 'head', S)); TAILJ.append((t, 'head', S) if isinstance(t, str) else (t[0], 'tail', S))
    bn('Shoulder', 'Chest', 'Shoulder', 'clavicle', 'upperarm01'); bn('UpperArm', 'Shoulder', 'UpperArm', 'upperarm01', 'lowerarm01'); bn('LowerArm', 'UpperArm', 'LowerArm', 'lowerarm01', 'wrist'); bn('Wrist', 'LowerArm', 'Wrist', 'wrist', 'finger3-1')
    for i, f in enumerate(FING):
        for q in range(1, 4): bn(f'{f}{q}', f'{f}{q - 1}' if q > 1 else 'Wrist', f'{f}{q if not i else q + 1}', f'finger{i + 1}-{q}', f'finger{i + 1}-{q + 1}' if q < 3 else (f'finger{i + 1}-3',))
    bn('UpperLeg', 'Body', 'UpperLeg', 'upperleg01', 'lowerleg01'); bn('LowerLeg', 'UpperLeg', 'LowerLeg', 'lowerleg01', 'foot'); bn('Foot', 'LowerLeg', 'Foot', 'foot', ('foot',))
NB = len(NAMES); ID = {n: i for i, n in enumerate(NAMES)}
def clip(T, f, V, *at): # разрезать треугольники по линии f = 0, оставить f > 0
    f = np.where(np.abs(f) < 1e-7, 1e-7, f); g = f[T] > 0; n = g.sum(1); T0 = T[n == 3]; A = [V] + [a for a in at]; nv = len(V); E = {}; add = []; out = []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in E: E[k] = nv + len(add); t = f[k[0]] / (f[k[0]] - f[k[1]]); add.append((k[0], k[1], t))
        return E[k]
    for t in T[(n == 1) | (n == 2)]:
        g = f[t] > 0
        if g.sum() == 1: i = int(np.argmax(g)); a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; out.append((a, mid(a, b), mid(a, c)))
        else: i = int(np.argmin(g)); a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; p, q = mid(a, b), mid(a, c); out += [(p, b, c), (p, c, q)]
    if add: i, j, t = np.array([x[0] for x in add]), np.array([x[1] for x in add]), np.array([x[2] for x in add]); A = [np.concatenate([a, a[i] * (1 - t).reshape(-1, *[1] * (a.ndim - 1)) + a[j] * t.reshape(-1, *[1] * (a.ndim - 1))]) for a in A]; T0 = np.concatenate([T0, np.array(out, int)])
    return A[0], T0, *A[1:]
def vmap(bones): # кости MakeHuman -> наши
    m = {}
    for b in bones:
        s = b[-1] if b[-2:] in ('.L', '.R') else ''; a = b[:-2] if s else b
        if a.startswith('finger'): k = f'{FING[int(a[6]) - 1]}{a[8]}{s}'
        elif a.startswith('metacarpal') or a == 'wrist': k = 'Wrist' + s
        elif a.startswith('lowerarm'): k = 'LowerArm' + s
        elif a.startswith('upperarm'): k = 'UpperArm' + s
        elif a in ('clavicle', 'shoulder01'): k = 'Shoulder' + s
        elif a.startswith('upperleg'): k = 'UpperLeg' + s
        elif a.startswith('lowerleg'): k = 'LowerLeg' + s
        elif a.startswith('foot') or a.startswith('toe'): k = 'Foot' + s
        elif a in ('root', 'pelvis'): k = 'Body'
        elif a == 'spine05': k = 'Hips'
        elif a == 'spine04': k = 'Abdomen'
        elif a == 'spine03': k = 'Torso'
        elif a in ('spine02', 'spine01', 'breast'): k = 'Chest'
        elif a in ('neck01', 'neck02'): k = 'Neck'
        elif a == 'jaw' or a in ('special04', 'oris01', 'oris02', 'oris06', 'oris07') or a.startswith('tongue'): k = 'Jaw'
        else: k = 'Head'
        m[b] = ID[k]
    return m
KIND = dict(skin=0, hair=1, eye=2, wool=10, linen=11, leather=12, mail=13, steel=14, fur=15, gold=16, wood=17, horn=18)
class Man:
    def __init__(s, D, S, name, scale=1, head=1, hand=1, foot=1, leg=1, skin=1, tweak=None, **h):
        s.D, s.name, s.skin_id = D, name, skin; P = D.human(**h); P[:, 1] -= P[:13380, 1].min(); s.W = W = D.weights(vmap(D.bones)); J = np.zeros((NB, 3)); T = np.zeros((NB, 3))
        jt = lambda k: D.joint(P, f'{k[0]}.{k[2]}____{k[1]}')
        for i in range(NB):
            if isinstance(HEADJ[i], str): J[i] = D.joint(P, HEADJ[i] + '____head')
            elif HEADJ[i]: J[i] = jt(HEADJ[i]); T[i] = jt(TAILJ[i])
        # менять размер головы, кистей, стоп и длину ног
        def grp(ids, c, k, P, J, T):
            ids = np.array(ids); w = W[:, ids].sum(1, keepdims=True); P = P + (P - c) * (k - 1) * w
            for A in (J, T): A[ids] = c + (A[ids] - c) * k
            return P
        if head != 1: P = grp([ID['Head'], ID['Jaw']], J[ID['Head']].copy(), head, P, J, T)
        for S_ in SIDES:
            if hand != 1: P = grp([i for i, n in enumerate(NAMES) if n[-1] == S_ and (n.startswith('Wrist') or n[:-2] in FING)], J[ID['Wrist' + S_]].copy(), hand, P, J, T); 
            if foot != 1: P = grp([ID['Foot' + S_]], J[ID['Foot' + S_]].copy(), foot, P, J, T)
        if leg != 1: # ноги короче или длиннее, верх опускается целиком
            hy = (J[ID['UpperLegL']][1] + J[ID['UpperLegR']][1]) / 2
            f = lambda A: np.where(A < hy, A * leg, A - hy * (1 - leg))
            for A in (P, J, T): A[:, 1] = f(A[:, 1])
        if tweak: P = tweak(s, P, J)
        mn = P[:13380, 1].min(); 
        for A in (P, J, T): A[:, 1] -= mn; A *= scale
        s.k = scale; hipm = (J[ID['UpperLegL']] + J[ID['UpperLegR']]) / 2; s.P, s.J, s.T = P, J, T; C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]])
        sb = {n: C @ (S.ib[n][:3, :3] / np.linalg.norm(S.ib[n][:3, 0])) for n in set(SRCN)}; sj = {n: C @ S.ib[n][:3, 3] * .22894 for n in set(SRCN)}; hs = (sj['UpperLeg.L'] + sj['UpperLeg.R']) / 2; legs = np.linalg.norm(J[ID['UpperLegL']] - J[ID['LowerLegL']]) + np.linalg.norm(J[ID['LowerLegL']] - J[ID['FootL']]); ls = np.linalg.norm(sj['UpperLeg.L'] - sj['LowerLeg.L']) + np.linalg.norm(sj['LowerLeg.L'] - sj['Foot.L']); s.r = legs / ls; s.ank = J[ID['FootL']][1]; J[0] = hipm + (sj['Body'] - hs) * s.r
        s.B = np.zeros((NB, 3, 3)); A = {}
        for i, n in enumerate(NAMES):
            R = sb[SRCN[i]]; a = np.eye(3)
            if TAILJ[i]:
                d = T[i] - J[i]; f = R[:, 1]; b = n[:-1]; sd = n[-1]
                if b == 'Foot': f = np.array([0, 0, 1.]); d = d * [1, 0, 1]; a = between(f, d)
                elif b == 'Wrist': # кисть ставим по двум направлениям: вперёд и поперёк ладони
                    fr = lambda u, v: (lambda x, z: np.stack([x, np.cross(z, x), z], 1))(u / np.linalg.norm(u), (lambda c: c / np.linalg.norm(c))(np.cross(u, v)))
                    a = fr(J[ID['Middle1' + sd]] - J[i], J[ID['Pinky1' + sd]] - J[ID['Index1' + sd]]) @ fr(sj['Middle2.' + sd] - sj['Wrist.' + sd], sj['Pinky2.' + sd] - sj['Index2.' + sd]).T
                else:
                    p = A.get(PAR[i], np.eye(3)) if b[:-1] in FING else np.eye(3); a = between(p @ f, d) @ p
            A[i] = a; s.B[i] = a @ R
        s.N = normals(P, tris(D.F)[0]); s.parts = []
    def j(s, n): return s.J[ID[n]]
    def add(s, V, T, W, kind, col, ao=None, uv=None, N=None, w=0., flip=False, cut=None, hem=0.):
        """V точки, T треугольники или четырёхугольники, W веса или имя кости, col имя цвета, w потёртость, cut поле (оставить где > 0), hem толщина края"""
        T = np.asarray(T); T = tris(T)[0] if T.shape[1] == 4 else T; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        if flip: T = T[:, ::-1]
        if isinstance(W, str): W = s.rig(len(V), W)
        N = normals(V, T) if N is None else N; ao = np.ones(len(V)) if ao is None else ao; k = KIND[kind]
        if k >= 10: uv = np.tile([float(k), w], (len(V), 1))
        elif k == 1 and uv is None: uv = np.tile([9., w], (len(V), 1))
        if cut is not None: V, T, W, ao, uv, N = clip(T, cut, V, W, ao, uv, N)
        if hem and len(T):
            e, c = edges(T); E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); Es = np.sort(E, 1); b = e[c == 1]; O = E[np.isin(Es[:, 0] * 1000000 + Es[:, 1], b[:, 0] * 1000000 + b[:, 1])]; nv = len(V)
            if len(O): s.add(np.concatenate([V, V - N * hem * s.k]), np.stack([O[:, 1], O[:, 0], O[:, 0] + nv, O[:, 1] + nv], 1), np.concatenate([W, W]), kind, col, np.concatenate([ao * .85, ao * .35]), None, None, w)
        if not len(T): return s
        u = np.unique(T); m = np.full(len(V), -1); m[u] = np.arange(len(u)); s.parts.append(dict(V=V[u], T=m[T], W=W[u], uv=uv[u], N=N[u], ao=np.clip(ao[u], 0, 1), col=col, k=k)); return s
    def rig(s, n, *bw):
        W = np.zeros((n, NB)); bw = bw[0] if len(bw) == 1 and isinstance(bw[0], dict) else {bw[0]: 1.}
        for b, w in bw.items(): W[:, ID[b]] = w
        return W
    def near(s, V, sel, k=5): # веса как у ближайших точек тела
        ix = np.flatnonzero(sel[:13380]); Q = s.P[ix]; d = ((V[:, None] - Q[None]) ** 2).sum(2); o = np.argpartition(d, k, 1)[:, :k]; w = 1 / (np.take_along_axis(d, o, 1) + 1e-5); w /= w.sum(1, keepdims=True); return (s.W[ix[o]] * w[..., None]).sum(1)
    def dom(s, *names): # точки, которыми в основном управляют эти кости
        ids = [ID[x] for n in names for x in ([n] if n in ID else [n + 'L', n + 'R'])]; return s.W[:, ids].sum(1) > .5
    def shadeface(s, V): return 1.
    def skin(s, face_sel=None, fine=True):
        """кожа: выбранные грани тела"""
        from atlas import skin_uv; D = s.D; F, FT = D.F, D.FT; sel = np.ones(len(F), bool) if face_sel is None else face_sel; F, FT = F[sel], FT[sel]; return s._skin(s.P, F, FT, D.UV, s.W, s.N)
    def _skin(s, P, F, FT, UV, W, N, hand=None):
        from atlas import skin_uv; c = UV[FT].mean(1); isle = np.where((c[:, 0] > .622) & (c[:, 1] < .83) & (c[:, 1] > .14), 0, 3) if hand is None else np.full(len(F), 1); r_ = s.D.reg[F].min(1) if hand is None else 0; isle = np.where((isle == 3) & (r_ == 6), 1, np.where((isle == 3) & (r_ == 9), 2, isle)); key = (F.reshape(-1) * 100000 + FT.reshape(-1)) * 4 + np.repeat(isle, 4); u, ix, inv = np.unique(key, return_index=True, return_inverse=True); v = F.reshape(-1)[ix]; t = FT.reshape(-1)[ix]; isle = np.repeat(isle, 4)[ix]; Sm = smooth(s.P, tris(s.D.F)[0], 6) if len(P) == len(s.P) else None; ao = np.ones(len(P)) if Sm is None else np.clip(1 - np.maximum(0, ((Sm - P) * N).sum(1)) / (.004 * s.k) * .55, .25, 1); s.add(P[v], inv.reshape(-1, 4), W[v], 'skin', 'skin', ao[v] * s.shadeface(P[v]), skin_uv(UV[t], s.skin_id, isle), N[v]); return s
    def lowhands(s, which=('Wrist',)): # кисти попроще, из упрощённого тела
        V, q, t, uv, sz, R, w, m = s.D.proxy('body_male1591', s.P / s.k); V = V * s.k; W = (s.W[R] * w[..., None]).sum(1); W = np.maximum(W, 0); W /= W.sum(1, keepdims=True); ids = [ID[n] for n in NAMES if n[:-1] in ('Wrist',) or n[:-2] in FING]; h = W[:, ids].sum(1) > .3; f = h[q].all(1); s._skin(V, q[f], t[f], uv, W, normals(V, tris(q)[0]), 1); return s
    def proxy(s, f, kind, col, sel=None, push=0., w=0., uvf=None, it=0, move=None, ao=1., cut=None, hem=0., over=0., sleeveless=False):
        """готовая вещь на это тело; sel(V) выбирает точки, move(V) сдвигает"""
        V, q, t, uv, sz, R, ww, m = s.D.proxy(f, s.P); T, ok = tris(q, sz); TT = np.concatenate([t[:, [0, 1, 2]], t[:, [0, 2, 3]][ok]]); W = np.maximum((s.W[R] * ww[..., None]).sum(1), 0); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        if it: V = smooth(V, T, it)
        if sleeveless: # жилет не должен подниматься вместе с руками
            for S_ in SIDES: a = ID['UpperArm' + S_]; m_ = W[:, a] * .85; W[:, a] -= m_; W[:, ID['Shoulder' + S_]] += m_ * .45; W[:, ID['Chest']] += m_ * .55
        N = normals(V, T); V = V + N * push * s.k
        if over: # поверх уже надетого
            pp = [p for p in s.parts if p['k'] not in (1, 2)]; b = np.cumsum([0] + [len(p['V']) for p in pp]); PV = np.concatenate([p['V'] for p in pp]); PT = np.concatenate([p['T'] + q for p, q in zip(pp, b)]); r0 = .05 * s.k; u = np.unique(T); h = np.zeros(len(V)); lo, hi = V[u].min(0) - .05, V[u].max(0) + .05; PT = PT[((PV[PT] > lo) & (PV[PT] < hi)).all((1, 2))]; q = s.cast(V[u] - N[u] * r0, N[u], None, PV, PT, r0 * 2); h[u] = np.where(np.isnan(q), 0, np.maximum(0, q - r0 + over * s.k))
            for _ in range(4): h = np.maximum(h, smoothv(h, T, 1, 1.) * .97)
            V = V + N * h[:, None]; ok_ = np.array([p['k'] >= 10 for p in pp]).any()
            if ok_: # и двигаться вместе с нижним слоем
                PW = np.concatenate([p['W'] for p in pp if p['k'] >= 10]); PQ = np.concatenate([p['V'] for p in pp if p['k'] >= 10])
                for a in range(0, len(u), 400): i_ = u[a:a + 400]; d_ = ((V[i_][:, None] - PQ[None]) ** 2).sum(2); o_ = np.argpartition(d_, 4, 1)[:, :4]; w_ = 1 / (np.take_along_axis(d_, o_, 1) + 1e-5); f_ = np.clip(1.6 - np.sqrt(d_.min(1)) / (.035 * s.k), 0, 1)[:, None]; W[i_] = W[i_] * (1 - f_) + (PW[o_] * (w_ / w_.sum(1, keepdims=True))[..., None]).sum(1) * f_
        if move is not None: V = move(V)
        Sm = smooth(V, T, 5); A = np.clip(1 - np.maximum(0, ((Sm - V) * N).sum(1)) / (.006 * s.k) * .5 * ao, .3, 1)
        if sel is not None: g = sel(V); T, TT = T[g[T].all(1)], TT[g[T].all(1)]
        if uvf is None: s.add(V, T, W, kind, col, A, None, normals(V, T), w, cut=None if cut is None else cut(V), hem=hem)
        else: # своя картинка: швы развёртки разделяют точки
            key = T.reshape(-1) * 100000 + TT.reshape(-1); u, ix, inv = np.unique(key, return_index=True, return_inverse=True); v = T.reshape(-1)[ix]; s.add(V[v], inv.reshape(-1, 3), W[v], kind, col, A[v], uvf(uv[TT.reshape(-1)[ix]]), normals(V, T)[v], w)
        return s
    def shell(s, sel, d, kind, col, it=6, w=0., hem=.006, cut=None):
        """слой по телу: выбранные точки, отступ d (м), сглаживание it"""
        D = s.D; T = tris(D.F)[0]; B = smooth(s.P[:13380], T, it); N = normals(B, T); d = (d(s.P[:13380]) if callable(d) else d) * s.k; V = B + N * (np.asarray(d).reshape(-1, 1) if np.ndim(d) else d); gap = ((s.P[:13380] - V) * N).sum(1) + .003 * s.k; V += N * np.maximum(gap, 0)[:, None]; V = np.where(np.isfinite(V), V, B); m = sel[:13380]; T = T[m[T].all(1)]; N = normals(V, T); Sm = smooth(V, T, 4); ao = np.clip(1 - np.maximum(0, ((Sm - V) * N).sum(1)) / (.005 * s.k) * .5, .35, 1)
        return s.add(V, T, s.W[:13380], kind, col, ao, None, N, w, cut=None if cut is None else cut(s.P[:13380]), hem=hem)
    # ---------- детали, построенные лучами от оси: пластины, шлемы, пояса ----------
    def cast(s, O, Dn, sel, P=None, T=None, lim=9.):
        if T is None: T = tris(s.D.F)[0]; P = s.P; T = T[sel[T].all(1)]
        a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; e1, e2 = b - a, c - a; out = np.full(len(O), np.nan)
        for i in range(len(O)):
            h = np.cross(Dn[i], e2); dt = (e1 * h).sum(1); dt = np.where(abs(dt) < 1e-12, 1e-12, dt); q = O[i] - a; u = (q * h).sum(1) / dt; r = np.cross(q, e1); v = (r @ Dn[i]) / dt; t = (e2 * r).sum(1) / dt; ok = (u >= -.001) & (v >= -.001) & (u + v <= 1.001) & (t > 0) & (t < lim)
            if ok.any(): out[i] = t[ok].max()
        return out
    def rings(s, A, B, front, sel, ts, segs, off, sm=1., fill=.1, a0=-np.pi, a1=np.pi, gap=None):
        """gap(t) половина выреза спереди: кольца идут от края до края вокруг затылка
        кольца вокруг оси A->B. ts доли оси, off(t, a) отступ. a=0 спереди. Возвращает сетку точек [len(ts), segs+1]"""
        A, B = np.asarray(A, float), np.asarray(B, float); y = (B - A) / np.linalg.norm(B - A); z = np.asarray(front, float) - y * (np.asarray(front) @ y); z /= np.linalg.norm(z); x = np.cross(y, z); an = np.linspace(a0, a1, segs + 1); full = abs(a1 - a0 - 2 * np.pi) < 1e-6; ts = np.asarray(ts, float)
        AN = np.broadcast_to(an, (len(ts), segs + 1)) if gap is None else np.stack([np.linspace(g, 2 * np.pi - g, segs + 1) for g in map(gap, ts)]); full = full and gap is None; O = np.repeat(A + (B - A) * ts[:, None], segs + 1, 0); Dn = np.sin(AN).reshape(-1, 1) * x + np.cos(AN).reshape(-1, 1) * z; R = s.cast(O, Dn, sel).reshape(len(ts), segs + 1)
        for _ in range(60): # дыры закрыть соседями
            m = np.isnan(R)
            if not m.any(): break
            L = np.roll(R[:, :-1], 1, 1) if full else None; nb = [np.pad(R, ((1, 0), (0, 0)), constant_values=np.nan)[:-1], np.pad(R, ((0, 1), (0, 0)), constant_values=np.nan)[1:], np.pad(R, ((0, 0), (1, 0)), constant_values=np.nan)[:, :-1], np.pad(R, ((0, 0), (0, 1)), constant_values=np.nan)[:, 1:]]
            import warnings
            with warnings.catch_warnings(): warnings.simplefilter('ignore'); R = np.where(m, np.nanmean(nb, 0), R)
        R = np.where(np.isnan(R), fill * s.k, R); R0 = R.copy()
        for _ in range(int(3 * sm)):
            if full: R[:, -1] = R[:, 0]; Q = np.concatenate([R[:, -2:-1], R, R[:, 1:2]], 1)
            else: Q = np.pad(R, ((0, 0), (1, 1)), mode='edge')
            R = Q[:, :-2] * .25 + Q[:, 1:-1] * .5 + Q[:, 2:] * .25; Q = np.pad(R, ((1, 1), (0, 0)), mode='edge'); R = Q[:-2] * .25 + Q[1:-1] * .5 + Q[2:] * .25; R = np.maximum(R, R0 * .985)
        if full: R[:, -1] = R[:, 0] = np.maximum(R[:, 0], R[:, -1])
        tt = np.broadcast_to(ts[:, None], AN.shape); aa = (AN + np.pi) % (2 * np.pi) - np.pi; s.AN = AN; R = R + off(tt, aa) * s.k; return O.reshape(len(ts), segs + 1, 3) + Dn.reshape(len(ts), segs + 1, 3) * R[..., None]
    def grid(s, G, W, kind, col, thick=.004, w=0., ao=None, drop=None, edge=True, flip=False, closed=None):
        """сетка точек -> пластина с толщиной и загнутым краем. drop(i, j) убирает ячейки"""
        n, m = G.shape[:2]; V = G.reshape(-1, 3); q = np.array([[i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j] for i in range(n - 1) for j in range(m - 1) if drop is None or not drop(i, j)]); closed = np.allclose(G[:, 0], G[:, -1], atol=1e-6) if closed is None else closed
        if closed: mp = np.arange(n * m); mp[np.arange(n) * m + m - 1] = np.arange(n) * m; q = mp[q]
        T = tris(q)[0]; N = normals(V, T); c = V.mean(0)
        if ((V[T].mean(1) - c) * np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])).sum() < 0: T = T[:, ::-1]; N = -N
        if flip: T = T[:, ::-1]; N = -N
        if isinstance(W, dict): W = s.rig(len(V), W)
        if isinstance(W, str): W = s.rig(len(V), W)
        if W.ndim == 1: raise ValueError
        ao = np.ones(len(V)) if ao is None else np.broadcast_to(ao, (n, m)).reshape(-1); s.add(V, T, W, kind, col, ao, None, N, w)
        if thick and edge:
            e, c = edges(T); E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); Es = np.sort(E, 1); k = Es[:, 0] * 1000000 + Es[:, 1]; b = e[c == 1]; O = E[np.isin(k, b[:, 0] * 1000000 + b[:, 1])]; nv = len(V); I = V - N * thick * s.k
            if len(O): s.add(np.concatenate([V, I]), np.stack([O[:, 1], O[:, 0], O[:, 0] + nv, O[:, 1] + nv], 1), np.concatenate([W, W]), kind, col, np.concatenate([ao, ao * .4]), None, None, w)
        return s
    def limb(s, a, b, sel, ts, segs, off, W, kind, col, front=(0, 0, 1), sm=1., A=None, B=None, **k):
        A = s.j(a) if A is None else A; B = s.j(b) if B is None else B; return s.grid(s.rings(A, B, front, sel, ts, segs, off, sm), W, kind, col, **k)
    def dome(s, c, ax, front, r, W, kind, col, a=1.45, n=7, m=18, shape=None, **k):
        """купол: наплечник, наколенник. c центр, ax куда смотрит, r размеры (поперёк, вдоль front, высота)"""
        y = np.asarray(ax, float); y /= np.linalg.norm(y); z = np.asarray(front, float); z = z - y * (z @ y); z /= np.linalg.norm(z); x = np.cross(y, z); G = np.zeros((n, m + 1, 3))
        for i in range(n):
            f = (1 - i / (n - 1)) * a
            for q in range(m + 1): p = q / m * 2 * np.pi; e = 1 if shape is None else shape(f, p); G[i, q] = c + s.k * (x * np.sin(f) * np.sin(p) * r[0] * e + z * np.sin(f) * np.cos(p) * r[1] * e + y * np.cos(f) * r[2])
        return s.grid(G, W, kind, col, closed=True, **k)
    def box(s, c, ax, W, kind, col, w=0., bev=.25): # брусок с фаской; ax: три полуоси
        ax = np.asarray(ax, float) * s.k; V, Q = [], []
        for d in range(3):
            for sg in (-1, 1):
                o = [(d + 1) % 3, (d + 2) % 3]; b = len(V); f = 1 - bev * min(np.linalg.norm(ax, axis=1)) / max(1e-9, np.linalg.norm(ax[d])) * 0
                for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V.append(np.asarray(c) + ax[d] * sg + ax[o[0]] * u * (1 - bev * .3) + ax[o[1]] * v * (1 - bev * .3))
                Q.append([b, b + 1, b + 2, b + 3] if sg > 0 else [b + 3, b + 2, b + 1, b])
        V = np.array(V); return s.add(V, np.array(Q), W if not isinstance(W, dict) else s.rig(len(V), W), kind, col, w=w)
    def tube(s, pts, rad, W, kind, col, m=8, flat=1., up=(0, 0, 1), w=0., cap=True, ao=None):
        """трубка по точкам; rad радиус или список"""
        p = np.asarray(pts, float); n = len(p); r = np.broadcast_to(np.asarray(rad, float), (n,)) * s.k; d = np.gradient(p, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); G = []; u = np.asarray(up, float)
        for i in range(n):
            x = np.cross(u, d[i]); x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-4 else np.cross([1, 0, 0], d[i]); z = np.cross(d[i], x); a = np.linspace(0, 2 * np.pi, m + 1); G.append(p[i] + r[i] * (np.cos(a)[:, None] * x + np.sin(a)[:, None] * z * flat)); u = z
        G = np.array(G)
        if cap: G = np.concatenate([np.repeat(p[:1, None], m + 1, 1), G, np.repeat(p[-1:, None], m + 1, 1)]); 
        if isinstance(W, np.ndarray) and W.ndim == 2 and len(W) == n: W = np.repeat(np.concatenate([W[:1], W, W[-1:]]) if cap else W, m + 1, 0)
        V = G.reshape(-1, 3); k = len(G); q = np.array([[i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1] for i in range(k - 1) for j in range(m)]); mp = np.arange(len(V)); mp[np.arange(k) * (m + 1) + m] = np.arange(k) * (m + 1); q = mp[q]; T = tris(q)[0]; ok = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1) > 1e-12; T = T[ok]
        if T.size and ((V[T].mean(1) - V.mean(0)) * np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])).sum() < 0: T = T[:, ::-1]
        if isinstance(W, dict): W = s.rig(len(V), W)
        return s.add(V, T, W, kind, col, ao, None, None, w)
