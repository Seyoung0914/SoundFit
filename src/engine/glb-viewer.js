import {speakerBeamwidth, speakerReferenceSPL} from './device-profiles.js';
const VERT = `attribute vec3 position; attribute vec3 normal; uniform mat4 mvp; uniform mat4 model; varying vec3 nrm; void main(){ gl_Position=mvp*vec4(position,1.0); nrm=normalize(mat3(model)*normal); }`;
const FRAG = `precision mediump float; uniform vec4 color; varying vec3 nrm; void main(){ float light=0.64+0.36*max(dot(normalize(nrm),normalize(vec3(-0.35,0.8,0.5))),0.0); gl_FragColor=vec4(color.rgb*light,color.a); }`;
const SEAT_VERT = `attribute vec3 position; attribute vec3 normal; uniform mat4 mvp; uniform mat4 model; varying vec3 nrm; varying vec3 worldPos; void main(){ vec4 p=model*vec4(position,1.0); worldPos=position; nrm=normalize(mat3(model)*normal); gl_Position=mvp*vec4(position,1.0); }`;
const SEAT_FRAG = `precision highp float; uniform vec4 baseColor; uniform vec4 speakers[16]; uniform float speakerDirections[16]; uniform float speakerBeamwidths[16]; uniform int speakerCount; uniform float targetMin; uniform float targetMax; uniform float heatEnabled; varying vec3 nrm; varying vec3 worldPos; vec3 ramp(float level){ float lo=targetMin; float mid=(lo+max(targetMax,lo+1.0))*0.5; float hi=max(targetMax,lo+1.0); if(level<lo){float t=clamp((level-(lo-15.0))/15.0,0.0,1.0); return mix(vec3(0.10,0.26,0.75),vec3(0.09,0.73,0.85),t);} if(level<mid){float t=clamp((level-lo)/max(mid-lo,0.001),0.0,1.0); return mix(vec3(0.09,0.73,0.85),vec3(0.15,0.69,0.45),t);} if(level<hi){float t=clamp((level-mid)/max(hi-mid,0.001),0.0,1.0); return mix(vec3(0.15,0.69,0.45),vec3(0.94,0.79,0.22),t);} float t=clamp((level-hi)/15.0,0.0,1.0); return mix(vec3(0.94,0.79,0.22),vec3(0.86,0.30,0.24),t); } void main(){ vec3 tint=baseColor.rgb; if(heatEnabled>0.5 && speakerCount>0){ float energy=0.0; for(int i=0;i<16;i++){ if(i<speakerCount){ vec3 delta=worldPos-speakers[i].xyz; float r=max(length(delta),1.0); float bearing=atan(delta.z,delta.x); float off=abs(atan(sin(bearing-speakerDirections[i]),cos(bearing-speakerDirections[i]))); float halfBeam=radians(speakerBeamwidths[i])*0.5; float normalized=off/max(halfBeam,0.001); float transition=clamp((normalized-1.0)/0.35,0.0,1.0); transition=transition*transition*(3.0-2.0*transition); float offAxis=-3.0*pow(min(normalized,1.0),2.0)-9.0*transition; float level=speakers[i].w-20.0*log(r)/log(10.0)+offAxis; energy+=pow(10.0,level/10.0); } } float total=10.0*log(max(energy,0.000001))/log(10.0); tint=mix(baseColor.rgb,ramp(total),0.94); } float light=0.76+0.24*max(dot(normalize(nrm),normalize(vec3(-0.35,0.8,0.5))),0.0); gl_FragColor=vec4(tint*light,baseColor.a); }`;
const TYPES = {5121:[Uint8Array,1],5123:[Uint16Array,2],5125:[Uint32Array,4],5126:[Float32Array,4]};
const COUNTS = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const mat4 = {
  perspective(fovy, aspect, near, far) { const f=1/Math.tan(fovy/2), nf=1/(near-far); return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]); },
  lookAt(eye,center,up) { const z=norm(sub(eye,center)), x=norm(cross(up,z)), y=cross(z,x); return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]); },
  mul(a,b) { const o=new Float32Array(16); for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]; return o; }
};
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
function accessorView(gltf, bin, binOffset, index) {
  const a=gltf.accessors[index], v=gltf.bufferViews[a.bufferView], [ArrayType,size]=TYPES[a.componentType], count=a.count*COUNTS[a.type];
  const start=(v.byteOffset||0)+(a.byteOffset||0);
  return { array:new ArrayType(bin,binOffset+start,count), type:a.componentType, count:a.count, components:COUNTS[a.type] };
}
export async function attachGLB(canvas, url, status, onSpeakerMove=()=>{}) {
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl) throw new Error('이 브라우저에서 WebGL을 사용할 수 없습니다.');
  const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,VERT));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const posLoc=gl.getAttribLocation(program,'position'), normLoc=gl.getAttribLocation(program,'normal'), mvpLoc=gl.getUniformLocation(program,'mvp'), modelLoc=gl.getUniformLocation(program,'model'), colorLoc=gl.getUniformLocation(program,'color');
  const seatProgram=gl.createProgram();gl.attachShader(seatProgram,compile(gl.VERTEX_SHADER,SEAT_VERT));gl.attachShader(seatProgram,compile(gl.FRAGMENT_SHADER,SEAT_FRAG));gl.linkProgram(seatProgram);
  if(!gl.getProgramParameter(seatProgram,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(seatProgram));
  const seatLoc={pos:gl.getAttribLocation(seatProgram,'position'),normal:gl.getAttribLocation(seatProgram,'normal'),mvp:gl.getUniformLocation(seatProgram,'mvp'),model:gl.getUniformLocation(seatProgram,'model'),base:gl.getUniformLocation(seatProgram,'baseColor'),speakers:gl.getUniformLocation(seatProgram,'speakers[0]'),directions:gl.getUniformLocation(seatProgram,'speakerDirections'),beamwidths:gl.getUniformLocation(seatProgram,'speakerBeamwidths'),count:gl.getUniformLocation(seatProgram,'speakerCount'),min:gl.getUniformLocation(seatProgram,'targetMin'),max:gl.getUniformLocation(seatProgram,'targetMax'),enabled:gl.getUniformLocation(seatProgram,'heatEnabled')};
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); const uint32Supported=!!gl.getExtension('OES_element_index_uint'); gl.clearColor(0.73,0.70,0.82,1);
  const response=await fetch(url); if(!response.ok) throw new Error('GLB 파일을 읽지 못했습니다.');
  const total=Number(response.headers.get('Content-Length'))||0, reader=response.body?.getReader();let loaded=0,capacity=total||8*1024*1024,bytes=new Uint8Array(capacity);
  if(reader){while(true){const {done,value}=await reader.read();if(done)break;if(loaded+value.length>capacity){let next=capacity;while(next<loaded+value.length)next*=2;const grown=new Uint8Array(next);grown.set(bytes.subarray(0,loaded));bytes=grown;capacity=next;}bytes.set(value,loaded);loaded+=value.length;status(total?`실제 공연장 모델 다운로드 ${Math.min(99,Math.round(loaded/total*100))}% · ${(loaded/1048576).toFixed(0)} MiB`:`실제 공연장 모델 다운로드 ${(loaded/1048576).toFixed(0)} MiB`);}}
  else{const data=new Uint8Array(await response.arrayBuffer());loaded=data.length;if(loaded>capacity)bytes=new Uint8Array(loaded);bytes.set(data);}
  if(loaded!==bytes.length)bytes=bytes.slice(0,loaded);
  status('모델 데이터 분석 중 · 파일이 커서 잠시 걸릴 수 있습니다.');
  await new Promise(requestAnimationFrame);
  const dv=new DataView(bytes.buffer); if(dv.getUint32(0,true)!==0x46546c67) throw new Error('GLB 파일 형식이 올바르지 않습니다.');
  let offset=12,gltf=null,binOffset=-1;
  while(offset<bytes.length){const n=dv.getUint32(offset,true),kind=dv.getUint32(offset+4,true);offset+=8;if(kind===0x4e4f534a)gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(offset,offset+n)));if(kind===0x004e4942)binOffset=offset;offset+=n;}
  if(!gltf||binOffset<0) throw new Error('GLB에 geometry가 없습니다.');
  status('3D 좌석과 구조물을 준비 중…');await new Promise(requestAnimationFrame);
  const mesh=gltf.meshes[0], draws=[];
  for(let primitiveIndex=0;primitiveIndex<mesh.primitives.length;primitiveIndex++){
    status(`3D 지오메트리 변환 중 ${primitiveIndex+1}/${mesh.primitives.length}`);await new Promise(requestAnimationFrame);
    const primitive=mesh.primitives[primitiveIndex];
    const p=accessorView(gltf,bytes.buffer,binOffset,primitive.attributes.POSITION), n=primitive.attributes.NORMAL!=null?accessorView(gltf,bytes.buffer,binOffset,primitive.attributes.NORMAL):null, ix=accessorView(gltf,bytes.buffer,binOffset,primitive.indices);
    if(ix.type===5125&&!uint32Supported) throw new Error('브라우저 WebGL이 32-bit geometry index를 지원하지 않습니다.');
    const pb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,p.array,gl.STATIC_DRAW);
    const nb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,n?n.array:new Float32Array(p.count*3),gl.STATIC_DRAW);
    const ib=gl.createBuffer();let floorIndices=null,floorCounts=null;
    if([18,19,27].includes(primitive.material)){
      let lowCount=0,highCount=0;
      for(let t=0;t<ix.count;t+=3){const a=ix.array[t]*3+1,b=ix.array[t+1]*3+1,c=ix.array[t+2]*3+1;if((p.array[a]+p.array[b]+p.array[c])/3>5.0)highCount+=3;else lowCount+=3;}
      const low=new Uint32Array(lowCount),high=new Uint32Array(highCount);let li=0,hi=0;
      for(let t=0;t<ix.count;t+=3){const a=ix.array[t]*3+1,b=ix.array[t+1]*3+1,c=ix.array[t+2]*3+1,upper=(p.array[a]+p.array[b]+p.array[c])/3>5.0,target=upper?high:low,pos=upper?hi:li;target[pos]=ix.array[t];target[pos+1]=ix.array[t+1];target[pos+2]=ix.array[t+2];if(upper)hi+=3;else li+=3;}
      floorIndices=[low,high];floorCounts=[lowCount,highCount];gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,low,gl.STATIC_DRAW);
    }else{gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix.array,gl.STATIC_DRAW);}
    const mat=gltf.materials?.[primitive.material]||{}; const factor=mat.pbrMetallicRoughness?.baseColorFactor||[0.57,0.63,0.72,1];
    draws.push({pb,nb,ib,count:ix.count,floorIndices,floorCounts,indexType:ix.type===5125?gl.UNSIGNED_INT:ix.type===5123?gl.UNSIGNED_SHORT:gl.UNSIGNED_BYTE,color:factor,material:primitive.material});
  }
  const acc=gltf.accessors[mesh.primitives[0].attributes.POSITION], lo=acc.min||[-25,-2,-24], hi=acc.max||[25,20,24];
  const center=lo.map((v,i)=>(v+hi[i])/2), maxDim=Math.max(...hi.map((v,i)=>v-lo[i])), scale=2/maxDim;
  // Start from the rear of the auditorium, aimed across the actual seat mesh.
  const yaw=-0.75,pitch=1.15,defaultZoom=.9; let rotX=pitch,rotY=yaw,zoom=defaultZoom,drag=null,raf=0,speakerDraws=[],speakerItems=[],heatMin=72,heatMax=96,heatEnabled=true,selectedFloor=1,ceilingVisible=false,interiorOnly=true,gesture='orbit',pointers=new Map(),lastCentroid=null,lastPinchDistance=null,dragSpeaker=null;
  const seatFocus=[-33.03,4,-3.61].map((v,i)=>(v-center[i])*scale);
  const interiorMaterials=new Set([17,18,19,27]);
  const model=new Float32Array([scale,0,0,0, 0,scale,0,0, 0,0,scale,0, -center[0]*scale,-center[1]*scale,-center[2]*scale,1]);
  let currentMvp=null;
  const draw=()=>{const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const dist=1.0*zoom,eye=[seatFocus[0]+Math.sin(rotY)*Math.cos(rotX)*dist,seatFocus[1]+Math.sin(rotX)*dist,seatFocus[2]+Math.cos(rotY)*Math.cos(rotX)*dist],view=mat4.lookAt(eye,seatFocus,[0,1,0]),proj=mat4.perspective(Math.PI*.39,w/Math.max(h,1),0.01,100),mvp=mat4.mul(proj,mat4.mul(view,model));currentMvp=mvp;
    const seatPositions=new Float32Array(64), seatDirs=new Float32Array(16), seatBeams=new Float32Array(16), count=Math.min(16,speakerItems.length);
    speakerItems.slice(0,16).forEach((sp,i)=>{seatPositions.set([venueX+sp.x,sp.z,venueZ+(sp.y/26)*venueDepth,speakerReferenceSPL(sp)+10*Math.log10(Math.max(1,Number(sp.quantity)||1))],i*4);seatDirs[i]=sp.direction*Math.PI/180;seatBeams[i]=speakerBeamwidth(sp);});
    gl.useProgram(seatProgram);gl.uniformMatrix4fv(seatLoc.mvp,false,mvp);gl.uniformMatrix4fv(seatLoc.model,false,model);gl.uniform4fv(seatLoc.speakers,seatPositions);gl.uniform4fv(seatLoc.directions,seatDirs);gl.uniform4fv(seatLoc.beamwidths,seatBeams);gl.uniform1i(seatLoc.count,count);gl.uniform1f(seatLoc.min,heatMin);gl.uniform1f(seatLoc.max,heatMax);gl.uniform1f(seatLoc.enabled,heatEnabled?1:0);
    for(const d of draws){if(interiorOnly&&!interiorMaterials.has(d.material))continue;if(d.material===17&&!ceilingVisible)continue;const isSeat=[18,19,27].includes(d.material),aPos=isSeat?seatLoc.pos:posLoc,aNorm=isSeat?seatLoc.normal:normLoc,layer=selectedFloor===2?1:0,drawIb=d.ib,drawCount=d.floorCounts?d.floorCounts[layer]:d.count;if(!drawCount)continue;gl.useProgram(isSeat?seatProgram:program);if(isSeat){gl.uniformMatrix4fv(seatLoc.mvp,false,mvp);gl.uniformMatrix4fv(seatLoc.model,false,model);gl.uniform4fv(seatLoc.speakers,seatPositions);gl.uniform4fv(seatLoc.directions,seatDirs);gl.uniform4fv(seatLoc.beamwidths,seatBeams);gl.uniform1i(seatLoc.count,count);gl.uniform1f(seatLoc.min,heatMin);gl.uniform1f(seatLoc.max,heatMax);gl.uniform1f(seatLoc.enabled,heatEnabled?1:0);gl.uniform4fv(seatLoc.base,d.color);}else{gl.uniformMatrix4fv(mvpLoc,false,mvp);gl.uniformMatrix4fv(modelLoc,false,model);gl.uniform4fv(colorLoc,d.material===17?[0.69,0.65,0.79,1]:d.color);}gl.bindBuffer(gl.ARRAY_BUFFER,d.pb);gl.enableVertexAttribArray(aPos);gl.vertexAttribPointer(aPos,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,d.nb);gl.enableVertexAttribArray(aNorm);gl.vertexAttribPointer(aNorm,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,drawIb);gl.drawElements(gl.TRIANGLES,drawCount,d.indexType,0);}
    gl.useProgram(program);gl.uniformMatrix4fv(mvpLoc,false,mvp);gl.uniformMatrix4fv(modelLoc,false,model);
    gl.disable(gl.CULL_FACE);
    for(const d of speakerDraws){gl.bindBuffer(gl.ARRAY_BUFFER,d.pb);gl.enableVertexAttribArray(posLoc);gl.vertexAttribPointer(posLoc,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,d.nb);gl.enableVertexAttribArray(normLoc);gl.vertexAttribPointer(normLoc,3,gl.FLOAT,false,0,0);gl.uniform4fv(colorLoc,d.color);gl.drawArrays(gl.TRIANGLES,0,d.count);}
    gl.enable(gl.CULL_FACE);
  };
  const centroid=()=>{const pts=[...pointers.values()];return pts.length?pts.reduce((a,p)=>[a[0]+p[0]/pts.length,a[1]+p[1]/pts.length],[0,0]):null;};
  const pointerDistance=()=>{const pts=[...pointers.values()];return pts.length<2?0:Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1]);};
  const project=(x,y,z)=>{if(!currentMvp)return null;const clip=[currentMvp[0]*x+currentMvp[4]*y+currentMvp[8]*z+currentMvp[12],currentMvp[1]*x+currentMvp[5]*y+currentMvp[9]*z+currentMvp[13],currentMvp[2]*x+currentMvp[6]*y+currentMvp[10]*z+currentMvp[14],currentMvp[3]*x+currentMvp[7]*y+currentMvp[11]*z+currentMvp[15]];if(clip[3]<=0)return null;const r=canvas.getBoundingClientRect();return {x:(clip[0]/clip[3]+1)*r.width/2,y:(1-clip[1]/clip[3])*r.height/2};};
  const panBy=(dx,dy)=>{const forward=norm(sub(seatFocus,[Math.sin(rotY)*Math.cos(rotX)*zoom+seatFocus[0],Math.sin(rotX)*zoom+seatFocus[1],Math.cos(rotY)*Math.cos(rotX)*zoom+seatFocus[2]])),right=norm(cross(forward,[0,1,0])),up=cross(right,forward),units=2*zoom*Math.tan(Math.PI*.39/2)/Math.max(1,canvas.clientHeight);for(let i=0;i<3;i++)seatFocus[i]+=(-right[i]*dx+up[i]*dy)*units;};
  const moveSpeaker=(dx,dy)=>{if(!dragSpeaker)return;const forward=norm(sub(seatFocus,[Math.sin(rotY)*Math.cos(rotX)*zoom+seatFocus[0],Math.sin(rotX)*zoom+seatFocus[1],Math.cos(rotY)*Math.cos(rotX)*zoom+seatFocus[2]])),right=norm(cross(forward,[0,1,0])),up=cross(right,forward),units=2*zoom*Math.tan(Math.PI*.39/2)/Math.max(1,canvas.clientHeight)/scale,det=right[0]*up[2]-right[2]*up[0];if(Math.abs(det)<1e-4)return;const mx=dx*units,mz=-dy*units,ddx=(mx*up[2]-right[2]*mz)/det,ddz=(right[0]*mz-mx*up[0])/det;dragSpeaker.x=Math.max(-16,Math.min(16,dragSpeaker.x+ddx));dragSpeaker.y=Math.max(0,Math.min(30,dragSpeaker.y+ddz*26/venueDepth));const id=dragSpeaker.id;onSpeakerMove(speakerItems.map(v=>({...v})),id);dragSpeaker=speakerItems.find(v=>v.id===id)||dragSpeaker;};
  const down=e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size>=2){gesture='pan';lastCentroid=centroid();lastPinchDistance=pointerDistance();dragSpeaker=null;return;}const r=canvas.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;let nearest=null,nearestD=Infinity;for(const sp of speakerItems){const at=project(venueX+sp.x,sp.z+.55,venueZ+(sp.y/26)*venueDepth);if(!at)continue;const d=Math.hypot(at.x-mx,at.y-my);if(d<nearestD){nearest=sp;nearestD=d;}}if(nearest&&nearestD<30){gesture='speaker';dragSpeaker=nearest;const id=nearest.id;onSpeakerMove(speakerItems.map(v=>({...v})),id);dragSpeaker=speakerItems.find(v=>v.id===id)||nearest;}else{gesture='orbit';dragSpeaker=null;}drag=[e.clientX,e.clientY];};
  const move=e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size>=2){gesture='pan';const c=centroid(),distance=pointerDistance();if(lastCentroid)panBy(c[0]-lastCentroid[0],c[1]-lastCentroid[1]);if(lastPinchDistance&&distance>0)zoom=Math.max(0.12,Math.min(5,zoom*lastPinchDistance/distance));lastCentroid=c;lastPinchDistance=distance;draw();return;}if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(gesture==='speaker')moveSpeaker(dx,dy);else{rotY+=dx*0.008;rotX=Math.max(-1.25,Math.min(1.25,rotX+dy*0.008));}drag=[e.clientX,e.clientY];draw();};
  const up=e=>{pointers.delete(e.pointerId);if(pointers.size>=2){gesture='pan';lastCentroid=centroid();lastPinchDistance=pointerDistance();}else if(pointers.size===1){const [id,pos]=[...pointers.entries()][0];gesture='orbit';drag=pos;lastCentroid=null;lastPinchDistance=null;dragSpeaker=null;}else{gesture='orbit';drag=null;lastCentroid=null;lastPinchDistance=null;dragSpeaker=null;}};
  const wheel=e=>{e.preventDefault();if(e.ctrlKey){zoom=Math.max(0.12,Math.min(5,zoom*(e.deltaY>0?1.1:0.9)));}else{const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;panBy(-e.deltaX*unit,-e.deltaY*unit);}draw();};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});
  const venueX=-33.03,venueZ=-16.43,venueWidth=24.6,venueDepth=25.64;
  const makeSpeakerMesh=(s,active)=>{
    const x=venueX+s.x,y=s.z,z=venueZ+(s.y/26)*venueDepth,half=.34,low=y-.1,high=y+1.05,verts=[],normals=[];
    const tri=(a,b,c,n)=>{for(const p of [a,b,c]){verts.push(...p);normals.push(...n);}};
    const quad=(a,b,c,d,n)=>{tri(a,b,c,n);tri(a,c,d,n);};
    const p000=[x-half,low,z-half],p100=[x+half,low,z-half],p110=[x+half,low,z+half],p010=[x-half,low,z+half];
    const p001=[x-half,high,z-half],p101=[x+half,high,z-half],p111=[x+half,high,z+half],p011=[x-half,high,z+half];
    quad(p000,p100,p101,p001,[0,0,-1]);quad(p100,p110,p111,p101,[1,0,0]);quad(p110,p010,p011,p111,[0,0,1]);quad(p010,p000,p001,p011,[-1,0,0]);quad(p001,p101,p111,p011,[0,1,0]);quad(p010,p110,p100,p000,[0,-1,0]);
    const a=s.direction*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a),px=-dz*.52,pz=dx*.52,base=[x,y+1.09,z],left=[x+px,y+1.09,z+pz],right=[x-px,y+1.09,z-pz],tip=[x+dx*1.25,y+1.09,z+dz*1.25];tri(left,right,tip,[0,1,0]);
    const pb=gl.createBuffer(),nb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(normals),gl.STATIC_DRAW);
    return {pb,nb,count:verts.length/3,color:active?[.12,.91,.75,1]:[1,.43,.23,1]};
  };
  const setSpeakers=(items,selected)=>{speakerItems=items.map(s=>({...s}));speakerDraws.forEach(d=>{gl.deleteBuffer(d.pb);gl.deleteBuffer(d.nb);});speakerDraws=items.map(s=>makeSpeakerMesh(s,s.id===selected));draw();};
  const setHeatmap=(rows,min,max,enabled=true)=>{heatMin=min;heatMax=max;heatEnabled=enabled;draw();};
  const resize=()=>draw();window.addEventListener('resize',resize);
  status(`GLB 로드 완료 · ${(hi[0]-lo[0]).toFixed(1)} × ${(hi[2]-lo[2]).toFixed(1)} × ${(hi[1]-lo[1]).toFixed(1)} m · ${draws.length}개 표면`);draw();
  return {setSpeakers,setHeatmap,setInterior(value){interiorOnly=value;draw();},setFloor(value){const next=Number(value)||1;if(next!==selectedFloor){selectedFloor=next;const layer=next===2?1:0;for(const d of draws)if(d.floorIndices){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,d.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,d.floorIndices[layer],gl.DYNAMIC_DRAW);}}draw();},setCeiling(value){ceilingVisible=!!value;draw();},zoomBy(factor){zoom=Math.max(0.12,Math.min(5,zoom*factor));draw();},reset(){rotX=pitch;rotY=yaw;zoom=defaultZoom;drag=null;seatFocus.splice(0,3,...[-33.03,4,-3.61].map((v,i)=>(v-center[i])*scale));draw();},dispose(){cancelAnimationFrame(raf);window.removeEventListener('resize',resize);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up);canvas.removeEventListener('wheel',wheel);gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}
