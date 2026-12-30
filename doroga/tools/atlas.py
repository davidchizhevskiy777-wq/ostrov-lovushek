# Картинки для людей: кожа (три возраста лица, кисти, стопы, тело) и волосы (яркость в R, прозрачность в G).
import numpy as np
from PIL import Image, ImageFilter
SW, SH = 2048, 1280; HEAD = (.622, .165, 1., .862); BODY = (0., 0., .76, .86); HAND = (.36, .79, .775, 1.); FOOT = (0., .82, .40, 1.) # в долях исходной картинки, y сверху вниз
def cells(k): return [(HEAD, (512 * k, 0, 512, 942)), (HAND, (0, 942, 640, 338)), (FOOT, (640, 942, 640, 338)), (BODY, (1536, 0, 512, 560))]
def skin_uv(uv, k, own):
    x, y = uv[:, 0], 1 - uv[:, 1]; out = np.zeros_like(uv); C = cells(k)
    for i, (r, (px, py, w, h)) in enumerate(C):
        m = own == i; out[m, 0] = (px + 2 + np.clip((x[m] - r[0]) / (r[2] - r[0]), 0, 1) * (w - 4)) / SW; out[m, 1] = 1 - (py + 2 + np.clip((y[m] - r[1]) / (r[3] - r[1]), 0, 1) * (h - 4)) / SH
    return out
def build_skin(tx, out):
    A = Image.new('RGB', (SW, SH), (214, 170, 140)); names = ['skin_young_caucasian_male2.jpg', 'skin_middleage_caucasian_male.jpg', 'skin_old_caucasian_male.jpg']
    ref = None
    for k, n in [(1, names[1]), (0, names[0]), (2, names[2])]:
        im = Image.open(f'{tx}/{n}').convert('RGB'); W = im.size[0]; q = np.asarray(im, np.float32); m = q[int(.42 * W):int(.6 * W), int(.80 * W):int(.86 * W)].reshape(-1, 3).mean(0)
        if ref is None: ref = m # у всех возрастов один тон кожи, иначе лицо и руки разного цвета
        im = Image.fromarray(np.clip(q * (ref / m), 0, 255).astype('u1'))
        for i, (r, (px, py, w, h)) in enumerate(cells(k)):
            if i and k != 1: continue
            A.paste(im.crop([int(round(v * W)) for v in r]).resize((w, h), Image.LANCZOS), (px, py))
    A.save(out + '/folk_skin.webp', quality=86, method=6); return A
HC = {'hair_short02': (0, 0), 'hair_culturalibre_hair_02': (1, 0), 'hair_long01': (0, 1)}; HC['hair_short04'] = HC['hair_short02']
def hair_uv(name): cx, cy = HC[name]; return lambda uv: np.stack([(cx + np.clip(uv[:, 0], .002, .998)) / 2, 1 - (cy + np.clip(1 - uv[:, 1], .002, .998)) / 2], 1)
def card_uv(k, u, v): return np.stack([.5 + (k + .06 + u * .88) * .0625, .5 - (.004 + v * .49)], -1) # k: 0..5 пряди
def brow_uv(uv): return np.stack([.875 + np.clip(uv[:, 0], .01, .99) * .125, .5 - np.clip(1 - uv[:, 1], .01, .99) * .125], 1)
def build_hair(tx, out):
    A = np.zeros((1024, 1024, 3), np.float32); r = np.random.default_rng(5)
    def put(L, a, x, y, amp=.17): h, w = L.shape; m = L[a > .6].mean(); s = L[a > .6].std(); L = np.clip(.55 + (L - m) / max(s, .01) * amp, .06, 1); b = Image.fromarray((L * a * 255).astype('u1')).filter(ImageFilter.GaussianBlur(5)); c = Image.fromarray((a * 255).astype('u1')).filter(ImageFilter.GaussianBlur(5)); F = np.asarray(b, np.float32) / np.maximum(np.asarray(c, np.float32), 1); F = np.where(np.asarray(c) > 2, F, .5); L = np.where(a > .5, L, L * a * 2 + F * (1 - np.minimum(1, a * 2))); A[y:y + h, x:x + w, 0] = L; A[y:y + h, x:x + w, 1] = a
    for n, (cx, cy) in HC.items():
        if n == 'hair_short04': continue
        im = np.asarray(Image.open(f'{tx}/{n}.png').convert('RGBA').resize((512, 512), Image.LANCZOS), np.float32) / 255; put(im[..., :3].mean(2), im[..., 3], cx * 512, cy * 512, .25 if 'long' in n else .22)
    # пряди: шесть колонок 64x512, волоски рисуем сами
    for k in range(6):
        S = 4; L = np.zeros((512, 64 * S), np.float32); a = np.zeros_like(L); n = [46, 40, 34, 26, 54, 20][k]; y = np.arange(512)
        for i in range(n):
            x0 = r.normal(.5, .19); am = [.02, .05, .11, .05, .015, .14][k] * r.uniform(.5, 1.3); fr = [1.2, 2, 3.2, 1.6, 1, 4.5][k] * r.uniform(.8, 1.2); ph = r.uniform(0, 6.3) * (.25 if k in (2, 5) else 1); t = y / 511; e = r.uniform(.45, 1.02); x = (x0 + (.5 - x0) * t ** 2 * [.55, .5, .35, .75, .3, .3][k] + am * np.sin(ph + t * fr * 6.283) * np.minimum(1, t * 3)) * 64 * S; wd = r.uniform(1.2, 2.6) * S * .55; l = r.uniform(.3, 1)
            for yy in y[t < e]: q = wd * (1 - (t[yy] / e) ** 1.6 * .9); b, c = int(max(0, x[yy] - q)), int(min(64 * S, x[yy] + q + 1)); c = max(b, c); L[yy, b:c] = l * (.8 + .2 * np.sin(np.linspace(0, 3.14, max(0, c - b)))); a[yy, b:c] = 1
        a[:, :S * 2] = 0; a[:, -S * 2:] = 0; g = lambda M: M.reshape(512, 64, S).mean(2); aa = g(a); LL = g(L * a) / np.maximum(aa, .01); put(LL, np.clip(aa * 1.25, 0, 1), 512 + k * 64, 512)
    for i, n in enumerate(['eyebrows_eyebrow001', 'eyebrows_eyebrow006', 'eyebrows_eyebrow010', 'eyebrows_eyebrow012']): im = np.asarray(Image.open(f'{tx}/{n}.png').convert('RGBA').resize((128, 128), Image.LANCZOS), np.float32) / 255; put(im[..., :3].mean(2), im[..., 3], 896, 512 + i * 128)
    im = Image.fromarray((np.clip(A, 0, 1) * 255).astype('u1')); im.save(out + '/folk_hair.webp', quality=88, method=6); return im
if __name__ == '__main__':
    import sys, os; a = build_skin(sys.argv[1], sys.argv[2]); b = build_hair(sys.argv[1], sys.argv[2]); W = Image.new('RGB', (1700, 1000)); W.paste(a.resize((1000, 625)), (0, 0)); W.paste(b.resize((700, 700)), (1000, 0)); W.save(sys.argv[3]); print([os.path.getsize(f'{sys.argv[2]}/{f}') // 1024 for f in ('folk_skin.webp', 'folk_hair.webp')])
