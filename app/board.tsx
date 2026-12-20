import { motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { neighbors, type Photo } from "./engine";
export const defaults = {
  dark: false,
  sound: true,
  haptic: true,
  ambient: false,
  zen: false,
  numbers: false,
  gap: 1,
  rounded: true,
  background: 0,
};
export type Options = typeof defaults;
export function Board({
  photo,
  tiles,
  onMove,
  options = defaults,
  target,
  done = false,
  preview = false,
}: {
  photo: Photo;
  tiles: number[];
  onMove: (i: number) => void;
  options?: Options;
  target?: number;
  done?: boolean;
  preview?: boolean;
}) {
  const n = Math.sqrt(tiles.length),
    blank = tiles.indexOf(tiles.length - 1),
    legal = neighbors(blank, n);
  const reduce = useReducedMotion();
  const start = useRef([0, 0]),
    [invalid, setInvalid] = useState(-1);
  const gap = done ? 0 : preview ? 5 : [0, 3, 6][options.gap];
  function play(i: number) {
    if (!legal.includes(i)) {
      setInvalid(i);
      setTimeout(() => setInvalid(-1), 280);
    } else onMove(i);
  }
  return (
    <div
      className="frame"
      style={
        {
          "--bed": ["#eae5dc", "#293745", "#badcd4"][options.background],
        } as React.CSSProperties
      }
    >
      <div
        className="board"
        style={
          {
            aspectRatio: photo.ratio,
            "--picture": 'url("' + photo.src + '")',
          } as React.CSSProperties
        }
        role="group"
        aria-label="Sliding puzzle"
      >
        {Array.from({ length: tiles.length }, (_, v) => {
          const i = tiles.indexOf(v),
            empty = v === tiles.length - 1,
            can = legal.includes(i);
          return (
            <motion.button
              key={v}
              aria-label={empty ? "Empty space" : "Tile " + (v + 1)}
              tabIndex={can ? 0 : -1}
              disabled={empty || done}
              className={[
                "tile",
                empty && !done ? "hole" : "",
                can && !preview ? "can" : "",
                target === i ? "tip" : "",
              ].join(" ")}
              initial={false}
              animate={{
                x: (i % n) * 100 + "%",
                y: Math.floor(i / n) * 100 + "%",
              }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 410, damping: 32 }
              }
              style={{
                width: 100 / n + "%",
                height: 100 / n + "%",
                zIndex: empty ? 0 : 1,
              }}
              onPointerDown={(e) => {
                start.current = [e.clientX, e.clientY];
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={(e) => {
                const x = e.clientX - start.current[0],
                  y = e.clientY - start.current[1];
                if (
                  Math.hypot(x, y) < 10 ||
                  (can &&
                    (Math.abs(x) > Math.abs(y)
                      ? Math.sign(x)
                      : Math.sign(y) * n) ===
                      blank - i)
                )
                  play(i);
              }}
              onClick={(e) => {
                if (e.detail === 0) play(i);
              }}
            >
              <span
                className={invalid === i ? "shake" : ""}
                style={{
                  inset: gap / 2,
                  borderRadius:
                    options.rounded && !done ? (preview ? "9%" : "7%") : 0,
                  backgroundImage: empty && !done ? "none" : "var(--picture)",
                  backgroundSize: n * 100 + "% " + n * 100 + "%",
                  backgroundPosition:
                    ((v % n) * 100) / (n - 1) +
                    "% " +
                    (Math.floor(v / n) * 100) / (n - 1) +
                    "%",
                }}
              >
                {!empty && !done && options.numbers && <b>{v + 1}</b>}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
