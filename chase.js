import {T,box,mergeColored} from './world.js?v=13.7.0';
import {TUNING} from './pace-config.js?v=13.7.0';
import {binObstacle,slidePastBins} from './obstacles.js?v=13.7.0';

const {startZ,speed,laneLimit}=TUNING;
const stand=.26, windup=.45, leap=.32, pursuitSpeed=speed*1.22;
const brushDelay=.23, brushEnd=.67;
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
  this.immunity=0;this.slip=0;this.done=false;this.caught=false;this.puddles=new Set();this.attackRest=0;this.focus=null;this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,42);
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
  this.pedal=new T.Group();this.pedal.position.set(pad.x,.12,pad.z);root.add(this.pedal);
  box(this.pedal,0,-.027,0,1.80,.105,1.45,'#e0aa29');
  for(const x of [-.64,0,.64])box(this.pedal,x,.028,0,.12,.006,1.18,'#ffdf75');
  this.brushHead=new T.Group();root.add(this.brushHead);
  this.brushArm=box(root,0,.66,0,.12,.12,1,'#5a8183');
  box(this.brushHead,0,.58,0,.53,.26,3.08,'#407d84');
  for(let i=0;i<17;i++)box(this.brushHead,0,.34,(i-8)*.175,.49,.32,.13,'#e9c077');
  mergeColored(this.brushHead);
  this.drawBrush(0);
  this.directionMark=box(root,0,.076,0,.095,.012,1,'#f6b25c');
  this.directionMark.visible=false;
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
  const limit=wave==='cart'?2:1;
  if(!wave||this.done||this.people.filter(p=>p.state!=='out').length>=2||[...this.selected].filter(id=>id.startsWith(wave+':')).length>=limit)return;
  this.selected.add(wave+':'+source.id);
  source.pursuer=true;
  this.people.push({source,state:'down',vx:0,age:0,wave});
  if(wave==='intro')this.focus={kind:'rise',source,until:time+1.42};
 }
 keeps(source){return this.people.some(person=>person.source===source&&(!this.done||person.age<.64));}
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
 step(dt,player,distance,time,previousPlayer){
  this.attackRest=Math.max(0,this.attackRest-dt);
  this.slip=Math.max(0,this.slip-dt);this.immunity=Math.max(0,this.immunity-dt);
  if(this.done)return;
  if(distance>=this.stopDistance){
   this.done=true;
   for(const person of this.people)if(person.state!=='out')this.drop(person,time,'chase-stop');
   this.log('escape',time);return;
  }
  if(wet(player,this.water)&&!this.puddles.has('player')){
   this.puddles.add('player');this.stumble(time,'player-slip');
   this.focus={kind:'water',source:this.world.hero,until:time+.82};
  }
  const brush=this.brush;
  if(brush.age===null&&Math.abs(player.x-this.pad.x)<=.90&&Math.abs(player.z-this.pad.z)<=.72){
   brush.age=0;this.focus={kind:'brush',until:time+1.36};this.log('brush-trigger',time,{people:this.snapshot().people});
  }
  const previous=brush.age;
  if(previous!==null)brush.age+=dt;
  const sweeping=brush.age!==null&&brush.age>=brushDelay&&brush.age<=brushEnd;
  if(brush.age!==null){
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
  if(kind==='chase-slip')this.focus={kind:'water',source:person.source,until:time+.86};person.source.state='chase-exit';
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
   if(person.age<stand)return;
   person.state='chase';person.age=0;p.y=0;root.rotation.set(0,Math.PI,0);
   this.log('chase-run',time,{target:source.id,x:p.x,z:p.z});
  }
  const from={x:p.x,z:p.z};
  const gap=p.z-player.z;
  const direction=dt?clamp((player.x-previousPlayer.x)/dt,-12,12):0;
  const waterAhead=p.z-this.water.z;
  const nearWater=waterAhead>-1&&waterAhead<10&&Math.abs(p.x-this.water.x)<1.36;
  let goal=player.x;
  if(waterAhead>3.1&&waterAhead<4.2&&nearWater)goal+=Math.sign(p.x-this.water.x||p.x)*.25;
  if(person.state==='windup'){
   if(person.age<.22)person.lock=clamp(player.x+direction*.09,-laneLimit,laneLimit);
   goal=person.lock;
  }
  const inAir=person.state==='lunge';
  if(!inAir)person.vx=T.MathUtils.damp(person.vx,clamp((goal-p.x)*7,-12.5,12.5),nearWater?1.10:8.3,dt);
  const lateral=inAir?person.launchX:person.vx;
  let velocity=pursuitSpeed;
  if(person.state==='recover')velocity=speed*.63;
  else if(inAir)velocity=speed+7.0;
  else if(gap<1.02)velocity=speed*.96;
  const next={x:clamp(p.x+lateral*dt,-laneLimit,laneLimit),z:p.z-velocity*dt};
  const {position,touched}=slidePastBins(p,next,this.obstacles);
  if(touched&&!inAir&&position.z>=p.z-.013)person.vx+=Math.sign(p.x-touched.x||goal-touched.x||1)*22*dt;
  const height=inAir?Math.sin(Math.PI*clamp(person.age/leap,0,1))*.44:0;
  p.set(position.x,height,position.z);
  root.rotation.y=Math.PI-clamp(lateral*.050,-.55,.55);
  if(height<.11&&wet(p,this.water)){this.drop(person,time,'chase-slip');return;}
  if(sweeping&&Math.abs(p.x-this.brushHead.position.x)<.46&&Math.abs(p.z-this.brush.z)<1.75){
   this.brush.hits=(this.brush.hits??0)+1;this.drop(person,time,'brush-clear');return;
  }
  if(inAir){
   if(this.immunity<=0&&!touched&&crossedBody(from,p,previousPlayer,player)){
    this.log('caught',time,{target:source.id,x:p.x,z:p.z,height});this.caught=true;return;
   }
   if(person.age>=leap||touched){
    this.log('chase-dodge',time,{target:source.id,blocked:!!touched});
    person.state='recover';person.age=0;person.vx*=.43;this.attackRest=1.22;
   }
   return;
  }
  if(person.state==='recover'&&person.age>=.66){
   person.state='chase';this.log('chase-recover',time,{target:source.id});
  }
  if(person.state==='windup'&&person.age>=windup){
   person.launchX=clamp((person.lock-p.x)/.21,-10.5,10.5);
   person.state='lunge';person.age=0;
   this.log('chase-lunge',time,{target:source.id,x:p.x,z:p.z,dx:person.launchX*leap});
   return;
  }
  if(person.state==='chase'&&gap<2.45&&gap>.28&&Math.abs(p.x-player.x)<1.42&&this.immunity<=0&&this.attackRest<=0&&startZ-player.z<this.stopDistance-10
   &&!this.people.some(other=>other.state==='windup'||other.state==='lunge')){
   person.state='windup';person.age=0;person.lock=player.x;
   this.log('chase-windup',time,{target:source.id,x:p.x,z:p.z});
  }
 }
 pose(time){
  this.directionMark.visible=false;
  for(const {source,state,age,braking,groundPose,lock} of this.people){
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
   if(state==='windup'){
    actor.body.rotation.x=-.44;
    if(age>.22){
     const {x,z}=actor.root.position;
     const dx=clamp((lock-x)/.21,-10.5,10.5)*leap,dz=-(speed+7)*leap;
     this.directionMark.position.set(x+dx/2,.076,z+dz/2);
     this.directionMark.scale.z=Math.hypot(dx,dz);
     this.directionMark.rotation.y=Math.atan2(dx,dz);
     this.directionMark.visible=true;
    }
    for(const arm of actor.arms)arm.shoulder.rotation.x=-1.52;
   }
   if(state==='lunge'){
    actor.body.rotation.x=.52;
    for(const arm of actor.arms)arm.shoulder.rotation.x=-1.87;
    for(const leg of actor.legs)leg.knee.rotation.x=.83;
   }
   if(state==='recover'){
    const settle=Math.max(0,1-age/.51);
    actor.body.rotation.x=.91*settle;
    for(const arm of actor.arms)arm.shoulder.rotation.x=-1.19*settle;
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
 renderFocus(time){
  const focus=this.focus;
  if(!focus||focus.until<=time){this.inset=null;return;}
  const {renderer,scene}=this.world,camera=this.camera;
  const center=focus.kind==='brush'?{x:this.brush.x-this.brush.side*2.0,z:this.brush.z+.29}:
   focus.kind==='water'?{x:this.water.x,z:this.water.z+.28}:focus.source.actor.root.position;
  const width=Math.min(218,Math.floor(innerWidth*.55)),height=Math.round(width*.74);
  const left=12,bottom=Math.max(84,Math.round(innerHeight*.108));
  const span=focus.kind==='brush'?8.5:focus.kind==='water'?6.8:5.1;
  camera.left=-span/2;camera.right=span/2;
  camera.top=span*height/width/2;camera.bottom=-camera.top;
  camera.position.set(center.x+.45,8,center.z+4.5);
  camera.lookAt(center.x,.58,center.z);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  renderer.setViewport(left,bottom,width,height);
  renderer.setScissor(left,bottom,width,height);
  renderer.setScissorTest(true);
  const culled=this.people.map(({source})=>source.actor.root).filter(root=>!root.visible);
  for(const root of culled)root.visible=true;
  renderer.render(scene,camera);
  for(const root of culled)root.visible=false;
  renderer.setScissorTest(false);
  renderer.setViewport(0,0,innerWidth,innerHeight);
  const rect={left,top:innerHeight-bottom-height,width,height};
  this.inset={kind:focus.kind,...rect,
   people:this.people.map(({source,state})=>{
    const position=source.actor.root.position.clone().add(new T.Vector3(0,.82,0)).project(camera);
    return {id:source.id,state,x:left+(position.x+1)*width/2,y:rect.top+(1-position.y)*height/2,
     visible:Math.abs(position.x)<.95&&Math.abs(position.y)<.95};
   })};
 }
 note(distance){
  if(this.slip>0)return '地滑 · 正在站稳';
  if(this.people.some(p=>p.state==='windup'))return '快横移！';
  if(distance>21&&distance<48)return '前方有水渍 · 先引过去，再绕开';
  if(distance>136&&distance<153)return '带到踏板一侧 · 踩下后刷子横扫';
  if(distance>=this.stopDistance&&distance<this.stopDistance+7)return '甩开了 · 准备连掌';
  return '';
 }
 snapshot(){
  return {inset:this.inset??null,water:this.water,pad:this.pad,brush:{x:this.brush.x,z:this.brush.z,headX:this.brushHead.position.x,age:this.brush.age,side:this.brush.side},slip:this.slip,done:this.done,
   people:this.people.map(({source,state,age,lock,launchX})=>({id:source.id,state,age,lock,launchX,x:source.actor.root.position.x,y:source.actor.root.position.y,z:source.actor.root.position.z}))};
 }
}
