import {calculateSPL} from './acoustics.js';
import {summarize} from './statistics.js';

function score(rows,minTarget,maxTarget){
  const summary=summarize(rows,minTarget,maxTarget),mid=(minTarget+maxTarget)/2;
  return summary.coverage-summary.deviation*1.2-Math.abs(summary.average-mid)*0.15;
}

export function recommendSpeakerPosition(points,speakers,speakerId,minTarget,maxTarget){
  const current=speakers.find(s=>s.id===speakerId);if(!current||!points.length)return null;
  let best=null;
  const evaluate=(x,y,direction)=>{
    const candidate={...current,x,y,direction};
    const rows=calculateSPL(points,speakers.map(s=>s.id===speakerId?candidate:s));
    const summary=summarize(rows,minTarget,maxTarget),value=score(rows,minTarget,maxTarget);
    if(!best||value>best.score)best={speakerId,x,y,direction,score:value,metrics:summary};
  };
  for(let x=-12;x<=12;x+=3)for(let y=0;y<=27;y+=3)for(let direction=-180;direction<180;direction+=45)evaluate(x,y,direction);
  const coarse=best;
  for(let x=Math.max(-13,coarse.x-2);x<=Math.min(13,coarse.x+2)+0.001;x+=0.5)
    for(let y=Math.max(0,coarse.y-2);y<=Math.min(30,coarse.y+2)+0.001;y+=0.5)
      for(let direction=coarse.direction-30;direction<=coarse.direction+30;direction+=15)evaluate(x,y,((direction+540)%360)-180);
  return best;
}
