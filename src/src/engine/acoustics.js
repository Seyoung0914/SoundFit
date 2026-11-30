import { toWorld } from './audience.js';
export function calculateSPL(points, speakers) {
  return points.map(point => {
    const p = toWorld(point);
    let energy = 0;
    for (const s of speakers) {
      const dx = p.x - s.x, dy = p.y - s.y, dz = p.z - s.z;
      const r = Math.max(1, Math.hypot(dx, dy, dz));
      const bearing = Math.atan2(dy, dx) * 180 / Math.PI;
      let delta = ((bearing - s.direction + 540) % 360) - 180;
      // Generic, explicitly approximate off-axis rolloff; this is not a device polar plot.
      const offAxis = Math.abs(delta) > 100 ? -12 : -4 * Math.pow(Math.abs(delta) / 100, 1.5);
      const level = s.spl - 20 * Math.log10(r) + offAxis;
      energy += 10 ** (level / 10);
    }
    return { ...point, spl: energy > 0 ? 10 * Math.log10(energy) : 0 };
  });
}
