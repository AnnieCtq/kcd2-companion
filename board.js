/* The board for the Chronicle of Bohemia: the painted Silver Road map.
 *
 * The picture is art/silver-road-board.jpg. Its road is one long loop of blank
 * circles: the scenario cards decide what happens where a player lands. Below is
 * where each circle sits in the picture, in the order you walk them, Start first.
 * The road runs behind Kuttenberg and over the bridge east of the title without
 * a circle, so those two places are a single step.
 *
 * The table screen lays the tokens over the picture at these points, so the
 * screen and a printed copy of the same picture always match.
 *
 * Works in the browser (window.Board) and in Node (require("./board.js")).
 */
(function (root) {
  "use strict";

  const ART = { src: "art/silver-road-board.jpg", width: 1491, height: 1055 };
  const W = ART.width;
  const H = ART.height;
  const STEP_R = 13.5;      // radius of a painted circle, in picture pixels
  const DICE = { count: 2, sides: 6 }; // the default movement roll
  const TOKEN = 0.55;       // token size relative to the circles

  // Step 0 is the START banner; steps 1 onwards are the painted circles.
  const STEP_XY = [
    [135, 876], [126, 824], [114, 792], [104, 758], [96, 730], [94, 696], [104, 664], [120, 634], [136, 608], [146, 576],
    [154, 550], [144, 516], [124, 490], [104, 464], [90, 434], [92, 398], [102, 372], [120, 344], [138, 316], [148, 284],
    [144, 250], [136, 220], [136, 186], [148, 154], [168, 128], [194, 110], [230, 98], [268, 86], [302, 82], [342, 82],
    [380, 88], [416, 94], [448, 110], [478, 132], [498, 160], [504, 194], [490, 224], [474, 254], [458, 282], [446, 312],
    [444, 344], [456, 370], [482, 386], [510, 400], [540, 416], [572, 424], [608, 415], [644, 406], [668, 386], [684, 370],
    [692, 336], [698, 304], [696, 270], [690, 236], [680, 204], [664, 180], [660, 148], [682, 118], [700, 104], [722, 96],
    [754, 82], [790, 76], [824, 78], [858, 80], [892, 90], [922, 96], [950, 114], [978, 136], [1002, 164], [1014, 196],
    [1014, 226], [1000, 258], [980, 284], [964, 314], [968, 346], [984, 366], [1006, 386], [1032, 406], [1062, 418], [1094, 424],
    [1124, 424], [1152, 416], [1176, 400], [1228, 284], [1230, 252], [1228, 220], [1226, 190], [1230, 156], [1250, 128], [1286, 118],
    [1320, 126], [1352, 142], [1376, 168], [1392, 198], [1402, 230], [1408, 264], [1412, 300], [1414, 342], [1400, 390], [1384, 420],
    [1372, 452], [1360, 482], [1358, 516], [1364, 548], [1378, 578], [1392, 608], [1406, 636], [1416, 666], [1422, 698], [1422, 730],
    [1420, 762], [1412, 794], [1400, 826], [1384, 856], [1362, 882], [1334, 908], [1304, 928], [1266, 944], [1228, 950], [1192, 954],
    [1152, 948], [1116, 934], [1086, 914], [1060, 886], [1042, 860], [1032, 830], [1032, 798], [1034, 762], [1036, 734], [1036, 700],
    [1024, 674], [994, 652], [956, 638], [922, 634], [834, 650], [802, 672], [784, 700], [778, 734], [786, 768], [792, 802],
    [792, 836], [780, 870], [762, 898], [730, 920], [696, 934], [662, 938], [622, 932], [588, 922], [552, 904], [526, 880],
    [508, 850], [500, 818], [498, 782], [488, 746], [482, 714], [472, 682], [458, 652], [432, 630], [402, 618], [370, 610],
    [336, 620], [308, 640], [286, 664], [268, 686], [260, 716], [260, 748], [264, 778], [272, 812], [282, 844], [286, 878],
    [276, 910], [256, 932], [224, 944], [192, 938], [162, 920],
  ];

  const STEPS = STEP_XY.length; // Start plus every circle
  const STEP_POINTS = STEP_XY.map(([x, y], i) => ({ i, x, y }));
  const escXml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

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
    const r = STEP_R * 0.9;
    return Array.from({ length: count }, (_, k) => {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / count;
      return [Math.round(Math.cos(a) * r * 10) / 10, Math.round(Math.sin(a) * r * 10) / 10];
    });
  }

  const STYLE = `
    .bd .trail{pointer-events:none}
    .bd .tok{transition:transform .22s ease-out}
    .bd .tok text{font-family:'Cinzel',Georgia,serif;font-weight:700;fill:#fff;paint-order:stroke;stroke:rgba(0,0,0,.45);stroke-width:2px}
    .bd .tok .badge{font-family:Georgia,serif;font-size:24px;font-weight:700;fill:#2b2118;stroke:none}`;

  /* The map as an SVG string: the painting, with layers for trails and tokens.
   * opts.tokens: include the empty layers the table screen fills in
   * opts.src:    where the picture is (defaults to ART.src) */
  function svg(opts = {}) {
    return `<svg xmlns="http://www.w3.org/2000/svg" class="bd" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The Silver Road board: ${STEPS - 1} steps in one loop">` +
      `<style>${STYLE}</style>` +
      `<defs><filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="1" dy="2" stdDeviation="1.5" flood-opacity=".45"/></filter></defs>` +
      `<image href="${escXml(opts.src || ART.src)}" x="0" y="0" width="${W}" height="${H}"/>` +
      (opts.tokens ? `<g class="trails"></g><g class="tokens"></g>` : "") +
      `</svg>`;
  }

  // One token's markup; the app moves it by changing its transform.
  function tokenSvg(p) {
    const initial = escXml((String(p.name || "?").trim()[0] || "?").toUpperCase());
    return `<g class="tok" data-pid="${escXml(p.id)}"><g transform="scale(${TOKEN})"><circle r="30" fill="${escXml(p.color)}" stroke="#fff" stroke-width="6" filter="url(#shadow)"/>` +
      `<text y="11" font-size="32" text-anchor="middle">${initial}</text>` +
      `<g class="tag" transform="translate(0,-54)"><rect x="-28" y="-17" width="56" height="32" rx="16" fill="#fff8e6" stroke="${escXml(p.color)}" stroke-width="4"/><text class="badge" y="8" text-anchor="middle">0</text></g></g></g>`;
  }

  // Rings on the steps a player walked on their last move, so the table can see where everyone went.
  function trailSvg(color, from, to, strong) {
    const pts = advance(from, (to - from + STEPS) % STEPS).path;
    if (!pts.length) return "";
    const c = escXml(color);
    let out = `<g class="trail" opacity="${strong ? 0.95 : 0.6}">`;
    const start = STEP_POINTS[from];
    out += `<circle cx="${start.x}" cy="${start.y}" r="${STEP_R + 3}" fill="none" stroke="${c}" stroke-width="2.5" stroke-dasharray="3 4"/>`;
    pts.forEach((i, k) => {
      const q = STEP_POINTS[i];
      const last = k === pts.length - 1;
      out += `<circle cx="${q.x}" cy="${q.y}" r="${STEP_R + (last ? 4 : 2)}" fill="${last ? c : "none"}" fill-opacity="${last ? 0.3 : 0}" stroke="${c}" stroke-width="${last ? 4.5 : 3}"/>`;
    });
    return out + "</g>";
  }

  const api = { ART, W, H, STEPS, STEP_R, DICE, steps: STEP_POINTS, advance, rollDice, tokenOffsets, svg, tokenSvg, trailSvg };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Board = api;
})(typeof window !== "undefined" ? window : globalThis);
