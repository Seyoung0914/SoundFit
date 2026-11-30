import { toWorld } from './audience.js';
import { speakerBeamwidth, speakerReferenceSPL } from './device-profiles.js';
export function calculateSPL(points, speakers) {
  return points.map(point => {
    const p = toWorld(point);
    let energy = 0;
    for (const s of speakers) {
      const sourceSPL=speakerReferenceSPL(s);
      if(sourceSPL===null||s.enabled===false)continue;
      const dx = p.x - s.x, dy = p.y - s.y, dz = p.z - s.z;
      const r = Math.max(1, Math.hypot(dx, dy, dz));
      const bearing = Math.atan2(dy, dx) * 180 / Math.PI;
      let delta = ((bearing - s.direction + 540) % 360) - 180;
      // Approximate off-axis attenuation from nominal beamwidth; this is not
      // a measured polar response for the venue's installed revision.
      const halfBeam=Math.max(1,speakerBeamwidth(s)/2),off=Math.abs(delta);
      const normalized=off/halfBeam;
      const transition=Math.max(0,Math.min(1,(normalized-1)/0.35));
      const smooth=transition*transition*(3-2*transition);
      const offAxis=-3*Math.pow(Math.min(1,normalized),2)-9*smooth;
      const level = sourceSPL - 20 * Math.log10(r) + offAxis;
      energy += (10 ** (level / 10)) * Math.max(1,Number(s.quantity)||1);
    }
    return { ...point, spl: energy > 0 ? 10 * Math.log10(energy) : 0 };
  });
}
