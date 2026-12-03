import {World,T} from './world.js?v=3.1.0';
import {clamp,powerFromGesture,Round,ROUTE_LENGTH,START_Z,END_Z,LANE_LIMIT,ACTIVE_LIMIT,PEOPLE_LIMIT,movementStep,createRoute,canReach,attackTiming,attackOutcome} from './mechanics.js?v=3.1.0';
import {PACES,PACE_IDS,getPace,COURSE,CONTROLS,COMBAT,readyChargeSeconds} from './pace-config.js?v=3.1.0';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],show=(s,v=true)=>$(s).classList.toggle('hidden',!v);
const ui=Object.fromEntries(['saved','distance','route-fill','heavy-button','heavy-fill','heavy-label','heavy-hint','rescue-note'].map(id=>[id,$('#'+id)]));
let world;try{world=new World($('#world'));}catch(e){show('#load-error');throw e;}
const round=new Round();round.state='home';const route=createRoute(),totalCitizens=route.reduce((s,r)=>s+r.wards,0);
world.finishSign.position.z=END_Z-1;
let routeIndex=0,player={x:0,z:START_Z},steerX=0,drag=null,charge=null,attack=null,queuedHeavy=null,target=null;
let totalTime=0,last=performance.now(),hudAt=0,shake=0,kick=0,toastTimer=0,cheerAge=0,cheerStarted=false,cheerBeat=0,pausedFrom='playing',rescueNoteUntil=0,impactMark=null;
let muted=false,audio=null,noiseBuffer=null,skin='mint',keys=new Set();
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const look=new T.Vector3(),camGoal=new T.Vector3(),tmp=new T.Vector3();
const canvas=$('#effects'),ctx=canvas.getContext('2d'),safeStore={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const perf={firstHit:null,firstHitGame:null,startedAt:0,finishedAt:null,pausedMs:0,pauseAt:null,wait:{approach:0,steering:0,attack:0,charging:0,queued:0},frames:[],slaps:0,autoSlaps:0,manualSlaps:0,spawned:0,maxPeople:0,maxActive:0,maxDraws:0,events:[]};
let pace=getPace(new URLSearchParams(location.search).get('pace')||safeStore.get('air-pace'));
muted=safeStore.get('air-muted')==='1';skin=['mint','gold','coral'].includes(safeStore.get('air-skin'))?safeStore.get('air-skin'):'mint';
function syncSound(){$('#sound').textContent=muted?'♫̸':'♪';$('#sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');}syncSound();
function unlockAudio(){if(muted)return;try{if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();noiseBuffer=audio.createBuffer(1,audio.sampleRate*.2,audio.sampleRate);const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/d.length*7);}if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
function tone(freq,dur=.1,gain=.06,type='sine',delay=0,end){if(muted||!audio)return;const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(end)o.frequency.exponentialRampToValueAtTime(end,t+dur);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur);}
function noise(volume=.3,cutoff=3500,delay=0){if(muted||!audio)return;const n=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();n.buffer=noiseBuffer;f.type='lowpass';f.frequency.value=cutoff;g.gain.value=volume;n.connect(f);f.connect(g);g.connect(audio.destination);n.start(audio.currentTime+delay);}
function smack(power){noise(power>COMBAT.heavyThreshold?.58:.38,power>COMBAT.heavyThreshold?4700:6100);tone(power>COMBAT.heavyThreshold?125:165,.14,power>COMBAT.heavyThreshold?.19:.11,'triangle',0,48);if(power>COMBAT.heavyThreshold){noise(.16,1700,.038);tone(64,.22,.12,'sine');}}
function clap(){noise(.12,2600);noise(.08,4300,.065);}
function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),1400);}
function resize(){world.resize();const ratio=Math.min(devicePixelRatio,1.5);canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);}addEventListener('resize',resize);resize();

function syncPaceUI(){
 $('.comparison-note').textContent=`固定 ${COURSE.length} 米 · 同样的目标和顺序`;
 $$('[data-pace]').forEach(b=>{b.classList.toggle('selected',b.dataset.pace===pace.id);b.setAttribute('aria-pressed',String(b.dataset.pace===pace.id));});
 $('#pace-details').textContent=`步速 ${pace.runSpeed} m/s · 普通掌一轮 ${(pace.quick.duration+pace.quick.hold).toFixed(2)} s · 重掌蓄满 ${pace.chargeFullSeconds.toFixed(2)} s`;
 $('#pace-name').textContent=pace.label+' · 清风到站';
 if(!$('#start').disabled)$('#start').textContent='试玩 · '+pace.label;
 for(const id of PACE_IDS){let data;try{data=JSON.parse(safeStore.get('air-tempo-last-'+COURSE.id+'-'+id));}catch{}const node=$('[data-trial="'+id+'"]');if(node)node.textContent=data?`救下 ${data.saved} 人 · ${data.elapsed.toFixed(1)} 秒`:'还没试过';}
}
function selectPace(id){if(!PACES[id])return;const restart=round.state!=='home';pace=getPace(id);safeStore.set('air-pace',id);try{const url=new URL(location.href);url.search='';url.searchParams.set('pace',id);history.replaceState(null,'',url);}catch{}syncPaceUI();if(restart)start();}
$$('[data-pace]').forEach(b=>b.onclick=()=>selectPace(b.dataset.pace));$('#restart-course').onclick=start;
function chooseSkin(s){skin=s;world.setSkin(s);safeStore.set('air-skin',s);$$('[data-skin]').forEach(b=>{b.classList.toggle('selected',b.dataset.skin===s);b.setAttribute('aria-pressed',b.dataset.skin===s);});$('#skin-name').textContent={mint:'清风腕带',gold:'金色手环',coral:'珊瑚护腕'}[s];}
$$('[data-skin]').forEach(b=>b.onclick=()=>chooseSkin(b.dataset.skin));chooseSkin(skin);
$('#sound').onclick=()=>{muted=!muted;safeStore.set('air-muted',muted?'1':'0');syncSound();if(!muted){unlockAudio();tone(600);}};
$('#start').onclick=start;$('#again').onclick=start;$('#pause').onclick=pause;$('#resume').onclick=resume;$('#quit').onclick=home;$('#back-home').onclick=home;$('#skip-cheer').onclick=result;
function fillRoute(){
 while(routeIndex<route.length&&player.z-route[routeIndex].z<COURSE.previewDistance){
  const r=route[routeIndex];if(world.people.length+r.wards+1>PEOPLE_LIMIT)break;
  const p=world.createPerson(r.x,r.z,r.type);p.routeId=r.id;p.wardIds=[];p.phase=routeIndex*.7;p.side=r.x>0?1:-1;
  for(let i=0;i<r.wards;i++){const citizen=world.createPerson((i%2?1:-1)*(3.6+(i===2?.35:0)),r.z-1.5-Math.floor(i/2)*1.1,'normal',true);citizen.citizenId=r.id+'-c'+i;citizen.guardId=r.id;citizen.phase=routeIndex+i*.9;citizen.mesh.rotation.y=i%2?-.5:.5;p.wardIds.push(citizen.citizenId);}
  routeIndex++;perf.spawned++;
 }
 perf.maxPeople=Math.max(perf.maxPeople,world.people.length);perf.maxActive=Math.max(perf.maxActive,world.people.filter(p=>p.active).length);
}
function resetInput(){drag=null;charge=null;queuedHeavy=null;keys.clear();ui['heavy-button'].classList.remove('charging');document.body.classList.remove('dragging');}
function start(){
 unlockAudio();tone(450);tone(650,.14,.04,'sine',.1);world.clearPeople();round.reset();player={x:0,z:START_Z};steerX=0;routeIndex=0;resetInput();attack=null;target=null;shake=0;kick=0;impactMark=null;cheerAge=0;cheerStarted=false;rescueNoteUntil=0;
 Object.assign(perf,{firstHit:null,firstHitGame:null,startedAt:performance.now(),finishedAt:null,pausedMs:0,pauseAt:null,wait:{approach:0,steering:0,attack:0,charging:0,queued:0},frames:[],slaps:0,autoSlaps:0,manualSlaps:0,spawned:0,maxPeople:0,maxActive:0,maxDraws:0,events:[]});fillRoute();world.camera.fov=innerWidth<700?76:65;world.camera.updateProjectionMatrix();world.camera.position.set(0,3.05,START_Z);look.set(0,1.1,START_Z-10);world.camera.lookAt(look);
 document.body.classList.add('playing');for(const id of ['#home','#result','#cheer','#pause-screen'])show(id,false);for(const id of ['#hud','#runner-controls','#pace-switch','#pause'])show(id);world.roof.visible=true;syncPaceUI();updateHud();last=performance.now();
}
function home(){round.state='home';resetInput();attack=null;world.clearPeople();player={x:0,z:START_Z};routeIndex=0;fillRoute();document.body.classList.remove('playing');show('#home');for(const id of ['#hud','#runner-controls','#pace-switch','#pause','#result','#cheer','#pause-screen'])show(id,false);world.targetRing.visible=false;world.hand.visible=false;world.roof.visible=false;world.camera.fov=55;world.camera.position.set(9,6.7,15);look.set(.5,1,-7);world.camera.lookAt(look);world.camera.updateProjectionMatrix();}
function pause(){if(!['playing','cheering'].includes(round.state))return;pausedFrom=round.state;if(pausedFrom==='playing')perf.pauseAt=performance.now();round.state='paused';resetInput();show('#pause-screen');}
function resume(){if(round.state!=='paused')return;round.state=pausedFrom;if(perf.pauseAt!==null){perf.pausedMs+=performance.now()-perf.pauseAt;perf.pauseAt=null;}last=performance.now();show('#pause-screen',false);}
function finish(){
 perf.finishedAt=performance.now();round.state='cheering';cheerAge=0;cheerBeat=0;cheerStarted=true;resetInput();attack=null;world.clearPeople();world.hand.visible=false;world.targetRing.visible=false;world.aimArrow.visible=false;impactMark=null;shake=0;kick=0;
 const count=Math.min(9,round.saved);for(let i=0;i<count;i++){const p=world.createPerson((i%5-2)*1.2,player.z-4.1-Math.floor(i/5)*1.7,'normal',true);p.rescued=true;p.phase=i*.75;}
 if(count)world.burst(new T.Vector3(0,3.4,player.z-6),'#dcefa0',24);world.camera.fov=innerWidth<700?80:64;world.camera.updateProjectionMatrix();show('#cheer');for(const id of ['#hud','#runner-controls','#pace-switch','#pause'])show(id,false);
 $('#cheer-number').textContent=round.saved;$('#cheer-message').textContent=round.saved?'谢谢你，让我们能好好呼吸。':'这一趟没来得及出手，再走一趟吧。';if(count)clap();updateHud();
}
function wallElapsed(){return Math.max(0,((perf.finishedAt??performance.now())-perf.startedAt-perf.pausedMs-(perf.pauseAt===null?0:performance.now()-perf.pauseAt))/1000);}
function result(){
 if(!['cheering','finished'].includes(round.state))return;round.state='finished';show('#cheer',false);show('#result');$('#result-saved').textContent=round.saved;$('#result-hits').textContent=round.hits;$('#result-heavy').textContent=round.heavyHits;$('#result-missed').textContent=round.missed;
 $('#result-title').textContent=round.saved?'这一路，空气好多了。':'下一趟，试着靠近烟源。';$('#result-subtitle').textContent=`${pace.label}档 · 同一段 ${ROUTE_LENGTH} 米站台 · ${route.length} 个烟源`;$('#trial-stats').textContent=`首掌 ${perf.firstHit===null?'—':perf.firstHit.toFixed(2)+' 秒'} · 跑完 ${wallElapsed().toFixed(2)} 秒`;safeStore.set('air-tempo-last-'+COURSE.id+'-'+pace.id,JSON.stringify({saved:round.saved,elapsed:wallElapsed(),firstHit:perf.firstHit}));syncPaceUI();$('#rescue-total').textContent=`本站共有 ${totalCitizens} 位待守护市民`;
 const key='air-best-tempo-'+COURSE.id+'-'+pace.id,best=Number(safeStore.get(key))||0;if(round.saved>best)safeStore.set(key,round.saved);$('#best-score').textContent=(round.saved>best?'新纪录 · ':'个人最佳 · ')+Math.max(best,round.saved)+' 人';tone(523,.18,.04);tone(659,.18,.04,'sine',.15);tone(784,.3,.04,'sine',.3);
}
function nearest(power=COMBAT.quickPower){let selected=null,depth=Infinity;for(const p of world.people){const q={active:p.active,x:p.mesh.position.x,z:p.mesh.position.z};if(!canReach(player,q,power)||p.recoil>0)continue;const d=player.z-q.z;if(d<depth){depth=d;selected=p;}}return selected;}
const surface=world.renderer.domElement;
surface.addEventListener('pointerdown',e=>{if(round.state!=='playing'||drag||e.button>0)return;e.preventDefault();unlockAudio();surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,steer:steerX};document.body.classList.add('dragging');});
surface.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;steerX=clamp(drag.steer+(e.clientX-drag.x)/innerWidth*CONTROLS.touchTravel,-LANE_LIMIT,LANE_LIMIT);});
function endDrag(e){if(drag?.id===e.pointerId){drag=null;document.body.classList.remove('dragging');}}
surface.addEventListener('pointerup',endDrag);surface.addEventListener('pointercancel',endDrag);surface.addEventListener('lostpointercapture',endDrag);
function startCharge(id){if(round.state!=='playing'||charge)return;unlockAudio();charge={id,start:performance.now()};ui['heavy-button'].classList.add('charging');}
function releaseCharge(id){if(charge?.id!==id)return;queuedHeavy={power:powerFromGesture((performance.now()-charge.start)/1000,pace),at:round.elapsed};charge=null;ui['heavy-button'].classList.remove('charging');}
ui['heavy-button'].addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();ui['heavy-button'].setPointerCapture(e.pointerId);startCharge(e.pointerId);});
ui['heavy-button'].addEventListener('pointerup',e=>releaseCharge(e.pointerId));ui['heavy-button'].addEventListener('pointercancel',()=>{charge=null;ui['heavy-button'].classList.remove('charging');});
addEventListener('keydown',e=>{if(round.state==='playing'&&['KeyA','KeyD','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)startCharge('keyboard');if(e.key==='Escape'){if(['playing','cheering'].includes(round.state))pause();else if(round.state==='paused')resume();}});addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')releaseCharge('keyboard');});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});addEventListener('blur',()=>{keys.clear();drag=null;charge=null;ui['heavy-button'].classList.remove('charging');});
function beginAttack(p,power,manual=false){
 const side=1;let aimX=0,aimY=0;
 if(p){tmp.copy(p.mesh.position);tmp.y=1.6;tmp.project(world.camera);const depth=1.47,h=Math.tan(T.MathUtils.degToRad(world.camera.fov/2))*depth;aimX=clamp(tmp.x*h*world.camera.aspect,-.8,.8);aimY=clamp(tmp.y*h,-.38,.25);}
 attack={target:p,power,side,age:0,hit:false,aimX,aimY,manual,...attackTiming(power,pace),hold:0};perf.slaps++;manual?perf.manualSlaps++:perf.autoSlaps++;noise(.055,1200);tone(210,.09,.025,'triangle',0,95);
}
function hitPerson(p,power,side){
 const outcome=attackOutcome(p.hp,power);p.hp=outcome.hp;p.recoil=COMBAT.recoilSeconds;p.recoilSide=side;
 world.clearSmoke(p.mesh.position,2.2);shake=reduceMotion?0:power>COMBAT.heavyThreshold?.018:.008;kick=reduceMotion?0:power>COMBAT.heavyThreshold?.055:.024;smack(power);if(navigator.vibrate&&!reduceMotion)navigator.vibrate(power>COMBAT.heavyThreshold?[20,12,28]:12);
 impactMark={pos:p.mesh.position.clone().add(new T.Vector3(0,1.55,.1)),life:power>COMBAT.heavyThreshold?.13:.085,heavy:power>COMBAT.heavyThreshold};
 if(perf.firstHit===null){perf.firstHit=(performance.now()-perf.startedAt-perf.pausedMs)/1000;perf.firstHitGame=round.elapsed;}
 perf.events.push({kind:outcome.launched?'launch':'stagger',target:p.routeId,power,time:round.elapsed});
 if(!outcome.launched)return;
 p.active=false;p.flying=true;p.age=0;p.power=power;p.side=side;p.vel.set(-side*(power>COMBAT.heavyThreshold?3.8:2.2),power>COMBAT.heavyThreshold?5.8:3.4,-(power>COMBAT.heavyThreshold?12:5.5));p.landed=false;
 round.hit(power);const saved=round.rescue(p.wardIds);for(const c of world.people)if(c.citizen&&c.guardId===p.routeId)c.rescued=true;
 if(saved){ui.saved.textContent=round.saved;ui.saved.classList.remove('pop');void ui.saved.offsetWidth;ui.saved.classList.add('pop');ui['rescue-note'].textContent=`${saved} 位市民可以好好呼吸了`;rescueNoteUntil=totalTime+1.05;}
}
function updateAttack(dt){
 if(!attack){if(queuedHeavy){const q=queuedHeavy;queuedHeavy=null;beginAttack(nearest(q.power),q.power,true);perf.events.push({kind:'heavy-start',time:round.elapsed,queuedSeconds:round.elapsed-q.at});}else if(!charge){const p=nearest();if(p)beginAttack(p,COMBAT.quickPower);}}
 if(!attack)return;if(attack.hold>0){attack.hold-=dt;return;}attack.age+=dt;
 if(!attack.hit&&attack.age>=attack.impact){attack.hit=true;const p=attack.target;if(p?.active&&canReach(player,{active:true,x:p.mesh.position.x,z:p.mesh.position.z},attack.power)){hitPerson(p,attack.power,attack.side);attack.hold=reduceMotion?0:attackTiming(attack.power,pace).hold;}}
 if(attack.age>=attack.duration)attack=null;
}
function updatePeople(dt,playing){
 for(const p of [...world.people]){
  if(p.active){
   if(playing&&p.mesh.position.z>player.z+.6){round.missed++;world.removePerson(p);continue;}
   p.mesh.position.y=Math.sin(totalTime*1.6+p.phase)*.006;p.armR.rotation.x=-1.45+Math.sin(totalTime*1.6+p.phase)*.035;
   if(p.recoil>0){p.recoil=Math.max(0,p.recoil-dt);world.hitPose(p,COMBAT.recoilSeconds-p.recoil,p.recoilSide);if(!p.recoil){p.body.rotation.set(0,0,0);p.body.scale.setScalar(1);p.head.rotation.set(0,0,0);p.armL.rotation.set(0,0,0);p.armR.rotation.set(-1.45,0,0);}}
   world.smoke(p,dt);
  }else if(p.flying&&playing){
   p.age+=dt;world.hitPose(p,p.age,p.side,p.power>COMBAT.heavyThreshold);
   // The shoulders react first. Feet leave the ground after the short contact phase.
   if(p.age>COMBAT.takeoffDelay){p.vel.y-=18*dt;p.mesh.position.addScaledVector(p.vel,dt);p.mesh.rotation.z=T.MathUtils.damp(p.mesh.rotation.z,p.side*.85,6,dt);p.mesh.rotation.x=T.MathUtils.damp(p.mesh.rotation.x,-.3,6,dt);
    if(Math.abs(p.mesh.position.x)>4.55){p.mesh.position.x=clamp(p.mesh.position.x,-4.55,4.55);p.vel.x=0;}
    if(p.mesh.position.y<.18&&p.vel.y<0){p.mesh.position.y=.18;if(!p.landed){p.landed=true;p.vel.y=Math.abs(p.vel.y)*.13;p.vel.z*=.45;}else{p.vel.y=0;p.vel.z*=Math.exp(-dt*4);}}
   }
   if(p.age>COMBAT.flightShrinkAt)p.mesh.scale.setScalar(p.scale*Math.max(0,1-(p.age-COMBAT.flightShrinkAt)/(COMBAT.flightEnd-COMBAT.flightShrinkAt)));if(p.age>COMBAT.flightEnd)world.removePerson(p);
  }else if(p.citizen){
   if(playing&&p.mesh.position.z>player.z+4){world.removePerson(p);continue;}if(p.rescued)world.cheerPose(p,totalTime);else{p.armL.rotation.x=-.7;p.armL.rotation.z=.25;p.head.rotation.z=.06*Math.sin(totalTime+p.phase);}
  }
 }
}
function updateCamera(dt){
 if(round.state==='home'){world.hand.visible=false;return;}if(['paused','finished'].includes(round.state))return;
 if(round.state==='cheering'){world.hand.visible=false;camGoal.set(0,2,player.z+3.3);world.camera.position.lerp(camGoal,1-Math.exp(-dt*5));look.set(0,1.1,player.z-5);world.camera.lookAt(look);return;}
 const bob=reduceMotion?0:Math.sin(totalTime*7)*.008;camGoal.set(player.x,3.05+bob,player.z+kick);world.camera.position.lerp(camGoal,1-Math.exp(-dt*20));look.set(player.x+.22,1.05,player.z-10);world.camera.lookAt(look);if(shake)world.camera.rotation.z+=Math.sin(totalTime*80)*shake;
 world.hand.visible=true;const power=charge?powerFromGesture((performance.now()-charge.start)/1000,pace):0;
 world.poseHand({timing:attack?{impact:attack.impact,duration:attack.duration}:pace.quick,charge:power,age:attack?attack.age:-1,heavy:(attack?.power||COMBAT.quickPower)>COMBAT.heavyThreshold,side:attack?.side||1,time:totalTime,mobile:innerWidth<700,aimX:attack?.aimX||0,aimY:attack?.aimY||0});
 target=nearest(charge?power:COMBAT.quickPower);world.targetRing.visible=!!target;world.targetRing.material.color.set(target?.type==='heavy'?'#e4bf6e':'#d4f0ad');if(target)world.targetRing.position.set(target.mesh.position.x,.05,target.mesh.position.z);
}
function updateHud(){
 ui.saved.textContent=round.saved;ui.distance.textContent=`${Math.round(round.distance)} / ${ROUTE_LENGTH} m`;ui['route-fill'].style.width=round.distance/ROUTE_LENGTH*100+'%';
 const power=charge?powerFromGesture((performance.now()-charge.start)/1000,pace):0;ui['heavy-fill'].style.transform=`scaleX(${power?(power-COMBAT.chargeStartPower)/(1-COMBAT.chargeStartPower):0})`;ui['heavy-label'].textContent=power>COMBAT.heavyThreshold?'松手，扇飞！':charge?'重掌蓄力中':'蓄力重掌';ui['heavy-hint'].textContent=charge?power>COMBAT.heavyThreshold?'够力了，现在就能出掌':'继续按住，马上够力':`约 ${readyChargeSeconds(pace).toFixed(2)} 秒够力 · 松手出掌`;const next=world.people.filter(p=>p.active&&p.mesh.position.z<player.z).sort((a,b)=>b.mesh.position.z-a.mesh.position.z)[0];$('#next-target').textContent=next?`下个：${next.baseX<-.5?'左侧':next.baseX>.5?'右侧':'中间'}${next.type==='heavy'?' · 壮实烟源':''}`:'保持前进，即将到站';ui['rescue-note'].style.opacity=totalTime<rescueNoteUntil?'1':'0';
}
function drawEffects(dt){
 ctx.clearRect(0,0,innerWidth,innerHeight);
 if(impactMark){impactMark.life-=dt;const v=impactMark.pos.clone().project(world.camera);if(impactMark.life>0&&v.z<1){const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;ctx.strokeStyle='#fff1cb';ctx.lineWidth=impactMark.heavy?4:2;ctx.globalAlpha=Math.min(1,impactMark.life*9);for(let i=0;i<5;i++){const a=i/5*Math.PI*2;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*24,y+Math.sin(a)*24);ctx.lineTo(x+Math.cos(a)*42,y+Math.sin(a)*42);ctx.stroke();}ctx.globalAlpha=1;}else impactMark=null;}
}
function frame(now){
 requestAnimationFrame(frame);const elapsed=Math.max(0,(now-last)/1000);last=Math.max(last,now);if(document.hidden)return;const dt=['paused','finished'].includes(round.state)?0:Math.min(elapsed,.05);totalTime+=dt;
 if(round.state==='playing'){
  const left=keys.has('KeyA')||keys.has('ArrowLeft'),right=keys.has('KeyD')||keys.has('ArrowRight');if(left||right)steerX=clamp(steerX+((right?1:0)-(left?1:0))*pace.keyboardSpeed*dt,-LANE_LIMIT,LANE_LIMIT);
  player=movementStep(player,dt,{steerX},pace);round.tick(dt,player.z);
  if(round.state==='finished')finish();else{updateAttack(dt);updatePeople(dt,true);fillRoute();const waitKind=charge?'charging':queuedHeavy&&attack?'queued':attack?'attack':world.people.some(p=>p.active&&p.mesh.position.z<player.z&&Math.abs(p.mesh.position.x-player.x)<COMBAT.quickWidth)?'approach':'steering';perf.wait[waitKind]+=dt;if(perf.frames.length<7200)perf.frames.push(elapsed*1000);world.sampleFrame(elapsed*1000);}
 }else if(round.state==='home')updatePeople(dt,false);
 else if(round.state==='cheering'){cheerAge+=dt;for(const p of world.people)world.cheerPose(p,totalTime);cheerBeat-=dt;if(cheerBeat<=0&&round.saved){clap();cheerBeat=.25;}if(cheerAge>=2.8)result();}
 updateCamera(dt);if(dt>0)world.updateEffects(dt);shake=Math.max(0,shake-dt*.22);kick=Math.max(0,kick-dt*.35);if(round.state==='playing'&&now-hudAt>60){updateHud();hudAt=now;}drawEffects(dt);world.render();if(round.state==='playing')perf.maxDraws=Math.max(perf.maxDraws,world.renderer.info.render.calls);
}
function shareText(){return `我在「这一巴掌，为了空气」的${pace.label}档守护了 ${round.saved} 位市民！走过 ${Math.round(round.distance)} 米站台，清除 ${round.hits} 个烟源。清风东站，换你来一掌。`;}
function challengeUrl(){const url=new URL(location.href);url.search='';url.searchParams.set('pace',pace.id);return url.href;}
$('#share').onclick=async()=>{const data={title:'这一巴掌，为了空气',text:shareText(),url:challengeUrl()};try{if(navigator.share){await navigator.share(data);return;}if(navigator.clipboard){await navigator.clipboard.writeText(data.text+'\n'+data.url);toast('战绩与挑战链接已复制');return;}throw new Error('no clipboard');}catch(e){if(e.name==='AbortError')return;const ta=document.createElement('textarea');ta.value=data.text+'\n'+data.url;document.body.append(ta);ta.select();const ok=document.execCommand('copy');ta.remove();toast(ok?'战绩与链接已复制':'请使用保存战绩卡');}};
$('#save-card').onclick=()=>{
 const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');x.fillStyle='#edf3df';x.fillRect(0,0,1080,1440);x.fillStyle='#183f37';x.fillRect(0,0,1080,340);x.fillStyle='#f3f8e4';x.font='900 78px sans-serif';x.fillText('这一巴掌，',80,160);x.fillText('为了空气。',80,255);x.fillStyle='#183f37';x.textAlign='center';x.font='bold 40px sans-serif';x.fillText('这一趟，我守护了',540,475);x.font='900 230px sans-serif';x.fillText(round.saved,540,740);x.font='bold 50px sans-serif';x.fillText('位市民',540,830);x.font='32px sans-serif';x.fillText(`${pace.label}档 · ${Math.round(round.distance)} 米 · ${round.hits} 个烟源已清除`,540,1000);x.fillStyle='#d3e8af';x.fillRect(80,1080,920,150);x.fillStyle='#234f3f';x.font='bold 48px sans-serif';x.fillText('换你来一掌。',540,1175);x.fillStyle='#6b8668';x.font='25px sans-serif';x.fillText('清风东站 · 给赶路的人，一口好空气。',540,1340);c.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`清风东站-守护${round.saved}人.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);toast('战绩卡已生成');});
};
window.airGame={snapshot:()=>({version:'3.1-tempo',pace:pace.id,paceLabel:pace.label,settings:pace,courseId:COURSE.id,layout:route.map(p=>({...p})),routeLength:ROUTE_LENGTH,firstHitSeconds:perf.firstHit,firstHitGameSeconds:perf.firstHitGame,waitSeconds:{...perf.wait},state:round.state,distance:round.distance,elapsed:round.elapsed,wallElapsed:wallElapsed(),saved:round.saved,hits:round.hits,heavyHits:round.heavyHits,missed:round.missed,totalCitizens,player:{...player},steerX,charging:!!charge,chargePower:charge?powerFromGesture((performance.now()-charge.start)/1000,pace):0,flying:world.people.filter(p=>p.flying).map(p=>({id:p.routeId,age:p.age,y:p.mesh.position.y,power:p.power,landed:p.landed})),attack:attack?{power:attack.power,age:attack.age,impact:attack.impact,duration:attack.duration,manual:attack.manual,targetId:attack.target?.routeId}:null,cheerStarted,cheeringCitizens:world.people.filter(p=>p.citizen&&p.rescued).length,active:world.people.filter(p=>p.active).length,people:world.people.length,spawned:perf.spawned,maxPeople:perf.maxPeople,maxActive:perf.maxActive,slaps:perf.slaps,autoSlaps:perf.autoSlaps,manualSlaps:perf.manualSlaps,events:[...perf.events],frameMs:perf.frames.slice(-240),maxDraws:perf.maxDraws,drawCalls:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles,geometryCount:world.renderer.info.memory.geometries,textureCount:world.renderer.info.memory.textures,handScale:world.hand.scale.x,targets:world.people.filter(p=>p.active).map(p=>{const v=p.mesh.position.clone();v.y=1.2;v.project(world.camera);return{id:p.routeId,type:p.type,hp:p.hp,worldX:p.mesh.position.x,worldZ:p.mesh.position.z,depth:player.z-p.mesh.position.z,wards:p.wardIds.length,x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,visible:v.z<1&&v.z> -1};})})};
home();$$('[data-pace]').forEach(b=>b.disabled=false);$('#start').disabled=false;syncPaceUI();show('#loading-note',false);requestAnimationFrame(frame);
