// Nguồn bản đồ cho trang /ban-do (BR-37, SPEC mục 19) – dùng chung cho server và trình duyệt.
// Có Map Key của Goong ⇒ vẽ bằng Goong. Chưa có ⇒ OpenFreeMap (dữ liệu OpenStreetMap, miễn phí, không cần key hay đăng ký).

export const OPENFREEMAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
/** TileJSON nguồn vector của OpenFreeMap – tải lỗi thì bản đồ không vẽ được. */
export const OPENFREEMAP_SOURCE = "https://tiles.openfreemap.org/planet";

export type MapSource = { provider: "goong"; styleUrl: string; key: string } | { provider: "openfreemap"; styleUrl: string };

export function mapSource(goongKey: string | null | undefined): MapSource {
  const key = (goongKey ?? "").trim();
  if (key) return { provider: "goong", key, styleUrl: `https://tiles.goong.io/assets/goong_map_web.json?api_key=${encodeURIComponent(key)}` };
  return { provider: "openfreemap", styleUrl: OPENFREEMAP_STYLE };
}

/** Nhãn địa danh: tên tiếng Việt, rồi tên địa phương, cuối cùng mới tới tên tiếng Anh. */
export const LOCAL_NAME = ["coalesce", ["get", "name:vi"], ["get", "name"], ["get", "name_en"]];

export type StyleJson = { layers: { id: string; layout?: Record<string, unknown> }[]; [k: string]: unknown };

/** Style OpenFreeMap mặc định lấy `name_en` trước ("Hoa Lac Hi-Tech Park") ⇒ đổi các nhãn tên sang LOCAL_NAME; nhãn khác (số hiệu đường) giữ nguyên. */
export function preferLocalNames(style: StyleJson): StyleJson {
  return {
    ...style,
    layers: style.layers.map((l) => {
      const tf = l.layout?.["text-field"];
      return tf !== undefined && JSON.stringify(tf).includes('"name') ? { ...l, layout: { ...l.layout, "text-field": LOCAL_NAME } } : l;
    }),
  };
}
