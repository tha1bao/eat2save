// Bát đĩa, đũa thìa, khay, nồi đất, hộp bánh – nhìn từ trên xuống; ly/cốc đồ uống – nhìn ngang.
import { Art, arc, circle, ellipse, g, num, path, rect, rotPt, smooth, tr, type Pt } from "./art";

export const SH = "#1a1108";

/** Bóng đổ của một hình tròn/elip nằm trên mặt bàn (ánh sáng từ trên-trái). */
export function shadowDisc(A: Art, cx: number, cy: number, rx: number, ry: number, lift = 1, op = 0.34) {
  return g([
    ellipse(cx + rx * 0.06 * lift, cy + ry * 0.09 * lift, rx * 1.01, ry * 1.01, { fill: SH, opacity: op, filter: A.blur(Math.max(rx, ry) * 0.06 * lift) }),
    ellipse(cx + 2, cy + 4, rx, ry, { fill: SH, opacity: 0.22, filter: A.blur(3) }),
  ]);
}

export type Tone = [string, string, string];
export const PORCELAIN: Tone = ["#ffffff", "#f3f0e9", "#d6cfc1"];

/** Đĩa sứ. `well` = tỉ lệ lòng đĩa, `rim` = màu chỉ viền (đĩa cơm tấm viền xanh). */
export function plate(A: Art, cx: number, cy: number, r: number, o: { tone?: Tone; well?: number; rim?: string; lift?: number } = {}) {
  const [c0, c1, c2] = o.tone ?? PORCELAIN;
  const w = r * (o.well ?? 0.72);
  return g([
    shadowDisc(A, cx, cy, r, r, o.lift ?? 1),
    circle(cx, cy, r, { fill: A.rg([[0, c0], [0.78, c1], [1, c2]], 0.42, 0.38, 0.64) }),
    circle(cx, cy, r * 0.985, { fill: "none", stroke: A.lg([[0, "#fff", 0.95], [1, "#8d826f", 0.55]], 0, 0, 1, 1), "stroke-width": r * 0.022 }),
    o.rim ? circle(cx, cy, r * 0.905, { fill: "none", stroke: o.rim, "stroke-width": Math.max(2, r * 0.014), opacity: 0.85 }) : "",
    o.rim ? circle(cx, cy, r * 0.875, { fill: "none", stroke: o.rim, "stroke-width": Math.max(1, r * 0.005), opacity: 0.6 }) : "",
    circle(cx, cy, w, { fill: A.rg([[0, c0], [1, c1]], 0.45, 0.42, 0.62) }),
    circle(cx, cy, w, {
      fill: "none",
      stroke: A.lg([[0, "#7d725f", 0.4], [0.5, "#7d725f", 0.06], [1, "#fff", 0.9]], 0, 0, 1, 1),
      "stroke-width": r * 0.04,
      filter: A.blur(r * 0.014),
    }),
    path(arc(cx, cy, r * 0.94, 195, 285), { fill: "none", stroke: "#fff", "stroke-width": r * 0.025, "stroke-linecap": "round", opacity: 0.8, filter: A.blur(r * 0.008) }),
  ]);
}

/** Bát/tô nhìn từ trên: miệng, lòng bát, đồ bên trong (cắt theo lòng bát). */
export function bowl(
  A: Art,
  cx: number,
  cy: number,
  r: number,
  inner: string,
  o: { glaze?: Tone; band?: string; innerTone?: [string, string]; level?: number; lift?: number } = {},
) {
  const [g0, g1, g2] = o.glaze ?? PORCELAIN;
  const [i0, i1] = o.innerTone ?? ["#d9d2c4", "#fbfaf6"];
  const ri = r * 0.89;
  const lv = ri * (o.level ?? 0.96);
  return g([
    shadowDisc(A, cx, cy, r, r, (o.lift ?? 1) * 1.5, 0.4),
    circle(cx, cy, r, { fill: A.rg([[0, g0], [0.72, g1], [1, g2]], 0.4, 0.36, 0.7) }),
    o.band ? circle(cx, cy, r * 0.945, { fill: "none", stroke: o.band, "stroke-width": r * 0.03, opacity: 0.92 }) : "",
    o.band ? circle(cx, cy, r * 0.915, { fill: "none", stroke: o.band, "stroke-width": r * 0.008, opacity: 0.7 }) : "",
    circle(cx, cy, ri, { fill: A.lg([[0, i0], [1, i1]], 0.15, 0.1, 0.85, 0.95) }),
    g(inner, { "clip-path": A.clip(circle(cx, cy, lv)) }),
    // vành bát đổ bóng lên đồ ăn phía trên-trái
    g(circle(cx + r * 0.05, cy + r * 0.07, lv + r * 0.08, { fill: "none", stroke: SH, "stroke-width": r * 0.12, opacity: 0.28, filter: A.blur(r * 0.04) }), {
      "clip-path": A.clip(circle(cx, cy, lv)),
    }),
    circle(cx, cy, ri, { fill: "none", stroke: A.lg([[0, "#000", 0.18], [1, "#fff", 0.6]], 0, 0, 1, 1), "stroke-width": r * 0.02 }),
    circle(cx, cy, r * 0.99, { fill: "none", stroke: "#fff", "stroke-width": r * 0.012, opacity: 0.7 }),
    path(arc(cx, cy, r * 0.95, 200, 280), { fill: "none", stroke: "#fff", "stroke-width": r * 0.025, "stroke-linecap": "round", opacity: 0.85, filter: A.blur(r * 0.008) }),
  ]);
}

/** Mặt chất lỏng (nước dùng, nước kho, sữa…) có váng mỡ và bóng phản chiếu. */
export function liquid(A: Art, cx: number, cy: number, r: number, c: [string, string], o: { fat?: number; fatColor?: string; sheen?: number } = {}) {
  const fat: string[] = [];
  for (let i = 0; i < (o.fat ?? 0); i++) {
    const [x, y] = A.inEllipse(cx, cy, r * 0.9, r * 0.9);
    const rr = A.r(1.5, 7) * (A.chance(0.15) ? 2 : 1);
    fat.push(circle(x, y, rr, { fill: o.fatColor ?? "#fff3c4", "fill-opacity": 0.25, stroke: o.fatColor ?? "#fff3c4", "stroke-opacity": 0.6, "stroke-width": 1 }));
  }
  return g([
    circle(cx, cy, r, { fill: A.rg([[0, c[0]], [1, c[1]]], 0.55, 0.55, 0.6, 0.45, 0.4) }),
    ...fat,
    ellipse(cx - r * 0.38, cy - r * 0.42, r * 0.28, r * 0.08, { fill: "#fff", opacity: o.sheen ?? 0.35, transform: `rotate(-35 ${num(cx - r * 0.38)} ${num(cy - r * 0.42)})`, filter: A.blur(r * 0.03) }),
  ]);
}

/** Nồi đất / tộ đất (cơm niêu, cá kho tộ). */
export function claypot(A: Art, cx: number, cy: number, r: number, inner: string, o: { handles?: boolean } = {}) {
  const ri = r * 0.82;
  const rough = A.blob(cx, cy, r, r, 28, 0.012);
  return g([
    shadowDisc(A, cx, cy, r, r, 1.8, 0.45),
    o.handles ? g([-1, 1].map((s) => ellipse(cx + s * r * 1.02, cy + 4, r * 0.16, r * 0.1, { fill: "#4a2414", stroke: "#2a120a", "stroke-width": 2 }))) : "",
    path(rough, { fill: A.rg([[0, "#8a4a2c"], [0.75, "#5e2d18"], [1, "#3a1a0e"]], 0.4, 0.36, 0.7) }),
    path(rough, { fill: "none", stroke: "#1e0d05", "stroke-width": 2, opacity: 0.5 }),
    circle(cx, cy, r * 0.93, { fill: "none", stroke: "#b06a42", "stroke-width": r * 0.05, opacity: 0.45 }),
    circle(cx, cy, ri, { fill: A.lg([[0, "#2a130a"], [1, "#6a3820"]], 0.2, 0.15, 0.85, 0.95) }),
    g(inner, { "clip-path": A.clip(circle(cx, cy, ri * 0.97)) }),
    g(circle(cx + r * 0.05, cy + r * 0.08, ri + r * 0.06, { fill: "none", stroke: SH, "stroke-width": r * 0.12, opacity: 0.35, filter: A.blur(r * 0.04) }), {
      "clip-path": A.clip(circle(cx, cy, ri)),
    }),
    path(arc(cx, cy, r * 0.93, 200, 285), { fill: "none", stroke: "#e0a07a", "stroke-width": r * 0.02, "stroke-linecap": "round", opacity: 0.5, filter: A.blur(2) }),
  ]);
}

/** Chén chấm nhỏ (nước mắm, tương ớt, muối tiêu chanh…). */
export function dish(A: Art, cx: number, cy: number, r: number, inner: string, glaze: [string, string, string] = PORCELAIN) {
  return bowl(A, cx, cy, r, inner, { glaze, lift: 0.6, level: 0.94 });
}

/** Đũa (gỗ / tre) đặt chéo. */
export function chopsticks(A: Art, x: number, y: number, deg: number, len = 520, c: [string, string] = ["#c8955a", "#8a5a2c"]) {
  const stick = (dy: number, k: number) => {
    const d = `M0 ${num(dy - 7 * k)}L${num(len)} ${num(dy - 3 * k)}L${num(len)} ${num(dy + 3 * k)}L0 ${num(dy + 7 * k)}Z`;
    return g([
      path(d, { fill: SH, opacity: 0.35, filter: A.blur(4), transform: `translate(${num(rotPt([8, 12], -deg)[0])} ${num(rotPt([8, 12], -deg)[1])})` }),
      path(d, { fill: A.lg([[0, c[0]], [0.5, c[0]], [1, c[1]]]) }),
      path(`M${num(len * 0.02)} ${num(dy - 4 * k)}L${num(len * 0.98)} ${num(dy - 1.6 * k)}`, { stroke: "#fff", "stroke-width": 1.6, opacity: 0.35 }),
    ]);
  };
  return g([stick(-10, 1), stick(12, 1)], { transform: tr(x, y, deg) });
}

/** Thìa inox. */
export function spoon(A: Art, x: number, y: number, deg: number, s = 1) {
  const d = `M0 0C0 -34 70 -40 92 -22C104 -12 104 12 92 22C70 40 0 34 0 0Z`;
  const handle = `M88 -8L300 -13C312 -13 316 -6 316 0C316 6 312 13 300 13L88 8Z`;
  const [sx, sy] = rotPt([10, 14], -deg);
  return g(
    [
      path(d + handle, { fill: SH, opacity: 0.35, filter: A.blur(5), transform: `translate(${num(sx)} ${num(sy)})` }),
      path(handle, { fill: A.lg([[0, "#f4f6f8"], [0.45, "#b9c0c8"], [1, "#7c858f"]]) }),
      path(d, { fill: A.rg([[0, "#ffffff"], [0.5, "#c9cfd6"], [1, "#7d8690"]], 0.4, 0.35, 0.7) }),
      ellipse(30, -12, 22, 7, { fill: "#fff", opacity: 0.7, filter: A.blur(3) }),
    ],
    { transform: tr(x, y, deg, s) },
  );
}

/** Thìa sứ (thìa canh Việt). */
export function ceramicSpoon(A: Art, x: number, y: number, deg: number, s = 1) {
  const d = `M0 0C0 -40 56 -46 92 -30C108 -22 112 -12 150 -10L190 -9C198 -9 200 9 190 9L150 10C112 12 108 22 92 30C56 46 0 40 0 0Z`;
  const [sx, sy] = rotPt([10, 14], -deg);
  return g(
    [
      path(d, { fill: SH, opacity: 0.35, filter: A.blur(5), transform: `translate(${num(sx)} ${num(sy)})` }),
      path(d, { fill: A.rg([[0, "#ffffff"], [0.7, "#f1ede4"], [1, "#cfc6b5"]], 0.35, 0.4, 0.7) }),
      ellipse(48, 0, 38, 26, { fill: A.lg([[0, "#d9d1c2"], [1, "#fbfaf6"]], 0, 0, 1, 1) }),
      ellipse(40, -12, 20, 6, { fill: "#fff", opacity: 0.9, filter: A.blur(2) }),
    ],
    { transform: tr(x, y, deg, s) },
  );
}

/** Nĩa inox. */
export function fork(A: Art, x: number, y: number, deg: number, s = 1) {
  const head = `M0 -20L70 -20C88 -20 98 -12 104 -8L300 -11C312 -11 316 -5 316 0C316 5 312 11 300 11L104 8C98 12 88 20 70 20L0 20L0 13L64 13L64 7L0 7L0 2L64 2L64 -3L0 -3L0 -8L64 -8L64 -13L0 -13Z`;
  const [sx, sy] = rotPt([10, 14], -deg);
  return g(
    [
      path(head, { fill: SH, opacity: 0.35, filter: A.blur(5), transform: `translate(${num(sx)} ${num(sy)})` }),
      path(head, { fill: A.lg([[0, "#f4f6f8"], [0.45, "#b9c0c8"], [1, "#7c858f"]]) }),
    ],
    { transform: tr(x, y, deg, s) },
  );
}

/** Thớt gỗ (tròn hoặc chữ nhật có tay cầm). */
export function board(A: Art, cx: number, cy: number, w: number, h: number, deg = 0, round = false) {
  const d = round
    ? A.blob(0, 0, w / 2, h / 2, 24, 0.005)
    : `M${-w / 2 + 30} ${-h / 2}L${w / 2 - 30} ${-h / 2}Q${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + 30}L${w / 2} ${h / 2 - 30}Q${w / 2} ${h / 2} ${w / 2 - 30} ${h / 2}L${-w / 2 + 30} ${h / 2}Q${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - 30}L${-w / 2} ${-h / 2 + 30}Q${-w / 2} ${-h / 2} ${-w / 2 + 30} ${-h / 2}Z`;
  const grain: string[] = [];
  for (let i = 0; i < 46; i++) {
    const yy = A.r(-h / 2, h / 2);
    grain.push(`M${num(-w / 2)} ${num(yy)}C${num(-w / 6)} ${num(yy + A.r(-8, 8))} ${num(w / 6)} ${num(yy + A.r(-8, 8))} ${num(w / 2)} ${num(yy + A.r(-6, 6))}`);
  }
  const [sx, sy] = rotPt([16, 24], -deg);
  return g(
    [
      path(d, { fill: SH, opacity: 0.45, filter: A.blur(14), transform: `translate(${num(sx)} ${num(sy)})` }),
      path(d, { fill: "#8a5a30", transform: "translate(0 7)" }),
      path(d, { fill: A.lg([[0, "#e0b27a"], [0.5, "#cf9c62"], [1, "#b98549"]], 0, 0, 1, 1) }),
      g(path(grain.join(""), { stroke: "#8a5a2c", "stroke-width": 1.4, fill: "none", opacity: 0.35 }), { "clip-path": A.clip(path(d)) }),
      path(d, { fill: "none", stroke: "#fff3dd", "stroke-width": 2, opacity: 0.35 }),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

/** Tờ giấy nến / giấy gói lót dưới bánh. */
export function paper(A: Art, cx: number, cy: number, w: number, h: number, deg: number, c: [string, string] = ["#fbf8f1", "#e9e2d3"]) {
  const pts: Pt[] = [
    [-w / 2, -h / 2],
    [0, -h / 2 + A.r(-6, 6)],
    [w / 2, -h / 2 + A.r(-4, 4)],
    [w / 2 + A.r(-6, 6), 0],
    [w / 2, h / 2],
    [0, h / 2 + A.r(-6, 6)],
    [-w / 2, h / 2],
    [-w / 2 + A.r(-6, 6), 0],
  ];
  const d = "M" + pts.map(([x, y]) => `${num(x)} ${num(y)}`).join("L") + "Z";
  const [sx, sy] = rotPt([8, 12], -deg);
  return g(
    [
      path(d, { fill: SH, opacity: 0.25, filter: A.blur(8), transform: `translate(${num(sx)} ${num(sy)})` }),
      path(d, { fill: A.lg([[0, c[0]], [1, c[1]]], 0, 0, 1, 1) }),
      path(`M${num(-w * 0.1)} ${num(-h / 2)}L${num(w * 0.05)} ${num(h / 2)}`, { stroke: "#000", opacity: 0.06, "stroke-width": 6, filter: A.blur(3) }),
      path(`M${num(-w / 2)} ${num(h * 0.15)}L${num(w / 2)} ${num(-h * 0.05)}`, { stroke: "#fff", opacity: 0.5, "stroke-width": 3, filter: A.blur(2) }),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

/** Khay inox nhiều ngăn. Trả về svg khay; `cells` (toạ độ thật) để đặt món vào. */
export function steelTray(A: Art, x: number, y: number, w: number, h: number, cells: { x: number; y: number; w: number; h: number; round?: boolean; inner: string }[]) {
  const outer = `M${x + 40} ${y}H${x + w - 40}Q${x + w} ${y} ${x + w} ${y + 40}V${y + h - 40}Q${x + w} ${y + h} ${x + w - 40} ${y + h}H${x + 40}Q${x} ${y + h} ${x} ${y + h - 40}V${y + 40}Q${x} ${y} ${x + 40} ${y}Z`;
  const metal = A.lg([[0, "#eef1f4"], [0.3, "#c3cad2"], [0.55, "#f7f9fb"], [0.8, "#aeb6c0"], [1, "#dde2e7"]], 0, 0, 1, 1);
  const parts: string[] = [
    path(outer, { fill: SH, opacity: 0.45, filter: A.blur(18), transform: "translate(18 26)" }),
    path(outer, { fill: metal }),
    path(outer, { fill: "none", stroke: "#fff", "stroke-width": 3, opacity: 0.8 }),
  ];
  for (const c of cells) {
    const shape = c.round
      ? circle(c.x + c.w / 2, c.y + c.h / 2, Math.min(c.w, c.h) / 2)
      : rect(c.x, c.y, c.w, c.h, { rx: 26 });
    const clip = A.clip(shape);
    const cellFill = A.lg([[0, "#9aa3ad"], [0.5, "#d7dde3"], [1, "#f4f6f8"]], 0, 0, 1, 1);
    parts.push(
      c.round
        ? circle(c.x + c.w / 2, c.y + c.h / 2, Math.min(c.w, c.h) / 2, { fill: cellFill })
        : rect(c.x, c.y, c.w, c.h, { rx: 26, fill: cellFill }),
      g(c.inner, { "clip-path": clip }),
      g(
        c.round
          ? circle(c.x + c.w / 2 + 6, c.y + c.h / 2 + 9, Math.min(c.w, c.h) / 2 + 6, { fill: "none", stroke: SH, "stroke-width": 16, opacity: 0.3, filter: A.blur(6) })
          : rect(c.x + 6, c.y + 9, c.w + 6, c.h + 6, { rx: 30, fill: "none", stroke: SH, "stroke-width": 16, opacity: 0.3, filter: A.blur(6) }),
        { "clip-path": clip },
      ),
      c.round
        ? circle(c.x + c.w / 2, c.y + c.h / 2, Math.min(c.w, c.h) / 2, { fill: "none", stroke: A.lg([[0, "#6f7882"], [1, "#ffffff"]], 0, 0, 1, 1), "stroke-width": 4 })
        : rect(c.x, c.y, c.w, c.h, { rx: 26, fill: "none", stroke: A.lg([[0, "#6f7882"], [1, "#ffffff"]], 0, 0, 1, 1), "stroke-width": 4 }),
    );
  }
  parts.push(path(`M${x + 60} ${y + 14}H${x + w * 0.6}`, { stroke: "#fff", "stroke-width": 5, "stroke-linecap": "round", opacity: 0.7, filter: A.blur(2, 2) }));
  return g(parts);
}

/** Mâm tre đan tròn. */
export function bambooTray(A: Art, cx: number, cy: number, r: number) {
  const rings: string[] = [];
  for (let rr = r * 0.12; rr < r * 0.9; rr += 9) rings.push(circle(cx, cy, rr, { fill: "none", stroke: A.chance(0.5) ? "#8a6230" : "#b78b4e", "stroke-width": 4, opacity: 0.55 }));
  const spokes: string[] = [];
  for (let a = 0; a < 360; a += 7.5) {
    const [x0, y0] = [cx + Math.cos((a * Math.PI) / 180) * r * 0.1, cy + Math.sin((a * Math.PI) / 180) * r * 0.1];
    const [x1, y1] = [cx + Math.cos((a * Math.PI) / 180) * r * 0.9, cy + Math.sin((a * Math.PI) / 180) * r * 0.9];
    spokes.push(`M${num(x0)} ${num(y0)}L${num(x1)} ${num(y1)}`);
  }
  return g([
    shadowDisc(A, cx, cy, r, r, 1.3, 0.45),
    circle(cx, cy, r, { fill: A.rg([[0, "#d9b17a"], [0.9, "#b98a4e"], [1, "#7a5228"]], 0.42, 0.4, 0.6) }),
    ...rings,
    path(spokes.join(""), { stroke: "#6e4a20", "stroke-width": 1.2, opacity: 0.35 }),
    circle(cx, cy, r * 0.93, { fill: "none", stroke: A.lg([[0, "#e9c58e"], [1, "#6e4a20"]], 0, 0, 1, 1), "stroke-width": r * 0.08 }),
    circle(cx, cy, r * 0.97, { fill: "none", stroke: "#4e3214", "stroke-width": 3, opacity: 0.6 }),
  ]);
}

/** Hộp nhựa trong nhìn từ trên (hộp bánh bông lan). */
export function clearBox(A: Art, cx: number, cy: number, w: number, h: number, inner: string, deg = 0) {
  const d = `M${-w / 2 + 24} ${-h / 2}H${w / 2 - 24}Q${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + 24}V${h / 2 - 24}Q${w / 2} ${h / 2} ${w / 2 - 24} ${h / 2}H${-w / 2 + 24}Q${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - 24}V${-h / 2 + 24}Q${-w / 2} ${-h / 2} ${-w / 2 + 24} ${-h / 2}Z`;
  const [sx, sy] = rotPt([12, 18], -deg);
  return g(
    [
      path(d, { fill: SH, opacity: 0.3, filter: A.blur(12), transform: `translate(${num(sx)} ${num(sy)})` }),
      path(d, { fill: "#fff", opacity: 0.25 }),
      inner,
      path(d, { fill: "#eef6fb", opacity: 0.12 }),
      path(d, { fill: "none", stroke: "#fff", "stroke-width": 10, opacity: 0.55 }),
      path(d, { fill: "none", stroke: "#9fb3c2", "stroke-width": 2, opacity: 0.6, transform: "scale(0.965)" }),
      rect(-w / 2 + 40, -h / 2 + 18, w * 0.55, 10, { rx: 5, fill: "#fff", opacity: 0.6, filter: A.blur(2) }),
      rect(w / 2 - 26, -h / 2 + 60, 9, h * 0.5, { rx: 4, fill: "#fff", opacity: 0.45, filter: A.blur(2) }),
    ],
    { transform: tr(cx, cy, deg) },
  );
}

/** Hộp bánh giấy mở nắp, lót giấy. */
export function bakeryBox(A: Art, cx: number, cy: number, w: number, h: number, inner: string) {
  const lid = h * 0.32;
  return g([
    rect(cx - w / 2 + 14, cy - h / 2 + 22, w, h, { fill: SH, opacity: 0.4, filter: A.blur(16), rx: 6 }),
    // nắp mở ra phía trên
    path(`M${cx - w / 2} ${cy - h / 2}L${cx + w / 2} ${cy - h / 2}L${cx + w / 2 - 24} ${cy - h / 2 - lid}L${cx - w / 2 + 24} ${cy - h / 2 - lid}Z`, {
      fill: A.lg([[0, "#efe4cf"], [1, "#d8c7a6"]]),
    }),
    rect(cx - w / 2, cy - h / 2, w, h, { fill: "#cbb48a", rx: 4 }),
    rect(cx - w / 2 + 12, cy - h / 2 + 12, w - 24, h - 24, { fill: A.lg([[0, "#f8f2e6"], [1, "#eadfc9"]], 0, 0, 1, 1), rx: 3 }),
    g(inner, { "clip-path": A.clip(rect(cx - w / 2 + 12, cy - h / 2 + 12, w - 24, h - 24)) }),
    rect(cx - w / 2 + 12, cy - h / 2 + 12, w - 24, h - 24, { fill: "none", stroke: SH, "stroke-width": 10, opacity: 0.18, filter: A.blur(4) }),
    rect(cx - w / 2, cy - h / 2, w, h, { fill: "none", stroke: "#a8916a", "stroke-width": 3, rx: 4 }),
  ]);
}

/** Ly thuỷ tinh nhìn từ trên (trà đá…). */
export function glassTop(A: Art, cx: number, cy: number, r: number, c: [string, string], ice = 4) {
  const cubes: string[] = [];
  for (let i = 0; i < ice; i++) {
    const [x, y] = A.inEllipse(cx, cy, r * 0.45, r * 0.45);
    const s = A.r(r * 0.3, r * 0.42);
    cubes.push(
      rect(x - s / 2, y - s / 2, s, s, {
        rx: s * 0.22,
        fill: "#fff",
        "fill-opacity": 0.28,
        stroke: "#fff",
        "stroke-opacity": 0.7,
        "stroke-width": 2,
        transform: `rotate(${num(A.r(0, 90))} ${num(x)} ${num(y)})`,
      }),
    );
  }
  return g([
    shadowDisc(A, cx, cy, r, r, 1.2, 0.3),
    circle(cx + r * 0.12, cy + r * 0.16, r * 0.95, { fill: c[1], opacity: 0.35, filter: A.blur(r * 0.12) }),
    circle(cx, cy, r, { fill: "#fff", opacity: 0.35 }),
    circle(cx, cy, r * 0.9, { fill: A.rg([[0, c[0]], [1, c[1]]], 0.45, 0.45, 0.6) }),
    ...cubes,
    circle(cx, cy, r * 0.95, { fill: "none", stroke: "#fff", "stroke-width": r * 0.08, opacity: 0.55 }),
    path(arc(cx, cy, r * 0.95, 190, 290), { fill: "none", stroke: "#fff", "stroke-width": r * 0.06, "stroke-linecap": "round", opacity: 0.9 }),
  ]);
}

// ───────────── Đồ uống nhìn ngang ─────────────

export type Cup = { cx: number; by: number; h: number; wt: number; wb: number };

/** Mép trái/phải của thân ly tại độ cao y. */
export const cupHalf = (c: Cup, y: number) => {
  const t = (c.by - y) / c.h;
  return (c.wb + (c.wt - c.wb) * t) / 2;
};

export function cupBody(c: Cup, inset = 0) {
  const { cx, by, h, wt, wb } = c;
  const yt = by - h;
  const eb = wb * 0.09;
  const L = [cx - wt / 2 + inset, yt];
  const R = [cx + wt / 2 - inset, yt];
  return `M${num(L[0])} ${num(L[1])}L${num(cx - wb / 2 + inset)} ${num(by - eb - inset)}A${num(wb / 2 - inset)} ${num(eb)} 0 0 0 ${num(cx + wb / 2 - inset)} ${num(by - eb - inset)}L${num(R[0])} ${num(R[1])}Z`;
}

export type Drink = Cup & {
  /** Các lớp từ dưới lên: `top` = độ cao mép trên của lớp (0..1 của chiều cao ly), `c` = màu trên/dưới. */
  layers: { top: number; c: [string, string] }[];
  ice?: number;
  pearls?: { n: number; r: number; c: [string, string]; top?: number };
  stripes?: string;
  bits?: string; // vẽ thêm bên trong (trái cây, hạt…) – toạ độ thật
  foamTop?: { c: string; dust?: string };
  straw?: { c: string; w: number; dx: number; deg: number };
  lid?: "dome";
  plastic?: boolean;
  sweat?: boolean;
};

/** Ly đồ uống: chất lỏng nhiều lớp, đá, trân châu, ống hút, nắp. Đáy ly ở `by`. */
export function drink(A: Art, d: Drink) {
  const { cx, by, h, wt, wb } = d;
  const yt = by - h;
  const inner = cupBody(d, d.plastic ? 3 : 7);
  const clip = A.clip(path(inner));
  const topLayer = d.layers[d.layers.length - 1];
  const yL = by - h * topLayer.top; // mặt chất lỏng
  const hl = cupHalf(d, yL) - (d.plastic ? 3 : 7);
  const ry = hl * 0.16;
  const parts: string[] = [];

  // bóng trên bàn + ánh màu xuyên qua ly
  parts.push(
    ellipse(cx + wb * 0.35, by + 6, wb * 0.85, wb * 0.13, { fill: SH, opacity: 0.35, filter: A.blur(10) }),
    ellipse(cx + wb * 0.45, by + 10, wb * 0.55, wb * 0.08, { fill: topLayer.c[1], opacity: 0.25, filter: A.blur(8) }),
  );
  // thành sau của ly
  parts.push(path(cupBody(d), { fill: "#fff", opacity: d.plastic ? 0.12 : 0.18 }));

  // các lớp chất lỏng
  const layerSvg: string[] = [];
  let prev = 0;
  for (const l of d.layers) {
    const y0 = by - h * l.top;
    const y1 = by - h * prev + (prev === 0 ? 30 : 0);
    layerSvg.push(rect(cx - wt, y0, wt * 2, y1 - y0 + 2, { fill: A.lgU([[0, l.c[0]], [1, l.c[1]]], 0, y0, 0, y1) }));
    prev = l.top;
  }
  // mặt chất lỏng nhìn hơi từ trên
  layerSvg.push(ellipse(cx, yL, hl, ry, { fill: d.foamTop?.c ?? topLayer.c[0] }));
  layerSvg.push(ellipse(cx, yL, hl, ry, { fill: "#fff", opacity: 0.18 }));
  if (d.foamTop?.dust) {
    const dots: string[] = [];
    for (let i = 0; i < 70; i++) {
      const [x, y] = A.inEllipse(cx, yL, hl * 0.85, ry * 0.8);
      dots.push(circle(x, y, A.r(0.8, 2), { fill: d.foamTop.dust, opacity: A.r(0.4, 0.9) }));
    }
    layerSvg.push(...dots);
  }
  // vệt đường đen bám thành ly (trà sữa đường đen): dải lượn chảy từ mặt nước xuống đáy, to dần, đường lắng dưới đáy
  if (d.stripes) {
    const bands: string[] = [];
    const n = 11;
    for (let i = 0; i < n; i++) {
      const u0 = -0.86 + (1.72 * (i + A.r(0.15, 0.85))) / n;
      const y0 = yL + A.r(ry, h * 0.16);
      const y1 = by - A.r(h * 0.02, h * 0.22);
      const amp = A.r(0.03, 0.08);
      const ph = A.r(0, Math.PI * 2);
      const waves = A.r(0.8, 1.8);
      const wMax = A.r(10, 28);
      const L: Pt[] = [];
      const R: Pt[] = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const y = y0 + (y1 - y0) * t;
        const x = cx + (u0 + amp * Math.sin(ph + t * waves * Math.PI * 2)) * cupHalf(d, y);
        const w = wMax * (0.2 + 0.8 * Math.pow(t, 0.6)) * (0.75 + 0.25 * Math.sin(ph * 1.7 + t * 9));
        L.push([x - w / 2, y]);
        R.push([x + w / 2, y]);
      }
      bands.push(smooth([...L, ...R.reverse()]));
    }
    const all = bands.join("");
    layerSvg.push(
      rect(cx - wt, by - h * 0.45, wt * 2, h * 0.45, { fill: A.lgU([[0, d.stripes, 0], [0.6, d.stripes, 0.3], [1, d.stripes, 0.75]], 0, by - h * 0.45, 0, by) }),
      path(all, { fill: d.stripes, opacity: 0.28, filter: A.blur(8, 0.3) }),
      path(all, { fill: d.stripes, opacity: 0.5, filter: A.blur(1.6, 0.3) }),
    );
  }
  if (d.pearls) {
    const p = d.pearls;
    const ptop = by - h * (p.top ?? 0.22);
    for (let i = 0; i < p.n; i++) {
      const y = A.r(ptop, by - p.r);
      const half = cupHalf(d, y) - p.r - 6;
      const x = cx + A.r(-half, half);
      layerSvg.push(
        circle(x, y, p.r * A.r(0.9, 1.1), { fill: A.rg([[0, p.c[0]], [0.6, p.c[1]], [1, p.c[1]]], 0.35, 0.3, 0.6) }),
        circle(x - p.r * 0.35, y - p.r * 0.35, p.r * 0.22, { fill: "#fff", opacity: 0.6 }),
      );
    }
  }
  if (d.bits) layerSvg.push(d.bits);
  if (d.ice) {
    for (let i = 0; i < d.ice; i++) {
      const s = A.r(wt * 0.2, wt * 0.3);
      const y = A.r(yL - s * 0.2, yL + h * 0.35);
      const half = cupHalf(d, y) - s * 0.6;
      const x = cx + A.r(-half, half);
      layerSvg.push(
        rect(x - s / 2, y - s / 2, s, s, {
          rx: s * 0.2,
          fill: "#fff",
          "fill-opacity": 0.22,
          stroke: "#fff",
          "stroke-opacity": 0.55,
          "stroke-width": 2.5,
          transform: `rotate(${num(A.r(-30, 30))} ${num(x)} ${num(y)})`,
        }),
      );
    }
  }
  parts.push(g(layerSvg, { "clip-path": clip }));

  // ống hút: phần trong ly mờ đi, phần trên miệng ly rõ
  if (d.straw) {
    const s = d.straw;
    const sx = cx + s.dx;
    const strawRect = rect(sx - s.w / 2, yt - h * 0.35, s.w, h * 1.2, { fill: A.lg([[0, s.c], [0.4, "#fff"], [0.55, s.c], [1, s.c]], 0, 0, 1, 0), rx: s.w / 2 });
    const t = `rotate(${num(s.deg)} ${num(sx)} ${num(by - h * 0.3)})`;
    parts.push(g(g(strawRect, { transform: t }), { "clip-path": A.clip(path(inner)), opacity: 0.55 }));
    parts.push(g(g(strawRect, { transform: t }), { "clip-path": A.clip(rect(0, 0, 1200, yt + (d.lid ? -h * 0.1 : 2))) }));
  }

  // thành ly: phản quang hai bên, vành miệng, đáy dày
  parts.push(
    path(cupBody(d), { fill: "none", stroke: "#fff", "stroke-width": d.plastic ? 2 : 3, opacity: 0.6 }),
    g(
      [
        rect(cx - wt / 2 + 8, yt, wt * 0.12, h, { fill: "#fff", opacity: 0.38, filter: A.blur(6, 1) }),
        rect(cx - wt / 2 + wt * 0.2, yt, wt * 0.04, h, { fill: "#fff", opacity: 0.25, filter: A.blur(3, 1) }),
        rect(cx + wt / 2 - wt * 0.12, yt, wt * 0.06, h, { fill: "#fff", opacity: 0.22, filter: A.blur(4, 1) }),
      ],
      { "clip-path": A.clip(path(cupBody(d))) },
    ),
    ellipse(cx, yt, wt / 2, wt * 0.09, { fill: "none", stroke: "#fff", "stroke-width": d.plastic ? 3 : 4, opacity: 0.75 }),
    d.plastic ? ellipse(cx, yt + 6, wt / 2 - 2, wt * 0.085, { fill: "none", stroke: "#fff", "stroke-width": 2, opacity: 0.4 }) : "",
    d.plastic ? "" : ellipse(cx, by - wb * 0.09 - 6, wb / 2 - 8, wb * 0.08, { fill: "#fff", opacity: 0.18 }),
  );
  if (d.sweat) {
    const drops: string[] = [];
    for (let i = 0; i < 60; i++) {
      const y = A.r(yL + 10, by - 20);
      const half = cupHalf(d, y) - 8;
      const x = cx + A.r(-half, half);
      const r = A.r(1.2, 3.6);
      drops.push(ellipse(x, y, r * 0.8, r, { fill: "#fff", opacity: A.r(0.25, 0.6) }));
    }
    parts.push(g(drops));
  }
  if (d.lid === "dome") {
    const ry2 = wt * 0.09;
    const dome = `M${num(cx - wt / 2 - 6)} ${num(yt)}C${num(cx - wt / 2 + 10)} ${num(yt - wt * 0.42)} ${num(cx + wt / 2 - 10)} ${num(yt - wt * 0.42)} ${num(cx + wt / 2 + 6)} ${num(yt)}Z`;
    parts.push(
      path(dome, { fill: "#fff", opacity: 0.2 }),
      path(dome, { fill: "none", stroke: "#fff", "stroke-width": 3, opacity: 0.7 }),
      ellipse(cx, yt, wt / 2 + 8, ry2, { fill: "none", stroke: "#fff", "stroke-width": 7, opacity: 0.55 }),
      ellipse(cx - wt * 0.18, yt - wt * 0.2, wt * 0.12, wt * 0.04, { fill: "#fff", opacity: 0.6, transform: `rotate(-20 ${num(cx - wt * 0.18)} ${num(yt - wt * 0.2)})`, filter: A.blur(2) }),
    );
  }
  return g(parts);
}

/** Hạt cà phê rải trên bàn. */
export function coffeeBeans(A: Art, cx: number, cy: number, n: number, spread: number) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = A.inEllipse(cx, cy, spread, spread * 0.35);
    const deg = A.r(0, 180);
    out.push(
      g(
        [
          ellipse(3, 5, 13, 9, { fill: SH, opacity: 0.4, filter: A.blur(2) }),
          ellipse(0, 0, 13, 9, { fill: A.rg([[0, "#8a4f26"], [1, "#3b1d0c"]], 0.35, 0.3, 0.7) }),
          path("M-11 0C-4 -3 4 3 11 0", { stroke: "#1f0e05", "stroke-width": 2, fill: "none" }),
        ],
        { transform: tr(x, y, deg) },
      ),
    );
  }
  return g(out);
}

