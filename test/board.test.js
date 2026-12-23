const test = require("node:test");
const assert = require("node:assert");
const Board = require("../board.js");

test("the loop has the advertised number of steps", () => {
  assert.strictEqual(Board.steps.length, Board.STEPS);
  assert.strictEqual(Board.STEPS, 175); // Start and the 174 circles painted on the map
});

test("steps never touch each other", () => {
  const s = Board.steps;
  const gap = Board.STEP_R * 1.6; // painted circles sit close in a few places
  for (let i = 0; i < s.length; i++) {
    for (let j = i + 1; j < s.length; j++) {
      const d = Math.hypot(s[i].x - s[j].x, s[i].y - s[j].y);
      assert.ok(d > gap, `steps ${i} and ${j} are only ${d.toFixed(1)} apart`);
    }
  }
});

test("steps stay inside the map border", () => {
  for (const p of Board.steps) {
    assert.ok(p.x > 20 && p.x < Board.W - 20 && p.y > 20 && p.y < Board.H - 20, `step ${p.i} is off the map`);
  }
});

test("moving wraps round Start and counts laps", () => {
  assert.deepStrictEqual(Board.advance(0, 7), { from: 0, to: 7, laps: 0, path: [1, 2, 3, 4, 5, 6, 7] });
  const r = Board.advance(Board.STEPS - 2, 5);
  assert.strictEqual(r.to, 3);
  assert.strictEqual(r.laps, 1);
  assert.deepStrictEqual(r.path, [Board.STEPS - 1, 0, 1, 2, 3]);
  assert.strictEqual(Board.advance(5, 0).to, 5);
});

test("dice roll in range", () => {
  for (let i = 0; i < 200; i++) {
    const r = Board.rollDice();
    assert.strictEqual(r.faces.length, Board.DICE.count);
    assert.ok(r.faces.every((f) => f >= 1 && f <= Board.DICE.sides));
    assert.strictEqual(r.total, r.faces.reduce((a, b) => a + b, 0));
  }
});

test("the map shows the painting with layers for trails and tokens", () => {
  const a = Board.svg({ tokens: true });
  assert.ok(a.startsWith("<svg"));
  assert.ok(a.includes(Board.ART.src));
  assert.ok(a.includes('class="tokens"') && a.includes('class="trails"'));
});

test("one step never jumps far, except behind Kuttenberg and over the bridge", () => {
  const s = Board.steps;
  const long = [];
  for (let i = 0; i < s.length; i++) {
    const q = s[(i + 1) % s.length];
    if (Math.hypot(q.x - s[i].x, q.y - s[i].y) > 70) long.push(i);
  }
  assert.ok(long.length <= 2, `unexpected long steps after ${long.join(", ")}`);
});

test("tokens sharing a step fan out", () => {
  const offs = Board.tokenOffsets(4);
  assert.strictEqual(new Set(offs.map((o) => o.join())).size, 4);
});
