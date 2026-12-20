import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  neighbors,
  move,
  undo,
  hint,
  restore,
  solved,
} from "../app/engine.ts";
const photo = { src: "/0.webp", ratio: 1 };
for (let n = 3; n <= 8; n++)
  test(
    n + "x" + n + " seeded scrambles, restoration, undo and solution",
    () => {
      for (let l = 0; l < 4; l++) {
        const g = create(photo, n, l, 20261220, true);
        assert.deepEqual(create(photo, n, l, 20261220, true), g);
        assert.deepEqual(restore(JSON.stringify(g)), g);
        assert.ok(!solved(g.tiles));
        const hole = g.tiles.indexOf(n * n - 1);
        assert.equal(move(g, hole), g);
        for (const i of neighbors(hole, n)) {
          const next = move(g, i);
          assert.equal(next.tiles[i], n * n - 1);
          if (!next.won) assert.deepEqual(undo(next), g);
        }
        let a = g;
        for (let j = 0; j < g.path.length && !a.won; j++) a = move(a, hint(a));
        assert.ok(a.won && solved(a.tiles));
      }
    },
  );
test("edges and damaged save", () => {
  assert.deepEqual(neighbors(3, 3), [0, 6, 4]);
  assert.equal(restore("{}"), null);
});
