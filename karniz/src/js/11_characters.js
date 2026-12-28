
/* ---------- 11. Персонажи: четыре выкройки с разным силуэтом. Физика у всех одинаковая ---------- */
const dress = (t, L, c) => { // общая посадка: брюки, куртка, рукава, кисти
  const fl = c.loose ?? 1;
  t.skin(c.pm || 'r_cloth', L.pelvis, .83, 1.06, { col: c.pants });
  for (const s of ['l', 'r']) {
    t.skin(c.pm || 'r_cloth', L[s + 'leg'], c.ankle ?? .125, .985, { col: c.pantCol || c.pants, flut: y => (y < .42 && y > .16 ? .0024 : y < .8 ? .0012 : 0) * fl });
    t.skin('r_cloth', L[s + 'leg'], (c.ankle ?? .125) - .022, (c.ankle ?? .125) + .012, { col: c.pantCuff ?? c.pants, off: .003 }); t.skin(c.sock ? 'r_cloth' : 'r_skin', L[s + 'leg'], .06, .13, { col: c.sock ?? c.skin, off: -.004 });
    t.skin(c.jm || 'r_cloth', L[s + 'arm'], .962, 1.54, { col: c.sleeveCol || c.jk, flut: y => (y < 1.42 && y > 1.0 ? .0022 : 0) * fl }); t.skin('r_cloth', L[s + 'arm'], .940, .972, { col: c.cuff ?? c.jk, off: .004 });
    t.skin(c.openGlove || c.bareWrist ? 'r_skin' : 'r_gear', L[s + 'arm'], .895, .945, { col: c.openGlove || c.bareWrist ? c.skin : c.glove, off: -.003 });
  }
  t.skin(c.jm || 'r_cloth', L.torso, c.hem ?? .985, 1.515, { col: c.jk, off: .007, flut: y => (y < 1.10 ? (1.10 - y) * .034 : 0) * fl }); t.skin('r_cloth', L.torso, c.hem ?? .985, (c.hem ?? .985) + .034, { col: c.hemCol ?? c.jk, off: .011 });
  PART.hands(t, c);
};
const belt = (t, L, col, buckle) => { t.skin('r_gear', L.pelvis, .985, 1.018, { col, off: .006 }); t.put('hips', 'r_gear', rbox(.052, .036, .016, .005), 0, .042, -.118, buckle); };
const straps = (t, L, col, clip) => { // лямки рюкзака: по плечам, вниз по груди и под руку
  for (const k of [-1, 1]) { const q = u => .75 + k * u; t.band('r_gear', L.torso, [[q(.085), 1.494], [q(.095), 1.42], [q(.105), 1.33], [q(.14), 1.22], [q(.20), 1.15], [q(.29), 1.13]], .034, .016, col); t.band('r_gear', L.torso, [[k > 0 ? .25 - .085 : .25 + .085, 1.494], [k > 0 ? .25 - .09 : .25 + .09, 1.44]], .034, .014, col); t.put('chest', 'r_gear', rbox(.034, .03, .058, .008), k * .098, .286, -.002, col, -.1, 0, k * .1); t.put('chest', 'r_gear', rbox(.044, .026, .014, .004), k * .102, .07, -.136, clip, -.05); }
  t.band('r_gear', L.torso, [[.655, 1.372], [.845, 1.372]], .015, .021, col); t.put('chest', 'r_gear', rbox(.03, .022, .012, .004), 0, .132, -.156, clip);
};
const hangers = (t, col) => { for (const s of ['l', 'r']) { t.put(s + 'st', 'r_gear', rbox(.016, .12, .005, .002), 0, -.06, 0, col); t.put(s + 'st', 'r_gear', rbox(.02, .016, .009, .003), 0, -.124, 0, 0x8d949c); } };
const pull = (t, L, y0, y1, col) => { t.skin('r_gear', L.torso, y0, y1, { a0: .7445, a1: .7555, seg: 180, col, off: .0095 }); t.put('chest', 'r_refl', rbox(.009, .026, .006, .002), 0, y1 - 1.24 - .02, -.146, 0xd8dce0); };

/* Рюкзаки и спинки. Все крепятся к суставу pack: он пружинит на бегу */
const PACKS = {
  scout(t) { // «Искра»: бирюзовый рюкзак с рулоном сверху
    t.put('pack', 'r_cloth', rbox(.27, .33, .125, .05, 6), 0, -.13, .085, 0x1c6b74); t.put('pack', 'r_cloth', rbox(.205, .15, .05, .022, 4), 0, -.19, .16, 0x2a8791); t.put('pack', 'r_gear', rbox(.17, .008, .012, .003), 0, -.128, .187, 0x0f2f36); t.put('pack', 'r_cloth', cyl(.043, .043, .28, 18), 0, .068, .088, 0xff5a26, 0, 0, PI / 2); for (const k of [-1, 1]) { t.put('pack', 'r_cloth', cyl(.030, .044, .012, 18), k * .144, .068, .088, 0xd8431a, 0, 0, k * PI / 2); t.put('pack', 'r_gear', rbox(.02, .35, .134, .006), k * .085, -.12, .088, 0x14181e); t.put('pack', 'r_cloth', rbox(.04, .16, .08, .018), k * .148, -.2, .08, 0x185a62); }
    t.put('pack', 'r_glow', rbox(.12, .012, .008, .003), 0, -.045, .150, 0x38d6cc); t.put('pack', 'r_gear', caps(.018, .12), .152, -.12, .08, 0xe9e4d8); hangers(t, 0x14181e);
  },
  sling(t, L) { // «Стриж»: плоская сумка через плечо
    t.band('r_gear', L.torso, [[.665, 1.49], [.70, 1.40], [.755, 1.29], [.83, 1.18], [.93, 1.10], [1.05, 1.08], [1.15, 1.12]], .040, .015, 0x16181d); t.band('r_gear', L.torso, [[.335, 1.49], [.30, 1.42]], .040, .014, 0x16181d); t.put('chest', 'r_gear', rbox(.036, .028, .05, .008), -.098, .286, -.002, 0x16181d, -.1, 0, -.1); t.put('chest', 'r_refl', rbox(.048, .032, .012, .004), .018, .03, -.148, 0xcfd4da, 0, 0, .72);
    t.put('pack', 'r_tech', rbox(.21, .16, .075, .034, 6), .015, -.125, .062, 0x1d2026, 0, 0, .52); t.put('pack', 'r_cloth', rbox(.15, .085, .024, .01, 3), .02, -.13, .104, 0xc92a2a, 0, 0, .52); t.put('pack', 'r_refl', rbox(.13, .010, .006, .002), .005, -.095, .118, 0xf2f2f2, 0, 0, .52); hangers(t, 0x16181d);
  },
  spine(t) { // «Волна»: тонкий модуль вдоль позвоночника
    t.put('pack', 'r_gear', rbox(.10, .30, .038, .016, 5), 0, -.12, .042, 0x0c1a30); for (let i = 0; i < 4; i++) { t.put('pack', 'r_tech', rbox(.075 - i * .006, .046, .026, .009), 0, -.02 - i * .066, .064, 0x16294a); t.put('pack', 'r_glow', rbox(.044 - i * .004, .007, .006, .002), 0, -.02 - i * .066, .079, 0x25d8d0); } for (const k of [-1, 1]) t.put('pack', 'r_gear', rbox(.012, .20, .020, .004), k * .062, -.10, .046, 0x1d3558, 0, 0, k * .16);
  },
  core(t) { // «Контур»: жёсткий ранец с гранями
    t.put('pack', 'r_carb', rbox(.25, .29, .10, .022, 2), 0, -.125, .075, 0x9aa0a8); t.put('pack', 'r_gear', rbox(.20, .24, .036, .014, 2), 0, -.12, .132, 0x23262c); t.put('pack', 'r_gear', rbox(.26, .055, .108, .012, 2), 0, .022, .072, 0x2c3037); for (const k of [-1, 1]) { t.put('pack', 'r_refl', rbox(.012, .21, .006, .002), k * .074, -.12, .1515, 0xffc91f, 0, 0, k * .12); t.put('pack', 'r_gear', cyl(.026, .026, .20, 14), k * .137, -.15, .066, 0x3a3f47); t.put('pack', 'r_glow', cyl(.0275, .0275, .014, 14), k * .137, -.10, .066, 0xffc020); }
    t.put('pack', 'r_glow', rbox(.05, .012, .006, .002), 0, -.03, .151, 0xffc020); for (let i = 0; i < 3; i++) t.put('pack', 'r_gear', rbox(.09, .007, .010, .002), 0, -.16 - i * .022, .150, 0x101216); hangers(t, 0x101216);
  },
  /* --- из «Мастерской» --- */
  kurier(t) {
    t.put('pack', 'r_cloth', rbox(.30, .34, .13, .04, 5), 0, -.125, .092, 0xc79a34); t.put('pack', 'r_cloth', cyl(.052, .052, .30, 20), 0, .072, .092, 0xd8aa40, 0, 0, PI / 2); t.put('pack', 'r_cloth', rbox(.28, .05, .118, .02), 0, .05, .092, 0xb98c2a); t.put('pack', 'r_refl', rbox(.304, .030, .134, .006), 0, -.215, .092, 0xe6e9ec); for (const k of [-1, 1]) { t.put('pack', 'r_gear', rbox(.022, .22, .008, .003), k * .09, -.01, .160, 0x3b2c18); t.put('pack', 'r_refl', rbox(.030, .022, .012, .004), k * .09, -.07, .165, 0xd6dade); t.put('pack', 'r_cloth', rbox(.034, .15, .085, .014), k * .162, -.20, .09, 0xa87c22); }
    t.put('pack', 'r_cloth', rbox(.10, .07, .010, .004), 0, -.135, .160, 0x2b2f36); t.put('pack', 'r_cloth', rbox(.075, .014, .006, .002), 0, -.125, .167, 0xffffff); t.put('pack', 'r_cloth', rbox(.05, .010, .006, .002), -.0125, -.150, .167, 0xffffff); hangers(t, 0x3b2c18);
  },
  tehno(t) {
    t.put('pack', 'r_gear', rbox(.27, .33, .10, .034, 5), 0, -.125, .078, 0xe4e8ec); t.put('pack', 'r_gear', rbox(.21, .20, .04, .018, 3), 0, -.10, .132, 0x20262f); t.put('pack', 'r_glow', rbox(.15, .10, .008, .003), 0, -.085, .150, 0x1a7f92); for (let i = 0; i < 5; i++) t.put('pack', 'r_glow', rbox(.018, .012 + [3, 6, 4, 7, 5][i] * .008, .006, .002), -.052 + i * .026, -.122 + [3, 6, 4, 7, 5][i] * .004, .156, 0x5ff2ea);
    for (const k of [-1, 1]) { t.put('pack', 'r_gear', rbox(.030, .24, .07, .012), k * .146, -.13, .078, 0x9aa3ad); t.put('pack', 'r_glow', rbox(.006, .16, .010, .002), k * .1625, -.13, .078, 0x36e0d6); t.put('pack', 'r_gear', cyl(.006, .008, .17, 8), k * .105, .115, .06, 0x20262f, -.25, 0, -k * .12); } t.put('pack', 'r_glow', sph(.011, 8, 6), .115, .197, .038, 0xff5426); t.put('pack', 'r_glow', sph(.011, 8, 6), -.115, .197, .038, 0x5ff2ea); hangers(t, 0x20262f);
  },
  karbon(t) {
    t.last('r_carb', 'pack', [[.02, .13, .06, -.30], [.05, .138, .062, -.31], [.09, .13, .045, -.295], [.125, .105, .01, -.265], [.15, .07, -.04, -.22], [.165, .02, -.09, -.16]], 0xb8bdc6, { seg: 24, toe: false }); for (const k of [-1, 1]) { t.put('pack', 'r_carb', rbox(.012, .22, .10, .004), k * .118, -.10, .115, 0x8d939c, .22, k * .35, k * .12); t.put('pack', 'r_glow', rbox(.007, .17, .007, .002), k * .058, -.11, .158, 0xff6a24, .10, 0, k * .16); t.put('pack', 'r_gear', cyl(.020, .030, .09, 14), k * .055, -.30, .075, 0x5c626b); t.put('pack', 'r_glow', cyl(.018, .018, .006, 14), k * .055, -.346, .075, 0xff8a34); }
    t.put('pack', 'r_refl', rbox(.050, .014, .008, .003), 0, .030, .098, 0xd9dde2, -.4);
  }
};

const CHARS = {
  iskra: {
    n: 'ИСКРА', price: 0, tag: 'Первый на крыше', d: 'Лёгкая куртка, капюшон, тактический визор и бирюзовый рюкзак. Поправляет перчатки перед стартом.', acc: 0xff5a26, idle: 'iskra', scarf: 'iskra', pack: 'scout', neckR: 1,
    c: { jk: 0xece6d8, cuff: 0xff5426, hemCol: 0xff5426, pants: 0x222831, pantCuff: 0x2f3742, skin: 0x9a6a4e, glove: 0x20262f, finger: 0x2d3541, sock: 0x14181e, sleeve: 1.06, pant: 1.06, fold: 1.15 },
    shoes: { body: 0xff5a28, toe: 0xe8e2d4, sole: 0xf4f1ea, glow: 0xff5a24, lace: 0xf4f1ea, cuff: 0x2d3541, heel: 0x20262f, tread: 0x2d3541 },
    build(t, L, c) {
      dress(t, L, c); belt(t, L, 0x14181e, 0xff5426); pull(t, L, 1.02, 1.50, 0x20262f);
      t.skin('r_cloth', L.torso, 1.345, 1.405, { a0: .60, a1: .90, col: 0xff5426, off: .0105 }); t.skin('r_cloth', L.torso, 1.12, 1.34, { a0: .93, a1: 1.07, col: 0xd8d0bf, off: .0095 }); t.skin('r_cloth', L.torso, 1.12, 1.34, { a0: .43, a1: .57, col: 0xd8d0bf, off: .0095 });
      for (const k of [0, .5]) t.skin('r_cloth', L.torso, 1.06, 1.15, { a0: .75 - (k ? .19 : -.07), a1: .75 - (k ? .07 : -.19), col: 0xdcd4c4, off: .0115 });
      for (const [s, a] of [['l', .5], ['r', 0]]) { t.skin('r_cloth', L[s + 'arm'], 1.315, 1.352, { col: 0xff5426, off: .004 }); t.skin('r_refl', L[s + 'arm'], 1.296, 1.306, { col: 0xe8ecef, off: .004 }); t.put(s + 'el', 'r_gear', rbox(.066, .082, .03, .012), 0, -.004, .046, 0x2d3541); t.skin('r_cloth', L[s + 'leg'], .60, .76, { a0: a - .10, a1: a + .10, col: 0x2d3541, off: .013, th: .014 }); t.skin('r_gear', L[s + 'leg'], .735, .762, { a0: a - .108, a1: a + .108, col: 0x3a4452, off: .017 }); t.skin('r_cloth', L[s + 'leg'], .17, .60, { a0: a - .012, a1: a + .012, seg: 60, col: 0xff5426, off: .004 }); t.skin('r_gear', L[s + 'leg'], .445, .545, { a0: .64, a1: .86, col: 0x2f3742, off: .010, th: .012 }); }
      t.skin('r_skin', L.neck, 1.48, 1.63, { col: c.skin }); t.skin('r_cloth', L.neck, 1.535, 1.655, { col: 0xcfc6b4, off: .010 });
      t.put('head', 'r_skin', headGeo(.1), 0, .095, -.006, c.skin); t.put('head', 'r_cloth', shell(.107, 1.45, 1.62, 2.55), 0, .095, -.010, 0x2d3541, 0, 0, 0, .92, 1.10, 1.02);
      /* капюшон: купол, срезанный наклонной плоскостью, кант по срезу и складка за шеей; лицо видно спереди */
      const hq = 1.02, hr = .134; t.put('head', 'r_cloth', new THREE.SphereGeometry(hr, 34, 24, 0, TAU, hq, PI - hq), 0, .102, .012, c.jk, -PI / 2 - .20, 0, 0, .97, 1.10, 1.14); t.put('head', 'r_cloth', new THREE.SphereGeometry(hr - .008, 30, 12, 0, TAU, hq - .05, .5), 0, .102, .012, 0x3a3f49, -PI / 2 - .20, 0, 0, .97, 1.10, 1.14);
      { const d = hr * Math.cos(hq) * 1.10, ty = .102 - Math.sin(.20) * d, tz = .012 - Math.cos(.20) * d; t.put('head', 'r_cloth', new THREE.TorusGeometry(hr * Math.sin(hq), .0125, 12, 44), 0, ty, tz, 0xff5426, -.20, 0, 0, .97, 1.14, 1.2); }
      t.put('hood', 'r_cloth', sph(.085, 20, 14), 0, .035, .035, c.jk, .3, 0, 0, 1.25, .66, .72); t.put('hood', 'r_cloth', tor(.080, .017, PI, 20), 0, .025, .028, 0xd9d1c0, PI / 2, 0, 0, 1.1, .9, 1);
      /* тактический визор: рамка, линза, модули у висков */
      t.put('head', 'r_vis', shell(.113, 1.12, 1.12, 1.66), 0, .096, -.012, 0x47708a, 0, 0, 0, .95, 1.09, 1.05); t.put('head', 'r_gear', shell(.1155, 1.16, 1.07, 1.15), 0, .096, -.012, 0x171b21, 0, 0, 0, .95, 1.09, 1.05); t.put('head', 'r_gear', shell(.1152, 1.16, 1.63, 1.71), 0, .096, -.012, 0x171b21, 0, 0, 0, .95, 1.09, 1.05); t.put('head', 'r_glow', shell(.1170, .90, 1.655, 1.690), 0, .096, -.012, 0xff5a24, 0, 0, 0, .95, 1.09, 1.05); for (const k of [-1, 1]) t.put('head', 'r_gear', rbox(.016, .046, .05, .007), k * .101, .102, -.045, 0x20262f, 0, k * .25);
      for (const k of [-1, 1]) t.put('chest', 'r_cloth', caps(.0035, .09), k * .036, .19, -.134, 0xff5426, .12, 0, k * .06);
    }
  },
  strizh: {
    n: 'СТРИЖ', price: 100, tag: 'Всегда разогрет', d: 'Красная ветровка с белыми полосами, зауженные брюки, сумка через плечо и перчатки без пальцев. Не стоит на месте ни секунды.', acc: 0xe33a2e, idle: 'strizh', scarf: null, pack: 'sling', neckR: 1,
    c: { jk: 0xd42a26, cuff: 0xf4f2ee, hemCol: 0xa81d1c, pants: 0x15171b, pantCuff: 0x0f1013, skin: 0xc58d6a, glove: 0x1a1c21, openGlove: 1, sock: 0xf1efea, jm: 'r_tech', sleeve: .98, pant: .90, taper: .92, w: .97, fold: 1.3, ankle: .155 },
    shoes: { body: 0xf3f1ec, toe: 0xd42a26, sole: 0xf6f4ef, lace: 0xd42a26, cuff: 0xd42a26, heel: 0xd42a26, stripe: 0xd42a26, stripeMat: 'r_rub', nstripe: 3, tread: 0x15171b, tongue: 0xd42a26 },
    build(t, L, c) {
      dress(t, L, c); pull(t, L, 1.0, 1.52, 0xf4f2ee);
      for (const [s, a, k] of [['l', .5, -1], ['r', 0, 1]]) { for (const q of [-.035, .035]) t.skin('r_tech', L[s + 'arm'], .985, 1.475, { a0: a + q - .017, a1: a + q + .017, seg: 60, col: 0xf6f4f0, off: .0035 }); t.skin('r_cloth', L[s + 'leg'], .17, .93, { a0: a - .012, a1: a + .012, seg: 60, col: 0xd42a26, off: .003 }); t.skin('r_refl', L[s + 'leg'], .175, .255, { a0: .23, a1: .27, seg: 60, col: 0xd9dde2, off: .003 }); t.skin('r_tech', L.torso, 1.10, 1.16, { a0: .75 + k * .10 - .045, a1: .75 + k * .10 + .045, col: 0xb42320, off: .0105 }); }
      t.skin('r_tech', L.torso, 1.33, 1.445, { a0: .10, a1: .40, col: 0xf4f2ee, off: .0095 }); t.skin('r_tech', L.torso, 1.408, 1.432, { a0: .58, a1: .92, col: 0xf4f2ee, off: .0095 });
      /* воротник-стойка */
      const cl = { seg: 26, w: y => mixW('chest', 'neck', sstep(1.50, 1.60, y) * .5), s: prof([[1.485, .086, .078, 0, .012], [1.54, .080, .076, 0, .012], [1.60, .080, .080, 0, .008]]) }; t.skin('r_tech', cl, 1.488, 1.592, { a0: .775, a1: 1.725, seg: 26, col: c.jk, th: .010 }); t.skin('r_tech', cl, 1.578, 1.594, { a0: .775, a1: 1.725, seg: 26, col: 0xf4f2ee, off: .002, th: .012 });
      t.skin('r_skin', L.neck, 1.48, 1.655, { col: c.skin }); t.put('head', 'r_skin', headGeo(.1), 0, .095, -.006, c.skin);
      t.put('head', 'r_skin', rbox(.020, .034, .026, .009, 4), 0, .078, -.108, 0xc08864, -.28); t.put('head', 'r_skin', rbox(.040, .010, .012, .005, 3), 0, .035, -.092, 0xa8705a); for (const k of [-1, 1]) t.put('head', 'r_skin', sph(.021, 12, 10), k * .085, .088, .006, c.skin, 0, k * .3, 0, .42, 1.2, .85);
      /* короткие волосы: выбритые виски и зачёсанный верх */
      const hr = 0x191512; t.put('head', 'r_cloth', new THREE.SphereGeometry(.1045, 26, 14, 0, TAU, 0, PI * .43), 0, .098, .004, hr, .36, 0, 0, .90, 1.16, 1.04); t.put('head', 'r_cloth', shell(.1035, 1.35, 1.0, 2.05), 0, .098, .002, 0x2a221c, 0, PI, 0, .90, 1.12, 1.02);
      const Q = mulberry(9); for (let i = 0; i < 38; i++) { const u = (i % 7 - 3) / 3, v = (i / 7 | 0) / 5, x = u * .062, z = -.078 + v * .145, y = .098 + .118 * Math.sqrt(Math.max(0, 1 - (x / .092) ** 2 - (z / .115) ** 2)); t.put('head', 'r_cloth', new THREE.ConeGeometry(.017, .058 + Q() * .022, 6), x, y + .008, z, i % 3 ? hr : 0x2b2320, 1.05 + Q() * .3 - v * .1, 0, -u * .35); }
      t.put('head', 'r_vis', shell(.1125, .98, 1.30, 1.58), 0, .096, -.010, 0x2b2f38, 0, 0, 0, .93, 1.10, 1.05); t.put('head', 'r_gear', shell(.1140, 1.02, 1.26, 1.32), 0, .096, -.010, 0xd42a26, 0, 0, 0, .93, 1.10, 1.05); for (const k of [-1, 1]) t.put('head', 'r_gear', rbox(.006, .016, .085, .003), k * .0935, .108, -.032, 0x15171b, 0, k * .16);
      for (const s of ['l', 'r']) t.put(s + 'ha', 'r_refl', rbox(.006, .020, .040, .002), s === 'l' ? -.0185 : .0185, -.030, 0, 0xd42a26);
    }
  },
  volna: {
    n: 'ВОЛНА', price: 160, tag: 'Читает маршрут', d: 'Тёмно-синяя куртка с бирюзовым свечением, высокий воротник и две ленты за спиной. Спокойно выбирает линию перед прыжком.', acc: 0x25d8d0, idle: 'volna', scarf: null, pack: 'spine', neckR: 1.42, ribbons: true,
    c: { jk: 0x15274a, cuff: 0x0d1930, hemCol: 0x0d1930, pants: 0x101a2e, pantCuff: 0x0b1322, skin: 0xb98464, glove: 0x0d1930, finger: 0x15274a, sock: 0x0b1322, jm: 'r_tech', pm: 'r_tech', sleeve: .92, pant: .92, taper: .94, w: .94, hem: .905, fold: .7, handGlow: 0x25d8d0 },
    shoes: { mat: 'r_tech', body: 0x12213f, toe: 0x0a1424, sole: 0xdfe9ee, glow: 0x1fd2ca, lace: 0x25d8d0, cuff: 0x0d1930, hi: 1, strap: 0x25d8d0, tread: 0x0a1424 },
    build(t, L, c) {
      dress(t, L, c); const gl = 0x22d6ce;
      /* асимметричная застёжка и светящиеся швы */
      t.band('r_glow', L.torso, [[.655, 1.47], [.70, 1.38], [.765, 1.25], [.785, 1.10], [.79, .93]], .0075, .0105, gl); t.skin('r_tech', L.torso, 1.31, 1.50, { a0: .56, a1: .94, col: 0x1c3360, off: .0095 }); t.band('r_glow', L.torso, [[.10, 1.46], [.17, 1.33], [.25, 1.27], [.33, 1.33], [.40, 1.46]], .0075, .0105, gl);
      for (const [s, a, k] of [['l', .5, -1], ['r', 0, 1]]) { t.band('r_glow', L[s + 'arm'], [[a, 1.50], [a + k * .02, 1.36], [a, 1.20], [a - k * .04, 1.06], [a, .985]], .0075, .0045, gl, .004); t.skin('r_tech', L[s + 'arm'], 1.02, 1.12, { a0: a - .2, a1: a + .2, col: 0x1c3360, off: .005 }); t.band('r_glow', L[s + 'leg'], [[a, .86], [a + k * .03, .66], [a, .50], [a - k * .03, .34], [a, .18]], .0065, .0045, gl, .004); t.skin('r_tech', L[s + 'leg'], .43, .56, { a0: .62, a1: .88, col: 0x1c3360, off: .007 }); t.skin('r_gear', L.torso, .93, .975, { a0: .75 + k * .13 - .05, a1: .75 + k * .13 + .05, col: 0x0b1322, off: .016, th: .012 }); }
      belt(t, L, 0x0b1322, 0x25d8d0);
      const cl = { seg: 30, w: y => mixW('chest', 'neck', sstep(1.50, 1.62, y) * .75), s: prof([[1.475, .108, .092, 0, .010], [1.54, .094, .092, 0, .008], [1.62, .100, .106, 0, -.002], [1.67, .104, .114, 0, -.004]]) }; t.skin('r_tech', cl, 1.48, 1.655, { a0: .785, a1: 1.715, seg: 30, col: c.jk, th: .012 }); t.skin('r_glow', cl, 1.645, 1.654, { a0: .787, a1: 1.713, seg: 30, col: gl, off: .003, th: .004 }); t.skin('r_tech', cl, 1.48, 1.60, { a0: .70, a1: .80, col: 0x0d1930, off: -.006 });
      t.skin('r_cloth', L.neck, 1.48, 1.655, { col: 0x0b1322 });
      /* гладкий шлем-маска: каплевидный купол и цельный щиток */
      t.put('head', 'r_tech', headGeo(.1075), 0, .096, .002, 0x12213f); t.put('head', 'r_tech', sph(.07, 20, 14), 0, .135, .058, 0x12213f, .5, 0, 0, .92, .72, 1.25); t.put('head', 'r_vis', shell(.1175, 1.30, .86, 2.02, 34), 0, .096, -.002, 0x2a8f9c, 0, 0, 0, .885, 1.13, 1.05); t.put('head', 'r_glow', shell(.1186, 1.34, .835, .872, 34), 0, .096, -.002, gl, 0, 0, 0, .885, 1.13, 1.05);
      for (const k of [-1, 1]) { t.put('head', 'r_gear', cyl(.024, .028, .014, 20), k * .099, .092, .012, 0x0b1322, 0, 0, PI / 2); t.put('head', 'r_glow', tor(.016, .0025, TAU, 20), k * .1075, .092, .012, gl, 0, PI / 2); }
      t.put('hood', 'r_gear', rbox(.10, .022, .02, .008), 0, .045, .050, 0x0b1322);
    }
  },
  kontur: {
    n: 'КОНТУР', price: 220, tag: 'Проверил дважды', d: 'Графитовый шлем, карбоновые вставки, асимметричные наплечники и жёсткий ранец. Каждый раз проверяет снаряжение перед разбегом.', acc: 0xffc020, idle: 'kontur', scarf: null, pack: 'core', neckR: 1.12,
    c: { jk: 0x24272d, cuff: 0x15171b, hemCol: 0x15171b, pants: 0x1b1d22, pantCuff: 0x121317, skin: 0x8a5f48, glove: 0x15171b, finger: 0x24272d, sock: 0x121317, jm: 'r_tech', sleeve: 1.04, pant: 1.02, w: 1.05, fold: .8, knuckle: 0xa4aab3, handGlow: 0xffc020 },
    shoes: { mat: 'r_tech', body: 0x24272d, toe: 0x15171b, sole: 0x2c3037, glow: 0xffc020, lace: 0xffc91f, cuff: 0x15171b, hi: 1, strap: 0xffc91f, stripe: 0xffc91f, tread: 0x0e0f12, heel: 0xffc91f, tongue: 0xffc91f },
    build(t, L, c) {
      dress(t, L, c); const ye = 0xffc91f; pull(t, L, 1.0, 1.48, 0x0e0f12);
      t.skin('r_carb', L.torso, 1.26, 1.45, { a0: .575, a1: .735, col: 0xa4aab3, off: .013, th: .013 }); t.skin('r_carb', L.torso, 1.26, 1.45, { a0: .765, a1: .925, col: 0xa4aab3, off: .013, th: .013 }); t.skin('r_gear', L.torso, 1.10, 1.23, { a0: .60, a1: .90, col: 0x30343b, off: .010 }); for (const y of [1.125, 1.16, 1.195]) t.skin('r_gear', L.torso, y, y + .012, { a0: .61, a1: .89, col: 0x15171b, off: .0135 });
      t.skin('r_refl', L.torso, 1.065, 1.084, { col: ye, off: .0095 }); t.band('r_refl', L.torso, [[.60, 1.47], [.655, 1.25]], .010, .0165, ye); t.band('r_refl', L.torso, [[.20, 1.47], [.25, 1.12]], .012, .0100, ye);
      for (const [s, a, k] of [['l', .5, -1], ['r', 0, 1]]) { t.skin('r_refl', L[s + 'arm'], 1.285, 1.303, { col: ye, off: .004 }); t.skin('r_carb', L[s + 'arm'], .985, 1.125, { a0: a - .17, a1: a + .17, col: 0x9aa0a8, off: .010, th: .011 }); t.skin('r_carb', L[s + 'leg'], .435, .565, { a0: .63, a1: .87, col: 0x9aa0a8, off: .012, th: .014 }); t.skin('r_gear', L[s + 'leg'], .455, .485, { col: 0x0e0f12, off: .006 }); t.skin('r_refl', L[s + 'leg'], .245, .262, { col: ye, off: .004 }); t.skin('r_gear', L[s + 'leg'], .20, .40, { a0: .65, a1: .85, col: 0x2c3037, off: .008, th: .010 }); }
      /* наплечники: слева три пластины, справа одна */
      for (let i = 0; i < 3; i++) t.put('lsh', 'r_carb', new THREE.SphereGeometry(.098 - i * .006, 20, 8, PI * .5 - 1.25 + PI, 2.5, .30 + i * .34, .46), -.004, -.012 - i * .012, 0, i ? 0x9aa0a8 : 0xc0c5cc, 0, PI / 2 * 0, .55, 1.02, 1.02, 1.0); t.put('lsh', 'r_refl', new THREE.SphereGeometry(.1000, 20, 3, PI * 1.5 - 1.2, 2.4, .70, .07), -.004, -.012, 0, ye, 0, 0, .55, 1.02, 1.02, 1.0); t.put('rsh', 'r_carb', new THREE.SphereGeometry(.090, 20, 8, PI * .5 - 1.1, 2.2, .25, .75), .004, -.010, 0, 0x8d939c, 0, 0, -.5);
      belt(t, L, 0x0e0f12, ye); t.skin('r_gear', L.rleg, .70, .84, { a0: -.11, a1: .11, col: 0x2c3037, off: .026, th: .026 }); t.skin('r_gear', L.rleg, .762, .780, { col: 0x0e0f12, off: .007 }); t.put('hips', 'r_gear', rbox(.055, .07, .04, .012), -.155, -.005, .02, 0x2c3037);
      t.skin('r_cloth', L.neck, 1.48, 1.655, { col: 0x15171b, off: .008 }); const cl = { seg: 26, w: y => mixW('chest', 'neck', sstep(1.50, 1.60, y) * .5), s: prof([[1.48, .098, .086, 0, .010], [1.54, .084, .080, 0, .010], [1.575, .083, .082, 0, .008]]) }; t.skin('r_tech', cl, 1.485, 1.568, { col: 0x24272d, th: .012, edge: 1 });
      /* шлем */
      t.put('head', 'r_gear', sph(.119, 28, 20), 0, .106, .006, 0x3a3e46, 0, 0, 0, .93, 1.04, 1.10); t.put('head', 'r_gear', rbox(.205, .045, .20, .020, 4), 0, .148, -.012, 0x30343b, -.10); t.put('head', 'r_carb', rbox(.052, .030, .235, .010, 3), 0, .222, .008, 0xb0b5bd, .06); t.put('head', 'r_gear', rbox(.150, .070, .075, .024, 4), 0, .034, -.082, 0x2c3037, .12); for (let i = 0; i < 3; i++) t.put('head', 'r_gear', rbox(.050 - i * .008, .006, .010, .002), 0, .050 - i * .014, -.1215 + i * .001, 0x0e0f12);
      t.put('head', 'r_vis', shell(.1235, 1.08, 1.27, 1.70), 0, .106, .002, 0x7d6a34, 0, 0, 0, .90, 1.02, 1.08); t.put('head', 'r_refl', rbox(.010, .010, .20, .003), .078, .176, -.01, ye, -.10); for (const k of [-1, 1]) { t.put('head', 'r_gear', cyl(.034, .038, .020, 20), k * .108, .098, .012, 0x24272d, 0, 0, PI / 2); t.put('head', 'r_glow', cyl(.010, .010, .024, 12), k * .109, .098, .012, 0xffc020, 0, 0, PI / 2); } t.put('head', 'r_gear', cyl(.003, .004, .13, 8), -.112, .185, .040, 0x15171b, -.22, 0, .06); t.put('hood', 'r_gear', rbox(.09, .03, .03, .01), 0, .03, .04, 0x24272d);
    }
  }
};
const CHAR_IDS = Object.keys(CHARS);
