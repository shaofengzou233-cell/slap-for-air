import {LIFT} from './third-chapter.js?v=20.1.0';
import {obstacleAt} from './second-chapter.js?v=20.1.0';
import {T,box} from './world.js?v=18.0.0';
import {TUNING} from './pace-config.js?v=17.0.0';
import {slidePastBins,slidePastCourse,RUNNER_RADIUS} from './obstacles.js?v=20.5.2';
import {challengePace,difficultyAge} from './endless.js?v=21.2.1';
import {gatePose,SERVICE_GATE} from './warning-gate.js?v=20.5.2';

const {startZ,speed,laneLimit}=TUNING;
const stand=.22;
const tripSeconds=.56;
const secondWaves=[
 {key:'intro',from:0,to:21,max:1,cap:1},
 {key:'first-pack',from:24,to:34,max:1,cap:2},
 {key:'water-pack',from:34,to:45,max:1,cap:3},
 {key:'after-water',from:64,to:88,max:2,cap:3},
 {key:'second-pack',from:107,to:121,max:1,cap:3},
 {key:'third-pack',from:128,to:145,max:2,cap:4},
 {key:'late',from:189,to:218,max:2,cap:3},
];
const offsets=[0,-.78,.83,1.43,-1.56,2.13,-2.26,2.86,-3.04,3.55];
const reaction=[5.5,4.92,5.84,5.18,4.81,5.06,4.63,5.42,4.75,5.01];
export const pursuitLimits=Object.freeze([0,0,4,4,5,5,6,6,7,8,10,6,7,7,8,8,8,9,9,10,10]);
const followStarts=[0,0,37,151,56,72,90,43,45,48,50];
const bodyWidth=.53, bodyDepth=.83;
const up=new T.Vector3(0,1,0);
const chaseProjection=new T.Vector3();

function crossedBody(from,to,runnerBefore,runner){
 const x=(from.x-runnerBefore.x)/bodyWidth,z=(from.z-runnerBefore.z)/bodyDepth;
 const dx=(to.x-runner.x)/bodyWidth-x,dz=(to.z-runner.z)/bodyDepth-z;
 const t=clamp(-(x*dx+z*dz)/Math.max(1e-9,dx*dx+dz*dz),0,1);
 return Math.hypot(x+t*dx,z+t*dz)<=1;
}
const clamp=T.MathUtils.clamp;
// Both the floor mesh and the point test use these same sampled shoreline vertices.
export function waterShape(seed, x, z, classic=false,width=1,depth=1){
 const phase=(seed%97)*.31;
 const outline=Array.from({length:64},(_,i)=>{
  const angle=i*Math.PI/32;
  const radius=.931+.035*Math.sin(3*angle+phase)+.021*Math.cos(5*angle-phase)+.012*Math.sin(7*angle+phase*2);
  const shoreline=classic?radius:.896+.061*Math.sin(2*angle+phase)+.139*Math.sin(3*angle-phase)+.040*Math.cos(4*angle+phase);
  return {x:Math.cos(angle)*Math.min(1,shoreline)*1.34*width,z:Math.sin(angle)*Math.min(1,shoreline)*(classic?2.6:1.14)*depth};
 });
 const bounds={left:Math.min(...outline.map(p=>p.x)),right:Math.max(...outline.map(p=>p.x)),
  back:Math.min(...outline.map(p=>p.z)),front:Math.max(...outline.map(p=>p.z))};
 return {x,z,outline,bounds};
}

export function wet(point,water){
 const x=point.x-water.x,z=point.z-water.z;
 const {left,right,back,front}=water.bounds;
 if(x<left||x>right||z<back||z>front)return false;
 let inside=false;
 for(let i=0,j=water.outline.length-1;i<water.outline.length;j=i++){
  const a=water.outline[i],b=water.outline[j];
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }
 return inside;
}

export class Chase {
 constructor(world,layout,seed,events,pursuit=null,level=2,waterSound=null){
  this.endless=Boolean(pursuit?.endless);this.world=world;this.events=events;this.terrain=Boolean(pursuit?.bridge);this.lungeUntil=0;this.people=[];this.selected=new Set();this.lastJoin=-Infinity;
  this.previewAge=pursuit?.previewAge??0;
  this.runnerVx=0;this.runnerLane=0;
  this.challengeWave=this.endless?{number:0,joined:0,cap:0,openUntil:0,restUntil:0}:null;
  this.immunity=0;this.contactGraceUntil=0;this.dangerUntil=0;this.pressureUntil=0;this.lastMistake=-Infinity;this.lastPursuitSetback=-Infinity;this.slip=0;this.done=false;this.caught=false;this.puddles=new Set();this.notice=null;
  this.trialPace=pursuit?.chasePace??speed;this.previewSight=Boolean(pursuit?.visibleCatch);this.hideWaterSign=pursuit?.hideWaterSign;this.followFrom=pursuit?.startDistance;this.followUntil=pursuit?.allowExtraUntil;
  const side=seed===209?-1:1;
  this.water=waterShape(seed,pursuit?.waterX??side*2.55,startZ-(pursuit?.waterDistance??48),false,pursuit?.waterWidth,pursuit?.waterDepth);
  this.pressure=pursuit?.pressure??0;
  this.fork=layout.ramp?.split?layout.ramp:null;
  this.pools=[this.water,...(pursuit?.pools??[]).map(({x,d,width,depth})=>waterShape(seed+d,x,startZ-d,false,width,depth))];
  this.stopDistance=pursuit?.stopDistance??266;
  this.waves=pursuit?.waves??secondWaves;
  this.attackWindows=pursuit?.attackWindows??[];
  this.windowUsed=new Set();this.exitRecoveryUntil=0;
  this.level=level;this.advancedUsed=new Set();this.waterSound=waterSound;this.lastSplash=-Infinity;
  this.showOrdinaryReactions=!pursuit;
  this.obstacles=layout.obstacles;this.courseObstacles=layout.courseObstacles??[];
  this.root=new T.Group();world.scene.add(this.root);
  this.build();
 }
 build(){
  const {root,water}=this;
  this.splashRing=new T.Mesh(new T.RingGeometry(.65,1,20),new T.MeshBasicMaterial({
   color:'#cbefef',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,
  }));
  this.splashRing.rotation.x=-Math.PI/2;
  this.splashRing.visible=false;root.add(this.splashRing);
  this.surfaceMeshes=[this.splashRing];
  for(const water of this.pools){
   const contour=new T.Shape(water.outline.map(point=>new T.Vector2(point.x,-point.z)));
   const puddle=new T.Mesh(new T.ShapeGeometry(contour),new T.MeshPhongMaterial({
    color:'#5a9fa8',transparent:true,opacity:.69,depthWrite:false,shininess:100,polygonOffset:true,polygonOffsetFactor:-1,
   }));
   this.surfaceMeshes.push(puddle);
   puddle.rotation.x=-Math.PI/2;puddle.position.set(water.x,.058,water.z);root.add(puddle);
   for(const [from,count,inner,outer] of [[7,9,.825,.897],[33,8,.84,.90],[45,6,.89,.945]]){
    const arc=water.outline.slice(from,from+count);
    const points=[...arc.map(p=>new T.Vector2(p.x*outer,-p.z*outer)),
     ...arc.reverse().map(p=>new T.Vector2(p.x*inner,-p.z*inner))];
    const glint=new T.Mesh(new T.ShapeGeometry(new T.Shape(points)),new T.MeshBasicMaterial({
     color:'#bce4e5',transparent:true,opacity:.64,depthWrite:false,
    }));
    glint.rotation.x=-Math.PI/2;glint.position.set(water.x,.063,water.z);root.add(glint);
    this.surfaceMeshes.push(glint);
   }
  }
  if(!this.endless&&!this.hideWaterSign){
   const waterSign=new T.Group();root.add(waterSign);
   box(waterSign,water.x+Math.sign(water.x)*4.15,.53,water.z+1.83,.63,1.06,.39,'#b8c9cc');
   this.world.sign(waterSign,'小心地滑','水渍',.61,.51,water.x+Math.sign(water.x)*4.15,.66,water.z+2.035,'#d1e6e5','#3e5557',148);
   this.waterSign=waterSign;this.waterOrigin={x:water.x,z:water.z};
  }
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.beginPath();ctx.arc(64,60,49,0,Math.PI*2);ctx.fillStyle='#e4704d';ctx.fill();
  ctx.lineWidth=5;ctx.strokeStyle='#fff2cd';ctx.stroke();
  ctx.beginPath();ctx.moveTo(36,99);ctx.lineTo(51,119);ctx.lineTo(65,104);ctx.fill();
  ctx.strokeStyle='#382e2e';ctx.lineWidth=6;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(40,45);ctx.lineTo(56,54);ctx.moveTo(88,45);ctx.lineTo(72,54);
  ctx.moveTo(49,80);ctx.quadraticCurveTo(64,63,79,80);ctx.stroke();
  ctx.beginPath();ctx.arc(47,62,4,0,2*Math.PI);ctx.arc(81,62,4,0,2*Math.PI);ctx.fillStyle='#382e2e';ctx.fill();
  const face=new T.CanvasTexture(canvas);face.colorSpace=T.SRGBColorSpace;
  this.anger=new T.Sprite(new T.SpriteMaterial({map:face,transparent:true,depthWrite:false}));
  this.anger.scale.set(.84,.84,1);this.anger.visible=false;
  root.add(this.anger);
  if(this.level>=11){
   const tile=document.createElement('canvas');tile.width=tile.height=96;
   const label=tile.getContext('2d');
   label.font='800 68px sans-serif';label.textAlign='center';label.textBaseline='middle';
   label.lineJoin='round';label.lineWidth=9;label.strokeStyle='#264554';label.strokeText('?',48,51);
   label.fillStyle='#fff4bf';label.fillText('?',48,51);
   const question=new T.CanvasTexture(tile);question.colorSpace=T.SRGBColorSpace;
   this.questions=Array.from({length:3},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:question,transparent:true,depthWrite:false}));
    sprite.visible=false;root.add(sprite);return sprite;
   });
  }
  if(!this.endless)for(const side of [-1,1])box(root,side*2.65,.055,startZ-this.stopDistance,4.5,.015,.09,'#73bbad');
 }
 placeWater(point){
  const x=point?.x??100,z=point?.z??100;
  if(this.waterSign)this.waterSign.position.set(x-this.waterOrigin.x,0,z-this.waterOrigin.z);
  for(const mesh of this.surfaceMeshes)if(mesh!==this.splashRing){mesh.position.x=x;mesh.position.z=z;}
  Object.assign(this.water,{x,z});
  this.puddles.clear();
 }
 patrol(source,time){return this.recruitChallenge(source,time,true);}
 cleanPace(time){
  return this.endless?challengePace(time+this.previewAge,this.distance):this.trialPace;
 }
 recruitChallenge(source,time,patrol=false){
  const wave=this.challengeWave,age=difficultyAge(time+this.previewAge,this.distance);
  const crowd=this.people.filter(p=>p.state!=='out');
  // An elevator turns the current pack into a counter-combo. Fill its approach
  // from real runners, even if the previous wave just tripped over the cases.
  const approach=source.encounter==='lift-approach';
  const cap=age<18?3:age<50?4:age<102?5:age<165?6:8;
  const interval=approach?.135:age>=110?.27:.38;
  if(age<4.65||(!approach&&time<wave.restUntil)||this.hiddenLift||this.caught||
   crowd.length>=(approach?LIFT.recruitLimit:cap)||
   time-this.lastJoin<interval||this.selected.has(source.id))return false;
  const refill=wave.joined&&age>=50&&crowd.length<=Math.ceil(cap*.6)&&time>=wave.refillAt;
  if(!approach&&wave.joined&&!refill&&(time>wave.openUntil||wave.joined>=wave.cap))return false;
  const slot=offsets.findIndex((_,i)=>!crowd.some(p=>p.slot===i));
  if(slot<0)return false;
  if(!wave.joined){
   wave.number++;
   wave.cap=cap;
   wave.openUntil=time+2.95;
   wave.refillAt=time+1.5;
   this.log('chase-wave-start',time,{wave:wave.number,cap:wave.cap,target:source.id});
  }
  if(refill){
   wave.refillAt=time+.62;
   this.log('chase-refill',time,{wave:wave.number,target:source.id,count:crowd.length+1});
  }
  wave.joined++;
  this.selected.add(source.id);this.lastJoin=time;
  source.pursuer=true;
  const person={source,state:patrol?'rising':'down',vx:0,age:0,slot,wave:wave.number};
  if(patrol){
   const root=source.actor.root;
   person.groundPose={q:root.quaternion.clone(),y:root.position.y,z:root.position.z};
   source.state='chasing';
   source.actor.cigarette.visible=false;
  }
  this.people.push(person);
  this.notice={source,until:time+.55};
  this.log('chase-selected',time,{target:source.id,wave:wave.number,slot,count:wave.joined,patrol});
  return true;
 }
 dispose(){
  this.root.removeFromParent();
  for(const mesh of this.surfaceMeshes){mesh.geometry.dispose();mesh.material.dispose();}
  this.root.traverse(node=>{
   if(node.isMesh&&node.geometry.attributes.color)node.geometry.dispose();
   if(node.material?.map){if(node.isMesh)node.geometry.dispose();node.material.map.dispose();node.material.dispose();}
  });
 }
 log(kind,time,other={}){this.events.push({kind,time,...other});}
 hit(source,time){
  if(this.endless){this.recruitChallenge(source,time);return;}
  const section=this.waves.find(entry=>source.d>=entry.from&&source.d<entry.to);
  const crowd=this.people.filter(p=>p.state!=='out');
  const advanced=section?.lunge&&!this.advancedUsed.has(section.key);
  const normalMax=pursuitLimits[this.level]??4;
  const from=this.followFrom??followStarts[this.level]??43;
  const growth=clamp((source.d-from)/(this.stopDistance-from-8)*(this.level>=18?1.2:1),0,1);
  const nearLift=this.courseObstacles.some(item=>item.kind==='lift'&&
   item.d-source.d>=LIFT.recruitTail&&item.d-source.d<=LIFT.recruitLead);
  const max=nearLift?Math.max(normalMax,LIFT.recruitLimit):normalMax;
  const extra=nearLift?LIFT.recruitExtra:0;
  const cap=Math.min(max,Math.max(section?.cap??1,2+Math.floor((normalMax-1)*growth))+extra);
  const reserve=!advanced&&this.waves.some(w=>w.lunge&&!this.advancedUsed.has(w.key)&&source.d<w.to);
  const eligible=section||source.d>=from&&source.d<Math.min(this.stopDistance-8,this.followUntil??Infinity);
  const inWave=section?crowd.filter(p=>p.wave===section.key).length:0;
  const selected=eligible&&!this.done&&!this.selected.has(source.id)&&
   crowd.length<Math.min(max,cap-(reserve?1:0))&&
   (!section||advanced||inWave<Math.max(2,section.max)+extra)&&time-this.lastJoin>=(nearLift?LIFT.recruitInterval:.51);
  // One expression at a time, including ordinary hit reactions.
  const noticeFree=selected||time>=(this.notice?.until??0)+1.05;
  if(!this.done&&noticeFree&&(this.showOrdinaryReactions||selected))this.notice={source,until:time+(selected?.42:.49)};
  if(!selected)return;
  const slot=offsets.findIndex((_,i)=>!crowd.some(p=>p.slot===i));
  if(slot<0)return;
  if(advanced)this.advancedUsed.add(section.key);
  this.selected.add(source.id);
  this.lastJoin=time;
  source.pursuer=true;
  const wave=section?.key??'follow';
  this.people.push({source,state:'down',vx:0,age:0,wave,slot,lunge:advanced?section.lunge:null,attack:advanced?section.attack:null});
  this.log('chase-selected',time,{target:source.id,wave,slot,count:crowd.length+1,advanced:Boolean(advanced)});
 }
 enterLift(item,runner,time){
  const group=this.people.filter(person=>{
   const root=person.source.actor.root.position;
   return ['chase','windup','pounce','recover','rising','down','trip'].includes(person.state)&&
    root.z>=item.z-item.halfZ-.4&&root.z-runner.z<=LIFT.followDepth;
  }).sort((a,b)=>a.source.actor.root.position.z-b.source.actor.root.position.z);
  const running=group.filter(p=>p.state!=='down'&&p.state!=='trip').map(p=>p.source.id);
  this.hiddenLift={item,group};
  const sides=[[],[]];
  for(const person of group){
   const p=person.source.actor.root.position;
   const preferred=(p.x-item.x>=0)?1:0;
   const side=sides[preferred].length>sides[1-preferred].length+1?1-preferred:preferred;
   sides[side].push(person);
  }
  for(const [i,people] of sides.entries()){
   const side=i===0?-1:1;
   for(const [column,person] of people.entries()){
    // First arrivals cross to the middle; later arrivals fill the edges.
    // A shallow stagger lets shoulders overlap without stacking silhouettes.
    const p=person.source.actor.root.position;
    const stagger=((column+i)%2)*LIFT.crowdStagger+column*.035;
    person.form={item,side,column,entered:time,phase:0,from:{x:p.x,z:p.z,time},
     x:item.x+side*((column+.5)*LIFT.crowdSpacing),z:item.z-item.halfZ-2.0-stagger};
    if(!['down','rising','pounce','trip'].includes(person.state)){person.state='form';person.age=0;person.vx=0;}
   }
  }
  return running;
 }
 liftProgress(item){
  const group=this.hiddenLift?.item===item?this.hiddenLift.group:[];
  const remaining=group.filter(p=>['form','search','rising','down','pounce','recover','trip'].includes(p.state));
  return {eligible:remaining.length,ready:remaining.filter(p=>p.state==='search').map(p=>p.source.id)};
 }
 exitLift(item,time){
  this.hiddenLift=null;
  this.exitRecoveryUntil=time+LIFT.exitSearchSeconds+.46;
  for(const p of this.people){
   if(p.form?.item!==item)continue;
   p.form.exited=time;
   if(this.endless)p.formationExitUntil=time+2.0;
   if(p.state==='search'){
    p.searchUntil=time+LIFT.exitSearchSeconds;
    p.source.counterUntil=p.searchUntil;
   }
  }
 }
 advanceFormation(person,dt,time,player){
  const f=person.form,p=person.source.actor.root.position,item=f.item;
  const sideX=item.x+f.side*(item.halfX+RUNNER_RADIUS+.32),front=item.z-item.halfZ-.56;
  if(f.phase===0&&Math.abs(p.x-sideX)<.14)f.phase=1;
  if(f.phase<=1&&p.z<=front+.05)f.phase=2;
  const x=f.phase<2?sideX:f.x,z=f.phase===0?Math.min(p.z,item.z+item.halfZ+.52):f.phase===1?front:f.z;
  const dx=x-p.x,dz=z-p.z,dist=Math.hypot(dx,dz);
  if(f.phase===2&&dist<.16){
   person.state='search';person.age=0;
   person.searchUntil=f.exited?Math.max(time+.32,f.exited+LIFT.exitSearchSeconds):Infinity;
   if(f.exited)person.source.counterUntil=person.searchUntil;
   this.log('lift-form',time,{target:person.source.id,id:item.id,from:f.from,
    x:p.x,z:p.z,side:f.side,column:f.column,runnerZ:player.z});
   return;
  }
  if(f.exited&&time-f.exited>.58){
   person.state='chase';person.age=0;person.form=null;
   return;
  }
  const rate=Math.min(1,this.cleanPace(time)*LIFT.routePace*dt/Math.max(.001,dist));
  const moved=this.courseMovement(person,{x:p.x+dx*rate,z:p.z+dz*rate},dt,time,player);
  p.set(moved.x,this.ground(moved.z,moved.x),moved.z);
  if(dist>.12)person.source.actor.root.rotation.y=Math.atan2(dx,dz);
 }
 startWindowAttack(distance,time,player){
  // A single shared attack slot, regardless of the number of followers.
  if(this.hiddenLift||time<this.lungeUntil||time<this.exitRecoveryUntil||
   (this.endless&&player.y>.4)||this.people.some(p=>p.state==='windup'||p.state==='pounce'))return;
  const window=this.attackWindows.find(w=>distance>=w.from&&distance<w.to&&!this.windowUsed.has(w));
  const r=this.fork;
  const split=r&&distance>=r.start-22&&distance<r.start+r.up+r.deck+r.down+3;
  // Attack only after the runner has committed. Keep the ascent and exit clear.
  const deck=split&&player.x<0&&distance>=r.start+r.up&&distance<=r.start+r.up+r.deck-18;
  if(split&&!deck)return;
  const clearance=this.pressure?this.trialPace*(window?.attack==='kick'?1.23:1.04):11;
  if(this.endless&&(time<this.contactGraceUntil||this.courseObstacles.some(o=>
   o.kind==='gate'&&o.d>distance-2&&o.d<distance+this.cleanPace(time)*1.18)))return;
  if(!window||this.courseObstacles.some(o=>(!deck||o.x<0)&&o.d>=distance-1&&o.d<distance+clearance))return;
  const chosen=this.people.filter(p=>{
   if(p.state!=='chase')return false;
   const root=p.source.actor.root.position,gap=root.z-player.z;
   if(deck&&(!p.upper||root.x>=0||startZ-root.z<r.start+r.up-3))return false;
   const kick=window.attack==='kick';
   if(this.pressure&&(!p.visibleNow||p.visibleFor<.17))return false;
   const standardGap=this.pressure?(kick?7.3:5.4):(kick?10.2:8.4);
   const reach=this.endless?Math.min(standardGap,(kick?15:11.1)-Math.min(17.25,this.cleanPace(time))*(kick?.40:.31)+.6):standardGap;
   return gap>(this.endless?1.4:2.05)&&gap<reach&&Math.abs(root.x-player.x)<3.45;
  }).sort((a,b)=>a.source.actor.root.position.z-b.source.actor.root.position.z)[0];
  if(!chosen)return;
  const p=chosen.source.actor.root.position;
  chosen.attack=window.attack;chosen.state='windup';chosen.age=0;chosen.lockedX=undefined;
  this.windowUsed.add(window);
  this.lungeUntil=time+(this.endless?2.25-.40*clamp((distance-180)/300,0,1):2.25);
  this.log('lunge-windup',time,{target:chosen.source.id,x:p.x,z:p.z,gap:p.z-player.z,attack:chosen.attack});
 }
 counter(source,time){
  const i=this.people.findIndex(p=>p.source===source&&p.state!=='out');
  if(i<0)return false;
  this.people.splice(i,1);
  this.log('chase-counter-exit',time,{target:source.id});
  return true;
 }
 keeps(source){return this.people.some(person=>person.source===source&&(!this.done||person.age<.64));}
 get skidding(){return this.slip>0&&this.wetSlip;}
 slowdown(){return this.skidding?.86:this.slip>0?.59:1;}
 stumble(time,kind,player){
  if(this.immunity>0)return;
  const vulnerable=this.endless&&time<this.dangerUntil;
  this.wetSlip=this.pressure>0&&kind==='player-slip';
  this.slip=this.wetSlip?.62:(kind==='player-bump'?.54:.43)+(vulnerable?.17:0);
  this.immunity=this.endless?.16:1.36;
  if(this.endless){
   this.lastMistake=time;
   if(vulnerable){
    this.pressureUntil=time+.95;
    this.log('danger-mistake',time,{contact:kind});
   }
  }
  const gaps=this.people.filter(p=>p.state==='chase').map(p=>p.source.actor.root.position.z-player.z);
  this.log(kind,time,{gap:gaps.length?Math.min(...gaps):null,x:player.x,z:player.z});
 }
 canCatch(person,time){
  return !this.hiddenLift&&this.immunity<=0&&
   (!this.endless&&!this.previewSight||((person.visibleFor??0)>=.35&&person.visibleNow&&time>=this.contactGraceUntil));
 }
 step(dt,player,distance,time,previousPlayer){
  this.distance=distance;
  this.time=time;
  this.slip=Math.max(0,this.slip-dt);this.immunity=Math.max(0,this.immunity-dt);
  if(this.done)return;
  if(this.endless){
   this.runnerVx=T.MathUtils.damp(this.runnerVx,
    clamp((player.x-previousPlayer.x)/Math.max(dt,.001),-17,17),16,dt);
   this.runnerLane=T.MathUtils.damp(this.runnerLane,player.x,2.5,dt);
  }
  if(distance>=this.stopDistance){
   this.done=true;
   for(const person of this.people)if(person.state!=='out')this.drop(person,time,'chase-stop');
   this.log('escape',time);return;
  }
  const pool=this.pools.find(w=>wet(player,w));
  if(pool&&!(player.y>0)&&this.ground(player.z,player.x)<.07&&!this.puddles.has(pool)){
   this.puddles.add(pool);this.stumble(time,'player-slip',player);this.splash(player,time);
  }
  this.startWindowAttack(distance,time,player);
  const runnerPace=this.endless?(previousPlayer.z-player.z)/Math.max(.001,dt):0;
  for(const person of this.people){
   if(this.endless||this.previewSight){
    const p=person.source.actor.root.position;
    chaseProjection.set(p.x,p.y+.58,p.z).project(this.world.camera);
    person.visibleNow=Math.abs(chaseProjection.x)<.94&&Math.abs(chaseProjection.y)<.91&&Math.abs(chaseProjection.z)<1&&
     ['rising','chase','windup','pounce','recover'].includes(person.state)&&!this.hiddenLift;
    person.visibleFor=person.visibleNow?(person.visibleFor??0)+dt:0;
   }
   this.advance(person,dt,player,previousPlayer,time);
   this.checkWater(person,time);
   if(this.endless&&!this.hiddenLift&&['chase','trip','recover'].includes(person.state)){
    const gap=person.source.actor.root.position.z-player.z;
    person.closest=Math.min(person.closest??gap,gap);
    person.separation=Math.max(0,(person.separation??0)+
     (runnerPace>this.cleanPace(time)+1.0?(runnerPace-this.cleanPace(time)-.8)*dt:-.55*dt));
    const routeGap=person.state==='trip'||person.blocker||person.formationExitUntil>time;
    const separated=(person.separation>.85||routeGap)&&gap>=9.2&&gap-person.closest>=2.25;
    if(time-(person.started??time)>.72&&(gap>=18.2||separated)){
     this.drop(person,time,'chase-lost');
    }
   }
   if(!this.endless&&person.state==='chase'&&!this.hiddenLift&&person.source.actor.root.position.z-player.z>(this.pressure?15.4:17.3)){
    this.drop(person,time,'chase-lost');
   }
   if(this.caught)break;
  }
  this.people=this.people.filter(person=>person.state!=='out'||person.age<.64);
  const wave=this.challengeWave;
  if(wave?.joined&&!this.caught&&!this.people.some(person=>person.state!=='out')){
   wave.restUntil=time+1.48-.36*clamp((difficultyAge(time+this.previewAge,this.distance)-70)/135,0,1);
   this.log('chase-wave-clear',time,{wave:wave.number,restUntil:wave.restUntil,joined:wave.joined});
   wave.joined=0;
  }
 }
 splash(point,time){
  if(time-this.lastSplash>.12)this.waterSound?.();
  this.lastSplash=time;
  this.splashRing.position.set(point.x,.070,point.z);
 }
 checkWater(person,time){
  if(person.state==='out'||person.state==='down')return false;
  const p=person.source.actor.root.position;
  if(p.y>.07||this.ground(p.z,p.x)>.07||!this.pools.some(w=>wet(p,w)))return false;
  this.drop(person,time,'chase-slip');
  this.splash(p,time);
  return true;
 }
 drop(person,time,kind){
  if(this.endless&&kind==='chase-slip')this.lastPursuitSetback=time;
  person.state='out';person.age=0;person.braking=kind!=='chase-slip';person.slide=person.vx*.35;
  person.origin=person.source.actor.root.position.clone();person.vx=0;
  person.source.state='chase-exit';
  this.log(kind,time,{target:person.source.id,x:person.source.actor.root.position.x,z:person.source.actor.root.position.z});
 }
 ground(z,x){return this.terrain?(this.world.groundHeight?.(z,this.fork?x:0)??0):0;}
 lane(x,z){
  const limit=this.terrain?(this.world.bridgeLimit?.(z)??laneLimit):laneLimit;
  return clamp(x,-limit,limit);
 }
 attackTiming(attack){
  const kick=attack==='kick';
  if(this.level>=11)return kick?{wind:.82,flight:.43,recovery:.77}:{wind:.70,flight:.34,recovery:.56};
  return kick?{wind:.64,flight:.43,recovery:.77}:{wind:.44,flight:.34,recovery:.56};
 }
 pounce(person,dt,player,previousPlayer,time){
  const root=person.source.actor.root,p=root.position;
  const pace=this.cleanPace(time);
  const kick=person.attack==='kick';
  const {wind,flight,recovery}=this.attackTiming(person.attack);
  if(person.state==='windup'){
   const advance=this.courseMovement(person,{x:p.x,z:p.z-pace*dt},dt,time,player);
   p.x=advance.x;p.z=advance.z;p.y=this.ground(p.z,p.x);
   if(this.level>=11&&person.age>=(this.endless?.39:.19)&&person.lockedX===undefined){
    const lead=this.endless?clamp(this.runnerVx*.11,-1.30,1.30):0;
    person.lockedX=clamp(this.endless?clamp(player.x+lead,-laneLimit,laneLimit):player.x,p.x-4.8,p.x+4.8);
    this.log('lunge-lock',time,{target:person.source.id,x:person.lockedX,attack:person.attack});
   }
   if(person.state==='trip'||person.age<wind)return;
   const strafe=clamp((player.x-previousPlayer.x)/Math.max(dt,.001)*.08,-1.35,1.35);
   person.state='pounce';person.age=0;
   person.origin={x:p.x,z:p.z};
   const x=person.lockedX??clamp(player.x+strafe,-laneLimit,laneLimit);
   person.goal={x:person.lockedX??p.x+clamp(x-p.x,-4.8,4.8),
    z:Math.max(p.z-(kick?15:11.1)-Math.max(0,pace-17.25)*flight,player.z-pace*(flight-.02)-.16)};
   root.rotation.y=Math.atan2(person.goal.x-p.x,person.goal.z-p.z);
   this.log('lunge-launch',time,{target:person.source.id,origin:person.origin,goal:person.goal,attack:person.attack});
   return;
  }
  if(person.state==='pounce'){
   const from={x:p.x,z:p.z},t=clamp(person.age/flight,0,1);
   const y=(kick?1.16:.92)*Math.sin(t*Math.PI);
   const aim={x:T.MathUtils.lerp(person.origin.x,person.goal.x,t),z:T.MathUtils.lerp(person.origin.z,person.goal.z,t)};
   const move=this.courseMovement(person,aim,dt,time,player,Math.min(p.y,y));
   p.set(move.x,this.ground(move.z,move.x)+y,move.z);
   if(person.state==='trip'){p.y=this.ground(p.z,p.x);return;}
   if(person.blocker){
    person.state='recover';person.age=0;p.y=this.ground(p.z,p.x);
    this.log('lunge-blocked',time,{target:person.source.id,id:person.blocker,attack:person.attack});
    return;
   }
   const toe=point=>{
    const extension=.46;
    return {x:point.x+Math.sin(root.rotation.y)*extension,z:point.z+Math.cos(root.rotation.y)*extension};
   };
   const relativeY=p.y-this.ground(player.z,player.x)-(player.y??0);
   const bodyTouch=Math.abs(relativeY)<1.33&&crossedBody(from,p,previousPlayer,player);
   const footTouch=kick&&t>.24&&t<.86&&Math.abs(relativeY+.20)<1.28&&crossedBody(toe(from),toe(p),previousPlayer,player);
   if(this.checkWater(person,time))return;
   if(this.canCatch(person,time)&&(bodyTouch||footTouch)){
    this.log('caught',time,{target:person.source.id,x:p.x,z:p.z,runner:{...player},lunge:true,attack:person.attack,part:footTouch?'foot':'body'});this.caught=true;
   }
   if(t===1&&!this.caught){
    person.state='recover';person.age=0;person.vx=0;
    this.log('lunge-miss',time,{target:person.source.id,x:p.x,z:p.z});
   }
   return;
  }
  if(person.state==='recover'){
   const move=this.courseMovement(person,{x:p.x,z:p.z-pace*.30*dt},dt,time,player);
   p.x=move.x;p.z=move.z;p.y=this.ground(p.z,p.x);
   if(person.state==='trip')return;
   if(person.age>=recovery){person.state=person.form?'form':'chase';person.age=0;}
  }
 }
 courseMovement(person,to,dt,time,player,foot=0){
  const p=person.source.actor.root.position;
  const move=slidePastCourse(p,to,this.courseObstacles,obstacleAt,time-dt,time,foot);
  const item=move.touched;
  if(item&&person.blocker!==item.id){
   this.log('chase-obstacle',time,{target:person.source.id,id:item.id});
   if(item.kind==='gate')this.lastPursuitSetback=time;
  }
  person.blocker=item?.id??null;
  if((item?.kind==='case'||item?.kind==='spring')&&person.state!=='trip'&&(person.tripCooldown??0)<=time&&
   (!this.endless||person.trippedItem!==item.id)){
   if(this.endless){person.trippedItem=item.id;this.lastPursuitSetback=time;}
   person.state='trip';person.age=0;person.vx=0;
   person.trip={z:move.position.z,gap:move.position.z-player.z,id:item.id,side:Math.sign(p.x-item.x)||1};
   this.log('chase-trip',time,{target:person.source.id,id:item.id,gap:person.trip.gap,x:p.x,z:p.z});
  }
  return move.position;
 }
 advance(person,dt,player,previousPlayer,time){
  const {source}=person,root=source.actor.root,p=root.position;
  if(person.state==='out'){
   person.age+=dt;
   if(!person.braking&&person.age<.48){
    const motion=.45*(1-Math.exp(-person.age*6));
    const next={x:person.origin.x+person.slide*motion,z:person.origin.z-motion};
    const {position}=slidePastBins(p,next,this.obstacles);
    p.x=position.x;p.z=position.z;
   }
   return;
  }
  if(person.state==='down'){
   if(source.state==='falling')return;
   person.state='rising';person.age=0;source.state='chasing';
   person.groundPose={q:root.quaternion.clone(),y:p.y,z:p.z};
   this.log('chase-rise',time,{target:source.id,wave:person.wave,x:p.x,z:p.z});
  }
  person.age+=dt;
  if(person.state==='form'){this.advanceFormation(person,dt,time,player);return;}
  if(person.state==='search'){
   if(time>=person.searchUntil){
    person.state='chase';person.age=0;person.form=null;
    root.rotation.y=Math.PI;
   }
   return;
  }
  if(person.state==='trip'){
   const trip=person.trip;
   const to={x:this.lane(p.x+trip.side*3.4*dt,p.z),z:p.z-speed*.19*dt};
   const next=this.courseMovement(person,to,dt,time,player);
   p.set(next.x,this.ground(next.z,next.x),next.z);
   if(person.age>=tripSeconds){
    this.log('chase-trip-end',time,{target:source.id,id:trip.id,gap:p.z-player.z,previousGap:trip.gap,
     lost:person.age-(trip.z-p.z)/speed});
    person.tripCooldown=time+.55;
    person.state=person.form?'form':'chase';person.age=0;person.trip=null;
   }
   return;
  }
  if(['windup','pounce','recover'].includes(person.state)){
   this.pounce(person,dt,player,previousPlayer,time);
   return;
  }
  if(person.state==='rising'){
   const sprint=this.endless||this.pressure?clamp((this.cleanPace(time)-16)/8,0,1):0;
   const riseMove={x:p.x,z:p.z-(5+7*sprint)*dt};
   const moved=slidePastBins(p,riseMove,this.obstacles).position;
   const safe=slidePastCourse(p,moved,this.courseObstacles,obstacleAt,time-dt,time).position;
   p.x=safe.x;p.z=safe.z;
   if(this.terrain)p.x=this.lane(p.x,p.z);
   if(person.age<stand-.075*sprint)return;
   person.state=person.form?'form':'chase';person.age=0;p.y=this.ground(p.z,p.x);root.rotation.set(0,Math.PI,0);
   this.log('chase-run',time,{target:source.id,x:p.x,z:p.z});
   if(person.state==='form')return;
  }
  const from={x:p.x,z:p.z};
  const gap=p.z-player.z;
  const distance=startZ-player.z;
  if(!this.hiddenLift&&person.lunge&&distance>=person.lunge[0]&&distance<=person.lunge[1]&&time>=this.lungeUntil&&
   gap>1.65&&gap<(person.attack==='kick'?8.8:7.1)&&Math.abs(player.x-p.x)<3){
   person.lunge=null;person.state='windup';person.age=0;
   this.lungeUntil=time+2.25;
   this.log('lunge-windup',time,{target:source.id,x:p.x,z:p.z,gap,attack:person.attack});
   return;
  }
  const water=this.pools.length===1?this.water:this.pools.find(w=>Math.abs(p.z-w.z)<7)??this.water;
  const waterAhead=p.z-water.z;
  const nearWater=waterAhead>-.8&&waterAhead<6.8&&Math.abs(p.x-water.x)<1.6;
  const offset=offsets[person.slot]*clamp((gap-1.1)/2.5,0,1);
  const anticipation=this.endless?clamp(this.runnerVx*.16,-1.92,1.92):0;
  const coversInside=this.endless&&person.slot%2===1&&gap<7.6;
  let goal=coversInside?T.MathUtils.lerp(this.runnerLane,player.x,.32)+offset*.26:
   player.x+offset+anticipation;
  let detouring=false;
  for(const item of this.courseObstacles){
   const ahead=p.z-item.z;
   if(item.kind==='gate'){
    if(ahead>5.8||ahead<-.42||!gatePose(item,time).closed)continue;
    const tip=item.x-item.side*(SERVICE_GATE.length+RUNNER_RADIUS+.39);
    if((goal-tip)*item.side>=0){detouring=true;goal=tip;}
    continue;
   }
   const isCase=item.kind==='case';
   const approach=isCase&&this.endless?1.62+Math.max(0,this.cleanPace(time)-15)*.42:isCase?1.62:4.6;
   if(ahead<-.45||ahead>approach)continue;
   if(isCase&&Math.abs(p.x-item.x)>item.halfX+RUNNER_RADIUS+.42)continue;
   const current=obstacleAt(item,time),left=current.x-current.halfX-RUNNER_RADIUS-.29,right=current.x+current.halfX+RUNNER_RADIUS+.29;
   if(goal<left||goal>right)continue;
   detouring=true;
   goal=(left<-laneLimit||right<=laneLimit&&Math.abs(right-p.x)<Math.abs(left-p.x))?right:left;
  }
  if(waterAhead>3.1&&waterAhead<4.2&&nearWater)goal+=Math.sign(p.x-water.x||p.x)*.25;
  const lateral=this.endless?12.6:10;
  const response=this.endless?reaction[person.slot]*1.28:reaction[person.slot];
  person.vx=T.MathUtils.damp(person.vx,clamp((goal-p.x)*6.4,-lateral,lateral),nearWater?1.17:response,dt);
  // Keep the same forward pace as a clean run. When a runner blocks the path,
  // contact is handled separately instead of increasing the follower's speed.
  const chaseAge=this.endless?time-(person.started??=time):0;
  const pace=this.cleanPace(time);
  const catchup=this.endless?clamp((pace-16)/8,0,1)*clamp((gap-5.1)/5.8,0,1)*6.1:0;
  const pressure=this.endless&&time<this.pressureUntil?.82:0;
  // Close the initial gap after getting up. A sprint, jump or obstacle can still break contact.
  const gain=this.pressure?this.pressure*clamp((gap-2.55)/1.4,0,1)+clamp((gap-4.2)*.84,0,4.8):0;
  const chaseSpeed=this.endless?pace+catchup+pressure+(chaseAge>.42?1.63+.77*clamp((difficultyAge(time+this.previewAge,this.distance)-70)/145,0,1):0):this.trialPace+gain;
  const stride=detouring||this.endless?Math.sqrt(chaseSpeed**2-Math.min(chaseSpeed*.78,Math.abs(person.vx))**2):chaseSpeed;
  const next={x:clamp(p.x+person.vx*dt,-laneLimit,laneLimit),z:p.z-stride*dt};
  const {position,touched}=slidePastBins(p,next,this.obstacles);
  if(touched&&position.z>=p.z-.013)person.vx+=Math.sign(p.x-touched.x||goal-touched.x||1)*21*dt;
  // A protected runner can move away while the follower brakes at close range.
  const holdBack=!this.hiddenLift&&(!this.canCatch(person,time)||Math.abs(position.x-player.x)>bodyWidth*.9);
  const steppedZ=Math.max(position.z,next.z);
  let nextZ=holdBack?Math.min(p.z,Math.max(steppedZ,player.z+.65)):steppedZ;
  let nextX=position.x;
  // Braking behind another runner preserves physical spacing without moving anyone forward.
  for(const other of this.people){
   if(other===person||!['rising','chase','windup','recover','trip'].includes(other.state))continue;
   const runner=other.source.actor.root.position;
   const lateral=Math.abs(nextX-runner.x);
   if(lateral>=.61)continue;
   const minimum=.94*Math.sqrt(1-(lateral/.61)**2);
   if(p.z>=runner.z&&nextZ<runner.z+minimum)nextZ=Math.min(p.z,runner.z+minimum);
   if(Math.abs(nextZ-runner.z)<minimum&&Math.abs(nextX-runner.x)<Math.abs(p.x-runner.x))nextX=p.x;
  }
  const move=this.courseMovement(person,{x:nextX,z:nextZ},dt,time,player);
  if(this.fork){
   const r=this.fork,d=startZ-move.z;
   if(d>=r.start&&d<r.start+r.up+r.deck+r.down){
    person.upper??=p.x<0;
    move.x=person.upper?clamp(move.x,-5.3,-1):Math.max(.4,move.x);
   }
  }
  p.set(this.lane(move.x,move.z),this.ground(move.z,move.x),move.z);
  if(person.state==='trip')return;
  root.rotation.y=Math.PI-clamp(person.vx*.050,-.49,.49);
  if(this.checkWater(person,time))return;
  if(this.canCatch(person,time)&&gap<2&&Math.abs(p.y-this.ground(player.z,player.x)-(player.y??0))<.79&&crossedBody(from,p,previousPlayer,player)){
   this.log('caught',time,{target:source.id,x:p.x,z:p.z,runner:{...player}});this.caught=true;
  }
 }
 pose(time){
  const splashAge=this.time-this.lastSplash;
  this.splashRing.visible=splashAge>=0&&splashAge<.29;
  if(this.splashRing.visible){
   this.splashRing.scale.setScalar(.18+splashAge*2.6);
   this.splashRing.material.opacity=.64*(1-splashAge/.29);
  }
  const notice=this.notice;
  this.anger.visible=Boolean(notice&&notice.until>this.time);
  if(this.anger.visible){
   notice.source.actor.head.getWorldPosition(this.anger.position);
   this.anger.position.y+=.68;
   this.anger.material.opacity=clamp((notice.until-this.time)*7,0,1);
  }
  let questionIndex=0;
  for(const marker of this.questions??[])marker.visible=false;
  for(const {source,state,age,braking,groundPose,attack,trip,form} of this.people){
   const actor=source.actor;
   if(state==='down')continue;
   actor.pose(time,{run:['out','rising','windup','pounce','recover','trip'].includes(state)?0:state==='search'?0:state==='form'?1.15:1});
   if(state==='chase'){for(const arm of actor.arms){arm.shoulder.rotation.z=arm.side*.13;arm.elbow.rotation.x=-.62;}}
   if(state==='search'){
    const look=Math.sin(age*7.8+form.side*.65);
    actor.root.rotation.y=Math.PI+look*.48;
    actor.head.rotation.y=look*.98;
    actor.body.rotation.x=.08;
    const marker=this.questions?.[questionIndex];
    const pop=age-.04-(form.column%3)*.08;
    if(marker&&pop>0&&pop<.78){
     questionIndex++;
     actor.head.getWorldPosition(marker.position);
     marker.position.y+=.57+Math.sin(Math.min(1,pop/.24)*Math.PI)*.12;
     marker.scale.setScalar(.47+Math.sin(Math.min(1,pop/.2)*Math.PI)*.17);
     marker.material.opacity=Math.min(1,pop*14,(.78-pop)*9);
     marker.visible=true;
    }
   }
   if(state==='trip'){
    const fall=T.MathUtils.smoothstep(age,0,.14),rise=T.MathUtils.smoothstep(age,.22,tripSeconds);
    const bend=fall*(1-rise);
    actor.body.rotation.x=.94*bend;
    actor.rig.position.y=-.27*bend;
    actor.rig.rotation.z=-trip.side*.29*bend;
    for(const arm of actor.arms){arm.shoulder.rotation.x=-1.10*bend;arm.elbow.rotation.x=-.77*bend;}
    for(const leg of actor.legs){leg.hip.rotation.x=-.62*bend;leg.knee.rotation.x=1.15*bend;}
   }
   if(state==='windup'||state==='pounce'||state==='recover'){
    const kick=attack==='kick',{wind,flight,recovery}=this.attackTiming(attack);
    const lift=state==='pounce'?Math.sin(Math.PI*Math.min(1,age/flight)):0;
    actor.body.rotation.x=state==='pounce'?(kick?-.35:.69):state==='recover'?.51*(1-age/recovery):.19+Math.min(age/wind,1)*.42;
    for(const arm of actor.arms){arm.shoulder.rotation.x=state==='pounce'?(kick?-.72:-1.42):-.52;arm.elbow.rotation.x=-.64;}
    for(const [index,leg] of actor.legs.entries()){
     leg.hip.rotation.x=kick&&index===0?(state==='windup'?-Math.min(1,age/wind)*.82:-1.40*lift):-lift*.63;
     leg.knee.rotation.x=kick&&index===0&&state==='pounce'?.12:.42+lift*.55;
    }
    if(state==='windup'){
     const brace=T.MathUtils.smoothstep(age,0,wind*.44);
     actor.rig.position.y-=brace*.35;
     actor.body.rotation.x=.20+brace*.70;
     for(const leg of actor.legs){leg.hip.rotation.x-=brace*.56;leg.knee.rotation.x+=brace*.85;}
    }
    if(this.level>=11&&!kick&&state==='pounce'){
     const phase=clamp(age/flight,0,1);
     const spin=T.MathUtils.smoothstep(phase,.05,.91)*Math.PI*2;
     const tuck=Math.sin(phase*Math.PI);
     actor.rig.rotation.x=spin;
     actor.rig.position.y=.83*(1-Math.cos(spin));
     actor.rig.position.z=-.83*Math.sin(spin);
     actor.body.rotation.x=.18*tuck;
     for(const arm of actor.arms){arm.shoulder.rotation.x=-.9*tuck;arm.elbow.rotation.x=-1.23*tuck;}
     for(const leg of actor.legs){leg.hip.rotation.x=-1.3*tuck;leg.knee.rotation.x=1.66*tuck;}
    }
   }
   if(state==='rising'){
    const progress=clamp(age/stand,0,1);
    const eased=progress*progress*(3-2*progress);
    actor.root.quaternion.copy(groundPose.q).slerp(new T.Quaternion().setFromAxisAngle(up,Math.PI),eased);
    actor.root.position.y=this.ground(actor.root.position.z,actor.root.position.x)+(groundPose.y-this.ground(groundPose.z,actor.root.position.x))*(1-eased);
    for(const arm of actor.arms)arm.shoulder.rotation.x=-.88*Math.sin(progress*Math.PI);
    for(const leg of actor.legs)leg.knee.rotation.x=.64*Math.sin(progress*Math.PI);
    actor.body.rotation.x=.26*(1-progress);
   }
   if(state==='out'&&braking){
    actor.body.rotation.x=-Math.max(0,.40-age*.6);
    for(const arm of actor.arms)arm.shoulder.rotation.x=-Math.max(0,1.05-age);
   }else if(state==='out'){
    actor.root.rotation.x=-Math.min(1,age*4)*1.41;
    actor.root.position.y=this.ground(actor.root.position.z,actor.root.position.x)+.45*Math.min(1,age*4);
   }
  }
 }
 note(distance){
  const warning=this.people.find(person=>person.state==='windup');
  if(warning){
   if(this.level>=11&&warning.lockedX!==undefined)return '扑击方向已锁定 · 现在横移';
   return warning.attack==='kick'?'留意飞踢 · 准备换边':this.level>=11?'追兵压低身体 · 准备横移':'小心前扑 · 现在换边';
  }
  if(this.slip>0)return '地滑 · 正在站稳';
  const waterDistance=startZ-this.water.z;
  if(distance>waterDistance-27&&distance<waterDistance)return '前方有水渍 · 先引过去，再绕开';
  if(distance>=this.stopDistance&&distance<this.stopDistance+7)return '甩开了 · 准备连掌';
  return '';
 }
 snapshot(){
  const project=(x,y,z)=>{
   const p=new T.Vector3(x,y,z).project(this.world.camera);
   return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2,visible:Math.abs(p.x)<.94&&Math.abs(p.y)<.91&&Math.abs(p.z)<1};
  };
  return {notice:this.anger.visible?{target:this.notice.source.id,position:this.anger.position.toArray(),screen:project(...this.anger.position.toArray())}:null,water:this.water,slip:this.slip,done:this.done,
   ...(this.challengeWave?{wave:{...this.challengeWave}}:{}),
   people:this.people.map(({source,state,age,visibleFor})=>({id:source.id,state,age,visibleFor,screen:project(source.actor.root.position.x,source.actor.root.position.y+.58,source.actor.root.position.z),x:source.actor.root.position.x,y:source.actor.root.position.y,z:source.actor.root.position.z}))};
 }
}
