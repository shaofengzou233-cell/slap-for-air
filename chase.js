import {T,box} from './world.js?v=13.12.1';
import {TUNING} from './pace-config.js?v=13.12.1';
import {slidePastBins} from './obstacles.js?v=13.12.1';

const {startZ,speed,laneLimit}=TUNING;
const stand=.22;
const secondWaves=[
 {key:'intro',from:0,to:21,max:1,cap:1},
 {key:'first-pack',from:24,to:34,max:1,cap:2},
 {key:'water-pack',from:34,to:45,max:1,cap:3},
 {key:'after-water',from:64,to:88,max:2,cap:3},
 {key:'second-pack',from:107,to:121,max:1,cap:3},
 {key:'third-pack',from:128,to:145,max:2,cap:4},
 {key:'late',from:189,to:218,max:2,cap:3},
];
const offsets=[0,-.76,.79,1.36];
const reaction=[5.5,4.92,5.84,5.18];
const bodyWidth=.53, bodyDepth=.83;
const up=new T.Vector3(0,1,0);

function crossedBody(from,to,runnerBefore,runner){
 const x=(from.x-runnerBefore.x)/bodyWidth,z=(from.z-runnerBefore.z)/bodyDepth;
 const dx=(to.x-runner.x)/bodyWidth-x,dz=(to.z-runner.z)/bodyDepth-z;
 const t=clamp(-(x*dx+z*dz)/Math.max(1e-9,dx*dx+dz*dz),0,1);
 return Math.hypot(x+t*dx,z+t*dz)<=1;
}
const clamp=T.MathUtils.clamp;
// Both the floor mesh and the point test use these same sampled shoreline vertices.
export function waterShape(seed, x, z, classic=false){
 const phase=(seed%97)*.31;
 const outline=Array.from({length:64},(_,i)=>{
  const angle=i*Math.PI/32;
  const radius=.931+.035*Math.sin(3*angle+phase)+.021*Math.cos(5*angle-phase)+.012*Math.sin(7*angle+phase*2);
  const shoreline=classic?radius:.896+.061*Math.sin(2*angle+phase)+.139*Math.sin(3*angle-phase)+.040*Math.cos(4*angle+phase);
  return {x:Math.cos(angle)*Math.min(1,shoreline)*1.34,z:Math.sin(angle)*Math.min(1,shoreline)*(classic?2.6:1.14)};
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
 constructor(world,layout,seed,events,pursuit=null,classicWater=false){
  this.world=world;this.events=events;this.people=[];this.selected=new Set();this.lastJoin=-Infinity;
  this.immunity=0;this.slip=0;this.done=false;this.caught=false;this.puddles=new Set();this.notice=null;
  const side=seed===209?-1:1;
  this.water=waterShape(seed,pursuit?.waterX??side*2.55,startZ-(pursuit?.waterDistance??48),classicWater);
  this.stopDistance=pursuit?.stopDistance??266;
  this.waves=pursuit?.waves??secondWaves;
  this.showOrdinaryReactions=!pursuit;
  this.obstacles=layout.obstacles;
  this.root=new T.Group();world.scene.add(this.root);
  this.build();
 }
 build(){
  const {root,water}=this;
  const contour=new T.Shape(water.outline.map(point=>new T.Vector2(point.x,-point.z)));
  const puddle=new T.Mesh(new T.ShapeGeometry(contour),new T.MeshPhongMaterial({
   color:'#5a9fa8',transparent:true,opacity:.69,depthWrite:false,shininess:100,polygonOffset:true,polygonOffsetFactor:-1,
  }));
  this.surfaceMeshes=[puddle];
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
  box(root,water.x+Math.sign(water.x)*4.15,.53,water.z+1.83,.63,1.06,.39,'#b8c9cc');
  this.world.sign(root,'小心地滑','水渍',.61,.51,water.x+Math.sign(water.x)*4.15,.66,water.z+2.035,'#d1e6e5','#3e5557',148);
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
  for(const side of [-1,1])box(root,side*2.65,.055,startZ-this.stopDistance,4.5,.015,.09,'#73bbad');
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
  const wave=this.waves.find(entry=>source.d>=entry.from&&source.d<entry.to);
  const crowd=this.people.filter(p=>p.state!=='out');
  const active=wave&&this.people.filter(p=>p.wave===wave.key&&p.state!=='out').length;
  const selected=wave&&!this.done&&!this.selected.has(source.id)&&active<wave.max&&crowd.length<wave.cap
    &&time-this.lastJoin>=.46;
  // One expression at a time, including ordinary hit reactions.
  const noticeFree=selected||time>=(this.notice?.until??0)+1.05;
  if(!this.done&&noticeFree&&(this.showOrdinaryReactions||selected))this.notice={source,until:time+(selected?.42:.49)};
  if(!selected)return;
  const slot=offsets.findIndex((_,i)=>!crowd.some(p=>p.slot===i));
  this.selected.add(source.id);
  this.lastJoin=time;
  source.pursuer=true;
  this.people.push({source,state:'down',vx:0,age:0,wave:wave.key,slot});
  this.log('chase-selected',time,{target:source.id,wave:wave.key,slot});
 }
 keeps(source){return this.people.some(person=>person.source===source&&(!this.done||person.age<.64));}
 slowdown(){return this.slip>0 ? .59 : 1;}
 stumble(time,kind,player){
  if(this.immunity>0)return;
  this.slip=kind==='player-bump'?.54:.43;this.immunity=1.36;
  const gaps=this.people.filter(p=>p.state==='chase').map(p=>p.source.actor.root.position.z-player.z);
  this.log(kind,time,{gap:gaps.length?Math.min(...gaps):null,x:player.x,z:player.z});
 }
 step(dt,player,distance,time,previousPlayer){
  this.time=time;
  this.slip=Math.max(0,this.slip-dt);this.immunity=Math.max(0,this.immunity-dt);
  if(this.done)return;
  if(distance>=this.stopDistance){
   this.done=true;
   for(const person of this.people)if(person.state!=='out')this.drop(person,time,'chase-stop');
   this.log('escape',time);return;
  }
  if(wet(player,this.water)&&!this.puddles.has('player')){
   this.puddles.add('player');this.stumble(time,'player-slip',player);
  }
  for(const person of this.people){
   this.advance(person,dt,player,previousPlayer,time);
   if(this.caught)break;
  }
  this.people=this.people.filter(person=>person.state!=='out'||person.age<.64);
 }
 drop(person,time,kind){
  person.state='out';person.age=0;person.braking=kind==='chase-stop';person.slide=person.vx*.35;
  person.origin=person.source.actor.root.position.clone();person.vx=0;
  person.source.state='chase-exit';
  this.log(kind,time,{target:person.source.id,x:person.source.actor.root.position.x,z:person.source.actor.root.position.z});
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
   person.groundPose={q:root.quaternion.clone(),y:p.y};
   this.log('chase-rise',time,{target:source.id,wave:person.wave,x:p.x,z:p.z});
  }
  person.age+=dt;
  if(person.state==='rising'){
   const riseMove={x:p.x,z:p.z-5.0*dt};
   p.z=slidePastBins(p,riseMove,this.obstacles).position.z;
   if(person.age<stand)return;
   person.state='chase';person.age=0;p.y=0;root.rotation.set(0,Math.PI,0);
   this.log('chase-run',time,{target:source.id,x:p.x,z:p.z});
  }
  const from={x:p.x,z:p.z};
  const gap=p.z-player.z;
  const waterAhead=p.z-this.water.z;
  const nearWater=waterAhead>-1&&waterAhead<10&&Math.abs(p.x-this.water.x)<1.48;
  const offset=offsets[person.slot]*clamp((gap-1.1)/2.5,0,1);
  let goal=player.x+offset;
  if(waterAhead>3.1&&waterAhead<4.2&&nearWater)goal+=Math.sign(p.x-this.water.x||p.x)*.25;
  person.vx=T.MathUtils.damp(person.vx,clamp((goal-p.x)*6.4,-10,10),nearWater?1.1:reaction[person.slot],dt);
  // Keep the same forward pace as a clean run. When a runner blocks the path,
  // contact is handled separately instead of increasing the follower's speed.
  const next={x:clamp(p.x+person.vx*dt,-laneLimit,laneLimit),z:p.z-speed*dt};
  const {position,touched}=slidePastBins(p,next,this.obstacles);
  if(touched&&position.z>=p.z-.013)person.vx+=Math.sign(p.x-touched.x||goal-touched.x||1)*21*dt;
  // A protected runner can move away while the follower brakes at close range.
  const holdBack=this.immunity>0||Math.abs(position.x-player.x)>bodyWidth*.9;
  const steppedZ=Math.max(position.z,next.z);
  let nextZ=holdBack?Math.min(p.z,Math.max(steppedZ,player.z+.65)):steppedZ;
  let nextX=position.x;
  // Braking behind another runner preserves physical spacing without moving anyone forward.
  for(const other of this.people){
   if(other===person||other.state!=='chase')continue;
   const runner=other.source.actor.root.position;
   const lateral=Math.abs(nextX-runner.x);
   if(lateral>=.61)continue;
   const minimum=.94*Math.sqrt(1-(lateral/.61)**2);
   if(p.z>=runner.z&&nextZ<runner.z+minimum)nextZ=Math.min(p.z,runner.z+minimum);
   if(Math.abs(nextZ-runner.z)<minimum&&Math.abs(nextX-runner.x)<Math.abs(p.x-runner.x))nextX=p.x;
  }
  p.set(nextX,0,nextZ);
  root.rotation.y=Math.PI-clamp(person.vx*.050,-.49,.49);
  if(wet(p,this.water)){this.drop(person,time,'chase-slip');return;}
  if(this.immunity<=0&&gap<2&&crossedBody(from,p,previousPlayer,player)){
   this.log('caught',time,{target:source.id,x:p.x,z:p.z,runner:{...player}});this.caught=true;
  }
 }
 pose(time){
  const notice=this.notice;
  this.anger.visible=Boolean(notice&&notice.until>this.time);
  if(this.anger.visible){
   notice.source.actor.head.getWorldPosition(this.anger.position);
   this.anger.position.y+=.68;
   this.anger.material.opacity=clamp((notice.until-this.time)*7,0,1);
  }
  for(const {source,state,age,braking,groundPose} of this.people){
   const actor=source.actor;
   if(state==='down')continue;
   actor.pose(time,{run:state==='out'||state==='rising'?0:1});
   if(state==='rising'){
    const progress=clamp(age/stand,0,1);
    const eased=progress*progress*(3-2*progress);
    actor.root.quaternion.copy(groundPose.q).slerp(new T.Quaternion().setFromAxisAngle(up,Math.PI),eased);
    actor.root.position.y=groundPose.y*(1-eased);
    for(const arm of actor.arms)arm.shoulder.rotation.x=-.88*Math.sin(progress*Math.PI);
    for(const leg of actor.legs)leg.knee.rotation.x=.64*Math.sin(progress*Math.PI);
    actor.body.rotation.x=.26*(1-progress);
   }
   if(state==='out'&&braking){
    actor.body.rotation.x=-Math.max(0,.40-age*.6);
    for(const arm of actor.arms)arm.shoulder.rotation.x=-Math.max(0,1.05-age);
   }else if(state==='out'){
    actor.root.rotation.x=-Math.min(1,age*4)*1.41;
    actor.root.position.y=.45*Math.min(1,age*4);
   }
  }
 }
 note(distance){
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
   people:this.people.map(({source,state,age})=>({id:source.id,state,age,screen:project(source.actor.root.position.x,.58,source.actor.root.position.z),x:source.actor.root.position.x,y:source.actor.root.position.y,z:source.actor.root.position.z}))};
 }
}
