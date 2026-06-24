// projection.js — equirectangular projection + GeoJSON→SVG path math (pure).
// project(lon,lat) => [lon+180, 90-lat]; SVG viewBox is "0 0 360 180".
export const project = (lon, lat) => [lon + 180, 90 - lat];

export function ringToPath(ring) {
  let d = '';
  for (let i = 0; i < ring.length; i++) { const [x, y] = project(ring[i][0], ring[i][1]); d += (i ? 'L' : 'M') + x.toFixed(2) + ',' + y.toFixed(2); }
  return d + 'Z';
}
export function geomToPath(g) {
  let d = '';
  if (g.type === 'Polygon') { for (const r of g.coordinates) d += ringToPath(r); }
  else if (g.type === 'MultiPolygon') { for (const p of g.coordinates) for (const r of p) d += ringToPath(r); }
  return d;
}
