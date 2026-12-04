import * as T from './vendor/three.r170.min.js';

const radius=4.3;
const floor=.062;
export const DOME_TIMING=Object.freeze({liftStart:.52,land:1.23,duration:2.36});
const skin='#ebbc90';
const shirts=['#e1a247','#c46c58','#cf8a51'];
const slots=[];
for(let row=-4;row<=4;row++){
 for(let col=-4;col<=4;col++){
  const x=col*.9+(Math.abs(row)%2)*.45, z=row*.81;
  if(x*x+z*z<3.63**2)slots.push({x,z});
 }
}
slots.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));

// Four shared batches represent the little rubber figures even on a full clear.
const parts=[
 {y:.61,sx:.155,sy:.174,sz:.153,shirt:false,spread:0,paired:false},
 {y:.365,sx:.166,sy:.174,sz:.123,shirt:true,spread:0,paired:false},
 {y:.34,sx:.055,sy:.146,sz:.055,shirt:true,spread:.179,paired:true},
 {y:.134,sx:.063,sy:.132,sz:.072,shirt:false,spread:.076,paired:true,pants:true},
];

export class DomeEnding{
 constructor(scene){
  this.root=new T.Group();
  this.root.visible=false;
  scene.add(this.root);
  this.ids=[];
  this.dummy=new T.Object3D();
  const sphere=new T.SphereGeometry(1,12,9);
  const figureMaterial=new T.MeshLambertMaterial({color:'#ffffff'});
  const batch=(part)=>new T.InstancedMesh(sphere,figureMaterial,slots.length*(part.paired?2:1));
  this.figures=parts.map(part=>({part,mesh:batch(part)}));
  for(const {mesh} of this.figures){
   mesh.frustumCulled=false;
   this.root.add(mesh);
  }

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
  const shell=new T.Mesh(new T.SphereGeometry(radius,48,20,0,2*Math.PI,0,Math.PI/2),glass);
  shell.scale.y=.63;
  shell.renderOrder=3;
  this.dome.add(shell);

  const rimMaterial=new T.MeshPhongMaterial({color:'#aadaec',shininess:110});
  const rim=new T.Mesh(new T.TorusGeometry(radius,.058,10,64),rimMaterial);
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
  this.handles=[-.55,.55].map(x=>{
   const handle=new T.Mesh(new T.CapsuleGeometry(.09,.23,5,10),rimMaterial);
   handle.rotation.z=Math.PI/2;
   handle.position.set(x,.19,radius-.12);
   this.dome.add(handle);
   return handle;
  });
  this.grips=this.handles.map(()=>new T.Vector3());

  const smokeGeometry=new T.PlaneGeometry(1,1);
  this.smokeOpacity=new T.InstancedBufferAttribute(new Float32Array(24),1);
  smokeGeometry.setAttribute('puffOpacity',this.smokeOpacity);
  const smokeMaterial=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`
    attribute float puffOpacity;
    varying vec2 plumeUV;
    varying float opacity;
    void main(){
     plumeUV=uv;
     opacity=puffOpacity;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
    }`,
   fragmentShader:`
    varying vec2 plumeUV;
    varying float opacity;
    float lobe(vec2 point,vec2 centre,float size){
     return 1.0-smoothstep(size*.12,size,length(point-centre));
    }
    void main(){
     float cloud=max(lobe(plumeUV,vec2(.42,.47),.42),lobe(plumeUV,vec2(.62,.56),.34));
     cloud=max(cloud,lobe(plumeUV,vec2(.47,.66),.31));
     vec3 ash=mix(vec3(.34,.40,.43),vec3(.89,.93,.94),cloud);
     gl_FragColor=vec4(ash,cloud*opacity);
     #include <colorspace_fragment>
    }`,
  });
  this.smoke=new T.InstancedMesh(smokeGeometry,smokeMaterial,24);
  this.smoke.count=0;
  this.smoke.renderOrder=2;
  this.smoke.frustumCulled=false;
  this.dome.add(this.smoke);
  this.smokeContained=true;
  this.smokeRotation=new T.Quaternion();

 }

 reset(){
  this.root.visible=false;
  this.ids=[];
  this.landed=false;
  this.smoke.count=0;
  this.smokeContained=true;
 }
 begin(ids,z){
  this.ids=[...ids];
  this.landed=false;
  this.root.position.set(0,floor,z);
  this.root.visible=true;
  for(const {part,mesh} of this.figures){
   mesh.count=this.ids.length*(part.paired?2:1);
   this.ids.forEach((id,i)=>{
    const tone=Number(id.slice(1))%shirts.length;
    const color=new T.Color(part.shirt?shirts[tone]:part.pants?'#566377':skin);
    for(let leg=0;leg<(part.paired?2:1);leg++)mesh.setColorAt(part.paired?i*2+leg:i,color);
   });
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
 }

 update(age,reducedMotion,camera){
  const {liftStart,land}=DOME_TIMING;
  const wind=T.MathUtils.smoothstep(age,liftStart,land-.24);
  const drop=T.MathUtils.smoothstep(age,land-.26,land);
  const landedAge=Math.max(0,age-land);
  const pop=(height,speed,decay)=>reducedMotion?0:height*Math.abs(Math.sin(landedAge*speed))*Math.exp(-landedAge*decay);
  this.landed=age>=land;
  this.dome.visible=age>=liftStart;
  this.dome.position.set(-1.0*(1-drop),1.24*(1-drop)+.28*wind*(1-drop)+pop(.12,18,7),0);
  this.dome.rotation.z=.34*wind*(1-drop);
  this.dome.updateWorldMatrix(true,true);
  this.handles.forEach((handle,i)=>handle.getWorldPosition(this.grips[i]));

  for(const {mesh,part} of this.figures){
   for(let i=0;i<this.ids.length;i++){
    const slot=slots[i], wobble=reducedMotion?0:Math.sin(landedAge*22+i*.66)*landedAge*Math.exp(-landedAge*6);
    const hop=pop(.28,15,3.9)*(.6+(i%5)*.085);
    const settle=1-Math.min(.12,landedAge*.33);
    const tilt=wobble*1.8;
    const sides=part.paired?[-1,1]:[0];
    for(const [j,side] of sides.entries()){
     const d=this.dummy;
     d.position.set(slot.x*settle+Math.sin(i*4.2)*.10+tilt*part.y+side*part.spread,part.y+hop,slot.z*settle+Math.cos(i*2.6)*.10+wobble*.45);
     d.rotation.set(0,(i%7)*.15,tilt+(part.y<.42?side*.18:0));
     d.scale.set(part.sx,part.sy,part.sz);
     d.updateMatrix();
     mesh.setMatrixAt(part.paired?i*2+j:i,d.matrix);
    }
   }
   mesh.instanceMatrix.needsUpdate=true;
  }
  this.updateSmoke(age,reducedMotion,camera);
 }

 updateSmoke(age,reducedMotion,camera){
  const visible=this.landed&&this.ids.length>0;
  this.smoke.count=0;
  if(!visible)return;
  const descentAge=Math.max(0,age-DOME_TIMING.land);
  const t=reducedMotion?.95:descentAge;
  const motion=reducedMotion?0:1;
  const curtain=T.MathUtils.smoothstep(descentAge,0,.44);
  this.dome.getWorldQuaternion(this.smokeRotation).invert().multiply(camera.quaternion);
  this.smokeContained=true;
  const emit=(x,y,z,size,opacity)=>{
   // Leave a margin for all four billboard corners inside the curved shell.
   const pad=size*Math.SQRT1_2, height=radius*.63;
   const ceiling=height*Math.sqrt(1-(pad/radius)**2)-pad;
   y=Math.max(pad,Math.min(ceiling,y));
   const horizontal=Math.hypot(x,z);
   const limit=radius*Math.sqrt(Math.max(0,1-((y+pad)/height)**2))-pad;
   if(horizontal>Math.max(0,limit)){
    const scale=Math.max(0,limit)/horizontal;
    x*=scale;
    z*=scale;
   }
   this.smokeContained&&=Math.hypot((Math.hypot(x,z)+pad)/radius,(y+pad)/height)<=1.002&&y>=pad;
   const d=this.dummy;
   d.position.set(x,y,z);
   d.quaternion.copy(this.smokeRotation);
   d.scale.setScalar(size);
   d.updateMatrix();
   const i=this.smoke.count++;
   this.smoke.setMatrixAt(i,d.matrix);
   this.smokeOpacity.setX(i,opacity*curtain);
  };
  const sources=Math.min(4,this.ids.length);
  for(let i=0;i<sources;i++){
   const index=Math.min(this.ids.length-1,i*3);
   const slot=slots[index];
   for(let j=0;j<3;j++){
    const phase=(.28+t*.61+j/3+i*.23)%1;
    const sway=Math.sin(phase*6+i)*phase*.23*motion;
    emit(slot.x*.88+.12+sway,.65+phase*1.06,slot.z*.88-.1-phase*.50,.20+phase*.43,.72*Math.sin(Math.PI*phase));
   }
  }

  // Separate lobes at the top leave the front row legible through the glass.
  const swirl=motion*Math.sin(t*12)*Math.exp(-t*3.3);
  for(let i=0;i<7;i++){
   const x=(i-3)*.52+.14*Math.sin(t*2+i)*motion+swirl*.38;
   const z=-1.16+Math.sin(i*1.7)*.40+swirl*.24;
   emit(x,1.81+Math.sin(i*1.6)*.17,z,.80+(i%3)*.12,.46+(i%3)*.04);
  }
  this.smoke.instanceMatrix.needsUpdate=true;
  this.smokeOpacity.needsUpdate=true;
 }
}
