// Bộ vẽ SVG nhỏ cho ảnh món demo: phần tử, gradient, bóng mờ, cắt hình, đường cong mượt, số ngẫu nhiên có hạt giống
// (cùng slug ⇒ cùng ảnh). Không dùng ảnh hay thư viện ngoài; sharp chỉ dùng để chuyển SVG → WebP.
import { createHash } from "node:crypto";

export const W = 1200;
export const H = 900;

export type Attrs = Record<string, string | number | null | undefined | false>;
export type Pt = [number, number];
export type Stop = [offset: number, color: string, opacity?: number];

export const num = (n: number) => {
  const s = (Math.round(n * 10) / 10).toString();
  return s === "-0" ? "0" : s;
};

export function el(tag: string, a: Attrs = {}, inner?: string): string {
  let s = "<" + tag;
  for (const k in a) {
    const v = a[k];
    if (v === undefined || v === null || v === false || v === "") continue;
    s += ` ${k}="${typeof v === "number" ? num(v) : v}"`;
  }
  return inner === undefined ? s + "/>" : `${s}>${inner}</${tag}>`;
}

export const g = (inner: string | string[], a: Attrs = {}) => el("g", a, Array.isArray(inner) ? inner.join("") : inner);
export const path = (d: string, a: Attrs = {}) => el("path", { d, ...a });
export const circle = (cx: number, cy: number, r: number, a: Attrs = {}) => el("circle", { cx, cy, r, ...a });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, a: Attrs = {}) => el("ellipse", { cx, cy, rx, ry, ...a });
export const rect = (x: number, y: number, w: number, h: number, a: Attrs = {}) => el("rect", { x, y, width: w, height: h, ...a });

export const tr = (x: number, y: number, deg = 0, s = 1) =>
  `translate(${num(x)} ${num(y)})${deg ? ` rotate(${num(deg)})` : ""}${s !== 1 ? ` scale(${s})` : ""}`;
export const rot = (deg: number, cx: number, cy: number) => `rotate(${num(deg)} ${num(cx)} ${num(cy)})`;
export const rad = (deg: number) => (deg * Math.PI) / 180;

export function rotPt([x, y]: Pt, deg: number, [cx, cy]: Pt = [0, 0]): Pt {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

/** Đường cong mượt (Catmull-Rom → Bézier bậc 3) đi qua các điểm. */
export function smooth(pts: Pt[], closed = true, k = 1): string {
  const n = pts.length;
  const P = (i: number) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${num(pts[0][0])} ${num(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    d += `C${num(p1[0] + ((p2[0] - p0[0]) / 6) * k)} ${num(p1[1] + ((p2[1] - p0[1]) / 6) * k)} ${num(p2[0] - ((p3[0] - p1[0]) / 6) * k)} ${num(
      p2[1] - ((p3[1] - p1[1]) / 6) * k,
    )} ${num(p2[0])} ${num(p2[1])}`;
  }
  return closed ? d + "Z" : d;
}

/** Cung tròn từ góc a0 tới a1 (độ, 0 = sang phải, chiều kim đồng hồ trên màn hình). */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const [x0, y0] = [cx + r * Math.cos(rad(a0)), cy + r * Math.sin(rad(a0))];
  const [x1, y1] = [cx + r * Math.cos(rad(a1)), cy + r * Math.sin(rad(a1))];
  return `M${num(x0)} ${num(y0)}A${num(r)} ${num(r)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${num(x1)} ${num(y1)}`;
}

export type Grain = { x: number; y: number; rx: number; ry: number; deg: number };

/** Nhiều elip nhỏ gộp vào MỘT path (hạt cơm, mè, tiêu…) cho file SVG gọn. */
export function ellipsesD(list: Grain[]): string {
  let d = "";
  for (const e of list) {
    const c = Math.cos(rad(e.deg));
    const s = Math.sin(rad(e.deg));
    const ry = Math.max(0.3, e.ry);
    d += `M${num(e.x - e.rx * c)} ${num(e.y - e.rx * s)}a${num(e.rx)} ${num(ry)} ${num(e.deg)} 1 0 ${num(2 * e.rx * c)} ${num(2 * e.rx * s)}a${num(
      e.rx,
    )} ${num(ry)} ${num(e.deg)} 1 0 ${num(-2 * e.rx * c)} ${num(-2 * e.rx * s)}z`;
  }
  return d;
}

export class Art {
  readonly rand: () => number;
  private defs: string[] = [];
  private memo = new Map<string, string>();
  private n = 0;

  constructor(seed: string) {
    let a = parseInt(createHash("md5").update(seed).digest("hex").slice(0, 8), 16);
    this.rand = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  r(a = 0, b = 1) {
    return a + (b - a) * this.rand();
  }
  int(a: number, b: number) {
    return Math.floor(this.r(a, b + 1));
  }
  pick<T>(xs: readonly T[]): T {
    return xs[Math.floor(this.rand() * xs.length)];
  }
  chance(p: number) {
    return this.rand() < p;
  }

  /** Điểm quanh một elip, bán kính dao động ±jitter – hình hữu cơ (miếng thịt, bánh, lá…). */
  ring(cx: number, cy: number, rx: number, ry: number, n: number, jitter: number, deg = 0): Pt[] {
    const off = this.r(0, Math.PI * 2);
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      const k = 1 + this.r(-jitter, jitter);
      pts.push(rotPt([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k], deg, [cx, cy]));
    }
    return pts;
  }
  blob(cx: number, cy: number, rx: number, ry: number, n = 10, jitter = 0.1, deg = 0) {
    return smooth(this.ring(cx, cy, rx, ry, n, jitter, deg));
  }
  /** Điểm ngẫu nhiên phân bố đều trong elip. */
  inEllipse(cx: number, cy: number, rx: number, ry: number): Pt {
    const a = this.r(0, Math.PI * 2);
    const k = Math.sqrt(this.rand());
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  }

  /** Thêm một def (gradient, filter, clipPath…); cùng `key` thì dùng lại. Trả về id. */
  def(key: string | null, make: (id: string) => string): string {
    if (key !== null) {
      const hit = this.memo.get(key);
      if (hit) return hit;
    }
    const id = `x${++this.n}`;
    this.defs.push(make(id));
    if (key !== null) this.memo.set(key, id);
    return id;
  }
  private stops(s: Stop[]) {
    return s.map(([o, c, op]) => el("stop", { offset: o, "stop-color": c, "stop-opacity": op })).join("");
  }
  /** Gradient tuyến tính theo hộp bao của hình (0..1). */
  lg(s: Stop[], x1 = 0, y1 = 0, x2 = 0, y2 = 1) {
    const key = "lg" + JSON.stringify([s, x1, y1, x2, y2]);
    return `url(#${this.def(key, (id) => el("linearGradient", { id, x1, y1, x2, y2 }, this.stops(s)))})`;
  }
  /** Gradient tuyến tính theo toạ độ thật. */
  lgU(s: Stop[], x1: number, y1: number, x2: number, y2: number) {
    const key = "lgU" + JSON.stringify([s, x1, y1, x2, y2]);
    return `url(#${this.def(key, (id) => el("linearGradient", { id, x1, y1, x2, y2, gradientUnits: "userSpaceOnUse" }, this.stops(s)))})`;
  }
  /** Gradient tròn theo hộp bao (0..1); fx, fy = tâm sáng. */
  rg(s: Stop[], cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy) {
    const key = "rg" + JSON.stringify([s, cx, cy, r, fx, fy]);
    return `url(#${this.def(key, (id) => el("radialGradient", { id, cx, cy, r, fx, fy }, this.stops(s)))})`;
  }
  rgU(s: Stop[], cx: number, cy: number, r: number, fx = cx, fy = cy) {
    const key = "rgU" + JSON.stringify([s, cx, cy, r, fx, fy]);
    return `url(#${this.def(key, (id) => el("radialGradient", { id, cx, cy, r, fx, fy, gradientUnits: "userSpaceOnUse" }, this.stops(s)))})`;
  }
  /** Làm mờ Gauss; vùng lọc nới rộng `pad` lần kích thước hình mỗi phía. */
  blur(sd: number, pad = 0.6) {
    const v = Math.max(0.3, Math.round(sd * 10) / 10);
    const key = `blur${v}/${pad}`;
    return `url(#${this.def(key, (id) =>
      el("filter", { id, x: -pad, y: -pad, width: 1 + 2 * pad, height: 1 + 2 * pad, "color-interpolation-filters": "sRGB" }, el("feGaussianBlur", { stdDeviation: v })),
    )})`;
  }
  /** Bộ lọc tuỳ ý trên toàn khung hình (nhiễu vân gỗ, vải…). */
  filter(key: string, inner: string) {
    return `url(#${this.def(key, (id) =>
      el("filter", { id, x: 0, y: 0, width: W, height: H, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" }, inner),
    )})`;
  }
  clip(shape: string) {
    return `url(#${this.def(null, (id) => el("clipPath", { id }, shape))})`;
  }
  pattern(key: string, w: number, h: number, inner: string, transform?: string) {
    return `url(#${this.def(key, (id) => el("pattern", { id, width: w, height: h, patternUnits: "userSpaceOnUse", patternTransform: transform }, inner))})`;
  }

  svg(body: string) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${this.defs.join("")}</defs>${body}</svg>`;
  }
}

/** Nhiễu (feTurbulence) tô màu `color`, độ đậm theo kênh đỏ của nhiễu: alpha = a·n + b. */
export function noise(A: Art, o: { freq: string; oct?: number; seed?: number; type?: "fractalNoise" | "turbulence"; color: string; a: number; b: number }) {
  const [r, gg, b] = [1, 3, 5].map((i) => parseInt(o.color.slice(i, i + 2), 16) / 255);
  return A.filter(
    "noise" + JSON.stringify(o),
    el("feTurbulence", { type: o.type ?? "fractalNoise", baseFrequency: o.freq, numOctaves: o.oct ?? 3, seed: o.seed ?? 1, stitchTiles: "stitch" }) +
      el("feColorMatrix", { type: "matrix", values: `0 0 0 0 ${r.toFixed(3)} 0 0 0 0 ${gg.toFixed(3)} 0 0 0 0 ${b.toFixed(3)} ${o.a} 0 0 0 ${o.b}` }),
  );
}
