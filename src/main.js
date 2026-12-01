import { audiencePoints, toPlan, toWorld } from './engine/audience.js';
import { calculateSPL } from './engine/acoustics.js';
import { summarize, scenarioScore } from './engine/statistics.js';
import { attachGLB } from './engine/glb-viewer.js';
import { loadVenueAssetRegistry, getVenueAssets } from './engine/public-datasets.js';
import { speakerReferenceSPL } from './engine/device-profiles.js';

const dataManifest = await fetch('/public/data/source/data_manifest.json').then(r=>r.ok?r.json():null).catch(()=>null);
const modelAssetUrl = 'https://q3llu4k4obqiqlyd.public.blob.vercel-storage.com/WooriArtHall.glb';
const publicVenueRows = await loadVenueAssetRegistry().catch(err=>{console.error(err);return [];});
const selectedVenueAssets = getVenueAssets(publicVenueRows,'우리금융아트홀');
if(dataManifest?.contestDataset) dataManifest.contestDataset.records=publicVenueRows;
const venueDisplayNames={'SK핸드볼경기장':'티켓링크 라이브 아레나 (SK핸드볼경기장)','88잔디마당':'88잔디마당','수변무대':'수변무대'};
const venueDataNotes={
  'KSPO DOME':'실감형 콘텐츠는 SKP·DAE입니다. GLB 형식은 이 목록에 없으며, 공식 페이지에서 층별 평면도와 좌석배치도를 확인할 수 있습니다.',
  'SK핸드볼경기장':'GLB와 좌석배치도 자료가 공개되어 있습니다. 좌석 좌표를 이 모델에 맞춰 정합하는 작업은 남아 있습니다.',
  '88잔디마당':'야외 공간 GLB가 공개되어 있습니다. 고정 객석 좌석도와 SPL 표본 좌표는 별도 준비가 필요합니다.',
  '수변무대':'야외 공간 GLB가 공개되어 있습니다. 고정 객석 좌석도와 SPL 표본 좌표는 별도 준비가 필요합니다.'
};

const $ = id => document.getElementById(id);
const floorSelect=$('floor'), canvas=$('heatCanvas'), ctx=canvas.getContext('2d'), stage=$('planView'), pins=$('speakerPins');
function readSavedScenarios(){try{const saved=JSON.parse(localStorage.getItem('soundfit-scenarios')||'[]');return Array.isArray(saved)?saved:[];}catch{return [];}}
let speakers=[{id:1,name:'Speaker 01',x:-7,y:23,z:6,spl:100,modelId:'manual',direction:0,beamwidthDeg:100,enabled:true},{id:2,name:'Speaker 02',x:7,y:23,z:6,spl:100,modelId:'manual',direction:180,beamwidthDeg:100,enabled:true}], selected=1, floor=1, showHeat=true, view='model', interiorMode=true, scenarios=readSavedScenarios(), model=null, modelStarted=false, calc=[], stats={};
function mapFit(){const r=stage.getBoundingClientRect(),scale=Math.min(r.width/721,r.height/645);return {scale,ox:(r.width-721*scale)/2,oy:(r.height-645*scale)/2,width:r.width,height:r.height};}
function mapPoint(point){const f=mapFit();return {x:f.ox+point.px*f.scale,y:f.oy+point.py*f.scale};}
function colorFor(level,min,max){const hi=Math.max(max,min+1),mid=(min+hi)*.5,stops=[[min-15,[25,67,190]],[min,[23,186,218]],[mid,[39,176,116]],[hi,[239,202,57]],[hi+15,[219,76,61]]];let a=stops[0],b=stops[stops.length-1];for(let i=0;i<stops.length-1;i++){if(level<=stops[i+1][0]){a=stops[i];b=stops[i+1];break;}}const t=Math.max(0,Math.min(1,(level-a[0])/Math.max(.001,b[0]-a[0]))),rgb=a[1].map((channel,i)=>Math.round(channel+(b[1][i]-channel)*t));return `rgb(${rgb.join(',')})`;}
function currentPoints(){return audiencePoints.filter(p=>p.floor===floor);}
function readTargets(){return [Number($('targetMin').value)||90,Number($('targetMax').value)||110];}
function activeSpeakers(){return speakers.filter(s=>s.enabled!==false&&speakerReferenceSPL(s)!==null);}
function sync3D(){if(!model)return;const [min,max]=readTargets();model.setSpeakers(activeSpeakers(),selected);model.setHeatmap(calc,min,max,showHeat);model.setFloor(floor);}
function calculate(){const pts=currentPoints();calc=calculateSPL(pts,activeSpeakers());const [min,max]=readTargets();stats=summarize(calc,min,max);renderMetrics();renderHeat();renderInsight();sync3D();}
function renderMetrics(){ $('avgMetric').innerHTML=`${stats.average.toFixed(1)} <small>dB</small>`;$('variationMetric').innerHTML=`${stats.deviation.toFixed(1)} <small>dB</small>`;$('coverageMetric').innerHTML=`${stats.coverage.toFixed(0)}<small>%</small>`;$('pointsMetric').innerHTML=`${calc.length} <small>점</small>`; }
function drawHeatLayer(target,container){
  const rect=container.getBoundingClientRect(),scale=Math.min(rect.width/721,rect.height/645),ox=(rect.width-721*scale)/2,oy=(rect.height-645*scale)/2,dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));
  target.width=w;target.height=h;const layer=target.getContext('2d');layer.setTransform(dpr,0,0,dpr,0,0);layer.clearRect(0,0,rect.width,rect.height);if(!showHeat||!scale)return;
  const [min,max]=readTargets();for(const p of calc){const sample=toPlan(p,floor),x=ox+sample.x*scale,y=oy+sample.y*scale,radius=Math.max(2.4,5*scale);layer.beginPath();layer.arc(x,y,radius,0,Math.PI*2);layer.fillStyle=colorFor(p.spl,min,max);layer.globalAlpha=.82;layer.fill();layer.globalAlpha=1;layer.strokeStyle='rgba(11,20,30,.55)';layer.lineWidth=.5;layer.stroke();}
}
function renderHeat(){const fit=mapFit();$('scaleIndicatorBar').style.width=`${95*fit.scale}px`;drawHeatLayer(canvas,stage);}
function renderPins(){pins.innerHTML='';const mf=mapFit();for(const s of speakers){const pos=toPlan(s,floor),p=document.createElement('button');p.type='button';p.className=`speaker-pin ${s.id===selected?'selected':''}`;p.textContent=`${s.id}`;p.title=`S${s.id} · ${s.x.toFixed(1)} m, ${s.y.toFixed(1)} m`;const q=mapPoint({px:pos.x,py:pos.y});p.style.left=`${q.x}px`;p.style.top=`${q.y}px`;p.addEventListener('click',()=>{selected=s.id;renderAll();});p.addEventListener('pointerdown',e=>{e.preventDefault();selected=s.id;p.classList.add('dragging');p.setPointerCapture(e.pointerId);const move=ev=>{const rect=stage.getBoundingClientRect(),fit=mapFit(),px=(ev.clientX-rect.left-fit.ox)/fit.scale,py=(ev.clientY-rect.top-fit.oy)/fit.scale;const world=floor===2?{x:(px-365)*(24.6/310),y:(520-py)*(26/71)}:{x:(px-365)*(24.6/310),y:(356-py)*(26/171)};s.x=Math.max(-16,Math.min(16,world.x));s.y=Math.max(0,Math.min(30,world.y));syncControls();calculate();const current=mapPoint(toPlan(s,floor));p.style.left=`${current.x}px`;p.style.top=`${current.y}px`;};const done=()=>{p.removeEventListener('pointermove',move);p.removeEventListener('pointerup',done);p.removeEventListener('pointercancel',done);};p.addEventListener('pointermove',move);p.addEventListener('pointerup',done);p.addEventListener('pointercancel',done);});pins.append(p);}}
function renderSpeakerList(){
  const list=$('speakerList');list.innerHTML='';
  for(const s of speakers){
    const item=document.createElement('div');item.className='speaker-entry';
    const select=document.createElement('button');select.type='button';select.className=`speaker-pill ${s.id===selected?'active':''}`;select.innerHTML=`<i></i><span>${s.name||`Speaker ${String(s.id).padStart(2,'0')}`}</span>`;select.onclick=()=>{selected=s.id;renderAll();};
    const remove=document.createElement('button');remove.type='button';remove.className='speaker-remove-button';remove.textContent='−';remove.title=`${s.name||`Speaker ${s.id}`} 삭제`;remove.setAttribute('aria-label',`${s.name||`Speaker ${s.id}`} 삭제`);remove.disabled=speakers.length<=1;remove.onclick=()=>removeSpeakerById(s.id);
    item.append(remove,select);list.append(item);
  }
  const active=speakers.find(s=>s.id===selected);if(!active)return;
  $('selectedTitle').textContent=active.name;$('selectedSub').textContent='가상 스피커 · 직접 설정';$('xValue').textContent=`${active.x.toFixed(1)} m`;$('yValue').textContent=`${active.y.toFixed(1)} m`;$('zValue').textContent=`${active.z.toFixed(1)} m`;$('splValue').textContent=`${speakerReferenceSPL(active).toFixed(1)} dB`;$('directionValue').textContent=`${active.direction}°`;$('speakerSPL').value=active.spl;
  [['speakerX','x'],['speakerY','y'],['speakerZ','z'],['speakerDirection','direction']].forEach(([id,key])=>$(id).value=active[key]);
}
function removeSpeakerById(id){if(speakers.length<=1)return;speakers=speakers.filter(s=>s.id!==id);if(selected===id)selected=speakers[0].id;renderAll();}
function scenarioLetter(index){let n=Math.max(0,index),label='';do{label=String.fromCharCode(65+n%26)+label;n=Math.floor(n/26)-1;}while(n>=0);return label;}
function scenarioIndex(name){const label=String(name||'').match(/시나리오\s+([A-Z]+)$/)?.[1];if(!label)return -1;return [...label].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1;}
function scenarioSlot(scenario,index){const savedIndex=scenarioIndex(scenario.name);return scenarioLetter(savedIndex>=0?savedIndex:index);}
function renderScenarios(){const root=$('scenarioList');root.innerHTML='';if(!scenarios.length){root.innerHTML='<div class="scenario-empty">현재 배치를 저장해 A/B 시나리오를 비교하세요.</div>';return;}scenarios.forEach((sc,i)=>{const card=document.createElement('article');card.className='scenario-card';card.innerHTML=`<strong>${sc.name}</strong><small>${sc.speakers.length}대 · 평균 ${sc.metrics.average.toFixed(1)} dB · 편차 ${sc.metrics.deviation.toFixed(1)} dB</small><div class="scenario-meta"><span>커버리지 ${sc.metrics.coverage.toFixed(0)}%</span><span>${scenarioSlot(sc,i)}</span></div><button>이 배치 불러오기</button>`;card.querySelector('button').onclick=()=>{speakers=structuredClone(sc.speakers);selected=speakers[0]?.id||1;floor=sc.floor;floorSelect.value=String(floor);if(sc.targets){$('targetMin').value=sc.targets.min;$('targetMax').value=sc.targets.max;}renderAll();};root.append(card);});if(scenarios.length>=2){const [a,b]=scenarios.slice(-2);const deltaCoverage=b.metrics.coverage-a.metrics.coverage,deltaDeviation=b.metrics.deviation-a.metrics.deviation,slotA=scenarioSlot(a,scenarios.length-2),slotB=scenarioSlot(b,scenarios.length-1),winner=(b.score??scenarioScore(b.metrics))>(a.score??scenarioScore(a.metrics))?slotB:slotA;const summary=document.createElement('div');summary.className='scenario-delta';summary.innerHTML=`<b>${slotA} → ${slotB} 비교</b><span>커버리지 ${deltaCoverage>=0?'+':''}${deltaCoverage.toFixed(1)}%p · 편차 ${deltaDeviation>=0?'+':''}${deltaDeviation.toFixed(1)} dB</span><small>현재 점수 기준 우세: ${winner} · 목표 범위/가중치에 따른 참고값</small>`;root.append(summary);}}
function renderInsight(){const weak=calc.filter(p=>p.spl<Number($('targetMin').value));const high=calc.filter(p=>p.spl>Number($('targetMax').value));let msg=`현재 ${floor}층 ${calc.length}개 표본 중 목표 범위를 만족하는 비율은 ${stats.coverage.toFixed(0)}%이며, 음압 편차는 ${stats.deviation.toFixed(1)} dB입니다.`;if(weak.length>high.length)msg+=` 낮은 음압 표본이 ${weak.length}개입니다. 해당 구역 방향으로 메인 스피커를 조정해 비교해 보세요.`;else if(high.length)msg+=` 상한을 넘는 표본이 ${high.length}개입니다. 출력을 낮추거나 스피커 방향을 조정해 보세요.`;else msg+=' 설정한 목표 범위 안에서 비교적 넓은 좌석을 커버하고 있습니다.';$('insightText').textContent=msg;}
function syncControls(){renderSpeakerList();renderPins();}
function renderAll(){renderSpeakerList();renderPins();calculate();renderScenarios();}
function renderDataReadiness(){
  const catalog=$('otherVenueCatalog');if(!catalog)return;
  catalog.replaceChildren();
  const names=[...new Set(publicVenueRows.map(row=>row['장소']).filter(name=>name&&name!=='우리금융아트홀'))];
  if(!names.length){catalog.textContent='공공데이터 목록에서 다른 공간을 찾지 못했습니다.';return;}
  for(const name of names){
    const rows=getVenueAssets(publicVenueRows,name),glbAvailable=rows.some(row=>row['확장자']==='GLB');
    const card=document.createElement('article');card.className='venue-data-card';
    const heading=document.createElement('div');heading.className='venue-data-heading';
    const title=document.createElement('h4');title.textContent=venueDisplayNames[name]||name;
    const badge=document.createElement('span');badge.className=`venue-data-status${glbAvailable?' has-glb':''}`;badge.textContent=glbAvailable?'GLB 자료 있음':'GLB 없음';heading.append(title,badge);card.append(heading);
    const note=document.createElement('p');note.textContent=venueDataNotes[name]||`${rows[0]?.['구분']||'공간'} 실감형 콘텐츠가 공개되어 있습니다. 객석 표본 좌표와 SPL 계산 연결은 별도 확인이 필요합니다.`;card.append(note);
    const assets=document.createElement('div');assets.className='venue-data-assets';
    for(const row of rows){const link=document.createElement('a');link.className='venue-asset-link';link.href=`https://www.ksponco.or.kr/attachFiles/download/kspo/${encodeURIComponent(row['파일명'])}`;link.target='_blank';link.rel='noopener';link.title=`공식 ${row['확장자']} 파일 다운로드`;link.textContent=`${row['확장자']} · ${row['파일명']} ↓`;assets.append(link);}
    const source=document.createElement('a');source.className='venue-source-link';source.href=rows[0]?.['홈페이지주소']||'https://www.ksponco.or.kr/menu.es?mid=a10405040100';source.target='_blank';source.rel='noopener';source.textContent='공식 자료 페이지 ↗';
    card.append(assets,source);catalog.append(card);
  }
}
function bindRange(id,key){$(id).addEventListener('input',()=>{const s=speakers.find(v=>v.id===selected);if(!s)return;s[key]=id==='speakerSPL'&&$(id).value===''?null:Number($(id).value);renderSpeakerList();renderPins();calculate();});}
[['speakerX','x'],['speakerY','y'],['speakerZ','z'],['speakerSPL','spl'],['speakerDirection','direction']].forEach(([id,key])=>bindRange(id,key));
$('addSpeaker').onclick=()=>{if(speakers.length>=16)return;const id=Math.max(...speakers.map(s=>s.id))+1;speakers.push({id,name:`Speaker ${String(id).padStart(2,'0')}`,x:(id%2?-1:1)*8,y:19,z:5,spl:100,modelId:'manual',direction:id%2?0:180,beamwidthDeg:100,enabled:true});selected=id;renderAll();};
$('targetMin').oninput=$('targetMax').oninput=calculate;
floorSelect.onchange=()=>{floor=Number(floorSelect.value);calculate();renderPins();};
$('heatToggle').onchange=e=>{showHeat=e.target.checked;renderHeat();sync3D();};
let scenarioFeedbackTimer=0;
$('saveScenario').onclick=()=>{
  const status=$('scenarioStatus');
  clearTimeout(scenarioFeedbackTimer);
  try{
    const nextIndex=scenarios.reduce((highest,scenario)=>Math.max(highest,scenarioIndex(scenario.name)), -1)+1;
    const name=`시나리오 ${scenarioLetter(nextIndex)}`;
    const next=[...scenarios,{name,speakers:structuredClone(speakers),floor,targets:{min:Number($('targetMin').value),max:Number($('targetMax').value)},metrics:{...stats},score:scenarioScore(stats),createdAt:new Date().toISOString()}];
    localStorage.setItem('soundfit-scenarios',JSON.stringify(next));scenarios=next;renderScenarios();$('scenarioList').querySelectorAll('.scenario-card').at(-1)?.scrollIntoView({behavior:'smooth',block:'nearest',inline:'end'});
    status.textContent=`${name} 저장 완료`;status.classList.remove('error');scenarioFeedbackTimer=setTimeout(()=>{status.textContent='';},3000);
  }catch(error){status.textContent='저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.';status.classList.add('error');}
};
$('clearScenarios').onclick=()=>{scenarios=[];localStorage.removeItem('soundfit-scenarios');renderScenarios();};
$('downloadJson').onclick=()=>{const payload={venue:'우리금융아트홀',model:'WooriArtHall.glb',floor,speakers:speakers.map(s=>({...s,effectiveReferenceSPL:speakerReferenceSPL(s),modelId:s.modelId||'manual'})),targets:{min:Number($('targetMin').value),max:Number($('targetMax').value)},metrics:stats,points:calc.map(p=>({id:p.id,zone:p.zone,x:toWorld(p).x,y:toWorld(p).y,spl:Number(p.spl.toFixed(2))})),scenarios,dataSources:dataManifest,calculationStatus:'exploratory-direct-field-estimate',limitations:dataManifest?.calculation?.limitations||['seat-plan points are approximate tracings','plan-to-model alignment and coordinate scale are not calibrated','free-field direct sound only; no reflections, frequency response, or phase interference']};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));a.download='soundfit-analysis.json';a.click();URL.revokeObjectURL(a.href);};
$('dataInfo').onclick=()=>$('dataDialog').showModal();
if($('openDataSources'))$('openDataSources').onclick=()=>$('dataDialog').showModal();
$('downloadModel').onclick=()=>{const a=document.createElement('a');a.href=modelAssetUrl;a.download='WooriArtHall.glb';a.click();};
$('structureToggle').onclick=()=>{interiorMode=!interiorMode;model?.setInterior(interiorMode);$('structureToggle').textContent=interiorMode?'전체 모델 보기':'객석 집중 보기';};
function loadModel(){
  if(modelStarted)return;
  const modelRecord=selectedVenueAssets.find(row=>row['확장자']==='GLB');
  const modelUrl=modelRecord?.['파일명']==='woori_glb.zip'?modelAssetUrl:null;
  if(!modelUrl){$('modelLoading').querySelector('.spinner').style.display='none';$('modelLoading').querySelector('b').textContent='공공데이터 CSV에서 공연장 GLB를 찾지 못했습니다.';$('modelLoading').querySelector('small').textContent='자료 보기에서 원문과 모델 연결 상태를 확인하세요.';return;}
  modelStarted=true;
  const loading=$('modelLoading'),retry=$('retryModel');
  loading.classList.add('show');retry.hidden=true;
  loading.querySelector('.spinner').style.display='inline-block';
  loading.querySelector('b').textContent='실제 공연장 GLB 불러오는 중';
  loading.querySelector('small').textContent='다운로드 상태를 표시합니다.';
  attachGLB($('modelCanvas'),modelUrl,msg=>{
    if(msg.startsWith('GLB 로드 완료')){
      loading.classList.remove('show');
      $('modelControls').firstElementChild.textContent=msg;
    }else{
      loading.querySelector('b').textContent=msg;
    }
  },(items,id)=>{speakers=items;selected=id;renderSpeakerList();renderPins();calculate();}).then(instance=>{model=instance;model.setInterior(interiorMode);sync3D();}).catch(err=>{
    modelStarted=false;
    loading.querySelector('.spinner').style.display='none';
    loading.querySelector('b').textContent='모델을 불러오지 못했습니다.';
    loading.querySelector('small').textContent=`${err.message} · localhost 주소로 접속했는지 확인하세요.`;
    retry.hidden=false;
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
$('retryModel').onclick=()=>loadModel();
const fullscreenButton=$('fullscreenToggle'),visualStage=$('visualStage');
function syncFullscreenButton(){const active=document.fullscreenElement===visualStage||visualStage.classList.contains('pseudo-fullscreen');fullscreenButton.textContent=active?'⤢ 전체화면 종료':'⛶ 전체화면';fullscreenButton.setAttribute('aria-pressed',String(active));fullscreenButton.title=active?'3D 화면 전체화면 종료':'3D 화면 전체화면';}
function setPseudoFullscreen(active){visualStage.classList.toggle('pseudo-fullscreen',active);document.body.classList.toggle('has-pseudo-fullscreen',active);syncFullscreenButton();}
fullscreenButton.onclick=async()=>{
  setView('model');
  const active=document.fullscreenElement===visualStage||visualStage.classList.contains('pseudo-fullscreen');
  if(active){if(document.fullscreenElement===visualStage){try{await document.exitFullscreen();}catch{setPseudoFullscreen(false);}}else setPseudoFullscreen(false);syncFullscreenButton();return;}
  try{if(typeof visualStage.requestFullscreen!=='function')throw new Error('Fullscreen API unavailable');await visualStage.requestFullscreen();if(document.fullscreenElement!==visualStage)setPseudoFullscreen(true);else syncFullscreenButton();}
  catch{setPseudoFullscreen(true);}
};
visualStage.addEventListener('fullscreenerror',()=>setPseudoFullscreen(true));
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===visualStage)document.body.classList.remove('has-pseudo-fullscreen');syncFullscreenButton();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&visualStage.classList.contains('pseudo-fullscreen'))setPseudoFullscreen(false);});
$('zoomIn').onclick=()=>model?.zoomBy(0.78);
$('zoomOut').onclick=()=>model?.zoomBy(1.28);
window.addEventListener('resize',()=>{renderHeat();renderPins();});
renderAll();
renderDataReadiness();
setView('model');
