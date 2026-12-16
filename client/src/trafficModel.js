export const interval = 15000;
export const conditions = [
  { label: 'Вільно', color: '#198259', secondsPerKm: 0 },
  { label: 'Уповільнено', color: '#d0800b', secondsPerKm: 60 },
  { label: 'Затор', color: '#c6403e', secondsPerKm: 180 },
];

// Adjacent intervals share part of the same wave, so congestion builds and eases.
export function conditionAt(tick, road, cityPhase) {
  const phase = tick % 3600;
  const wave = Math.sin(phase * Math.PI / 5 + road * 1.9 + cityPhase)
    + 0.45 * Math.sin(phase * Math.PI / 9 + road + cityPhase);
  return conditions[wave < -0.35 ? 0 : wave > 0.55 ? 2 : 1];
}

// Measure the part of a route travelling along a modelled road, in either direction.
// Sample only near the city and ignore streets that merely cross the route.
export function roadDistances(route, roads, center) {
  const metersX = 111320 * Math.cos(center[0] * Math.PI / 180);
  const project = ([lat, lng]) => [(lng - center[1]) * metersX, (lat - center[0]) * 111320];
  const edges = [];
  let xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity;
  roads.forEach((road, index) => {
    const points = road.map(project);
    points.forEach(([x, y], i) => {
      xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
      ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
      if (!i) return;
      const [ax, ay] = points[i - 1];
      const dx = x - ax, dy = y - ay, length = Math.hypot(dx, dy);
      if (length) edges.push({ index, ax, ay, ux: dx / length, uy: dy / length, length });
    });
  });
  const distances = roads.map(() => 0);
  const points = route.map(project);
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    if (Math.min(ax, bx) > xmax + 16 || Math.max(ax, bx) < xmin - 16 ||
        Math.min(ay, by) > ymax + 16 || Math.max(ay, by) < ymin - 16) continue;
    const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy);
    const samples = Math.ceil(length / 24);
    for (let j = 0; j < samples; j++) {
      const t = (j + 0.5) / samples, x = ax + dx * t, y = ay + dy * t;
      let closest = 16, index = -1;
      for (const edge of edges) {
        if (Math.abs(dx * edge.ux + dy * edge.uy) < length * 0.85) continue;
        const rx = x - edge.ax, ry = y - edge.ay;
        const along = Math.max(0, Math.min(edge.length, rx * edge.ux + ry * edge.uy));
        const distance = Math.hypot(rx - along * edge.ux, ry - along * edge.uy);
        if (distance < closest) { closest = distance; index = edge.index; }
      }
      if (index >= 0) distances[index] += length / samples;
    }
  }
  return distances;
}

