export function summarize(rows, minTarget, maxTarget) {
  if (!rows.length) return { average: 0, deviation: 0, min: 0, max: 0, coverage: 0 };
  const vals = rows.map(r => r.spl), average = vals.reduce((a,b)=>a+b,0) / vals.length;
  const deviation = Math.sqrt(vals.reduce((s,v)=>s+(v-average)**2,0) / vals.length);
  const coverage = vals.filter(v=>v>=minTarget && v<=maxTarget).length / vals.length * 100;
  return { average, deviation, min: Math.min(...vals), max: Math.max(...vals), coverage };
}
export function scenarioScore(summary) { return summary.coverage - summary.deviation * 1.35; }
