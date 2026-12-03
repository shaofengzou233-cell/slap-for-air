import { World, T } from './world.js';
import { clamp,powerFromGesture,launchDirection,segmentDistance,seededRandom,Round } from './mechanics.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const show=(s,v=true)=>$(s).classList.toggle('hidden',!v);
let world;
try{world=new World($('#world'));}catch(e){show('#load-error');$('#error-message').textContent='三维场景未能启动，请使用支持 WebGL 的浏览器打开。';throw e;}
const round=new Round();round.state='home';
let mode=new URLSearchParams(location.search).get('mode')==='arcade'?'arcade':'fps';
const inputSeed=Number(new URLSearchParams(location.search).get('seed'));
const seed=inputSeed>0&&Number.isFinite(inputSeed)?inputSeed>>>0:Math.floor(Math.random()*0xffffffff);
let rand=seededRandom(seed),skin='mint',target=null,gesture=null,pending=null,attack=null,chainSerial=0,wave=0,waveTimer=0;
let comboUntil=0,toastTimer=0,shake=0,hitStop=0,flash=0,totalTime=0,last=performance.now(),hudAt=0,autoGale=0;
let chainCounts=new Map(),flyTexts=[],muted=false,audio=null;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('reduced-motion',reduceMotion);
const ray=new T.Raycaster(),mouse=new T.Vector2(),ground=new T.Plane(new T.Vector3(0,1,0),0),look=new T.Vector3(0,1.35,-4),camGoal=new T.Vector3(),v=new T.Vector3();
const canvas=$('#effects'),ctx=canvas.getContext('2d');
const safeStore={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
muted=safeStore.get('air-muted')==='1';skin=['mint','gold','coral'].includes(safeStore.get('air-skin'))?safeStore.get('air-skin'):'mint';
function syncSound(){ $('#sound').textContent=muted?'♫̸':'♪';$('#sound').setAttribute('aria-label',muted?'开启音效':'关闭音效'); }
syncSound();
function unlockAudio(){if(muted)return;try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
function tone(freq,dur=.1,gain=.08,type='sine',delay=0){if(muted||!audio)return;const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur);}
function smack(power,chain=1){if(muted||!audio)return;const dur=.09+power*.08,buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*dur),audio.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,3);const n=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();n.buffer=buffer;filter.type='lowpass';filter.frequency.value=1300+power*2800;gain.gain.value=.25+power*.23;n.connect(filter);filter.connect(gain);gain.connect(audio.destination);n.start();tone(95+power*40,.13,.17,'triangle');tone(460+chain*80,.12,.04,'sine',.04);}
function swish(){tone(220,.12,.035,'triangle');}
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2300);}
function resize(){world.resize();canvas.width=innerWidth*devicePixelRatio;canvas.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);}
addEventListener('resize',resize);resize();
function chooseMode(value){mode=value;$$('[data-mode]').forEach(b=>{b.classList.toggle('selected',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));});$('#mode-instruction').textContent=mode==='fps'?'自动靠近烟源 · 按住蓄力 · 划动松手':'按住烟源 · 划动定方向 · 撞飞一整排';}
function chooseSkin(s){skin=s;world.setSkin(s);safeStore.set('air-skin',s);$$('[data-skin]').forEach(b=>{b.classList.toggle('selected',b.dataset.skin===s);b.setAttribute('aria-pressed',String(b.dataset.skin===s));});$('#skin-name').textContent={mint:'清风腕带',gold:'金色手环',coral:'珊瑚护腕'}[s];}
$$('[data-mode]').forEach(b=>b.onclick=()=>chooseMode(b.dataset.mode));$$('[data-skin]').forEach(b=>b.onclick=()=>chooseSkin(b.dataset.skin));chooseMode(mode);chooseSkin(skin);
$('#sound').onclick=()=>{muted=!muted;safeStore.set('air-muted',muted?'1':'0');syncSound();if(!muted){unlockAudio();tone(600);}};
$('#start').onclick=start;$('#again').onclick=start;$('#pause').onclick=pause;$('#resume').onclick=resume;$('#quit').onclick=home;$('#back-home').onclick=home;
$('#gale-dots').innerHTML='<i></i>'.repeat(8);
function spawnWave(demo=false){
  wave++;const base=mode==='fps'&&!demo?clamp(world.camera.position.z-5,-13,0):-1;
  for(let row=0;row<4;row++)for(let col=0;col<3;col++){
    const x=(col-1)*2.5+(rand()-.5)*.55,z=base-row*2.35+(rand()-.5)*.4;
    const idx=row*3+col;let type=idx===8?'heavy':idx===5?'runner':idx===10?'puffer':'normal';
    const p=world.createPerson(x,z,type);p.phase=rand()*6;p.mesh.rotation.y=Math.PI+(rand()-.5)*.3;
  }
  for(let i=0;i<6;i++){const p=world.createPerson((i%2?1:-1)*(5.2+rand()*.4),base-Math.floor(i/2)*3.8,'normal',true);p.mesh.rotation.y=i%2?-.6:.6;}
  if(!demo&&wave>1){toast('新一批烟源出现 · 清风行动继续');tone(540,.1,.05);}
}
function start(){
  unlockAudio();tone(500,.1,.06);tone(720,.16,.06,'sine',.11);
  world.clearPeople();rand=seededRandom(seed);round.reset(mode);target=null;gesture=null;pending=null;attack=null;chainSerial=0;chainCounts.clear();wave=0;waveTimer=0;autoGale=0;flyTexts=[];shake=0;hitStop=0;comboUntil=0;flash=0;
  world.camera.position.set(0,1.7,5);look.set(0,1.35,-2);world.camera.lookAt(look);world.camera.fov=mode==='fps'?65:55;world.camera.updateProjectionMatrix();
  if(mode==='arcade'){world.camera.position.set(0,25,12);look.set(0,0,-5);}
  spawnWave();target=nearest();
  document.body.classList.add('playing');show('#home',false);show('#hud');show('#play-bottom');show('#pause');show('#result',false);show('#pause-screen',false);show('#combo',false);show('#crosshair',mode==='fps');show('#target-label',mode==='fps');
  $('#mode-badge').textContent=mode==='fps'?'亲手，来一掌 / 第一视角':'一掌，全飞走 / 俯视连锁';
  $('#play-instruction').textContent=mode==='fps'?'按住蓄力 · 划动决定方向 · 松手打飞':'按住烟源 · 划动决定方向 · 松手连锁';
  toast(mode==='fps'?'正在靠近烟源。按住蓄力，划动后松手！':'按住一个烟源，朝其他烟源划动！');updateHud();
}
function home(){round.state='home';cancelGesture();attack=null;pending=null;world.clearPeople();wave=0;rand=seededRandom(seed);spawnWave(true);document.body.classList.remove('playing');show('#home');for(const s of ['#hud','#play-bottom','#pause','#result','#pause-screen','#crosshair','#target-label','#combo'])show(s,false);world.targetRing.visible=false;world.hand.visible=false;world.camera.fov=55;world.camera.position.set(12.5,7.7,16);look.set(1,1,-7);world.camera.lookAt(look);world.camera.updateProjectionMatrix();}
function pause(){if(round.state!=='playing')return;round.state='paused';cancelGesture();pending=null;show('#pause-screen');}
function resume(){if(round.state!=='paused')return;round.state='playing';last=performance.now();show('#pause-screen',false);}
function finish(){round.state='finished';updateHud();cancelGesture();pending=null;attack=null;world.hand.visible=false;world.targetRing.visible=false;show('#result');for(const s of ['#play-bottom','#crosshair','#target-label','#pause','#combo'])show(s,false);$('#result-score').textContent=round.score.toLocaleString();$('#result-saved').textContent=round.saved;$('#result-chain').textContent=round.maxChain;$('#result-hits').textContent=round.hits;$('#result-title').textContent=round.hits>20?'这一掌，清风满站。':round.hits>0?'这一掌，真解气。':'下一掌，轮到你。';$('#result-subtitle').textContent=round.hits>0?'你让赶路的人，呼吸得更轻松。':'按住蓄力、划动松手，就能打飞烟源。';const key='air-best-'+mode,best=Number(safeStore.get(key))||0;if(round.score>best)safeStore.set(key,round.score);$('#best-score').textContent=(round.score>best?'刷新个人纪录 · ':'个人最佳 · ')+Math.max(best,round.score).toLocaleString()+' 分';tone(523,.18,.05);tone(659,.18,.05,'sine',.15);tone(784,.35,.06,'sine',.3);}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(round.state==='playing')pause();else if(round.state==='paused')resume();}if(e.code==='Space'&&round.state==='playing'&&!e.repeat){e.preventDefault();if(!pending&&!attack&&target)requestSlap(target,.75,0,-50);}});
function nearest(){let best=null,dist=Infinity;for(const p of world.people){if(!p.active)continue;const d=p.mesh.position.distanceTo(world.camera.position);if(d<dist){best=p;dist=d;}}return best;}
function pickTarget(x,y){mouse.set(x/innerWidth*2-1,-y/innerHeight*2+1);ray.setFromCamera(mouse,world.camera);const active=world.people.filter(p=>p.active);const hits=ray.intersectObjects(active.map(p=>p.mesh),true);if(hits.length){let obj=hits[0].object;while(obj.parent&&obj.parent!==world.scene)obj=obj.parent;return active.find(p=>p.mesh===obj);}
  // Forgiving screen-space picking: fingers do not need to hit a tiny mesh.
  let chosen=null,best=mode==='arcade'?65:100;for(const p of active){const n=p.mesh.position.clone();n.y=1.1;n.project(world.camera);if(n.z>1||n.z< -1)continue;const d=Math.hypot((n.x+1)*innerWidth/2-x,(1-n.y)*innerHeight/2-y);if(d<best){best=d;chosen=p;}}return chosen;
}
function groundPoint(x,y){mouse.set(x/innerWidth*2-1,-y/innerHeight*2+1);ray.setFromCamera(mouse,world.camera);const point=new T.Vector3();return ray.ray.intersectPlane(ground,point)?point:null;}
const surface=world.renderer.domElement;
surface.addEventListener('pointerdown',e=>{
  if(round.state!=='playing'||gesture||pending||attack||e.button>0)return;e.preventDefault();unlockAudio();
  const selected=pickTarget(e.clientX,e.clientY);if(selected)target=selected;if(!target?.active)target=nearest();
  if(mode==='arcade'&&!selected){toast('先按住一个正在冒烟的人');return;}if(!target)return;
  surface.setPointerCapture(e.pointerId);gesture={id:e.pointerId,x:e.clientX,y:e.clientY,endX:e.clientX,endY:e.clientY,start:performance.now(),target};document.body.classList.add('dragging');
});
surface.addEventListener('pointermove',e=>{if(!gesture||e.pointerId!==gesture.id)return;gesture.endX=e.clientX;gesture.endY=e.clientY;});
surface.addEventListener('pointerup',e=>{if(!gesture||e.pointerId!==gesture.id)return;const g=gesture;const dx=e.clientX-g.x,dy=e.clientY-g.y;const power=powerFromGesture((performance.now()-g.start)/1000,Math.hypot(dx,dy));requestSlap(g.target,power,dx,dy,g);cancelGesture();});
surface.addEventListener('pointercancel',cancelGesture);surface.addEventListener('lostpointercapture',()=>{if(gesture)cancelGesture();});
function cancelGesture(){gesture=null;world.aimArrow.visible=false;document.body.classList.remove('dragging');}
function directionFor(dx,dy,g){
  if(mode==='arcade'){
    if(g&&Math.hypot(dx,dy)>18){const a=groundPoint(g.x,g.y),b=groundPoint(g.x+dx,g.y+dy);if(a&&b){const d=b.sub(a);d.y=0;d.normalize();return{x:d.x,z:d.z};}}
    return launchDirection(dx,dy,{x:0,z:-1},'arcade');
  }
  const forward=world.camera.getWorldDirection(new T.Vector3());forward.y=0;forward.normalize();return launchDirection(dx,dy,forward);
}
function requestSlap(p,power,dx,dy,g){if(round.state!=='playing'||!p?.active||pending||attack)return;target=p;pending={target:p,power,dir:directionFor(dx,dy,g)};if(mode==='fps'&&Math.hypot(world.camera.position.x-p.mesh.position.x,world.camera.position.z-p.mesh.position.z)>3.6)toast('锁定烟源 · 靠近后自动出掌');}
function beginAttack(){attack={...pending,age:0,hit:false};pending=null;swish();}
function launch(p,dir,power,id,fromGale=false){
  if(!p.active||round.state!=='playing')return;
  if(p.hp>1&&power<.85&&!fromGale){p.hp--;p.mesh.rotation.z=.23;world.burst(p.mesh.position.clone().add(new T.Vector3(0,1.5,0)),'#e2c5a0',8);smack(power);toast('护甲拍掉了！再来一掌，或蓄满直接打飞');shake=.08;hitStop=.025;return;}
  const chain=(chainCounts.get(id)||0)+1;chainCounts.set(id,chain);p.active=false;p.flying=true;p.age=0;p.chainId=id;p.chain=chain;p.power=power;p.chainImmune=new Set();
  p.vel.set(dir.x*(9+power*9),3.2+power*3,dir.z*(9+power*9));p.spin.set(2+rand()*5,(rand()-.5)*5,dir.x*4+(rand()-.5)*3);
  const points=round.hit(power,chain);if(fromGale)round.energy--;
  for(const s of world.smokePool)if(s.life>0&&s.mesh.position.distanceTo(p.mesh.position)<3){s.life=0;s.mesh.visible=false;}
  world.burst(p.mesh.position.clone().add(new T.Vector3(0,1.25,0)),chain>1?'#e7f690':'#f7d49c');world.ring(p.mesh.position);
  for(const c of world.people)if(c.citizen&&!c.rescued&&c.mesh.position.distanceTo(p.mesh.position)<5.4){c.rescued=true;round.rescue(1);world.burst(c.mesh.position.clone().add(new T.Vector3(0,1,0)),'#bcdf9b',5);}
  flyTexts.push({pos:p.mesh.position.clone().add(new T.Vector3(0,2,0)),text:'+'+points,life:1.1});
  shake=reduceMotion?.015:.055+power*.075;hitStop=reduceMotion?0:.025+power*.035;flash=.2;smack(power,chain);
  if(navigator.vibrate&&!reduceMotion)navigator.vibrate(power>.8?[20,15,30]:20);
  $('#combo strong').textContent=chain>1?`${chain} 连锁！`:power>.9?'满力一掌！':'啪！';$('#combo span').textContent=chain>1?'一掌下去，全都起飞':power>.9?'这一掌，为了空气':'乌烟瘴气，退退退';show('#combo');comboUntil=totalTime+(chain>1?.9:.55);
  if(round.energy>=8&&!autoGale)autoGale=.65;
}
function gale(){round.energy=Math.max(0,round.energy-8);const list=world.people.filter(p=>p.active).sort((a,b)=>a.mesh.position.distanceTo(world.camera.position)-b.mesh.position.distanceTo(world.camera.position)).slice(0,4);const id=++chainSerial;for(const p of list){launch(p,{x:(p.mesh.position.x>=0?.25:-.25),z:-.97},1,id,true);}world.ring(target?.mesh.position||new T.Vector3(),'#d6f9a1',true);toast('清风大招！整片烟雾，一掌清空');tone(330,.4,.1,'triangle');}
function updatePeople(dt,playing){
  for(const p of [...world.people]){
    if(p.active){
      if(playing&&p.type==='runner'){p.mesh.position.x=p.baseX+Math.sin(totalTime*1.9+p.phase)*.85;p.mesh.rotation.z=Math.sin(totalTime*5)*.04;}
      else p.mesh.rotation.z=T.MathUtils.damp(p.mesh.rotation.z,0,12,dt);
      if(p.type!=='puffer'||Math.sin(totalTime*1.4+p.phase)>.1)world.smoke(p,dt);
      p.armR.rotation.x=-1.3+Math.sin(totalTime*1.5+p.phase)*.12;
      p.shadow.position.set(p.mesh.position.x,.04,p.mesh.position.z);
    } else if(p.flying&&playing){
      p.age+=dt;const old=p.mesh.position.clone();p.vel.y-=dt*13;p.mesh.position.addScaledVector(p.vel,dt);p.mesh.rotation.x+=p.spin.x*dt;p.mesh.rotation.z+=p.spin.z*dt;p.mesh.rotation.y+=p.spin.y*dt;
      if(p.mesh.position.y<.25){p.mesh.position.y=.25;p.vel.y=Math.abs(p.vel.y)*.35;p.vel.x*=.85;p.vel.z*=.85;}
      if(Math.abs(p.mesh.position.x)>7.1&&p.age<1.1){p.mesh.position.x=clamp(p.mesh.position.x,-7.1,7.1);p.vel.x*=-.85;}
      // Swept horizontal collisions intentionally favor readable arcade chains.
      if(p.age<1.25)for(const q of world.people){if(!q.active)continue;if(segmentDistance(old.x,old.z,p.mesh.position.x,p.mesh.position.z,q.mesh.position.x,q.mesh.position.z)<.76){const len=Math.hypot(p.vel.x,p.vel.z)||1;launch(q,{x:p.vel.x/len,z:p.vel.z/len},Math.max(.55,p.power*.92),p.chainId);}}
      p.shadow.position.set(p.mesh.position.x,.04,p.mesh.position.z);p.shadow.scale.setScalar(Math.max(.3,1-p.mesh.position.y*.13));
      if(p.age>1.25){p.mesh.scale.multiplyScalar(Math.pow(.04,dt));p.shadow.scale.multiplyScalar(Math.pow(.02,dt));}if(p.age>2.5)world.removePerson(p);
    } else if(p.citizen){
      if(p.rescued){p.armL.rotation.z=.8+Math.sin(totalTime*9)*.22;p.armR.rotation.z=-.8-Math.sin(totalTime*9)*.22;p.mesh.position.y=Math.abs(Math.sin(totalTime*5+p.phase))*.1;}
      else {p.armL.rotation.z=Math.sin(totalTime*1.2+p.phase)*.06;}
    }
  }
}
function updateCamera(dt){
  if(round.state==='home'){
    world.roof.visible=false;world.hand.visible=false;camGoal.set(innerWidth<700?12:12.5,innerWidth<700?8:7.7,16);world.camera.position.lerp(camGoal,1-Math.exp(-dt*2));look.lerp(new T.Vector3(innerWidth<700?0:1,1,-7),1-Math.exp(-dt*2));world.camera.lookAt(look);return;
  }
  if(round.state!=='playing')return;
  world.hand.visible=mode==='fps';world.roof.visible=mode==='fps';
  if(mode==='fps'){
    if(!target?.active&&!attack){target=nearest();}
    if(target?.active){const pos=target.mesh.position;camGoal.set(pos.x*.96,1.68,pos.z+2.6);const d=world.camera.position.distanceTo(camGoal);world.camera.position.lerp(camGoal,Math.min(1,dt*(d>5?3:5)));v.set(pos.x,1.38,pos.z);look.lerp(v,1-Math.exp(-dt*8));}
    world.camera.lookAt(look);
    if(shake>0){world.camera.rotation.z+=(Math.random()-.5)*shake;world.camera.rotation.x+=(Math.random()-.5)*shake*.5;}
    world.camera.position.y+=reduceMotion?0:Math.sin(totalTime*7)*.008;
    const charge=gesture?powerFromGesture((performance.now()-gesture.start)/1000,Math.hypot(gesture.endX-gesture.x,gesture.endY-gesture.y)):0;
    const isMobile=innerWidth<700;
    let hx=isMobile?.16:.67,hy=isMobile?-.43:-.64,hz=-1.05,rz=-.16,ry=-.4;
    if(charge){hx+=charge*.12;hy-=charge*.06;rz-=charge*.3;hz+=charge*.12;}
    if(attack){const t=attack.age/.4;if(t<.4){const k=Math.sin(t/.4*Math.PI/2);hx-=k*(isMobile?.68:1.04);hy+=k*.42;hz-=k*.37;rz+=k*1.1;ry+=k*.8;}else{const k=Math.max(0,1-(t-.4)/.6);hx-=k*(isMobile?.68:1.04);hy+=k*.42;hz-=k*.37;rz+=k*1.1;ry+=k*.8;}}
    world.hand.position.set(hx,hy+Math.sin(totalTime*2)*.012,hz);world.hand.rotation.set(-.06,ry,rz);world.hand.scale.setScalar(isMobile?.48:.7);
  }else{
    const portrait=innerWidth<700;camGoal.set(0,portrait?24:18,portrait?10:9);world.camera.position.lerp(camGoal,1-Math.exp(-dt*8));look.lerp(new T.Vector3(0,0,-5),1-Math.exp(-dt*8));world.camera.lookAt(look);if(shake>0)world.camera.rotation.z+=(Math.random()-.5)*shake*.25;
  }
  world.targetRing.visible=!!target?.active; if(target?.active){world.targetRing.position.set(target.mesh.position.x,.06,target.mesh.position.z);world.targetRing.scale.setScalar(1+Math.sin(totalTime*4)*.05);}
  if(pending){if(!pending.target.active)pending=null;else if(mode==='arcade'||Math.hypot(world.camera.position.x-pending.target.mesh.position.x,world.camera.position.z-pending.target.mesh.position.z)<3.5)beginAttack();}
}
function updateHud(){
  $('#score').textContent=String(round.score).padStart(4,'0');$('#time').textContent=Math.ceil(round.time);$('.timer').classList.toggle('urgent',round.time<11);$('#saved').textContent=round.saved;$('#air-value').textContent=Math.round(round.air)+'%';$('#air-fill').style.width=round.air+'%';
  const p=gesture?powerFromGesture((performance.now()-gesture.start)/1000,Math.hypot(gesture.endX-gesture.x,gesture.endY-gesture.y)):.35;
  $('#power-fill').style.width=p*100+'%';$('#power-value').textContent=(p>.9?'全力':p>.6?'重掌':'轻拍')+' / '+Math.round(p*100)+'%';$('#power-caption').textContent=gesture?p>.9?'满了！松手，打飞！':'正在蓄力…':pending?'靠近中，即将出掌':'蓄满这一掌';
  $$('#gale-dots i').forEach((dot,i)=>dot.classList.toggle('on',i<round.energy));
  if(target?.active){$('#target-type').textContent={normal:'烟源已锁定',heavy:target.hp===2?'厚皮烟源 · 蓄满破防':'护甲已破 · 再来一掌',runner:'移动烟源 · 走哪打哪',puffer:'间歇烟源 · 别给他机会'}[target.type];$('#target-hint').textContent=pending?'正在靠近，马上出掌':'按住蓄力，划动松手';}
}
function drawEffects(dt){
  ctx.clearRect(0,0,innerWidth,innerHeight);
  if(gesture&&round.state==='playing'){
    const g=gesture;ctx.strokeStyle='#f6ffd0';ctx.lineWidth=3;ctx.setLineDash([5,7]);ctx.beginPath();ctx.moveTo(g.x,g.y);ctx.lineTo(g.endX,g.endY);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#173e38';ctx.lineWidth=2;ctx.beginPath();ctx.arc(g.endX,g.endY,16,0,Math.PI*2);ctx.stroke();
    const d=directionFor(g.endX-g.x,g.endY-g.y,g);world.aimArrow.visible=true;world.aimArrow.position.copy(g.target.mesh.position).y=.15;world.aimArrow.setDirection(new T.Vector3(d.x,0,d.z));world.aimArrow.setLength(1.3+powerFromGesture((performance.now()-g.start)/1000,Math.hypot(g.endX-g.x,g.endY-g.y))*2,.5,.3);
  }else world.aimArrow.visible=false;
  for(let i=flyTexts.length-1;i>=0;i--){const f=flyTexts[i];if(round.state==='playing')f.life-=dt;const p=f.pos.clone();p.y+=(1.1-f.life)*1.8;p.project(world.camera);if(p.z<1){ctx.globalAlpha=Math.min(1,f.life*2);ctx.font='800 25px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#244e3c';ctx.fillStyle='#efffae';const x=(p.x+1)*innerWidth/2,y=(1-p.y)*innerHeight/2;ctx.strokeText(f.text,x,y);ctx.fillText(f.text,x,y);ctx.globalAlpha=1;}if(f.life<=0)flyTexts.splice(i,1);}
  if(attack&&attack.age<.24&&!reduceMotion){ctx.globalAlpha=.2*(1-attack.age/.24);ctx.strokeStyle='#f4ffda';ctx.lineWidth=3;for(let i=0;i<12;i++){const a=i/12*Math.PI*2;ctx.beginPath();ctx.moveTo(innerWidth/2+Math.cos(a)*innerWidth*.36,innerHeight/2+Math.sin(a)*innerHeight*.4);ctx.lineTo(innerWidth/2+Math.cos(a)*innerWidth*.65,innerHeight/2+Math.sin(a)*innerHeight*.65);ctx.stroke();}ctx.globalAlpha=1;}
}
function frame(now){
  requestAnimationFrame(frame);const elapsed=Math.max(0,(now-last)/1000),raw=Math.min(elapsed,.05);last=now;if(document.hidden)return;const paused=round.state==='paused'||round.state==='finished';const dt=paused?0:raw;totalTime+=dt;
  if(round.state==='playing'){
    round.tick(elapsed,world.people.filter(p=>p.active).length);if(round.state==='finished'){finish();}
    else{
      if(hitStop>0){hitStop-=raw;}else{
        updatePeople(dt,true);world.updateEffects(dt);
        if(attack){attack.age+=dt;if(!attack.hit&&attack.age>.13){attack.hit=true;if(attack.target.active)launch(attack.target,attack.dir,attack.power,++chainSerial);}if(attack.age>.4)attack=null;}
        if(autoGale>0){autoGale-=dt;if(autoGale<=0){autoGale=0;gale();}}
      }
      if(!world.people.some(p=>p.active)){waveTimer+=dt;if(waveTimer>1){for(const p of [...world.people])if(p.citizen)world.removePerson(p);spawnWave();waveTimer=0;}}else waveTimer=0;
      if(totalTime>comboUntil)show('#combo',false);
    }
  }else if(round.state==='home'){updatePeople(dt,false);world.updateEffects(dt);}
  updateCamera(dt);shake=Math.max(0,shake-raw*.32);flash=Math.max(0,flash-raw*2);$('#flash').style.opacity=reduceMotion?0:flash*.35;
  if(round.state==='playing'&&now-hudAt>50){updateHud();hudAt=now;}
  drawEffects(dt);world.render();
}
function shareText(){return `我在「这一巴掌，为了空气」拿了 ${round.score} 分！打飞 ${round.hits} 个烟源，最高 ${round.maxChain} 连锁。清风东站，换你来一掌。`;}
function challengeUrl(){const url=new URL(location.href);url.search='';url.searchParams.set('mode',mode);url.searchParams.set('seed',seed);return url.href;}
$('#share').onclick=async()=>{const data={title:'这一巴掌，为了空气',text:shareText(),url:challengeUrl()};try{if(navigator.share){await navigator.share(data);return;}if(navigator.clipboard){await navigator.clipboard.writeText(data.text+'\n'+data.url);toast('战绩与挑战链接已复制');return;}throw new Error('no clipboard');}catch(e){if(e.name==='AbortError')return;const ta=document.createElement('textarea');ta.value=data.text+'\n'+data.url;ta.style.cssText='position:fixed;left:0;top:0';document.body.append(ta);ta.select();const ok=document.execCommand('copy');ta.remove();toast(ok?'战绩与挑战链接已复制':'此浏览器不支持复制，请使用保存战绩卡');}};
$('#save-card').onclick=()=>{
  const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');x.fillStyle='#edf3df';x.fillRect(0,0,1080,1440);x.fillStyle='#183f37';x.fillRect(0,0,1080,340);x.fillStyle='#d7f291';x.font='700 38px sans-serif';x.fillText('清风东站 / QINGFENG EAST',80,100);x.fillStyle='#f3f8e4';x.font='900 78px sans-serif';x.fillText('这一巴掌，',80,210);x.fillText('为了空气。',80,300);x.fillStyle='#183f37';x.font='800 175px sans-serif';x.textAlign='center';x.fillText(round.score.toLocaleString(),540,600);x.font='32px sans-serif';x.fillText('清 风 积 分',540,665);x.strokeStyle='#9bb18a';x.setLineDash([10,10]);x.beginPath();x.moveTo(80,745);x.lineTo(1000,745);x.stroke();x.setLineDash([]);[[round.saved,'守护市民'],[round.maxChain,'最高连锁'],[round.hits,'打飞烟源']].forEach(([a,b],i)=>{x.font='800 70px sans-serif';x.fillText(a,225+i*315,865);x.font='28px sans-serif';x.fillText(b,225+i*315,920);});x.fillStyle='#d3e8af';x.fillRect(80,1010,920,170);x.fillStyle='#234f3f';x.font='bold 48px sans-serif';x.fillText('换你来一掌。',540,1085);x.font='28px sans-serif';x.fillText(mode==='fps'?'第一视角 · 60秒清风行动':'俯视连锁 · 60秒清风行动',540,1140);x.fillStyle='#6b8668';x.font='24px sans-serif';x.fillText('给每个赶路的人，一口好空气。',540,1290);x.font='20px sans-serif';x.fillText('虚构车站 · 卡通街机小游戏',540,1340);c.toBlob(blob=>{if(!blob){toast('图片生成失败，请重试');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`清风东站-${round.score}分.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);toast('战绩卡已生成');});
};
// Read-only diagnostics for reproducible smoke tests; no gameplay shortcuts.
window.airGame={snapshot:()=>({state:round.state,mode,time:round.time,score:round.score,hits:round.hits,saved:round.saved,maxChain:round.maxChain,active:world.people.filter(p=>p.active).length,particles:world.particles.length,drawCalls:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles,targets:world.people.filter(p=>p.active).map(p=>{const v=p.mesh.position.clone();v.y=1;v.project(world.camera);return {type:p.type,x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,visible:v.z<1};})})};
home();requestAnimationFrame(frame);
