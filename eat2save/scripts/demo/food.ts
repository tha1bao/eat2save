// Món ăn vẽ bằng SVG – phần lớn nhìn từ trên xuống; vài thứ nhìn ngang để đặt cạnh ly đồ uống.
import { Art, arc, circle, ellipse, ellipsesD, g, num, path, rect, rotPt, smooth, tr, type Attrs, type Grain, type Pt } from "./art";
import { SH } from "./ware";

/** Độ lệch bóng (dx, dy) trên màn hình, đổi về toạ độ của nhóm đã xoay `deg`. */
const off = (deg: number, dx = 8, dy = 12) => {
  const [x, y] = rotPt([dx, dy], -deg);
  return `translate(${num(x)} ${num(y)})`;
};
const shade = (A: Art, d: string, deg: number, k: number, op = 0.4, dx = 6, dy = 10) =>
  path(d, { fill: SH, opacity: op, filter: A.blur(k), transform: off(deg, dx, dy) });
/** Lớp phủ tạo khối: sáng trên-trái, tối dưới-phải. */
const volume = (A: Art, d: string, dark = "#3a2410", k = 0.35) => path(d, { fill: A.rg([[0, "#fff", 0], [0.5, "#fff", 0], [1, dark, k]], 0.38, 0.34, 0.7) });
export const glint = (A: Art, x: number, y: number, rx: number, ry: number, deg = -30, op = 0.6) =>
  ellipse(x, y, rx, ry, { fill: "#fff", opacity: op, transform: `rotate(${num(deg)} ${num(x)} ${num(y)})`, filter: A.blur(Math.max(0.8, ry * 0.6)) });

/** Gom nhiều elip cùng màu vào một path. */
class Bag {
  private m = new Map<string, Grain[]>();
  add(c: string, e: Grain) {
    let l = this.m.get(c);
    if (!l) this.m.set(c, (l = []));
    l.push(e);
  }
  all() {
    return [...this.m.values()].flat();
  }
  svg(extra: Attrs = {}) {
    return [...this.m].map(([c, l]) => path(ellipsesD(l), { fill: c, ...extra })).join("");
  }
}
/** Gom nhiều nét cùng màu vào một path. */
class Strokes {
  private m = new Map<string, string>();
  add(c: string, d: string) {
    this.m.set(c, (this.m.get(c) ?? "") + d);
  }
  svg(w: number | ((c: string) => number), extra: Attrs = {}) {
    return [...this.m]
      .map(([c, d]) => path(d, { stroke: c, "stroke-width": typeof w === "number" ? w : w(c), fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", ...extra }))
      .join("");
  }
}
/** Nét cong ngắn quanh điểm (x, y). */
function curl(A: Art, x: number, y: number, len: number, bend: number, a = A.r(0, Math.PI)) {
  const [dx, dy] = [(Math.cos(a) * len) / 2, (Math.sin(a) * len) / 2];
  const [nx, ny] = [-Math.sin(a) * bend, Math.cos(a) * bend];
  return `M${num(x - dx)} ${num(y - dy)}Q${num(x + nx)} ${num(y + ny)} ${num(x + dx)} ${num(y + dy)}`;
}

// ───────────── Cơm ─────────────

export function rice(
  A: Art,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  o: { broken?: boolean; tones?: string[]; base?: [string, string, string]; density?: number; mix?: { c: string; p: number }[]; grain?: number } = {},
) {
  const d = A.blob(cx, cy, rx, ry, 12, 0.06);
  const tones = o.tones ?? ["#ffffff", "#fbf8f0", "#f1eadb"];
  const [b0, b1, b2] = o.base ?? ["#fffdf7", "#ece3cf", "#cfc1a3"];
  const bag = new Bag();
  const n = Math.min(2600, Math.round(Math.PI * rx * ry * (o.density ?? (o.broken ? 0.032 : 0.021))));
  const k = o.grain ?? 1;
  for (let i = 0; i < n; i++) {
    const [x, y] = A.inEllipse(cx, cy, rx * 0.97, ry * 0.97);
    let c = A.pick(tones);
    for (const m of o.mix ?? []) if (A.chance(m.p)) c = m.c;
    bag.add(c, { x, y, rx: (o.broken ? A.r(2.6, 4.8) : A.r(5.4, 7.4)) * k, ry: (o.broken ? A.r(1.8, 2.5) : A.r(2.3, 3)) * k, deg: A.r(0, 180) });
  }
  return g([
    path(d, { fill: SH, opacity: 0.35, filter: A.blur(Math.min(rx, ry) * 0.1), transform: `translate(${num(rx * 0.05)} ${num(ry * 0.09)})` }),
    path(d, { fill: A.rg([[0, b0], [0.7, b1], [1, b2]], 0.42, 0.38, 0.62) }),
    path(ellipsesD(bag.all()), { fill: "#7a6440", opacity: 0.22, transform: "translate(0.9 1.4)" }),
    bag.svg({ stroke: "#9c8a66", "stroke-opacity": 0.3, "stroke-width": 0.6 }),
    volume(A, d, "#5a4422", 0.36),
    ellipse(cx - rx * 0.28, cy - ry * 0.3, rx * 0.32, ry * 0.2, { fill: "#fff", opacity: 0.38, filter: A.blur(rx * 0.08) }),
  ]);
}

/** Cơm rang: hạt vàng ươm lẫn trứng, hành. */
export const friedRiceBase = (A: Art, cx: number, cy: number, rx: number, ry: number) =>
  rice(A, cx, cy, rx, ry, {
    tones: ["#f6dc95", "#f1cf78", "#fae7b4", "#ecc466"],
    base: ["#f6dc95", "#e0b660", "#b98a3a"],
    mix: [
      { c: "#c98a3a", p: 0.06 },
      { c: "#f6c531", p: 0.05 },
    ],
  });

/** Cháy cơm niêu: miếng cơm cháy vàng giòn. */
export function crust(A: Art, cx: number, cy: number, r: number, deg: number) {
  const d = A.blob(0, 0, r, r * 0.72, 11, 0.16);
  const bag = new Bag();
  for (let i = 0; i < r * r * 0.05; i++) {
    const [x, y] = A.inEllipse(0, 0, r * 0.9, r * 0.65);
    bag.add(A.pick(["#f8dc98", "#eec272", "#d99a44"]), { x, y, rx: A.r(4, 6.5), ry: A.r(2, 2.8), deg: A.r(0, 180) });
  }
  const burn = [0, 1, 2, 3].map(() => {
    const [x, y] = A.inEllipse(0, 0, r * 0.7, r * 0.5);
    return ellipse(x, y, A.r(10, 22), A.r(6, 12), { fill: "#7a3f10", opacity: 0.45, filter: A.blur(5) });
  });
  return g(
    [
      shade(A, d, deg, 6, 0.45),
      path(d, { fill: A.rg([[0, "#f3cf7c"], [0.7, "#d89a40"], [1, "#9a5a1a"]], 0.4, 0.38, 0.65) }),
      g([bag.svg({ stroke: "#9a6524", "stroke-width": 0.5, "stroke-opacity": 0.4 }), ...burn], { "clip-path": A.clip(path(d)) }),
      path(d, { fill: "none", stroke: "#6e3a0e", "stroke-width": 3, opacity: 0.6 }),
      volume(A, d, "#4a2508", 0.3),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

// ───────────── Rau, gia vị ─────────────

export function scallions(A: Art, cx: number, cy: number, rx: number, ry: number, n = 40, oil = false) {
  const rings: string[] = [];
  const bits = new Bag();
  for (let i = 0; i < n; i++) {
    const [x, y] = A.inEllipse(cx, cy, rx, ry);
    if (A.chance(0.55)) rings.push(circle(x, y, A.r(2.4, 4.4), { fill: A.pick(["#d9eeaa", "#c6e48e"]), stroke: A.pick(["#3c8a26", "#4f9d31"]), "stroke-width": 1.6 }));
    else bits.add(A.pick(["#4f9e30", "#6fb83f", "#3a7f22"]), { x, y, rx: A.r(3.5, 7), ry: A.r(1.5, 2.4), deg: A.r(0, 180) });
  }
  return g([
    oil ? ellipse(cx, cy, rx, ry, { fill: "#f7d34a", opacity: 0.22, filter: A.blur(Math.max(rx, ry) * 0.25) }) : "",
    bits.svg(),
    ...rings,
    oil ? path(ellipsesD(Array.from({ length: 12 }, () => ({ ...pt(A, cx, cy, rx, ry), rx: 1.6, ry: 1, deg: 0 }))), { fill: "#fff", opacity: 0.7 }) : "",
  ]);
}
const pt = (A: Art, cx: number, cy: number, rx: number, ry: number) => {
  const [x, y] = A.inEllipse(cx, cy, rx, ry);
  return { x, y };
};

export function chiliRings(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, r = 6) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = A.inEllipse(cx, cy, rx, ry);
    const rr = r * A.r(0.75, 1.2);
    out.push(
      circle(x + 1, y + 2, rr, { fill: SH, opacity: 0.3, filter: A.blur(1.2) }),
      circle(x, y, rr, { fill: A.pick(["#d8261b", "#e8361f", "#c41c14"]) }),
      circle(x, y, rr * 0.55, { fill: "#f7c9a0" }),
      circle(x + A.r(-1, 1), y + A.r(-1, 1), rr * 0.18, { fill: "#f3e08a" }),
      circle(x - rr * 0.4, y - rr * 0.45, rr * 0.18, { fill: "#fff", opacity: 0.6 }),
    );
  }
  return g(out);
}

export function chili(A: Art, x: number, y: number, len: number, deg: number, c = "#d42a1c") {
  const d = `M0 -${len * 0.07}C${len * 0.3} -${len * 0.11} ${len * 0.7} -${len * 0.07} ${len} ${len * 0.05}C${len * 0.7} ${len * 0.04} ${len * 0.3} ${len * 0.09} 0 ${len * 0.07}Z`;
  return g(
    [
      shade(A, d, deg, 3, 0.4, 4, 6),
      path(d, { fill: A.lg([[0, "#ff6a4a"], [0.4, c], [1, "#7a0c06"]]) }),
      path(`M-${len * 0.12} -${len * 0.02}C-${len * 0.05} -${len * 0.09} 0 -${len * 0.07} ${len * 0.04} 0C0 ${len * 0.06} -${len * 0.06} ${len * 0.08} -${len * 0.12} ${len * 0.02}Z`, {
        fill: "#3f7a22",
      }),
      path(`M${len * 0.1} -${len * 0.04}C${len * 0.4} -${len * 0.07} ${len * 0.7} -${len * 0.04} ${len * 0.9} ${len * 0.03}`, {
        stroke: "#fff",
        "stroke-width": len * 0.02,
        opacity: 0.55,
        fill: "none",
      }),
    ],
    { transform: tr(x, y, deg) },
  );
}

export function garlic(A: Art, cx: number, cy: number, rx: number, ry: number, n: number) {
  const bag = new Bag();
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    bag.add(A.pick(["#f6eed8", "#efe2bf", "#e8d6a8"]), { x, y, rx: A.r(1.6, 3.2), ry: A.r(1.2, 2.2), deg: A.r(0, 180) });
  }
  return bag.svg({ stroke: "#c9b282", "stroke-width": 0.5 });
}

export function pepper(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, c = "#1d140c") {
  const bag = new Bag();
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    bag.add(c, { x, y, rx: A.r(0.8, 2), ry: A.r(0.7, 1.6), deg: A.r(0, 180) });
  }
  return bag.svg({ opacity: 0.85 });
}

export function sesame(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, c = "#f3e6c4") {
  const bag = new Bag();
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    bag.add(c, { x, y, rx: A.r(2.4, 3.2), ry: A.r(1.3, 1.7), deg: A.r(0, 180) });
  }
  return bag.svg({ stroke: "#b89c66", "stroke-width": 0.5 });
}

/** Lá (rau thơm, lá chanh…): gốc ở (x, y), dài `len` theo hướng `deg`. */
export function leaf(A: Art, x: number, y: number, len: number, wid: number, deg: number, c: [string, string] = ["#2f7a24", "#62ae40"], o: { spot?: string; vein?: boolean } = {}) {
  const k = A.r(-0.12, 0.12) * len;
  const d = `M0 0C${num(len * 0.25)} ${num(-wid * 1.15 + k * 0.4)} ${num(len * 0.72)} ${num(-wid * 0.9 + k)} ${num(len)} ${num(k * 0.6)}C${num(len * 0.72)} ${num(wid * 0.9 + k)} ${num(len * 0.25)} ${num(wid * 1.15 + k * 0.4)} 0 0Z`;
  return g(
    [
      shade(A, d, deg, Math.max(1.5, wid * 0.18), 0.35, 3, 5),
      path(d, { fill: A.lg([[0, c[0]], [1, c[1]]], 0, 0, 0.4, 1) }),
      o.vein === false
        ? ""
        : path(`M${num(len * 0.03)} 0Q${num(len * 0.5)} ${num(k * 0.55)} ${num(len * 0.95)} ${num(k * 0.58)}`, {
            stroke: "#d7efb4",
            "stroke-width": Math.max(0.8, wid * 0.08),
            fill: "none",
            opacity: 0.6,
          }),
      o.spot ? ellipse(len * 0.45, k * 0.3, len * 0.07, wid * 0.25, { fill: o.spot, opacity: 0.45 }) : "",
      path(d, { fill: A.lg([[0, "#fff", 0.22], [0.5, "#fff", 0], [1, "#000", 0.12]], 0, 0, 0, 1) }),
    ],
    { transform: tr(x, y, deg) },
  );
}

export type Herb = "rauram" | "mint" | "basil" | "cilantro" | "perilla" | "limeleaf" | "pandan";

/** Một nắm rau thơm rải trong elip. */
export function herbs(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, kind: Herb, s = 1) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    const deg = A.r(0, 360);
    switch (kind) {
      case "rauram":
        out.push(leaf(A, x, y, A.r(40, 58) * s, A.r(6, 8) * s, deg, ["#365f1f", "#5f9a38"], { spot: "#6e2b2b" }));
        break;
      case "mint":
        out.push(leaf(A, x, y, A.r(28, 40) * s, A.r(13, 17) * s, deg, ["#3a8a32", "#73c257"]));
        break;
      case "basil":
        out.push(leaf(A, x, y, A.r(36, 50) * s, A.r(14, 18) * s, deg, ["#1f5a1b", "#4a9334"]));
        break;
      case "perilla":
        out.push(leaf(A, x, y, A.r(40, 54) * s, A.r(18, 22) * s, deg, ["#5a2f5e", "#4b7a35"]));
        break;
      case "limeleaf":
        out.push(path(curl(A, x, y, A.r(18, 34) * s, A.r(-3, 3)), { stroke: A.pick(["#2a5e1c", "#3a7424"]), "stroke-width": 2.6 * s, "stroke-linecap": "round", fill: "none" }));
        break;
      case "pandan":
        out.push(leaf(A, x, y, A.r(160, 220) * s, A.r(10, 13) * s, deg, ["#1f6a22", "#4aa03c"]));
        break;
      case "cilantro":
        out.push(cilantro(A, x, y, s * A.r(0.8, 1.15), deg));
        break;
    }
  }
  return g(out);
}

/** Nhánh ngò: cuống mảnh + 3 lá chét có răng cưa. */
export function cilantro(A: Art, x: number, y: number, s: number, deg: number) {
  const lobes = [
    [26, -10],
    [34, 4],
    [22, 12],
  ].map(([lx, ly]) => {
    const d = A.blob(lx, ly, 9, 8, 9, 0.28);
    return path(d, { fill: A.pick(["#3f8f2e", "#4e9e36", "#357f27"]), stroke: "#2a6a1e", "stroke-width": 0.8 });
  });
  return g([path("M0 0Q14 -2 24 0", { stroke: "#7cb24c", "stroke-width": 1.8, fill: "none" }), ...lobes], {
    transform: `${tr(x, y, deg, s)}`,
  });
}

/** Lá xà lách xoăn. */
export function lettuce(A: Art, cx: number, cy: number, r: number, deg: number) {
  const d = A.blob(0, 0, r, r * 0.75, 26, 0.12);
  const veins: string[] = [];
  for (let i = -3; i <= 3; i++) veins.push(`M${-r * 0.7} 0Q0 ${i * 4} ${r * 0.85} ${i * r * 0.18}`);
  return g(
    [
      shade(A, d, deg, 6, 0.35),
      path(d, { fill: A.rg([[0, "#e6f6bf"], [0.6, "#a8d867"], [1, "#6aac3a"]], 0.35, 0.5, 0.7) }),
      path(d, { fill: "none", stroke: "#d9f2a8", "stroke-width": 3, opacity: 0.8 }),
      path(veins.join(""), { stroke: "#f2fbe0", "stroke-width": 2, fill: "none", opacity: 0.6 }),
      path(`M${-r * 0.9} 0L${r * 0.8} 0`, { stroke: "#f6fde8", "stroke-width": 6, opacity: 0.8, "stroke-linecap": "round" }),
      volume(A, d, "#1f4a10", 0.25),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

export function cucumberSlice(A: Art, x: number, y: number, r: number) {
  const seeds: Grain[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + A.r(-0.1, 0.1);
    seeds.push({ x: x + Math.cos(a) * r * 0.38, y: y + Math.sin(a) * r * 0.38, rx: r * 0.1, ry: r * 0.05, deg: (a * 180) / Math.PI });
  }
  return g([
    circle(x + 2, y + 3, r, { fill: SH, opacity: 0.3, filter: A.blur(2) }),
    circle(x, y, r, { fill: "#2c661c" }),
    circle(x, y, r * 0.9, { fill: A.rg([[0, "#f1f8dc"], [0.65, "#d3e9a6"], [1, "#a6cf75"]]) }),
    circle(x, y, r * 0.52, { fill: "#e6f2c6", opacity: 0.8 }),
    path(ellipsesD(seeds), { fill: "#f9fcec", stroke: "#b3d184", "stroke-width": 0.6 }),
    glint(A, x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.1, -35, 0.55),
  ]);
}

export function cucumberSpear(A: Art, x: number, y: number, len: number, wid: number, deg: number) {
  const d = `M0 ${-wid / 2}L${len} ${-wid / 2 + 2}Q${len + wid * 0.4} 0 ${len} ${wid / 2 - 2}L0 ${wid / 2}Q${-wid * 0.4} 0 0 ${-wid / 2}Z`;
  const seeds: Grain[] = [];
  for (let s = len * 0.1; s < len * 0.9; s += wid * 0.32) seeds.push({ x: s, y: A.r(-1, 1), rx: wid * 0.1, ry: wid * 0.05, deg: A.r(-20, 20) });
  return g(
    [
      shade(A, d, deg, 3, 0.35, 4, 6),
      path(d, { fill: A.lg([[0, "#2c661c"], [0.18, "#5e9a3a"], [0.3, "#d8ecb0"], [0.75, "#e9f4cf"], [1, "#b9d98a"]]) }),
      path(ellipsesD(seeds), { fill: "#f7fbe6", stroke: "#b3d184", "stroke-width": 0.5 }),
      path(`M${len * 0.05} ${-wid * 0.2}L${len * 0.95} ${-wid * 0.15}`, { stroke: "#fff", "stroke-width": 2, opacity: 0.45 }),
    ],
    { transform: tr(x, y, deg) },
  );
}

export function tomatoSlice(A: Art, x: number, y: number, r: number, deg = 0) {
  const ch = [0, 120, 240].map((a) => {
    const [cx, cy] = [Math.cos(((a + deg) * Math.PI) / 180) * r * 0.48, Math.sin(((a + deg) * Math.PI) / 180) * r * 0.48];
    const seeds: Grain[] = Array.from({ length: 6 }, () => ({ x: cx + A.r(-r * 0.15, r * 0.15), y: cy + A.r(-r * 0.12, r * 0.12), rx: r * 0.06, ry: r * 0.035, deg: A.r(0, 180) }));
    return path(A.blob(cx, cy, r * 0.27, r * 0.22, 7, 0.12, a + deg), { fill: "#f5a08a", opacity: 0.85 }) + path(ellipsesD(seeds), { fill: "#f4e7a2" });
  });
  return g(
    [
      circle(2, 3, r, { fill: SH, opacity: 0.3, filter: A.blur(2) }),
      circle(0, 0, r, { fill: "#c3231a" }),
      circle(0, 0, r * 0.93, { fill: A.rg([[0, "#f58b78"], [1, "#df3a28"]]) }),
      ...ch,
      circle(0, 0, r * 0.16, { fill: "#f7c0b2" }),
      glint(A, -r * 0.35, -r * 0.4, r * 0.3, r * 0.1, -35, 0.5),
    ],
    { transform: tr(x, y) },
  );
}

/** Rau củ thái sợi (đồ chua, dưa góp): `palette` màu sợi. */
export function julienne(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, palette: string[], w: [number, number] = [3.5, 5], len: [number, number] = [26, 48]) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    const l = A.r(len[0], len[1]);
    const ww = A.r(w[0], w[1]);
    const c = A.pick(palette);
    out.push(
      rect(x - l / 2, y - ww / 2, l, ww, {
        rx: ww / 2,
        fill: c,
        stroke: "#000",
        "stroke-opacity": 0.12,
        "stroke-width": 0.7,
        transform: `rotate(${num(A.r(0, 180))} ${num(x)} ${num(y)})`,
      }),
    );
  }
  return g([ellipse(cx + 4, cy + 6, rx, ry, { fill: SH, opacity: 0.18, filter: A.blur(6) }), ...out]);
}
export const CARROT_DAIKON = ["#f08a24", "#f6a347", "#e9761c", "#f7f2e2", "#efe6cf", "#f9f5ea"];
export const PAPAYA = ["#f2b04a", "#f6c66c", "#e99a30", "#f39a3a", "#fbe0a6"];

export function limeWedge(A: Art, x: number, y: number, r: number, deg: number) {
  const half = (rr: number) => `M${-rr} 0A${rr} ${rr} 0 0 1 ${rr} 0Z`;
  const seg: string[] = [];
  for (const a of [200, 232, 270, 308, 340]) seg.push(`M0 -2L${num(Math.cos((a * Math.PI) / 180) * r * 0.78)} ${num(Math.sin((a * Math.PI) / 180) * r * 0.78)}`);
  return g(
    [
      shade(A, half(r), deg, 3, 0.35, 4, 7),
      path(half(r), { fill: "#3d8a26" }),
      path(half(r * 0.9), { fill: "#eef5d2" }),
      path(half(r * 0.82), { fill: A.rg([[0, "#eef7b0"], [1, "#bdd85a"]], 0.5, 1, 0.9) }),
      path(seg.join(""), { stroke: "#f6fbe2", "stroke-width": 2.2, opacity: 0.9 }),
      glint(A, -r * 0.3, -r * 0.5, r * 0.25, r * 0.08, -20, 0.7),
    ],
    { transform: tr(x, y, deg) },
  );
}

export function limeHalf(A: Art, x: number, y: number, r: number) {
  const seg: string[] = [];
  for (let a = 0; a < 360; a += 40) seg.push(`M0 0L${num(Math.cos((a * Math.PI) / 180) * r * 0.8)} ${num(Math.sin((a * Math.PI) / 180) * r * 0.8)}`);
  return g(
    [
      circle(3, 5, r, { fill: SH, opacity: 0.35, filter: A.blur(3) }),
      circle(0, 0, r, { fill: "#3d8a26" }),
      circle(0, 0, r * 0.9, { fill: "#eef5d2" }),
      circle(0, 0, r * 0.83, { fill: A.rg([[0, "#f0f8b8"], [1, "#b9d35a"]]) }),
      path(seg.join(""), { stroke: "#f6fbe2", "stroke-width": 2.4 }),
      circle(0, 0, r * 0.1, { fill: "#f6fbe2" }),
      glint(A, -r * 0.35, -r * 0.4, r * 0.3, r * 0.1, -35, 0.6),
    ],
    { transform: tr(x, y) },
  );
}

// ───────────── Thịt, cá, trứng ─────────────

/** Sườn cốt lết nướng than. */
export function porkChop(A: Art, cx: number, cy: number, len: number, wid: number, deg: number, o: { bone?: boolean; scallion?: boolean } = {}) {
  const d = A.blob(0, 0, len / 2, wid / 2, 14, 0.08);
  const marks: string[] = [];
  for (let i = -3; i <= 3; i++) marks.push(rect(i * len * 0.14 - 5, -wid, 10 + A.r(-2, 3), wid * 2, { transform: `rotate(32 ${num(i * len * 0.14)} 0)` }));
  const spk = new Bag();
  for (let i = 0; i < 90; i++) spk.add("#2a0c02", { ...pt(A, 0, 0, len * 0.46, wid * 0.44), rx: A.r(0.8, 2.2), ry: A.r(0.6, 1.4), deg: A.r(0, 180) });
  const gloss: string[] = [];
  for (let i = 0; i < 7; i++) {
    const { x, y } = pt(A, -len * 0.08, -wid * 0.12, len * 0.32, wid * 0.22);
    gloss.push(ellipse(x, y, A.r(14, 34), A.r(2, 4), { transform: `rotate(${num(A.r(-12, 12))} ${num(x)} ${num(y)})` }));
  }
  const bone = A.blob(len * 0.44, wid * 0.06, len * 0.1, wid * 0.14, 8, 0.12);
  return g(
    [
      shade(A, d, deg, wid * 0.08, 0.45, wid * 0.05, wid * 0.09),
      o.bone ? path(bone, { fill: A.rg([[0, "#fbf3e3"], [1, "#cdb48a"]], 0.4, 0.4, 0.6), stroke: "#8a6a3a", "stroke-width": 1.2 }) : "",
      path(d, { fill: A.rg([[0, "#df9446"], [0.5, "#b0581e"], [0.85, "#7c3310"], [1, "#4e1c06"]], 0.42, 0.4, 0.62) }),
      g(
        [
          g(marks, { fill: "#2a0c02", opacity: 0.55, filter: A.blur(3) }),
          ellipse(-len * 0.05, -wid * 0.36, len * 0.4, wid * 0.12, { fill: "#f6c06a", opacity: 0.45, filter: A.blur(wid * 0.05) }),
          path(d, { fill: "none", stroke: "#2b0d02", "stroke-width": wid * 0.16, opacity: 0.6, filter: A.blur(wid * 0.05) }),
          spk.svg({ opacity: 0.55 }),
          g(gloss, { fill: "#fff", opacity: 0.35, filter: A.blur(2) }),
        ],
        { "clip-path": A.clip(path(d)) },
      ),
      o.scallion ? scallions(A, -len * 0.05, 0, len * 0.3, wid * 0.22, 26, true) : "",
    ],
    { transform: tr(cx, cy, deg) },
  );
}

/** Bì heo trộn thính. */
export function bi(A: Art, cx: number, cy: number, rx: number, ry: number) {
  const d = A.blob(cx, cy, rx, ry, 11, 0.12);
  const st = new Strokes();
  for (let i = 0; i < rx * ry * 0.04; i++) {
    const { x, y } = pt(A, cx, cy, rx * 0.92, ry * 0.92);
    st.add(A.pick(["#f3e2b6", "#e9d29d", "#f8eed8", "#dcc084"]), curl(A, x, y, A.r(14, 32), A.r(-7, 7)));
  }
  const powder = new Bag();
  for (let i = 0; i < rx * ry * 0.03; i++) powder.add("#c49a5a", { ...pt(A, cx, cy, rx, ry), rx: A.r(0.6, 1.5), ry: A.r(0.5, 1.1), deg: 0 });
  return g([
    path(d, { fill: SH, opacity: 0.35, filter: A.blur(6), transform: "translate(5 8)" }),
    path(d, { fill: A.rg([[0, "#f1dcaa"], [1, "#c9a76a"]]) }),
    st.svg(2.6, { opacity: 0.95 }),
    powder.svg({ opacity: 0.7 }),
    volume(A, d, "#5a3a10", 0.3),
  ]);
}

/** Chả trứng hấp: mặt trứng vàng, cạnh thịt có mộc nhĩ, miến. */
export function chaTrung(A: Art, cx: number, cy: number, w: number, h: number, deg: number) {
  const side = h * 0.22;
  const top = `M${-w / 2 + 10} ${-h / 2}H${w / 2 - 10}Q${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + 10}V${h / 2 - side}H${-w / 2}V${-h / 2 + 10}Q${-w / 2} ${-h / 2} ${-w / 2 + 10} ${-h / 2}Z`;
  const front = `M${-w / 2} ${h / 2 - side}H${w / 2}V${h / 2 - 8}Q${w / 2} ${h / 2} ${w / 2 - 8} ${h / 2}H${-w / 2 + 8}Q${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - 8}Z`;
  const dots = new Bag();
  for (let i = 0; i < w * 0.5; i++) {
    const [x, y] = [A.r(-w / 2 + 4, w / 2 - 4), A.r(h / 2 - side + 4, h / 2 - 4)];
    dots.add(A.pick(["#3e2412", "#eedcbc", "#8a5a36"]), { x, y, rx: A.r(1, 3), ry: A.r(0.8, 1.6), deg: A.r(0, 180) });
  }
  const pores = new Bag();
  for (let i = 0; i < w * 0.4; i++) pores.add("#fde7a0", { x: A.r(-w / 2 + 6, w / 2 - 6), y: A.r(-h / 2 + 6, h / 2 - side - 4), rx: A.r(1, 2.4), ry: A.r(0.8, 1.6), deg: 0 });
  const box = `M${-w / 2} ${-h / 2}H${w / 2}V${h / 2}H${-w / 2}Z`;
  return g(
    [
      shade(A, box, deg, 6, 0.45),
      path(front, { fill: A.lg([[0, "#d7a47c"], [1, "#b07a52"]]) }),
      dots.svg(),
      path(top, { fill: A.lg([[0, "#fbd96e"], [0.6, "#f2b437"], [1, "#e09a22"]], 0, 0, 1, 1) }),
      g(
        [
          ellipse(w * 0.2, -h * 0.1, w * 0.25, h * 0.15, { fill: "#d0801e", opacity: 0.35, filter: A.blur(8) }),
          ellipse(-w * 0.25, h * 0.05, w * 0.18, h * 0.1, { fill: "#d0801e", opacity: 0.3, filter: A.blur(6) }),
          pores.svg({ opacity: 0.6 }),
        ],
        { "clip-path": A.clip(path(top)) },
      ),
      glint(A, -w * 0.2, -h * 0.3, w * 0.22, h * 0.05, -5, 0.55),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

/** Trứng ốp la. */
export function friedEgg(A: Art, cx: number, cy: number, r: number) {
  const d = A.blob(cx, cy, r, r * 0.9, 11, 0.13);
  const bub: string[] = [];
  for (let i = 0; i < 14; i++) {
    const a = A.r(0, Math.PI * 2);
    const k = A.r(0.65, 0.9);
    bub.push(circle(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * 0.9 * k, A.r(2, 5), { fill: "#fff", stroke: "#d9c39a", "stroke-width": 1, opacity: 0.8 }));
  }
  const [yx, yy] = [cx - r * 0.08, cy - r * 0.06];
  return g([
    path(d, { fill: SH, opacity: 0.35, filter: A.blur(6), transform: "translate(5 8)" }),
    path(d, { fill: A.rg([[0, "#ffffff"], [0.75, "#fbf8f2"], [1, "#efe4cc"]], 0.45, 0.45, 0.6) }),
    g(
      [
        path(d, { fill: "none", stroke: "#c4873a", "stroke-width": r * 0.17, opacity: 0.75, filter: A.blur(r * 0.05) }),
        path(d, { fill: "none", stroke: "#7a4a14", "stroke-width": r * 0.05, opacity: 0.45, filter: A.blur(r * 0.02) }),
        ...bub,
      ],
      { "clip-path": A.clip(path(d)) },
    ),
    circle(yx + 3, yy + 5, r * 0.36, { fill: "#a86a10", opacity: 0.35, filter: A.blur(4) }),
    circle(yx, yy, r * 0.36, { fill: A.rg([[0, "#ffe27c"], [0.45, "#ffbf1f"], [1, "#e58800"]], 0.38, 0.35, 0.65) }),
    glint(A, yx - r * 0.12, yy - r * 0.13, r * 0.12, r * 0.06, -35, 0.85),
  ]);
}

/** Gà luộc xé phay. */
export function chickenShreds(A: Art, cx: number, cy: number, rx: number, ry: number) {
  const d = A.blob(cx, cy, rx, ry, 11, 0.12);
  const st = new Strokes();
  for (let i = 0; i < rx * ry * 0.018; i++) {
    const { x, y } = pt(A, cx, cy, rx * 0.9, ry * 0.9);
    const skin = A.chance(0.18);
    st.add(skin ? A.pick(["#f2cf72", "#e8b955"]) : A.pick(["#f8efdc", "#efdfbd", "#fbf6ea", "#e8d3a6"]), curl(A, x, y, A.r(18, 46), A.r(-8, 8)));
  }
  return g([
    path(d, { fill: SH, opacity: 0.35, filter: A.blur(8), transform: "translate(6 10)" }),
    path(d, { fill: A.rg([[0, "#f3e6c8"], [1, "#cfb489"]]) }),
    st.svg((c) => (c === "#f2cf72" || c === "#e8b955" ? 7 : 5.5)),
    volume(A, d, "#5a3e18", 0.3),
  ]);
}

/** Hành tây thái lát mỏng. */
export function onionSlivers(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, purple = true) {
  const st = new Strokes();
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    st.add(purple ? A.pick(["#efe4f0", "#e3cfe6"]) : A.pick(["#fbfaf2", "#f1eedf"]), curl(A, x, y, A.r(18, 34), A.r(5, 10)));
  }
  return g([st.svg(3.2, { opacity: 0.95 }), purple ? st.svg(1, { stroke: "#a874b0", opacity: 0.5 }) : ""]);
}

const SKIN: [number, string][] = [
  [0, "#fde9a4"],
  [0.5, "#f2c85c"],
  [0.85, "#d9992c"],
  [1, "#b07420"],
];

/** Đùi gà luộc nguyên cái (đùi tỏi). */
export function chickenLeg(A: Art, cx: number, cy: number, s: number, deg: number, skin = SKIN) {
  const thigh = A.blob(-60, 0, 110, 90, 12, 0.06);
  const drum = `M-10 -60C40 -58 86 -42 118 -27C134 -19 141 -9 141 0C141 9 134 19 118 27C86 42 40 58 -10 60Z`;
  const knob = A.blob(151, 0, 17, 14, 8, 0.1);
  const bumps = new Bag();
  for (let i = 0; i < 120; i++) bumps.add("#fff3c8", { ...pt(A, -20, 0, 160, 60), rx: A.r(1, 2.4), ry: A.r(1, 2), deg: 0 });
  const fill = A.rg(skin.map(([o, c]) => [o, c] as [number, string]), 0.4, 0.35, 0.7);
  return g(
    [
      shade(A, thigh + drum, deg, 12, 0.45, 10, 16),
      path(knob, { fill: A.rg([[0, "#fbf1dc"], [1, "#d2b88a"]]), stroke: "#9a7a4a", "stroke-width": 1.5 }),
      path(drum, { fill }),
      path(thigh, { fill }),
      path("M-4 -56C16 -18 16 18 -4 56", { stroke: "#a86a1a", "stroke-width": 5, fill: "none", opacity: 0.5, filter: A.blur(2.5) }),
      volume(A, thigh + drum, "#7a4a10", 0.3),
      g([bumps.svg({ opacity: 0.45 })], { "clip-path": A.clip(path(thigh + drum)) }),
      glint(A, -90, -38, 48, 13, -20, 0.55),
      glint(A, 70, -24, 36, 6, -10, 0.5),
    ],
    { transform: tr(cx, cy, deg, s) },
  );
}

/** Nửa con gà (gà ủ muối) nằm úp da lên: ức có mép cắt dọc xương ức, cánh gập phía trước, đùi + má đùi phía sau. */
export function chickenHalf(A: Art, cx: number, cy: number, s: number, deg: number) {
  const body = smooth([[-205, -38], [-120, -70], [0, -80], [100, -72], [162, -48], [186, -4], [160, 50], [80, 92], [-30, 106], [-140, 86], [-208, 30]]);
  const cut = smooth(
    [[-205, -38], [-120, -70], [0, -80], [100, -72], [162, -48], [158, -62], [98, -88], [0, -95], [-122, -85], [-210, -50]],
    true,
    0.6,
  );
  const thigh = A.blob(118, 44, 92, 66, 12, 0.04, 24);
  // má đùi: to ở gốc, thon dần về đầu xương
  const [s0, s1]: [Pt, Pt] = [[150, 88], [292, 150]];
  const len = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
  const [ux, uy] = [(s1[0] - s0[0]) / len, (s1[1] - s0[1]) / len];
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const w = 30 - 17 * t + 7 * Math.sin(Math.PI * t * 0.9);
    const [x, y] = [s0[0] + ux * len * t, s0[1] + uy * len * t];
    L.push([x - uy * w, y + ux * w]);
    R.push([x + uy * w, y - ux * w]);
  }
  const drum = smooth([...L, ...R.reverse()]);
  const knobAt: Pt = [s1[0] + ux * 13, s1[1] + uy * 13];
  const knobDeg = (Math.atan2(uy, ux) * 180) / Math.PI;
  const wing = smooth([[-80, 84], [-150, 80], [-212, 104], [-238, 142], [-222, 168], [-176, 160], [-128, 138], [-92, 116]]);
  const tip = smooth([[-226, 150], [-262, 168], [-270, 186], [-246, 182], [-214, 168]]);
  const all = body + thigh + drum + wing + tip;
  const part = (d: string, fx = 0.4, fy = 0.34) => path(d, { fill: A.rg(SKIN.map(([o, c]) => [o, c] as [number, string]), fx, fy, 0.72) });
  const bumps = new Bag();
  for (let i = 0; i < 340; i++) bumps.add("#fff6d2", { ...pt(A, 30, 40, 300, 150), rx: A.r(1, 2.6), ry: A.r(1, 2.2), deg: 0 });
  const spots = new Bag();
  for (let i = 0; i < 40; i++) spots.add(A.pick(["#c27a26", "#a8641a"]), { ...pt(A, 30, 30, 290, 150), rx: A.r(4, 12), ry: A.r(3, 7), deg: A.r(0, 180) });
  const hoaTieu = new Bag();
  for (let i = 0; i < 70; i++) hoaTieu.add(A.pick(["#6a2a14", "#4a1a0a", "#8a3a1c"]), { ...pt(A, 20, 20, 300, 160), rx: A.r(2, 3.6), ry: A.r(2, 3.2), deg: 0 });
  const salt = new Bag();
  for (let i = 0; i < 90; i++) salt.add("#ffffff", { ...pt(A, 0, 10, 260, 120), rx: A.r(1.2, 2.6), ry: A.r(1, 2.2), deg: A.r(0, 180) });
  const crease = (d: string, w = 6, op = 0.5) => path(d, { stroke: "#8a5210", "stroke-width": w, fill: "none", opacity: op, "stroke-linecap": "round", filter: A.blur(3) });
  return g(
    [
      shade(A, all, deg, 16, 0.5, 12, 20),
      // đầu xương má đùi
      path(A.blob(knobAt[0], knobAt[1], 17, 13, 8, 0.08, knobDeg), { fill: A.rg([[0, "#fff8e8"], [0.7, "#ead6ae"], [1, "#c4a676"]]), stroke: "#9a7a4a", "stroke-width": 1.4 }),
      part(tip, 0.5, 0.4),
      part(wing, 0.45, 0.35),
      part(drum, 0.4, 0.3),
      part(body, 0.42, 0.3),
      // mép cắt dọc ức: thịt trắng ngà + sụn xương ức
      path(cut, { fill: A.lg([[0, "#fbf0d8"], [1, "#e6cfa2"]]) }),
      path("M-200 -44C-120 -78 0 -88 100 -80C130 -76 150 -66 160 -56", { stroke: "#fffaf0", "stroke-width": 3, fill: "none", opacity: 0.8 }),
      path("M-205 -38C-120 -70 0 -80 100 -72C130 -66 150 -58 162 -48", { stroke: "#b07a2a", "stroke-width": 2.5, fill: "none", opacity: 0.6 }),
      part(thigh, 0.38, 0.32),
      crease("M48 -6C34 30 46 80 92 108"),
      crease("M-210 76C-170 70 -120 76 -80 96", 7, 0.45),
      crease("M-232 150C-222 158 -214 164 -208 168", 4, 0.45),
      crease("M164 66C176 84 186 100 196 112", 5, 0.4),
      g(
        [
          spots.svg({ opacity: 0.35, filter: A.blur(3) }),
          bumps.svg({ opacity: 0.4 }),
          path(body, { fill: A.rg([[0, "#fff", 0], [0.55, "#fff", 0], [1, "#6a3a08", 0.32]], 0.4, 0.3, 0.72) }),
          path(thigh, { fill: A.rg([[0, "#fff", 0], [0.5, "#fff", 0], [1, "#6a3a08", 0.38]], 0.38, 0.32, 0.7) }),
          path(drum, { fill: A.rg([[0, "#fff", 0], [0.45, "#fff", 0], [1, "#6a3a08", 0.36]], 0.5, 0.3, 0.7) }),
          path(wing, { fill: A.rg([[0, "#fff", 0], [0.5, "#fff", 0], [1, "#6a3a08", 0.34]], 0.45, 0.35, 0.7) }),
          hoaTieu.svg({ opacity: 0.85 }),
          salt.svg({ opacity: 0.75 }),
        ],
        { "clip-path": A.clip(path(all)) },
      ),
      glint(A, -70, -30, 95, 20, -6, 0.5),
      glint(A, 40, 10, 50, 10, -10, 0.35),
      glint(A, 100, 18, 42, 12, 24, 0.5),
      glint(A, 210, 108, 34, 7, 22, 0.5),
      glint(A, -170, 112, 28, 7, 30, 0.45),
    ],
    { transform: tr(cx, cy, deg, s) },
  );
}

/** Miếng gà / thịt rim sốt (gà rang gừng, thịt kho…). */
export function chunks(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, c: [string, string, string], size: [number, number] = [26, 40]) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    const r = A.r(size[0], size[1]);
    const d = A.blob(x, y, r, r * A.r(0.6, 0.85), 9, 0.14, A.r(0, 180));
    out.push(
      path(d, { fill: SH, opacity: 0.4, filter: A.blur(4), transform: "translate(4 7)" }),
      path(d, { fill: A.rg([[0, c[0]], [0.6, c[1]], [1, c[2]]], 0.4, 0.35, 0.7) }),
      glint(A, x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.1, A.r(-40, 0), 0.5),
    );
  }
  return g(out);
}

export function gingerStrips(A: Art, cx: number, cy: number, rx: number, ry: number, n: number) {
  return julienne(A, cx, cy, rx, ry, n, ["#f3d98e", "#ecc96e", "#f8e6ae"], [3, 4.5], [18, 34]);
}

/** Nước sốt sóng sánh (nước kho, sốt cà…). */
export function sauce(A: Art, cx: number, cy: number, rx: number, ry: number, c: [string, string, string]) {
  const d = A.blob(cx, cy, rx, ry, 12, 0.08);
  return g([
    path(d, { fill: A.rg([[0, c[0]], [0.7, c[1]], [1, c[2]]], 0.45, 0.4, 0.65) }),
    glint(A, cx - rx * 0.35, cy - ry * 0.4, rx * 0.25, ry * 0.05, -25, 0.4),
    glint(A, cx + rx * 0.3, cy + ry * 0.35, rx * 0.15, ry * 0.03, -25, 0.25),
  ]);
}

/** Thịt ba chỉ kho tàu: thấy rõ các lớp bì, mỡ, nạc. */
export function porkBelly(A: Art, x: number, y: number, s: number, deg: number) {
  const d = A.blob(0, 0, s / 2, s * 0.42, 10, 0.07);
  const bands: [number, number, string][] = [
    [-0.5, -0.36, "#4a1a06"],
    [-0.36, -0.14, "#e3a964"],
    [-0.14, 0.12, "#7e3412"],
    [0.12, 0.24, "#dca060"],
    [0.24, 0.5, "#8a3c16"],
  ];
  return g(
    [
      shade(A, d, deg, 5, 0.5, 5, 8),
      g(
        [
          ...bands.map(([a, b, c]) => rect(-s, a * s, s * 2, (b - a) * s + 0.5, { fill: c })),
          path(d, { fill: A.lg([[0, "#ffd49a", 0.25], [0.5, "#000", 0], [1, "#000", 0.35]], 0, 0, 1, 1) }),
          path(d, { fill: "none", stroke: "#3a1204", "stroke-width": s * 0.1, opacity: 0.55, filter: A.blur(s * 0.04) }),
        ],
        { "clip-path": A.clip(path(d)) },
      ),
      glint(A, -s * 0.15, -s * 0.25, s * 0.22, s * 0.04, -8, 0.7),
      glint(A, s * 0.1, s * 0.08, s * 0.14, s * 0.03, -8, 0.4),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Trứng kho: nguyên quả (nâu) hoặc bổ đôi (thấy lòng đỏ). */
export function braisedEgg(A: Art, x: number, y: number, r: number, deg: number, halved = false) {
  const d = `M${-r} 0C${-r} ${-r * 0.75} ${r} ${-r * 0.8} ${r * 1.05} 0C${r} ${r * 0.8} ${-r} ${r * 0.75} ${-r} 0Z`;
  return g(
    [
      shade(A, d, deg, 4, 0.45),
      path(d, { fill: A.rg(halved ? [[0, "#f3d8a8"], [1, "#c98a45"]] : [[0, "#d9a55e"], [0.7, "#a86a2a"], [1, "#6e3c12"]], 0.4, 0.35, 0.7) }),
      halved ? circle(r * 0.05, 0, r * 0.45, { fill: A.rg([[0, "#ffd76a"], [1, "#e49a1a"]]) }) : "",
      halved ? circle(r * 0.05, 0, r * 0.45, { fill: "none", stroke: "#b8741a", "stroke-width": 2, opacity: 0.6 }) : "",
      glint(A, -r * 0.35, -r * 0.35, r * 0.35, r * 0.1, -20, 0.7),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Khúc cá kho tộ (cá basa/cá trê cắt khoanh). */
export function fishSteak(A: Art, x: number, y: number, r: number, deg: number) {
  const d = A.blob(0, 0, r, r * 0.78, 12, 0.06);
  const seg: string[] = [];
  for (let k = 0.35; k < 1; k += 0.2) seg.push(`M${-r * k} ${-r * 0.1}Q0 ${r * 0.35 * k} ${r * k} ${-r * 0.1}`);
  return g(
    [
      shade(A, d, deg, 6, 0.5, 6, 10),
      path(d, { fill: A.rg([[0, "#c98a4a"], [0.6, "#8e4a1c"], [1, "#4a1e08"]], 0.4, 0.38, 0.65) }),
      path(d, { fill: "none", stroke: "#2a0f04", "stroke-width": r * 0.12, opacity: 0.75 }),
      path(seg.join(""), { stroke: "#5a2a0c", "stroke-width": 2, fill: "none", opacity: 0.5 }),
      circle(0, -r * 0.08, r * 0.14, { fill: "#ecd9b4" }),
      circle(0, -r * 0.08, r * 0.14, { fill: "none", stroke: "#8a5a2a", "stroke-width": 2 }),
      glint(A, -r * 0.3, -r * 0.35, r * 0.4, r * 0.08, -20, 0.55),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Chả viên nướng (bún chả). */
export function patty(A: Art, x: number, y: number, r: number) {
  const d = A.blob(x, y, r, r * 0.88, 10, 0.1);
  const burn: string[] = [];
  for (let i = 0; i < 5; i++) {
    const p = pt(A, x, y, r * 0.7, r * 0.6);
    burn.push(ellipse(p.x, p.y, A.r(4, 10), A.r(3, 7), { fill: "#2a0d02", opacity: 0.6 }));
  }
  return g([
    path(d, { fill: SH, opacity: 0.4, filter: A.blur(3), transform: "translate(3 5)" }),
    path(d, { fill: A.rg([[0, "#b8692e"], [0.7, "#8a4316"], [1, "#4e1f06"]], 0.4, 0.35, 0.7) }),
    g(g(burn, { filter: A.blur(2) }), { "clip-path": A.clip(path(d)) }),
    glint(A, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.1, -25, 0.5),
  ]);
}

/** Thịt ba chỉ nướng thái miếng (chả miếng). */
export function grilledSlice(A: Art, x: number, y: number, len: number, wid: number, deg: number) {
  const d = A.blob(0, 0, len / 2, wid / 2, 10, 0.1);
  return g(
    [
      shade(A, d, deg, 3, 0.4, 3, 5),
      path(d, { fill: A.lg([[0, "#8a3a12"], [0.35, "#c47a3e"], [0.5, "#f0c58a"], [0.65, "#b5652a"], [1, "#6a2a0a"]]) }),
      path(d, { fill: "none", stroke: "#2a0c02", "stroke-width": wid * 0.18, opacity: 0.6, filter: A.blur(2) }),
      ellipse(-len * 0.15, -wid * 0.1, len * 0.08, wid * 0.2, { fill: "#2a0c02", opacity: 0.5, filter: A.blur(2) }),
      glint(A, 0, -wid * 0.2, len * 0.3, wid * 0.06, 0, 0.5),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Lát bò: tái (hồng, mép tái chín) hoặc nạm (nâu xám, có dải mỡ). */
export function beefSlice(A: Art, x: number, y: number, len: number, wid: number, deg: number, kind: "rare" | "brisket") {
  const d = A.blob(0, 0, len / 2, wid / 2, 13, 0.16);
  const rare = kind === "rare";
  const grain: string[] = [];
  for (let i = 0; i < 6; i++) grain.push(curl(A, A.r(-len * 0.3, len * 0.3), A.r(-wid * 0.3, wid * 0.3), A.r(len * 0.2, len * 0.5), A.r(-5, 5), A.r(-0.4, 0.4)));
  return g(
    [
      shade(A, d, deg, 3, 0.25, 3, 5),
      path(d, { fill: A.rg(rare ? [[0, "#e98d93"], [0.55, "#d16a72"], [0.8, "#b98a84"], [1, "#9b776e"]] : [[0, "#a9846c"], [0.8, "#7a5440"], [1, "#5e3e2c"]], 0.45, 0.45, 0.62), opacity: 0.95 }),
      rare ? "" : path(`M${-len * 0.42} ${wid * 0.22}C${-len * 0.1} ${wid * 0.34} ${len * 0.2} ${wid * 0.3} ${len * 0.42} ${wid * 0.18}`, { stroke: "#f3e8d4", "stroke-width": wid * 0.14, fill: "none", opacity: 0.9, "stroke-linecap": "round" }),
      path(grain.join(""), { stroke: rare ? "#f8c4c4" : "#d9c2a4", "stroke-width": rare ? 1.6 : 1.4, fill: "none", opacity: 0.55 }),
      glint(A, -len * 0.15, -wid * 0.2, len * 0.22, wid * 0.05, -10, 0.4),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Thịt bò xào thái mỏng. */
export const beefBits = (A: Art, cx: number, cy: number, rx: number, ry: number, n: number) =>
  chunks(A, cx, cy, rx, ry, n, ["#9a5a35", "#6d3a1e", "#3e1d0c"], [12, 20]);

/** Viên xíu mại. */
export function meatball(A: Art, x: number, y: number, r: number) {
  return g([
    circle(x + 4, y + 7, r, { fill: SH, opacity: 0.45, filter: A.blur(4) }),
    circle(x, y, r, { fill: A.rg([[0, "#e2a77a"], [0.55, "#b0643a"], [1, "#6a3016"]], 0.38, 0.33, 0.7) }),
    circle(x, y, r, { fill: A.rg([[0, "#d8401e", 0], [0.6, "#d8401e", 0.25], [1, "#a82a10", 0.6]], 0.5, 0.2, 0.8) }),
    pepper(A, x, y, r * 0.6, r * 0.6, 6, "#5a2a12"),
    glint(A, x - r * 0.35, y - r * 0.4, r * 0.25, r * 0.12, -35, 0.75),
  ]);
}

/** Con tôm nhỏ (cong chữ C). */
export function shrimp(A: Art, x: number, y: number, s: number, deg: number) {
  const segs: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = 200 + i * 26;
    const [px, py] = [Math.cos((a * Math.PI) / 180) * 18, Math.sin((a * Math.PI) / 180) * 18];
    segs.push(ellipse(px, py, 9 - i * 0.6, 7 - i * 0.5, { fill: A.lg([[0, "#ffb08a"], [1, "#e8603a"]], 0, 0, 1, 1), stroke: "#fff", "stroke-width": 1, "stroke-opacity": 0.6, transform: `rotate(${a + 90} ${num(px)} ${num(py)})` }));
  }
  return g([path("M17 0l12 -6l-2 12z", { fill: "#e8603a" }), ...segs.reverse()], { transform: tr(x, y, deg, s) });
}

// ───────────── Rau, nấm, đậu ─────────────

/** Rau muống xào tỏi. */
export function rauMuong(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, garlicOn = true) {
  const stems: string[] = [];
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx * 0.95, ry * 0.95);
    const len = A.r(40, 86);
    const w = A.r(6.5, 9.5);
    const deg = A.r(0, 180);
    stems.push(
      g(
        [
          rect(-len / 2 + 2, -w / 2 + 3, len, w, { rx: w / 2, fill: SH, opacity: 0.3, filter: A.blur(2) }),
          rect(-len / 2, -w / 2, len, w, { rx: w / 2, fill: A.lg([[0, "#2f6d1a"], [0.4, "#7fc04d"], [0.6, "#a6d978"], [1, "#3e7d22"]]) }),
          rect(-len / 2 + 3, -w * 0.15, len - 6, w * 0.25, { rx: 1, fill: "#e4f5c6", opacity: 0.6 }),
        ],
        { transform: tr(x, y, deg) },
      ),
    );
    if (A.chance(0.3)) {
      const p = pt(A, cx, cy, rx * 0.85, ry * 0.85);
      stems.push(leaf(A, p.x, p.y, A.r(36, 54), A.r(9, 12), A.r(0, 360), ["#1f5414", "#3f8a26"]));
    }
  }
  return g([
    ellipse(cx, cy, rx, ry, { fill: "#4a7a20", opacity: 0.5, filter: A.blur(10) }),
    ...stems,
    garlicOn ? garlic(A, cx, cy, rx * 0.8, ry * 0.8, Math.round(n * 0.8)) : "",
    path(ellipsesD(Array.from({ length: 14 }, () => ({ ...pt(A, cx, cy, rx * 0.8, ry * 0.8), rx: A.r(3, 7), ry: 1.4, deg: A.r(-30, 0) }))), { fill: "#fff", opacity: 0.6 }),
  ]);
}

export function broccoli(A: Art, x: number, y: number, r: number) {
  const buds: string[] = [];
  for (let i = 0; i < 18; i++) {
    const p = pt(A, x, y, r * 0.8, r * 0.8);
    buds.push(circle(p.x, p.y, r * A.r(0.26, 0.36), { fill: A.rg([[0, "#6aa83f"], [1, "#2a5e1a"]], 0.4, 0.35, 0.7) }));
  }
  return g([circle(x + 4, y + 7, r, { fill: SH, opacity: 0.4, filter: A.blur(4) }), ...buds, glint(A, x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.1, -30, 0.35)]);
}

export function carrotSlice(A: Art, x: number, y: number, r: number, flower = true) {
  const d = flower
    ? smooth(Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const k = i % 2 ? 0.8 : 1;
        return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k] as Pt;
      }))
    : A.blob(x, y, r, r, 8, 0.03);
  return g([
    path(d, { fill: SH, opacity: 0.35, filter: A.blur(2), transform: "translate(2 4)" }),
    path(d, { fill: A.rg([[0, "#ffb04a"], [0.55, "#f7902a"], [0.62, "#ffc070"], [1, "#e8741a"]]) }),
    glint(A, x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.1, -30, 0.5),
  ]);
}

export function snowPea(A: Art, x: number, y: number, len: number, deg: number) {
  const d = `M0 0C${len * 0.2} -14 ${len * 0.8} -14 ${len} 0C${len * 0.8} 10 ${len * 0.2} 10 0 0Z`;
  return g(
    [
      shade(A, d, deg, 2, 0.35, 3, 5),
      path(d, { fill: A.lg([[0, "#8fd35a"], [1, "#3f8a22"]]) }),
      ...[0.25, 0.45, 0.65].map((k) => ellipse(len * k, -1, 6, 4, { fill: "#b8e88a", opacity: 0.6 })),
    ],
    { transform: tr(x, y, deg) },
  );
}

export function sprouts(A: Art, cx: number, cy: number, rx: number, ry: number, n: number) {
  const st = new Strokes();
  const heads = new Bag();
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    const a = A.r(0, Math.PI);
    const len = A.r(30, 52);
    st.add(A.pick(["#fbf8ee", "#f2eedd"]), curl(A, x, y, len, A.r(-6, 6), a));
    heads.add(A.pick(["#efe39a", "#e2d47a"]), { x: x + (Math.cos(a) * len) / 2, y: y + (Math.sin(a) * len) / 2, rx: 5, ry: 3.5, deg: (a * 180) / Math.PI });
  }
  return g([st.svg(5, { stroke: "#d7d0b8" }), st.svg(3.4), heads.svg()]);
}

/** Lá rau trong canh (mồng tơi, cải). */
export function soupGreens(A: Art, cx: number, cy: number, rx: number, ry: number, n: number, c: [string, string] = ["#245c16", "#4f9a30"]) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    const r = A.r(18, 30);
    const d = A.blob(x, y, r, r * 0.8, 10, 0.12, A.r(0, 180));
    out.push(path(d, { fill: A.rg([[0, c[1]], [1, c[0]]], 0.4, 0.35, 0.7), opacity: A.r(0.75, 0.95) }), glint(A, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.08, -30, 0.45));
  }
  return g(out);
}

/** Rong biển trong canh. */
export function seaweed(A: Art, cx: number, cy: number, rx: number, ry: number, n: number) {
  const st = new Strokes();
  for (let i = 0; i < n; i++) {
    const { x, y } = pt(A, cx, cy, rx, ry);
    st.add(A.pick(["#1f3a1c", "#2e4a24", "#25401f"]), curl(A, x, y, A.r(40, 80), A.r(-14, 14)));
  }
  return g([st.svg(10, { opacity: 0.85 }), st.svg(3, { stroke: "#5a7a3a", opacity: 0.4 })]);
}

/** Đậu phụ: rán vàng hoặc non trắng. */
export function tofu(A: Art, x: number, y: number, s: number, deg: number, kind: "fried" | "silken" = "fried") {
  const d = `M${-s / 2 + 8} ${-s / 2}H${s / 2 - 8}Q${s / 2} ${-s / 2} ${s / 2} ${-s / 2 + 8}V${s / 2 - 8}Q${s / 2} ${s / 2} ${s / 2 - 8} ${s / 2}H${-s / 2 + 8}Q${-s / 2} ${s / 2} ${-s / 2} ${s / 2 - 8}V${-s / 2 + 8}Q${-s / 2} ${-s / 2} ${-s / 2 + 8} ${-s / 2}Z`;
  const fried = kind === "fried";
  const pores = new Bag();
  if (fried) for (let i = 0; i < s * 0.6; i++) pores.add("#d49a42", { ...pt(A, 0, 0, s * 0.42, s * 0.42), rx: A.r(0.8, 2), ry: A.r(0.8, 1.6), deg: 0 });
  return g(
    [
      shade(A, d, deg, 4, 0.4),
      path(d, { fill: A.rg(fried ? [[0, "#f7dd9a"], [0.6, "#e9b65a"], [1, "#b8741e"]] : [[0, "#fffdf6"], [0.7, "#f6eedc"], [1, "#d9cdb2"]], 0.4, 0.38, 0.72) }),
      pores.svg({ opacity: 0.5 }),
      glint(A, -s * 0.15, -s * 0.22, s * 0.25, s * 0.06, -20, fried ? 0.5 : 0.8),
    ],
    { transform: tr(x, y, deg) },
  );
}

export function shiitake(A: Art, x: number, y: number, r: number, deg: number) {
  return g(
    [
      circle(3, 5, r, { fill: SH, opacity: 0.4, filter: A.blur(3) }),
      path(A.blob(0, 0, r, r * 0.92, 9, 0.05), { fill: A.rg([[0, "#9a6a3e"], [0.7, "#6a3e1c"], [1, "#3e200c"]], 0.4, 0.35, 0.7) }),
      path(`M${-r * 0.55} 0L${r * 0.55} 0M0 ${-r * 0.55}L0 ${r * 0.55}`, { stroke: "#e0c08e", "stroke-width": r * 0.12, "stroke-linecap": "round", opacity: 0.85 }),
      glint(A, -r * 0.35, -r * 0.4, r * 0.3, r * 0.1, -35, 0.55),
    ],
    { transform: tr(x, y, deg) },
  );
}

export function strawMushroom(A: Art, x: number, y: number, r: number, deg: number) {
  const d = `M${-r} 0C${-r} ${-r * 0.7} ${r * 0.9} ${-r * 0.75} ${r} 0C${r * 0.9} ${r * 0.75} ${-r} ${r * 0.7} ${-r} 0Z`;
  return g(
    [
      shade(A, d, deg, 3, 0.4, 3, 5),
      path(d, { fill: A.lg([[0, "#6e665a"], [0.5, "#a49a86"], [0.55, "#efe6d0"], [1, "#d9ccb0"]], 0, 0, 1, 0) }),
      glint(A, -r * 0.4, -r * 0.3, r * 0.3, r * 0.08, -10, 0.45),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Miếng dứa, cà chua bổ cau, dọc mùng – cho canh chua. */
export function pineapple(A: Art, x: number, y: number, s: number, deg: number) {
  const d = `M0 ${-s / 2}L${s * 0.55} ${s / 2}L${-s * 0.55} ${s / 2}Z`;
  return g([shade(A, d, deg, 2, 0.3, 2, 4), path(d, { fill: A.lg([[0, "#ffe27a"], [1, "#f2b62c"]]), stroke: "#e0a020", "stroke-width": 1.5, "stroke-linejoin": "round" })], {
    transform: tr(x, y, deg),
  });
}
export function tomatoWedge(A: Art, x: number, y: number, s: number, deg: number) {
  const d = `M${-s / 2} 0A${s / 2} ${s * 0.35} 0 0 1 ${s / 2} 0Q0 ${s * 0.15} ${-s / 2} 0Z`;
  return g([shade(A, d, deg, 2, 0.35, 2, 4), path(d, { fill: A.lg([[0, "#ff6a50"], [1, "#c8261a"]]) }), ellipse(0, -s * 0.12, s * 0.25, s * 0.06, { fill: "#f7b0a0", opacity: 0.8 })], {
    transform: tr(x, y, deg),
  });
}
export function docMung(A: Art, x: number, y: number, s: number, deg: number) {
  const d = `M${-s / 2} 0A${s / 2} ${s / 2} 0 0 1 ${s / 2} 0L${s * 0.3} 0A${s * 0.3} ${s * 0.3} 0 0 0 ${-s * 0.3} 0Z`;
  return g([path(d, { fill: A.lg([[0, "#d9eec0"], [1, "#a8cf88"]]), stroke: "#7aa85a", "stroke-width": 1.2, opacity: 0.9 })], { transform: tr(x, y, deg) });
}

/** Cà pháo muối. */
export function caPhao(A: Art, x: number, y: number, r: number) {
  return g([
    circle(x + 3, y + 5, r, { fill: SH, opacity: 0.4, filter: A.blur(3) }),
    circle(x, y, r, { fill: A.rg([[0, "#fbf6d8"], [0.7, "#e6e0a6"], [1, "#b8b46a"]], 0.4, 0.35, 0.7) }),
    circle(x, y, r * 0.45, { fill: "none", stroke: "#cfc98a", "stroke-width": 2 }),
    path(A.blob(x + r * 0.05, y + r * 0.05, r * 0.22, r * 0.22, 6, 0.3), { fill: "#5a7a2a", opacity: 0.7 }),
    glint(A, x - r * 0.35, y - r * 0.35, r * 0.3, r * 0.12, -35, 0.7),
  ]);
}

// ───────────── Bún, phở ─────────────

/** Vắt bún rối. */
export function bunNest(A: Art, cx: number, cy: number, r: number) {
  const st = new Strokes();
  for (let i = 0; i < r * 2.2; i++) {
    const { x, y } = pt(A, cx, cy, r * 0.78, r * 0.78);
    const rr = A.r(12, r * 0.35);
    const a0 = A.r(0, 360);
    st.add(A.pick(["#fffefa", "#f5f2e9", "#ebe6d9"]), arc(x, y, rr, a0, a0 + A.r(80, 220)));
  }
  const d = A.blob(cx, cy, r, r * 0.95, 14, 0.06);
  return g([
    path(d, { fill: SH, opacity: 0.35, filter: A.blur(8), transform: "translate(6 10)" }),
    path(d, { fill: A.rg([[0, "#f7f5ee"], [1, "#d6cfbd"]]) }),
    g([st.svg(3.4, { stroke: "#c9c1ab", opacity: 0.6 }), st.svg(2.4)], { "clip-path": A.clip(path(d)) }),
    volume(A, d, "#4a3e24", 0.3),
  ]);
}

/** Bánh phở trong nước dùng. */
export function phoNoodles(A: Art, cx: number, cy: number, r: number) {
  const st = new Strokes();
  for (let i = 0; i < 46; i++) {
    const { x, y } = pt(A, cx, cy, r * 0.75, r * 0.75);
    st.add(A.pick(["#fbf8ef", "#f1ecdd"]), curl(A, x, y, A.r(r * 0.3, r * 0.7), A.r(-r * 0.12, r * 0.12)));
  }
  return g([st.svg(10, { stroke: "#d8d0bb", opacity: 0.7 }), st.svg(8, { opacity: 0.92 })]);
}

// ───────────── Bánh mì, bánh ngọt ─────────────

/** Ổ bánh mì Việt (vỏ giòn, hai đầu nhọn). `fill` = có nhân lộ ra ở đường xẻ. */
export function baguette(A: Art, cx: number, cy: number, len: number, wid: number, deg: number, o: { fill?: "pate" | "xiumai" | "que"; dark?: boolean } = {}) {
  const L = len / 2;
  const Wd = wid / 2;
  const d = `M${-L} 0C${-L * 0.8} ${-Wd * 1.05} ${L * 0.8} ${-Wd * 1.05} ${L} 0C${L * 0.8} ${Wd * 1.05} ${-L * 0.8} ${Wd * 1.05} ${-L} 0Z`;
  const blisters = new Bag();
  for (let i = 0; i < len * 0.35; i++) blisters.add("#fbe3b0", { ...pt(A, 0, 0, L * 0.85, Wd * 0.8), rx: A.r(1.2, 3), ry: A.r(1, 2), deg: 0 });
  const crustC: [number, string][] = o.dark
    ? [
        [0, "#a8601e"],
        [0.3, "#d08a3a"],
        [0.55, "#e7b062"],
        [1, "#7a3e10"],
      ]
    : [
        [0, "#b8702a"],
        [0.28, "#e0a050"],
        [0.5, "#f3cf88"],
        [1, "#8a4a16"],
      ];
  const slit = `M${-L * 0.78} ${-Wd * 0.05}C${-L * 0.3} ${-Wd * 0.25} ${L * 0.3} ${-Wd * 0.25} ${L * 0.78} ${-Wd * 0.05}`;
  const filling: string[] = [];
  if (o.fill && o.fill !== "que") {
    for (let i = 0; i < 14; i++) {
      const t = A.r(-0.7, 0.7);
      const fx = t * L;
      const fy = -Wd * 0.2 * (1 - t * t) + A.r(-4, 4);
      const kind = A.pick(o.fill === "pate" ? ["ham", "ham", "cuc", "herb", "chili", "carrot"] : ["meat", "meat", "herb", "cuc", "sauce"]);
      if (kind === "ham") filling.push(ellipse(fx, fy - 6, A.r(18, 30), A.r(7, 11), { fill: A.pick(["#e89a9a", "#f2b3ae", "#d97f80"]), stroke: "#fbe8e2", "stroke-width": 2, transform: `rotate(${num(A.r(-15, 15))} ${num(fx)} ${num(fy)})` }));
      if (kind === "meat") filling.push(circle(fx, fy - 6, A.r(9, 13), { fill: A.rg([[0, "#c8804e"], [1, "#8a3e1a"]]) }), circle(fx, fy - 4, A.r(6, 9), { fill: "#c83a1a", opacity: 0.55 }));
      if (kind === "cuc") filling.push(rect(fx - 22, fy - 10, 44, 7, { rx: 3, fill: A.lg([[0, "#2c661c"], [0.4, "#cfe7a4"], [1, "#e6f2c6"]]), transform: `rotate(${num(A.r(-10, 10))} ${num(fx)} ${num(fy)})` }));
      if (kind === "herb") filling.push(cilantro(A, fx - 10, fy - 6, 0.9, A.r(-120, -60)));
      if (kind === "chili") filling.push(circle(fx, fy - 4, 5, { fill: "#d8261b" }), circle(fx, fy - 4, 2.6, { fill: "#f7c9a0" }));
      if (kind === "carrot") filling.push(rect(fx - 14, fy - 8, 28, 4, { rx: 2, fill: "#f08a24", transform: `rotate(${num(A.r(-30, 30))} ${num(fx)} ${num(fy)})` }));
      if (kind === "sauce") filling.push(ellipse(fx, fy - 4, A.r(10, 16), 5, { fill: "#c8401e", opacity: 0.8 }));
    }
  }
  return g(
    [
      shade(A, d, deg, wid * 0.1, 0.45, wid * 0.06, wid * 0.12),
      path(d, { fill: A.lg(crustC.map(([a, c]) => [a, c] as [number, string]), 0, 0, 0, 1) }),
      g([blisters.svg({ opacity: 0.55 }), path(d, { fill: "none", stroke: "#6e3208", "stroke-width": wid * 0.12, opacity: 0.45, filter: A.blur(wid * 0.05) })], {
        "clip-path": A.clip(path(d)),
      }),
      o.fill ? path(slit, { stroke: "#4a2408", "stroke-width": wid * 0.16, fill: "none", "stroke-linecap": "round", opacity: 0.85 }) : "",
      o.fill ? path(slit, { stroke: o.fill === "xiumai" ? "#b8452a" : "#8a5434", "stroke-width": wid * 0.09, fill: "none", "stroke-linecap": "round" }) : "",
      ...filling,
      o.fill
        ? ""
        : path(`M${-L * 0.7} ${-Wd * 0.15}C${-L * 0.3} ${-Wd * 0.4} ${L * 0.3} ${-Wd * 0.4} ${L * 0.7} ${-Wd * 0.15}`, {
            stroke: "#fbe1a8",
            "stroke-width": wid * 0.12,
            fill: "none",
            "stroke-linecap": "round",
            opacity: 0.85,
          }),
      glint(A, -L * 0.25, -Wd * 0.45, L * 0.4, Wd * 0.08, -2, 0.45),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

/** Bánh sừng bò nhìn từ trên: thân cong trăng khuyết liền khối, các múi cuộn hình chữ V, vết nướng bóng. */
export function croissant(A: Art, cx: number, cy: number, s: number, deg: number) {
  const R = 140;
  const n = 40;
  const at = (t: number) => ((198 + 144 * t) * Math.PI) / 180;
  const half = (t: number) => 9 + 62 * Math.pow(Math.sin(Math.PI * t), 0.72);
  const P = (t: number, k: number): Pt => {
    const a = at(t);
    const r = R + k * half(t);
    return [Math.cos(a) * r, Math.sin(a) * r + R * 0.55 + 34];
  };
  const outer: Pt[] = [];
  const inner: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    outer.push(P(i / n, 1));
    inner.push(P(i / n, -1));
  }
  const body = smooth([...outer, ...inner.reverse()]);
  const bands = 7;
  const creases: string[] = [];
  const lights: string[] = [];
  const shines: string[] = [];
  for (let k = 1; k < bands; k++) {
    const t = k / bands + A.r(-0.012, 0.012);
    const [a, b] = [P(t, 1.08), P(t, -1.08)];
    const m = P(t, 0);
    const m2 = P(t + 0.01, 0);
    const len = Math.hypot(m2[0] - m[0], m2[1] - m[1]);
    const bow = t < 0.5 ? 16 : -16;
    const c: Pt = [m[0] + ((m2[0] - m[0]) / len) * bow, m[1] + ((m2[1] - m[1]) / len) * bow];
    creases.push(`M${num(a[0])} ${num(a[1])}Q${num(c[0])} ${num(c[1])} ${num(b[0])} ${num(b[1])}`);
    lights.push(`M${num(a[0] + 5)} ${num(a[1] - 3)}Q${num(c[0] + 5)} ${num(c[1] - 3)} ${num(b[0] + 5)} ${num(b[1] - 3)}`);
  }
  for (let i = 0; i < bands; i++) {
    const t = (i + 0.5) / bands;
    const [x, y] = P(t, 0.35);
    const [x2, y2] = P(t + 0.01, 0.35);
    const ang = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
    shines.push(ellipse(x, y, 20 + 8 * Math.sin(Math.PI * t), half(t) * 0.38, { transform: `rotate(${num(ang)} ${num(x)} ${num(y)})` }));
  }
  const flakes = new Strokes();
  for (let i = 0; i < 40; i++) {
    const t = A.r(0.05, 0.95);
    const [x, y] = P(t, A.r(-0.8, 0.9));
    flakes.add(A.pick(["#ffe2a2", "#f7c978"]), curl(A, x, y, A.r(6, 14), A.r(-2, 2)));
  }
  const crumbs = new Bag();
  for (let i = 0; i < 18; i++) crumbs.add(A.pick(["#e9a94e", "#c8782a", "#f4d08a"]), { ...pt(A, 0, 70, 220, 70), rx: A.r(2, 5), ry: A.r(1.5, 3.5), deg: A.r(0, 180) });
  return g(
    [
      path(body, { fill: SH, opacity: 0.42, filter: A.blur(9), transform: off(deg, 10, 15) }),
      crumbs.svg({ opacity: 0.9 }),
      path(body, { fill: A.rg([[0, "#f7c873"], [0.5, "#df9238"], [0.82, "#a8581a"], [1, "#6e3410"]], 0.45, 0.32, 0.72) }),
      g(
        [
          circle(P(0, 0)[0], P(0, 0)[1], 30, { fill: "#6a2e08", opacity: 0.55, filter: A.blur(10) }),
          circle(P(1, 0)[0], P(1, 0)[1], 30, { fill: "#6a2e08", opacity: 0.55, filter: A.blur(10) }),
          path(inner.length ? smooth(inner, false) : "", { stroke: "#5a2606", "stroke-width": 18, fill: "none", opacity: 0.35, filter: A.blur(6) }),
          g(shines, { fill: "#fff3cf", opacity: 0.45, filter: A.blur(7) }),
          path(creases.join(""), { stroke: "#5e2806", "stroke-width": 5, fill: "none", opacity: 0.55, "stroke-linecap": "round", filter: A.blur(1.6) }),
          path(lights.join(""), { stroke: "#ffe1a0", "stroke-width": 2.4, fill: "none", opacity: 0.55, "stroke-linecap": "round" }),
          flakes.svg(1.6, { opacity: 0.6 }),
        ],
        { "clip-path": A.clip(path(body)) },
      ),
      path(body, { fill: "none", stroke: "#7a3a0c", "stroke-width": 2, opacity: 0.45 }),
      glint(A, P(0.42, 0.5)[0], P(0.42, 0.5)[1], 26, 6, -12, 0.65),
      glint(A, P(0.62, 0.55)[0], P(0.62, 0.55)[1], 18, 5, 14, 0.5),
    ],
    { transform: tr(cx, cy, deg, s) },
  );
}

/** Bánh tart trứng: vỏ xếp nếp, nhân trứng cháy xém. */
export function eggTart(A: Art, x: number, y: number, r: number) {
  const pts: Pt[] = [];
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = i % 2 ? 0.93 : 1;
    pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]);
  }
  const shell = smooth(pts);
  const spots: string[] = [];
  for (let i = 0; i < 6; i++) {
    const p = pt(A, x, y, r * 0.5, r * 0.5);
    spots.push(ellipse(p.x, p.y, A.r(6, 14), A.r(4, 10), { fill: "#9a5a14", opacity: A.r(0.35, 0.6) }));
  }
  return g([
    circle(x + 6, y + 10, r, { fill: SH, opacity: 0.45, filter: A.blur(6) }),
    path(shell, { fill: A.rg([[0, "#f6d28a"], [0.8, "#d99a44"], [1, "#a8641e"]], 0.4, 0.4, 0.65) }),
    circle(x, y, r * 0.78, { fill: "#b8742a" }),
    circle(x, y, r * 0.74, { fill: A.rg([[0, "#ffe07a"], [0.7, "#f8c437"], [1, "#e9a41e"]], 0.45, 0.42, 0.6) }),
    g(spots, { filter: A.blur(4), "clip-path": A.clip(circle(x, y, r * 0.74)) }),
    glint(A, x - r * 0.25, y - r * 0.3, r * 0.25, r * 0.08, -30, 0.7),
  ]);
}

/** Bánh su kem rắc đường bột. */
export function creamPuff(A: Art, x: number, y: number, r: number) {
  const d = A.blob(x, y, r, r * 0.92, 12, 0.08);
  const cracks: string[] = [];
  for (let i = 0; i < 5; i++) {
    const p = pt(A, x, y, r * 0.6, r * 0.6);
    cracks.push(curl(A, p.x, p.y, A.r(14, 30), A.r(-6, 6)));
  }
  const sugar = new Bag();
  for (let i = 0; i < r * 5; i++) sugar.add("#fffdf8", { ...pt(A, x - r * 0.1, y - r * 0.1, r * 0.85, r * 0.8), rx: A.r(0.6, 1.6), ry: A.r(0.6, 1.4), deg: 0 });
  return g([
    path(d, { fill: SH, opacity: 0.45, filter: A.blur(6), transform: "translate(6 10)" }),
    path(d, { fill: A.rg([[0, "#f6d18c"], [0.6, "#d6943e"], [1, "#94561a"]], 0.4, 0.35, 0.7) }),
    path(cracks.join(""), { stroke: "#7a4210", "stroke-width": 2.4, fill: "none", opacity: 0.55, "stroke-linecap": "round" }),
    sugar.svg({ opacity: 0.85 }),
  ]);
}

/** Ổ bánh mì hoa cúc (brioche bện). */
export function brioche(A: Art, cx: number, cy: number, len: number, wid: number, deg: number) {
  const lobes: string[] = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1) - 0.5) * len * 0.82;
    for (const side of [-1, 1]) {
      const d = A.blob(t + side * len * 0.035, side * wid * 0.2, len * 0.11, wid * 0.33, 9, 0.05, side * 30);
      lobes.push(
        path(d, { fill: A.rg([[0, "#e9a855"], [0.6, "#b8661e"], [1, "#6e3208"]], 0.4, 0.35, 0.7) }),
        glint(A, t - len * 0.03, side * wid * 0.2 - wid * 0.1, len * 0.04, wid * 0.08, side * 30 - 20, 0.6),
      );
    }
  }
  const pearls = new Bag();
  for (let i = 0; i < 40; i++) pearls.add("#fffaf0", { ...pt(A, 0, 0, len * 0.42, wid * 0.36), rx: A.r(2, 3.6), ry: A.r(1.8, 3), deg: A.r(0, 180) });
  const base = A.blob(0, 0, len / 2, wid / 2, 14, 0.03);
  return g(
    [
      path(base, { fill: SH, opacity: 0.45, filter: A.blur(12), transform: off(deg, 10, 16) }),
      path(base, { fill: "#8a4a14" }),
      ...lobes,
      pearls.svg({ stroke: "#e0d4b8", "stroke-width": 0.5 }),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

/** Lát bánh mì hoa cúc (ruột vàng xốp, viền nâu). */
export function briocheSlice(A: Art, x: number, y: number, w: number, h: number, deg: number) {
  const d = `M${-w / 2} ${h / 2}V${-h * 0.1}C${-w / 2} ${-h / 2} ${-w * 0.1} ${-h * 0.62} 0 ${-h * 0.62}C${w * 0.1} ${-h * 0.62} ${w / 2} ${-h / 2} ${w / 2} ${-h * 0.1}V${h / 2}Z`;
  const holes = new Bag();
  for (let i = 0; i < w * 0.5; i++) holes.add("#e3b860", { ...pt(A, 0, 0, w * 0.4, h * 0.42), rx: A.r(1.2, 3.2), ry: A.r(1, 2.4), deg: A.r(0, 180) });
  return g(
    [
      shade(A, d, deg, 5, 0.4),
      path(d, { fill: "#a85e1a" }),
      path(d, { fill: A.rg([[0, "#fff1c4"], [0.8, "#f8dc8e"], [1, "#ecc066"]]), transform: "scale(0.9)" }),
      holes.svg({ opacity: 0.6, transform: "scale(0.9)" }),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Miếng bông lan trứng muối: bánh vàng, sốt, chà bông, trứng muối. */
export function spongeSquare(A: Art, x: number, y: number, s: number, deg: number) {
  const d = `M${-s / 2 + 10} ${-s / 2}H${s / 2 - 10}Q${s / 2} ${-s / 2} ${s / 2} ${-s / 2 + 10}V${s / 2 - 10}Q${s / 2} ${s / 2} ${s / 2 - 10} ${s / 2}H${-s / 2 + 10}Q${-s / 2} ${s / 2} ${-s / 2} ${s / 2 - 10}V${-s / 2 + 10}Q${-s / 2} ${-s / 2} ${-s / 2 + 10} ${-s / 2}Z`;
  const floss = new Strokes();
  for (let i = 0; i < s * 1.1; i++) {
    const p = pt(A, 0, 0, s * 0.42, s * 0.42);
    floss.add(A.pick(["#c8863a", "#dca05a", "#b8742a", "#e9b872"]), curl(A, p.x, p.y, A.r(8, 18), A.r(-5, 5)));
  }
  const yolks: string[] = [];
  for (let i = 0; i < 2; i++) {
    const p = pt(A, 0, 0, s * 0.25, s * 0.25);
    yolks.push(circle(p.x + 2, p.y + 3, s * 0.11, { fill: SH, opacity: 0.35, filter: A.blur(2) }), circle(p.x, p.y, s * 0.11, { fill: A.rg([[0, "#ffc04a"], [1, "#e0700e"]]) }), glint(A, p.x - s * 0.03, p.y - s * 0.04, s * 0.04, s * 0.015, -30, 0.8));
  }
  return g(
    [
      shade(A, d, deg, 5, 0.4),
      path(d, { fill: A.rg([[0, "#fff0b8"], [0.8, "#f8d878"], [1, "#d9a440"]], 0.45, 0.45, 0.7) }),
      path(A.blob(0, 0, s * 0.36, s * 0.34, 10, 0.15), { fill: "#fff6d6", opacity: 0.85 }),
      floss.svg(1.8),
      ...yolks,
      scallions(A, 0, 0, s * 0.35, s * 0.35, 8),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Hũ bánh flan nhìn từ trên: lớp caramel bóng. */
export function flanJar(A: Art, x: number, y: number, r: number) {
  return g([
    circle(x + 6, y + 10, r, { fill: SH, opacity: 0.4, filter: A.blur(7) }),
    circle(x, y, r, { fill: "#fff", opacity: 0.35 }),
    circle(x, y, r * 0.9, { fill: A.rg([[0, "#e9a24a"], [0.7, "#b8661c"], [1, "#7a3a0c"]], 0.45, 0.42, 0.6) }),
    circle(x, y, r * 0.9, { fill: "none", stroke: "#f6d39a", "stroke-width": 4, opacity: 0.5 }),
    circle(x, y, r * 0.96, { fill: "none", stroke: "#fff", "stroke-width": r * 0.08, opacity: 0.6 }),
    path(arc(x, y, r * 0.96, 190, 290), { fill: "none", stroke: "#fff", "stroke-width": r * 0.06, "stroke-linecap": "round", opacity: 0.95 }),
    glint(A, x - r * 0.25, y - r * 0.3, r * 0.3, r * 0.08, -35, 0.7),
  ]);
}

/** Bánh flan úp ra đĩa: mặt caramel, nước đường chảy quanh. */
export function flanTurned(A: Art, x: number, y: number, r: number) {
  return g([
    path(A.blob(x, y, r * 1.35, r * 1.3, 12, 0.08), { fill: A.rg([[0, "#c8701c"], [1, "#8a400e"]]), opacity: 0.9 }),
    circle(x + 4, y + 6, r, { fill: SH, opacity: 0.35, filter: A.blur(4) }),
    circle(x, y, r, { fill: A.rg([[0, "#f0b15a"], [0.75, "#c06a1e"], [1, "#8a420e"]], 0.4, 0.38, 0.65) }),
    glint(A, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.1, -30, 0.75),
  ]);
}

/** Bánh bò nướng: cả bánh tròn cắt múi. */
export function banhBoWhole(A: Art, cx: number, cy: number, r: number, missing: number[] = []) {
  const parts: string[] = [];
  let all = "";
  for (let i = 0; i < 8; i++) {
    if (missing.includes(i)) continue;
    const a0 = i * 45;
    const d = `M${cx} ${cy}L${num(cx + Math.cos((a0 * Math.PI) / 180) * r)} ${num(cy + Math.sin((a0 * Math.PI) / 180) * r)}A${r} ${r} 0 0 1 ${num(cx + Math.cos(((a0 + 45) * Math.PI) / 180) * r)} ${num(cy + Math.sin(((a0 + 45) * Math.PI) / 180) * r)}Z`;
    all += d;
    parts.push(path(d, { fill: A.rg([[0, "#b88a2a"], [0.75, "#8a6418"], [1, "#4e3a0a"]], 0.5, 0.5, 0.75) }), path(d, { fill: "none", stroke: "#3a2a08", "stroke-width": 2.5, opacity: 0.7 }));
  }
  const tex = new Bag();
  for (let i = 0; i < r * 3; i++) tex.add("#d9b450", { ...pt(A, cx, cy, r * 0.9, r * 0.9), rx: A.r(1, 3), ry: A.r(1, 2), deg: 0 });
  return g([
    path(all, { fill: SH, opacity: 0.45, filter: A.blur(12), transform: "translate(10 16)" }),
    ...parts,
    g(tex.svg({ opacity: 0.4 }), { "clip-path": A.clip(path(all)) }),
    glint(A, cx - r * 0.35, cy - r * 0.4, r * 0.3, r * 0.06, -35, 0.35),
  ]);
}

/** Miếng bánh bò nằm nghiêng: thấy ruột rễ tre xanh lá dứa. */
export function banhBoWedge(A: Art, x: number, y: number, len: number, h: number, deg: number) {
  const d = `M0 ${-h / 2}L${len} ${-h * 0.35}Q${len + 12} 0 ${len} ${h * 0.35}L0 ${h / 2}Z`;
  const strands = new Strokes();
  for (let i = 0; i < len * 0.5; i++) {
    const sx = A.r(10, len - 10);
    const sy = A.r(-h * 0.35, h * 0.35);
    strands.add(A.pick(["#5f8a1e", "#6f9a28"]), `M${num(sx)} ${num(sy)}l${num(A.r(-3, 3))} ${num(A.r(8, 20))}`);
  }
  return g(
    [
      shade(A, d, deg, 6, 0.45),
      path(d, { fill: A.lg([[0, "#c4dc6a"], [0.5, "#a8c84a"], [1, "#86aa2e"]], 0, 0, 1, 0) }),
      g(strands.svg(3.2, { opacity: 0.75 }), { "clip-path": A.clip(path(d)) }),
      path(`M${len} ${-h * 0.35}Q${len + 12} 0 ${len} ${h * 0.35}`, { stroke: "#6e4a12", "stroke-width": 14, fill: "none" }),
      path(`M0 ${-h / 2}L${len} ${-h * 0.35}`, { stroke: "#8a6a1a", "stroke-width": 5, opacity: 0.6 }),
    ],
    { transform: tr(x, y, deg) },
  );
}

// ───────────── Đồ đi kèm ly (nhìn ngang) ─────────────

/** Miếng tiramisu nhìn ngang trên đĩa nhỏ. */
export function tiramisuSide(A: Art, cx: number, by: number, w: number, h: number) {
  const x = cx - w / 2;
  const y = by - h;
  const layers: [number, number, string][] = [
    [0, 0.12, "#5a3418"],
    [0.12, 0.38, "#f6ead2"],
    [0.38, 0.56, "#8a5a2c"],
    [0.56, 0.86, "#f8eedb"],
    [0.86, 1, "#a8763e"],
  ];
  const cocoa = new Bag();
  for (let i = 0; i < 120; i++) cocoa.add(A.pick(["#4a2a12", "#6a3e1c"]), { x: A.r(x + 4, x + w - 4), y: A.r(y - 6, y + h * 0.1), rx: A.r(1, 2.4), ry: A.r(0.8, 1.6), deg: 0 });
  return g([
    ellipse(cx + 20, by + 26, w * 0.95, 26, { fill: SH, opacity: 0.35, filter: A.blur(10) }),
    ellipse(cx, by + 14, w * 0.85, 28, { fill: A.lg([[0, "#ffffff"], [1, "#d9d3c6"]]) }),
    ellipse(cx, by + 8, w * 0.7, 18, { fill: "#f4f1ea" }),
    ...layers.map(([a, b, c]) => rect(x, y + a * h, w, (b - a) * h + 0.5, { fill: c })),
    rect(x, y, w, h, { fill: A.lg([[0, "#fff", 0.2], [0.3, "#fff", 0], [1, "#000", 0.25]], 0, 0, 1, 0) }),
    cocoa.svg(),
  ]);
}

/** Nửa quả bơ nhìn chính diện (mặt cắt). */
export function avocadoHalf(A: Art, cx: number, cy: number, s: number, deg: number) {
  const d = `M0 -120C60 -120 80 -40 95 20C110 90 60 130 0 130C-60 130 -110 90 -95 20C-80 -40 -60 -120 0 -120Z`;
  return g(
    [
      ellipse(20, 140, 110, 18, { fill: SH, opacity: 0.4, filter: A.blur(8) }),
      path(d, { fill: "#24401a" }),
      path(d, { fill: A.rg([[0, "#f3f0a6"], [0.75, "#c9dc6a"], [1, "#7aa83a"]], 0.5, 0.6, 0.6), transform: "scale(0.92)" }),
      circle(0, 40, 48, { fill: A.rg([[0, "#b07a4a"], [0.7, "#7a4a24"], [1, "#4a2a12"]], 0.4, 0.35, 0.7) }),
      glint(A, -18, 22, 16, 7, -30, 0.7),
    ],
    { transform: tr(cx, cy, deg, s) },
  );
}

/** Nửa trái dừa nhìn chính diện. */
export function coconutHalf(A: Art, cx: number, cy: number, s: number) {
  const fibers = new Strokes();
  for (let i = 0; i < 60; i++) {
    const x = A.r(-120, 120);
    fibers.add(A.pick(["#5a3a1e", "#7a5230"]), `M${num(x)} ${num(A.r(-10, 40))}l${num(A.r(-8, 8))} ${num(A.r(20, 50))}`);
  }
  return g(
    [
      ellipse(30, 92, 140, 18, { fill: SH, opacity: 0.4, filter: A.blur(8) }),
      path("M-130 0C-130 70 -70 100 0 100C70 100 130 70 130 0Z", { fill: A.rg([[0, "#9a6a3e"], [1, "#4a2a12"]], 0.4, 0.3, 0.8) }),
      g(fibers.svg(2.4, { opacity: 0.6 }), { "clip-path": A.clip(path("M-130 0C-130 70 -70 100 0 100C70 100 130 70 130 0Z")) }),
      ellipse(0, 0, 130, 30, { fill: "#fbf8f0" }),
      ellipse(0, 2, 108, 22, { fill: A.rg([[0, "#f2eee2"], [1, "#d9d2bf"]]) }),
      ellipse(-40, -6, 40, 6, { fill: "#fff", opacity: 0.8, filter: A.blur(2) }),
    ],
    { transform: tr(cx, cy, 0, s) },
  );
}

/** Lát cam cài miệng ly (nhìn ngang). */
export function orangeWheel(A: Art, x: number, y: number, r: number) {
  const seg: string[] = [];
  for (let a = 0; a < 360; a += 36) seg.push(`M0 0L${num(Math.cos((a * Math.PI) / 180) * r * 0.8)} ${num(Math.sin((a * Math.PI) / 180) * r * 0.8)}`);
  return g(
    [
      circle(0, 0, r, { fill: "#f08a1a" }),
      circle(0, 0, r * 0.9, { fill: "#fff2d6" }),
      circle(0, 0, r * 0.84, { fill: A.rg([[0, "#ffd27a"], [1, "#f6961e"]]) }),
      path(seg.join(""), { stroke: "#fff2d6", "stroke-width": 2.4 }),
      glint(A, -r * 0.3, -r * 0.35, r * 0.3, r * 0.1, -35, 0.6),
    ],
    { transform: tr(x, y) },
  );
}

/** Lát đào ngâm (nhìn ngang trong ly). */
export function peachSlice(A: Art, x: number, y: number, s: number, deg: number) {
  const d = `M0 0C${s * 0.2} ${-s * 0.5} ${s * 0.8} ${-s * 0.5} ${s} 0C${s * 0.8} ${-s * 0.2} ${s * 0.2} ${-s * 0.2} 0 0Z`;
  return g([path(d, { fill: A.lg([[0, "#ffd08a"], [0.6, "#f7a04a"], [1, "#e86a2a"]], 0, 0, 0, 1), opacity: 0.95 })], { transform: tr(x, y, deg) });
}

/** Cây sả đập dập cắm ly. */
export function lemongrass(A: Art, x: number, y: number, len: number, deg: number) {
  return g(
    [
      rect(-6, 0, 12, len, { rx: 6, fill: A.lg([[0, "#d9e6a0"], [0.5, "#f6f6d6"], [1, "#a8c060"]], 0, 0, 1, 0) }),
      rect(-6, 0, 12, len * 0.35, { rx: 6, fill: "#8fb04a", opacity: 0.7 }),
      path(`M0 6L0 ${len - 6}`, { stroke: "#fff", "stroke-width": 1.5, opacity: 0.6 }),
    ],
    { transform: tr(x, y, deg) },
  );
}

/** Hạt nhỏ rải trong ly (đậu đỏ, lạc, dừa nạo…). */
export function speckle(A: Art, x0: number, y0: number, x1: number, y1: number, n: number, c: string[], r: [number, number]) {
  const bag = new Bag();
  for (let i = 0; i < n; i++) bag.add(A.pick(c), { x: A.r(x0, x1), y: A.r(y0, y1), rx: A.r(r[0], r[1]), ry: A.r(r[0], r[1]) * 0.8, deg: A.r(0, 180) });
  return bag.svg();
}

/** Khối trái cây cắt hạt lựu (nhìn ngang trong ly). */
export function fruitCubes(A: Art, x0: number, y0: number, x1: number, y1: number, n: number) {
  const fruit: [string, string][] = [
    ["#ffd23a", "#f2a20e"], // xoài
    ["#f6f2f4", "#e9e2e6"], // thanh long
    ["#ff5a5a", "#d8262a"], // dưa hấu
    ["#8fcf4a", "#5a9a22"], // kiwi
    ["#ffc95a", "#e8a020"], // mít
  ];
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const [c0, c1] = A.pick(fruit);
    const s = A.r(30, 46);
    const [x, y] = [A.r(x0, x1), A.r(y0, y1)];
    out.push(rect(x - s / 2, y - s / 2, s, s, { rx: 6, fill: A.lg([[0, c0], [1, c1]], 0, 0, 1, 1), transform: `rotate(${num(A.r(-25, 25))} ${num(x)} ${num(y)})` }));
    if (c0 === "#f6f2f4") out.push(speckle(A, x - s / 3, y - s / 3, x + s / 3, y + s / 3, 6, ["#1a1a1a"], [1.2, 1.8]));
  }
  return g(out);
}
