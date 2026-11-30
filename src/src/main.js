import { audiencePoints, toPlan, toWorld } from './engine/audience.js';
import { calculateSPL } from './engine/acoustics.js';
import { summarize, scenarioScore } from './engine/statistics.js';
import { attachGLB } from './engine/glb-viewer.js';

const $ = id => document.getElementById(id);
const floorSelect=$('floor'), canvas=$('heatCanvas'), ctx=canvas.getContext('2d'), stage=$('planView'), pins=$('speakerPins');
const colors=['#55d8c3','#52c7dc','#7bd57b','#ead052','#f3a14d','#ef6a55'];
let speakers=[{id:1,x:-7,y:23,z:6,spl:105,direction:0},{id:2,x:7,y:23,z:6,spl:105,direction:180}], selected=1, floor=1, showHeat=true, view='model', interiorMode=true, scenarios=JSON.parse(localStorage.getItem('soundfit-scenarios')||'[]'), model=null, modelStarted=false, calc=[], stats={};
function mapFit(){const r=stage.getBoundingClientRect(),scale=Math.min(r.width/721,r.height/645);return {scale,ox:(r.width-721*scale)/2,oy:(r.height-645*scale)/2,width:r.width,height:r.height};}
function mapPoint(point){const f=mapFit();return {x:f.ox+point.px*f.scale,y:f.oy+point.py*f.scale};}
function colorFor(level,min,max){if(level<min-12)return colors[1];if(level<min)return colors[0];if(level<=max)return level<min+(max-min)*.5?colors[2]:colors[3];if(level<max+12)return colors[4];return colors[5];}
function currentPoints(){return audiencePoints.filter(p=>p.floor===floor);}
function readTargets(){return [Number($('targetMin').value)||75,Number($('targetMax').value)||95];}
function sync3D(){if(!model)return;const [min,max]=readTargets();model.setSpeakers(speakers,selected);model.setHeatmap(calc,min,max,showHeat);model.setFloor(floor);model.setCeiling($('showCeiling').checked);}
function calculate(){const pts=currentPoints();calc=calculateSPL(pts,speakers);const [min,max]=readTargets();stats=summarize(calc,min,max);renderMetrics();renderHeat();renderInsight();sync3D();}
function renderMetrics(){ $('avgMetric').innerHTML=`${stats.average.toFixed(1)} <small>dB</small>`;$('variationMetric').innerHTML=`${stats.deviation.toFixed(1)} <small>dB</small>`;$('coverageMetric').innerHTML=`${stats.coverage.toFixed(0)}<small>%</small>`;$('pointsMetric').innerHTML=`${calc.length} <small>석</small>`; }
function drawHeatLayer(target,container){
  const rect=container.getBoundingClientRect(),scale=Math.min(rect.width/721,rect.height/645),ox=(rect.width-721*scale)/2,oy=(rect.height-645*scale)/2,dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));
  target.width=w;target.height=h;const layer=target.getContext('2d');layer.setTransform(dpr,0,0,dpr,0,0);layer.clearRect(0,0,rect.width,rect.height);if(!showHeat||!scale)return;
  const [min,max]=readTargets();for(const p of calc){const sample=toPlan(p,floor),x=ox+sample.x*scale,y=oy+sample.y*scale,radius=Math.max(2.4,5*scale);layer.beginPath();layer.arc(x,y,radius,0,Math.PI*2);layer.fillStyle=colorFor(p.spl,min,max);layer.globalAlpha=.74;layer.fill();layer.globalAlpha=1;layer.strokeStyle='rgba(11,20,30,.46)';layer.lineWidth=.5;layer.stroke();}
}
function renderHeat(){const fit=mapFit();$('scaleIndicatorBar').style.width=`${95*fit.scale}px`;drawHeatLayer(canvas,stage);drawHeatLayer($('miniHeatCanvas'),$('miniMap'));$('previewFloor').textContent=`${floor}F`;}
function renderPins(){pins.innerHTML='';const mf=mapFit();for(const s of speakers){const pos=toPlan(s,floor),p=document.createElement('button');p.type='button';p.className=`speaker-pin ${s.id===selected?'selected':''}`;p.textContent=`${s.id}`;p.title=`S${s.id} · ${s.x.toFixed(1)} m, ${s.y.toFixed(1)} m`;const q=mapPoint({px:pos.x,py:pos.y});p.style.left=`${q.x}px`;p.style.top=`${q.y}px`;p.addEventListener('click',()=>{selected=s.id;renderAll();});p.addEventListener('pointerdown',e=>{e.preventDefault();selected=s.id;p.classList.add('dragging');p.setPointerCapture(e.pointerId);const move=ev=>{const rect=stage.getBoundingClientRect(),fit=mapFit(),px=(ev.clientX-rect.left-fit.ox)/fit.scale,py=(ev.clientY-rect.top-fit.oy)/fit.scale;const world=floor===2?{x:(px-365)*(24.6/310),y:(520-py)*(26/71)}:{x:(px-365)*(24.6/310),y:(356-py)*(26/171)};s.x=Math.max(-16,Math.min(16,world.x));s.y=Math.max(0,Math.min(30,world.y));syncControls();calculate();const current=mapPoint(toPlan(s,floor));p.style.left=`${current.x}px`;p.style.top=`${current.y}px`;};const done=()=>{p.removeEventListener('pointermove',move);p.removeEventListener('pointerup',done);p.removeEventListener('pointercancel',done);};p.addEventListener('pointermove',move);p.addEventListener('pointerup',done);p.addEventListener('pointercancel',done);});pins.append(p);}}
function renderSpeakerList(){const list=$('speakerList');list.innerHTML='';for(const s of speakers){const b=document.createElement('button');b.className=`speaker-pill ${s.id===selected?'active':''}`;b.innerHTML=`<i></i> Speaker ${String(s.id).padStart(2,'0')}`;b.onclick=()=>{selected=s.id;renderAll();};list.append(b);}const active=speakers.find(s=>s.id===selected);if(!active)return;const idx=speakers.indexOf(active)+1;$('selectedTitle').textContent=`Speaker ${String(active.id).padStart(2,'0')}`;$('selectedSub').textContent=idx<=2?'가상 메인':'가상 추가';$('xValue').textContent=`${active.x.toFixed(1)} m`;$('yValue').textContent=`${active.y.toFixed(1)} m`;$('zValue').textContent=`${active.z.toFixed(1)} m`;$('splValue').textContent=`${active.spl} dB`;$('directionValue').textContent=`${active.direction}°`;
  [['speakerX','x'],['speakerY','y'],['speakerZ','z'],['speakerSPL','spl'],['speakerDirection','direction']].forEach(([id,key])=>$(id).value=active[key]);$('removeSpeaker').disabled=speakers.length<=1;}
function renderScenarios(){const root=$('scenarioList');root.innerHTML='';if(!scenarios.length){root.innerHTML='<div class="scenario-empty">현재 배치를 저장해 A/B 시나리오를 비교하세요.</div>';return;}scenarios.forEach((sc,i)=>{const card=document.createElement('article');card.className='scenario-card';card.innerHTML=`<strong>${sc.name}</strong><small>${sc.speakers.length}대 · 평균 ${sc.metrics.average.toFixed(1)} dB · 편차 ${sc.metrics.deviation.toFixed(1)} dB</small><div class="scenario-meta"><span>커버리지 ${sc.metrics.coverage.toFixed(0)}%</span><span>${i?'B':'A'}</span></div><button>이 배치 불러오기</button>`;card.querySelector('button').onclick=()=>{speakers=structuredClone(sc.speakers);selected=speakers[0]?.id||1;floor=sc.floor;floorSelect.value=String(floor);renderAll();};root.append(card);});}
function renderInsight(){const weak=calc.filter(p=>p.spl<Number($('targetMin').value));const high=calc.filter(p=>p.spl>Number($('targetMax').value));let msg=`현재 ${floor}층 ${calc.length}개 표본 중 목표 범위를 만족하는 비율은 ${stats.coverage.toFixed(0)}%이며, 음압 편차는 ${stats.deviation.toFixed(1)} dB입니다.`;if(weak.length>high.length)msg+=` 낮은 음압 표본이 ${weak.length}개입니다. 해당 구역 방향으로 메인 스피커를 조정해 비교해 보세요.`;else if(high.length)msg+=` 상한을 넘는 표본이 ${high.length}개입니다. 출력을 낮추거나 스피커 방향을 조정해 보세요.`;else msg+=' 설정한 목표 범위 안에서 비교적 넓은 좌석을 커버하고 있습니다.';$('insightText').textContent=msg;}
function syncControls(){renderSpeakerList();renderPins();}
function renderAll(){renderSpeakerList();renderPins();calculate();renderScenarios();}
function bindRange(id,key){$(id).addEventListener('input',()=>{const s=speakers.find(v=>v.id===selected);if(!s)return;s[key]=Number($(id).value);renderSpeakerList();renderPins();calculate();});}
[['speakerX','x'],['speakerY','y'],['speakerZ','z'],['speakerSPL','spl'],['speakerDirection','direction']].forEach(([id,key])=>bindRange(id,key));
$('addSpeaker').onclick=()=>{if(speakers.length>=4)return;const id=Math.max(...speakers.map(s=>s.id))+1;speakers.push({id,x:(id%2? -1:1)*10,y:21,z:6,spl:100,direction:id%2?0:180});selected=id;renderAll();};
$('removeSpeaker').onclick=()=>{if(speakers.length<=1)return;speakers=speakers.filter(s=>s.id!==selected);selected=speakers[0].id;renderAll();};
$('targetMin').oninput=$('targetMax').oninput=calculate;
floorSelect.onchange=()=>{floor=Number(floorSelect.value);calculate();renderPins();};
$('showCeiling').onchange=e=>model?.setCeiling(e.target.checked);
$('heatToggle').onchange=e=>{showHeat=e.target.checked;renderHeat();sync3D();};
$('saveScenario').onclick=()=>{const name=scenarios.length===0?'시나리오 A':scenarios.length===1?'시나리오 B':`시나리오 ${String.fromCharCode(65+scenarios.length)}`;scenarios=[...scenarios,{name,speakers:structuredClone(speakers),floor,metrics:{...stats},score:scenarioScore(stats),createdAt:new Date().toISOString()}].slice(-4);localStorage.setItem('soundfit-scenarios',JSON.stringify(scenarios));renderScenarios();};
$('clearScenarios').onclick=()=>{scenarios=[];localStorage.removeItem('soundfit-scenarios');renderScenarios();};
$('downloadJson').onclick=()=>{const payload={venue:'우리금융아트홀',model:'WooriArtHall.glb',floor,speakers,targets:{min:Number($('targetMin').value),max:Number($('targetMax').value)},metrics:stats,points:calc.map(p=>({id:p.id,zone:p.zone,x:toWorld(p).x,y:toWorld(p).y,spl:Number(p.spl.toFixed(2))})),scenarios,limitations:['seat-plan points are approximate tracings','plan-to-model alignment and coordinate scale are not calibrated','free-field direct sound only; no reflections, frequency response, or phase interference']};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));a.download='soundfit-analysis.json';a.click();URL.revokeObjectURL(a.href);};
$('dataInfo').onclick=()=>$('dataDialog').showModal();
$('downloadModel').onclick=()=>{const a=document.createElement('a');a.href='/public/models/woori_glb/WooriArtHall.glb';a.download='WooriArtHall.glb';a.click();};
$('structureToggle').onclick=()=>{interiorMode=!interiorMode;model?.setInterior(interiorMode);$('structureToggle').textContent=interiorMode?'전체 모델 보기':'객석 집중 보기';};
function loadModel(){
  if(modelStarted)return;
  modelStarted=true;
  $('modelLoading').classList.add('show');
  attachGLB($('modelCanvas'),'/public/models/woori_glb/WooriArtHall.glb',msg=>{
    const loading=$('modelLoading');
    if(msg.startsWith('GLB 로드 완료')){
      loading.classList.remove('show');
      $('modelControls').firstElementChild.textContent=msg;
    }else{
      loading.querySelector('b').textContent=msg;
    }
  },(items,id)=>{speakers=items;selected=id;renderSpeakerList();renderPins();calculate();}).then(instance=>{model=instance;model.setInterior(interiorMode);sync3D();}).catch(err=>{
    $('modelLoading').querySelector('.spinner').style.display='none';
    $('modelLoading').querySelector('b').textContent='모델을 표시하지 못했습니다.';
    $('modelLoading').querySelector('small').textContent=err.message;
  });
}
function setView(next){
  view=next;
  document.querySelectorAll('.view-tab').forEach(button=>button.classList.toggle('active',button.dataset.view===next));
  $('planView').style.display=next==='plan'?'flex':'none';
  $('modelCanvas').style.display=next==='model'?'block':'none';
  $('modelControls').style.display=next==='model'?'flex':'none';
  if(next==='model')loadModel();
  renderHeat();renderPins();
}
document.querySelectorAll('.view-tab').forEach(button=>button.addEventListener('click',()=>setView(button.dataset.view)));
$('resetView').onclick=()=>{if(view==='model'){model?.reset();}else{renderHeat();renderPins();}};
$('zoomIn').onclick=()=>model?.zoomBy(0.78);
$('zoomOut').onclick=()=>model?.zoomBy(1.28);
window.addEventListener('resize',()=>{renderHeat();renderPins();});
renderAll();
setView('model');
