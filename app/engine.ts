export const levels = ["Easy", "Medium", "Hard", "Expert"];
export type Photo = { src: string; ratio: number };
export type Game = {
  photo: Photo;
  n: number;
  level: number;
  seed: number;
  daily: boolean;
  tiles: number[];
  history: number[];
  path: number[];
  seconds: number;
  hints: number;
  won: boolean;
};
export const solved = (tiles: number[]) => tiles.every((v, i) => v === i);
export function neighbors(i: number, n: number) {
  return [i - n, i + n, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1].filter(
    (k) => k >= 0 && k < n * n,
  );
}
function swap(a: number[], i: number, j: number) {
  const b = a.slice();
  b[i] = a[j];
  b[j] = a[i];
  return b;
}
export function create(
  photo: Photo,
  n: number,
  level: number,
  seed = Date.now(),
  daily = false,
): Game {
  let state = seed >>> 0;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  let tiles = Array.from({ length: n * n }, (_, i) => i),
    blank = n * n - 1;
  const path: number[] = [];
  const seen = new Set([tiles.join()]);
  const count = Math.round([0.65, 2, 5, 12][level] * n * n);
  for (let k = 0; k < count; k++) {
    const options = neighbors(blank, n).filter((i) => i !== path.at(-1));
    const fresh = options.filter(
      (i) => !seen.has(swap(tiles, blank, i).join()),
    );
    const choices = fresh.length ? fresh : options;
    const next = choices[Math.floor(random() * choices.length)];
    path.push(blank);
    tiles = swap(tiles, blank, next);
    seen.add(tiles.join());
    blank = next;
  }
  if (solved(tiles)) return create(photo, n, level, seed + 1, daily);
  return {
    photo,
    n,
    level,
    seed,
    daily,
    tiles,
    path,
    history: [],
    seconds: 0,
    hints: 0,
    won: false,
  };
}
export function move(g: Game, i: number, undo = false): Game {
  const blank = g.tiles.indexOf(g.n * g.n - 1);
  if (g.won || !neighbors(blank, g.n).includes(i)) return g;
  const tiles = swap(g.tiles, blank, i);
  return {
    ...g,
    tiles,
    won: solved(tiles),
    history: undo ? g.history.slice(0, -1) : [...g.history, blank],
    path: g.path.at(-1) === i ? g.path.slice(0, -1) : [...g.path, blank],
  };
}
export const undo = (g: Game) => move(g, g.history.at(-1) ?? -1, true);

// Breadth-first search outward from the goal gives shortest 3x3 hints.
const queue = ["012345678"];
const steps = new Map([["012345678", -1]]);
let head = 0;
export function hint(g: Game) {
  if (g.n !== 3) return g.path.at(-1);
  const key = g.tiles.join("");
  while (!steps.has(key) && head < queue.length) {
    const current = queue[head++].split("").map(Number),
      hole = current.indexOf(8);
    for (const i of neighbors(hole, 3)) {
      const next = swap(current, hole, i).join("");
      if (!steps.has(next)) {
        steps.set(next, hole);
        queue.push(next);
      }
    }
  }
  return steps.get(key);
}
export function restore(raw: string): Game | null {
  try {
    const g: Game = JSON.parse(raw);
    const size = g.n * g.n;
    if (
      !Number.isInteger(g.n) ||
      g.n < 3 ||
      g.n > 8 ||
      !levels[g.level] ||
      !g.photo.src ||
      !(g.photo.ratio > 0) ||
      g.tiles.length !== size ||
      new Set(g.tiles).size !== size ||
      g.tiles.some((i) => !Number.isInteger(i) || i < 0 || i >= size) ||
      !Array.isArray(g.history) ||
      !Array.isArray(g.path) ||
      solved(g.tiles) !== g.won
    )
      return null;
    return g;
  } catch {
    return null;
  }
}
