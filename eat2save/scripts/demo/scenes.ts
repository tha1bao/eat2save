// Nền ảnh: mặt gỗ, vải, đá, chiếu tre, khăn caro, lá chuối, giấy kraft, góc quán cà phê.
import { Art, H, W, circle, el, ellipse, g, noise, num, path, rect } from "./art";

/** Tối dần ra 4 góc + ánh sáng cửa sổ từ trên-trái (giống ảnh chụp đồ ăn). */
export function vignette(A: Art, k = 0.45) {
  return g([
    rect(0, 0, W, H, { fill: A.lgU([[0, "#fff8ec", 0.16], [0.5, "#fff8ec", 0], [1, "#000", 0.12]], 0, 0, W, H) }),
    rect(0, 0, W, H, { fill: A.rgU([[0, "#000", 0], [0.55, "#000", 0], [1, "#000", k]], W / 2, H / 2, 780) }),
  ]);
}

/** Mặt gỗ ghép ván: vân gỗ bằng nhiễu kéo dài, khe ván, mắt gỗ. */
export function wood(A: Art, o: { light: string; dark: string; streak: string; dir?: "h" | "v"; planks?: number; seed?: number; vig?: number }) {
  const h = (o.dir ?? "h") === "h";
  const n = o.planks ?? 5;
  const seed = o.seed ?? 3;
  const span = (h ? H : W) / n;
  const parts: string[] = [rect(0, 0, W, H, { fill: o.light })];
  for (let i = 0; i < n; i++) {
    const tone = A.pick([o.light, o.dark]);
    const [x, y, w, hh] = h ? [0, i * span, W, span] : [i * span, 0, span, H];
    parts.push(rect(x, y, w, hh, { fill: tone, opacity: A.r(0.25, 0.75) }));
  }
  const fq = (a: number, b: number) => (h ? `${a} ${b}` : `${b} ${a}`);
  parts.push(
    rect(0, 0, W, H, { filter: noise(A, { freq: fq(0.0016, 0.05), oct: 4, seed, color: o.streak, a: 3.4, b: -1.55 }), opacity: 0.75 }),
    rect(0, 0, W, H, { filter: noise(A, { freq: fq(0.004, 0.16), oct: 3, seed: seed + 7, color: o.streak, a: 2.6, b: -1.2 }), opacity: 0.45 }),
    rect(0, 0, W, H, { filter: noise(A, { freq: fq(0.0025, 0.07), oct: 3, seed: seed + 13, color: "#fff3df", a: 3, b: -1.6 }), opacity: 0.35 }),
  );
  // mắt gỗ
  for (let i = 0; i < 2; i++) {
    const [cx, cy] = [A.r(80, W - 80), A.r(60, H - 60)];
    const [rx, ry] = h ? [A.r(26, 46), A.r(8, 14)] : [A.r(8, 14), A.r(26, 46)];
    parts.push(
      g(
        [1, 1.7, 2.6].map((k) => ellipse(cx, cy, rx * k, ry * k, { fill: "none", stroke: o.streak, "stroke-width": 3 / k + 1, opacity: 0.5 / k })),
        { filter: A.blur(1.2) },
      ),
      ellipse(cx, cy, rx * 0.7, ry * 0.6, { fill: o.streak, opacity: 0.55, filter: A.blur(2) }),
    );
  }
  // khe ván
  for (let i = 1; i < n; i++) {
    const p = i * span + A.r(-6, 6);
    parts.push(
      h ? rect(0, p - 2, W, 4, { fill: "#140b04", opacity: 0.55, filter: A.blur(1.5, 2) }) : rect(p - 2, 0, 4, H, { fill: "#140b04", opacity: 0.55, filter: A.blur(1.5, 2) }),
      h ? rect(0, p + 2, W, 2, { fill: "#fff", opacity: 0.12 }) : rect(p + 2, 0, 2, H, { fill: "#fff", opacity: 0.12 }),
    );
  }
  parts.push(vignette(A, o.vig ?? 0.5));
  return g(parts);
}

/** Khăn vải lanh: sợi vải mịn + nếp gấp mềm. */
export function linen(A: Art, o: { base: string; thread: string; vig?: number; seed?: number }) {
  const weave = A.pattern(
    "weave" + o.thread,
    6,
    6,
    rect(0, 0, 6, 1.4, { fill: o.thread, opacity: 0.18 }) + rect(0, 0, 1.4, 6, { fill: o.thread, opacity: 0.14 }),
  );
  const folds: string[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = [A.r(0, W), A.r(0, H)];
    folds.push(
      ellipse(x, y, A.r(400, 700), A.r(40, 80), {
        fill: A.chance(0.5) ? "#fff" : "#000",
        opacity: A.r(0.06, 0.12),
        transform: `rotate(${num(A.r(-30, 30))} ${num(x)} ${num(y)})`,
        filter: A.blur(30, 1),
      }),
    );
  }
  return g([
    rect(0, 0, W, H, { fill: o.base }),
    rect(0, 0, W, H, { fill: weave }),
    rect(0, 0, W, H, { filter: noise(A, { freq: "0.55", oct: 2, seed: o.seed ?? 5, color: o.thread, a: 2.4, b: -1.05 }), opacity: 0.4 }),
    rect(0, 0, W, H, { filter: noise(A, { freq: "0.01 0.6", oct: 2, seed: (o.seed ?? 5) + 2, color: o.thread, a: 2.4, b: -1.15 }), opacity: 0.25 }),
    ...folds,
    vignette(A, o.vig ?? 0.42),
  ]);
}

/** Mặt đá cẩm thạch trắng có vân. */
export function marble(A: Art, seed = 9) {
  const vein = (freq: string, sd: number, color: string, a: number, b: number, s: number) =>
    A.filter(
      `marble${freq}${s}`,
      el("feTurbulence", { type: "turbulence", baseFrequency: freq, numOctaves: 4, seed: s }) +
        el("feColorMatrix", { type: "matrix", values: `${color} ${a} 0 0 0 ${b}` }) +
        el("feGaussianBlur", { stdDeviation: sd }),
    );
  return g([
    rect(0, 0, W, H, { fill: A.lgU([[0, "#f7f6f3"], [1, "#e6e3dd"]], 0, 0, W, H) }),
    rect(0, 0, W, H, { filter: vein("0.0035 0.006", 1.2, "0 0 0 0 0.48 0 0 0 0 0.47 0 0 0 0 0.45", -9, 1.5, seed) , opacity: 0.55 }),
    rect(0, 0, W, H, { filter: vein("0.008 0.012", 0.6, "0 0 0 0 0.58 0 0 0 0 0.57 0 0 0 0 0.55", -10, 1.2, seed + 4), opacity: 0.4 }),
    rect(0, 0, W, H, { filter: noise(A, { freq: "0.02", oct: 3, seed: seed + 2, color: "#8f8a80", a: 2, b: -0.9 }), opacity: 0.18 }),
    vignette(A, 0.32),
  ]);
}

/** Chiếu tre: nan ngang, đốt tre, chỉ buộc dọc. */
export function bambooMat(A: Art) {
  const sh = 26;
  const slat = A.pattern(
    "slat",
    W,
    sh * 2,
    [0, 1]
      .map((i) =>
        rect(0, i * sh, W, sh, { fill: A.lg([[0, i ? "#c99d5c" : "#d6ad6c"], [0.45, i ? "#dcb97e" : "#e6c88f"], [1, i ? "#a57a3e" : "#b3884a"]]) }) +
        rect(0, i * sh + sh - 1.5, W, 1.5, { fill: "#5a3a16", opacity: 0.55 }),
      )
      .join(""),
  );
  const parts: string[] = [rect(0, 0, W, H, { fill: slat })];
  for (let row = 0; row < Math.ceil(H / sh); row++) {
    for (let x = A.r(0, 200); x < W; x += A.r(160, 300)) parts.push(rect(x, row * sh + 1, A.r(5, 8), sh - 3, { fill: "#8a5f2a", opacity: 0.45, rx: 2 }));
  }
  for (let x = 120; x < W; x += 320) {
    parts.push(rect(x - 2, 0, 5, H, { fill: "#3d2a14", opacity: 0.7 }));
    for (let row = 0; row < Math.ceil(H / sh); row++) parts.push(rect(x - 5, row * sh + sh / 2 - 3, 11, 6, { fill: "#2d1e0e", opacity: 0.55, rx: 2 }));
  }
  parts.push(
    rect(0, 0, W, H, { filter: noise(A, { freq: "0.004 0.3", oct: 3, seed: 21, color: "#5a3a16", a: 2.6, b: -1.25 }), opacity: 0.5 }),
    vignette(A, 0.5),
  );
  return g(parts);
}

/** Khăn trải bàn caro (xanh dương / đỏ). */
export function gingham(A: Art, color: string, base = "#fbfaf6") {
  const s = 64;
  const check = A.pattern(
    "gingham" + color,
    s,
    s,
    rect(0, 0, s, s, { fill: base }) + rect(0, 0, s, s / 2, { fill: color, opacity: 0.42 }) + rect(0, 0, s / 2, s, { fill: color, opacity: 0.42 }),
    "rotate(-7)",
  );
  return g([
    rect(0, 0, W, H, { fill: check }),
    rect(0, 0, W, H, { filter: noise(A, { freq: "0.6", oct: 2, seed: 4, color: "#1b2a40", a: 2.2, b: -1.0 }), opacity: 0.25 }),
    ...[0, 1, 2].map((i) =>
      ellipse(A.r(100, 1100), A.r(100, 800), 600, 50, { fill: i % 2 ? "#fff" : "#000", opacity: 0.08, transform: `rotate(${num(A.r(-25, 25))} 600 450)`, filter: A.blur(30, 1) }),
    ),
    vignette(A, 0.45),
  ]);
}

/** Lá chuối lót trên mặt gỗ tối. */
export function bananaLeaf(A: Art) {
  const base = wood(A, { light: "#5a3a22", dark: "#3e2615", streak: "#1c0f06", seed: 17, vig: 0.55 });
  const deg = -9;
  const veins: string[] = [];
  for (let x = -560; x < 560; x += A.r(7, 12)) veins.push(`M${num(x)} -330L${num(x + A.r(-4, 4))} 330`);
  const tears: string[] = [];
  for (let i = 0; i < 6; i++) {
    const x = A.r(-480, 480);
    tears.push(`M${num(x)} ${A.chance(0.5) ? -330 : 330}l${num(A.r(-3, 3))} ${num(A.chance(0.5) ? A.r(60, 160) : -A.r(60, 160))}`);
  }
  const leaf = `M-560 -300C-520 -335 520 -335 560 -305L548 300C500 330 -500 332 -552 298Z`;
  return g([
    base,
    g(
      [
        path(leaf, { fill: "#0b1a06", opacity: 0.5, filter: A.blur(16), transform: "translate(14 22)" }),
        path(leaf, { fill: A.lg([[0, "#4a8f3c"], [0.45, "#2c6e2a"], [1, "#3d7f34"]], 0, 0, 0.3, 1) }),
        g(
          Array.from({ length: 7 }, () =>
            ellipse(A.r(-480, 480), A.r(-260, 260), A.r(60, 160), A.r(160, 320), { fill: A.chance(0.5) ? "#1d4a1a" : "#7ab85a", opacity: A.r(0.12, 0.25) }),
          ),
          { filter: A.blur(30, 1), "clip-path": A.clip(path(leaf)) },
        ),
        path(veins.join(""), { stroke: "#9fd77a", "stroke-width": 1.4, opacity: 0.28, fill: "none" }),
        path(veins.filter((_, i) => i % 5 === 0).join(""), { stroke: "#174d17", "stroke-width": 1.6, opacity: 0.35, fill: "none" }),
        path(tears.join(""), { stroke: "#16330f", "stroke-width": 2.2, opacity: 0.6, fill: "none" }),
        ellipse(-180, -120, 420, 140, { fill: "#fff", opacity: 0.1, filter: A.blur(40, 1) }),
      ],
      { transform: `translate(600 450) rotate(${deg})` },
    ),
    vignette(A, 0.3),
  ]);
}

/** Giấy kraft nhăn nhẹ. */
export function kraft(A: Art) {
  const crumple = A.filter(
    "crumple",
    el("feTurbulence", { type: "fractalNoise", baseFrequency: "0.007", numOctaves: 3, seed: 8, result: "n" }) +
      el("feDiffuseLighting", { in: "n", surfaceScale: 9, "lighting-color": "#fff", result: "l" }, el("feDistantLight", { azimuth: 225, elevation: 58 })) +
      el("feBlend", { in: "SourceGraphic", in2: "l", mode: "multiply" }),
  );
  return g([
    rect(0, 0, W, H, { fill: "#d2ad78", filter: crumple }),
    rect(0, 0, W, H, { filter: noise(A, { freq: "0.9", oct: 2, seed: 3, color: "#5c3c16", a: 2.3, b: -1.05 }), opacity: 0.35 }),
    rect(0, 0, W, H, { filter: noise(A, { freq: "0.05 0.6", oct: 2, seed: 6, color: "#f7e2bd", a: 2.4, b: -1.2 }), opacity: 0.3 }),
    vignette(A, 0.45),
  ]);
}

/** Góc quán cà phê: tường, đèn nhoè (bokeh), mặt bàn gỗ. `y` = mép bàn. */
export function studio(A: Art, o: { wall: [string, string]; table: [string, string, string]; bokeh: string[]; y?: number; plant?: boolean }) {
  const y = o.y ?? 610;
  const bokeh: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = A.r(18, 60);
    bokeh.push(circle(A.r(0, W), A.r(30, y - 60), r, { fill: A.pick(o.bokeh), opacity: A.r(0.12, 0.38), filter: A.blur(r * 0.18, 1) }));
  }
  const leaves: string[] = [];
  if (o.plant) {
    for (let i = 0; i < 14; i++) {
      const [x, yy] = [A.r(-40, 180), A.r(80, y)];
      leaves.push(ellipse(x, yy, A.r(40, 90), A.r(16, 30), { fill: A.pick(["#2f5a2a", "#3d6e33", "#24461f"]), transform: `rotate(${num(A.r(-60, 60))} ${num(x)} ${num(yy)})` }));
    }
  }
  return g([
    rect(0, 0, W, y + 20, { fill: A.lgU([[0, o.wall[0]], [1, o.wall[1]]], 0, 0, 0, y) }),
    ellipse(260, 160, 420, 260, { fill: "#fffaf0", opacity: 0.35, filter: A.blur(70, 1) }),
    ...bokeh,
    leaves.length ? g(leaves, { filter: A.blur(9, 0.4), opacity: 0.75 }) : "",
    // mặt bàn
    rect(0, y, W, H - y, { fill: A.lgU([[0, o.table[0]], [0.5, o.table[1]], [1, o.table[2]]], 0, y, 0, H) }),
    g(
      [
        rect(0, y, W, H - y, { filter: noise(A, { freq: "0.0015 0.07", oct: 4, seed: 12, color: "#2a170a", a: 3.2, b: -1.5 }), opacity: 0.5 }),
        rect(0, y, W, H - y, { filter: noise(A, { freq: "0.003 0.2", oct: 2, seed: 15, color: "#fff2dc", a: 2.8, b: -1.4 }), opacity: 0.3 }),
      ],
      { "clip-path": A.clip(rect(0, y, W, H - y)) },
    ),
    rect(0, y - 3, W, 6, { fill: "#000", opacity: 0.25, filter: A.blur(3, 2) }),
    rect(0, y, W, 2, { fill: "#fff", opacity: 0.25 }),
    vignette(A, 0.4),
  ]);
}
