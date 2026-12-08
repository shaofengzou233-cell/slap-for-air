import {T,box,mergeColored} from './world.js?v=13.6.0';
import {TUNING} from './pace-config.js?v=13.6.0';
import {binObstacle,slidePastBins} from './obstacles.js?v=13.6.0';

const {startZ,speed,laneLimit}=TUNING;
const rise=.94, stand=.19, windup=.46, pursuitSpeed=speed*1.22;
const clamp=T.MathUtils.clamp;
const waterRadius={x:1.34,z:2.6};
const wet=(p,w,margin=0)=>((p.x-w.x)/(waterRadius.x+margin))**2+((p.z-w.z)/(waterRadius.z+margin))**2<=1;

export class Chase {
 constructor(world,layout,seed,events){
  this.world=world;this.events=events;this.people=[];this.selected=new Set();
  this.immunity=0;this.slip=0;this.done=false;this.caught=false;this.puddles=new Set();
  const side=seed===209?-1:1;
  this.water={x:side*2.55,z:startZ-48};
  const brushSide=seed===8676?side:-side;
  this.cart={x:brushSide*5.67,z:startZ-151.2};
  this.pad={x:brushSide*3.16,z:startZ-152.5};
  this.brush={x:brushSide*5.18,z:startZ-153.1,side:brushSide,age:null};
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
  this.pedal=box(root,pad.x,.072,pad.z,1.80,.078,1.45,'#d3a645');
  for(const x of [-.64,0,.64])box(root,pad.x+x,.113,pad.z,.12,.006,1.18,'#f5d875');
  this.brushHead=new T.Group();root.add(this.brushHead);
  this.brushArm=box(root,0,.66,0,.12,.12,1,'#5a8183');
  box(this.brushHead,0,.58,0,.53,.26,3.08,'#407d84');
  for(let i=0;i<17;i++)box(this.brushHead,0,.34,(i-8)*.175,.49,.32,.13,'#e9c077');
  mergeColored(this.brushHead);
  this.drawBrush(0);
  for(const side of [-1,1])box(root,side*2.65,.055,startZ-this.stopDistance,4.5,.015,.09,'#73bbad');
 }
 dispose(){
  this.root.removeFromParent();
  this.puddleMesh.geometry.dispose();this.puddleMesh.material.dispose();
  this.root.traverse(node=>{
   if(node.isMesh&&node.geometry.attributes.color)node.geometry.dispose();
   if(node.material?.map){node.geometry.dispose();node.material.map.dispose();node.material.dispose();}
  });
 }
 log(kind,time,other={}){this.events.push({kind,time,...other});}
 hit(source,time){
  const wave=source.d<21?'intro':source.d>=127&&source.d<140?'cart':source.d>=191&&source.d<202?'late':null;
  const limit=wave==='intro'?1:wave==='cart'?2:1;
  if(!wave||this.done||this.people.length>=4||[...this.selected].filter(id=>id.startsWith(wave+':')).length>=limit)return;
  this.selected.add(wave+':'+source.id);
  this.people.push({source,born:time,state:'down',vx:0,age:0,wave});
 }
 keeps(source){return this.people.some(person=>person.source===source&&person.state!=='out');}
 slowdown(){return this.slip>0 ? .59 : 1;}
 stumble(time,kind){
  if(this.immunity>0)return;
  this.slip=.43;this.immunity=1.4;this.log(kind,time);
 }
 drawBrush(progress){
  const x=this.brush.x-this.brush.side*3.52*progress,z=this.brush.z;
  this.brushHead.position.set(x,0,z);
  const dx=x-this.cart.x,dz=z-this.cart.z;
  this.brushArm.position.set(this.cart.x+dx*.5,.66,this.cart.z+dz*.5);
  this.brushArm.scale.z=Math.hypot(dx,dz);
  this.brushArm.rotation.y=Math.atan2(dx,dz);
 }
 step(dt,player,distance,time){
  this.slip=Math.max(0,this.slip-dt);this.immunity=Math.max(0,this.immunity-dt);
  if(this.done)return;
  if(distance>=this.stopDistance){
   this.done=true;
   for(const person of this.people)if(person.state!=='out')this.drop(person,time,'chase-stop');
   this.log('escape',time);return;
  }
  if(wet(player,this.water)&&!this.puddles.has('player')){
   this.puddles.add('player');this.stumble(time,'player-slip');
  }
  const brush=this.brush;
  if(brush.age===null&&Math.abs(player.x-this.pad.x)<=.90&&Math.abs(player.z-this.pad.z)<=.72){
   brush.age=0;this.pedal.scale.y*=.50;this.log('brush-trigger',time,{people:this.snapshot().people});
  }
  const previous=brush.age;
  if(previous!==null)brush.age+=dt;
  const sweeping=brush.age!==null&&brush.age>=.40&&brush.age<=.72;
  if(brush.age!==null)this.drawBrush(brush.age<=.72?clamp((brush.age-.40)/.32,0,1):clamp(1-(brush.age-.72)/.27,0,1));
  for(const person of this.people)this.advance(person,dt,player,time,sweeping);
  if(previous!==null&&previous<.72&&brush.age>=.72)this.log('brush-finished',time,{count:brush.hits??0,people:this.snapshot().people});
  this.people=this.people.filter(person=>person.state!=='out'||person.age<.64);
 }
 drop(person,time,kind){
  person.state='out';person.age=0;person.braking=kind==='chase-stop';person.vx=0;person.source.state='chase-exit';
  this.log(kind,time,{target:person.source.id,x:person.source.actor.root.position.x,z:person.source.actor.root.position.z});
 }
 advance(person,dt,player,time,sweeping){
  const {source}=person,root=source.actor.root,p=root.position;
  if(person.state==='out'){person.age+=dt;return;}
  if(person.state==='down'){
   if(time-person.born<rise||source.state==='falling')return;
   person.state='rising';person.age=0;source.state='chasing';
   this.log('chase-rise',time,{target:source.id,wave:person.wave});
  }
  person.age+=dt;
  if(person.state==='rising'){
   if(person.age<stand)return;
   person.state='chase';person.delay=.19;
   p.y=0;root.rotation.set(0,Math.PI,0);
  }
  const gap=p.z-player.z;
  let goal=player.x;
  const waterAhead=p.z-this.water.z;
  if(waterAhead>3.1&&waterAhead<4.2&&Math.abs(p.x-this.water.x)<1.38)goal+=Math.sign(p.x-this.water.x||p.x)*.25;
  if(person.state==='windup')goal=person.lock;
  const vx=clamp((goal-p.x)*5.3,-7.2,7.2);
  person.delay=Math.max(0,(person.delay??0)-dt);
  const approachingWater=waterAhead>-1&&waterAhead<11&&Math.abs(p.x-this.water.x)<1.40;
  const reaction=person.delay>0?0:person.state==='windup'?4:approachingWater?.72:5.5;
  person.vx=T.MathUtils.damp(person.vx,vx,reaction,dt);
  const velocity=person.state==='recover'?speed*.67:gap<.40?speed*.85:pursuitSpeed;
  const next={x:clamp(p.x+person.vx*dt,-laneLimit,laneLimit),z:p.z-velocity*dt};
  const {position,touched}=slidePastBins(p,next,this.obstacles);
  if(touched&&position.z>=p.z-.013)person.vx+=Math.sign(p.x-touched.x||goal-touched.x||1)*18*dt;
  p.set(position.x,0,position.z);
  root.rotation.y=Math.PI-clamp(person.vx*.041,-.36,.36);
  if(wet(p,this.water)){
   this.drop(person,time,'chase-slip');return;
  }
  if(sweeping&&Math.abs(p.x-this.brushHead.position.x)<.46&&Math.abs(p.z-this.brush.z)<1.75){
   this.brush.hits=(this.brush.hits??0)+1;this.drop(person,time,'brush-clear');return;
  }
  if(person.state==='recover'&&person.age>=.78)person.state='chase';
  if(person.state==='windup'&&person.age>=windup){
   if(this.immunity<=0&&Math.abs(p.x-player.x)<.53&&Math.abs(p.z-player.z)<.92){
    this.log('caught',time,{target:source.id,x:p.x,z:p.z});this.caught=true;return;
   }
   this.immunity=Math.max(this.immunity,.36);
   this.log('chase-dodge',time,{target:source.id});person.state='recover';person.age=0;return;
  }
  if(person.state==='chase'&&gap<1.69&&gap>-.2&&Math.abs(p.x-player.x)<.86&&this.immunity<=0&&!this.people.some(other=>other.state==='windup')){
   person.state='windup';person.age=0;person.lock=player.x;
   this.log('chase-windup',time,{target:source.id});
  }
 }
 pose(time){
  for(const {source,state,age,braking} of this.people){
   const actor=source.actor;
   if(state==='down')continue;
   actor.pose(time,{run:state==='out'||state==='rising'?0:1});
   if(state==='rising'){
    const progress=clamp(age/stand,0,1);
    actor.root.rotation.set(-1.38*(1-progress),Math.PI,-.35*(1-progress));
    actor.root.position.y=.28*(1-progress);
    actor.body.rotation.x=.26*(1-progress);
   }
   if(state==='windup'){
    actor.body.rotation.x=-.44;
    for(const arm of actor.arms)arm.shoulder.rotation.x=-1.52;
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
  if(this.people.some(p=>p.state==='windup'))return '快横移！';
  if(distance>21&&distance<48)return '前方有水渍 · 先引过去，再绕开';
  if(distance>136&&distance<153)return '带到踏板一侧 · 踩下后刷子横扫';
  if(distance>=this.stopDistance&&distance<this.stopDistance+7)return '甩开了 · 准备连掌';
  return this.people.some(p=>p.state==='chase')?'有人追上来了':'';
 }
 snapshot(){
  return {water:this.water,pad:this.pad,brush:{x:this.brush.x,z:this.brush.z,age:this.brush.age,side:this.brush.side},slip:this.slip,done:this.done,
   people:this.people.map(({source,state,age})=>({id:source.id,state,age,x:source.actor.root.position.x,z:source.actor.root.position.z}))};
 }
}
