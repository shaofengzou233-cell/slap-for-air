import {T,box,mergeColored} from './world.js?v=13.9.0';
import {TUNING} from './pace-config.js?v=13.9.0';
import {binObstacle,slidePastBins} from './obstacles.js?v=13.9.0';

const {startZ,speed,laneLimit}=TUNING;
const stand=.22;
const brushDelay=.49, brushEnd=1.16;
const bodyWidth=.53, bodyDepth=.83;
const up=new T.Vector3(0,1,0);

function crossedBody(from,to,runnerBefore,runner){
 const x=(from.x-runnerBefore.x)/bodyWidth,z=(from.z-runnerBefore.z)/bodyDepth;
 const dx=(to.x-runner.x)/bodyWidth-x,dz=(to.z-runner.z)/bodyDepth-z;
 const t=clamp(-(x*dx+z*dz)/Math.max(1e-9,dx*dx+dz*dz),0,1);
 return Math.hypot(x+t*dx,z+t*dz)<=1;
}
const clamp=T.MathUtils.clamp;
const waterRadius={x:1.34,z:2.6};
const wet=(p,w,margin=0)=>((p.x-w.x)/(waterRadius.x+margin))**2+((p.z-w.z)/(waterRadius.z+margin))**2<=1;

export class Chase {
 constructor(world,layout,seed,events){
  this.world=world;this.events=events;this.people=[];this.selected=new Set();
  this.immunity=0;this.slip=0;this.done=false;this.caught=false;this.puddles=new Set();this.notice=null;
  const side=seed===209?-1:1;
  this.water={x:side*2.55,z:startZ-48};
  const brushSide=seed===8676?side:-side;
  this.cart={x:brushSide*5.67,z:startZ-151.2};
  this.pad={x:brushSide*3.16,z:startZ-152.5};
  this.brush={x:brushSide*5.18,z:startZ-155.0,side:brushSide,age:null};
  this.stopDistance=266;
  this.obstacles=[...layout.obstacles,binObstacle('cleaning-cart',this.cart.x,startZ-this.cart.z,startZ)];
  this.root=new T.Group();world.scene.add(this.root);
  this.build();
 }
 build(){
  const {root,water,cart,pad,brush}=this;
  const puddle=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshPhongMaterial({
   color:'#53a6b9',transparent:true,opacity:.58,depthWrite:false,shininess:110,polygonOffset:true,polygonOffsetFactor:-1,
  }));
  this.puddleMesh=puddle;
  puddle.rotation.x=-Math.PI/2;puddle.position.set(water.x,.058,water.z);
  puddle.scale.set(waterRadius.x,waterRadius.z,1);root.add(puddle);
  for(const [x,z,length] of [[-.45,.46,1.3],[.42,-.82,1.6],[-.22,-.12,.7]]){
   const sheen=box(root,water.x+x,.063,water.z+z,.025,.003,length,'#b5dde4');
   sheen.rotation.y=-.23;
  }
  box(root,water.x+Math.sign(water.x)*4.15,.53,water.z+1.83,.63,1.06,.39,'#edbd48');
  this.world.sign(root,'清洁中','小心地滑',.61,.51,water.x+Math.sign(water.x)*4.15,.66,water.z+2.035,'#ebbf4e','#3e4335',148);
  this.world.sign(root,'清洁中','注意水渍',1.0,.66,water.x-Math.sign(water.x)*1.47,.059,water.z+1.69,
   '#d8b85e','#333e3a',104).rotation.x=-Math.PI/2;
  const cartBody=new T.Group();cartBody.position.set(cart.x,0,cart.z);root.add(cartBody);
  box(cartBody,0,.18,0,1.02,.20,.90,'#536263');
  box(cartBody,0,.58,0,.89,.68,.74,'#3d9e9e');
  box(cartBody,0,.96,0,.91,.14,.76,'#e5f2e3');
  for(const x of [-.38,.38])for(const z of [-.35,.35])box(cartBody,x,.09,z,.22,.18,.22,'#324a53');
  this.world.sign(cartBody,'保洁','清扫刷',.76,.46,0,.62,.389,'#306a70','#fff6d9',152);
  mergeColored(cartBody);
  this.pedal=new T.Group();this.pedal.position.set(pad.x,.12,pad.z);root.add(this.pedal);
  box(this.pedal,0,-.027,0,1.80,.105,1.45,'#e0aa29');
  for(const x of [-.64,0,.64])box(this.pedal,x,.028,0,.12,.006,1.18,'#ffdf75');
  this.brushHead=new T.Group();root.add(this.brushHead);
  this.brushArm=box(root,0,.66,0,.12,.12,1,'#5a8183');
  box(this.brushHead,0,.58,0,.53,.26,3.08,'#407d84');
  for(let i=0;i<17;i++)box(this.brushHead,0,.34,(i-8)*.175,.49,.32,.13,'#e9c077');
  mergeColored(this.brushHead);
  this.drawBrush(0);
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
  this.brushArm.material=this.brushArm.material.clone();
  this.brushArm.material.emissive.set('#cf951f');
  this.brushArm.material.emissiveIntensity=0;
  for(const side of [-1,1])box(root,side*2.65,.055,startZ-this.stopDistance,4.5,.015,.09,'#73bbad');
 }
 dispose(){
  this.root.removeFromParent();
  this.brushArm.material.dispose();
  this.puddleMesh.geometry.dispose();this.puddleMesh.material.dispose();
  this.root.traverse(node=>{
   if(node.isMesh&&node.geometry.attributes.color)node.geometry.dispose();
   if(node.material?.map){if(node.isMesh)node.geometry.dispose();node.material.map.dispose();node.material.dispose();}
  });
 }
 log(kind,time,other={}){this.events.push({kind,time,...other});}
 hit(source,time){
  const wave=source.d<21?'intro':source.d>=132&&source.d<145?'cart':source.d>=191&&source.d<202?'late':null;
  const selected=wave&&!this.done&&!this.selected.has(wave)&&this.people.filter(p=>p.state!=='out').length<2;
  if(selected||(!this.done&&time>=(this.notice?.until??0)+1.05)){
   this.notice={source,until:time+(selected?.75:.49)};
  }
  if(!selected)return;
  this.selected.add(wave);
  source.pursuer=true;
  this.people.push({source,state:'down',vx:0,age:0,wave});
 }
 keeps(source){return this.people.some(person=>person.source===source&&(!this.done||person.age<.64));}
 slowdown(){return this.slip>0 ? .59 : 1;}
 stumble(time,kind,player){
  if(this.immunity>0)return;
  this.slip=kind==='player-bump'?.54:.43;this.immunity=1.36;
  const gaps=this.people.filter(p=>p.state==='chase').map(p=>p.source.actor.root.position.z-player.z);
  this.log(kind,time,{gap:gaps.length?Math.min(...gaps):null});
 }
 drawBrush(progress){
  const x=this.brush.x-this.brush.side*3.52*progress,z=this.brush.z;
  this.brushHead.position.set(x,0,z);
  const dx=x-this.cart.x,dz=z-this.cart.z;
  this.brushArm.position.set(this.cart.x+dx*.5,.66,this.cart.z+dz*.5);
  this.brushArm.scale.z=Math.hypot(dx,dz);
  this.brushArm.rotation.y=Math.atan2(dx,dz);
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
  const brush=this.brush;
  if(brush.age===null&&Math.abs(player.x-this.pad.x)<=.90&&Math.abs(player.z-this.pad.z)<=.72){
   brush.age=0;this.log('brush-trigger',time,{people:this.snapshot().people});
  }
  const previous=brush.age;
  if(previous!==null)brush.age+=dt;
  const sweeping=brush.age!==null&&brush.age>=brushDelay&&brush.age<=brushEnd;
  if(brush.age!==null){
   this.brushArm.material.emissiveIntensity=brush.age<brushEnd?.54:0;
   this.pedal.position.y=.12-.067*clamp(brush.age/.095,0,1);
   this.drawBrush(brush.age<=brushEnd?clamp((brush.age-brushDelay)/(brushEnd-brushDelay),0,1):clamp(1-(brush.age-brushEnd)/.30,0,1));
  }
  for(const person of this.people)this.advance(person,dt,player,previousPlayer,time,sweeping);
  if(previous!==null&&previous<brushEnd&&brush.age>=brushEnd)this.log('brush-finished',time,{count:brush.hits??0,people:this.snapshot().people});
  this.people=this.people.filter(person=>person.state!=='out'||person.age<.64);
 }
 drop(person,time,kind){
  person.state='out';person.age=0;person.braking=kind==='chase-stop';person.slide=kind==='brush-clear'?-this.brush.side*2.5:person.vx*.35;
  person.origin=person.source.actor.root.position.clone();person.vx=0;
  person.source.state='chase-exit';
  this.log(kind,time,{target:person.source.id,x:person.source.actor.root.position.x,z:person.source.actor.root.position.z});
 }
 advance(person,dt,player,previousPlayer,time,sweeping){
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
  let goal=player.x;
  if(waterAhead>3.1&&waterAhead<4.2&&nearWater)goal+=Math.sign(p.x-this.water.x||p.x)*.25;
  person.vx=T.MathUtils.damp(person.vx,clamp((goal-p.x)*6.4,-10,10),nearWater?1.1:5.5,dt);
  // Keep the same forward pace as a clean run. When a runner blocks the path,
  // contact is handled separately instead of increasing the follower's speed.
  const next={x:clamp(p.x+person.vx*dt,-laneLimit,laneLimit),z:p.z-speed*dt};
  const {position,touched}=slidePastBins(p,next,this.obstacles);
  if(touched&&position.z>=p.z-.013)person.vx+=Math.sign(p.x-touched.x||goal-touched.x||1)*21*dt;
  // A protected runner can move away while the follower brakes at close range.
  const holdBack=this.immunity>0||Math.abs(position.x-player.x)>bodyWidth*.9;
  const nextZ=holdBack?Math.min(p.z,Math.max(position.z,player.z+.65)):position.z;
  p.set(position.x,0,nextZ);
  root.rotation.y=Math.PI-clamp(person.vx*.050,-.49,.49);
  if(wet(p,this.water)){this.drop(person,time,'chase-slip');return;}
  if(sweeping&&Math.abs(p.x-this.brushHead.position.x)<.46&&Math.abs(p.z-this.brush.z)<1.75){
   this.brush.hits=(this.brush.hits??0)+1;this.drop(person,time,'brush-clear');return;
  }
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
  if(distance>21&&distance<48)return '前方有水渍 · 先引过去，再绕开';
  if(distance>136&&distance<153)return '带到踏板一侧 · 踩下后刷子横扫';
  if(distance>=this.stopDistance&&distance<this.stopDistance+7)return '甩开了 · 准备连掌';
  return '';
 }
 snapshot(){
  const project=(x,y,z)=>{
   const p=new T.Vector3(x,y,z).project(this.world.camera);
   return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2,visible:Math.abs(p.x)<.94&&Math.abs(p.y)<.91&&Math.abs(p.z)<1};
  };
  return {notice:this.anger.visible?{target:this.notice.source.id,position:this.anger.position.toArray(),screen:project(...this.anger.position.toArray())}:null,water:this.water,pad:this.pad,brush:{x:this.brush.x,z:this.brush.z,headX:this.brushHead.position.x,screen:project(this.brushHead.position.x,.55,this.brush.z),age:this.brush.age,side:this.brush.side},slip:this.slip,done:this.done,
   people:this.people.map(({source,state,age})=>({id:source.id,state,age,screen:project(source.actor.root.position.x,.58,source.actor.root.position.z),x:source.actor.root.position.x,y:source.actor.root.position.y,z:source.actor.root.position.z}))};
 }
}
