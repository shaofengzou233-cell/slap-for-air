import * as T from './vendor/three.r170.min.js';
import {mergeColored} from './world.js?v=13.11.0';
import {domeAspect,boxMetric,posedBounds,floorTop} from './cover-fit.js?v=13.11.0';
import {ResultFigures} from './result-figures.js?v=13.11.0';

const radius=4.3;
export const DOME_TIMING=Object.freeze({release:1.11,turnEnd:1.72,land:1.98,cheer:.14});
const resultDepth=11.85;
const heldScale=.198;
const originalsEnd=.32;
const handleHeight=radius*domeAspect+.15;
const pickupDepth=-.86,pickupY=.345,small=.094;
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
 constructor(world,capacity){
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
  this.figures=new ResultFigures(world.scene,capacity);
  this.frustum=new T.Frustum();
  this.projection=new T.Matrix4();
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
  this.dome.userData.endingJar=true;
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
  const shell=new T.Mesh(new T.SphereGeometry(radius,48,20,0,2*Math.PI,0,Math.PI/2),glass);
  shell.scale.y=domeAspect;
  shell.renderOrder=3;
  this.dome.add(shell);

  const rimMaterial=new T.MeshPhongMaterial({color:'#aadaec',shininess:110});
  const rim=new T.Mesh(new T.TorusGeometry(radius,.056,10,72),rimMaterial);
  rim.rotation.x=-Math.PI/2;
  this.dome.add(rim);
  const reflection=new T.MeshBasicMaterial({color:'#f6ffff',transparent:true,opacity:.69,depthWrite:false});
  const curve=new T.CatmullRomCurve3(Array.from({length:11},(_,i)=>{
   const theta=.35+i*.055;
   const azimuth=-.66+i*.011;
   return new T.Vector3(radius*Math.sin(theta)*Math.sin(azimuth),
    radius*.63*Math.cos(theta),radius*Math.sin(theta)*Math.cos(azimuth));
  }));
  const glint=new T.Mesh(new T.TubeGeometry(curve,20,.032,5,false),reflection);
  glint.renderOrder=4;
  this.dome.add(glint);
  const knob=new T.Mesh(new T.SphereGeometry(.176,12,8),rimMaterial);
  knob.position.y=handleHeight;
  knob.scale.y=.75;
  this.dome.add(knob);
  this.dock=new T.Group();
  disc(this.dock,.32,.08,.083,'#536c76');
  disc(this.dock,.082,.205,.201,'#759098');
  disc(this.dock,.45,.049,.32,'#9bb1b7');
  mergeColored(this.dock);
  world.scene.add(this.dock);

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
     float inward=dot(entry,direction);
     float end=-inward+sqrt(max(0.0,inward*inward+1.0-dot(entry,entry)));
     if(direction.y<-.0001)end=min(end,entry.y/-direction.y);
     float stepLength=max(0.0,end)/10.0;
     float haze=0.0;
     float softness=0.0;
     for(int sampleIndex=0;sampleIndex<10;sampleIndex++){
      vec3 samplePoint=entry+direction*stepLength*(float(sampleIndex)+.5);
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
  this.smoke=new T.Mesh(new T.SphereGeometry(1,48,20,0,2*Math.PI,0,Math.PI/2),smokeMaterial);
  this.smoke.scale.set(radius,radius*domeAspect,radius);
  this.smoke.renderOrder=2;
  this.smoke.visible=false;
  this.dome.add(this.smoke);

  this.reset();
 }

 reset(){
  // Dispose only temporary fade materials. The single glass object and the
  // instanced figures are reused through every restart.
  for(const original of this.retiring??[])this.releaseOriginal(original);
  this.retiring=[];
  this.originals=null;
  this.root.visible=false;
  this.dome.visible=false;
  this.dock.visible=false;
  this.figures.reset();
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
  for(const mesh of this.confetti)mesh.visible=false;
 }

 prepare(exitZ,centerX){
  this.exitZ=exitZ;
  this.crowdSide=centerX<-.85?1:-1;
  this.crowdZ=exitZ+resultDepth-6.2;
  this.dock.position.set(0,0,exitZ+pickupDepth);
  this.dome.position.set(0,pickupY,exitZ+pickupDepth);
  this.dome.scale.setScalar(small);
 }

 addSpectator(actor){
  const place=crowdPlaces[this.crowd.length];
  actor.root.position.set(place.wait[0]*this.crowdSide,0,this.crowdZ+place.wait[1]);
  const turn=Math.atan2(-place.gather[0]*this.crowdSide,5.1-place.gather[1]);
  actor.root.rotation.y=turn+place.heading+.23;
  actor.pose(0,{activity:actor.kind==='chat'?'chat':''});
  this.crowd.push({actor,place,turn});
 }

 showJar(){
  this.root.visible=true;
  this.dome.visible=true;
  this.dock.visible=true;
 }

 fillSpectators(){
  if(this.crowdReady)return;
  this.crowdReady=true;
  while(this.crowd.length<crowdPlaces.length){
   const actor=this.world.addActor(standingKinds[this.crowd.length],0,this.exitZ);
   this.addSpectator(actor);
  }
 }

 begin(sources,entries,celebration=true){
  this.celebration=celebration;
  const hero=this.world.hero;
  this.heroStart.copy(hero.root.position);
  this.cameraStart.copy(this.camera.position);
  this.camera.getWorldDirection(this.lookStart);
  this.lookStart.multiplyScalar((.45-this.cameraStart.y)/this.lookStart.y).add(this.cameraStart);
  this.startOrbit.copy(this.cameraStart).sub(this.lookStart);
  this.grasp=T.MathUtils.lerp(.28,.44,T.MathUtils.smoothstep(Math.abs(this.heroStart.x),1.4,6.1));
  this.heroFinish.set(T.MathUtils.clamp(this.heroStart.x,-.40,.40),0,this.exitZ-.26);
  this.turnSide=this.heroStart.x>0?-1:1;
  this.field=this.figures.prepare(entries,this.exitZ+resultDepth);
  this.endScale=this.field.r/radius;
  this.crowdStep=Math.max(0,this.field.r+.91-Math.min(...crowdPlaces.map(place=>place.gather[0])));
  this.followThroughZ=this.exitZ+.60;
  this.camera.updateMatrixWorld();
  this.projection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);
  this.frustum.setFromProjectionMatrix(this.projection);
  this.originals=sources;
  this.retiring=[];
  for(const source of [...sources]){
   const bounds=posedBounds(source.actor);
   const visible=this.frustum.intersectsBox(bounds);
   if(source.state==='smoking'){
    // The distant score area is out of view when prepared. A missed target
    // there remains a miss and its gameplay actor is released with the route.
    if(!visible&&!this.outside(bounds))this.releaseOriginal({source,materials:[]});
    continue;
   }
   if(!visible){
    this.releaseOriginal({source,materials:[]});
    continue;
   }
   const variants=new Map();
   source.actor.root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const existing=mesh.material;
    if(!variants.has(existing)){
     const faded=existing.clone();
     faded.transparent=true;faded.depthWrite=false;
     variants.set(existing,faded);
    }
    mesh.material=variants.get(existing);
   });
   this.retiring.push({source,materials:[...variants.values()]});
  }
 }

 releaseOriginal({source,materials}){
  const index=this.originals?.indexOf(source)??-1;
  if(index>=0){
   this.originals.splice(index,1);
   this.world.removeActor(source.actor);
  }
  for(const material of materials)material.dispose();
 }

 contains(point,margin=0){
  if(!this.field)return false;
  return Math.hypot(point.x-this.field.x,point.z-this.field.z)<=this.field.r+margin;
 }

 outside(box){
  const {x,z,r}=this.field;
  return Math.hypot(Math.max(box.min.x-x,x-box.max.x,0),Math.max(box.min.z-z,z-box.max.z,0))>r;
 }

 heroAngle(age){
  const travel=T.MathUtils.smoothstep(age,0,this.grasp);
  const reach=Math.sin(travel*Math.PI)*T.MathUtils.clamp(this.heroStart.x*.15,-.72,.72);
  return Math.PI+reach+Math.PI*this.turnSide*T.MathUtils.smoothstep(age,this.grasp-.055,1.28);
 }

 carry(age,out){
  const lift=T.MathUtils.smoothstep(age,this.grasp,.73);
  const angle=this.heroAngle(age);
  const x=this.heroFinish.x+Math.sin(angle)*.63;
  const z=this.heroFinish.z+Math.cos(angle)*.66;
  const y=T.MathUtils.lerp(pickupY+handleHeight*small,2.02,lift);
  out.set(x*lift,y,T.MathUtils.lerp(this.exitZ+pickupDepth,z,lift));
 }

 frame(age,reduced,width,height){
  const wide=width>height;
  const turn=T.MathUtils.smoothstep(age,.065,DOME_TIMING.turnEnd);
  const framing=T.MathUtils.smoothstep(age,.22,DOME_TIMING.turnEnd);
  const {r}=this.field;
  const endX=wide?-2.5:this.crowdSide*.62;
  const endZ=this.exitZ+(wide?8.2:height<=720?4.5:5.95);
  this.look.set(T.MathUtils.lerp(this.lookStart.x,endX,framing),T.MathUtils.lerp(this.lookStart.y,.39,framing),
   T.MathUtils.lerp(this.lookStart.z,endZ,framing));
  const direction=Math.atan2(this.startOrbit.x,this.startOrbit.z)+this.turnSide*Math.PI*turn;
  const limit=wide?15.3:16.0+Math.max(0,r-3.2)*.76+T.MathUtils.clamp((.53-width/height)*13,0,1.6);
  const distance=T.MathUtils.lerp(Math.hypot(this.startOrbit.x,this.startOrbit.z),limit,turn)*
   (1-(reduced?.47:.40)*Math.sin(Math.PI*turn)**2);
  const y=T.MathUtils.lerp(this.startOrbit.y,(wide?11.3:12.5)-.39,turn);
  this.camera.position.set(this.look.x+Math.sin(direction)*distance,this.look.y+y,this.look.z+Math.cos(direction)*distance);
  this.camera.lookAt(this.look);
 }

 update(age,time,reduced,width,height){
  const {release,land,cheer}=DOME_TIMING;
  const grasp=this.grasp;
  this.frame(age,reduced,width,height);
  if(!this.figures.group.visible){
   if(age>=originalsEnd){
    for(const original of this.retiring)this.releaseOriginal(original);
    this.retiring.length=0;
    this.originals=null;
    this.figures.group.visible=true;
   }else{
    const opacity=1-T.MathUtils.smoothstep(age,.055,originalsEnd);
    for(const {materials} of this.retiring)for(const material of materials)material.opacity=opacity;
   }
  }
  if(!this.crowdSettled){
   this.poseCrowd(age,reduced);
   this.crowdSettled=age>=3.12;
  }
  if(this.celebration)this.poseConfetti(age-land-cheer,reduced);
  if(this.landed){
   this.updateSmoke(age,reduced,this.camera);
   return;
  }

  const hero=this.world.hero;
  const slide=T.MathUtils.smoothstep(age,0,grasp);
  const followStep=T.MathUtils.smoothstep(age,release,land-.17);
  hero.root.position.lerpVectors(this.heroStart,this.heroFinish,slide);
  hero.root.position.z=T.MathUtils.lerp(hero.root.position.z,this.followThroughZ,followStep);
  hero.root.rotation.y=this.heroAngle(age);
  this.carry(Math.min(age,release),this.gripPoint);
  const weight=T.MathUtils.smoothstep(age,.025,grasp)*(1-T.MathUtils.smoothstep(age,release-.009,release+.14));
  const lift=T.MathUtils.smoothstep(age,grasp,.69);
  const yaw=hero.root.rotation.y;
  for(const [i,point] of this.grips.entries()){
   const side=(i===0?1:-1)*.123;
   point.copy(this.gripPoint);
   point.x+=Math.cos(yaw)*side;
   point.z-=Math.sin(yaw)*side;
  }
  const gatherRun=.81*Math.sin(Math.PI*slide)+.46*Math.sin(Math.PI*followStep);
  hero.gripDome(time,this.grips,weight,gatherRun,lift);
  if(age<grasp)return;

  const stow=T.MathUtils.smoothstep(age,grasp+.08,.76);
  this.dock.position.y=-.44*stow;
  this.dock.visible=stow<1;
  if(!this.airborne){
   const turningGrowth=T.MathUtils.smoothstep(age,grasp+.07,release);
   this.dome.scale.setScalar(T.MathUtils.lerp(small,heldScale,turningGrowth));
   this.graspPoint.copy(hero.arms[0].wrist.getWorldPosition(this.otherHand));
   this.graspPoint.lerp(hero.arms[1].wrist.getWorldPosition(this.otherHand),.5);
   const follow=T.MathUtils.smoothstep(age,grasp,grasp+.17);
   this.graspPoint.lerp(this.gripPoint,1-follow);
   this.gripGap=this.graspPoint.distanceTo(this.gripPoint);
   this.dome.position.copy(this.graspPoint);
   this.dome.position.y-=handleHeight*this.dome.scale.y;
   this.airStart.copy(this.dome.position);
  }
  if(age>=release){
   this.airborne=true;
   const p=T.MathUtils.clamp((age-release)/(land-release),0,1);
   const travel=T.MathUtils.smoothstep(p,.015,.82);
   const growth=T.MathUtils.smoothstep(p,.07,.75);
   const liftOff=T.MathUtils.smoothstep(p,0,.34);
   const fall=T.MathUtils.clamp((p-.72)/.28,0,1);
   const hover=T.MathUtils.lerp(this.airStart.y,Math.min(3.04,6.02-this.field.h),liftOff);
   this.dome.scale.setScalar(T.MathUtils.lerp(heldScale,this.endScale,growth));
   this.dome.position.set(T.MathUtils.lerp(this.airStart.x,this.field.x,travel),
    T.MathUtils.lerp(hover,floorTop,reduced?fall:fall**2.02),T.MathUtils.lerp(this.airStart.z,this.field.z,travel));
  }
  if(age>=land){
   this.landed=true;
   this.coveredIds=this.figures.subjects.filter(({bounds})=>boxMetric(bounds,this.field)<=1).map(({id})=>id);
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
    this.celebration&&!reducedMotion&&place.gesture==='hop'?.18*pulse*Math.max(0,Math.sin(t*11)):0,
    this.crowdZ+T.MathUtils.lerp(place.wait[1],place.gather[1],move));
   actor.root.rotation.y=turn+place.heading+.23*(1-move)+Math.sin(toward-turn)*.20*move;
   actor.pose(age+i*.43,{run:reducedMotion?0:walking*.42,activity:actor.kind==='chat'?'chat':''});
   if(!this.celebration||pulse===0)return;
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
