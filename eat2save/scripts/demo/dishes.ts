// 36 ảnh món của bộ quán Hòa Lạc: mỗi slug một cảnh (nền theo quán + bố cục món), khung 1200×900.
// Món chính nằm trong vùng x 150–1050, y 112–788 để ảnh cắt vuông (thẻ deal) hay 16:9 (điện thoại) vẫn đủ món.
import { Art, circle, ellipse, g, num, path } from "./art";
import * as F from "./food";
import { HOA_LAC } from "./hoalac";
import * as S from "./scenes";
import * as Wr from "./ware";

type Scene = (A: Art) => string;

/** Nền theo quán. */
const BG: Record<string, Scene> = {
  "com-tam-co-ba": (A) => S.wood(A, { light: "#b5824e", dark: "#9a6a3a", streak: "#4a2a12", seed: 3 }),
  "com-ga-ba-nam": (A) => S.linen(A, { base: "#c5d1b6", thread: "#56664a" }),
  "bep-nha-moc-mien": (A) => S.wood(A, { light: "#6a4632", dark: "#523424", streak: "#1a0e06", dir: "v", planks: 6, seed: 8, vig: 0.55 }),
  "com-chay-an-nhien": (A) => S.bambooMat(A),
  "bun-cha-ha-thanh": (A) => S.gingham(A, "#2f5fa8"),
  "com-nieu-dong-que": (A) => S.bananaLeaf(A),
  "banh-mi-hoa-lac": (A) => S.kraft(A),
  "lo-banh-may": (A) => S.marble(A),
  "banh-ngot-tuoi-tho": (A) => S.linen(A, { base: "#efd0cc", thread: "#a0665f", seed: 7 }),
  "ca-phe-doi-thong": (A) =>
    S.studio(A, { wall: ["#c6ceb2", "#87946f"], table: ["#8a5a32", "#6e4424", "#4a2c14"], bokeh: ["#fff1c4", "#ffd88a", "#f6f0d8"], plant: true }),
  "tra-sua-may-mo": (A) => S.studio(A, { wall: ["#f1e6f4", "#cbb6d8"], table: ["#e9dccb", "#d9c6ad", "#bda385"], bokeh: ["#ffffff", "#f8d8ec", "#e8e0ff"] }),
  "sinh-to-be-na": (A) =>
    S.studio(A, { wall: ["#dcf2e6", "#a5d4bf"], table: ["#e4c99a", "#d0b07a", "#b08c52"], bokeh: ["#ffffff", "#fff4c0", "#d8ffe8"], plant: true }),
};

// ───────────── Đồ chấm, canh dùng chung ─────────────

const nuocMam = (A: Art, x: number, y: number, r: number) =>
  g([Wr.liquid(A, x, y, r, ["#f2bb62", "#c47a22"], { sheen: 0.45 }), F.chiliRings(A, x, y, r * 0.55, r * 0.55, 4, r * 0.11), F.garlic(A, x, y, r * 0.6, r * 0.6, 22)]);
const chiliSauce = (A: Art, x: number, y: number, r: number) =>
  g([Wr.liquid(A, x, y, r, ["#f0703c", "#b02a0c"], { sheen: 0.5 }), F.garlic(A, x, y, r * 0.5, r * 0.5, 10), F.sesame(A, x, y, r * 0.5, r * 0.5, 6, "#f6c08a")]);
const soy = (A: Art, x: number, y: number, r: number) => g([Wr.liquid(A, x, y, r, ["#6e3c1a", "#2a1206"], { sheen: 0.55 }), F.chiliRings(A, x, y, r * 0.5, r * 0.5, 3, r * 0.11)]);
/** Muối tiêu chanh: muối trắng, tiêu đen, miếng chanh. */
const muoiTieu = (A: Art, x: number, y: number, r: number) =>
  g([
    circle(x, y, r, { fill: A.rg([[0, "#f6f3ec"], [1, "#d9d3c6"]]) }),
    F.garlic(A, x - r * 0.2, y, r * 0.55, r * 0.6, 40),
    F.pepper(A, x + r * 0.3, y + r * 0.1, r * 0.35, r * 0.4, 120),
    F.limeWedge(A, x + r * 0.05, y - r * 0.35, r * 0.42, 15),
  ]);
/** Khoanh khổ qua nhồi thịt. */
const khoQua = (A: Art, x: number, y: number, r: number) =>
  g([
    circle(x, y, r, { fill: A.rg([[0, "#86c25a"], [1, "#3f7a22"]]), stroke: "#2f6a1a", "stroke-width": 3, "stroke-dasharray": "5 4" }),
    circle(x, y, r * 0.74, { fill: "#eef3d6" }),
    circle(x, y, r * 0.56, { fill: A.rg([[0, "#e0b294"], [1, "#a8704c"]]) }),
    F.pepper(A, x, y, r * 0.45, r * 0.45, 10, "#5a3a24"),
    F.glint(A, x - r * 0.3, y - r * 0.35, r * 0.25, r * 0.08, -35, 0.6),
  ]);
const clearBroth = (A: Art, x: number, y: number, r: number, c: [string, string] = ["#f4e6bf", "#d6b878"]) => Wr.liquid(A, x, y, r, c, { fat: 26 });

/** Cơm nghệ Hội An. */
const turmericRice = (A: Art, x: number, y: number, rx: number, ry: number) =>
  F.rice(A, x, y, rx, ry, { tones: ["#fbe8a6", "#f6da84", "#fff2c8", "#f2cf6a"], base: ["#fbe6a0", "#e6c066", "#c49a44"] });
const brownRice = (A: Art, x: number, y: number, rx: number, ry: number) =>
  F.rice(A, x, y, rx, ry, { tones: ["#c99a6a", "#b5875a", "#d9b48a", "#a8704a", "#e2c49c"], base: ["#d9b48a", "#b08a5e", "#8a6640"] });

/** Đĩa thịt kho tàu (dùng cho nhiều cảnh). */
const thitKho = (A: Art, x: number, y: number, rx: number, ry: number, n: number, eggs: number) => {
  const parts = [F.sauce(A, x, y, rx, ry, ["#9a4e1a", "#6e2e0c", "#3e1504"])];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    parts.push(F.porkBelly(A, x + Math.cos(a) * rx * 0.5, y + Math.sin(a) * ry * 0.45, Math.min(rx, ry) * 0.62, A.r(-30, 30)));
  }
  for (let i = 0; i < eggs; i++) {
    const a = (i / Math.max(1, eggs)) * Math.PI * 2 + 1.3;
    parts.push(F.braisedEgg(A, x + Math.cos(a) * rx * 0.25, y + Math.sin(a) * ry * 0.2, Math.min(rx, ry) * 0.3, A.r(-40, 40), i % 2 === 0));
  }
  parts.push(F.scallions(A, x, y, rx * 0.7, ry * 0.6, 16), F.chiliRings(A, x, y, rx * 0.6, ry * 0.5, 3, 6));
  return g(parts);
};

/** Cá kho tộ trong nồi đất. */
const caKho = (A: Art, x: number, y: number, r: number) =>
  g([
    F.sauce(A, x, y, r, r, ["#7a3a10", "#4a1e06", "#2a0e02"]),
    F.fishSteak(A, x - r * 0.25, y - r * 0.1, r * 0.48, -20),
    F.fishSteak(A, x + r * 0.3, y + r * 0.22, r * 0.44, 25),
    F.pepper(A, x, y, r * 0.7, r * 0.7, 60),
    F.chiliRings(A, x, y, r * 0.6, r * 0.6, 4, 7),
    F.scallions(A, x, y, r * 0.6, r * 0.6, 14),
  ]);

const nieuRice = (A: Art, x: number, y: number, r: number) =>
  g([F.rice(A, x, y, r, r, { density: 0.024 }), F.crust(A, x + r * 0.15, y + r * 0.05, r * 0.42, -15), F.crust(A, x - r * 0.3, y - r * 0.28, r * 0.3, 30), F.scallions(A, x - r * 0.1, y + r * 0.3, r * 0.4, r * 0.2, 12), F.sesame(A, x, y, r * 0.6, r * 0.6, 20)]);

// ───────────── Cảnh từng món ─────────────

const DISH: Record<string, Scene> = {
  // Cơm tấm Cô Ba
  "com-tam-suon": (A) =>
    g([
      Wr.spoon(A, 1000, 330, 92, 1),
      Wr.fork(A, 1065, 330, 88, 1),
      Wr.plate(A, 585, 460, 330, { rim: "#2f5d9e" }),
      F.rice(A, 470, 400, 150, 128, { broken: true }),
      F.porkChop(A, 690, 475, 330, 150, -24, { bone: true, scallion: true }),
      F.julienne(A, 395, 560, 46, 30, 30, F.CARROT_DAIKON),
      F.cucumberSlice(A, 460, 625, 32),
      F.cucumberSlice(A, 515, 662, 32),
      F.tomatoSlice(A, 578, 690, 31, 20),
      Wr.dish(A, 890, 760, 70, nuocMam(A, 890, 760, 64)),
    ]),
  "com-tam-combo-m": (A) =>
    g([
      Wr.plate(A, 545, 480, 320, { rim: "#2f5d9e" }),
      F.rice(A, 440, 420, 122, 108, { broken: true }),
      F.porkChop(A, 650, 385, 255, 118, -16, { bone: true, scallion: true }),
      F.bi(A, 430, 615, 80, 58),
      F.chaTrung(A, 650, 600, 124, 98, 8),
      F.cucumberSlice(A, 330, 520, 28),
      F.cucumberSlice(A, 345, 575, 28),
      F.julienne(A, 545, 700, 50, 26, 22, F.CARROT_DAIKON),
      Wr.bowl(A, 950, 250, 110, g([clearBroth(A, 950, 250, 100), F.soupGreens(A, 950, 250, 60, 60, 7, ["#2e6a1c", "#5aa83a"]), F.carrotSlice(A, 925, 280, 12), F.carrotSlice(A, 975, 230, 12)]), {
        band: "#2f5d9e",
      }),
      Wr.dish(A, 960, 590, 62, nuocMam(A, 960, 590, 56)),
    ]),
  "com-tam-combo-l": (A) =>
    g([
      Wr.plate(A, 520, 470, 322, { rim: "#2f5d9e" }),
      F.rice(A, 415, 400, 115, 100, { broken: true }),
      F.porkChop(A, 610, 330, 250, 112, -10, { bone: true, scallion: true }),
      F.friedEgg(A, 650, 515, 88),
      F.bi(A, 380, 600, 70, 52),
      F.chaTrung(A, 520, 650, 112, 86, -6),
      F.cucumberSlice(A, 300, 480, 26),
      F.cucumberSlice(A, 305, 535, 26),
      Wr.bowl(A, 935, 265, 112, g([clearBroth(A, 935, 265, 102), khoQua(A, 905, 240, 34), khoQua(A, 965, 290, 32), F.scallions(A, 935, 265, 60, 60, 12)]), { band: "#2f5d9e" }),
      Wr.glassTop(A, 950, 625, 78, ["#e9ac52", "#a65e18"], 4),
    ]),

  // Cơm gà Bà Năm
  "com-ga-xe": (A) =>
    g([
      F.limeWedge(A, 960, 190, 44, 20),
      F.limeWedge(A, 1010, 260, 44, 70),
      Wr.plate(A, 575, 465, 330),
      turmericRice(A, 495, 480, 175, 155),
      F.chickenShreds(A, 640, 410, 145, 112),
      F.onionSlivers(A, 650, 400, 110, 80, 16),
      F.herbs(A, 655, 395, 105, 75, 9, "rauram"),
      F.chiliRings(A, 600, 360, 60, 40, 5, 6),
      F.julienne(A, 420, 640, 62, 36, 26, F.PAPAYA),
      F.cucumberSlice(A, 360, 380, 27),
      F.cucumberSlice(A, 352, 435, 27),
      Wr.dish(A, 950, 660, 66, chiliSauce(A, 950, 660, 60)),
    ]),
  "dui-ga-luoc": (A) =>
    g([
      Wr.plate(A, 590, 455, 335),
      F.herbs(A, 470, 640, 90, 30, 5, "rauram"),
      F.herbs(A, 760, 260, 80, 30, 4, "rauram"),
      F.chickenLeg(A, 580, 450, 1.25, -22),
      F.herbs(A, 545, 430, 150, 60, 30, "limeleaf"),
      F.chiliRings(A, 640, 470, 70, 30, 4, 6),
      Wr.dish(A, 960, 250, 74, muoiTieu(A, 960, 250, 66)),
      F.limeHalf(A, 975, 640, 46),
    ]),
  "com-ga-combo-m": (A) =>
    g([
      Wr.plate(A, 470, 500, 285),
      turmericRice(A, 410, 515, 150, 135),
      F.chickenShreds(A, 540, 450, 120, 95),
      F.onionSlivers(A, 545, 445, 90, 70, 12),
      F.herbs(A, 545, 440, 90, 65, 7, "rauram"),
      F.chiliRings(A, 500, 410, 50, 35, 4, 6),
      Wr.bowl(
        A,
        880,
        290,
        138,
        g([
          Wr.liquid(A, 880, 290, 125, ["#ecd8aa", "#c9a468"], { fat: 18 }),
          F.onionSlivers(A, 880, 290, 80, 80, 14, false),
          F.chickenShreds(A, 870, 300, 55, 45),
          F.strawMushroom(A, 830, 260, 18, 20),
          F.strawMushroom(A, 925, 320, 18, -40),
          F.strawMushroom(A, 905, 245, 16, 70),
          F.herbs(A, 880, 290, 70, 70, 4, "cilantro"),
          F.pepper(A, 880, 290, 80, 80, 40),
        ]),
      ),
      Wr.dish(A, 905, 665, 88, g([circle(905, 665, 80, { fill: "#f6e7c4" }), F.julienne(A, 905, 665, 58, 50, 40, F.PAPAYA), F.chiliRings(A, 905, 665, 40, 40, 3, 6)])),
    ]),

  // Bếp nhà Mộc Miên
  "com-nha-combo-m": (A) =>
    g([
      Wr.steelTray(A, 170, 140, 860, 620, [
        { x: 200, y: 170, w: 370, h: 560, inner: F.rice(A, 385, 450, 210, 300) },
        { x: 600, y: 170, w: 400, h: 255, inner: thitKho(A, 800, 298, 190, 120, 4, 2) },
        { x: 600, y: 455, w: 190, h: 275, inner: F.rauMuong(A, 695, 592, 110, 150, 34) },
        {
          x: 808,
          y: 480,
          w: 200,
          h: 200,
          round: true,
          inner: g([
            Wr.liquid(A, 908, 580, 100, ["#c9a56a", "#8e6a32"], { fat: 10, fatColor: "#f6d48a" }),
            F.chunks(A, 908, 580, 55, 55, 7, ["#d9b07a", "#b8864a", "#8a5a2a"], [10, 16]),
            F.soupGreens(A, 908, 580, 70, 70, 7),
          ]),
        },
      ]),
      Wr.chopsticks(A, 820, 105, 8, 330),
    ]),
  "com-nha-combo-l": (A) =>
    g([
      Wr.bambooTray(A, 600, 455, 432),
      Wr.bowl(
        A,
        600,
        288,
        118,
        g([
          Wr.liquid(A, 600, 288, 108, ["#f2a052", "#c8601e"], { fat: 12 }),
          F.pineapple(A, 560, 250, 26, 20),
          F.pineapple(A, 640, 320, 24, -40),
          F.tomatoWedge(A, 630, 250, 34, 30),
          F.tomatoWedge(A, 570, 330, 32, -20),
          F.docMung(A, 600, 290, 34, 10),
          F.docMung(A, 650, 280, 30, 80),
          F.sprouts(A, 590, 300, 50, 40, 8),
          F.herbs(A, 600, 288, 70, 70, 6, "mint", 0.8),
        ]),
      ),
      Wr.claypot(A, 368, 440, 112, caKho(A, 368, 440, 96)),
      Wr.plate(
        A,
        835,
        440,
        122,
        {},
      ),
      F.sauce(A, 835, 440, 82, 78, ["#e8582e", "#c33a16", "#8e220a"]),
      F.tofu(A, 805, 415, 56, 12),
      F.tofu(A, 865, 420, 56, -10),
      F.tofu(A, 835, 475, 56, 5),
      F.scallions(A, 835, 440, 70, 60, 16),
      Wr.plate(A, 560, 662, 118),
      F.rauMuong(A, 560, 662, 78, 70, 22, false),
      Wr.dish(A, 735, 665, 54, g([Wr.liquid(A, 735, 665, 50, ["#f0b860", "#c47a22"]), F.garlic(A, 735, 665, 30, 30, 18), F.chunks(A, 735, 665, 26, 26, 4, ["#fff6d6", "#f2d27a", "#e2b04a"], [6, 9])])),
      Wr.bowl(A, 330, 662, 84, F.rice(A, 330, 662, 80, 80), { band: "#2f5d9e" }),
      Wr.bowl(A, 880, 662, 84, F.rice(A, 880, 662, 80, 80), { band: "#2f5d9e" }),
    ]),
  "thit-kho-tau": (A) =>
    g([
      Wr.bowl(A, 960, 215, 112, F.rice(A, 960, 215, 105, 105), { band: "#2f5d9e" }),
      Wr.chopsticks(A, 905, 380, 76, 400),
      Wr.bowl(A, 545, 480, 300, thitKho(A, 545, 480, 270, 270, 6, 3), { glaze: ["#d9b088", "#a8784e", "#6e4426"], innerTone: ["#5a2a10", "#8a4a20"] }),
    ]),

  // Cơm chay An Nhiên
  "chay-thap-cam": (A) =>
    g([
      Wr.plate(A, 590, 465, 335, { tone: ["#fffdf8", "#f2eee4", "#d6cdb9"] }),
      F.rice(A, 470, 395, 128, 108),
      F.sauce(A, 700, 355, 105, 80, ["#e8582e", "#c33a16", "#8e220a"]),
      F.tofu(A, 670, 330, 62, 12),
      F.tofu(A, 735, 345, 62, -14),
      F.tofu(A, 690, 395, 60, 30),
      F.scallions(A, 700, 360, 80, 60, 14),
      F.sauce(A, 680, 585, 125, 95, ["#d9b36a", "#b8873a", "#8a5a1e"]),
      F.broccoli(A, 630, 560, 34),
      F.broccoli(A, 720, 620, 32),
      F.broccoli(A, 770, 545, 30),
      F.carrotSlice(A, 680, 545, 18),
      F.carrotSlice(A, 600, 625, 18),
      F.carrotSlice(A, 750, 600, 17),
      F.snowPea(A, 640, 650, 64, -20),
      F.snowPea(A, 700, 520, 60, 30),
      F.strawMushroom(A, 660, 600, 20, 10),
      F.strawMushroom(A, 790, 590, 19, -50),
      F.julienne(A, 400, 590, 50, 34, 26, F.CARROT_DAIKON),
      F.cucumberSlice(A, 470, 660, 27),
      F.cucumberSlice(A, 520, 690, 27),
      Wr.dish(A, 960, 230, 60, soy(A, 960, 230, 55)),
    ]),
  "chay-combo-s": (A) =>
    g([
      Wr.claypot(
        A,
        420,
        420,
        155,
        g([
          F.sauce(A, 420, 420, 140, 140, ["#6a3e1c", "#4a260c", "#2a1204"]),
          F.shiitake(A, 380, 380, 36, 10),
          F.shiitake(A, 460, 370, 34, 40),
          F.shiitake(A, 450, 455, 36, -20),
          F.shiitake(A, 370, 465, 32, 70),
          F.strawMushroom(A, 415, 420, 22, 20),
          F.strawMushroom(A, 500, 420, 20, -60),
          F.strawMushroom(A, 340, 420, 20, 80),
          F.pepper(A, 420, 420, 100, 100, 90),
          F.chiliRings(A, 420, 420, 90, 90, 4, 7),
        ]),
        { handles: true },
      ),
      Wr.bowl(A, 800, 300, 128, brownRice(A, 800, 300, 120, 120), { glaze: ["#f3efe6", "#dcd5c6", "#b8ae9a"] }),
      Wr.bowl(
        A,
        790,
        635,
        135,
        g([clearBroth(A, 790, 635, 125, ["#f3ead0", "#d8c79c"]), F.seaweed(A, 790, 635, 80, 80, 12), F.tofu(A, 760, 610, 40, 10, "silken"), F.tofu(A, 825, 650, 40, -12, "silken"), F.tofu(A, 775, 680, 38, 30, "silken"), F.scallions(A, 790, 635, 70, 70, 14)]),
        { glaze: ["#f3efe6", "#dcd5c6", "#b8ae9a"] },
      ),
    ]),
  "dau-hu-non": (A) =>
    g([
      Wr.bowl(
        A,
        570,
        460,
        305,
        g([
          F.sauce(A, 570, 460, 280, 280, ["#a86a34", "#7a4518", "#4a260a"]),
          ...[-1, 0, 1].flatMap((i) => [-1, 1].map((j) => F.tofu(A, 570 + i * 105, 460 + j * 58, 92, A.r(-8, 8), "silken"))),
          F.shiitake(A, 470, 380, 22, 20),
          F.shiitake(A, 655, 545, 22, -30),
          F.shiitake(A, 560, 470, 20, 60),
          F.strawMushroom(A, 680, 395, 16, 30),
          F.scallions(A, 570, 460, 170, 120, 30),
          F.chiliRings(A, 570, 460, 150, 100, 5, 6),
        ]),
        { glaze: ["#eef4ea", "#c9dcc8", "#8fb092"] },
      ),
      Wr.ceramicSpoon(A, 880, 690, -35, 1),
    ]),

  // Bún chả – Cơm phở Hà Thành
  "bun-cha": (A) =>
    g([
      Wr.plate(A, 830, 300, 178),
      F.bunNest(A, 830, 300, 138),
      Wr.plate(A, 840, 655, 160),
      F.lettuce(A, 815, 640, 95, -20),
      F.lettuce(A, 880, 680, 80, 40),
      F.herbs(A, 820, 640, 90, 70, 6, "perilla"),
      F.herbs(A, 850, 660, 90, 70, 6, "mint"),
      F.herbs(A, 800, 610, 70, 60, 4, "basil"),
      Wr.bowl(
        A,
        440,
        430,
        210,
        g([
          Wr.liquid(A, 440, 430, 190, ["#ecb86a", "#c4842e"], { fat: 22 }),
          F.patty(A, 380, 370, 46),
          F.patty(A, 470, 350, 44),
          F.patty(A, 520, 450, 45),
          F.grilledSlice(A, 400, 470, 120, 40, 20),
          F.grilledSlice(A, 360, 520, 110, 38, -15),
          F.grilledSlice(A, 480, 530, 115, 40, 35),
          ...[0, 1, 2, 3, 4, 5].map(() => {
            const [x, y] = A.inEllipse(440, 430, 140, 140);
            return ellipse(x, y, 18, 11, { fill: A.pick(["#f8d98a", "#f6a048", "#fbe8b8"]), opacity: 0.9, transform: `rotate(${num(A.r(0, 180))} ${num(x)} ${num(y)})` });
          }),
        ]),
      ),
      Wr.dish(A, 300, 720, 54, g([Wr.liquid(A, 300, 720, 50, ["#f3ead0", "#d6c8a0"]), F.garlic(A, 285, 715, 24, 24, 30), F.chiliRings(A, 318, 728, 20, 20, 5, 6)])),
    ]),
  "pho-bo": (A) =>
    g([
      Wr.plate(A, 985, 215, 120),
      F.sprouts(A, 960, 200, 60, 50, 14),
      F.herbs(A, 1005, 250, 60, 40, 5, "basil"),
      F.limeWedge(A, 950, 270, 36, -30),
      F.limeWedge(A, 1015, 180, 36, 40),
      F.chili(A, 940, 170, 70, -20),
      Wr.chopsticks(A, 955, 420, 78, 380),
      Wr.bowl(
        A,
        555,
        470,
        322,
        g([
          Wr.liquid(A, 555, 470, 300, ["#efcd8a", "#b8823a"], { fat: 60 }),
          F.phoNoodles(A, 555, 470, 260),
          F.beefSlice(A, 465, 400, 175, 110, -20, "rare"),
          F.beefSlice(A, 605, 365, 165, 104, 15, "rare"),
          F.beefSlice(A, 660, 480, 160, 100, 62, "rare"),
          F.beefSlice(A, 440, 530, 150, 90, 30, "brisket"),
          F.beefSlice(A, 565, 575, 150, 88, -10, "brisket"),
          F.onionSlivers(A, 555, 470, 200, 200, 12, false),
          F.scallions(A, 555, 470, 200, 200, 50),
          F.herbs(A, 555, 470, 190, 190, 7, "cilantro"),
          F.pepper(A, 555, 470, 220, 220, 80),
        ]),
      ),
    ]),
  "com-rang-dua-bo": (A) =>
    g([
      Wr.dish(A, 975, 225, 62, chiliSauce(A, 975, 225, 56)),
      Wr.spoon(A, 990, 470, 98, 1),
      Wr.plate(A, 580, 470, 332),
      F.friedRiceBase(A, 575, 455, 235, 200),
      F.beefBits(A, 590, 420, 160, 125, 16),
      F.chunks(A, 580, 440, 175, 140, 14, ["#e2dc8a", "#bdb44a", "#8a8628"], [12, 20]),
      F.tomatoWedge(A, 470, 380, 36, 30),
      F.tomatoWedge(A, 690, 520, 36, -40),
      F.scallions(A, 580, 450, 190, 160, 46),
      F.cucumberSlice(A, 365, 640, 27),
      F.cucumberSlice(A, 410, 685, 27),
    ]),

  // Cơm niêu Đồng Quê
  "com-nieu-combo-l": (A) =>
    g([
      Wr.claypot(A, 405, 385, 178, nieuRice(A, 405, 385, 150), { handles: true }),
      Wr.claypot(A, 805, 320, 150, caKho(A, 805, 320, 125)),
      Wr.bowl(
        A,
        790,
        650,
        140,
        g([clearBroth(A, 790, 650, 130, ["#eee8c6", "#cfc48e"]), F.soupGreens(A, 790, 650, 85, 85, 10, ["#3f8a26", "#7ac04e"]), F.shrimp(A, 760, 620, 1, 30), F.shrimp(A, 830, 680, 1, -60), F.shrimp(A, 800, 610, 0.9, 120)]),
      ),
      Wr.dish(A, 400, 680, 92, g([circle(400, 680, 86, { fill: "#e8dcae" }), ...[0, 1, 2, 3, 4, 5, 6].map((i) => F.caPhao(A, 400 + Math.cos(i) * (i ? 45 : 0), 680 + Math.sin(i) * (i ? 45 : 0), 22)), F.chiliRings(A, 400, 680, 60, 60, 3, 6)])),
    ]),
  "ga-u-muoi": (A) =>
    g([
      Wr.plate(A, 575, 470, 345, { tone: ["#fffdf6", "#f0ebdf", "#d2c8b4"] }),
      F.herbs(A, 575, 470, 260, 230, 10, "limeleaf"),
      F.chickenHalf(A, 560, 470, 0.92, -12),
      F.herbs(A, 540, 450, 200, 110, 26, "limeleaf"),
      F.chiliRings(A, 600, 480, 160, 90, 5, 6),
      Wr.dish(A, 985, 230, 72, muoiTieu(A, 985, 230, 64)),
      F.chili(A, 960, 620, 90, 60),
      F.chili(A, 1000, 640, 84, 80, "#e03a1c"),
    ]),
  "com-nieu-combo-m": (A) =>
    g([
      Wr.claypot(A, 395, 430, 172, nieuRice(A, 395, 430, 145), { handles: true }),
      Wr.plate(A, 810, 320, 168),
      F.sauce(A, 810, 320, 115, 105, ["#b06a2a", "#7a3e12", "#4a2006"]),
      F.chunks(A, 810, 320, 90, 80, 8, ["#d08a44", "#9a5420", "#5a2a0a"], [26, 36]),
      F.gingerStrips(A, 810, 320, 90, 80, 24),
      F.scallions(A, 810, 320, 90, 80, 14),
      Wr.plate(A, 800, 660, 140),
      F.rauMuong(A, 800, 660, 95, 85, 28),
    ]),

  // Tiệm bánh mì Hòa Lạc
  "banh-mi-pate": (A) =>
    g([
      Wr.paper(A, 600, 465, 790, 540, -6),
      F.baguette(A, 590, 455, 720, 215, -14, { fill: "pate" }),
      F.cucumberSpear(A, 300, 700, 150, 22, -10),
      F.cucumberSpear(A, 330, 735, 140, 22, -5),
      F.cilantro(A, 860, 690, 1.6, -30),
      F.cilantro(A, 900, 720, 1.4, 10),
      Wr.dish(A, 985, 215, 62, chiliSauce(A, 985, 215, 56)),
    ]),
  "banh-mi-que": (A) =>
    g([
      Wr.board(A, 570, 470, 820, 470, -4),
      ...[0, 1, 2, 3, 4].map((i) => F.baguette(A, 560 + (i % 2) * 20, 330 + i * 70, 600, 56, -6 + i * 1.5, { fill: "que", dark: true })),
      Wr.dish(A, 985, 300, 72, chiliSauce(A, 985, 300, 66)),
      F.chili(A, 960, 650, 90, 30),
    ]),
  "banh-mi-xiu-mai": (A) =>
    g([
      Wr.bowl(
        A,
        420,
        410,
        195,
        g([
          F.sauce(A, 420, 410, 180, 180, ["#e45a2e", "#bb3412", "#7e1e06"]),
          F.meatball(A, 370, 360, 44),
          F.meatball(A, 465, 350, 42),
          F.meatball(A, 495, 445, 44),
          F.meatball(A, 395, 465, 43),
          F.meatball(A, 330, 420, 38),
          F.scallions(A, 420, 410, 130, 130, 22),
          F.herbs(A, 420, 410, 110, 110, 4, "cilantro"),
        ]),
        { glaze: ["#ffffff", "#f0ece3", "#c8beaa"] },
      ),
      Wr.paper(A, 800, 580, 520, 330, -28, ["#fbf8f1", "#e9e2d3"]),
      F.baguette(A, 800, 575, 560, 170, -28),
      F.chiliRings(A, 300, 700, 60, 30, 5, 7),
    ]),

  // Lò bánh Mây
  croissant: (A) =>
    g([
      Wr.paper(A, 600, 465, 760, 560, 4),
      F.croissant(A, 500, 400, 1.15, -14),
      F.croissant(A, 760, 585, 0.95, 18),
    ]),
  "banh-may-combo-s": (A) =>
    g([
      Wr.board(A, 600, 470, 880, 560, 0),
      F.eggTart(A, 345, 360, 86),
      F.eggTart(A, 370, 590, 86),
      F.briocheSlice(A, 600, 365, 160, 175, -10),
      F.briocheSlice(A, 630, 590, 160, 175, 12),
      F.creamPuff(A, 855, 360, 82),
      F.creamPuff(A, 865, 585, 82),
    ]),
  "banh-may-combo-l": (A) =>
    g([
      Wr.bakeryBox(
        A,
        600,
        515,
        860,
        520,
        g([
          F.brioche(A, 420, 385, 380, 170, 0),
          F.croissant(A, 815, 400, 0.72, 10),
          F.eggTart(A, 330, 625, 74),
          F.eggTart(A, 500, 628, 74),
          F.creamPuff(A, 675, 625, 60),
          F.creamPuff(A, 805, 628, 60),
          F.creamPuff(A, 935, 620, 60),
        ]),
      ),
    ]),

  // Bánh ngọt Tuổi Thơ
  "bong-lan-trung-muoi": (A) =>
    g([Wr.clearBox(A, 600, 455, 660, 620, g([-1, 1].flatMap((i) => [-1, 1].map((j) => F.spongeSquare(A, i * 148, j * 148, 270, A.r(-3, 3))))), -4)]),
  "flan-combo-s": (A) =>
    g([
      Wr.board(A, 600, 460, 820, 580, -3),
      F.flanJar(A, 455, 330, 108),
      F.flanJar(A, 745, 335, 108),
      F.flanJar(A, 455, 590, 108),
      F.flanJar(A, 745, 595, 108),
    ]),
  "banh-bo-nuong": (A) =>
    g([
      F.herbs(A, 250, 700, 60, 30, 3, "pandan", 0.9),
      Wr.plate(A, 500, 455, 330),
      F.banhBoWhole(A, 500, 455, 250, [0, 1]),
      F.banhBoWedge(A, 790, 300, 230, 95, 25),
      F.banhBoWedge(A, 810, 560, 230, 95, -10),
    ]),

  // Cà phê Đồi Thông
  "ca-phe-muoi": (A) =>
    g([
      ellipse(600, 770, 210, 34, { fill: A.lg([[0, "#b07a48"], [1, "#6e4424"]]) }),
      Wr.coffeeBeans(A, 300, 790, 9, 120),
      Wr.coffeeBeans(A, 930, 780, 7, 110),
      Wr.drink(A, {
        cx: 600,
        by: 760,
        h: 520,
        wt: 300,
        wb: 230,
        layers: [
          { top: 0.5, c: ["#4a2c18", "#2a160a"] },
          { top: 0.62, c: ["#a8784a", "#5a3820"] },
          { top: 0.86, c: ["#f3e6cb", "#e2cfa6"] },
        ],
        foamTop: { c: "#f7eedb", dust: "#8a5a34" },
        ice: 4,
        sweat: true,
      }),
    ]),
  "bac-xiu-tiramisu": (A) =>
    g([
      Wr.coffeeBeans(A, 830, 800, 6, 90),
      F.tiramisuSide(A, 830, 735, 240, 150),
      Wr.drink(A, {
        cx: 430,
        by: 765,
        h: 470,
        wt: 270,
        wb: 205,
        layers: [
          { top: 0.22, c: ["#efe4cc", "#f8f2e4"] },
          { top: 0.66, c: ["#c99a6a", "#e2c49e"] },
          { top: 0.82, c: ["#8a5a34", "#b07a48"] },
        ],
        ice: 5,
        sweat: true,
        straw: { c: "#3a6a2a", w: 16, dx: 50, deg: 10 },
      }),
    ]),
  "ca-phe-cot-dua": (A) =>
    g([
      F.coconutHalf(A, 885, 690, 0.95),
      Wr.drink(A, {
        cx: 500,
        by: 765,
        h: 490,
        wt: 285,
        wb: 215,
        layers: [
          { top: 0.3, c: ["#5a341a", "#2e1608"] },
          { top: 0.86, c: ["#fbf7ef", "#efe5d2"] },
        ],
        bits: F.speckle(A, 380, 330, 620, 560, 40, ["#c8a070", "#8a5a34"], [2, 5]),
        foamTop: { c: "#fdfaf3", dust: "#c49a62" },
        straw: { c: "#2a2a2a", w: 18, dx: -60, deg: -10 },
      }),
    ]),

  // Trà sữa Mây Mơ
  "tra-sua-duong-den": (A) =>
    g([
      Wr.drink(A, {
        cx: 600,
        by: 770,
        h: 520,
        wt: 300,
        wb: 222,
        layers: [{ top: 0.9, c: ["#ead6b8", "#d6b892"] }],
        stripes: "#5a2a0e",
        pearls: { n: 80, r: 13, c: ["#7a4a28", "#1e0e06"], top: 0.24 },
        straw: { c: "#5a3a2a", w: 26, dx: 40, deg: 8 },
        lid: "dome",
        plastic: true,
      }),
    ]),
  "tra-dao-cam-sa": (A) =>
    g([
      Wr.drink(A, {
        cx: 560,
        by: 765,
        h: 500,
        wt: 295,
        wb: 222,
        layers: [{ top: 0.86, c: ["#f6bf62", "#c66a1c"] }],
        bits: g([F.peachSlice(A, 470, 560, 110, -20), F.peachSlice(A, 560, 640, 100, 15), F.peachSlice(A, 520, 470, 96, 5)]),
        ice: 6,
        sweat: true,
      }),
      F.lemongrass(A, 470, 160, 330, -8),
      F.orangeWheel(A, 690, 290, 62),
      F.peachSlice(A, 860, 760, 120, -10),
    ]),
  "matcha-combo-m": (A) =>
    g(
      [415, 790].map((cx, i) =>
        Wr.drink(A, {
          cx,
          by: 770,
          h: 500,
          wt: 262,
          wb: 196,
          layers: [
            { top: 0.36, c: ["#f2efe2", "#e8e3d0"] },
            { top: 0.86, c: ["#b2d083", "#7ea64c"] },
          ],
          pearls: { n: 36, r: 12, c: ["#fffdf6", "#e2dcc6"], top: 0.18 },
          straw: { c: "#7ab85a", w: 24, dx: i ? -30 : 30, deg: i ? -6 : 6 },
          lid: "dome",
          plastic: true,
        }),
      ),
    ),

  // Sinh tố & Chè Bé Na
  "sinh-to-bo": (A) =>
    g([
      F.avocadoHalf(A, 880, 650, 0.95, 10),
      Wr.drink(A, {
        cx: 500,
        by: 765,
        h: 480,
        wt: 280,
        wb: 205,
        layers: [{ top: 0.88, c: ["#dbe795", "#b4cb62"] }],
        foamTop: { c: "#e2ecaa" },
        bits: path("M400 352C440 330 470 370 510 350C550 330 580 360 610 345", { stroke: "#fbf5e0", "stroke-width": 9, fill: "none", "stroke-linecap": "round", opacity: 0.9 }),
        straw: { c: "#f0a030", w: 18, dx: 55, deg: 12 },
        sweat: true,
      }),
    ]),
  "hoa-qua-dam": (A) =>
    g([
      Wr.drink(A, {
        cx: 570,
        by: 765,
        h: 420,
        wt: 345,
        wb: 255,
        layers: [{ top: 0.86, c: ["#fdfaf4", "#f1eadc"] }],
        bits: F.fruitCubes(A, 430, 420, 710, 720, 22),
        foamTop: { c: "#fffcf6" },
        straw: { c: "#9aa3ad", w: 14, dx: 70, deg: 16 },
      }),
      F.fruitCubes(A, 470, 380, 670, 400, 6),
    ]),
  "che-combo-s": (A) =>
    g(
      [425, 775].map((cx) =>
        Wr.drink(A, {
          cx,
          by: 770,
          h: 500,
          wt: 230,
          wb: 175,
          layers: [
            { top: 0.22, c: ["#8a2a2a", "#5a1414"] },
            { top: 0.42, c: ["#f4cd62", "#e3ae3a"] },
            { top: 0.6, c: ["#96d46e", "#5aa83a"] },
            { top: 0.86, c: ["#fdfaf2", "#f1ebdc"] },
          ],
          bits: g([
            F.speckle(A, cx - 110, 660, cx + 110, 760, 40, ["#5a1010", "#7a1e1e", "#3a0808"], [5, 8]),
            F.speckle(A, cx - 110, 470, cx + 110, 560, 26, ["#4a9a2e", "#6cc04a"], [4, 14]),
          ]),
          foamTop: { c: "#fffdf8", dust: "#c8864a" },
          ice: 3,
        }),
      ),
    ),
};

/** Nền của quán chứa món `slug`. */
const storeOf = new Map(HOA_LAC.flatMap((s) => s.deals.map((d) => [d.slug, s.slug] as const)));

export const DISH_SLUGS = Object.keys(DISH);

export function renderDish(slug: string): string {
  const scene = DISH[slug];
  const store = storeOf.get(slug);
  if (!scene || !store || !BG[store]) throw new Error(`Chưa có ảnh cho món "${slug}"`);
  const A = new Art(slug);
  const bg = BG[store](A);
  const body = scene(A);
  return A.svg(bg + body);
}

