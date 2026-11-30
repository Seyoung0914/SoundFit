// Sample points traced approximately from the published seating plan (not survey coordinates).
function grid(x1, x2, y1, y2, cols, rows, floor, zone) {
  const pts = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const jitter = ((r % 2) ? 2 : -2);
    pts.push({ px: x1 + (x2 - x1) * (c + 0.5) / cols + jitter, py: y1 + (y2 - y1) * (r + 0.5) / rows, floor, zone, id: `${floor}-${zone}-${r}-${c}` });
  }
  return pts;
}
export const audiencePoints = [
  ...grid(210,292,198,282,7,9,1,'A'), ...grid(302,423,185,234,12,6,1,'B'), ...grid(438,520,198,282,7,9,1,'C'),
  ...grid(211,297,296,356,9,7,1,'A'), ...grid(301,431,296,356,14,7,1,'B'), ...grid(436,520,296,356,9,7,1,'C'),
  ...grid(211,295,465,520,9,7,2,'D'), ...grid(302,425,449,520,13,8,2,'E'), ...grid(436,520,465,520,9,7,2,'F')
];
export function toWorld(point) {
  // The plan sample areas are linearly mapped to the seating geometry bounds
  // in WooriArtHall.glb. The model has no authored seat IDs, so this remains
  // an approximate plan-to-model registration.
  const x = ((point.px - 210) / 310) * 24.6 - 12.3;
  const y = point.floor === 1 ? ((356 - point.py) / 171) * 26 : ((520 - point.py) / 71) * 26;
  // Seat markers sit just above the lower-tier chair backs or upper-tier chairs.
  const z = point.floor === 1 ? 3.4 : 10.2;
  return { x, y, z };
}
export function toPlan(world, floor) {
  return { x: 365 + world.x * (310 / 24.6), y: floor === 1 ? 356 - world.y * (171 / 26) : 520 - world.y * (71 / 26) };
}
