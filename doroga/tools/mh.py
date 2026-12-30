# Чтение данных MakeHuman (CC0) из пакета ara3d-data: сетка, формы, кости, волосы. Единицы: метры.
import json, gzip, struct, numpy as np
TY = {'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Float32Array': '<f4'}
class Data:
    def __init__(s, root):
        s.root = root; s.meta, A = s.pack('base.pack'); s.P0 = A['positions'].reshape(-1, 3).astype(np.float64); s.F = A['faceVerts'].reshape(-1, 4).astype(int); s.FT = A['faceUVs'].reshape(-1, 4).astype(int); s.UV = A['uvs'].reshape(-1, 2).astype(np.float64); s.reg = A['regions'].astype(int)
        s.wo, s.wb, s.wv = A['wOff'].astype(int), A['wBone'].astype(int), A['wVal'].astype(np.float64); s.bones = [b['name'] for b in s.meta['bones']]; s.tm, s.T = s.pack('targets.pack'); s.cat = json.load(open(root + '/catalog.json'))
    def pack(s, f):
        b = gzip.open(s.root + '/' + f).read(); n = struct.unpack('<I', b[4:8])[0]; j = json.loads(b[8:8 + n].decode().rstrip('\0 ')); o = 8 + n
        return j['meta'], {a['name']: np.frombuffer(b, dtype=TY[a['type']], count=a['length'], offset=o + a['offset']) for a in j['arrays']}
    def target(s, name):
        a, n, q = s.tm['targets'][name]; e = slice(a, a + n); i = np.cumsum(s.T['idx'][e].astype(int)); d = np.stack([(s.T[c + 'lo'][e].astype(np.uint16) | (s.T[c + 'hi'][e].astype(np.uint16) << 8)).astype(np.int16) for c in 'xyz'], 1); d = np.cumsum(d, 0, dtype=np.int16) * q; return i, d
    def human(s, gender='male', age=.5, muscle=.5, weight=.5, height=.5, prop=.5, race=None, mods=None):
        """age: .5 молодой, 1 старик. muscle/weight/height/prop: 0..1"""
        P = s.P0.copy(); race = race or {'caucasian': 1.}
        ages = {'young': 1.} if age <= .5 else {'young': 2 - 2 * age, 'old': 2 * age - 1}
        tri = lambda v, n: {f'min{n}': max(0, 1 - 2 * v), f'average{n}': 1 - abs(2 * v - 1), f'max{n}': max(0, 2 * v - 1)}
        def add(n, w):
            if abs(w) < 1e-4: return
            if n not in s.tm['targets']: raise KeyError(n)
            i, d = s.target(n); P[i] += d * w
        for a, wa in ages.items():
            for r, wr in race.items(): add(f'macrodetails/{r}-{gender}-{a}', wa * wr)
            for m, wm in tri(muscle, 'muscle').items():
                for w, ww in tri(weight, 'weight').items():
                    k = wa * wm * ww
                    if k < 1e-4: continue
                    add(f'macrodetails/universal-{gender}-{a}-{m}-{w}', k)
                    if height != .5: add(f'macrodetails/height/{gender}-{a}-{m}-{w}-' + ('maxheight' if height > .5 else 'minheight'), k * abs(2 * height - 1))
                    if prop != .5: add(f'macrodetails/proportions/{gender}-{a}-{m}-{w}-' + ('idealproportions' if prop > .5 else 'uncommonproportions'), k * abs(2 * prop - 1))
        for n, w in (mods or {}).items():
            if n.startswith('*'): add(n[1:].replace('/', '/l-', 1), w); add(n[1:].replace('/', '/r-', 1), w)
            else: add(n, w)
        return P * .1
    def joint(s, P, k): return P[s.meta['joints'][k]].mean(0)
    def proxy(s, f, P): # предмет, надетый на это тело: точки, грани, развёртка
        m, A = s.pack('proxies/' + f + '.pack'); R = A['refs'].reshape(-1, 3).astype(int); W = A['weights'].reshape(-1, 3); O = A['offsets'].reshape(-1, 3); S = np.array([abs(P[a, i] - P[b, i]) / (c * .1) for i, (a, b, c) in enumerate(m['scale'])]) if m.get('scale') else np.ones(3)
        V = (P[R] * W[..., None]).sum(1) + O * S * .1; q, t = (quads(A[k].astype(int), A['faceSizes'].astype(int)) for k in ('faceVerts', 'faceUVs')); return V, q, t, A['uvs'].reshape(-1, 2).astype(np.float64), A['faceSizes'].astype(int), R, W, m
    def weights(s, vmap): # веса по нашим костям; vmap: имя кости MakeHuman -> номер нашей
        n = max(vmap.values()) + 1; W = np.zeros((len(s.P0), n)); own = np.repeat(np.arange(len(s.P0)), np.diff(s.wo)); np.add.at(W, (own, np.array([vmap[b] for b in s.bones])[s.wb]), s.wv); return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
def quads(a, n): # грани по 3 и 4 точки подряд -> ровная таблица
    if n.sum() != len(a): return a.reshape(-1, 4)
    o = np.cumsum(n) - n; return np.stack([a[o], a[o + 1], a[o + 2], a[o + n - 1]], 1)
def tris(q, sizes=None): # четырёхугольники в треугольники
    a = q[:, [0, 1, 2]]; b = q[:, [0, 2, 3]]; ok = (q[:, 3] != q[:, 2]) & (q[:, 3] != q[:, 0])
    if sizes is not None: ok &= sizes == 4
    return np.concatenate([a, b[ok]]), ok
def normals(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for i in range(3): np.add.at(n, T[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def edges(T):
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); return np.unique(e, axis=0, return_counts=True)
def smooth(P, T, it, k=.5, pin=None):
    e, c = edges(T); P = P.copy(); a = np.concatenate([e[:, 0], e[:, 1]]); b = np.concatenate([e[:, 1], e[:, 0]]); d = np.maximum(np.bincount(a, minlength=len(P)), 1)[:, None]
    for _ in range(it):
        s = np.zeros_like(P); np.add.at(s, a, P[b]); q = P + (s / d - P) * k
        if pin is not None: q[pin] = P[pin]
        P = q
    return P
def smoothv(f, T, it, k=.5): return smooth(f.reshape(len(f), -1), T, it, k).reshape(f.shape)
