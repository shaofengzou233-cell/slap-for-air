import * as T from './vendor/three.r170.min.js';
import {mergeColored} from './world.js?v=12.2.0';
import {coverShape,capMetric,fitCover,boxMetric,floorTop} from './cover-fit.js?v=12.2.0';

const radius=4.3;
const domeAspect=.63;
export const DOME_TIMING=Object.freeze({grasp:.29,release:.96,turnEnd:1.70,land:1.86,cheer:.14});
const nominalZ=5.1;
const heldScale=.193;
const handleHeight=radius*domeAspect+.15;
const pickupPosts=[-4.8,-1.6,1.6,4.8];
const pickupDepth=-.94,pickupY=.365,small=.094;
const crowdPlaces=[
 {wait:[5.37,3.97],gather:[5.07,4.27],gesture:'clap',delay:.02,heading:.12},
 {wait:[6.61,4.79],gather:[6.15,4.79],gesture:'raise',delay:.16,heading:-.21},
 {wait:[6.55,8.36],gather:[6.34,7.96],gesture:'raise',delay:.20,heading:-.08},
 {wait:[5.32,6.14],gather:[5.36,5.53],gesture:'hop',delay:.09,heading:.08},
 {wait:[5.17,8.81],gather:[5.28,8.40],gesture:'clap',delay:.25,heading:.27},
];
const standingKinds=['bench','bench','queue','chat','phone'];

const materials=new Map();
function material(color){
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.64}));
 return materials.get(color);
}
function disc(parent,radius,height,y,color){
 const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,height,80),material(color));
 mesh.position.y=y;
 parent.add(mesh);
 return mesh;
}

function roundedCap(){
 const geometry=new T.BoxGeometry(2,2,2,24,24,30);
 const position=geometry.attributes.position,normal=geometry.attributes.normal;
 const source=geometry.index.array,indices=[];
 for(let i=0;i<source.length;i+=3){
  if(position.getY(source[i])>=-1e-7&&position.getY(source[i+1])>=-1e-7&&position.getY(source[i+2])>=-1e-7)
   indices.push(source[i],source[i+1],source[i+2]);
 }
 geometry.clearGroups();geometry.setIndex(indices);
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  const ax=T.MathUtils.clamp(x,coverShape.x-1,1-coverShape.x);
  const ay=T.MathUtils.clamp(y,coverShape.y-1,1-coverShape.y);
  const az=T.MathUtils.clamp(z,coverShape.z-1,1-coverShape.z);
  const dx=(x-ax)/coverShape.x,dy=(y-ay)/coverShape.y,dz=(z-az)/coverShape.z;
  const length=Math.hypot(dx,dy,dz);
  position.setXYZ(i,ax+coverShape.x*dx/length,ay+coverShape.y*dy/length,az+coverShape.z*dz/length);
  const normalLength=Math.hypot(dx/coverShape.x,dy/coverShape.y,dz/coverShape.z);
  normal.setXYZ(i,dx/coverShape.x/normalLength,dy/coverShape.y/normalLength,dz/coverShape.z/normalLength);
 }
 return geometry;
}

function roundedRim(){
 const points=[];
 for(const [sx,sz,first] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]){
  for(let i=0;i<=12;i++){
   const a=(first+i/12)*Math.PI/2;
   points.push(new T.Vector3(radius*(sx*(1-coverShape.x)+coverShape.x*Math.cos(a)),0,
    radius*(sz*(1-coverShape.z)+coverShape.z*Math.sin(a))));
  }
 }
 return new T.TubeGeometry(new T.CatmullRomCurve3(points,true,'centripetal'),116,.052,8,true);
}

function celebrationShape(petal){
 const shape=new T.Shape();
 const points=petal?36:10;
 for(let i=0;i<points;i++){
  const a=i/points*Math.PI*2+Math.PI/2;
  const r=petal?.70+.18*Math.cos(a*5):i%2===0?1:.43;
  shape[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);
 }
 shape.closePath();
 return new T.ShapeGeometry(shape);
}

export class DomeEnding{
 constructor(world){
  this.world=world;
  this.camera=world.camera;
  this.cameraStart=world.camera.position.clone();
  this.lookStart=new T.Vector3();
  this.heroStart=new T.Vector3();
  this.heroFinish=new T.Vector3();
  this.look=new T.Vector3();
  this.gripPoint=new T.Vector3();
  this.graspPoint=new T.Vector3();
  this.airStart=new T.Vector3();
  this.otherHand=new T.Vector3();
  this.startOrbit=new T.Vector3();
  this.grips=[new T.Vector3(),new T.Vector3()];
  this.handTarget=new T.Vector3();
  this.shoulderPose=new T.Quaternion();
  this.elbowPose=new T.Quaternion();
  this.wristPose=new T.Quaternion();
  this.root=new T.Group();
  world.scene.add(this.root);
  this.fullScale=new T.Vector3();
  const shapes=[celebrationShape(true),celebrationShape(false)];
  const colors=['#ffe68b','#f5a5ad','#9ce7d2','#d5b5ef'];
  this.confetti=Array.from({length:8},(_,i)=>{
   const mesh=new T.Mesh(shapes[i%2],new T.MeshBasicMaterial({
    color:colors[i%colors.length],transparent:true,depthWrite:false,side:T.DoubleSide,
   }));
   world.scene.add(mesh);
   return mesh;
  });
  this.dome=new T.Group();
  this.root.add(this.dome);
  const glass=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`
    varying vec3 surfaceNormal;
    varying vec3 viewer;
    void main() {
     vec4 viewPosition=modelViewMatrix*vec4(position,1.0);
     viewer=-viewPosition.xyz;
     surfaceNormal=normalMatrix*normal;
     gl_Position=projectionMatrix*viewPosition;
    }`,
   fragmentShader:`
    varying vec3 surfaceNormal;
    varying vec3 viewer;
    void main() {
     float facing=clamp(dot(normalize(surfaceNormal),normalize(viewer)),0.0,1.0);
     float edge=pow(1.0-facing,3.0);
     gl_FragColor=vec4(mix(vec3(.54,.78,.86),vec3(.85,.97,1.0),edge),.10+.46*edge);
     #include <colorspace_fragment>
    }`,
  });
  const cap=roundedCap();
  const shell=new T.Mesh(cap.clone().scale(radius,radius*domeAspect,radius),glass);
  shell.renderOrder=3;
  this.dome.add(shell);

  const rimMaterial=new T.MeshPhongMaterial({color:'#aadaec',shininess:110});
  const rim=new T.Mesh(roundedRim(),rimMaterial);
  this.dome.add(rim);
  const reflection=new T.MeshBasicMaterial({color:'#f6ffff',transparent:true,opacity:.69,depthWrite:false});
  const curve=new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>{
   const a=.20+i*.086;
   return new T.Vector3(-radius*.46,radius*domeAspect*(1-coverShape.y+coverShape.y*Math.cos(a)),
    radius*(1-coverShape.z+coverShape.z*Math.sin(a)));
  }));
  const glint=new T.Mesh(new T.TubeGeometry(curve,20,.032,5,false),reflection);
  glint.renderOrder=4;
  this.dome.add(glint);
  const knob=new T.Mesh(new T.SphereGeometry(.176,12,8),rimMaterial);
  knob.position.y=handleHeight;
  knob.scale.y=.75;
  this.dome.add(knob);
  this.pickups=pickupPosts.map(x=>{
   const station=new T.Group(),glass=new T.Group();
   glass.add(shell.clone(),rim.clone());
   world.scene.add(station);
   const base=new T.Group();
   const marker=disc(base,.388,.017,.032,'#718c96');
   marker.scale.z=.90;
   world.scene.add(base);
   const foot=disc(station,.34,.065,.084,'#536c76');
   foot.scale.z=.87;
   disc(station,.07,.26,.226,'#7d97a1');
   disc(station,.43,.046,.342,'#9bb1b7');
   mergeColored(station);
   glass.position.y=pickupY;
   glass.scale.setScalar(small);
   station.add(glass);
   return {x,station,glass,base};
  });

  // Shade the volume seen along each ray through the actual upper hemisphere.
  // The floor and the transparent shell bound every sample, even at peak density.
  const smokeMaterial=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{
    eye:{value:new T.Vector3()},time:{value:0},fill:{value:0},swirl:{value:0},
   },
   vertexShader:`
    varying vec3 entry;
    void main(){
     entry=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }`,
   fragmentShader:`
    varying vec3 entry;
    uniform vec3 eye;
    uniform float time;
    uniform float fill;
    uniform float swirl;
    void main(){
     vec3 direction=normalize(entry-eye);
     vec3 hit=(mix(vec3(-1.0,0.0,-1.0),vec3(1.0),step(0.0,direction))-entry)/
      (sign(direction)*max(abs(direction),vec3(.0001))+vec3(.000001));
     float end=max(0.0,min(hit.x,min(hit.y,hit.z)));
     float stepLength=end/14.0;
     float haze=0.0;
     float softness=0.0;
     for(int sampleIndex=0;sampleIndex<14;sampleIndex++){
      vec3 samplePoint=entry+direction*stepLength*(float(sampleIndex)+.5);
      vec3 corner=max(vec3(0.0),abs(samplePoint)-vec3(.76,.30,.81))/vec3(.24,.70,.19);
      if(dot(corner,corner)>1.0)continue;
      float front=smoothstep(samplePoint.y-.24,samplePoint.y+.13,fill*1.17);
      float streak=sin(8.0*samplePoint.x+4.2*samplePoint.y+6.0*samplePoint.z+time*.81);
      float cloud=sin(10.5*samplePoint.z-6.0*samplePoint.y+time*.67+streak*1.4);
      float roll=sin(7.8*length(samplePoint.xz)+samplePoint.y*10.1-time*2.5)*swirl;
      float layer=(.60+.19*cloud+.15*streak+.12*roll)*front;
      haze+=max(.02,layer)*stepLength;
      softness+=(.5+.5*cloud)*stepLength;
     }
     float alpha=min(.83,1.0-exp(-haze*3.1))*smoothstep(0.0,.23,fill);
     float tone=clamp(softness/max(.01,end),0.0,1.0);
     vec3 fog=mix(vec3(.56,.62,.65),vec3(.88,.90,.91),tone);
     gl_FragColor=vec4(fog,alpha);
     #include <colorspace_fragment>
    }`,
  });
  this.smoke=new T.Mesh(cap,smokeMaterial);
  this.smoke.scale.set(radius,radius*domeAspect,radius);
  this.smoke.renderOrder=2;
  this.smoke.visible=false;
  this.dome.add(this.smoke);

  this.reset();
 }

 reset(){
  this.root.visible=false;
  this.dome.visible=false;
  this.crowd=[];
  this.crowdReady=false;
  this.crowdSettled=false;
  this.coveredIds=[];
  this.field=null;
  this.gripGap=0;
  this.airborne=false;
  this.landed=false;
  this.smoke.visible=false;
  this.smoke.material.uniforms.fill.value=0;
  for(const {station,glass,base} of this.pickups){station.visible=false;glass.visible=true;base.visible=false;}
  for(const mesh of this.confetti)mesh.visible=false;
 }

 prepare(exitZ,centerX){
  this.exitZ=exitZ;
  this.centerX=T.MathUtils.clamp(centerX,-3.02,3.02);
  this.crowdSide=this.centerX<-.85?1:-1;
  for(const {x,station,base} of this.pickups){
   station.position.set(x,0,exitZ+pickupDepth);
   base.position.copy(station.position);
  }
 }

 addSpectator(actor){
  const place=crowdPlaces[this.crowd.length];
  actor.root.position.set(place.wait[0]*this.crowdSide,0,this.exitZ+place.wait[1]);
  const turn=Math.atan2(this.centerX-place.gather[0]*this.crowdSide,nominalZ-1.8-place.gather[1]);
  actor.root.rotation.y=turn+place.heading+.23;
  actor.pose(0,{activity:actor.kind==='chat'?'chat':''});
  this.crowd.push({actor,place,turn});
 }

 showPickups(){
  for(const {station,base} of this.pickups){station.visible=true;base.visible=true;}
 }

 fillSpectators(){
  if(this.crowdReady)return;
  this.crowdReady=true;
  while(this.crowd.length<crowdPlaces.length){
   const actor=this.world.addActor(standingKinds[this.crowd.length],0,this.exitZ);
   this.addSpectator(actor);
  }
 }

 begin(sources,subjects){
  const hero=this.world.hero;
  this.heroStart.copy(hero.root.position);
  this.cameraStart.copy(this.camera.position);
  this.camera.getWorldDirection(this.lookStart);
  this.lookStart.multiplyScalar((.45-this.cameraStart.y)/this.lookStart.y).add(this.cameraStart);
  this.startOrbit.copy(this.cameraStart).sub(this.lookStart);
  this.pickup=this.pickups.reduce((best,p)=>Math.abs(p.x-this.heroStart.x)<Math.abs(best.x-this.heroStart.x)?p:best);
  this.heroFinish.set(T.MathUtils.lerp(this.heroStart.x,this.pickup.x,.68),0,this.exitZ-.31);
  this.turnSide=this.heroStart.x>0?-1:1;
  this.field=fitCover(subjects,this.centerX,this.exitZ);
  const field=this.field;
  const nearCrowd=Math.min(...crowdPlaces.map(place=>place.gather[0]));
  const farCrowd=Math.max(...crowdPlaces.map(place=>place.gather[0]));
  this.crowdStep=Math.max(0,field.x*this.crowdSide+field.rx+.91-nearCrowd);
  this.crowdDepthStep=this.crowdStep>7.27-farCrowd
   ?Math.max(0,field.z+field.rz-this.exitZ+1.06-Math.min(...crowdPlaces.map(place=>place.gather[1]))):0;
  if(this.crowdDepthStep)this.crowdStep=0;
  this.fullScale.set(field.rx/radius,field.h/(radius*domeAspect),field.rz/radius);
  this.retreatZ=Math.min(this.exitZ-1.74,field.z-field.rz-.48);
  this.movingAway=sources.filter(s=>s.state==='smoking'&&this.contains(s.actor.root.position,.68)).map((s,i)=>{
   const root=s.actor.root,p=root.position;
   const laneBias=(i%3-1)*.32;
   const options=[
    [p.x+laneBias,field.z-field.rz-1.04], [p.x+laneBias,field.z+field.rz+1.04],
    [field.x-field.rx-.96,p.z+laneBias], [field.x+field.rx+.96,p.z+laneBias],
   ].filter(([x,z])=>Math.abs(x)<7.06&&Math.hypot(x-this.heroFinish.x,z-this.retreatZ)>.78);
   const [x,z]=options.reduce((best,q)=>Math.hypot(q[0]-p.x,q[1]-p.z)<Math.hypot(best[0]-p.x,best[1]-p.z)?q:best);
   return {actor:s.actor,start:p.clone(),yaw:root.rotation.y,x,z};
  });
 }

 contains(p,margin=0){
  if(!this.field)return false;
  const {x,z,rx,rz}=this.field;
  return capMetric((p.x-x)/(rx+margin),0,(p.z-z)/(rz+margin))<=1;
 }

 outside(box){
  const {x,z,rx,rz}=this.field;
  const dx=Math.max(box.min.x-x,x-box.max.x,0),dz=Math.max(box.min.z-z,z-box.max.z,0);
  return capMetric(dx/rx,0,dz/rz)>1;
 }

 heroAngle(age){
  return Math.PI+Math.PI*this.turnSide*T.MathUtils.smoothstep(age,.31,1.15);
 }

 carry(age,out){
  const shift=T.MathUtils.smoothstep(age,0,DOME_TIMING.grasp);
  const lift=T.MathUtils.smoothstep(age,DOME_TIMING.grasp,.67);
  const angle=this.heroAngle(age);
  const x=T.MathUtils.lerp(this.heroStart.x,this.heroFinish.x,shift)+Math.sin(angle)*.62;
  const z=T.MathUtils.lerp(this.heroStart.z,this.heroFinish.z,shift)+Math.cos(angle)*.64;
  const y=T.MathUtils.lerp(pickupY+handleHeight*small,1.94,lift);
  out.set(T.MathUtils.lerp(this.pickup.x,x,lift),y,T.MathUtils.lerp(this.exitZ+pickupDepth,z,lift));
  return out;
 }

 frame(age,reducedMotion,width,height){
  const wide=width>height;
  const progress=T.MathUtils.smoothstep(age,.04,DOME_TIMING.turnEnd);
  const field=this.field;
  const crowdEdge=this.crowdSide*(6.96+this.crowdStep);
  const left=Math.min(field.x-field.rx,crowdEdge);
  const right=Math.max(field.x+field.rx,crowdEdge);
  const midpoint=(left+right)*.5;
  const endLookX=midpoint-(wide?3.06:0);
  const endLookZ=this.exitZ+(wide?4.45:height<=720?-.7:.88);
  this.look.set(T.MathUtils.lerp(this.lookStart.x,endLookX,progress),T.MathUtils.lerp(this.lookStart.y,.30,progress),
   T.MathUtils.lerp(this.lookStart.z,endLookZ,progress));
  const direction=Math.atan2(this.startOrbit.x,this.startOrbit.z)+this.turnSide*Math.PI*progress;
  const edgeWidth=right-left;
  const orbitEnd=wide?14.2:15.2+Math.max(0,edgeWidth-10)*.42+T.MathUtils.clamp((.55-width/height)*19,0,1.9);
  const radius=T.MathUtils.lerp(Math.hypot(this.startOrbit.x,this.startOrbit.z),orbitEnd,progress)*
   (1-(reducedMotion?.47:.43)*Math.sin(Math.PI*progress)**2);
  const heightOffset=T.MathUtils.lerp(this.startOrbit.y,(wide?12:13.15)-.30,progress);
  this.camera.position.set(this.look.x+Math.sin(direction)*radius,this.look.y+heightOffset,this.look.z+Math.cos(direction)*radius);
  this.camera.lookAt(this.look);
 }

 update(age,time,reduced,width,height,sources){
  const {grasp,release,land,cheer}=DOME_TIMING;
  this.frame(age,reduced,width,height);
  if(!this.crowdSettled){
   this.poseCrowd(age,reduced);
   this.crowdSettled=age>=2.98;
  }
  this.poseConfetti(age-land-cheer,reduced);
  if(this.landed){
   this.updateSmoke(age,reduced,this.camera);
   return;
  }
  if(age<land){
   for(const {actor,start,yaw,x,z} of this.movingAway){
    const progress=T.MathUtils.smoothstep(age,.16,1.75);
    actor.root.position.set(T.MathUtils.lerp(start.x,x,progress),0,T.MathUtils.lerp(start.z,z,progress));
    const angle=Math.atan2(x-start.x,z-start.z);
    actor.root.rotation.y=yaw+Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))*T.MathUtils.smoothstep(age,.17,.48);
    actor.pose(time,{run:Math.sin(progress*Math.PI)*.86});
   }
  }
  const hero=this.world.hero;
  const shift=T.MathUtils.smoothstep(age,0,grasp);
  hero.root.position.lerpVectors(this.heroStart,this.heroFinish,shift);
  const retreat=T.MathUtils.smoothstep(age,release,land-.16);
  hero.root.position.z=T.MathUtils.lerp(hero.root.position.z,this.retreatZ,retreat);
  hero.root.rotation.y=this.heroAngle(age);
  this.carry(Math.min(age,release),this.gripPoint);
  const grip=T.MathUtils.smoothstep(age,.02,grasp)*(1-T.MathUtils.smoothstep(age,release-.012,release+.15));
  const lift=T.MathUtils.smoothstep(age,grasp,.63);
  const yaw=hero.root.rotation.y;
  for(const [i,point] of this.grips.entries()){
   const side=(i===0?1:-1)*.135;
   point.copy(this.gripPoint);
   point.x+=Math.cos(yaw)*side;
   point.z-=Math.sin(yaw)*side;
  }
  hero.gripDome(time,this.grips,grip,.68*(1-shift)+.51*Math.sin(Math.PI*retreat),lift);
  this.root.visible=age>=grasp;
  if(!this.root.visible)return;
  this.pickup.glass.visible=false;
  // Storage holders sink into their floor sockets before the large rim crosses
  // this strip, so neither an empty dock nor a spare cover clips through it.
  const stow=T.MathUtils.smoothstep(age,grasp+.09,.93);
  for(const {station} of this.pickups){
   station.position.y=-.70*stow;
   station.visible=stow<1;
  }
  this.dome.visible=true;
  if(age<=release||!this.airborne){
   this.dome.scale.setScalar(T.MathUtils.lerp(small,heldScale,T.MathUtils.smoothstep(age,.39,release)));
   const arms=hero.arms;
   this.graspPoint.copy(arms[0].wrist.getWorldPosition(this.otherHand));
   this.graspPoint.lerp(arms[1].wrist.getWorldPosition(this.otherHand),.5);
   const settleHand=T.MathUtils.smoothstep(age,grasp,grasp+.19);
   this.graspPoint.lerp(this.gripPoint,1-settleHand);
   this.gripGap=this.graspPoint.distanceTo(this.gripPoint);
   this.dome.position.copy(this.graspPoint);
   this.dome.position.y-=handleHeight*this.dome.scale.y;
   this.airStart.copy(this.dome.position);
  }
  if(age>release){
   this.airborne=true;
   const field=this.field;
   const f=T.MathUtils.clamp((age-release)/(land-release),0,1);
   const liftOff=T.MathUtils.smoothstep(f,0,.44);
   const growth=T.MathUtils.smoothstep(f,.27,.74);
   const slide=T.MathUtils.smoothstep(f,.05,.73);
   const fall=T.MathUtils.clamp((f-.72)/.28,0,1);
   const drop=reduced?fall:fall**2.1;
   const floatHeight=Math.min(3.14,6.02-field.h);
   const hover=T.MathUtils.lerp(this.airStart.y,floatHeight,liftOff);
   this.dome.scale.setScalar(heldScale).lerp(this.fullScale,growth);
   this.dome.position.set(T.MathUtils.lerp(this.airStart.x,field.x,slide),
    T.MathUtils.lerp(hover,floorTop,drop),T.MathUtils.lerp(this.airStart.z,field.z,slide));
  }
  if(age>=land){
   this.landed=true;
   this.coveredIds=sources.filter(s=>s.state!=='smoking'&&boxMetric(s.finalBounds,this.field)<=1).map(s=>s.id);
  }
  this.updateSmoke(age,reduced,this.camera);
 }

 poseCrowd(age,reducedMotion){
  // These are the same passengers at the end of the running route. Each takes
  // at most one step in their own space, then settles by the glass.
  this.crowd.forEach(({actor,place,turn},i)=>{
   const move=T.MathUtils.smoothstep(age,.13+i*.044,.88+i*.03);
   const walking=move<1?Math.sin(move*Math.PI):0;
   const t=age-DOME_TIMING.land-DOME_TIMING.cheer-place.delay;
   const duration=place.gesture==='clap'?.94:place.gesture==='hop'?.67:.82;
   const pulse=T.MathUtils.smoothstep(t,0,.16)*(1-T.MathUtils.smoothstep(t,duration-.19,duration));
   const wave=Math.sin(t*(place.gesture==='clap'?25+i*.66:12+i));
   const toward=Math.atan2(this.heroFinish.x-place.gather[0]*this.crowdSide,-place.gather[1]);
   actor.root.position.set(T.MathUtils.lerp(place.wait[0],place.gather[0]+this.crowdStep,move)*this.crowdSide,
    !reducedMotion&&place.gesture==='hop'?.18*pulse*Math.max(0,Math.sin(t*11)):0,
    this.exitZ+T.MathUtils.lerp(place.wait[1],place.gather[1]+this.crowdDepthStep,move));
   actor.root.rotation.y=turn+place.heading+.23*(1-move)+Math.sin(toward-turn)*.20*move;
   actor.pose(age+i*.43,{run:reducedMotion?0:walking*.42,activity:actor.kind==='chat'?'chat':''});
   if(pulse===0)return;
   actor.head.rotation.x-=pulse*(.10+i*.015);
   actor.body.rotation.z=(i%2?1:-1)*pulse*.066;
   for(const arm of actor.arms){
    const side=arm.side;
    if((actor.kind==='queue'||actor.kind==='phone')&&side>0)continue;
    if(place.gesture==='clap'){
     const spread=.052+.22*(.5+.5*wave);
     this.handTarget.set(side*spread,.46,.48);
    }else{
     this.handTarget.set(side*(.42+wave*.055),.93+(i%2)*.06,.20);
    }
    this.shoulderPose.copy(arm.shoulder.quaternion);
    this.elbowPose.copy(arm.elbow.quaternion);
    this.wristPose.copy(arm.wrist.quaternion);
    actor.solveArm(arm,this.handTarget);
    arm.shoulder.quaternion.slerp(this.shoulderPose,1-pulse);
    arm.elbow.quaternion.slerp(this.elbowPose,1-pulse);
    arm.wrist.quaternion.slerp(this.wristPose,1-pulse);
   }
  });
 }

 poseConfetti(age,reducedMotion){
  this.confetti.forEach((mesh,i)=>{
   const phase=(age-.13-i*.038)/.68;
   mesh.visible=!reducedMotion&&phase>0&&phase<1;
   if(!mesh.visible)return;
   const anchor=this.crowd[i%this.crowd.length].actor.root.position;
   const dx=((i%3)-1)*(.20+.38*phase),dz=(i%2-.5)*phase*.32;
   mesh.position.set(anchor.x+dx,2.12+.96*phase-.49*phase**2,anchor.z+dz);
   mesh.quaternion.copy(this.camera.quaternion);
   mesh.rotateZ(i*.92+phase*(i%2?2.1:-1.8));
   mesh.scale.setScalar((.102+(i%3)*.020)*Math.sin(Math.PI*Math.min(1,phase+.13)));
   mesh.material.opacity=Math.min(.91,(1-phase)*1.9);
  });
 }

 updateSmoke(age,reducedMotion,camera){
  this.smoke.visible=this.landed&&this.coveredIds.length>0;
  if(!this.smoke.visible)return;
  const elapsed=Math.max(0,age-DOME_TIMING.land);
  const uniforms=this.smoke.material.uniforms;
  uniforms.eye.value.copy(this.smoke.worldToLocal(camera.getWorldPosition(new T.Vector3())));
  uniforms.time.value=reducedMotion?0:elapsed;
  uniforms.swirl.value=reducedMotion?0:Math.exp(-elapsed*1.7);
  uniforms.fill.value=T.MathUtils.smoothstep(elapsed,.03,.72);
 }

 smokeSnapshot(){
  return {
   smoke:this.smoke.visible?1:0,
   smokeFill:this.smoke.material.uniforms.fill.value,
   smokeContained:this.smoke.parent===this.dome&&
    this.smoke.scale.x<=radius&&this.smoke.scale.y<=radius*domeAspect&&this.smoke.scale.z<=radius,
  };
 }
}
