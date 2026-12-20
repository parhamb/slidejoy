"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Eye,
  Lightbulb,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sun,
  Trophy,
  Undo2,
  Upload,
  X,
  Share2,
  Settings,
  Timer,
  Footprints,
} from "lucide-react";
import { Board, defaults, type Options } from "./board";
import { Editor, clock, share } from "./editor";
import {
  create,
  hint,
  levels,
  move,
  restore,
  undo,
  type Game,
  type Photo,
} from "./engine";

const gallery = [
  "Nature",
  "Architecture",
  "Animals",
  "Art",
  "Abstract",
  "Patterns",
];
const sample = (i: number) => ({
  src: (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/" + i + ".webp",
  ratio: 1,
});
const initial = [0, 1, 2, 3, 4, 5, 6, 8, 7];
const summary = (g: Game) => levels[g.level] + " · " + g.n + " × " + g.n;
type RecordEntry = { seconds: number; moves: number; label: string };
type Stats = {
  total: number;
  streak: number;
  best: Record<string, RecordEntry>;
  recent: RecordEntry[];
};
const fresh: Stats = { total: 0, streak: 0, best: {}, recent: [] };
function read(key: string, fallback: unknown) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <button className="icon close" aria-label="Close" onClick={close}>
          <X />
        </button>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
function Choices({
  labels,
  value,
  change,
}: {
  labels: string[];
  value: number;
  change: (i: number) => void;
}) {
  return (
    <div className="choices">
      {labels.map((l, i) => (
        <button key={l} aria-pressed={value === i} onClick={() => change(i)}>
          {l}
        </button>
      ))}
    </div>
  );
}
function SettingsPanel({
  o,
  update,
}: {
  o: Options;
  update: (v: Options) => void;
}) {
  const toggles = {
    dark: "Dark theme",
    sound: "Tile sounds",
    ambient: "Ambient music",
    haptic: "Haptics",
    zen: "Zen mode",
    numbers: "Tile numbers",
    rounded: "Rounded corners",
  };
  return (
    <>
      {(Object.keys(toggles) as (keyof typeof toggles)[]).map((k) => (
        <button
          className="toggle"
          key={k}
          role="switch"
          aria-checked={o[k]}
          onClick={() => update({ ...o, [k]: !o[k] })}
        >
          {toggles[k]}
          <span />
        </button>
      ))}
      <h3>Tile gap</h3>
      <Choices
        labels={["None", "Small", "Medium"]}
        value={o.gap}
        change={(gap) => update({ ...o, gap })}
      />
      <h3>Board color</h3>
      <Choices
        labels={["Sand", "Slate", "Mint"]}
        value={o.background}
        change={(background) => update({ ...o, background })}
      />
      <p>Arrows move tiles · Space previews · H hints · Z undoes · P pauses</p>
    </>
  );
}
export default function Home() {
  const [ready, init] = useState(false),
    [o, update] = useState(defaults),
    [stats, record] = useState(fresh);
  const [g, set] = useState<Game | null>(null),
    [playing, play] = useState(false),
    [modal, open] = useState("");
  const [photo, select] = useState<Photo>(sample(0)),
    [demo, slide] = useState(initial);
  const [n, size] = useState(3),
    [level, difficulty] = useState(0),
    [peek, show] = useState(false),
    [tip, point] = useState<number>();
  const [warning, warn] = useState(false);
  const sound = useRef<AudioContext | null>(null),
    hold = useRef(0),
    timeout = useRef(0);
  const active = playing && g && !g.won && !modal;
  function tone(hz: number, duration = 0.13, vol = 0.05) {
    if (!window.AudioContext) return;
    const ctx = (sound.current ??= new AudioContext());
    void ctx.resume();
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = hz;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.value = vol;
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }
  useEffect(() => {
    update({ ...defaults, ...read("options", {}) });
    record(read("stats", fresh));
    const saved = restore(JSON.stringify(read("round", null)));
    if (saved) {
      // Rebase bundled artwork when restoring a round from an older Pages URL.
      const image = saved.photo.src.match(/(?:^|\/)([0-5])\.webp$/);
      if (image) saved.photo = sample(Number(image[1]));
      set(saved);
      select(saved.photo);
      size(saved.n);
      difficulty(saved.level);
    }
    init(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem("options", JSON.stringify(o));
      localStorage.setItem("stats", JSON.stringify(stats));
      if (g && !g.won) localStorage.setItem("round", JSON.stringify(g));
      else localStorage.removeItem("round");
      warn(false);
    } catch {
      warn(true);
    }
  }, [ready, o, g, stats]);
  useEffect(() => {
    if (!active) return;
    const tick = setInterval(
      () => set((old) => old && { ...old, seconds: old.seconds + 1 }),
      1000,
    );
    let beat = 0;
    const audio = o.ambient
      ? setInterval(
          () => tone([220, 330, 440, 494, 330, 294][beat++ % 6], 3, 0.025),
          1500,
        )
      : undefined;
    function hide() {
      if (document.hidden) {
        show(false);
        open("Paused");
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(tick);
      clearInterval(audio);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [!!active, o.ambient]);
  function clear() {
    show(false);
    point(undefined);
    clearTimeout(timeout.current);
  }
  function start(next: Game) {
    if (g && !g.won && g.history.length) record({ ...stats, streak: 0 });
    clear();
    set(next);
    play(true);
    open("");
    select(next.photo);
    difficulty(next.level);
    size(next.n);
    if (o.sound) tone(520);
    else if (o.ambient) tone(220, 2, 0.025);
  }
  function dateSeed() {
    const d = new Date(),
      seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    return seed;
  }
  function daily() {
    const seed = dateSeed();
    if (g?.daily && g.seed === seed && !g.won) {
      play(true);
      return;
    }
    select(sample(seed % 6));
    size(4);
    difficulty(1);
    open("Daily Puzzle");
  }
  function step(i: number) {
    if (!active || !g || peek) return;
    const next = move(g, i);
    if (next === g) return;
    clear();
    set(next);
    if (o.sound) tone(355 + i * 7);
    if (o.haptic) navigator.vibrate?.(12);
    if (next.won) {
      const label = summary(next),
        best = stats.best[label],
        entry = { label, moves: next.history.length, seconds: next.seconds };
      record({
        total: stats.total + 1,
        streak: stats.streak + 1,
        recent: [entry, ...stats.recent].slice(0, 6),
        best: {
          ...stats.best,
          [label]: {
            label,
            seconds: Math.min(best?.seconds ?? Infinity, entry.seconds),
            moves: Math.min(best?.moves ?? Infinity, entry.moves),
          },
        },
      });
      if (o.sound)
        [523, 659, 784, 1047].forEach((f, i) =>
          setTimeout(() => tone(f, 0.55), 120 * i),
        );
      timeout.current = window.setTimeout(() => open("Beautifully done!"), 950);
    }
  }
  function help() {
    if (!active || !g || g.hints >= 3 || peek || tip !== undefined) return;
    clear();
    point(hint(g));
    show(true);
    timeout.current = window.setTimeout(() => show(false), 850);
    set({ ...g, hints: g.hints + 1 });
  }
  function back() {
    if (g && active) {
      clear();
      set(undo(g));
    }
  }
  function leave() {
    clear();
    play(false);
    open("");
    slide(initial);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "p" && modal === "Paused") {
        open("");
        return;
      }
      if (!g || !active || e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.key.toLowerCase(),
        i = g.tiles.indexOf(g.tiles.length - 1);
      const keys: Record<string, () => void> = {
        arrowup: () => step(i + g.n),
        arrowdown: () => step(i - g.n),
        arrowleft: () => step(i + 1),
        arrowright: () => step(i - 1),
        p: () => open("Paused"),
        h: help,
        z: back,
        " ": () => show(true),
      };
      if (Object.hasOwn(keys, k)) {
        e.preventDefault();
        if (!e.repeat) keys[k]();
      }
    }
    function up(e: KeyboardEvent) {
      if (e.key === " ") show(false);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", up);
    };
  });
  const dailyMode = modal === "Daily Puzzle";
  const best = g && stats.best[summary(g)];
  const resume = !!g && !g.won;
  return (
    <main
      className={o.dark ? "dark" : ""}
      onDragOver={(e) => e.preventDefault()}
    >
      <header>
        {playing ? (
          <>
            <button className="icon" aria-label="Back" onClick={leave}>
              <ArrowLeft />
            </button>
            <strong>Sliding Puzzle</strong>
          </>
        ) : (
          <div className="brand">
            <i>
              <b />
              <b />
              <b />
            </i>
            Slidejoy
          </div>
        )}
        <nav>
          {!playing && (
            <button className="daily" onClick={daily}>
              <CalendarDays />
              Daily Puzzle
            </button>
          )}
          {!playing && (
            <button
              className="icon"
              aria-label="Statistics"
              onClick={() => open("Statistics")}
            >
              <Trophy />
            </button>
          )}
          <button
            className="icon"
            aria-label="Toggle theme"
            onClick={() => update({ ...o, dark: !o.dark })}
          >
            {o.dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="icon"
            aria-label="Settings"
            onClick={() => open("Settings")}
          >
            <Settings />
          </button>
        </nav>
      </header>
      {warning && (
        <p role="alert">Storage unavailable. This game may not be saved.</p>
      )}
      {!playing || !g ? (
        <div className="home">
          <section className="hero">
            <div className="intro">
              <h1>
                Sliding
                <br />
                <span>
                  Puzzle
                  <svg viewBox="0 0 300 26">
                    <path d="M4 22 Q124 -9 292 14 Q298 17 292 19 Q151 7 5 26Z" />
                  </svg>
                </span>
              </h1>
              <p>
                Slide the tiles, piece by piece.
                <br />
                Bring the picture back to life.
              </p>
              <div className="actions">
                {resume && (
                  <button
                    className="primary"
                    onClick={() => {
                      select(g.photo);
                      play(true);
                    }}
                  >
                    <Play fill="currentColor" />
                    Resume Game
                  </button>
                )}
                <button
                  className={resume ? "secondary" : "primary"}
                  onClick={() => open("New Puzzle")}
                >
                  {resume ? "New Puzzle" : "Start Playing"}
                  <ArrowRight />
                </button>
                <button
                  className="secondary"
                  onClick={() => open("Upload Your Photo")}
                >
                  <Upload />
                  Upload Your Photo
                </button>
              </div>
            </div>
            <div className="art">
              <svg className="rays" viewBox="0 0 70 70">
                <path d="M54 25L48 4M32 37L11 16M22 58L3 54" />
              </svg>
              <svg className="stars" viewBox="0 0 76 80">
                <path d="M36 8Q40 35 65 38Q40 41 36 69Q32 41 7 38Q32 35 36 8" />
                <path d="M64 0Q66 12 76 14Q66 16 64 28Q62 16 52 14Q62 12 64 0" />
              </svg>
              <svg className="loop" viewBox="0 0 135 92">
                <path d="M4 8C-4 76 94 73 70 35C54 12 19 77 125 72M110 56L128 72L110 86" />
              </svg>
              <Board
                preview
                photo={photo}
                tiles={demo}
                onMove={(i) => {
                  const a = demo.slice();
                  a[a.indexOf(8)] = a[i];
                  a[i] = 8;
                  slide(a);
                  if (o.sound) tone(440);
                }}
              />
            </div>
          </section>
          <section className="gallery">
            <h2>Choose a picture</h2>
            <div className="samples">
              {gallery.map((name, i) => (
                <button
                  key={name}
                  aria-pressed={photo.src === sample(i).src}
                  onClick={() => {
                    select(sample(i));
                    slide(initial);
                  }}
                >
                  <span
                    style={{ backgroundImage: "url(" + sample(i).src + ")" }}
                  >
                    {photo.src === sample(i).src && <Check />}
                  </span>
                  {name}
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <section className="game">
          <div className="metrics">
            <span>
              {g.daily ? "Daily · " : ""}
              {summary(g)}
            </span>
            {!o.zen && (
              <>
                <span>
                  <Timer />
                  {clock(g.seconds)}
                </span>
                <span>
                  <Footprints />
                  {g.history.length} moves
                </span>
              </>
            )}
          </div>
          <div
            className="stage"
            style={
              {
                "--ratio": g.photo.ratio,
                width:
                  "min(100%, " +
                  Math.min(86, 61 * g.photo.ratio) +
                  "svh, 680px)",
              } as React.CSSProperties
            }
          >
            <Board
              photo={g.photo}
              tiles={g.tiles}
              onMove={step}
              target={tip}
              options={o}
              done={g.won}
            />
            {(peek || g.won) && (
              <img
                className={g.won ? "reveal" : ""}
                src={g.photo.src}
                alt="Completed picture"
              />
            )}
            {g.won &&
              Array.from({ length: 36 }, (_, i) => (
                <i
                  key={i}
                  className="confetti"
                  style={{
                    left: ((i * 37) % 100) + "%",
                    background: ["#f66", "#ffbb27", "#24bbac"][i % 3],
                    animationDelay: (i % 7) * 0.08 + "s",
                  }}
                />
              ))}
          </div>
          <div className="controls" inert={g.won}>
            <button onClick={() => open("Paused")}>
              <Pause />
              Pause
            </button>
            <button onClick={() => open("Restart?")}>
              <RotateCcw />
              Restart
            </button>
            <button onClick={() => open("Shuffle?")}>
              <Shuffle />
              Shuffle
            </button>
            <button disabled={!g.history.length} onClick={back}>
              <Undo2 />
              Undo
            </button>
            <button disabled={g.hints >= 3 || tip !== undefined} onClick={help}>
              <Lightbulb />
              Hint ({3 - g.hints})
            </button>
            <button
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                hold.current = Date.now();
                show(true);
              }}
              onPointerUp={() => {
                show(false);
                if (Date.now() - hold.current < 300) open("Original Picture");
              }}
              onPointerCancel={() => show(false)}
              onClick={(e) => {
                if (!e.detail) open("Original Picture");
              }}
            >
              <Eye />
              Preview
            </button>
          </div>
          {tip !== undefined && <p>Slide the highlighted tile into the gap.</p>}
        </section>
      )}
      {modal && (
        <Modal
          title={modal}
          close={() => {
            if (g?.won && playing) leave();
            else open("");
          }}
        >
          {modal === "Settings" && (
            <SettingsPanel
              o={o}
              update={(v) => {
                if (v.ambient && !o.ambient) tone(220, 2, 0.025);
                update(v);
              }}
            />
          )}
          {modal === "Statistics" && (
            <>
              <p>
                {stats.total} completed · {stats.streak} win streak
              </p>
              {["Personal bests", "Recent games"].map((t, i) => (
                <section key={t}>
                  <h3>{t}</h3>
                  {(i ? stats.recent : Object.values(stats.best)).map(
                    (r, j) => (
                      <div className="row" key={j}>
                        {r.label}
                        <span>
                          {clock(r.seconds)} · {r.moves} moves
                        </span>
                      </div>
                    ),
                  )}
                  {!stats.total && <p>Finish a puzzle to see your results.</p>}
                </section>
              ))}
            </>
          )}
          {modal === "Upload Your Photo" && (
            <Editor
              save={(p) => {
                select(p);
                slide(initial);
                open("New Puzzle");
              }}
            />
          )}
          {(modal === "New Puzzle" || dailyMode) && (
            <>
              <img className="thumb" src={photo.src} alt="Selected picture" />
              {dailyMode ? (
                <p>Today’s challenge · Medium · 4 × 4</p>
              ) : (
                <>
                  <h3>Difficulty</h3>
                  <Choices labels={levels} value={level} change={difficulty} />
                  <h3>Grid size · {n * n - 1} tiles</h3>
                  <Choices
                    labels={[3, 4, 5, 6, 7, 8].map((v) => v + "×" + v)}
                    value={n - 3}
                    change={(i) => size(i + 3)}
                  />
                  <p>
                    Estimated challenge ·{" "}
                    {
                      ["Relaxed", "Moderate", "Tricky", "Demanding", "Intense"][
                        Math.round((level * 3 + n - 3) / 3.5)
                      ]
                    }
                  </p>
                </>
              )}
              {resume && <p>This will replace your saved round.</p>}
              <button
                className="primary"
                onClick={() => {
                  start(
                    create(
                      photo,
                      n,
                      level,
                      dailyMode ? dateSeed() : undefined,
                      dailyMode,
                    ),
                  );
                }}
              >
                Play
                <Play fill="currentColor" />
              </button>
            </>
          )}
          {g && (
            <>
              {modal === "Paused" && (
                <>
                  <p>{summary(g)}</p>
                  <button className="primary" onClick={() => open("")}>
                    Resume
                    <Play />
                  </button>
                  <button className="secondary" onClick={leave}>
                    Save & Exit
                  </button>
                </>
              )}
              {modal === "Original Picture" && (
                <img
                  src={g.photo.src}
                  alt="Original"
                  className="max-h-[65vh] mx-auto"
                />
              )}
              {(modal === "Restart?" || modal === "Shuffle?") && (
                <>
                  <p>
                    Reset progress{" "}
                    {modal === "Restart?"
                      ? "on this board"
                      : "with a new scramble"}
                    ?
                  </p>
                  <button
                    className="primary"
                    onClick={() =>
                      start(
                        modal === "Restart?"
                          ? create(g.photo, g.n, g.level, g.seed, g.daily)
                          : create(g.photo, g.n, g.level),
                      )
                    }
                  >
                    {modal.slice(0, -1)}
                  </button>
                </>
              )}
              {modal === "Beautifully done!" && (
                <>
                  <img
                    className="thumb"
                    src={g.photo.src}
                    alt="Solved puzzle"
                  />
                  <h3>{summary(g)}</h3>
                  <p>
                    {clock(g.seconds)} · {g.history.length} moves · {g.hints}{" "}
                    hints
                  </p>
                  {best && (
                    <p>
                      Personal best · {clock(best.seconds)} · {best.moves} moves
                    </p>
                  )}
                  <button
                    className="primary"
                    onClick={() => start(create(g.photo, g.n, g.level))}
                  >
                    Play Again
                  </button>
                  {(g.level < 3 || g.n < 8) && (
                    <button
                      className="secondary"
                      onClick={() =>
                        start(
                          create(
                            g.photo,
                            g.level < 3 ? g.n : g.n + 1,
                            Math.min(3, g.level + 1),
                          ),
                        )
                      }
                    >
                      Try Harder Difficulty
                      <ChevronRight />
                    </button>
                  )}
                  <button className="secondary" onClick={leave}>
                    Choose Another Photo
                  </button>
                  <button className="secondary" onClick={() => share(g)}>
                    <Share2 />
                    Share Result
                  </button>
                </>
              )}
            </>
          )}
        </Modal>
      )}
    </main>
  );
}
