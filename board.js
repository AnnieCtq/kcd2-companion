/* The big board for the Chronicle of Bohemia: one long loop of blank steps.
 *
 * The steps carry no actions or icons on purpose: the scenario cards decide what
 * happens where a player lands. The same drawing is used on the table screen
 * (map on the PC) and for printing a physical board, so the two always match.
 *
 * Works in the browser (window.Board) and in Node (require("./board.js")),
 * which is how the tests and the print export use it. Everything is drawn from
 * a fixed seed, so the map comes out the same every time.
 */
(function (root) {
  "use strict";

  // The layout below is drawn on a 2400 × 1697 sketch and blown up by S, so the road
  // gets longer while the steps, towns and lettering keep their size.
  const S = 1.5;
  const K = 1.4;            // towns, banners, the title and the compass are drawn a little larger
  const W = 2400 * S;       // drawing units; the ratio matches A-series paper (√2)
  const H = Math.round(1697 * S);
  const STEPS = 180;        // number of steps round the loop, Start included
  const STEP_R = 27;        // radius of one step
  const DICE = { count: 2, sides: 6 }; // the default movement roll

  // The road: a closed loop through these points, Start first.
  const up = (pts) => pts.map(([x, y]) => [x * S, y * S]);
  const ROUTE = up([
    [230, 1430], [170, 1180], [250, 960], [180, 730], [240, 500], [210, 300], [380, 175],
    [640, 190], [800, 330], [760, 560], [900, 760], [1100, 700], [1130, 470], [1060, 270],
    [1230, 160], [1500, 190], [1640, 360], [1560, 560], [1700, 720], [1930, 660], [1960, 420],
    [2000, 210], [2220, 260], [2240, 560], [2150, 820], [2230, 1080], [2170, 1380], [1940, 1520],
    [1700, 1420], [1620, 1170], [1430, 1060], [1250, 1160], [1220, 1420], [1010, 1530],
    [780, 1420], [720, 1170], [560, 1050], [420, 1200], [470, 1460], [340, 1540],
  ]);

  // Places drawn beside the road, in drawing units.
  const PLACES = [
    { name: "Trosky Castle", sub: "where the road begins", kind: "castle", x: 625, y: 1350 },
    { name: "Tachov", sub: "farmers & millers", kind: "village", x: 330, y: 720 },
    { name: "Zhelejov", sub: "smithy & stud farm", kind: "village", x: 340, y: 1000 },
    { name: "Vidlák", sub: "fishermen's hamlet", kind: "village", x: 680, y: 310 },
    { name: "Semine", sub: "hunting lodge", kind: "church", x: 900, y: 600 },
    { name: "Sedletz", sub: "abbey & bone chapel", kind: "church", x: 1240, y: 290 },
    { name: "Bandit Ruins", sub: "best passed at noon", kind: "ruin", x: 1770, y: 320 },
    { name: "Kuttenberg", sub: "silver city of the realm", kind: "city", x: 2050, y: 590 },
    { name: "Maleshov", sub: "fortified manor", kind: "castle", x: 1840, y: 900 },
    { name: "Silver Mines", sub: "deep shafts, deeper debts", kind: "mine", x: 1980, y: 1360 },
    { name: "Nomad Camp", sub: "Cuman horse traders", kind: "camp", x: 870, y: 1160 },
  ].map((p) => Object.assign(p, { x: p.x * S, y: p.y * S }));

  // ---------- geometry ----------

  // Catmull-Rom spline through the route, as a dense polyline.
  function spline(points, perSeg = 40) {
    const n = points.length;
    const g = (i) => points[(i + n) % n];
    const out = [];
    for (let i = 0; i < n; i++) {
      const [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      for (let k = 0; k < perSeg; k++) {
        const t = k / perSeg, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    return out;
  }

  const POLY = spline(ROUTE);
  const LOOP_LENGTH = (() => {
    let L = 0;
    for (let i = 0; i < POLY.length; i++) {
      const a = POLY[i], b = POLY[(i + 1) % POLY.length];
      L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return L;
  })();

  // Evenly spaced points along the loop, starting at the first route point.
  function sample(count) {
    const pts = [];
    const step = LOOP_LENGTH / count;
    let target = 0, walked = 0;
    for (let i = 0; i < POLY.length && pts.length < count; i++) {
      const a = POLY[i], b = POLY[(i + 1) % POLY.length];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (target <= walked + seg && pts.length < count) {
        const t = seg ? (target - walked) / seg : 0;
        pts.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t });
        target += step;
      }
      walked += seg;
    }
    return pts;
  }

  const STEP_POINTS = sample(STEPS).map((p, i) => ({ i, x: round1(p.x), y: round1(p.y) }));

  function round1(n) { return Math.round(n * 10) / 10; }

  // Moving a token: the steps it passes through, and whether it went past Start.
  function advance(from, roll) {
    const n = STEPS;
    const start = ((Number(from) || 0) % n + n) % n;
    const r = Math.max(0, Math.floor(Number(roll) || 0));
    const pathIdx = [];
    for (let k = 1; k <= r; k++) pathIdx.push((start + k) % n);
    return { from: start, to: (start + r) % n, laps: Math.floor((start + r) / n), path: pathIdx };
  }

  function rollDice(rng = Math.random, dice = DICE) {
    const faces = Array.from({ length: dice.count }, () => 1 + Math.floor(rng() * dice.sides));
    return { faces, total: faces.reduce((a, b) => a + b, 0) };
  }

  // Where each token sits on its step, fanned out when several share one.
  function tokenOffsets(count) {
    if (count <= 1) return [[0, 0]];
    const r = STEP_R * 1.05;
    return Array.from({ length: count }, (_, k) => {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / count;
      return [round1(Math.cos(a) * r), round1(Math.sin(a) * r)];
    });
  }

  // ---------- drawing ----------

  function rng(seed) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  const R = rng(11);
  const f1 = (n) => round1(n);
  const escXml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function pathD(points, closed) {
    const n = points.length;
    const g = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${f1(points[0][0])},${f1(points[0][1])}`;
    const lim = closed ? n : n - 1;
    for (let i = 0; i < lim; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      d += ` C${f1(p1[0] + (p2[0] - p0[0]) / 6)},${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)},${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])},${f1(p2[1])}`;
    }
    return d + (closed ? "Z" : "");
  }

  function distToRoad(x, y) {
    let best = Infinity;
    for (let i = 0; i < POLY.length; i += 2) {
      const d = Math.hypot(POLY[i][0] - x, POLY[i][1] - y);
      if (d < best) best = d;
    }
    return best;
  }

  const placePoint = (p) => [p.x, p.y];

  // Areas kept clear of trees and hills: places, the title, the compass.
  const TITLE = { x: 1150 * S, y: 900 * S, w: 560, h: 150 };
  const COMPASS = { x: 2280 * S, y: 1575 * S };
  const keepClear = () => [
    ...PLACES.map((p) => { const [x, y] = placePoint(p); return { x, y: y + 20 * K, r: (p.kind === "city" ? 170 : 110) * K }; }),
    { x: TITLE.x, y: TITLE.y, r: 300 * K }, { x: 955 * S, y: 430 * S, r: 90 },
    { x: COMPASS.x, y: COMPASS.y, r: 90 * K },
  ];
  const RIVER = up([[1040, -30], [990, 180], [1180, 330], [1000, 560], [1020, 860], [1300, 820], [1420, 920], [1330, 1200], [1450, 1450], [1400, 1740]]);
  const PONDS = [[560, 760, 80, 40], [1880, 1100, 70, 34]].map(([x, y, rx, ry]) => [x * S, y * S, rx * S, ry * S]);
  function distToSegs(x, y, pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const L2 = (bx - ax) ** 2 + (by - ay) ** 2;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2));
      best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    }
    return best;
  }
  const clearOf = (x, y, pad) => keepClear().every((c) => Math.hypot(c.x - x, c.y - y) > c.r + pad) &&
    distToSegs(x, y, RIVER) > 60 + pad && PONDS.every(([cx, cy, rx, ry]) => Math.hypot((x - cx) / (rx + 30 + pad), (y - cy) / (ry + 30 + pad)) > 1);

  const ink = 'stroke="var(--ink)"';

  function tree(x, y, s, conifer) {
    if (conifer) return `<path d="M${f1(x)},${f1(y - s * 2.2)} L${f1(x + s * 0.8)},${f1(y)} L${f1(x - s * 0.8)},${f1(y)}Z" fill="var(--forest)" stroke="var(--forest2)" stroke-width="1.2"/>`;
    return `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x)}" y2="${f1(y + s * 0.5)}" stroke="var(--ink2)" stroke-width="1.6"/>` +
      `<circle cx="${f1(x)}" cy="${f1(y - s * 0.6)}" r="${f1(s)}" fill="var(--forest)" stroke="var(--forest2)" stroke-width="1.3"/>` +
      `<path d="M${f1(x - s * 0.5)},${f1(y - s * 0.9)} q${f1(s * 0.3)},${f1(-s * 0.3)} ${f1(s * 0.6)},0" stroke="var(--forest2)" fill="none" stroke-width="1"/>`;
  }

  function hill(x, y, s) {
    let out = `<path d="M${f1(x - s)},${f1(y)} Q${f1(x - s * 0.3)},${f1(y - s * 1.3)} ${f1(x)},${f1(y - s * 1.1)} Q${f1(x + s * 0.4)},${f1(y - s * 1.2)} ${f1(x + s)},${f1(y)}" fill="var(--hill)" ${ink} stroke-width="1.6" stroke-linejoin="round"/>`;
    for (let i = 0; i < 4; i++) out += `<line x1="${f1(x + s * 0.1 + i * s * 0.15)}" y1="${f1(y - s * 0.9 + i * s * 0.18)}" x2="${f1(x + s * 0.2 + i * s * 0.18)}" y2="${f1(y - s * 0.75 + i * s * 0.2)}" ${ink} stroke-width="1" opacity=".6"/>`;
    return out;
  }

  function banner(x, y, label, sub) {
    const w = label.length * 13 + 36;
    let out = `<g transform="translate(${f1(x)},${f1(y)}) scale(${K})">`;
    out += `<path d="M${-w / 2 - 16},5 l12,-10 l0,22 l-12,-2 l10,-5z M${w / 2 + 16},5 l-12,-10 l0,22 l12,-2 l-10,-5z" fill="var(--ink2)" ${ink} stroke-width="1"/>`;
    out += `<rect x="${-w / 2}" y="-14" width="${w}" height="32" rx="4" fill="var(--paper)" ${ink} stroke-width="1.8"/>`;
    out += `<text x="0" y="9" font-size="23" text-anchor="middle" class="sc">${escXml(label)}</text>`;
    if (sub) out += `<text x="0" y="42" font-size="17" text-anchor="middle" font-style="italic" class="halo" style="fill:var(--ink2)">${escXml(sub)}</text>`;
    return out + "</g>";
  }

  const house = (dx, dy, s = 1) =>
    `<rect x="${f1(dx - 10 * s)}" y="${f1(dy - 8 * s)}" width="${f1(20 * s)}" height="${f1(15 * s)}" fill="var(--paper)" ${ink} stroke-width="1.8"/>` +
    `<path d="M${f1(dx - 13 * s)},${f1(dy - 8 * s)} L${f1(dx)},${f1(dy - 20 * s)} L${f1(dx + 13 * s)},${f1(dy - 8 * s)}Z" fill="var(--title)" fill-opacity=".85" ${ink} stroke-width="1.8"/>`;

  function placeSvg(p) {
    const [x, y] = placePoint(p);
    let g = `<g transform="translate(${f1(x)},${f1(y)}) scale(${K})" filter="url(#shadow)">`;
    const st = `fill="var(--paper)" ${ink} stroke-width="2.4" stroke-linejoin="round"`;
    if (p.kind === "castle") {
      g += `<g transform="scale(1.25)"><path d="M-46,10 L-30,-24 L-14,-6 L0,-30 L18,-8 L30,-20 L46,10Z" fill="var(--hill)" ${ink} stroke-width="2"/>`;
      g += `<path d="M-30,-24 v-38 h-4 v-8 h6 v4 h4 v-4 h6 v4 h4 v-4 h6 v8 h-4 v38" ${st}/>`;
      g += `<path d="M18,-8 v-46 h-5 v-8 h5 v4 h4 v-4 h5 v4 h4 v-4 h5 v8 h-5 v46" ${st}/>`;
      g += `<path d="M-34,-70 l8,-14 l8,14" fill="var(--title)" ${ink} stroke-width="1.5"/>`;
      g += `<line x1="26" y1="-70" x2="26" y2="-90" ${ink} stroke-width="1.5"/><path d="M26,-90 l14,4 l-14,5z" fill="var(--title)"/>`;
      g += `<rect x="-24" y="-50" width="4" height="7" fill="var(--ink)"/><rect x="24" y="-40" width="4" height="7" fill="var(--ink)"/></g>`;
    } else if (p.kind === "village" || p.kind === "church") {
      [[-26, 0], [0, -10], [24, 2], [-9, 12]].forEach(([dx, dy]) => { g += house(dx, dy); });
      if (p.kind === "church") {
        g += `<rect x="36" y="-30" width="13" height="38" ${st}/><path d="M33,-30 L42.5,-50 L52,-30Z" fill="var(--ink2)" ${ink} stroke-width="1.8"/>`;
        g += `<path d="M42.5,-50v-10M38.5,-56h8" ${ink} stroke-width="1.8"/>`;
      }
    } else if (p.kind === "city") {
      const rr = rng(5);
      g += `<path d="M-140,50 L-150,-38 L-76,-100 L50,-112 L140,-50 L146,50 L50,88 L-76,88Z" fill="var(--field)" ${ink} stroke-width="5" stroke-dasharray="16 5"/>`;
      for (let i = 0; i < 52; i++) g += house(-112 + rr() * 224, -72 + rr() * 140, 0.6);
      g += `<path d="M-14,-24 h76 v50 h-76z" ${st}/>`;
      [[-8, -76], [12, -88], [32, -88], [52, -76]].forEach(([tx, th]) => { g += `<path d="M${tx - 6},-24 L${tx},${th} L${tx + 6},-24Z" fill="var(--ink2)" ${ink} stroke-width="1.8"/>`; });
      [[-150, -38], [-76, -100], [50, -112], [140, -50], [146, 50], [-76, 88]].forEach(([tx, ty]) => {
        g += `<rect x="${tx - 9}" y="${ty - 18}" width="18" height="22" ${st}/><path d="M${tx - 11},${ty - 18}L${tx},${ty - 30}L${tx + 11},${ty - 18}Z" fill="var(--title)" ${ink} stroke-width="1.5"/>`;
      });
    } else if (p.kind === "mine") {
      g += `<path d="M-52,12 L-13,-46 L13,-26 L28,-44 L56,12Z" fill="var(--hill)" ${ink} stroke-width="2.4"/>`;
      g += `<path d="M-8,12 v-18 a10,10 0 0 1 20,0 v18Z" fill="var(--ink)"/>`;
      g += `<path d="M-40,-6 l18,-18 M-40,-24 l18,18" ${ink} stroke-width="3"/>`;
    } else if (p.kind === "ruin") {
      g += `<path d="M-50,12 v-40 l8,-8 l6,10 v38z M-20,12 v-58 l10,6 v52z M10,12 v-30 l12,-6 l8,8 v28z M40,12 v-18 h8 v18z" ${st}/>`;
      g += `<path d="M-60,12 h120" ${ink} stroke-width="2"/>`;
    } else if (p.kind === "camp") {
      [[-30, 4], [8, -8], [36, 8]].forEach(([dx, dy]) => {
        g += `<path d="M${dx - 22},${dy + 12} L${dx},${dy - 26} L${dx + 22},${dy + 12}Z" fill="var(--paper)" ${ink} stroke-width="2"/>`;
        g += `<path d="M${dx},${dy - 26} v-12 l12,4 l-12,4" fill="var(--title)" ${ink} stroke-width="1.2"/><path d="M${dx - 5},${dy + 12} L${dx},${dy - 2} L${dx + 5},${dy + 12}" fill="var(--ink)"/>`;
      });
    }
    g += "</g>";
    const by = p.kind === "city" ? y + 120 * K : y + 50 * K;
    return g + banner(x, by, p.name, p.sub);
  }

  function scenery() {
    const rnd = rng(7);
    let back = "";
    // field patches
    for (let i = 0; i < 120 * S * S; i++) {
      const x = 80 + rnd() * (W - 160), y = 80 + rnd() * (H - 160);
      const w = 40 + rnd() * 80, h = 24 + rnd() * 50, rot = rnd() * 60 - 30;
      if (distToRoad(x + w / 2, y + h / 2) < 70 || !clearOf(x, y, 20)) continue;
      back += `<g transform="translate(${f1(x)},${f1(y)}) rotate(${f1(rot)})" opacity=".5"><rect width="${f1(w)}" height="${f1(h)}" fill="var(--field)" stroke="var(--ink2)" stroke-width=".7" stroke-opacity=".5"/>`;
      for (let k = 5; k < h; k += 6) back += `<line x1="2" y1="${k}" x2="${f1(w - 2)}" y2="${k}" stroke="var(--ink2)" stroke-width=".5" stroke-opacity=".5"/>`;
      back += "</g>";
    }
    // the river runs north to south through the middle, under the road's fords
    const rd = pathD(RIVER, false);
    back += `<path d="${rd}" fill="none" stroke="var(--water2)" stroke-width="40" stroke-linecap="round" filter="url(#rough)"/>`;
    back += `<path d="${rd}" fill="none" stroke="var(--water)" stroke-width="30" stroke-linecap="round" filter="url(#rough)"/>`;
    back += `<text x="${955 * S}" y="${430 * S}" font-size="24" font-style="italic" text-anchor="middle" transform="rotate(-62 ${955 * S} ${430 * S})" opacity=".85">River Sázava</text>`;
    // ponds
    PONDS.forEach(([cx, cy, rx, ry]) => {
      back += `<ellipse cx="${cx}" cy="${cy}" rx="${rx + 6}" ry="${ry + 6}" fill="var(--water2)" filter="url(#rough)"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="var(--water)" filter="url(#rough)"/>`;
      for (let i = 0; i < 5; i++) back += `<path d="M${f1(cx - rx * 0.5 + rnd() * rx * 0.6)},${f1(cy - ry * 0.5 + i * ry * 0.25)} q10,-5 20,0" stroke="var(--paper)" stroke-width="1.2" fill="none" opacity=".6"/>`;
    });
    back += `<text x="${560 * S}" y="${705 * S}" font-size="26" font-style="italic" text-anchor="middle" class="halo">Vidlák Pond</text>`;
    back += `<text x="${1880 * S}" y="${1040 * S}" font-size="26" font-style="italic" text-anchor="middle" class="halo">Pike Ponds</text>`;

    // hills, mostly in the north-west and round the mines
    const hills = [];
    for (let i = 0; i < 400 * S * S && hills.length < 70 * S * S; i++) {
      const inMines = i % 3 === 0;
      const x = inMines ? (1900 + rnd() * 460) * S : 60 + rnd() * (W - 120);
      const y = inMines ? (850 + rnd() * 500) * S : 60 + rnd() * (H - 120);
      const s = 20 + rnd() * 22;
      if (distToRoad(x, y) < STEP_R + s + 22 || !clearOf(x, y, s)) continue;
      if (x > W - 90 || y > H - 70) continue;
      hills.push([x, y, s]);
    }
    // forests
    const trees = [];
    const forests = [[640, 420, 150, 90, 70], [420, 860, 160, 110, 90], [1350, 380, 150, 110, 80], [1800, 1250, 150, 100, 70], [990, 1180, 160, 110, 90], [120, 1580, 70, 50, 16], [1820, 110, 140, 50, 30], [1240, 640, 70, 50, 20]];
    forests.forEach(([cx0, cy0, rx0, ry0, n0]) => {
      const [cx, cy, rx, ry, n] = [cx0 * S, cy0 * S, rx0 * S, ry0 * S, Math.round(n0 * S * S)];
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, r = Math.sqrt(rnd());
        const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r, s = 9 + rnd() * 6;
        if (distToRoad(x, y) < STEP_R + 22 || !clearOf(x, y, 10)) continue;
        trees.push([x, y, s, rnd() < 0.4]);
      }
    });
    const land = [...hills.map((h) => ({ y: h[1], svg: hill(...h) })), ...trees.map((t) => ({ y: t[1], svg: tree(...t) }))]
      .sort((a, b) => a.y - b.y).map((o) => o.svg).join("");
    return back + land;
  }

  function title() {
    const { x, y, w, h } = TITLE;
    return `<g transform="translate(${x - (w * K) / 2},${y - (h * K) / 2}) scale(${K})">` +
      `<rect width="${w}" height="${h}" fill="var(--paper)" ${ink} stroke-width="3.5"/>` +
      `<rect x="9" y="9" width="${w - 18}" height="${h - 18}" fill="none" ${ink} stroke-width="1.2"/>` +
      `<text x="${w / 2}" y="78" font-size="58" text-anchor="middle" class="ttl" style="fill:var(--title)">The Silver Road</text>` +
      `<text x="${w / 2}" y="118" font-size="21" text-anchor="middle" class="sc">Trosky ✦ Kuttenberg ✦ Anno Domini 1403</text></g>`;
  }

  function compass() {
    const { x, y } = COMPASS;
    let g = `<g transform="translate(${x},${y}) scale(${K})"><circle r="64" fill="none" ${ink} stroke-width="1.8"/><circle r="55" fill="none" ${ink} stroke-width="1"/>`;
    for (let a = 0; a < 8; a++) {
      const big = a % 2 === 0, r = big ? 72 : 42, wdt = big ? 10 : 7;
      g += `<path d="M0,${-r} L${wdt},0 L0,0Z" fill="var(--ink)" transform="rotate(${a * 45})"/><path d="M0,${-r} L${-wdt},0 L0,0Z" fill="var(--paper)" ${ink} stroke-width="1" transform="rotate(${a * 45})"/>`;
    }
    return g + `<text y="-80" font-size="24" text-anchor="middle" class="ttl" style="fill:var(--title)">N</text></g>`;
  }

  function stepsSvg(numbers) {
    const roadD = pathD(ROUTE, true);
    let out = `<path d="${roadD}" fill="none" stroke="var(--road)" stroke-width="${STEP_R * 2 + 26}" stroke-opacity=".22" stroke-linejoin="round"/>`;
    out += `<path d="${roadD}" fill="none" stroke="var(--road)" stroke-width="3.5" stroke-dasharray="2 9" stroke-linecap="round"/>`;
    // a faint arrow every ten steps shows which way to walk
    STEP_POINTS.forEach((p, i) => {
      if (i % 10 !== 5) return;
      const q = STEP_POINTS[(i + 1) % STEPS];
      const ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
      const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
      out += `<path d="M-9,-9 L5,0 L-9,9" fill="none" stroke="var(--ink)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" opacity=".55" transform="translate(${f1(mx)},${f1(my)}) rotate(${f1(ang)})"/>`;
    });
    STEP_POINTS.forEach((p, i) => {
      if (i === 0) {
        out += `<g transform="translate(${p.x},${p.y})" filter="url(#shadow)"><rect x="-38" y="-38" width="76" height="76" rx="6" fill="var(--start)" ${ink} stroke-width="2.6"/>` +
          `<text y="7" font-size="19" text-anchor="middle" class="sc" style="fill:var(--start-ink)">START</text></g>`;
        return;
      }
      const milestone = i % 10 === 0;
      out += `<g transform="translate(${p.x},${p.y})" filter="url(#shadow)"><circle r="${STEP_R}" fill="var(--step)" ${ink} stroke-width="${milestone ? 4 : 2.2}"/>` +
        (milestone ? `<circle r="${STEP_R - 6}" fill="none" ${ink} stroke-width="1"/>` : "") +
        (numbers ? `<text y="${STEP_R - 7}" font-size="11" text-anchor="middle" class="num">${i}</text>` : "") + "</g>";
    });
    return out;
  }

  const STYLE = `
    .bd{--paper:#e9d6ab;--paper2:#d9bf86;--ink:#3b2412;--ink2:#6b4423;--water:#7fa3a8;--water2:#5d8790;--forest:#5d6b3a;--forest2:#47532a;--hill:#b89a62;--road:#8a5a2b;--field:#d8c48a;--title:#7a1f16;--step:#f3e6c4;--start:#9e2b20;--start-ink:#f3e6c4}
    .bd.night{--paper:#1d2433;--paper2:#141a26;--ink:#e8d9b0;--ink2:#c9b07a;--water:#2f5a6e;--water2:#4b8099;--forest:#2e4a3a;--forest2:#3f6650;--hill:#3a3f52;--road:#d9a441;--field:#2a3242;--title:#e0b54a;--step:#2a3246;--start:#b8473d;--start-ink:#f3e6c4}
    .bd text{font-family:'IM Fell English',Georgia,serif;fill:var(--ink)}
    .bd .sc{font-family:'Cinzel','IM Fell English',Georgia,serif;font-weight:700}
    .bd .ttl{font-family:'Cinzel',Georgia,serif;font-weight:700;letter-spacing:2px}
    .bd .num{font-family:Georgia,serif;fill:var(--ink2);opacity:.7}
    .bd .halo{paint-order:stroke;stroke:var(--paper);stroke-width:5px;stroke-linejoin:round}
    .bd .tok{transition:transform .22s ease-out}
    .bd .trail{pointer-events:none}
    .bd .tok .badge{font-family:Georgia,serif;font-size:24px;font-weight:700;fill:#2b2118;stroke:none}
    .bd .tok text{font-family:'Cinzel',Georgia,serif;font-weight:700;fill:#fff;paint-order:stroke;stroke:rgba(0,0,0,.45);stroke-width:2px}`;

  /* The whole map as an SVG string.
   * opts.numbers: print a small step number in each step (default true)
   * opts.night:   the dark colourway
   * opts.tokens:  include an empty <g class="tokens"> layer for the table screen
   * opts.standalone: add the xml namespace and font import for saving to a file */
  function svg(opts = {}) {
    const numbers = opts.numbers !== false;
    const fonts = opts.standalone ? `@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=IM+Fell+English:ital@0;1&display=block');` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" class="bd${opts.night ? " night" : ""}" viewBox="0 0 ${W} ${H}" width="${opts.standalone ? W : "100%"}" height="${opts.standalone ? H : "100%"}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The Silver Road board: ${STEPS} steps in one loop">` +
      `<style>${opts.standalone ? "<![CDATA[" : ""}${fonts}${STYLE}${opts.standalone ? "]]>" : ""}</style>` +
      `<defs><filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" seed="3"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>` +
      `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="8" result="n"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 0.16"/></feComponentTransfer><feComposite in2="SourceGraphic" operator="in"/></filter>` +
      `<radialGradient id="vig" cx="50%" cy="50%" r="72%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".38"/></radialGradient>` +
      `<filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="2" dy="3" stdDeviation="2" flood-opacity=".4"/></filter></defs>` +
      `<rect width="${W}" height="${H}" fill="var(--paper)"/>` +
      `<g>${scenery()}</g>` +
      `<rect width="${W}" height="${H}" fill="var(--paper2)" filter="url(#grain)"/>` +
      `<rect width="${W}" height="${H}" fill="url(#vig)"/>` +
      `<g>${stepsSvg(numbers)}</g>` +
      `<g>${PLACES.map(placeSvg).join("")}</g>` +
      title() + compass() +
      `<rect x="18" y="18" width="${W - 36}" height="${H - 36}" fill="none" ${ink} stroke-width="8"/>` +
      `<rect x="32" y="32" width="${W - 64}" height="${H - 64}" fill="none" ${ink} stroke-width="2"/>` +
      (opts.tokens ? `<g class="trails"></g><g class="tokens"></g>` : "") +
      `</svg>`;
  }

  // One token's markup; the app moves it by changing its transform.
  function tokenSvg(p) {
    const initial = escXml((String(p.name || "?").trim()[0] || "?").toUpperCase());
    return `<g class="tok" data-pid="${escXml(p.id)}"><circle r="30" fill="${escXml(p.color)}" stroke="#fff" stroke-width="6" filter="url(#shadow)"/>` +
      `<text y="11" font-size="32" text-anchor="middle">${initial}</text>` +
      `<g class="tag" transform="translate(0,-54)"><rect x="-28" y="-17" width="56" height="32" rx="16" fill="#fff8e6" stroke="${escXml(p.color)}" stroke-width="4"/><text class="badge" y="8" text-anchor="middle">0</text></g></g>`;
  }

  // Rings on the steps a player walked on their last move, so the table can see where everyone went.
  function trailSvg(color, from, to, strong) {
    const pts = advance(from, (to - from + STEPS) % STEPS).path;
    if (!pts.length) return "";
    const c = escXml(color);
    let out = `<g class="trail" opacity="${strong ? 0.95 : 0.55}">`;
    const start = STEP_POINTS[from];
    out += `<circle cx="${start.x}" cy="${start.y}" r="${STEP_R + 5}" fill="none" stroke="${c}" stroke-width="5" stroke-dasharray="6 7"/>`;
    pts.forEach((i, k) => {
      const q = STEP_POINTS[i];
      const last = k === pts.length - 1;
      out += `<circle cx="${q.x}" cy="${q.y}" r="${STEP_R + (last ? 9 : 5)}" fill="${last ? c : "none"}" fill-opacity="${last ? 0.3 : 0}" stroke="${c}" stroke-width="${last ? 9 : 6}"/>`;
    });
    return out + "</g>";
  }

  const api = { W, H, STEPS, STEP_R, DICE, ROUTE, PLACES, steps: STEP_POINTS, loopLength: LOOP_LENGTH, advance, rollDice, tokenOffsets, svg, tokenSvg, trailSvg };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Board = api;
})(typeof window !== "undefined" ? window : globalThis);
