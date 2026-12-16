import {T,box,mergeColored} from './world.js?v=20.5.3';
import {TUNING,rng} from './pace-config.js?v=17.0.0';
import {railPassengerPose,TRAIN} from './trial-courses.js?v=21.1.0';

const FRONT=TRAIN.front,PORT=1.24,OPEN=.46;
const zAt=d=>TUNING.startZ-d;

function trainShell(world,layout){
 const shell=new T.Group();
 const ends=[{z:10},...layout.doors,{z:zAt(layout.length+21)}];
 for(let i=0;i<ends.length-1;i++){
  const front=ends[i].z-(i>0?PORT:0),back=ends[i+1].z+(i+1<ends.length-1?PORT:0),span=front-back;
  const rail=near=>box(shell,FRONT+.01,.66,(front+back)/2,.035,.12,span,near);
  box(shell,FRONT+.15,1.34,(front+back)/2,.28,2.68,span,'#dce5eb');
  rail('#36718e');
  box(shell,FRONT-.006,1.81,(front+back)/2,.02,.77,span,'#364e60');
  for(let z=front-1.3;z>back+.80;z-=2.60){
   box(shell,FRONT-.035,1.81,z,.014,.64,1.68,'#547583');
   box(shell,FRONT-.044,2.04,z,.012,.07,1.58,'#7995a4');
  }
 }
 const len=layout.length+27,z=zAt((layout.length+15)/2);
 box(shell,FRONT+1.52,.107,z,3.05,.20,len,'#a4b6bc');
 box(shell,FRONT+1.52,2.83,z,3.05,.26,len,'#d0dde4');
 box(shell,FRONT+2.84,1.44,z,.33,2.72,len,'#768e9b');
 mergeColored(shell);
 return shell;
}

function doorway(root,door){
 const frame=new T.Group();
 frame.position.set(FRONT,0,door.z);
 root.add(frame);
 for(const side of [-1,1]){
  box(frame,.09,1.39,side*PORT,.39,2.77,.24,'#377691');
  box(frame,.51,.25,side*.99,.83,.52,.20,'#517181');
 }
 box(frame,.12,2.62,0,.44,.31,2.62,'#305765');
 box(frame,-.62,.039,0,1.23,.019,1.56,'#4f91a3');
 box(frame,-1.13,.064,0,.060,.013,1.54,'#afdee2');
 box(frame,.21,.044,0,.86,.086,2.41,'#c6b570');
 mergeColored(frame);
 const leaves=[-1,1].map(side=>{
  const leaf=new T.Group();
  box(leaf,.12,1.27,0,.20,2.43,1.18,'#dce8ef');
  box(leaf,.008,1.77,0,.025,.77,.77,'#345566');
  box(leaf,-.02,1.94,0,.017,.055,.70,'#6b8d9c');
  box(leaf,-.017,.64,0,.025,.13,1.15,'#427892');
  box(leaf,-.027,1.05,-side*.40,.042,.21,.075,'#536c7a');
  mergeColored(leaf);
  frame.add(leaf);
  return leaf;
 });
 const lamps=new T.Mesh(new T.BoxGeometry(.20,.23,.99),new T.MeshBasicMaterial({color:'#546971'}));
 lamps.position.set(-.145,2.68,0);
 const sill=new T.Mesh(new T.BoxGeometry(1.12,.014,.16),new T.MeshBasicMaterial({color:'#4f91a3'}));
 sill.position.set(-.76,.067,0);
 frame.add(lamps,sill);
 return {door,frame,leaves,lamps,sill,opened:null,cued:false,people:[]};
}

export class TrialScene{
 constructor(world,layout){
  this.world=world;this.layout=layout;this.root=new T.Group();
  this.root.add(trainShell(world,layout));world.scene.add(this.root);
  this.doors=new Map(layout.doors.map(door=>[door.id,doorway(this.root,door)]));
  if(layout.rain){
   const light=world.scene.children.find(node=>node.isDirectionalLight);
   this.daylight={light,color:light.color.clone(),strength:light.intensity};
   light.color.set('#c4daf1');light.intensity*=.73;
   const random=rng(layout.seed^0x2031f9),count=185;
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage));
   this.drops=Array.from({length:count},()=>[random()*18-9,random()*54,random(),.12+random()*.39]);
   this.rain=new T.LineSegments(geom,new T.LineBasicMaterial({color:'#d8f1ff',transparent:true,opacity:.39,depthWrite:false}));
   this.rain.frustumCulled=false;this.root.add(this.rain);
  }
 }
 dispose(){
  if(this.daylight){
   const {light,color,strength}=this.daylight;
   light.color.copy(color);light.intensity=strength;
  }
  this.root.removeFromParent();
  this.root.traverse(node=>{
   if(node.geometry)node.geometry.dispose();
   if(node.isLine||node.material?.isMeshBasicMaterial)node.material.dispose();
  });
 }
 advance(distance,t,playCue,events){
  for(const entry of this.doors.values()){
   const {door}=entry;
   if(entry.opened===null&&distance>=door.release){
    entry.opened=t;
    playCue();
    events.push({kind:'door-cue',id:door.id,time:t,distance});
   }
  }
 }
 age(id,t){return t-(this.doors.get(id)?.opened??Infinity);}
 setWeather(t,player){
  if(!this.rain)return;
  const {scene}=this.world;
  scene.background.set('#9db1c1');
  scene.fog.color.set('#bbcdd8');scene.fog.near=29;scene.fog.far=83;
  const fade=this.layout.rainStop;
  if(fade){
   const progress=T.MathUtils.smoothstep(TUNING.startZ-player.z,fade-12,fade+7);
   this.rain.material.opacity=.39*(1-progress);
   scene.background.lerp(new T.Color('#d9edf2'),progress);
   this.daylight.light.intensity=this.daylight.strength*(.73+.27*progress);
  }
  const attr=this.rain.geometry.attributes.position;
  for(const [i,[x,z,seed,size]] of this.drops.entries()){
   const h=((seed-t*(1.76+seed% .45))%1+1)%1;
   const side=Math.abs(x)>5.25;
   const wx=x-.44*(1-h),y=(side?7.2:3.7)*h,wz=player.z+12-z;
   attr.setXYZ(i*2,wx,y,wz);
   attr.setXYZ(i*2+1,wx+.085,y+size,wz+.067);
  }
  attr.needsUpdate=true;
 }
 draw(t,player,events){
  for(const entry of this.doors.values()){
   const {door,frame,lamps,sill,leaves,people}=entry,age=this.age(door.id,t);
   frame.visible=Math.abs(door.z-player.z)<62;
   const amount=T.MathUtils.smoothstep(age,.37,.37+OPEN)*(1-T.MathUtils.smoothstep(age,5.8,6.35));
   for(const [i,side] of [-1,1].entries())leaves[i].position.z=side*(.60+1.16*amount);
   const signal=age<0||age>6.35?'#546971':
    age<.58?(Math.floor(age*12)%2?'#ffb54c':'#fff193'):'#61ffc5';
   lamps.material.color.set(signal);
   sill.material.color.set(signal);
   if(!entry.cued&&amount===1){
    entry.cued=true;
    events.push({kind:'door-open',id:door.id,time:t});
   }
   if(age<.58||door.z-player.z>40)continue;
   if(!people.length){
    for(const member of door.passengers)people.push({member,actor:this.world.addActor(member.kind,TRAIN.inside,member.entryZ)});
   }
   for(const person of people){
    if(!person.actor)continue;
    const pose=railPassengerPose(person.member,age);
    if(pose.z>player.z+19){
     this.world.removeActor(person.actor);person.actor=null;
     continue;
    }
    person.actor.root.position.set(pose.x,0,pose.z);
    person.actor.root.rotation.y=pose.walking?pose.heading:-1.02;
    person.actor.pose(t,{run:pose.walking?.72:0,activity:pose.standing&&person.member.kind==='chat'?'chat':''});
   }
  }
  this.setWeather(t,player);
 }
 startSmoke(source,t,events){
  const actor=source.actor;
  actor.cigarette.visible=true;
  actor.smokingPose(TUNING.smoke.cycle*.55,0,source.pose);
  const {mouth,tip}=actor.smokePoints(),pool=this.world.smokePool,tune=TUNING.smoke;
  for(const [id,type,pos,life,radius] of [[0,'mouth',mouth,tune.puffLife,.21],[1,'tip',tip,tune.tipLife,.12]]){
   const puff=pool.find(p=>p.life<=0)??pool.reduce((a,b)=>a.life<=b.life?a:b);
   Object.assign(puff,{id:source.id,type,life,max:life,radius});
   puff.pos.copy(pos);puff.velocity.set(type==='mouth'?.84:.16,.58,id*.1);
  }
  source.smokeAt=.13;source.puffAt=.28;
  events.push({kind:'first-smoke',id:source.id,door:source.doorWalk.door,time:t,x:source.x,distance:TUNING.startZ-source.z});
 }
 trace(t){return [...this.doors.values()].map(({door,people,opened})=>({
  id:door.id,d:door.d,release:door.release,opened,age:opened===null?null:t-opened,
  passengers:people.filter(p=>p.actor).map(({actor})=>({x:actor.root.position.x,z:actor.root.position.z,kind:actor.kind,smoke:Boolean(actor.cigarette?.visible)})),
 }));}
}
