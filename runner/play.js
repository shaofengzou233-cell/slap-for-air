import {dressRunner} from './model.js?v=19.1.0';
import {T,World} from '../world.js?v=18.0.0';
import {TUNING,runSpeed,boostProgress} from '../pace-config.js?v=17.0.0';
import {clamp,movementStep} from '../mechanics.js?v=17.0.0';
import {sweptHand} from '../contact.js?v=17.0.0';
import {JUMP,isJumpGesture,jumpHeight} from '../second-chapter.js?v=17.0.0';
import {setLook,aim} from './look.js?v=19.2.0';
import {fitCast,hold,reaction,passenger} from './cast.js?v=19.2.0';
import {contact,fall,unlock} from '../sprint/feedback.js?v=19.0.0';

const get=id=>document.getElementById(id);
const world=new World(get('world')),hero=world.hero;
setLook(world);
const classic=new URLSearchParams(location.search).get('classic')==='1';
if(classic)get('tag').textContent='清风东站 · 原版模型';
const syncRunner=classic?()=>{}:dressRunner(hero);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const boost={...TUNING.boost,start:155};
// A late lateral cut may start a slap until the near face of the target
// reaches the runner. Keep the powered finale's original wind-up gate.
const contactInset=.10;
const finaleMinDepth=.72;
const finish=203;
const route=[];
function group(start,gap,positions){
 positions.forEach((x,i)=>route.push({x,d:start+i*gap}));
}
group(5.2,3.5,[.94,-.86,1.02,-1.04,.91]);
group(26,3.65,[1.52,2.4,3.13,2.14]);
group(46,3.25,[-1.32,-2.36,-3.18,-2.12,-1.14]);
group(67,3.7,[-.93,.91,-1.05,1.14,.14,1.88,2.7]);
group(99,4.25,[1.75,.4,-1.25,-2.18,-3.14,-2.5,-1.35]);
group(134,3.25,[.86,1.95,2.9,2.02,1.12]);
for(let i=0;i<14;i++){
 const center=Math.sin(i*.78)*.42;
 route.push({x:center-.78,d:159+3.06*i},{x:center+.78,d:159.32+3.06*i});
}
const targets=route.map(({x,d},index)=>{
 const style=(index*5+Math.floor(index/5))%3;
 const actor=world.addActor('normal',x,TUNING.startZ-d,style);
 const model=fitCast(actor,style);
 return {index,id:index,active:true,style,actor,model,proxy:model.background(),d,baseX:x,z:TUNING.startZ-d,phase:(index*1.46)%3.5};
});
const passengers=[3,8,14,19,27,30,38,45].map((index,i)=>{
 const source=targets[index],side=Math.sign(source.baseX);
 const style=3+i%3;
 const offset=i<6?11.3:13.8;
 const lane=[3.3,3.42,3.35,3.8,3.48,3.52,3.8,3.9][i];
 const actor=world.addActor(['queue','bench','phone'][style-3],side*lane,source.z-offset);
 return {actor,source,side,style,lane,offset,model:fitCast(actor,style)};
});
const canvas=world.renderer.domElement;
const keys=new Set();
let ready=0,drag=null,goal=0,player,elapsed,distance,stride,jumpAt,chain,hits,strongHits;
let state='intro',last=performance.now(),lastImpact,swings,previousHands,momentum;
function release(){
 keys.clear();drag=null;
}
function reset(){
 release();
 ready=goal=elapsed=distance=stride=chain=hits=strongHits=momentum=0;
 lastImpact=jumpAt=-Infinity;
 player={x:0,z:TUNING.startZ};
 swings=[null,null];previousHands=[null,null];
 hero.setTemporaryPalm(1);
 hero.root.rotation.set(0,Math.PI,0);
 hero.root.position.set(0,0,TUNING.startZ);
 for(const t of targets){
  t.lastBody=null;t.hit=false;t.passed=false;t.x=t.baseX;
  t.smokeAt=t.puffAt=0;
  t.actor.cigarette.visible=true;
  t.actor.root.rotation.set(0,(t.style-1)*.21,0);
  t.actor.root.position.set(t.x,0,t.z);
  t.actor.pose(0);
 }
 for(const p of passengers)p.actor.root.position.set(p.side*p.lane,0,p.source.z-p.offset);
 for(const puff of world.smokePool)puff.life=0;
 for(const fx of world.impacts)fx.life=0;
 world.cameraKick=0;
 get('hits').textContent='0';
 get('total').textContent='/ '+targets.length;
 get('power').hidden=true;
}
function screen(next){
 state=next;release();
 get('intro').hidden=next!=='intro';
 get('modal').hidden=!['paused','done'].includes(next);
 get('pause').hidden=get('hud').hidden=get('progress').hidden=next!=='playing';
 get('resume').hidden=next!=='paused';
 get('stats').hidden=next!=='done';
 get('heading').textContent=next==='done'?'站台冲刺完成':'暂停';
 get('retry').className=next==='done'?'primary':'secondary';
 if(next==='done'){
  get('score').textContent=hits+' / '+targets.length;
  get('details').textContent='清除 '+hits+' 个烟源 · '+strongHits+' 次重掌';
 }
 last=performance.now();
}
function start(){
 unlock();reset();screen('playing');
}
function pause(){if(state==='playing')screen('paused');}
function resume(){if(state==='paused'){unlock();screen('playing');}}
get('start').onclick=get('retry').onclick=start;
get('pause').onclick=pause;
get('resume').onclick=resume;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('blur',pause);
function jump(){
 if(state==='playing'&&elapsed-jumpAt>=JUMP.seconds)jumpAt=elapsed;
}
function steer(x){goal=clamp(x,-TUNING.laneLimit,TUNING.laneLimit);}
canvas.addEventListener('pointerdown',e=>{
 if(state!=='playing'||drag||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,goal,anchorX:e.clientX,anchorY:e.clientY};
});
canvas.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 const dx=e.clientX-drag.anchorX,dy=e.clientY-drag.anchorY;
 if(isJumpGesture(dx,dy)){
  jump();drag={id:e.pointerId,x:e.clientX,goal,anchorX:e.clientX,anchorY:e.clientY};return;
 }
 if(Math.abs(dx)>28||dy>20){drag.anchorX=e.clientX;drag.anchorY=e.clientY;}
 steer(drag.goal+(e.clientX-drag.x)/innerWidth*TUNING.touchTravel);
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
 canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
}
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'){state==='paused'?resume():pause();return;}
 if(state!=='playing')return;
 if(['ArrowLeft','ArrowRight','ArrowUp','Space','KeyA','KeyD'].includes(e.code))e.preventDefault();
 if(!e.repeat&&(e.code==='Space'||e.code==='ArrowUp'))jump();
 keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));

function swingAt(t,side,speed){
 const depth=player.z-t.z;
 const timing=t.d>=boost.start?TUNING.finale:TUNING.quick;
 const impact=clamp((depth-.83)/speed+TUNING.simulationStep,.01,timing.impact);
 return {target:t,side,age:0,prepare:Math.min(timing.prepare,impact*.36),impact,duration:timing.duration,
  targetPoint:new T.Vector3(t.x,1.4,t.z+contactInset)};
}
function strike(t,swing,point){
 t.hit=true;t.at=elapsed;t.side=swing.side;
 chain=elapsed-lastImpact<.63?chain+1:1;
 lastImpact=elapsed;
 t.strong=chain%4===0||t.index===targets.length-1;
 hits++;
 if(t.strong)strongHits++;
 if(swing.target===t)swing.contact=swing.targetPoint.clone();
 t.actor.cigarette.visible=false;
 world.clearSmoke(t.index);
 contact(world,point,t.side,t.strong,hits);
 momentum=t.strong?1:.33;
}
function attacks(dt,speed,air,effort){
 const ahead=targets.filter(t=>!t.hit&&!t.passed&&t.d-distance<5.4);
 const size=hero.temporaryPalm??1;
 const reach=TUNING.combat.width+1.9*(size-1);
 const raised=ahead.some(t=>t.d-distance<(size>1?3.8:2.96)&&t.d-distance>-.5&&Math.abs(t.x-player.x)<2.05+1.30*(size-1));
 ready=T.MathUtils.damp(ready,raised?1:0,raised?26:15,dt);
 for(let i=0;i<2;i++){
  const side=i===0?-1:1;
  const swing=swings[i];
  if(swing){
   if(swing.age>=swing.duration||(!swing.contact&&(swing.target.passed||swing.target.hit)))swings[i]=null;
  }
  if(!swings[i]){
   const candidate=ahead.find(t=>Math.sign(t.x-player.x||1)===side&&
    Math.abs(t.x-player.x)<=reach&&t.d-distance>=(t.d>=boost.start?finaleMinDepth:contactInset)&&
    t.d-distance<TUNING.combat.reach+.80*(size-1)&&
    Math.hypot(t.x-player.x,t.d-distance)<TUNING.combat.maxPlanar+2.1*(size-1)&&
    !swings.some(s=>s?.target===t));
   if(candidate)swings[i]=swingAt(candidate,side,speed);
  }
  const a=swings[i];
  if(a){
   if(!a.contact)a.targetPoint.x=a.target.x;
   a.age=a.age<a.impact?Math.min(a.impact,a.age+dt):a.age+dt;
  }
 }
 hero.rig.position.z=0;
 hero.pose(elapsed,{run:effort,stridePhase:stride,groundedStride:true,ready,swings,
  jumpProgress:(elapsed-jumpAt)/JUMP.seconds,jumpOffset:air,jumpLead:1});
 const near=ahead.filter(t=>Math.abs(t.x-player.x)<2.65+1.3*(size-1)&&Math.abs(t.d-distance)<2.55+.75*(size-1));
 const bodies=near.map(t=>t.actor.torsoVolumes(air>.12));
 for(let i=0;i<2;i++){
  const side=i?1:-1;
  if(!swings[i]&&ready<=.72){previousHands[i]=null;continue}
  const hand=hero.handVolumes(side);
  for(let j=0;j<near.length;j++){
   const t=near[j];
   if(t.hit)continue;
   const hit=sweptHand(previousHands[i]??hand,hand,t.lastBody??bodies[j],bodies[j]);
   if(!hit)continue;
   if(!swings[i]){swings[i]=swingAt(t,side,speed);swings[i].age=swings[i].impact;}
   strike(t,swings[i],hit.point);
  }
  previousHands[i]=hand;
 }
 near.forEach((t,j)=>t.lastBody=bodies[j]);
 for(const t of ahead){
  if(t.d-distance<-.63){t.passed=true;chain=0;}
 }
}
function step(dt){
 const left=keys.has('ArrowLeft')||keys.has('KeyA'),right=keys.has('ArrowRight')||keys.has('KeyD');
 if(left||right)steer(goal+(Number(right)-Number(left))*TUNING.keyboardSpeed*dt);
 const speed=runSpeed(distance,false,boost);
 player=movementStep(player,dt,goal,speed);
 distance=TUNING.startZ-player.z;
 elapsed+=dt;
 const amount=boostProgress(distance,false,boost);
 stride+=dt*T.MathUtils.lerp(14,boost.cadence,amount);
 const air=jumpHeight(elapsed-jumpAt);
 hero.root.position.set(player.x,air,player.z);
 hero.setTemporaryPalm(1+.62*amount);
 for(const t of targets){
  if(t.hit||t.passed||t.d-distance>40)continue;
  if(t.d>=99&&t.d<130){
   t.x=t.baseX+Math.sin((elapsed-t.d/TUNING.speed)*2.4)*(t.index%2?1.4:-1.4);
   t.actor.root.position.x=t.x;
  }
 }
 attacks(dt,speed,air,1+amount*boost.runEffort);
 momentum*=Math.exp(-dt*22);
 if(distance>=finish)screen('done');
}
function people(dt){
 for(const t of targets){
  const depth=t.d-distance;
  if(depth>42||depth< -14)continue;
  const far=depth>14;
  t.proxy.visible=far;
  t.model.skin.visible=!far;
  if(far)continue;
  if(t.hit){fall(t,elapsed);reaction(t,elapsed);t.model.sync();continue;}
  const moving=t.d>=99&&t.d<130;
  t.actor.pose(elapsed,{run:moving?.5:0});
  t.actor.smokingPose(elapsed,t.phase,t.style);
  hold(t.actor,t.style);
  t.model.remember();
  t.model.sync();
  world.emitSmoke(t,null,dt);
 }
 for(const p of passengers){
  if(p.source.d+p.offset-distance>36||p.source.d+p.offset-distance< -7)continue;
  passenger(p,elapsed);
 }
}
function draw(dt){
 const amount=boostProgress(distance,false,boost);
 syncRunner(ready,swings,jumpHeight(elapsed-jumpAt),stride);
 people(dt);
 const kick=reduced.matches?0:momentum;
 if(reduced.matches)world.cameraKick=0;
 aim(world,player,kick,reduced.matches?0:amount);
 world.cutaway(player.z);
 world.cullActors();
 for(const t of targets){
  if(t.d-distance>40||t.d-distance< -10)t.actor.root.visible=false;
 }
 for(const {actor} of passengers){
  if(player.z-actor.root.position.z>34||player.z-actor.root.position.z< -4)actor.root.visible=false;
 }
 world.updateEffects(dt);
 world.render();
 if(get('hits').textContent!==String(hits))get('hits').textContent=hits;
 get('progress').style.transform='scaleX('+Math.min(1,distance/finish)+')';
 get('power').hidden=amount<.5;
}
function frame(now){
 requestAnimationFrame(frame);
 // An already queued frame can predate start/resume. Never rewind the clock
 // and then charge loading time to the player's first step.
 if(state!=='playing'||now<=last)return;
 const dt=Math.min(.10,(now-last)/1000);
 last=now;
 const steps=Math.max(1,Math.ceil(dt/TUNING.simulationStep));
 for(let i=0;i<steps&&state==='playing';i++)step(dt/steps);
 draw(dt);
 world.sampleFrame(dt*1000);
}
window.addEventListener('resize',()=>{world.resize();draw(0);});
reset();
hero.pose(0,{run:1,groundedStride:true});
draw(0);
get('start').textContent='开始冲刺';
get('start').disabled=false;
performance.mark('sprint-ready');
requestAnimationFrame(frame);
