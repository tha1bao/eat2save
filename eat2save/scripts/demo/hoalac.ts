// Dữ liệu thử: 12 quán quanh Hòa Lạc (Thạch Thất) + 1 quán chờ duyệt, mỗi quán 3 món / combo có ảnh minh họa
// (scripts/demo/images/<slug>.webp – vẽ bằng scripts/demo/dishes.ts, không dùng ảnh ở ngoài).
// Tên quán, chủ quán, SĐT, STK đều là GIẢ. Dùng chung cho `npm run db:seed` (local) và `npm run demo:remote` (trang thật).
// Combo theo SPEC mục 5: giá cố định S/M/L, quán khai giá trị gốc; mọi deal giảm 20–40% (BR-06) – build.ts kiểm lại.
import type { ComboSize } from "../../src/lib/rules/pricing";

export type DemoDeal = {
  /** Tên file ảnh, cũng là khóa để không đăng trùng deal trong ngày. */
  slug: string;
  kind: "combo" | "item";
  size?: ComboSize;
  title: string;
  /** Giá bán món lẻ; combo lấy theo COMBO_PRICES. */
  price?: number;
  /** Giá gốc / tổng giá trị gốc của combo. */
  original: number;
  qty: number;
  /** Bắt đầu lấy hàng sau lúc nạp bao nhiêu phút (âm = đang trong giờ lấy). */
  startIn: number;
  /** Độ dài khung lấy hàng (giờ), tự cắt ở 23:59 (BR-08). */
  hours: number;
  items?: [string, number][];
  note?: string;
};

export type DemoStore = {
  slug: string;
  /** Khóa chủ quán trong MERCHANTS. */
  owner: string;
  name: string;
  type: "bakery" | "cafe" | "rice";
  address: string;
  /** Toạ độ lấy từ Google Maps theo địa danh trong `address` (chợ, ký túc xá, nhà văn hóa thôn…). */
  lat: number;
  lng: number;
  desc: string;
  status?: "pending";
  deals: DemoDeal[];
};

/** Chủ quán giả. Local: chuquan<số thứ tự>@eat2save.local; trang thật: không có mật khẩu, không đăng nhập được. */
export const MERCHANTS: { key: string; name: string }[] = [
  { key: "may", name: "Chị Mây (2 quán)" },
  { key: "coba", name: "Cô Ba" },
  { key: "banam", name: "Bà Năm" },
  { key: "mien", name: "Chị Miên" },
  { key: "nhien", name: "Cô Nhiên" },
  { key: "thanh", name: "Anh Thành" },
  { key: "dong", name: "Anh Đồng" },
  { key: "hoa", name: "Anh Hòa" },
  { key: "tho", name: "Cô Thơ" },
  { key: "thong", name: "Anh Thông" },
  { key: "na", name: "Chị Na" },
  { key: "moi", name: "Quán mới chờ duyệt" },
];

export const HOA_LAC: DemoStore[] = [
  {
    slug: "com-tam-co-ba",
    owner: "coba",
    name: "Cơm tấm Cô Ba Sài Gòn",
    type: "rice",
    address: "Thôn 3 Thạch Hòa, gần ĐH FPT",
    lat: 21.0105,
    lng: 105.5184,
    desc: "Cơm tấm sườn nướng than hoa, bì, chả trứng kiểu Sài Gòn. Sườn ướp từ sáng, nướng tại quán; nước mắm pha ngọt nhẹ.",
    deals: [
      { slug: "com-tam-suon", kind: "item", title: "Cơm tấm sườn nướng", price: 30_000, original: 42_000, qty: 8, startIn: -30, hours: 2.5, note: "Nước mắm có tỏi, ớt" },
      {
        slug: "com-tam-combo-m", kind: "combo", size: "M", title: "Combo M cơm tấm sườn bì chả", original: 55_000, qty: 6, startIn: 30, hours: 3,
        items: [["Cơm tấm", 1], ["Sườn nướng", 1], ["Bì", 1], ["Chả trứng hấp", 1], ["Canh rau", 1]], note: "Chả có trứng",
      },
      {
        slug: "com-tam-combo-l", kind: "combo", size: "L", title: "Combo L cơm tấm đặc biệt + canh khổ qua", original: 72_000, qty: 3, startIn: 90, hours: 3,
        items: [["Cơm tấm", 1], ["Sườn nướng", 1], ["Trứng ốp la", 1], ["Bì", 1], ["Chả trứng hấp", 1], ["Canh khổ qua nhồi thịt", 1], ["Trà đá", 1]], note: "Có trứng",
      },
    ],
  },
  {
    slug: "com-ga-ba-nam",
    owner: "banam",
    name: "Cơm gà Hội An Bà Năm",
    type: "rice",
    address: "Quốc lộ 21A, cạnh cây xăng Hòa Lạc",
    lat: 21.024447,
    lng: 105.520447,
    desc: "Cơm nấu nước luộc gà và nghệ, gà ta xé phay trộn rau răm, hành tây. Gà luộc da vàng giòn, chấm muối tiêu chanh.",
    deals: [
      { slug: "com-ga-xe", kind: "item", title: "Cơm gà xé phay", price: 28_000, original: 40_000, qty: 10, startIn: 0, hours: 3 },
      { slug: "dui-ga-luoc", kind: "item", title: "Đùi gà luộc lá chanh", price: 35_000, original: 50_000, qty: 5, startIn: 60, hours: 2 },
      {
        slug: "com-ga-combo-m", kind: "combo", size: "M", title: "Combo M cơm gà + súp gà nấm", original: 52_000, qty: 6, startIn: 120, hours: 3,
        items: [["Cơm gà xé", 1], ["Súp gà nấm", 1], ["Dưa góp đu đủ", 1]], note: "Súp có trứng",
      },
    ],
  },
  {
    slug: "bep-nha-moc-mien",
    owner: "mien",
    name: "Bếp nhà Mộc Miên",
    type: "rice",
    address: "Gần nhà văn hóa thôn Linh Sơn",
    lat: 21.035356,
    lng: 105.521952,
    desc: "Cơm nhà nấu trong ngày: thịt kho tàu, cá kho tộ, canh cua mồng tơi – vị cơm mẹ nấu cho sinh viên xa nhà.",
    deals: [
      {
        slug: "com-nha-combo-m", kind: "combo", size: "M", title: "Combo M khay cơm nhà", original: 50_000, qty: 7, startIn: -15, hours: 3,
        items: [["Cơm trắng", 1], ["Thịt kho tàu", 1], ["Rau muống xào tỏi", 1], ["Canh cua mồng tơi", 1]], note: "Canh có cua đồng",
      },
      {
        slug: "com-nha-combo-l", kind: "combo", size: "L", title: "Combo L mâm cơm nhà 2 người", original: 72_000, qty: 3, startIn: 150, hours: 3,
        items: [["Cơm trắng", 2], ["Cá kho tộ", 1], ["Đậu phụ sốt cà chua", 1], ["Rau luộc chấm trứng", 1], ["Canh chua", 1]], note: "Có cá, trứng",
      },
      { slug: "thit-kho-tau", kind: "item", title: "Thịt kho tàu trứng (phần lớn)", price: 45_000, original: 65_000, qty: 4, startIn: 45, hours: 2.5, note: "Có trứng" },
    ],
  },
  {
    slug: "com-chay-an-nhien",
    owner: "nhien",
    name: "Cơm chay An Nhiên",
    type: "rice",
    address: "Khu Công nghệ cao Hòa Lạc, gần ĐH FPT",
    lat: 21.008656,
    lng: 105.530633,
    desc: "Cơm chay thanh đạm, không hành tỏi, nấu từ rau củ, nấm và đậu. Có gạo lứt cho người ăn kiêng.",
    deals: [
      { slug: "chay-thap-cam", kind: "item", title: "Cơm chay thập cẩm", price: 28_000, original: 40_000, qty: 9, startIn: 20, hours: 3, note: "Có đậu nành, mè" },
      {
        slug: "chay-combo-s", kind: "combo", size: "S", title: "Combo S nấm kho tiêu + canh rong biển", original: 38_000, qty: 5, startIn: 60, hours: 3,
        items: [["Cơm gạo lứt", 1], ["Nấm kho tiêu", 1], ["Canh rong biển đậu hũ", 1]], note: "Có đậu nành",
      },
      { slug: "dau-hu-non", kind: "item", title: "Đậu hũ non sốt nấm đông cô", price: 25_000, original: 36_000, qty: 6, startIn: -20, hours: 2, note: "Có đậu nành" },
    ],
  },
  {
    slug: "bun-cha-ha-thanh",
    owner: "thanh",
    name: "Bún chả – Cơm phở Hà Thành",
    type: "rice",
    address: "Chợ Hòa Lạc, ki-ốt 12",
    lat: 21.027093,
    lng: 105.518745,
    desc: "Bún chả nướng than hoa, phở bò, cơm rang – món Hà Nội bình dân, nấu nước dùng từ xương ống.",
    deals: [
      { slug: "bun-cha", kind: "item", title: "Bún chả Hà Nội", price: 30_000, original: 45_000, qty: 8, startIn: -45, hours: 2, note: "Nước chấm có tỏi, ớt" },
      { slug: "pho-bo", kind: "item", title: "Phở bò tái nạm", price: 32_000, original: 45_000, qty: 6, startIn: 30, hours: 2.5 },
      { slug: "com-rang-dua-bo", kind: "item", title: "Cơm rang dưa bò", price: 30_000, original: 42_000, qty: 5, startIn: 90, hours: 3, note: "Có trứng" },
    ],
  },
  {
    slug: "com-nieu-dong-que",
    owner: "dong",
    name: "Cơm niêu Đồng Quê",
    type: "rice",
    address: "Quốc lộ 21A, cạnh trạm xăng Thạch Hòa, gần nút giao Đại lộ Thăng Long",
    lat: 20.9858,
    lng: 105.526463,
    desc: "Cơm niêu đập cháy giòn, cá kho tộ, gà ủ muối hoa tiêu – món quê nấu bằng niêu đất.",
    deals: [
      {
        slug: "com-nieu-combo-l", kind: "combo", size: "L", title: "Combo L cơm niêu cá kho", original: 70_000, qty: 4, startIn: 60, hours: 3,
        items: [["Cơm niêu", 1], ["Cá kho tộ", 1], ["Canh cải nấu tôm", 1], ["Cà pháo muối", 1]], note: "Có cá, tôm",
      },
      { slug: "ga-u-muoi", kind: "item", title: "Gà ủ muối hoa tiêu (nửa con)", price: 89_000, original: 130_000, qty: 3, startIn: 120, hours: 3 },
      {
        slug: "com-nieu-combo-m", kind: "combo", size: "M", title: "Combo M cơm niêu gà rang gừng", original: 55_000, qty: 5, startIn: 180, hours: 3,
        items: [["Cơm niêu", 1], ["Gà rang gừng", 1], ["Rau muống xào", 1]],
      },
    ],
  },
  {
    slug: "banh-mi-hoa-lac",
    owner: "hoa",
    name: "Tiệm bánh mì Hòa Lạc",
    type: "bakery",
    address: "Dãy trọ thôn 3 Thạch Hòa, gần nhà văn hóa thôn",
    lat: 21.009218,
    lng: 105.517564,
    desc: "Bánh mì Việt nướng lò củi, vỏ giòn ruột xốp: pate gan nhà làm, thịt nguội, xíu mại; bánh mì que Hải Phòng.",
    deals: [
      { slug: "banh-mi-pate", kind: "item", title: "Bánh mì pate thịt nguội", price: 15_000, original: 22_000, qty: 12, startIn: 0, hours: 4, note: "Có gluten, trứng (bơ trứng)" },
      { slug: "banh-mi-que", kind: "combo", size: "S", title: "Combo S 5 bánh mì que pate", original: 35_000, qty: 6, startIn: 30, hours: 4, items: [["Bánh mì que pate", 5], ["Tương ớt", 1]], note: "Có gluten" },
      { slug: "banh-mi-xiu-mai", kind: "item", title: "Bánh mì xíu mại", price: 18_000, original: 25_000, qty: 7, startIn: 120, hours: 3, note: "Có gluten" },
    ],
  },
  {
    slug: "lo-banh-may",
    owner: "may",
    name: "Lò bánh Mây",
    type: "bakery",
    address: "Khu Công nghệ cao Hòa Lạc",
    lat: 21.007518,
    lng: 105.541576,
    desc: "Bánh Âu nướng mỗi ngày: croissant bơ Pháp, bánh mì hoa cúc, tart trứng, su kem. Cuối ngày gom vào túi bánh giá tốt.",
    deals: [
      { slug: "croissant", kind: "item", title: "Croissant bơ Pháp", price: 18_000, original: 28_000, qty: 10, startIn: 15, hours: 4, note: "Có bơ, sữa, gluten" },
      {
        slug: "banh-may-combo-s", kind: "combo", size: "S", title: "Combo S túi bánh Mây", original: 40_000, qty: 5, startIn: 120, hours: 3,
        items: [["Tart trứng", 2], ["Bánh mì hoa cúc (lát)", 2], ["Bánh su kem", 2]], note: "Có trứng, sữa, gluten",
      },
      {
        slug: "banh-may-combo-l", kind: "combo", size: "L", title: "Combo L hộp bánh Mây", original: 75_000, qty: 2, startIn: 180, hours: 3,
        items: [["Bánh mì hoa cúc (ổ nhỏ)", 1], ["Croissant", 1], ["Tart trứng", 2], ["Bánh su kem", 3]], note: "Có trứng, sữa, gluten",
      },
    ],
  },
  {
    slug: "banh-ngot-tuoi-tho",
    owner: "tho",
    name: "Bánh ngọt Tuổi Thơ",
    type: "bakery",
    address: "Chợ Hòa Lạc, dãy hàng khô phía ngã ba Sơn Tây",
    lat: 21.027905,
    lng: 105.518548,
    desc: "Bông lan trứng muối, bánh flan, bánh bò nướng lá dứa – vị bánh tuổi thơ, làm tay mỗi sáng.",
    deals: [
      { slug: "bong-lan-trung-muoi", kind: "item", title: "Bông lan trứng muối (hộp 4 miếng)", price: 39_000, original: 55_000, qty: 6, startIn: 60, hours: 4, note: "Có trứng, sữa, gluten" },
      { slug: "flan-combo-s", kind: "combo", size: "S", title: "Combo S 4 hũ bánh flan caramel", original: 32_000, qty: 8, startIn: 30, hours: 3, items: [["Bánh flan caramel", 4]], note: "Có trứng, sữa" },
      { slug: "banh-bo-nuong", kind: "item", title: "Bánh bò nướng lá dứa (nửa khay)", price: 30_000, original: 45_000, qty: 4, startIn: 90, hours: 3, note: "Có trứng, nước cốt dừa" },
    ],
  },
  {
    slug: "ca-phe-doi-thong",
    owner: "thong",
    name: "Cà phê Đồi Thông",
    type: "cafe",
    address: "Gần bưu điện Tân Xã",
    lat: 21.021841,
    lng: 105.550444,
    desc: "Cà phê muối, bạc xỉu, cà phê cốt dừa và bánh ngọt nhà làm. Quán vườn nhiều cây thông, cuối ngày bán đồ uống pha sẵn giá tốt.",
    deals: [
      { slug: "ca-phe-muoi", kind: "item", title: "Cà phê muối size L", price: 18_000, original: 25_000, qty: 12, startIn: -30, hours: 5, note: "Có sữa" },
      { slug: "bac-xiu-tiramisu", kind: "combo", size: "M", title: "Combo M bạc xỉu + tiramisu", original: 52_000, qty: 4, startIn: 30, hours: 4, items: [["Bạc xỉu", 1], ["Bánh tiramisu", 1]], note: "Có sữa, trứng, cà phê" },
      { slug: "ca-phe-cot-dua", kind: "item", title: "Cà phê cốt dừa", price: 22_000, original: 32_000, qty: 8, startIn: 60, hours: 4, note: "Có nước cốt dừa, sữa" },
    ],
  },
  {
    slug: "tra-sua-may-mo",
    owner: "may",
    name: "Trà sữa Mây Mơ",
    type: "cafe",
    address: "Cạnh ký túc xá ĐH FPT",
    lat: 21.012899,
    lng: 105.525563,
    desc: "Trà sữa trân châu đường đen nấu mỗi ngày, trà trái cây tươi. Cùng chủ với Lò bánh Mây.",
    deals: [
      { slug: "tra-sua-duong-den", kind: "item", title: "Trà sữa trân châu đường đen", price: 22_000, original: 32_000, qty: 15, startIn: 0, hours: 5, note: "Có sữa" },
      { slug: "tra-dao-cam-sa", kind: "item", title: "Trà đào cam sả", price: 20_000, original: 30_000, qty: 10, startIn: 45, hours: 4 },
      { slug: "matcha-combo-m", kind: "combo", size: "M", title: "Combo M 2 ly trà sữa matcha", original: 56_000, qty: 5, startIn: 120, hours: 3, items: [["Trà sữa matcha trân châu trắng", 2]], note: "Có sữa" },
    ],
  },
  {
    slug: "sinh-to-be-na",
    owner: "na",
    name: "Sinh tố & Chè Bé Na",
    type: "cafe",
    address: "Gần ĐHQGHN cơ sở Hòa Lạc",
    lat: 20.990962,
    lng: 105.517891,
    desc: "Sinh tố bơ sáp, hoa quả dầm sữa chua, chè thập cẩm – mát lạnh cho buổi chiều Hòa Lạc nắng gió.",
    deals: [
      { slug: "sinh-to-bo", kind: "item", title: "Sinh tố bơ sáp", price: 22_000, original: 30_000, qty: 8, startIn: 15, hours: 4, note: "Có sữa đặc" },
      { slug: "hoa-qua-dam", kind: "item", title: "Hoa quả dầm sữa chua", price: 20_000, original: 28_000, qty: 9, startIn: -10, hours: 3, note: "Có sữa chua, sữa đặc" },
      { slug: "che-combo-s", kind: "combo", size: "S", title: "Combo S 2 ly chè thập cẩm", original: 36_000, qty: 6, startIn: 90, hours: 3, items: [["Chè thập cẩm", 2]], note: "Có nước cốt dừa, đậu phộng" },
    ],
  },
  {
    slug: "xoi-banh-cuon-lien-quan",
    owner: "moi",
    name: "Xôi – Bánh cuốn Liên Quan",
    type: "rice",
    address: "Cạnh chợ Săn, Liên Quan",
    lat: 21.060667,
    lng: 105.575908,
    desc: "Quán mới đăng ký, đang chờ admin duyệt (để thử luồng duyệt quán).",
    status: "pending",
    deals: [],
  },
];
