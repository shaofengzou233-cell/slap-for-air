import {World,T} from './world.js?v=4.0.0';
import {TUNING,LEVEL,course} from './pace-config.js?v=4.0.0';
import {clamp,movementStep,canReach,Leverage,Round} from './mechanics.js?v=4.0.0';
const $=s=>document.querySelector(s),show=(s,v=true)=>$(s).classList.toggle('hidden',!v);
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let world;try{world=new World($('#world'));}catch(e){show('#load-error');throw e;}
const query=new URLSearchParams(location.search);let variant=query.get('mechanism')==='auto'?'auto':'cut',short=query.get('segment')==='short';
$('#mechanism').value=variant;$('#segment').value=short?'short':'full';
const round=new Round(),leverage=new Leverage();let layout=course(short),player={x:0,z:TUNING.startZ},steerX=0,sources=[],routeIndex=0,attack=null,drag=null,keys=new Set();
let time=0,last=performance.now(),introAge=0,endAge=0,fromPause='playing',noticeUntil=0,notice='',staff=null,choice='',totalHelp=0,heroLean=0,firstHit=null,frameTimes=[],events=[],maxActors=0,maxDraws=0,restored={bench:0,queue:0,chat:0},strikeSide=1;
let muted=store.get('air-muted')==='1',audio=null,noiseBuffer=null,toastTimer=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function soundUI(){$('#sound').textContent=muted?'♫̸':'♪';$('#sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');}soundUI();
function unlockAudio(){if(muted)return;try{if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();noiseBuffer=audio.createBuffer(1,audio.sampleRate*.18,audio.sampleRate);const b=noiseBuffer.getChannelData(0);for(let i=0;i<b.length;i++)b[i]=(Math.random()*2-1)*Math.exp(-i/b.length*9);}audio.resume().catch(()=>{});}catch{}}
function tone(freq,dur=.12,gain=.04,end=80){if(muted||!audio)return;const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur);}
function noise(gain=.2,cutoff=4500){if(muted||!audio)return;const n=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();n.buffer=noiseBuffer;g.gain.value=gain;f.type='lowpass';f.frequency.value=cutoff;n.connect(f);f.connect(g);g.connect(audio.destination);n.start();}
function smack(heavy){noise(heavy?.48:.31,heavy?4300:6500);tone(heavy?110:185,heavy?.18:.10,heavy?.19:.10,45);if(navigator.vibrate&&!reduced)navigator.vibrate(heavy?25:10);}
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),1500);}
function resetInput(){drag=null;keys.clear();}
function uiState(){for(const id of ['home','intro','ending','hud','steer-hint','pause-screen','result','pause'])show('#'+id,false);show('#'+({home:'home',intro:'intro',playing:'hud',ending:'ending',paused:'pause-screen',result:'result'}[round.state]||'home'));if(['intro','playing','ending'].includes(round.state))show('#pause');if(round.state==='playing')show('#steer-hint');document.body.classList.toggle('playing',round.state!=='home');}
function sourcePoint(s){return new T.Vector3(s.actor.root.position.x, s.type==='heavy'?1.87:1.67, s.actor.root.position.z+.08);}
function fillRoute(){
 while(routeIndex<layout.targets.length&&layout.targets[routeIndex].d<round.distance+TUNING.previewDistance){
  const r=layout.targets[routeIndex++],actor=world.addActor(r.type,r.x,r.z),s={...r,actor,hp:r.type==='heavy'?2:1,active:true,state:'smoking',age:0,hitAge:-1,side:1,heavy:false,residents:[],counted:false,smokeAt:0};
  actor.root.rotation.y=r.x>.5?-.20:r.x<-.5?.20:0;
  const side=r.side,z=r.z-.6;
  if(r.activity==='bench')world.bench(side,z,r.wards);if(r.activity==='queue')world.queue(z,r.wards);
  for(let i=0;i<r.wards;i++){
   const originX=side*(r.activity==='bench'?4.10:3.95),originZ=z+(i-(r.wards-1)/2)*.66;
   const a=world.addActor(r.activity,side*(3.25+(i%2)*.15),originZ+.25);a.root.rotation.y=r.activity==='bench'?-side*Math.PI/2:r.activity==='queue'?-Math.PI/2:(i%2?.6:-.6);
   s.residents.push({id:r.id+'-p'+i,actor:a,originX,originZ,avoidX:a.root.position.x,avoidZ:a.root.position.z,age:0,restored:false});
  }
  sources.push(s);
 }
 maxActors=Math.max(maxActors,world.actors.length);
}
function reset(){
 world.clearActors();round.reset();leverage.reset();variant=$('#mechanism').value;short=$('#segment').value==='short';layout=course(short);player={x:0,z:TUNING.startZ};steerX=0;routeIndex=0;sources=[];attack=null;staff=null;choice='';totalHelp=layout.targets.reduce((n,t)=>n+t.wards,0);firstHit=null;events=[];frameTimes=[];maxActors=0;maxDraws=0;introAge=0;endAge=0;noticeUntil=0;restored={bench:0,queue:0,chat:0};heroLean=0;resetInput();
 world.hero.root.position.set(0,0,player.z);world.hero.root.rotation.set(0,Math.PI,0);world.hero.root.visible=true;world.finishSign.position.z=TUNING.startZ-layout.length-3;fillRoute();
 world.camera.fov=innerWidth<700?TUNING.camera.portraitFov:TUNING.camera.landscapeFov;world.camera.updateProjectionMatrix();setFollowCamera(true);last=performance.now();
}
function start(forceSkip=false){unlockAudio();reset();const seen=store.get('air-level1-intro')==='1';round.state=forceSkip||seen?'playing':'intro';if(round.state==='playing'){notice='这一次，不用你躲。';noticeUntil=time+1.4;}uiState();updateHUD();}
function begin(){if(round.state!=='intro')return;store.set('air-level1-intro','1');round.state='playing';notice='这一次，不用你躲。';noticeUntil=time+1.3;uiState();setFollowCamera(true);last=performance.now();}
function home(){reset();round.state='home';uiState();world.camera.fov=52;world.camera.position.set(10,8.5,12);world.camera.lookAt(0,.8,-5);world.camera.updateProjectionMatrix();}
function pause(){if(!['playing','intro','ending'].includes(round.state))return;fromPause=round.state;round.state='paused';resetInput();uiState();}
function resume(){if(round.state!=='paused')return;round.state=fromPause;last=performance.now();uiState();}
function end(){round.state='ending';endAge=0;attack=null;leverage.token=null;resetInput();staff=world.addActor('staff',.4,player.z-2.8);staff.root.rotation.y=.6;events.push({kind:'staff-handoff',time:round.elapsed});uiState();}
function results(){round.state='result';uiState();$('#result-saved').textContent=round.saved;for(const k of ['bench','queue','chat'])$('#result-'+k).textContent=restored[k];$('#result-message').innerHTML=round.saved?'有人坐回长椅，有人接着聊。<br>你也该去乘车了。':'站务员接手了后续处理。<br>下一趟，试着靠近持烟的人。';$('#result-choice').textContent=choice?`那次分路，你先帮了${choice==='left'?'长椅边':'排队处'}的乘客。`:short?'精修段完成 · 可在入口切换完整第一关':'你的列车，还在等你。';}
$('#start').onclick=()=>start();$('#again').onclick=()=>start(true);$('#restart').onclick=()=>start(true);$('#back-home').onclick=home;$('#quit').onclick=home;$('#pause').onclick=pause;$('#resume').onclick=resume;$('#skip-intro').onclick=begin;
$('#sound').onclick=()=>{muted=!muted;store.set('air-muted',muted?'1':'0');soundUI();if(!muted)unlockAudio();};
$('#segment').onchange=home;$('#mechanism').onchange=home;
const surface=world.renderer.domElement;
surface.addEventListener('pointerdown',e=>{if(!['playing','intro'].includes(round.state)||drag||e.button>0)return;e.preventDefault();unlockAudio();surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,goal:steerX};if(round.state==='intro')begin();});
surface.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)steerX=clamp(drag.goal+(e.clientX-drag.x)/innerWidth*TUNING.touchTravel,-TUNING.laneLimit,TUNING.laneLimit);});
for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{if(drag?.id===e.pointerId)drag=null;});
addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){if(['playing','intro'].includes(round.state))e.preventDefault();keys.add(e.code);if(round.state==='intro')begin();}if(e.code==='Escape'){if(round.state==='paused')resume();else pause();}});addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});addEventListener('blur',()=>{resetInput();pause();});
function targets(){return sources.map(s=>({id:s.id,x:s.actor.root.position.x,z:s.actor.root.position.z,active:s.active}));}
function nearest(){return sources.filter(s=>canReach(player,{active:s.active,x:s.actor.root.position.x,z:s.actor.root.position.z})&&s.hitAge>TUNING.combat.recoil||canReach(player,{active:s.active,x:s.actor.root.position.x,z:s.actor.root.position.z})&&s.hitAge<0).sort((a,b)=>b.z-a.z||Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];}
function hit(s,a){
 firstHit??=round.elapsed;smack(a.heavy);world.clearSmoke(s.id);world.impact(sourcePoint(s),a.heavy);s.hitAge=0;s.side=a.side;s.heavy=a.heavy;s.hp-=a.heavy?2:1;
 if(a.heavy)leverage.consume(s.id,player.z);
 const contact=sourcePoint(s),palm=world.hero.palmPosition(a.side);events.push({kind:a.heavy?'leverage-hit':'quick-hit',target:s.id,time:round.elapsed,side:a.side,palmGap:palm.distanceTo(contact)});
 if(s.hp>0)return;
 s.active=false;s.state='responding';s.age=0;s.startX=s.actor.root.position.x;s.startZ=s.actor.root.position.z;round.hits++;if(a.heavy)round.heavyHits++;
 if(s.tag==='choice'&&!choice){choice=s.x<0?'left':'right';events.push({kind:'route-choice',side:choice,time:round.elapsed});}
}
function attackStep(dt){
 if(!attack){const s=nearest();if(s){const heavy=variant==='cut'&&leverage.token?.id===s.id;const side=heavy?leverage.token.side:Math.abs(s.x)>.4?Math.sign(s.x):(strikeSide*=-1);attack={...TUNING[heavy?'heavy':'quick'],age:0,holdLeft:0,hit:false,heavy,side,target:s};events.push({kind:'attack-start',target:s.id,heavy,time:round.elapsed});}}
 if(!attack)return;const a=attack;
 if(a.holdLeft>0){a.holdLeft=Math.max(0,a.holdLeft-dt);return;}
 const next=a.age+dt;
 if(!a.hit&&next>=a.impact){a.age=a.impact;a.hit=true;world.hero.pose(time,{run:1,lean:heroLean,attack:a,target:sourcePoint(a.target)});const s=a.target;if(s.active&&canReach(player,{active:s.active,x:s.actor.root.position.x,z:s.actor.root.position.z})){hit(s,a);a.holdLeft=a.hold;}else events.push({kind:'missed-contact',target:s.id,time:round.elapsed});}
 else a.age=next;
 if(a.age>=a.duration)attack=null;
}
function updateSources(dt){
 for(const s of [...sources]){
  if(s.hitAge>=0)s.hitAge+=dt;
  if(s.active&&s.z>player.z+.65&&round.state==='playing'){s.active=false;round.missed++;events.push({kind:'passed',target:s.id,time:round.elapsed});}
  if(s.state==='smoking'){
   s.actor.pose(time,{hitAge:s.hitAge<.45?s.hitAge:-1,hitSide:s.side});world.emitSmoke(s,new T.Vector3(s.residents[0].actor.root.position.x,1.4,s.residents[0].actor.root.position.z),dt);
  }else{
   s.age+=dt;if(s.age>.12&&s.actor.cigarette)s.actor.cigarette.visible=false;
   const flight=Math.max(0,s.age-TUNING.combat.takeoff),out=s.heavy?Math.min(1,flight/.68):Math.min(1,flight/.34),dir=Math.abs(s.startX)>1.5?-Math.sign(s.startX):s.side;
   if(s.heavy){s.actor.root.position.x=s.startX+dir*1.5*out;s.actor.root.position.z=s.startZ-.85*out;s.actor.root.position.y=flight<.68?Math.sin(out*Math.PI)*1.1:0;s.actor.root.rotation.z=flight<.68?-dir*Math.sin(out*Math.PI)*.70:0;}
   else if(s.response==='stumble'){s.actor.root.position.z=s.startZ-.65*out;s.actor.root.position.x=s.startX+dir*.32*out;s.actor.root.position.y=flight<.34?Math.sin(out*Math.PI)*.16:0;}
   s.actor.pose(time,{hitAge:s.age<1.1?s.age:-1,hitSide:s.side,heavy:s.heavy});
   if(s.age>.55&&!s.heavy){const aside=T.MathUtils.smoothstep(s.age,.55,1.4);s.actor.root.position.x=T.MathUtils.lerp(s.startX,Math.sign(s.startX||s.side)*2.9,aside);}if(s.age>1.3){s.state='waiting';s.actor.root.rotation.y=T.MathUtils.damp(s.actor.root.rotation.y,dir*.65,4,dt);}
  }
  for(let i=0;i<s.residents.length;i++){
   const c=s.residents[i],a=c.actor;let recovered=s.state!=='smoking'&&s.age>=TUNING.combat.restoreDelay;
   if(recovered){c.age+=dt;const k=T.MathUtils.smoothstep(c.age,0,.60);a.root.position.x=T.MathUtils.lerp(c.avoidX,c.originX,k);a.root.position.z=T.MathUtils.lerp(c.avoidZ,c.originZ,k);const thanks=i===0&&s.activity!=='bench'&&c.age>.60&&c.age<1.5?c.age-.60:0;a.pose(time,{recover:k,activity:s.activity,thank:thanks,sit:s.activity==='bench'?k:0});
    if(!c.restored&&c.age>=.60){c.restored=true;round.rescue([c.id],s.id);restored[s.activity]++;events.push({kind:'passenger-restored',id:c.id,source:s.id,activity:s.activity,time:round.elapsed});notice={bench:'他们坐回长椅了。',queue:'队伍回到原来的位置。',chat:'他们可以接着聊了。'}[s.activity];noticeUntil=time+1.15;}
   }else if(round.state==='intro'&&s.id==='s01'){
    const k=T.MathUtils.smoothstep(introAge,.45,1.8);a.root.position.x=T.MathUtils.lerp(c.originX,c.avoidX,k);a.root.position.z=c.originZ+.25*k;a.pose(time,{affected:introAge>.4,sit:1-k});
   }else a.pose(time,{affected:true,activity:s.activity});
  }
  if(s.z>player.z+TUNING.retainBehind&&round.state==='playing'){
   world.removeActor(s.actor);for(const c of s.residents)world.removeActor(c.actor);sources.splice(sources.indexOf(s),1);
  }
 }
}
function setFollowCamera(snap=false,dt=.016){
 const c=TUNING.camera,target=new T.Vector3(player.x*c.lateralFollow,c.height,player.z+c.back);if(snap)world.camera.position.copy(target);else world.camera.position.lerp(target,1-Math.exp(-dt*7));world.camera.lookAt(player.x*.14,c.lookHeight,player.z-c.lookAhead);
}
function cameraStep(dt){
 if(round.state==='home'||round.state==='paused'||round.state==='result')return;
 if(round.state==='intro'){world.camera.position.set(-1.2,6.2,12.5);world.camera.lookAt(-1.1,.7,-1.8);return;}
 if(round.state==='ending'){const goal=new T.Vector3(1.6,9,TUNING.startZ-layout.length+15.5);world.camera.position.lerp(goal,1-Math.exp(-dt*2));world.camera.lookAt(1.6,.6,TUNING.startZ-layout.length+1.2);return;}
 setFollowCamera(false,dt);
}
function updateHUD(){
 $('#saved').textContent=round.saved;$('#route-fill').style.width=round.distance/layout.length*100+'%';$('#rescue-note').textContent=notice;$('#rescue-note').style.opacity=time<noticeUntil?'1':'0';$('#chapter-note').textContent=!short&&round.distance>65&&round.distance<78?'先帮长椅边，还是排队处？':'';$('#steer-hint').style.opacity=round.elapsed<5.5?'1':'0';
}
function frame(now){
 requestAnimationFrame(frame);const elapsed=Math.max(0,(now-last)/1000);last=Math.max(last,now);if(document.hidden)return;const dt=['paused','result'].includes(round.state)?0:Math.min(elapsed,.05);time+=dt;
 if(round.state==='playing'){
  const left=keys.has('KeyA')||keys.has('ArrowLeft'),right=keys.has('KeyD')||keys.has('ArrowRight');if(left||right)steerX=clamp(steerX+((right?1:0)-(left?1:0))*TUNING.keyboardSpeed*dt,-TUNING.laneLimit,TUNING.laneLimit);
  const before=player.x;player=movementStep(player,dt,steerX);round.elapsed+=dt;round.distance=Math.min(layout.length,TUNING.startZ-player.z);heroLean=dt?(player.x-before)/TUNING.lateralSpeed/dt:0;
  leverage.update(player,targets(),round.elapsed,variant==='cut');fillRoute();world.hero.root.position.set(player.x,0,player.z);world.hero.root.rotation.y=Math.PI;attackStep(dt);
  world.hero.pose(time,{run:1,lean:heroLean,prepared:leverage.token?1:0,prepSide:leverage.token?.side||1,attack,target:attack?sourcePoint(attack.target):null});updateSources(dt);updateHUD();if(frameTimes.length<4000)frameTimes.push(elapsed*1000);world.sampleFrame(elapsed*1000);
  if(round.distance>=layout.length)end();
 }else if(round.state==='intro'){introAge+=dt;updateSources(dt);world.hero.pose(time);if(introAge>=TUNING.introSeconds)begin();}
 else if(round.state==='home'){updateSources(dt);world.hero.pose(time);}
 else if(round.state==='ending'){
  endAge+=dt;updateSources(dt);staff.pose(time,{staff:1});
  if(endAge>2.0){player.x=T.MathUtils.damp(player.x,4.1,2,dt);player.z-=dt*.7;world.hero.root.position.set(player.x,0,player.z);world.hero.root.rotation.y=-Math.PI/2;world.hero.pose(time,{run:.45});}else world.hero.pose(time);
  if(endAge>TUNING.endingSeconds)results();
 }
 cameraStep(dt);world.cutaway(player.z);world.updateEffects(dt);world.render();if(round.state==='playing')maxDraws=Math.max(maxDraws,world.renderer.info.render.calls);
}
function resize(){world.resize();if(round.state!=='home'){world.camera.fov=innerWidth<700?TUNING.camera.portraitFov:TUNING.camera.landscapeFov;world.camera.updateProjectionMatrix();}}addEventListener('resize',resize);
function challengeUrl(){const u=new URL(location.href);u.search='';return u.href;}
$('#share').onclick=async()=>{const data={title:'这一巴掌，为了空气',text:`这一趟，让 ${round.saved} 位乘客不用再躲。清风东站，这一次不用你躲。`,url:challengeUrl()};try{if(navigator.share){await navigator.share(data);return;}await navigator.clipboard.writeText(data.text+'\n'+data.url);toast('这一趟与链接已复制');}catch(e){if(e.name!=='AbortError')toast('可以保存回执，或复制浏览器地址分享');}};
$('#save-card').onclick=()=>{const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');x.fillStyle='#eef3e3';x.fillRect(0,0,1080,1440);x.fillStyle='#1d5154';x.fillRect(0,0,1080,360);x.fillStyle='#f5f7e8';x.font='bold 76px sans-serif';x.fillText('这一巴掌，',80,160);x.fillText('为了空气。',80,260);x.fillStyle='#234f48';x.textAlign='center';x.font='38px sans-serif';x.fillText('这一趟，让',540,510);x.font='bold 220px sans-serif';x.fillText(round.saved,540,760);x.font='bold 52px sans-serif';x.fillText('位乘客不用再躲。',540,880);x.font='30px sans-serif';x.fillText('坐回长椅 · 回到队伍 · 继续聊天',540,1080);x.font='34px sans-serif';x.fillText('这里交给我们，你去乘车吧。',540,1220);x.font='25px sans-serif';x.fillText('清风东站 · 第一关',540,1350);c.toBlob(b=>{if(!b)return;const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=`清风东站-${round.saved}位乘客不用再躲.png`;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);});};
for(const z of [-1,-24,-54,-84,-112,-143])world.noSmoking(-3.8,z);
world.sign(world.stage,'先帮哪一边？','长椅边                          排队处',4.1,.65,0,3.5,TUNING.startZ-70,'#2d6060','#eef4d7',58);
window.airGame={snapshot:()=>({version:TUNING.version,state:round.state,variant,short,courseId:layout.id,layout:layout.targets.map(t=>({...t})),routeLength:layout.length,settings:TUNING,elapsed:round.elapsed,distance:round.distance,player:{...player},steerX,saved:round.saved,rescuedIds:[...round.rescued],totalHelp,hits:round.hits,heavyHits:round.heavyHits,missed:round.missed,choice,restored:{...restored},firstHitSeconds:firstHit,leverage:leverage.token?{...leverage.token}:null,leverageAwards:leverage.awards,attack:attack?{target:attack.target.id,heavy:attack.heavy,side:attack.side,age:attack.age,impact:attack.impact,hold:attack.holdLeft}:null,events:[...events],actors:world.actors.length,maxActors,maxDraws,drawCalls:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles,geometryCount:world.renderer.info.memory.geometries,frameMs:frameTimes.slice(-300),staffHandoff:!!staff,hero:{position:world.hero.root.position.toArray(),bones:world.hero.arms.map(a=>a.mesh.skeleton.bones.map(b=>b.name)),skinnedArms:world.hero.arms.every(a=>a.mesh.isSkinnedMesh)},targets:sources.filter(s=>s.active).map(s=>({id:s.id,type:s.type,hp:s.hp,worldX:s.actor.root.position.x,worldZ:s.actor.root.position.z,depth:player.z-s.actor.root.position.z,tag:s.tag,wards:s.residents.length})),passengers:sources.flatMap(s=>s.residents.map(c=>({id:c.id,source:s.id,activity:s.activity,restored:c.restored,recovery:c.age,x:c.actor.root.position.x,z:c.actor.root.position.z}))),responses:sources.filter(s=>s.state!=='smoking').map(s=>({id:s.id,heavy:s.heavy,age:s.age,y:s.actor.root.position.y,state:s.state,cigaretteVisible:s.actor.cigarette?.visible}))})};
home();$('#start').disabled=false;$('#start').textContent='走这一趟';show('#loading-note',false);requestAnimationFrame(frame);
