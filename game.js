import {World,T} from './world.js?v=2.0.0';
import {clamp,powerFromGesture,launchDirection,segmentDistance,seededRandom,Round,ACTIVE_LIMIT,PEOPLE_LIMIT,movementStep,nextSpawnSlot,attackTiming} from './mechanics.js?v=2.0.0';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],show=(s,v=true)=>$(s).classList.toggle('hidden',!v);
const ui=Object.fromEntries(['score','time','saved','air-value','air-fill','power-fill','power-value','power-caption','target-type','target-hint','flash','distance','walk-toggle'].map(id=>[id,$('#'+id)]));
let world;try{world=new World($('#world'));}catch(e){show('#load-error');throw e;}
const round=new Round();round.state='home';let mode=new URLSearchParams(location.search).get('mode')==='arcade'?'arcade':'fps';
const inputSeed=Number(new URLSearchParams(location.search).get('seed'));const seed=inputSeed>0&&Number.isFinite(inputSeed)?inputSeed>>>0:Math.floor(Math.random()*0xffffffff);
let rand=seededRandom(seed),skin='mint',target=null,gesture=null,pending=null,attack=null,buffered=null,chainSerial=0,spawnSerial=0;
let totalTime=0,last=performance.now(),hudAt=0,shake=0,flash=0,comboUntil=0,toastTimer=0,autoGale=0,refillAt=0,cheerAge=0,cheerStarted=false,pausedFrom='playing',cheerBeat=0;
let muted=false,audio=null,noiseBuffer=null,hitSoundsAt=0,player={x:0,z:6},walking=true,keys=new Set(),heldMoves=new Map(),flyTexts=[],chainCounts=new Map();
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;document.body.classList.toggle('reduced-motion',reduceMotion);
const ray=new T.Raycaster(),mouse=new T.Vector2(),ground=new T.Plane(new T.Vector3(0,1,0),0),look=new T.Vector3(),camGoal=new T.Vector3(),tmp=new T.Vector3();
const canvas=$('#effects'),ctx=canvas.getContext('2d'),safeStore={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const perf={frames:[],slaps:0,latencies:[],spawned:0,maxPeople:0,maxDraws:0};
muted=safeStore.get('air-muted')==='1';skin=['mint','gold','coral'].includes(safeStore.get('air-skin'))?safeStore.get('air-skin'):'mint';
function syncSound(){$('#sound').textContent=muted?'♫̸':'♪';$('#sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');}syncSound();
function unlockAudio(){if(muted)return;try{if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();noiseBuffer=audio.createBuffer(1,audio.sampleRate*.2,audio.sampleRate);const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/d.length*7);}if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
function tone(freq,dur=.1,gain=.06,type='sine',delay=0,end){if(muted||!audio)return;const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(end)o.frequency.exponentialRampToValueAtTime(end,t+dur);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur);}
function noise(volume=.3,cutoff=3500,delay=0){if(muted||!audio)return;const n=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();n.buffer=noiseBuffer;f.type='lowpass';f.frequency.value=cutoff;g.gain.value=volume;n.connect(f);f.connect(g);g.connect(audio.destination);n.start(audio.currentTime+delay);}
function smack(power,chain=1,primary=true){if(!primary&&totalTime-hitSoundsAt<.075)return;hitSoundsAt=totalTime;noise(primary?.3+power*.3:.16,primary?5500:2300);tone(145,.15,primary?.19:.07,'triangle',0,52);if(primary&&power>.85){noise(.18,1800,.045);tone(75,.22,.12,'sine');}if(chain>1)tone(540+Math.min(chain,8)*75,.09,.025);}
function clap(){noise(.14,2400);noise(.1,4100,.06);}
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),1700);}
function resize(){world.resize();const ratio=Math.min(devicePixelRatio,1.5);canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);}addEventListener('resize',resize);resize();
function chooseMode(value){mode=value;$$('[data-mode]').forEach(b=>{b.classList.toggle('selected',b.dataset.mode===mode);b.setAttribute('aria-pressed',b.dataset.mode===mode);});$('#mode-instruction').textContent=mode==='fps'?'沿站台前进 · 轻点出掌 · 快划打重掌':'边走边清场 · 划动定方向 · 连锁打飞';}
function chooseSkin(s){skin=s;world.setSkin(s);safeStore.set('air-skin',s);$$('[data-skin]').forEach(b=>{b.classList.toggle('selected',b.dataset.skin===s);b.setAttribute('aria-pressed',b.dataset.skin===s);});$('#skin-name').textContent={mint:'清风腕带',gold:'金色手环',coral:'珊瑚护腕'}[s];}
$$('[data-mode]').forEach(b=>b.onclick=()=>chooseMode(b.dataset.mode));$$('[data-skin]').forEach(b=>b.onclick=()=>chooseSkin(b.dataset.skin));chooseMode(mode);chooseSkin(skin);
$('#sound').onclick=()=>{muted=!muted;safeStore.set('air-muted',muted?'1':'0');syncSound();if(!muted){unlockAudio();tone(600);}};
$('#start').onclick=start;$('#again').onclick=start;$('#pause').onclick=pause;$('#resume').onclick=resume;$('#quit').onclick=home;$('#back-home').onclick=home;$('#skip-cheer').onclick=result;
$('#gale-dots').innerHTML='<i></i>'.repeat(8);const dots=$$('#gale-dots i');
function fillTargets(initial=false){
 let active=world.people.filter(p=>p.active);const maxNew=initial?ACTIVE_LIMIT:5;let added=0;
 while(active.length<ACTIVE_LIMIT&&added<maxNew){
  if(world.people.length>=PEOPLE_LIMIT){const oldest=world.people.filter(p=>p.flying).sort((a,b)=>b.age-a.age)[0];if(active.length>=12||!oldest)break;world.removePerson(oldest);}
  const slot=nextSpawnSlot(active.map(p=>({active:true,x:p.mesh.position.x,z:p.mesh.position.z})),player.z,rand);if(!slot)break;
  const idx=spawnSerial++,type=idx%17===15?'heavy':idx%11===8?'runner':idx%13===10?'puffer':'normal';const p=world.createPerson(slot.x,slot.z,type);p.phase=rand()*6;p.mesh.rotation.y=.15*(rand()-.5);p.spawnAge=initial?1:0;p.mesh.scale.setScalar(initial?p.scale:.01);active.push(p);added++;perf.spawned++;
 }
 // A small recycled band of waiting passengers; rescue does not block the walking lane.
 let citizens=world.people.filter(p=>p.citizen);while(citizens.length<8&&world.people.length<PEOPLE_LIMIT){const i=citizens.length,z=player.z-2-Math.floor(i/2)*4.5-rand();const p=world.createPerson(i%2?4.05:-3.9,z,'normal',true);p.mesh.rotation.y=i%2?-.4:.4;citizens.push(p);}
 perf.maxPeople=Math.max(perf.maxPeople,world.people.length);
}
function resetInput(){cancelGesture();keys.clear();heldMoves.clear();pending=null;buffered=null;}
function start(){
 unlockAudio();tone(450);tone(690,.16,.05,'sine',.1);world.clearPeople();rand=seededRandom(seed);round.reset(mode);player={x:0,z:6};walking=true;target=null;attack=null;resetInput();chainSerial=0;spawnSerial=0;chainCounts.clear();flyTexts=[];shake=0;flash=0;autoGale=0;refillAt=0;comboUntil=0;cheerAge=0;cheerStarted=false;perf.slaps=0;perf.latencies=[];perf.spawned=0;perf.maxPeople=0;perf.maxDraws=0;perf.frames=[];
 fillTargets(true);target=nearest();world.camera.fov=mode==='fps'?(innerWidth<700?78:68):55;world.camera.updateProjectionMatrix();world.camera.position.set(0,mode==='fps'?1.7:23,mode==='fps'?6:14);look.set(0,1.3,-3);world.camera.lookAt(look);
 document.body.classList.add('playing');show('#home',false);show('#hud');show('#play-bottom');show('#move-controls');show('#pause');show('#result',false);show('#cheer',false);show('#pause-screen',false);show('#combo',false);show('#crosshair',mode==='fps');show('#target-label',mode==='fps');
 $('#mode-badge').textContent=mode==='fps'?'站台行动 / 第一视角':'站台行动 / 俯视连锁';$('#play-instruction').textContent='轻点就打 · 快划重掌 · 长按蓄力';toast('出发！轻点出掌，快划一掌打飞一排');ui['walk-toggle'].setAttribute('aria-pressed','true');updateHud();
}
function home(){round.state='home';resetInput();attack=null;world.clearPeople();player={x:0,z:6};spawnSerial=0;rand=seededRandom(seed);fillTargets(true);document.body.classList.remove('playing');show('#home');for(const s of ['#hud','#play-bottom','#move-controls','#pause','#result','#cheer','#pause-screen','#crosshair','#target-label','#combo'])show(s,false);world.targetRing.visible=false;world.hand.visible=false;world.roof.visible=false;world.camera.fov=55;world.camera.position.set(9,6.7,15);look.set(.5,1,-7);world.camera.lookAt(look);world.camera.updateProjectionMatrix();}
function pause(){if(!['playing','cheering'].includes(round.state))return;pausedFrom=round.state;round.state='paused';resetInput();show('#pause-screen');}
function resume(){if(round.state!=='paused')return;round.state=pausedFrom;last=performance.now();show('#pause-screen',false);}
function finish(){
 round.state='cheering';cheerAge=0;cheerBeat=0;cheerStarted=true;resetInput();attack=null;world.clearPeople();world.hand.visible=false;world.targetRing.visible=false;world.aimArrow.visible=false;flyTexts=[];flash=0;shake=0;
 for(let i=0;i<9;i++){const x=(i%5-2)*1.38,z=player.z-4.1-Math.floor(i/5)*2;const p=world.createPerson(x,z,'normal',true);p.rescued=true;p.phase=i*.75;}
 world.burst(new T.Vector3(0,3.5,player.z-5),'#dcefa0',50);world.camera.fov=innerWidth<700?80:64;world.camera.updateProjectionMatrix();show('#cheer');show('#hud',false);for(const s of ['#play-bottom','#move-controls','#crosshair','#target-label','#pause','#combo'])show(s,false);$('#cheer-message').textContent=round.hits?'谢谢你，这口空气舒服多了！':'下一趟清风行动，我们一起加油！';clap();tone(450,.35,.03,'sine',.1,850);updateHud();
}
function result(){if(!['cheering','finished'].includes(round.state))return;round.state='finished';show('#cheer',false);show('#result');$('#result-score').textContent=round.score.toLocaleString();$('#result-saved').textContent=round.saved;$('#result-chain').textContent=round.maxChain;$('#result-hits').textContent=round.hits;$('#result-title').textContent=round.hits>25?'这一掌，清风满站。':round.hits?'这一掌，真解气。':'下一掌，轮到你。';$('#result-subtitle').textContent=`沿站台前进 ${Math.round(6-player.z)} 米 · 谢谢你守护这趟旅程`;const key='air-best-v2-'+mode,best=Number(safeStore.get(key))||0;if(round.score>best)safeStore.set(key,round.score);$('#best-score').textContent=(round.score>best?'刷新个人纪录 · ':'个人最佳 · ')+Math.max(best,round.score).toLocaleString()+' 分';tone(523,.18,.04);tone(659,.18,.04,'sine',.15);tone(784,.3,.05,'sine',.3);}
function nearest(){let best=null,cost=Infinity;for(const p of world.people){if(!p.active||p.spawnAge<.2)continue;const dz=player.z-p.mesh.position.z,dx=p.mesh.position.x-player.x;if(dz<.6||dz>23)continue;const c=dz+Math.abs(dx)*1.1;if(c<cost){cost=c;best=p;}}return best;}
function pickTarget(x,y){mouse.set(x/innerWidth*2-1,-y/innerHeight*2+1);ray.setFromCamera(mouse,world.camera);const active=world.people.filter(p=>p.active&&p.spawnAge>.2&&p.mesh.position.z<player.z-.3&&(mode==='arcade'||player.z-p.mesh.position.z<6.2));const hits=ray.intersectObjects(active.map(p=>p.mesh),true);if(hits.length){let obj=hits[0].object;while(obj.parent&&obj.parent!==world.scene)obj=obj.parent;return active.find(p=>p.mesh===obj);}let chosen=null,best=mode==='arcade'?58:100;for(const p of active){tmp.copy(p.mesh.position);tmp.y=1.1;tmp.project(world.camera);if(tmp.z>1||tmp.z< -1)continue;const d=Math.hypot((tmp.x+1)*innerWidth/2-x,(1-tmp.y)*innerHeight/2-y);if(d<best){best=d;chosen=p;}}return chosen;}
function groundPoint(x,y){mouse.set(x/innerWidth*2-1,-y/innerHeight*2+1);ray.setFromCamera(mouse,world.camera);const point=new T.Vector3();return ray.ray.intersectPlane(ground,point)?point:null;}
function directionFor(dx,dy,g){if(mode==='arcade'){if(g&&Math.hypot(dx,dy)>18){const a=groundPoint(g.x,g.y),b=groundPoint(g.x+dx,g.y+dy);if(a&&b){const d=b.sub(a);d.y=0;d.normalize();return{x:d.x,z:d.z};}}return launchDirection(dx,dy,{x:0,z:-1},'arcade');}return launchDirection(dx,dy,{x:0,z:-1});}
const surface=world.renderer.domElement;
surface.addEventListener('pointerdown',e=>{
 if(round.state!=='playing'||gesture||e.button>0)return;e.preventDefault();unlockAudio();let selected=pickTarget(e.clientX,e.clientY);if(!selected&&mode==='arcade')return;selected=selected||nearest();target=selected;surface.setPointerCapture(e.pointerId);gesture={id:e.pointerId,x:e.clientX,y:e.clientY,endX:e.clientX,endY:e.clientY,start:performance.now(),target:selected};document.body.classList.add('dragging');
});
surface.addEventListener('pointermove',e=>{if(gesture?.id===e.pointerId){gesture.endX=e.clientX;gesture.endY=e.clientY;}});
surface.addEventListener('pointerup',e=>{if(gesture?.id!==e.pointerId)return;const g=gesture,dx=e.clientX-g.x,dy=e.clientY-g.y;requestSlap(g.target,powerFromGesture((performance.now()-g.start)/1000,Math.hypot(dx,dy)),dx,dy,g);cancelGesture();});
surface.addEventListener('pointercancel',cancelGesture);surface.addEventListener('lostpointercapture',()=>{if(gesture)cancelGesture();});
function cancelGesture(){gesture=null;world.aimArrow.visible=false;document.body.classList.remove('dragging');}
for(const b of $$('[data-move]')){b.addEventListener('pointerdown',e=>{if(round.state!=='playing')return;e.preventDefault();b.setPointerCapture(e.pointerId);heldMoves.set(e.pointerId,b.dataset.move);b.classList.add('held');});const release=e=>{heldMoves.delete(e.pointerId);b.classList.remove('held');};b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);}
ui['walk-toggle'].onclick=()=>{walking=!walking;ui['walk-toggle'].setAttribute('aria-pressed',String(walking));updateHud();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});addEventListener('blur',()=>{keys.clear();heldMoves.clear();});
addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&round.state==='playing')e.preventDefault();keys.add(e.code);if(e.key==='Escape'){if(['playing','cheering'].includes(round.state))pause();else if(round.state==='paused')resume();}if(e.code==='Space'&&round.state==='playing'&&!e.repeat)requestSlap(nearest(),.65,0,0);});addEventListener('keyup',e=>keys.delete(e.code));
function requestSlap(p,power,dx,dy,g){if(round.state!=='playing')return;if(!p?.active)p=nearest();if(!p&&mode==='arcade')return;const action={target:p,power,dir:directionFor(dx,dy,g),side:dx< -15?-1:1,requestedAt:performance.now()};if(attack){buffered=action;return;}pending=action;target=p;}
function beginAttack(){if(!pending)return;attack={...pending,age:0,hit:false,hold:0,...attackTiming(pending.power)};pending=null;perf.slaps++;tone(250,.075,.035,'triangle',0,110);}
function launch(p,dir,power,id,{primary=false,gale=false}={}){
 if(!p.active||round.state!=='playing')return;
 if(p.hp>1&&power<.85&&!gale){p.hp--;p.mesh.rotation.z=.2;world.burst(p.mesh.position.clone().add(new T.Vector3(0,1.5,0)),'#dbc4b1',8);smack(power,1,true);shake=.035;flyTexts.push({pos:p.mesh.position.clone().add(new T.Vector3(0,1.9,0)),text:'破防！',life:.7});return;}
 const chain=(chainCounts.get(id)||0)+1;chainCounts.set(id,chain);p.active=false;p.flying=true;p.age=0;p.chainId=id;p.power=power;p.vel.set(dir.x*(10+power*10),3+power*3.8,dir.z*(10+power*10));p.spin.set(3+rand()*4,(rand()-.5)*5,dir.x*5+(rand()-.5)*3);
 const points=round.hit(power,chain);if(gale)round.energy--;world.clearSmoke(p.mesh.position,3.3);world.burst(p.mesh.position.clone().add(new T.Vector3(0,1.3,0)),power>.85?'#f0d389':'#d7f1ae',primary?18:7);world.ring(p.mesh.position);
 for(const c of world.people)if(c.citizen&&!c.rescued&&c.mesh.position.distanceTo(p.mesh.position)<5.8){c.rescued=true;round.rescue(1);if(primary&&rand()>.55)flyTexts.push({pos:c.mesh.position.clone().add(new T.Vector3(0,2.1,0)),text:'好！',life:.85});}
 flyTexts.push({pos:p.mesh.position.clone().add(new T.Vector3(0,2,0)),text:'+'+points,life:.85});if(flyTexts.length>16)flyTexts.splice(0,flyTexts.length-16);
 if(primary){shake=reduceMotion?.008:.04+power*.04;flash=.16;smack(power,chain,true);if(navigator.vibrate&&!reduceMotion)navigator.vibrate(power>.85?[16,8,22]:12);}else smack(power,chain,false);
 $('#combo strong').textContent=chain>1?`${chain} 连锁！`:power>.85?'一掌，起飞！':'啪！';$('#combo span').textContent=chain>1?'别停，下一掌！':power>.85?'这一巴掌，为了空气':'这口气，顺了';show('#combo');comboUntil=totalTime+(chain>1?.55:.35);
 if(round.energy>=8&&!autoGale)autoGale=.35;
}
function gale(){round.energy=Math.max(0,round.energy-8);const list=world.people.filter(p=>p.active&&p.mesh.position.z<player.z).sort((a,b)=>b.mesh.position.z-a.mesh.position.z).slice(0,5),id=++chainSerial;for(const p of list)launch(p,{x:p.mesh.position.x>0?.14:-.14,z:-.99},1,id,{gale:true});world.ring(new T.Vector3(player.x,0,player.z-3),'#d6f9a1',true);toast('清风掌！这一片，一起飞');tone(150,.3,.09,'triangle',0,45);}
function updateAttack(dt){
 if(pending){if(!pending.target?.active)pending.target=nearest();if(!pending.target||mode==='arcade'||player.z-pending.target.mesh.position.z<6.1)beginAttack();else{player.z-=Math.min(dt*11,Math.max(0,player.z-pending.target.mesh.position.z-5.8));}}
 if(!attack)return;
 if(attack.hold>0){attack.hold-=dt;return;}
 attack.age+=dt;if(!attack.hit&&attack.age>=attack.impact){attack.hit=true;let p=attack.target?.active?attack.target:nearest();if(p){launch(p,attack.dir,attack.power,++chainSerial,{primary:true});perf.latencies.push(performance.now()-attack.requestedAt);attack.hold=reduceMotion?0:attack.power>.85?.045:.015;}}
 if(attack.age>=attack.duration){attack=null;if(buffered){pending=buffered;buffered=null;}}
}
function updatePeople(dt,playing){
 for(const p of [...world.people]){
  if(p.active){
   if(playing&&(p.mesh.position.z>player.z+1.5||p.mesh.position.z<player.z-30)){if(p===target)target=null;world.removePerson(p);continue;}
   p.spawnAge+=dt;if(p.spawnAge<.3)p.mesh.scale.setScalar(p.scale*Math.min(1,p.spawnAge/.3));else p.mesh.scale.setScalar(p.scale);
   if(playing&&p.type==='runner'){p.mesh.position.x=p.baseX+Math.sin(totalTime*1.6+p.phase)*.45;}
   p.mesh.rotation.z=T.MathUtils.damp(p.mesh.rotation.z,0,15,dt);p.mesh.position.y=Math.sin(totalTime*2+p.phase)*.012;
   if(p.type!=='puffer'||Math.sin(totalTime*1.5+p.phase)>.15)world.smoke(p,dt);p.armR.rotation.x=-1.35+Math.sin(totalTime*2+p.phase)*.06;
  }else if(p.flying&&playing){
   p.age+=dt;const oldX=p.mesh.position.x,oldZ=p.mesh.position.z;p.vel.y-=dt*15;p.mesh.position.addScaledVector(p.vel,dt);p.mesh.rotation.x+=p.spin.x*dt;p.mesh.rotation.z+=p.spin.z*dt;p.mesh.rotation.y+=p.spin.y*dt;
   if(p.mesh.position.y<.15){p.mesh.position.y=.15;p.vel.y=Math.abs(p.vel.y)*.32;p.vel.x*=.9;p.vel.z*=.9;}
   if(Math.abs(p.mesh.position.x)>5.6&&p.age<.9){p.mesh.position.x=clamp(p.mesh.position.x,-5.6,5.6);p.vel.x*=-.8;}
   if(p.age<.85&&(chainCounts.get(p.chainId)||0)<9)for(const q of world.people){if(!q.active||q.spawnAge<.35)continue;if(segmentDistance(oldX,oldZ,p.mesh.position.x,p.mesh.position.z,q.mesh.position.x,q.mesh.position.z)<.82){const len=Math.hypot(p.vel.x,p.vel.z)||1;launch(q,{x:p.vel.x/len,z:p.vel.z/len},Math.max(.6,p.power*.9),p.chainId);}}
   if(p.age>1){p.mesh.scale.setScalar(p.scale*Math.max(0,1-(p.age-1)/.65));}if(p.age>1.65)world.removePerson(p);
  }else if(p.citizen){
   if(playing&&p.mesh.position.z>player.z+5){world.removePerson(p);continue;}
   if(p.rescued)world.cheerPose(p,totalTime);else p.armL.rotation.z=Math.sin(totalTime*1.4+p.phase)*.04;
  }
 }
}
function updateMovement(dt){const moves=[...heldMoves.values()];const blocked=world.people.some(p=>p.active&&Math.abs(p.mesh.position.x-player.x)<.9&&player.z-p.mesh.position.z>0&&player.z-p.mesh.position.z<2.5);player=movementStep(player,dt,{left:keys.has('KeyA')||keys.has('ArrowLeft')||moves.includes('left'),right:keys.has('KeyD')||keys.has('ArrowRight')||moves.includes('right'),forward:!blocked&&(keys.has('KeyW')||keys.has('ArrowUp')),back:keys.has('KeyS')||keys.has('ArrowDown'),walking:walking&&!blocked,charging:!!gesture});}
function updateCamera(dt){
 if(round.state==='home'){world.roof.visible=false;world.hand.visible=false;return;}
 if(round.state==='paused'||round.state==='finished')return;
 if(round.state==='cheering'){world.hand.visible=false;world.roof.visible=true;camGoal.set(0,1.7,player.z+(innerWidth<700?3:1.5));world.camera.position.lerp(camGoal,1-Math.exp(-dt*5));look.set(0,1.2,player.z-4.8);world.camera.lookAt(look);return;}
 world.hand.visible=mode==='fps';world.roof.visible=mode==='fps';target=gesture?.target?.active?gesture.target:pending?.target?.active?pending.target:nearest();
 if(mode==='fps'){
  const bob=reduceMotion?0:Math.sin(totalTime*8)*.011*(walking?1:0);camGoal.set(player.x,1.7+bob,player.z);world.camera.position.lerp(camGoal,1-Math.exp(-dt*18));look.set(player.x+(innerWidth<700?1.05:.3),1.43,player.z-10);world.camera.lookAt(look);
  if(shake&&!reduceMotion){world.camera.rotation.z+=Math.sin(totalTime*85)*shake;world.camera.rotation.x+=Math.cos(totalTime*75)*shake*.3;}
  const charge=gesture?powerFromGesture((performance.now()-gesture.start)/1000,Math.hypot(gesture.endX-gesture.x,gesture.endY-gesture.y)):0;
  world.poseHand({charge,age:attack?attack.age:-1,power:attack?.power||.48,side:attack?.side||1,time:totalTime,mobile:innerWidth<700});
 }else{camGoal.set(player.x*.5,innerWidth<700?22:18,player.z+7);world.camera.position.lerp(camGoal,1-Math.exp(-dt*10));look.set(0,0,player.z-8);world.camera.lookAt(look);}
 world.targetRing.visible=!!target?.active;if(target?.active)world.targetRing.position.set(target.mesh.position.x,.05,target.mesh.position.z);
}
function updateHud(){
 ui.score.textContent=String(round.score).padStart(4,'0');ui.time.textContent=Math.ceil(round.time);$('.timer').classList.toggle('urgent',round.time<11);ui.saved.textContent=round.saved;ui['air-value'].textContent=Math.round(round.air)+'%';ui['air-fill'].style.width=round.air+'%';ui.distance.textContent=`${Math.max(0,Math.round(6-player.z))} m`;
 const p=gesture?powerFromGesture((performance.now()-gesture.start)/1000,Math.hypot(gesture.endX-gesture.x,gesture.endY-gesture.y)):.48;ui['power-fill'].style.width=p*100+'%';ui['power-value'].textContent=(p>.85?'重掌':p>.65?'猛掌':'快掌')+' / '+Math.round(p*100)+'%';ui['power-caption'].textContent=gesture?p>.85?'松手，让他起飞！':'这一掌，正在蓄力':pending?'踏步上前，即刻出掌':'轻点即出掌';ui['walk-toggle'].textContent=walking?'行进中 · 暂停脚步':'继续前进';dots.forEach((d,i)=>d.classList.toggle('on',i<round.energy));
 if(target?.active){ui['target-type'].textContent={normal:'烟源就在前面',heavy:target.hp===2?'厚皮烟源 · 快划重掌':'已经破防 · 再来一掌',runner:'移动烟源 · 直接打',puffer:'间歇烟源 · 直接打'}[target.type];ui['target-hint'].textContent='轻点出掌，划动决定方向';}
}
function drawEffects(dt){
 ctx.clearRect(0,0,innerWidth,innerHeight);if(gesture&&round.state==='playing'){
  const g=gesture;ctx.strokeStyle='#f4ffd1';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(g.x,g.y);ctx.lineTo(g.endX,g.endY);ctx.stroke();ctx.beginPath();ctx.arc(g.endX,g.endY,15,0,Math.PI*2);ctx.stroke();const d=directionFor(g.endX-g.x,g.endY-g.y,g);world.aimArrow.visible=mode==='arcade';world.aimArrow.position.copy(g.target.mesh.position).y=.13;world.aimArrow.setDirection(new T.Vector3(d.x,0,d.z));world.aimArrow.setLength(2,.45,.3);
 }else world.aimArrow.visible=false;
 for(let i=flyTexts.length-1;i>=0;i--){const f=flyTexts[i];f.life-=dt;const p=f.pos.clone();p.y+=(.85-f.life)*1.3;p.project(world.camera);if(p.z<1&&p.z> -1){ctx.globalAlpha=Math.min(1,f.life*3);ctx.font='800 24px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#1a453c';ctx.fillStyle='#f0ffaf';const x=(p.x+1)*innerWidth/2,y=(1-p.y)*innerHeight/2;ctx.strokeText(f.text,x,y);ctx.fillText(f.text,x,y);ctx.globalAlpha=1;}if(f.life<=0)flyTexts.splice(i,1);}
 if(attack?.hit&&attack.age<attack.impact+.1&&!reduceMotion){ctx.globalAlpha=.28;ctx.strokeStyle='#fff4cd';ctx.lineWidth=attack.power>.85?5:2;for(let i=0;i<7;i++){const a=i/7*Math.PI*2;ctx.beginPath();ctx.moveTo(innerWidth/2+Math.cos(a)*innerWidth*.25,innerHeight/2+Math.sin(a)*innerHeight*.25);ctx.lineTo(innerWidth/2+Math.cos(a)*innerWidth*.6,innerHeight/2+Math.sin(a)*innerHeight*.6);ctx.stroke();}ctx.globalAlpha=1;}
}
function frame(now){
 requestAnimationFrame(frame);const elapsed=Math.max(0,(now-last)/1000);last=now;if(document.hidden)return;const dt=['paused','finished'].includes(round.state)?0:Math.min(elapsed,.05);totalTime+=dt;
 if(round.state==='playing'){
  round.tick(elapsed,world.people.filter(p=>p.active).length);if(round.state==='finished')finish();else{
   updateMovement(dt);updateAttack(dt);updatePeople(dt,true);refillAt-=dt;if(refillAt<=0){fillTargets();refillAt=.18;}
   if(autoGale>0){autoGale-=dt;if(autoGale<=0){autoGale=0;gale();}}
   if(totalTime>comboUntil)show('#combo',false);
   if(perf.frames.length<3600)perf.frames.push(elapsed*1000);world.sampleFrame(elapsed*1000);
  }
 }else if(round.state==='home')updatePeople(dt,false);
 else if(round.state==='cheering'){
  cheerAge+=elapsed;for(const p of world.people)world.cheerPose(p,totalTime);cheerBeat-=dt;if(cheerBeat<=0){clap();cheerBeat=.22;}
  if(cheerAge>=2.8)result();
 }
 updateCamera(dt);if(dt>0)world.updateEffects(dt);shake=Math.max(0,shake-dt*.6);flash=Math.max(0,flash-dt*3);ui.flash.style.opacity=reduceMotion?0:flash*.3;
 if(round.state==='playing'&&now-hudAt>80){updateHud();hudAt=now;}
 drawEffects(dt);world.render();if(round.state==='playing')perf.maxDraws=Math.max(perf.maxDraws,world.renderer.info.render.calls);
}
function shareText(){return `我在「这一巴掌，为了空气」拿了 ${round.score} 分！打飞 ${round.hits} 个烟源，最高 ${round.maxChain} 连锁。清风东站，换你来一掌。`;}
function challengeUrl(){const url=new URL(location.href);url.search='';url.searchParams.set('mode',mode);url.searchParams.set('seed',seed);return url.href;}
$('#share').onclick=async()=>{const data={title:'这一巴掌，为了空气',text:shareText(),url:challengeUrl()};try{if(navigator.share){await navigator.share(data);return;}if(navigator.clipboard){await navigator.clipboard.writeText(data.text+'\n'+data.url);toast('战绩与挑战链接已复制');return;}throw new Error('no clipboard');}catch(e){if(e.name==='AbortError')return;const ta=document.createElement('textarea');ta.value=data.text+'\n'+data.url;ta.style.cssText='position:fixed;left:0;top:0';document.body.append(ta);ta.select();const ok=document.execCommand('copy');ta.remove();toast(ok?'战绩与挑战链接已复制':'此浏览器不支持复制，请使用保存战绩卡');}};
$('#save-card').onclick=()=>{
  const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');x.fillStyle='#edf3df';x.fillRect(0,0,1080,1440);x.fillStyle='#183f37';x.fillRect(0,0,1080,340);x.fillStyle='#d7f291';x.font='700 38px sans-serif';x.fillText('清风东站 / QINGFENG EAST',80,100);x.fillStyle='#f3f8e4';x.font='900 78px sans-serif';x.fillText('这一巴掌，',80,210);x.fillText('为了空气。',80,300);x.fillStyle='#183f37';x.font='800 175px sans-serif';x.textAlign='center';x.fillText(round.score.toLocaleString(),540,600);x.font='32px sans-serif';x.fillText('清 风 积 分',540,665);x.strokeStyle='#9bb18a';x.setLineDash([10,10]);x.beginPath();x.moveTo(80,745);x.lineTo(1000,745);x.stroke();x.setLineDash([]);[[round.saved,'守护市民'],[round.maxChain,'最高连锁'],[round.hits,'打飞烟源']].forEach(([a,b],i)=>{x.font='800 70px sans-serif';x.fillText(a,225+i*315,865);x.font='28px sans-serif';x.fillText(b,225+i*315,920);});x.fillStyle='#d3e8af';x.fillRect(80,1010,920,170);x.fillStyle='#234f3f';x.font='bold 48px sans-serif';x.fillText('换你来一掌。',540,1085);x.font='28px sans-serif';x.fillText(mode==='fps'?'第一视角 · 60秒清风行动':'俯视连锁 · 60秒清风行动',540,1140);x.fillStyle='#6b8668';x.font='24px sans-serif';x.fillText('给每个赶路的人，一口好空气。',540,1290);x.font='20px sans-serif';x.fillText('虚构车站 · 卡通街机小游戏',540,1340);c.toBlob(blob=>{if(!blob){toast('图片生成失败，请重试');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`清风东站-${round.score}分.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);toast('战绩卡已生成');});
};
window.airGame={snapshot:()=>({version:'2.0-platform',state:round.state,mode,time:round.time,score:round.score,hits:round.hits,saved:round.saved,maxChain:round.maxChain,player:{...player},walking,cheerStarted,cheerAge,cheeringCitizens:world.people.filter(p=>p.citizen&&p.rescued).length,active:world.people.filter(p=>p.active).length,people:world.people.length,spawned:perf.spawned,drawCalls:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles,quality:world.quality,pixelRatio:world.renderer.getPixelRatio(),geometryCount:world.renderer.info.memory.geometries,textureCount:world.renderer.info.memory.textures,slaps:perf.slaps,latencies:[...perf.latencies],frameMs:[...perf.frames.slice(-240)],maxPeople:perf.maxPeople,maxDraws:perf.maxDraws,targets:world.people.filter(p=>p.active).map(p=>{const v=p.mesh.position.clone();v.y=1.1;v.project(world.camera);return{type:p.type,x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,visible:v.z<1&&v.z> -1};})})};
home();requestAnimationFrame(frame);
