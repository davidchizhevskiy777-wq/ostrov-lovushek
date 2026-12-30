# Скелет и движения из модели путника (Quaternius, CC0): стойка, ходьба, бег. Пересаживаем их на тела любых размеров.
import json, struct, numpy as np
def qm(q): # кватернион (x,y,z,w) -> матрица
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def mq(m): # матрица -> кватернион
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(max(1e-12, 1 + m[i, i] - m[j, j] - m[k, k])) * 2; q = [0, 0, 0, (m[k, j] - m[j, k]) / s]; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s
    return np.array(q) / np.linalg.norm(q)
def between(a, b): # наименьший поворот a -> b
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c < -.9999: return -np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
class Src:
    def __init__(s, f):
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = s.j = json.loads(b[20:20 + n]); s.bin = b[28 + n:]; N = j['nodes']; s.par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}; sk = j['skins']; s.name = [x.get('name', '') for x in N]; s.ib = {}
        for k in sk:
            M = s.acc(k['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
            for i, q in enumerate(k['joints']): s.ib[s.name[q]] = np.linalg.inv(M[i])
        s.clips = {}
        for a in j['animations']:
            c = {}
            for ch in a['channels']: sm = a['samplers'][ch['sampler']]; c[(ch['target']['node'], ch['target']['path'])] = (s.acc(sm['input']), s.acc(sm['output']))
            s.clips[a['name']] = c
    def acc(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert a['componentType'] == 5126
        r = np.frombuffer(s.bin, '<f4', a['count'] * k, o).astype(np.float64); return r if k == 1 else r.reshape(-1, k)
    def sample(s, clip, t): # местные повороты и сдвиги всех узлов в момент t
        R, T = {}, {}
        for i, x in enumerate(s.j['nodes']):
            r, p = np.array(x.get('rotation', [0, 0, 0, 1.])), np.array(x.get('translation', [0, 0, 0.]))
            for path in ('rotation', 'translation'):
                if clip and (i, path) in s.clips[clip]:
                    tt, v = s.clips[clip][(i, path)]; k = np.clip(np.searchsorted(tt, t) - 1, 0, max(0, len(tt) - 2)); a = v[k]; b = v[min(k + 1, len(v) - 1)]; f = np.clip((t - tt[k]) / max(1e-9, tt[min(k + 1, len(tt) - 1)] - tt[k]), 0, 1)
                    if path == 'rotation': b = b if a @ b >= 0 else -b; r = a + (b - a) * f; r /= np.linalg.norm(r)
                    else: p = a + (b - a) * f
            R[i], T[i] = r, p
        return R, T
    def world(s, clip, t):
        R, T = s.sample(clip, t); W = {}
        def go(i):
            if i in W: return W[i]
            M = np.eye(4); M[:3, :3] = qm(R[i]) * s.j['nodes'][i].get('scale', [1, 1, 1])[0]; M[:3, 3] = T[i]; W[i] = go(s.par[i]) @ M if i in s.par else M; return W[i]
        for i in R: go(i)
        return {s.name[i]: W[i] for i in W}
if __name__ == '__main__':
    import sys; S = Src(sys.argv[1]); np.set_printoptions(precision=3, suppress=True)
    for k in ('Root', 'Body', 'Hips', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'UpperArm.L', 'LowerArm.L', 'Wrist.L', 'Middle2.L', 'Index2.L', 'Pinky2.L', 'UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'Foot.R', 'PT.L'):
        M = S.ib[k]; R = M[:3, :3] / np.linalg.norm(M[:3, 0]); print(k.ljust(11), 'место', M[:3, 3], 'ось y', R[:, 1], 'z', R[:, 2], 'масштаб', np.linalg.norm(M[:3, 0]).round(3))
    for c in S.clips: 
        d = max(v[0][-1] for v in S.clips[c].values()); print(c, d.round(3), len(S.clips[c]))
        for t in (0, d / 2, d): W = S.world(c, t); print('  ', *[(k, W[k][:3, 3].round(3)) for k in ('Body', 'Head', 'Foot.L', 'Wrist.L')])
