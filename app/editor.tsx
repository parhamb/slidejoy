import { useRef, useState, useEffect } from "react";
import { ImagePlus, ZoomIn } from "lucide-react";
import type { Photo, Game } from "./engine";
import { levels } from "./engine";
export const clock = (s: number) =>
  [Math.floor(s / 60), s % 60].map((x) => String(x).padStart(2, "0")).join(":");
export function Editor({ save }: { save: (p: Photo) => void }) {
  const [img, set] = useState<HTMLImageElement>(),
    [error, fail] = useState(""),
    [fit, mode] = useState(false),
    [zoom, scale] = useState(1);
  const [pos, pan] = useState([0, 0]),
    origin = useRef([0, 0]);
  useEffect(
    () => () => {
      if (img) URL.revokeObjectURL(img.src);
    },
    [img],
  );
  async function load(f?: File) {
    if (!f) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
      f.size > 16 * 1024 * 1024
    )
      return fail("Choose a JPG, PNG or WebP up to 16 MB.");
    const a = new Image();
    a.src = URL.createObjectURL(f);
    try {
      await a.decode();
      if (a.width * a.height > 40000000 || !a.width) throw Error();
      set(a);
      scale(1);
      pan([0, 0]);
      fail("");
      mode(false);
    } catch {
      URL.revokeObjectURL(a.src);
      fail(
        "Unable to open this photo. Try a smaller image (up to 40 megapixels).",
      );
    }
  }
  const ratio = img && fit ? img.width / img.height : 1;
  const w = img ? Math.max(1, img.width / img.height / ratio) * zoom : 1,
    h = img ? Math.max(1, (img.height / img.width) * ratio) * zoom : 1;
  const x = Math.min((w - 1) / 2, Math.max((1 - w) / 2, pos[0])),
    y = Math.min((h - 1) / 2, Math.max((1 - h) / 2, pos[1]));
  function apply() {
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(1440 * Math.min(1, ratio)));
    c.height = Math.max(1, Math.round(1440 * Math.min(1, 1 / ratio)));
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(
      img,
      (x + (1 - w) / 2) * c.width,
      (y + (1 - h) / 2) * c.height,
      w * c.width,
      h * c.height,
    );
    save({ src: c.toDataURL("image/webp", 0.88), ratio });
  }
  return (
    <section
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        load(e.dataTransfer.files[0]);
      }}
    >
      {img && (
        <>
          <div
            className="crop"
            style={{
              aspectRatio: ratio,
              width: "min(100%, " + ratio * 36 + "vh)",
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              origin.current = [
                e.clientX - x * e.currentTarget.offsetWidth,
                e.clientY - y * e.currentTarget.offsetHeight,
              ];
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                pan([
                  (e.clientX - origin.current[0]) / e.currentTarget.offsetWidth,
                  (e.clientY - origin.current[1]) /
                    e.currentTarget.offsetHeight,
                ]);
            }}
          >
            <img
              draggable={false}
              src={img.src}
              alt="Crop preview"
              style={{
                width: w * 100 + "%",
                height: h * 100 + "%",
                left: (x + (1 - w) / 2) * 100 + "%",
                top: (y + (1 - h) / 2) * 100 + "%",
              }}
            />
          </div>
          <div className="row">
            <ZoomIn size={18} />
            <input
              aria-label="Zoom"
              className="grow"
              type="range"
              min="1"
              max="4"
              step=".01"
              value={zoom}
              onChange={(e) => scale(+e.target.value)}
            />
          </div>
          <div className="choices">
            {["Square", "Original ratio"].map((t, i) => (
              <button
                key={t}
                aria-pressed={fit === !!i}
                onClick={() => {
                  mode(!!i);
                  pan([0, 0]);
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <p>Drag to reposition</p>
          <button className="primary" onClick={apply}>
            Use Photo
          </button>
        </>
      )}
      <label className="drop">
        <ImagePlus />
        {img ? "Replace photo" : "Drop a photo here or browse"}
        <input
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => load(e.target.files?.[0])}
        />
      </label>
      <p>{error || "JPG, PNG or WebP · Up to 16 MB · Stays on your device"}</p>
    </section>
  );
}
export async function share(g: Game) {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 1100;
  const ctx = c.getContext("2d")!,
    a = new Image();
  a.src = g.photo.src;
  await a.decode();
  ctx.fillStyle = "#fff9f0";
  ctx.fillRect(0, 0, 900, 1100);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f05c42";
  ctx.font = "900 56px sans-serif";
  ctx.fillText("Slidejoy", 450, 86);
  const w = 800 * Math.min(1, g.photo.ratio),
    h = w / g.photo.ratio;
  ctx.drawImage(a, 450 - w / 2, 530 - h / 2, w, h);
  ctx.fillStyle = "#25243b";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText(
    levels[g.level] +
      "   ·   " +
      g.n +
      " × " +
      g.n +
      "   ·   " +
      clock(g.seconds),
    450,
    1000,
  );
  ctx.font = "30px sans-serif";
  ctx.fillText(
    g.history.length + " moves    ·    " + g.hints + " hints",
    450,
    1050,
  );
  const file = new File(
    [await new Promise<Blob>((r) => c.toBlob((b) => r(b!)))],
    "Slidejoy.png",
    { type: "image/png" },
  );
  try {
    if (navigator.canShare?.({ files: [file] }))
      return await navigator.share({ files: [file] });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
