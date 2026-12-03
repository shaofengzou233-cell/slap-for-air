import {World,T} from './world.js?v=6.0.0';
import {TUNING,LEVEL,course,runSpeed,normalizeSeed} from './pace-config.js?v=6.0.0';
import {clamp,movementStep,canReach,Leverage,Round} from './mechanics.js?v=6.0.0';
const $=s=>document.querySelector(s),show=(s,v=true)=>$(s).classList.toggle('hidden',!v),store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let world;try{world=new World($('#world'));}catch(e){show('#load-error');throw e;}
const query=new URLSearchParams(location.search);let short=query.get('segment')==='short',variant=query.get('mechanism')==='cut'?'cut':'auto';$('#segment').value=short?'short':'full';$('#mechanism').value=variant;
function freshSeed(){return crypto.getRandomValues(new Uint32Array(1))[0];}
let seed=query.has('seed')?normalizeSeed(query.get('seed')):freshSeed();
const round=new Round(),leverage=new Leverage();let layout=course(short,seed),player={x:0,z:TUNING.startZ},steerX=0,sources=[],background=[],routeIndex=0,backgroundIndex=0,attack=null,drag=null,keys=new Set(),lastInput=-10;
let time=0,last=performance.now(),endAge=0,fromPause='playing',heroLean=0,firstHit=null,events=[],frameTimes=[],maxActors=0,maxDraws=0,maxSources=0,strikeSide=1,boosted=false;
let muted=store.get('air-muted')==='1',audio=null,noiseBuffer=null,toastTimer=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function soundUI(){$('#sound').textContent=muted?'♫̸':'♪';$('#sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');}soundUI();
function unlockAudio(){if(muted)return;try{if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();noiseBuffer=audio.createBuffer(1,audio.sampleRate*.18,audio.sampleRate);const b=noiseBuffer.getChannelData(0);for(let i=0;i<b.length;i++)b[i]=(Math.random()*2-1)*Math.exp(-i/b.length*9);}audio.resume().catch(()=>{});}catch{}}
function tone(freq,dur=.1,gain=.04,end=80){if(muted||!audio)return;const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur);}
function noise(gain=.2,cutoff=4500){if(muted||!audio)return;const n=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();n.buffer=noiseBuffer;g.gain.value=gain;f.type='lowpass';f.frequency.value=cutoff;n.connect(f);f.connect(g);g.connect(audio.destination);n.start();}
function smack(a){noise(a.heavy?.49:a.target.finale?.38:.30,a.heavy?4300:6400);tone(a.heavy?110:a.side>0?180:215,a.heavy?.16:.085,a.heavy?.19:a.target.finale?.13:.10,45);if(navigator.vibrate&&!reduced)navigator.vibrate(a.heavy?24:11);}
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),1400);}
function resetInput(){drag=null;keys.clear();}
function uiState(){for(const id of ['home','hud','steer-hint','pause-screen','result','pause'])show('#'+id,false);if(round.state==='home')show('#home');if(round.state==='playing'||round.state==='ending'){show('#hud');show('#pause');show('#steer-hint');}if(round.state==='paused')show('#pause-screen');if(round.state==='result')show('#result');document.body.classList.toggle('playing',round.state!=='home');}
function point(s){return new T.Vector3(s.actor.root.position.x,1.59,s.actor.root.position.z+.07);}
function fillRoute(){
 while(routeIndex<layout.targets.length&&layout.targets[routeIndex].d<round.distance+TUNING.previewDistance){const r=layout.targets[routeIndex++],actor=world.addActor('normal',r.x,r.z,r.pose);actor.root.rotation.y=(r.pose-1)*.13;sources.push({...r,baseX:r.x,actor,active:true,state:'smoking',age:0,smokeAt:0,puffAt:0,heavy:false,side:1});}
 while(backgroundIndex<LEVEL.background.length&&LEVEL.background[backgroundIndex].d<Math.min(layout.length,round.distance+TUNING.previewDistance)){const r=LEVEL.background[backgroundIndex++],actor=world.addActor(r.type,r.x,TUNING.startZ-r.d);actor.root.rotation.y=r.x>0?-1.2:1.2;background.push({...r,actor,id:'b'+backgroundIndex});}
 maxActors=Math.max(maxActors,world.actors.length);maxSources=Math.max(maxSources,sources.filter(s=>s.active).length);
}
function reset(){boosted=false;world.clearActors();round.reset();leverage.reset();variant=$('#mechanism').value;short=$('#segment').value==='short';layout=course(short,seed);player={x:0,z:TUNING.startZ};steerX=0;routeIndex=0;backgroundIndex=0;sources=[];background=[];attack=null;endAge=0;firstHit=null;events=[];frameTimes=[];maxActors=0;maxSources=0;maxDraws=0;heroLean=0;lastInput=-10;resetInput();world.hero.root.position.set(0,0,player.z);world.hero.root.rotation.set(0,Math.PI,0);world.finishSign.position.z=TUNING.startZ-layout.length-6;fillRoute();world.camera.fov=innerWidth<700?TUNING.camera.portraitFov:TUNING.camera.landscapeFov;world.camera.updateProjectionMatrix();followCamera(true);last=performance.now();}
function start(){const u=new URL(location.href);u.searchParams.set('seed',seed);try{history.replaceState(null,'',u)}catch{}unlockAudio();reset();round.state='playing';uiState();updateHUD();}
function home(){reset();round.state='home';uiState();world.camera.fov=54;world.camera.position.set(8,7.2,12);world.camera.lookAt(0,.9,-5);world.camera.updateProjectionMatrix();}
function pause(){if(!['playing','ending'].includes(round.state))return;fromPause=round.state;round.state='paused';resetInput();uiState();}
function resume(){if(round.state!=='paused')return;round.state=fromPause;last=performance.now();uiState();}
function finish(){round.state='ending';endAge=0;attack=null;leverage.token=null;resetInput();uiState();}
function result(){round.state='result';uiState();$('#result-cleared').textContent=round.hits;$('#result-total').textContent=layout.targets.length;$('#clear-badge').textContent=round.hits===layout.targets.length?'全场清空！':`还差 ${layout.targets.length-round.hits} 个！`;$('#result-note').textContent=short?'精修短段 · 同一布局可反复试玩':`${round.elapsed.toFixed(1)} 秒 · 局号 ${seed}`;}
$('#start').onclick=start;$('#again').onclick=start;$('#new-round').onclick=()=>{seed=freshSeed();start();};$('#restart').onclick=start;$('#back-home').onclick=home;$('#quit').onclick=home;$('#pause').onclick=pause;$('#resume').onclick=resume;$('#segment').onchange=home;$('#mechanism').onchange=home;
$('#sound').onclick=()=>{muted=!muted;store.set('air-muted',muted?'1':'0');soundUI();if(!muted)unlockAudio();};
const surface=world.renderer.domElement;
surface.addEventListener('pointerdown',e=>{if(round.state!=='playing'||drag||e.button>0)return;e.preventDefault();unlockAudio();surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,goal:steerX};lastInput=time;});
surface.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){steerX=clamp(drag.goal+(e.clientX-drag.x)/innerWidth*TUNING.touchTravel,-TUNING.laneLimit,TUNING.laneLimit);lastInput=time;}});
for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{if(drag?.id===e.pointerId){drag=null;lastInput=time;}});
addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){if(round.state==='playing')e.preventDefault();keys.add(e.code);lastInput=time;}if(e.code==='Escape')round.state==='paused'?resume():pause();});addEventListener('keyup',e=>keys.delete(e.code));document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});addEventListener('blur',()=>{resetInput();pause();});
function targets(){return sources.map(s=>({id:s.id,x:s.x,z:s.z,active:s.active}));}
function nearest(){return sources.filter(s=>canReach(player,{active:s.active,x:s.x,z:s.z})).sort((a,b)=>b.z-a.z||Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];}
function hit(s,a){
 const contact=point(s),gap=world.hero.palmPosition(a.armSide).distanceTo(contact);
 if(gap>TUNING.combat.palmTolerance){events.push({kind:'contact-rejected',target:s.id,gap,time:round.elapsed});return;}
 if(!round.hit(s.id,a.heavy))return;
 firstHit??=round.elapsed;s.active=false;s.state='falling';s.age=0;s.side=a.side;s.heavy=a.heavy;s.startX=s.x;s.startZ=s.z;s.actor.cigarette.visible=false;world.clearSmoke(s.id);world.impact(contact,a.heavy);smack(a);if(a.heavy)leverage.consume(s.id,player.z);
 events.push({kind:a.heavy?'heavy-hit':'quick-hit',target:s.id,side:a.side,time:round.elapsed,palmGap:gap,finale:s.finale,smokingBeforeHit:true});
}
function attackStep(dt){
 if(!attack){const s=nearest();if(s){const heavy=!s.finale&&variant==='cut'&&leverage.token?.id===s.id,delta=s.x-player.x,side=Math.abs(delta)>.12?Math.sign(delta):Math.abs(s.x)>.4?Math.sign(s.x):(strikeSide*=-1);attack={...TUNING[heavy?'heavy':s.finale?'finale':'quick'],age:0,holdLeft:0,hit:false,heavy,side,armSide:-side,poseSide:-side,target:s};events.push({kind:'attack-start',target:s.id,time:round.elapsed,heavy});}}
 if(!attack)return;const a=attack;if(a.holdLeft>0){a.holdLeft=Math.max(0,a.holdLeft-dt);return;}const next=a.age+dt;
 if(!a.hit&&next>=a.impact){a.age=a.impact;a.hit=true;world.hero.pose(time,{run:1,lean:-heroLean,attack:a,target:point(a.target)});const s=a.target;if(s.active&&canReach(player,{active:true,x:s.x,z:s.z})){hit(s,a);a.holdLeft=a.hold;}}
 else a.age=next;if(a.age>=a.duration)attack=null;
}
function updatePeople(dt){
 for(const s of [...sources]){
  if(s.active&&s.z>player.z+.55&&round.state==='playing'){s.active=false;round.missed++;events.push({kind:'passed',target:s.id,time:round.elapsed});}
  if(s.state==='smoking'){s.actor.pose(round.elapsed);s.actor.smokingPose(round.elapsed,s.phase,s.pose);world.emitSmoke(s,null,dt);}
  else{
   s.age+=dt;const t=Math.max(0,s.age-TUNING.combat.takeoff),duration=s.heavy?.68:.52,u=Math.min(1,t/duration),dir=s.finale?Math.sign(s.x||s.side):Math.abs(s.x)>1.8?-Math.sign(s.x):s.side,throwDistance=s.finale?1.15:s.heavy?1.6:1.0;
   s.actor.root.position.x=clamp(s.startX+dir*throwDistance*(1-Math.pow(1-u,2)),-3.5,3.5);s.actor.root.position.z=s.startZ-(s.fall===1?1.0:.65)*u;
   s.actor.root.position.y=t<duration?Math.sin(u*Math.PI)*(s.heavy?1.0:.65):.20;
   s.actor.root.rotation.z=s.fall===1?dir*.25*u:dir*1.40*u;s.actor.root.rotation.x=s.fall===1?-1.40*u:-.18*u;s.actor.root.rotation.y=(s.pose-1)*.13+(s.fall===2?dir*1.1*u:0);
   s.actor.pose(time,{hitAge:s.age,hitSide:s.side,heavy:s.heavy});if(u>=1){s.state='down';s.actor.legs[0].knee.rotation.x=.55;s.actor.arms[0].elbow.rotation.x=-.8;}
  }
  if(s.z>player.z+TUNING.retainBehind&&round.state==='playing'){world.removeActor(s.actor);sources.splice(sources.indexOf(s),1);}
 }
 for(const b of [...background]){b.actor.pose(time,{activity:b.type==='chat'?'chat':''});if(TUNING.startZ-b.d>player.z+TUNING.retainBehind&&round.state==='playing'){world.removeActor(b.actor);background.splice(background.indexOf(b),1);}}
}
function followCamera(snap=false,dt=.016){const c=TUNING.camera,goal=new T.Vector3(player.x*c.lateralFollow,c.height,player.z+c.back);if(snap)world.camera.position.copy(goal);else world.camera.position.lerp(goal,1-Math.exp(-dt*8));world.camera.lookAt(player.x*.15,c.lookHeight,player.z-c.lookAhead);}
function updateHUD(){$('#cleared').textContent=round.hits;$('#total').textContent=layout.targets.length;$('#route-fill').style.width=round.distance/layout.length*100+'%';$('#stage-note').textContent=!short&&round.distance>LEVEL.finaleStart-6&&round.distance<LEVEL.finaleStart+6?round.distance<LEVEL.finaleStart?'前方加速 · 准备开掌':'加速！一路扇过去':'';$('#steer-hint').style.opacity=round.elapsed<4?'1':'0';}
function frame(now){requestAnimationFrame(frame);const elapsed=Math.max(0,(now-last)/1000);last=Math.max(last,now);if(document.hidden)return;const dt=['paused','result'].includes(round.state)?0:Math.min(elapsed,.05);time+=dt;
 if(round.state==='playing'){
  const left=keys.has('KeyA')||keys.has('ArrowLeft'),right=keys.has('KeyD')||keys.has('ArrowRight');if(left||right){steerX=clamp(steerX+((right?1:0)-(left?1:0))*TUNING.keyboardSpeed*dt,-TUNING.laneLimit,TUNING.laneLimit);lastInput=time;}
  // Very mild centre assist only after the player enters the narrow finale corridor.
  if(!short&&round.distance>LEVEL.finaleStart-3&&Math.abs(steerX)<.95&&!drag&&time-lastInput>.3)steerX=T.MathUtils.damp(steerX,0,3,dt);
  const isBoost=!short&&round.distance>=LEVEL.finaleStart;if(isBoost&&!boosted){boosted=true;events.push({kind:'boost-start',time:round.elapsed,distance:round.distance});tone(260,.22,.055,620);}
  const before=player.x;player=movementStep(player,dt,steerX,runSpeed(round.distance,short));round.elapsed+=dt;round.distance=Math.min(layout.length,TUNING.startZ-player.z);heroLean=dt?(player.x-before)/TUNING.lateralSpeed/dt:0;
  for(const s of sources)if(s.active&&s.motion){s.x=s.baseX+Math.sin(round.elapsed*TUNING.generation.motionRate+s.phase)*s.motion;s.actor.root.position.x=s.x;}
  leverage.update(player,targets(),round.elapsed,variant==='cut'&&round.distance<LEVEL.finaleStart);fillRoute();world.hero.root.position.set(player.x,0,player.z);world.hero.root.rotation.y=Math.PI;attackStep(dt);world.hero.pose(time,{run:isBoost?1.22:1,lean:-heroLean,prepared:leverage.token?1:0,prepSide:-(leverage.token?.side||1),attack,target:attack?point(attack.target):null});updatePeople(dt);followCamera(false,dt);updateHUD();if(frameTimes.length<4000)frameTimes.push(elapsed*1000);world.sampleFrame(elapsed*1000);if(round.distance>=layout.length)finish();
 }else if(round.state==='home'){updatePeople(dt);world.hero.pose(time);}else if(round.state==='ending'){endAge+=dt;updatePeople(dt);world.hero.pose(time);if(endAge>=TUNING.endingSeconds)result();}
 world.cutaway(player.z);world.updateEffects(dt);world.render();if(round.state==='playing')maxDraws=Math.max(maxDraws,world.renderer.info.render.calls);
}
addEventListener('resize',()=>{world.resize();if(round.state!=='home'){world.camera.fov=innerWidth<700?TUNING.camera.portraitFov:TUNING.camera.landscapeFov;world.camera.updateProjectionMatrix();}});
function challengeUrl(){const u=new URL(location.href);u.search='';u.searchParams.set('seed',seed);return u.href;}
$('#share').onclick=async()=>{const data={title:'这一巴掌，为了空气',text:`清风东站，清除 ${round.hits} / ${layout.targets.length} 个烟源。${round.hits===layout.targets.length?'全场清空！':'再爽一局！'}`,url:challengeUrl()};try{if(navigator.share){await navigator.share(data);return;}await navigator.clipboard.writeText(data.text+'\n'+data.url);toast('战绩与链接已复制');}catch(e){if(e.name!=='AbortError')toast('可保存战绩，或复制浏览器地址分享');}};
$('#save-card').onclick=()=>{const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');x.fillStyle='#eef2f3';x.fillRect(0,0,1080,1440);x.fillStyle='#243e51';x.fillRect(0,0,1080,360);x.fillStyle='#f0f3ed';x.font='bold 76px sans-serif';x.fillText('这一巴掌，',80,160);x.fillText('为了空气。',80,260);x.fillStyle='#294c62';x.textAlign='center';x.font='44px sans-serif';x.fillText('这一路，空气好多了！',540,530);x.font='bold 180px sans-serif';x.fillText(`${round.hits} / ${layout.targets.length}`,540,790);x.font='42px sans-serif';x.fillText('个烟源已清除',540,900);x.font='bold 64px sans-serif';x.fillText(round.hits===layout.targets.length?'全场清空！':`还差 ${layout.targets.length-round.hits} 个！`,540,1130);x.font='26px sans-serif';x.fillText('清风东站 · 第一关',540,1320);c.toBlob(b=>{if(!b)return;const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=`清风东站-清除${round.hits}个烟源.png`;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);});};
for(const z of [-3,-51,-99])world.noSmoking(-4.05,z);
function smokingSnapshot(s){const p=s.actor.smokePoints(),a=s.actor.cigarette.localToWorld(new T.Vector3(.07,-.13,.045)).project(world.camera),b=s.actor.cigarette.localToWorld(new T.Vector3(.42,-.13,.045)).project(world.camera);return{id:s.id,depth:player.z-s.z,phase:p.phase,exhaling:p.exhaling,tip:p.tip.toArray(),mouth:p.mouth.toArray(),cigarettePixels:Math.hypot((a.x-b.x)*innerWidth/2,(a.y-b.y)*innerHeight/2),smoke:world.smokePool.filter(p=>p.life>0&&p.id===s.id).map(p=>p.type)};}
window.airGame={snapshot:()=>({version:TUNING.version,state:round.state,variant,short,seed,boosted,courseId:layout.id,layout:layout.targets.map(t=>({...t})),routeLength:layout.length,settings:TUNING,elapsed:round.elapsed,distance:round.distance,player:{...player},steerX,dragging:!!drag,hits:round.hits,total:layout.targets.length,clearedIds:[...round.cleared],heavyHits:round.heavyHits,missed:round.missed,firstHitSeconds:firstHit,leverage:leverage.token?{...leverage.token}:null,attack:attack?{target:attack.target.id,heavy:attack.heavy,side:attack.side,age:attack.age,impact:attack.impact}:null,events:[...events],actors:world.actors.length,maxActors,maxSources,maxDraws,drawCalls:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles,geometryCount:world.renderer.info.memory.geometries,textureCount:world.renderer.info.memory.textures,frameMs:frameTimes.slice(-500),hero:{screenHeight:(()=>{world.hero.root.updateMatrixWorld(true);const top=world.hero.root.localToWorld(new T.Vector3(0,2.22,0)).project(world.camera),bottom=world.hero.root.localToWorld(new T.Vector3(0,0,0)).project(world.camera);return Math.abs(top.y-bottom.y)/2;})(),skinnedArms:world.hero.arms.every(a=>a.mesh.isSkinnedMesh)},targets:sources.filter(s=>s.active).map(s=>({id:s.id,worldX:s.x,worldZ:s.z,depth:player.z-s.z,finale:s.finale,hard:s.hard,motion:s.motion})),background:background.map(b=>({id:b.id,kind:b.type,smoking:!!b.actor.cigarette})),smokers:sources.filter(s=>s.active).map(smokingSnapshot),responses:sources.filter(s=>s.state!=='smoking').map(s=>({id:s.id,fall:s.fall,heavy:s.heavy,age:s.age,y:s.actor.root.position.y,state:s.state,cigaretteVisible:s.actor.cigarette.visible,smoke:world.smokePool.filter(p=>p.life>0&&p.id===s.id).length}))})};
home();$('#start').disabled=false;$('#start').textContent='开打';show('#loading-note',false);requestAnimationFrame(frame);
