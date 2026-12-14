export const SURABAYA_KECAMATAN: string[] = [
  'Asemrowo',
  'Benowo',
  'Bubutan',
  'Bulak',
  'Dukuh Pakis',
  'Gayungan',
  'Genteng',
  'Gubeng',
  'Gunung Anyar',
  'Jambangan',
  'Karang Pilang',
  'Kenjeran',
  'Krembangan',
  'Lakarsantri',
  'Mulyorejo',
  'Pabean Cantian',
  'Pakal',
  'Rungkut',
  'Sambikerep',
  'Sawahan',
  'Semampir',
  'Simokerto',
  'Sukolilo',
  'Sukomanunggal',
  'Tambaksari',
  'Tandes',
  'Tegalsari',
  'Tenggilis Mejoyo',
  'Wiyung',
  'Wonocolo',
  'Wonokromo',
];

// Poligon GeoJSON batas Kota Surabaya yang disederhanakan [longitude, latitude]
export const SURABAYA_GEOJSON = {
  type: 'Feature' as const,
  properties: { name: 'Kota Surabaya' },
  geometry: {
    type: 'Polygon' as const,
    coordinates: [
      [
        [112.592, -7.236], // Pakal / Benowo Barat
        [112.635, -7.198], // Romokalisari / Teluk Lamong
        [112.712, -7.185], // Tanjung Perak / Krembangan Utara
        [112.768, -7.196], // Suramadu / Kenjeran Utara
        [112.812, -7.224], // Pantai Kenjeran / Bulak
        [112.838, -7.268], // Mulyorejo Timur / Pakuwon City
        [112.846, -7.316], // Keputih / Wonorejo Tambak
        [112.836, -7.348], // Gunung Anyar Tambak (perbatasan Sidoarjo)
        [112.785, -7.349], // Rungkut Selatan / Gunung Anyar
        [112.738, -7.348], // Kutisari / Gayungan Selatan
        [112.694, -7.350], // Pagesangan / Karang Pilang
        [112.642, -7.344], // Driyorejo-Lakarsantri perbatasan
        [112.596, -7.326], // Lakarsantri Barat
        [112.588, -7.282], // Sambikerep / Benowo Selatan
        [112.592, -7.236],
      ],
    ],
  },
};

export const SURABAYA_BBOX = {
  minLat: -7.35,
  maxLat: -7.18,
  minLng: 112.59,
  maxLng: 112.85,
};

export function pointInPolygon(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isInsideSurabaya(lat: number, lng: number): boolean {
  const ring = SURABAYA_GEOJSON.geometry.coordinates[0];
  if (ring && ring.length >= 3) {
    return pointInPolygon(lng, lat, ring);
  }
  return (
    lat >= SURABAYA_BBOX.minLat &&
    lat <= SURABAYA_BBOX.maxLat &&
    lng >= SURABAYA_BBOX.minLng &&
    lng <= SURABAYA_BBOX.maxLng
  );
}
