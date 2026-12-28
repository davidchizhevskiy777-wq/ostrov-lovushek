
/* ---------- 05. Сборщик геометрии: всё статичное сливается по материалам и кварталам ---------- */
const FACES = {
  px: b => [b[1], b[2], b[5], 0, 0, -1, 0, 1, 0, 1, 0, 0, b[5] - b[4], b[3] - b[2]], nx: b => [b[0], b[2], b[4], 0, 0, 1, 0, 1, 0, -1, 0, 0, b[5] - b[4], b[3] - b[2]],
  pz: b => [b[0], b[2], b[5], 1, 0, 0, 0, 1, 0, 0, 0, 1, b[1] - b[0], b[3] - b[2]], nz: b => [b[1], b[2], b[4], -1, 0, 0, 0, 1, 0, 0, 0, -1, b[1] - b[0], b[3] - b[2]],
  py: b => [b[0], b[3], b[5], 1, 0, 0, 0, 0, -1, 0, 1, 0, b[1] - b[0], b[5] - b[4]], ny: b => [b[0], b[2], b[4], 1, 0, 0, 0, 0, 1, 0, -1, 0, b[1] - b[0], b[5] - b[4]]
};
const SIDES = ['px', 'nx', 'pz', 'nz'], ALLF = ['px', 'nx', 'pz', 'nz', 'py', 'ny'], NOBOT = ['px', 'nx', 'pz', 'nz', 'py'];
const _v = V3(0, 0, 0), _w = V3(0, 0, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _nm = new THREE.Matrix3();
const WHITE = [1, 1, 1];
const hex = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
class Batch {
  constructor(chunk) { this.k = chunk; this.m = new Map(); }
  buf(mat, x, z) { const id = `${mat}|${Math.floor(x / this.k)}|${Math.floor(z / this.k)}`; let b = this.m.get(id); if (!b) this.m.set(id, b = { mat, p: [], n: [], u: [], c: [], i: [], a: mat === 'ao' }); return b; }
  /* прямоугольник: угол o, направления r и u (единичные), нормаль, размеры w × h */
  quad(mat, ox, oy, oz, rx, ry, rz, ux, uy, uz, nx, ny, nz, w, h, uv, tint = WHITE) {
    const b = this.buf(mat, ox + rx * w / 2, oz + rz * w / 2), s = b.p.length / 3;
    b.p.push(ox, oy, oz, ox + rx * w, oy + ry * w, oz + rz * w, ox + rx * w + ux * h, oy + ry * w + uy * h, oz + rz * w + uz * h, ox + ux * h, oy + uy * h, oz + uz * h);
    for (let i = 0; i < 4; i++) { b.n.push(nx, ny, nz); b.c.push(tint[0], tint[1], tint[2]); if (b.a) b.c.push(1); }
    b.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); b.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  /* o: only (список граней), tint, rect (UV в атласе), top (верх фасада для ровных этажей), seed */
  box(mat, x0, x1, y0, y1, z0, z1, o = {}) {
    const b = [x0, x1, y0, y1, z0, z1], T = META[mat];
    for (const f of o.only || ALLF) {
      const [ox, oy, oz, rx, ry, rz, ux, uy, uz, nx, ny, nz, w, h] = FACES[f](b); if (w <= 0 || h <= 0) continue;
      let uv;
      if (o.rect) uv = o.rect;
      else if (T && T.cw) { const n = Math.max(1, Math.round(w / T.cw)), s = (o.seed || 0) % T.c, t = o.top ?? y1; uv = [s / T.c, (y0 - t) / (T.fh * T.f), (s + n) / T.c, (y1 - t) / (T.fh * T.f)]; }
      else { const u0 = (ox * rx + oz * rz) / T, v0 = (oy * uy + oz * uz) / T; uv = [u0, v0, u0 + w / T, v0 + h / T]; }
      this.quad(mat, ox, oy, oz, rx, ry, rz, ux, uy, uz, nx, ny, nz, w, h, uv, o.tint);
    }
  }
  geo(mat, g, mtx, tint = WHITE, us = 1, vs = 1) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; mtx = mtx || _m.identity();
    _v.setFromMatrixPosition(mtx); const b = this.buf(mat, _v.x, _v.z), s = b.p.length / 3; _nm.getNormalMatrix(mtx);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(mtx); b.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize(); b.n.push(_v.x, _v.y, _v.z);
      b.u.push(u ? u.getX(i) * us : 0, u ? u.getY(i) * vs : 0); b.c.push(tint[0], tint[1], tint[2]);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(s + g.index.getX(i)); else for (let i = 0; i < p.count; i++) b.i.push(s + i);
  }
  cyl(mat, x, y0, y1, z, r0, r1 = r0, o = {}) { // вертикальный цилиндр или конус
    const T = typeof META[mat] === 'number' ? META[mat] : 1, g = cylGeo(o.seg || 14, r1 / Math.max(r0, .0001), o.open);
    _m.makeScale(r0, y1 - y0, r0).setPosition(x, (y0 + y1) / 2, z); this.geo(mat, g, _m, o.tint, TAU * r0 / T, (y1 - y0) / T);
  }
  rod(mat, a, b, r, tint, seg = 6) { // труба между двумя точками
    _v.subVectors(b, a); const l = _v.length(); _q.setFromUnitVectors(_w.set(0, 1, 0), _v.divideScalar(l)); const m = new THREE.Matrix4().compose(V3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), _q, V3(r, l, r));
    const T = typeof META[mat] === 'number' ? META[mat] : 1; this.geo(mat, cylGeo(seg, 1), m, tint, TAU * r / T, l / T);
  }
  build(parent, o = {}) {
    const out = [];
    for (const b of this.m.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, b.a ? 4 : 3)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, M[b.mat]), flat = b.mat === 'ao' || b.mat === 'decal';
      m.castShadow = !flat && o.cast !== false; m.receiveShadow = b.mat !== 'ao' && o.receive !== false;
      if (flat) m.renderOrder = b.mat === 'ao' ? 1 : 2;
      m.matrixAutoUpdate = !!o.dynamic; parent.add(m); out.push(m);
    }
    this.m.clear(); return out;
  }
}
const _cg = new Map();
function cylGeo(seg, k, open) { const id = seg + '|' + k.toFixed(3) + (open ? 'o' : ''); let g = _cg.get(id); if (!g) _cg.set(id, g = new THREE.CylinderGeometry(k, 1, 1, seg, 1, !!open)); return g; }
