const test = require("node:test");
const assert = require("node:assert");
const Board = require("../board.js");

test("the loop has the advertised number of steps", () => {
  assert.strictEqual(Board.steps.length, Board.STEPS);
  assert.ok(Board.STEPS >= 100);
});

test("steps never touch each other", () => {
  const s = Board.steps;
  const gap = Board.STEP_R * 2 + 8;
  for (let i = 0; i < s.length; i++) {
    for (let j = i + 1; j < s.length; j++) {
      const d = Math.hypot(s[i].x - s[j].x, s[i].y - s[j].y);
      assert.ok(d > gap, `steps ${i} and ${j} are only ${d.toFixed(1)} apart`);
    }
  }
});

test("steps stay inside the map border", () => {
  for (const p of Board.steps) {
    assert.ok(p.x > 60 && p.x < Board.W - 60 && p.y > 60 && p.y < Board.H - 60, `step ${p.i} is off the map`);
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

test("the map renders the same every time and has no actions on the steps", () => {
  const a = Board.svg({ standalone: true });
  assert.strictEqual(a, Board.svg({ standalone: true }));
  assert.ok(a.startsWith("<svg"));
  assert.ok(!Board.svg({ numbers: false }).includes('class="num"'));
});

test("tokens sharing a step fan out", () => {
  const offs = Board.tokenOffsets(4);
  assert.strictEqual(new Set(offs.map((o) => o.join())).size, 4);
});
