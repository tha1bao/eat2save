// Khoảng cách giữa hai tọa độ (dùng chung cho server và trình duyệt).

export type LatLng = { lat: number; lng: number };

/** Khoảng cách theo đường chim bay (công thức haversine), đơn vị km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}

/** "350 m" dưới 1 km (làm tròn 10 m), "1,2 km" từ 1 km trở lên. */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  return `${km.toFixed(1).replace(".", ",")} km`;
}
