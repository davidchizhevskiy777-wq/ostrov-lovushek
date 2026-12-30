# Собрать всех жителей: python3 people.py <папка данных ara3d-data/package/assets> <модель с движениями .glb> <папка assets> [имена]
import sys, json, gzip, struct, time, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear import *
CLIPS = {'Idle': 'Idle_Neutral', 'Stand': 'Idle', 'Walk': 'Walk', 'Run': 'Run'}; FPS = 20
MADE = {}
def make(f): MADE[f.__name__] = f; return f
LID = Folk.LID
def F(D, S, name, mods=None, lid=1., **k): return Folk(D, S, name, mods={**{a: b * lid for a, b in LID.items()}, **(mods or {})}, **k)
@make
def hero(D, S):
    s = F(D, S, 'hero', {'head/head-round': .5, 'nose/nose-scale-vert-decr': .3, 'nose/nose-point-up': .35, 'nose/nose-volume-incr': .3, '*ears/ear-shape-pointed': .55, '*ears/ear-scale-incr': .25, '*cheek/cheek-volume-incr': .5, 'chin/chin-width-incr': .3, 'mouth/mouth-angles-up': .4}, lid=.7, scale=.80, head=1.17, foot=1.2, hand=1.06, leg=.95, skin=0, age=.45, muscle=.5, weight=.62, height=.5)
    s.face(brow=0, feet=True, fine=True); s.hair('short02', push=.004); s.fluff(n=330, L=.043, curl=5, kinds=(2, 5), wid=.02, lift=.45); s.trousers(to=.35); s.shirt(low=s.yy('Hips') - .02); s.tunic('vest', push=.006, sleeves=False, low=s.yy('Hips') - .045, open_=.04); s.waist(col='belt', wid=.036); s.pouch(1.15); s.hood_down('cloak'); return s
@make
def knight(D, S):
    s = F(D, S, 'knight', {'chin/chin-width-incr': .4, 'head/head-square': .3}, scale=1.05, skin=1, age=.6, muscle=.75, weight=.6, height=.55)
    s.dim = .5; s.face(low=False, brow=0, hide=1.4); s.beard(.03, curl=0); s.tights('dark', to=.98); s.mailshirt(arms=.6); s.cuirass(); s.tassets(); s.legplates(); s.armplates(); s.gloves(col='steel', kind='steel', push=.007); s.waist(y=s.yy('Hips') + .035 * s.k, off=.02); s.helm('barbute', trim='gold'); s.cape(col='cape', L=1.12); s.sword_hip(); return s
@make
def royal(D, S):
    s = F(D, S, 'royal', {}, scale=1.06, skin=1, age=.5, muscle=.7, weight=.55, height=.55)
    s.dim = .85; s.face(low=False, hide=1.4); s.tights('dark', to=.98); s.mailshirt(arms=.6); s.cuirass(); s.panel('tabard', 'wool', top=s.yy('Neck') - .06, low=s.shin(-.12), a=.75, a1=1.1, off=.017, stripe='tabard2'); s.legplates(); s.armplates(trim='gold'); s.gloves(col='steel', kind='steel', push=.007); s.waist(y=s.yy('Hips') + .035 * s.k, off=.02); s.helm('visor', trim='gold', plume='plume'); s.sword_hip(); return s
@make
def guard(D, S):
    s = F(D, S, 'guard', {'nose/nose-hump-incr': .6}, scale=1.03, skin=1, age=.62, muscle=.6, weight=.55, height=.5)
    s.dim = .3; s.face(low=False); s.beard(.018, n=360); s.tights('legs', kind='wool', to=.95); s.boots(top=.72); s.mailshirt(arms=.75); s.tunic('tabard', push=.014, sleeves=False, col2='tabard2'); s.waist(); s.sleevecuff('belt', t0=.45); s.gloves(); s.kettle(); s.sword_hip(); return s
@make
def keeper(D, S):
    s = F(D, S, 'keeper', {'nose/nose-volume-incr': .6, 'head/head-fat-incr': .5, 'stomach/stomach-tone-decr': .6, 'mouth/mouth-angles-up': .5}, scale=1.02, skin=1, age=.72, muscle=.6, weight=.92, height=.5)
    s.face(brow=3, arms=True); s.fringe(); s.beard(.085, n=380, grav=1.0, wid=.018); s.trousers(to=.55); s.boots(top=.6); s.shirt(arm=('LowerArm', .25)); s.tunic('vest', push=.008, sleeves=False, low=s.yy('UpperLegL'), open_=.05); s.panel('apron', 'linen', top=s.yy('Hips') + .06, low=s.shin(.12), a=1.15, a1=1.05); s.waist(wid=.035, tail=False); return s
@make
def dwarf(D, S):
    s = F(D, S, 'dwarf', {'nose/nose-volume-incr': 1, 'nose/nose-scale-horiz-incr': .8, 'nose/nose-hump-incr': .5, 'head/head-square': .5, 'forehead/forehead-nubian-incr': .4, 'torso/torso-scale-horiz-incr': .7}, scale=.86, head=1.36, hand=1.3, foot=1.3, leg=.74, skin=1, age=.68, muscle=.95, weight=.85, height=.42)
    s.face(brow=3, arms=True); s.hair('long01'); s.fluff(n=150, L=.12, wid=.022, lift=.1, sel=lambda c: c[:, 2] < s.hc[2] + .02); s.bigbeard(.34, wide=1.8, cards=200); s.trousers(to=.5); s.boots(top=.7); s.mailshirt(arms=.05); s.tunic(sleeves=False, push=.014); s.waist(wid=.075, off=.02); s.sleevecuff('belt', t0=.35); return s
DW = {'nose/nose-volume-incr': 1, 'nose/nose-scale-horiz-incr': .8, 'nose/nose-hump-incr': .5, 'head/head-square': .5, 'forehead/forehead-nubian-incr': .4, 'torso/torso-scale-horiz-incr': .7}
dw = dict(scale=.86, head=1.36, hand=1.3, foot=1.3, leg=.74, muscle=.95, weight=.85, height=.42)
@make
def dwarf2(D, S): # воин
    s = F(D, S, 'dwarf2', {**DW, 'nose/nose-hump-incr': 1.1}, skin=1, age=.6, **dw)
    s.dim = .35; s.face(low=False, brow=3, arms=False); s.bigbeard(.27, wide=1.6, point=.35, cards=170, split=1); y = s.cy - .02
    for x in (-.05, .05): s.braid([x, y - .05, s.bG[8, 11][2] + .012], [x * 1.25, y - .30, s.bG[12, 11][2] + .03], .017, ring='gold')
    s.trousers(to=.5); s.boots(top=.75); s.mailshirt(arms=.7); s.cuirass(col='steel', w=.2, fauld=2); s.armplates(upper=False, hands=None, trim='gold', w=.2); s.gloves(); s.waist(wid=.075, off=.024); s.helm('nasal', trim='gold', w=.2); s.cape(col='cape', L=.72); return s
@make
def smith(D, S):
    s = F(D, S, 'smith', {**DW, 'nose/nose-point-up': .6}, skin=2, age=.74, **dw)
    s.face(brow=3, arms=True); s.fringe(n=300); s.bigbeard(.2, wide=1.7, point=.6, cards=130); s.trousers(to=.5); s.boots(top=.6); s.shirt(arm=('UpperArm', .75)); s.panel('apron', 'leather', top=s.yy('Chest') + .10, low=s.shin(.35), a=.8, a1=1.2, w=.4); s.waist(wid=.06, off=.016); s.sleevecuff('belt', t0=.45); return s
@make
def wanderer(D, S):
    s = F(D, S, 'wanderer', {'nose/nose-scale-depth-incr': .5, 'nose/nose-hump-incr': .6, 'head/head-oval': .4}, scale=1.05, skin=2, age=.95, muscle=.45, weight=.42, height=.6)
    s.dim = .25; s.face(brow=3); s.hair('long01'); s.bigbeard(.36, wide=1.55, point=.7, thick=.026, cards=190); s.tights('legs', to=.9); s.boots(top=.4); s.robe(); s.mantle('cape', L=.24, off=.018); s.hood('cape'); return s
@make
def peasant(D, S):
    s = F(D, S, 'peasant', {'nose/nose-volume-incr': .4, 'chin/chin-prominent-incr': .4}, scale=1.0, skin=1, age=.6, muscle=.55, weight=.5, height=.48)
    s.face(brow=1, arms=False); s.hair('culturalibre_hair_02'); s.fluff(n=130, L=.04, wid=.014, lift=.2); s.beard(.022, n=330); s.trousers(to=.55); s.boots(top=.55); s.shirt(low=s.yy('Hips')); s.tunic(sleeves=True, over=.007); s.waist(); s.pouch(-1.1); s.hood_down('cape'); s.mantle('cape', L=.17, off=.014); return s
@make
def halfling(D, S):
    s = F(D, S, 'halfling', {'head/head-round': .7, 'head/head-fat-incr': .7, 'nose/nose-scale-vert-decr': .4, 'nose/nose-volume-incr': .9, '*ears/ear-shape-pointed': .55, '*ears/ear-scale-incr': .3, '*cheek/cheek-volume-incr': .8, 'mouth/mouth-angles-up': .7}, lid=.9, scale=.78, head=1.18, foot=1.22, hand=1.06, leg=.93, skin=1, age=.72, muscle=.45, weight=.88, height=.5)
    s.face(brow=0, feet=True, arms=True); s.hair('short02', push=.003); s.fluff(n=240, L=.04, curl=5, kinds=(2, 5), wid=.018, lift=.4); s.trousers(to=.3); s.shirt(low=s.yy('Hips') - .02, arm=('LowerArm', .3)); s.tunic('vest', sleeves=False, low=s.yy('Hips') - .045, open_=.05); s.waist(wid=.036); s.hat([(2.05, -.03), (2.0, -.034), (1.5, -.012), (1.07, .0), (1.05, .03), (1.0, .075), (.8, .10), (.4, .112), (0, .114)], 'straw', 'wood', y=.5); return s
@make
def king(D, S):
    s = F(D, S, 'king', {'nose/nose-hump-incr': .4, 'head/head-rectangular': .3}, scale=1.06, skin=2, age=.75, muscle=.6, weight=.62, height=.55)
    s.face(brow=0); s.hair('long01'); s.beard(.07, n=420, grav=1., wid=.017); s.tights('dark', to=.9); s.boots(top=.4); s.robe('robe'); s.waist(wid=.05, buckle='gold'); s.cape('cape', L=1.36, wide=1.6, fur='fur', folds=9); s.mantle('fur', 'fur', L=.13, off=.02); s.crown(); return s
EL = {'head/head-oval': .7, '*ears/ear-shape-pointed': 1.3, '*ears/ear-scale-vert-incr': 1.2, '*ears/ear-scale-incr': .7, '*ears/ear-wing-incr': 1.5, '*ears/ear-scale-depth-incr': .6, 'nose/nose-scale-horiz-decr': .4, '*cheek/cheek-bones-incr': .5, 'chin/chin-width-decr': .3}
@make
def elf(D, S):
    s = F(D, S, 'elf', EL, lid=1.1, scale=1.05, skin=0, age=.45, muscle=.5, weight=.38, height=.62)
    s.face(brow=1); s.hair('long01'); s.fluff(n=130, L=.16, wid=.018, lift=.05, sel=lambda c: c[:, 2] < s.hc[2] + .01); s.tights('legs', to=.9); s.boots(top=.5); s.robe('robe', 'linen'); s.crown('steel', n=5, y=.36, h=.018, gem='gem'); return s
@make
def elfguard(D, S):
    s = F(D, S, 'elfguard', EL, lid=1.1, scale=1.06, skin=0, age=.5, muscle=.6, weight=.42, height=.62)
    s.face(low=False, brow=1); s.hair('long01'); s.tights('legs', 'leather', to=.95); s.boots(top=.8); s.mailshirt(arms=.7); s.tunic('tunic', sleeves=False, push=.01); s.cuirass(col='bronze', kind='gold', fauld=1, off=.018); s.armplates(col='bronze', kind='gold', upper=False, hands=None, paul=.85); s.gloves(); s.waist(wid=.04, y=s.yy('Hips') + .04, off=.018); s.crown('gold', n=3, y=.36, h=.012); s.cape('cape', L=1.25); return s
@make
def elfess(D, S):
    s = F(D, S, 'elfess', EL, lid=.9, gender='female', scale=1.06, skin=0, age=.42, muscle=.4, weight=.42, height=.6)
    s.face(brow=2); s.hair('long01'); s.fluff(n=130, L=.2, wid=.018, lift=.04, sel=lambda c: c[:, 2] < s.hc[2] + .01); s.robe('robe', 'linen'); s.crown('steel', n=5, y=.36, h=.016); return s
OR = {'head/head-square': 1, 'chin/chin-prognathism-incr': 1.4, 'chin/chin-width-incr': 1.3, 'chin/chin-height-incr': .5, 'nose/nose-scale-horiz-incr': 1.5, 'nose/nose-volume-incr': .8, 'nose/nose-point-up': 1.2, 'nose/nose-scale-depth-decr': .5, 'nose/nose-compression-compress': .8, 'forehead/forehead-nubian-incr': 1.2, 'forehead/forehead-trans-backward': .7, 'mouth/mouth-scale-horiz-incr': 1.0, 'mouth/mouth-angles-down': .8, '*ears/ear-shape-pointed': 1.4, '*ears/ear-scale-incr': .6, '*eyes/eye-scale-decr': .5, '*eyes/eye-corner1-up': .3, '*cheek/cheek-bones-incr': .8, 'eyebrows/eyebrows-angle-down': 1., 'eyebrows/eyebrows-trans-down': 1., 'neck/neck-scale-horiz-incr': .8}
@make
def orc(D, S):
    s = F(D, S, 'orc', OR, lid=1.2, scale=1.13, head=1.12, hand=1.25, foot=1.15, leg=.93, skin=2, age=.7, muscle=1, weight=.8, height=.5)
    s.face(brow=None, arms=True, chest=True); s.tusks(); s.trousers('legs', 'leather', to=.6, w=.8); s.boots(top=.6, w=.8); s.panel('fur', 'fur', top=s.yy('Hips') + .05, low=s.shin(-.15), a=.8, a1=.9); s.panel('fur', 'fur', top=s.yy('Hips') + .05, low=s.shin(-.15), a=.8, a1=.9, back=True); s.waist(wid=.08, off=.022, buckle='steel', w=.9); s.sleevecuff('steel', 'steel', t0=.3, off=.014, w=1.); s.armplates(col='steel', w=1.2, upper=False, hands=None, paul=1.15, trim='steel'); s.strap(); return s
@make
def orc2(D, S):
    s = F(D, S, 'orc2', {**OR, 'nose/nose-hump-incr': 1}, lid=1.2, scale=1.16, head=1.1, hand=1.22, foot=1.15, leg=.93, skin=2, age=.6, muscle=1, weight=.75, height=.5)
    s.dim = .3; s.face(brow=None, low=False); s.tusks(.045); s.trousers('legs', 'leather', to=.6, w=.8); s.boots(top=.8, w=.8); s.mailshirt(arms=.6); s.cuirass(w=1.2, off=.026, fauld=2); s.armplates(w=1.2, paul=1.2, hands=None); s.legplates(w=1.2, feet=False, thigh=False); s.gloves(); s.waist(wid=.07, off=.024, buckle='steel', w=.9); s.helm('open', w=1.2); s.horns(L=.24); s.cape('cape', L=1.0, w=.6); return s
GB = {'nose/nose-scale-depth-incr': 1.8, 'nose/nose-point-down': 1.2, 'nose/nose-hump-incr': 1.6, 'nose/nose-scale-vert-incr': .8, '*ears/ear-shape-pointed': 1.8, '*ears/ear-scale-incr': 1.9, '*ears/ear-wing-incr': 1.6, 'head/head-invertedtriangular': .8, 'chin/chin-prominent-incr': 1.4, 'chin/chin-width-decr': .8, 'mouth/mouth-scale-horiz-incr': 1.5, 'mouth/mouth-angles-up': 1., '*eyes/eye-scale-incr': .9, '*cheek/cheek-volume-decr': .9, 'forehead/forehead-trans-backward': .6}
@make
def goblin(D, S):
    s = F(D, S, 'goblin', GB, lid=.3, scale=.70, head=1.38, hand=1.35, foot=1.35, leg=.86, skin=2, age=.7, muscle=.5, weight=.25, height=.45)
    s.face(brow=None, feet=True, arms=True, chest=True); s.trousers(to=.25, w=.8); s.tunic('vest', 'leather', sleeves=False, low=s.yy('Hips') - .03, open_=.09, over=.007, w=.9); s.waist(wid=.05, buckle='steel', w=.9); s.pouch(1.0); s.strap(); s.sleevecuff('belt', t0=.5, w=.9); return s
@make
def goblin2(D, S):
    s = F(D, S, 'goblin2', {**GB, 'head/head-fat-incr': .9, 'nose/nose-volume-incr': 1.4, 'nose/nose-scale-depth-incr': 1.1}, lid=.5, scale=.74, head=1.36, hand=1.3, foot=1.35, leg=.8, skin=2, age=.85, muscle=.4, weight=.95, height=.45)
    s.face(brow=None, feet=True, arms=True, chest=True); s.trousers(to=.25, w=.8); s.tunic('tunic', 'wool', sleeves=False, low=s.yy('UpperLegL') - .06, over=.007, w=.9); s.waist(wid=.06, buckle='steel', w=.9); s.hat([(1.1, -.02), (1.08, .0), (1.02, .04), (.86, .08), (.6, .13), (.34, .19), (.14, .24), (0, .26)], 'cape', y=.62, tip=(.02, 0, -.12)); s.mantle('cape', L=.14, jag=1); return s
def slim(men): # лишние треугольники убрать там, где форма от этого не меняется
    lib = os.environ.get('MESHOPT')
    if not lib: print('MESHOPT не задан, без упрощения'); return
    import subprocess, tempfile; J, B, o, who = [], [], 0, []
    for s in men:
        for p in s.parts:
            if len(p['T']) < 220 or (p['k'] == 1 and len(p['V']) > len(p['T']) * 1.1) or p['k'] == 2: continue
            a = [p['V'].astype('<f4').tobytes(), np.concatenate([p['N'], p['uv'] if p['k'] < 9 and p['uv'].max() < 2 else p['uv'] * 0], 1).astype('<f4').tobytes(), p['T'].astype('<u4').tobytes()]; q = [o, o + len(a[0]), o + len(a[0]) + len(a[1])]; J.append(dict(p=q[0], a=q[1], i=q[2], n=len(p['V']), t=p['T'].size, min=.12, err=(.0016 if p['k'] == 0 else .0024) * s.k)); B += a; o = q[2] + len(a[2]); who.append(p)
    j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4)
    with tempfile.TemporaryDirectory() as d:
        open(d + '/i', 'wb').write(struct.pack('<I', len(j)) + j + b''.join(B)); subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'simple.mjs'), lib, d + '/i', d + '/o'], check=True); b = open(d + '/o', 'rb').read()
    n = struct.unpack('<I', b[:4])[0]; was = now = 0
    for p, (a, c) in zip(who, json.loads(b[4:4 + n])):
        T = np.frombuffer(b, '<u4', c, 4 + n + a).reshape(-1, 3).astype(int); was += len(p['T']); now += len(T); u = np.unique(T); m = np.full(len(p['V']), -1); m[u] = np.arange(len(u)); p['T'] = m[T]
        for k in ('V', 'W', 'uv', 'N', 'ao'): p[k] = p[k][u]
    print(men[0].name if len(men) == 1 else 'все', 'упрощение', was, '->', now)
def pack(men, clips, out):
    blobs, off = [], 0
    def put(a):
        nonlocal off; b = a.tobytes(); b += b'\0' * (-len(b) % 4); blobs.append(b); o = off; off += len(b); return o
    J = {'bones': NAMES, 'par': PAR, 'clips': {}, 'men': {}}
    for n, (tm, rot, pos) in clips.items(): J['clips'][n] = {'d': tm[-1], 'n': len(tm), 'rot': {k: put(np.round(v * 32767).astype('<i2')) for k, v in rot.items()}, 'pos': put(pos.astype('<f4'))}
    for s in men:
        V = np.concatenate([p['V'] for p in s.parts]); n = len(V); lo, hi = V.min(0), V.max(0); q = np.round((V - lo) / (hi - lo) * 65535).astype('<u2'); N = np.concatenate([p['N'] for p in s.parts]); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); W = np.concatenate([p['W'] for p in s.parts]); o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); w = np.round(w * 255).astype(int); w[:, 0] += 255 - w.sum(1); o = np.where(w > 0, o, 0); uv = np.concatenate([np.where(p['k'] >= 10, p['uv'] * [0, 1], p['uv'] if p['uv'].max() < 2 else p['uv'] * 0 + [0, 0]) for p in s.parts]); own = [9 if p['k'] == 1 and p['uv'].max() > 2 else p['k'] for p in s.parts]; cols = []; [cols.append(p['col']) for p in s.parts if p['col'] not in cols]; kd = np.concatenate([np.full(len(p['V']), k, 'u1') for p, k in zip(s.parts, own)]); ci = np.concatenate([np.full(len(p['V']), cols.index(p['col']), 'u1') for p in s.parts]); ao = np.concatenate([p['ao'] for p in s.parts]); T, b = [], 0
        for p in s.parts: T.append(p['T'] + b); b += len(p['V'])
        T = np.concatenate(T).reshape(-1); assert n < 65536
        dl = lambda a: np.diff(a, axis=0, prepend=np.zeros((1,) + a.shape[1:], a.dtype)).astype(a.dtype) # разности сжимаются лучше
        J['men'][s.name] = dict(n=n, t=len(T), lo=lo.tolist(), hi=hi.tolist(), cols=cols, J=np.round(s.J, 5).tolist(), B=[np.round(mq(b), 5).tolist() for b in s.B], r=round(float(s.r), 5), ank=round(float(s.ank), 5), p=put(dl(q).T.copy()), nr=put(dl(np.round(N * 127).astype('i1')).T.copy()), uv=put(dl(np.round(np.clip(uv, 0, 1) * 65535).astype('<u2')).T.copy()), kd=put(kd), ci=put(ci), ao=put(np.round(ao * 255).astype('u1')), si=put(o.astype('u1').T.copy()), sw=put(w.astype('u1').T.copy()), ix=put(dl(T.astype('<u2'))))
        print(s.name.ljust(10), 'точек', n, 'треугольников', len(T) // 3, 'рост', (s.P[:13380, 1].max()).round(2))
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); raw = struct.pack('<I', len(j)) + j + b''.join(blobs); z = gzip.compress(raw, 9); open(out, 'wb').write(z); print('сырой', len(raw) // 1024, 'КБ, сжатый', len(z) // 1024, 'КБ')
def clips(S):
    out = {}
    for n, src in CLIPS.items():
        d = max(v[0][-1] for v in S.clips[src].values()); m = int(round(d * FPS)) + 1; tm = np.linspace(0, d, m); rot = {k: [] for k in NAMES if k != 'Jaw'}; pos = []
        for t in tm:
            Wd = S.world(src, t); R = {k: Wd[k][:3, :3] / np.linalg.norm(Wd[k][:3, 0]) for k in Wd}; pos.append(Wd['Body'][:3, 3])
            for S_, g in (('.L', -1), ('.R', 1)): c_, s_ = np.cos(.40), np.sin(.40) * g; Z = np.array([[c_, -s_, 0], [s_, c_, 0], [0, 0, 1]]); R['Shoulder' + S_] = R['Chest'] @ Z @ R['Chest'].T @ R['Shoulder' + S_] # руки внизу, ключицы ниже
            for i, k in enumerate(NAMES):
                if k == 'Jaw': continue
                a = R[SRCN[i]]; p = NAMES[PAR[i]] if PAR[i] >= 0 else None; a = a if p is None else R[SRCN[PAR[i]]].T @ a; rot[k].append(mq(a))
        for k in rot:
            q = np.array(rot[k])
            for i in range(1, m): q[i] = q[i] if q[i] @ q[i - 1] >= 0 else -q[i]
            rot[k] = q[:1] if np.abs(q - q[0]).max() < .002 else q
        out[n] = (tm, rot, np.array(pos)); print(n, d.round(2), m, 'подвижных костей', sum(len(v) > 1 for v in rot.values()))
    return out
def work(k): m = MADE[k](D, S); slim([m]); m.D = None; return m
if __name__ == '__main__':
    t = time.time(); D = Data(sys.argv[1]); S = Src(sys.argv[2]); who = sys.argv[4:] or list(MADE)
    import multiprocessing as mp # каждого жителя собирает отдельный процесс
    with mp.get_context('fork').Pool(min(4, os.cpu_count() or 1)) as pool: men = pool.map(work, who, 1)
    pack(men, clips(S), sys.argv[3]); print(round(time.time() - t, 1), 'с')
