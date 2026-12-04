import * as T from './vendor/three.r170.min.js';

const radius=4.3;
const floor=.062;
const domeAspect=.63;
export const DOME_TIMING=Object.freeze({liftStart:.52,land:1.23,duration:2.36,stageDepth:7.7,gripRadius:4.69,stagedX:.58});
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
  shell.scale.y=domeAspect;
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
   handle.position.set(x,.65,radius-.12);
   this.dome.add(handle);
   return handle;
  });
  this.grips=this.handles.map(()=>new T.Vector3());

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
     float alpha=min(.874,1.0-exp(-haze*3.1))*smoothstep(0.0,.23,fill);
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

  this.preview=new T.Group();
  this.preview.add(shell.clone(),rim.clone(),glint.clone(),...this.handles.map(handle=>handle.clone()));
  this.preview.visible=false;
  scene.add(this.preview);
  this.marker=new T.Mesh(new T.RingGeometry(radius-.12,radius-.025,64),new T.MeshBasicMaterial({
   color:'#74ccd0',transparent:true,opacity:.60,depthWrite:false,
  }));
  this.marker.rotation.x=-Math.PI/2;
  this.marker.visible=false;
  scene.add(this.marker);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const context=canvas.getContext('2d');
  const haze=context.createRadialGradient(28,30,1,32,32,31);
  haze.addColorStop(0,'rgba(222,233,238,.92)');
  haze.addColorStop(.53,'rgba(210,221,226,.61)');
  haze.addColorStop(1,'rgba(192,207,216,0)');
  context.fillStyle=haze;
  context.fillRect(0,0,64,64);
  const vapor=new T.CanvasTexture(canvas);
  vapor.colorSpace=T.SRGBColorSpace;
  this.vortex=Array.from({length:14},()=>{
   const curl=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,opacity:0,depthWrite:false}));
   curl.visible=false;
   curl.renderOrder=1;
   this.root.add(curl);
   return curl;
  });
 }

 reset(){
  this.root.visible=false;
  this.preview.visible=false;
  this.marker.visible=false;
  for(const curl of this.vortex)curl.visible=false;
  this.ids=[];
  this.landed=false;
  this.smoke.visible=false;
  this.smoke.material.uniforms.fill.value=0;
 }
 stage(z,visible){
  this.preview.position.set(DOME_TIMING.stagedX,floor,z);
  this.marker.position.set(0,.059,z);
  this.preview.visible=visible;
  this.marker.visible=visible;
 }

 begin(ids,z,gripYaw){
  this.preview.visible=false;
  this.marker.visible=true;
  this.marker.position.z=z;
  this.gripYaw=gripYaw;
  this.ids=[...ids];
  this.landed=false;
  this.root.position.set(0,floor,z);
  this.root.visible=true;
  for(const {part,mesh} of this.figures){
   mesh.count=this.ids.length*(part.paired?2:1);
   this.ids.forEach((id,i)=>{
    const tone=(Number(id.slice(1))||i)%shirts.length;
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
  this.dome.visible=true;
  const turn=T.MathUtils.smoothstep(age,0,liftStart);
  this.dome.position.set((DOME_TIMING.stagedX+Math.sin(this.gripYaw)*.26*wind)*(1-drop),
   1.37*wind*(1-drop)+pop(.12,18,7),0);
  this.dome.rotation.set(-.16*wind*(1-drop),this.gripYaw*turn,.20*wind*(1-drop),'YXZ');
  this.dome.updateWorldMatrix(true,true);
  this.handles.forEach((handle,i)=>handle.getWorldPosition(this.grips[i]));

  const gather=T.MathUtils.smoothstep(age,.15,.94);
  const appear=T.MathUtils.smoothstep(age,.13,.50);
  for(const {mesh,part} of this.figures){
   mesh.visible=appear>0;
   for(let i=0;i<this.ids.length;i++){
    const slot=slots[i], wobble=reducedMotion?0:Math.sin(landedAge*22+i*.66)*landedAge*Math.exp(-landedAge*6);
    const hop=pop(.28,15,3.9)*(.6+(i%5)*.085);
    const settle=1-Math.min(.12,landedAge*.33);
    const orbit=Math.atan2(slot.z,slot.x)+(1-gather)*(reducedMotion?.15:1.25);
    const spread=T.MathUtils.lerp(3.55+Math.hypot(slot.x,slot.z)*.12,Math.hypot(slot.x,slot.z)*settle,gather);
    const gatheredX=Math.cos(orbit)*spread;
    const gatheredZ=Math.sin(orbit)*spread;
    const bodyScale=T.MathUtils.lerp(.38,1,appear);
    const tilt=wobble*1.8;
    const sides=part.paired?[-1,1]:[0];
    for(const [j,side] of sides.entries()){
     const d=this.dummy;
     d.position.set(gatheredX+Math.sin(i*4.2)*.10+tilt*part.y+side*part.spread*bodyScale,part.y*bodyScale+hop,gatheredZ+Math.cos(i*2.6)*.10+wobble*.45);
     d.rotation.set(0,(i%7)*.15,tilt+(part.y<.42?side*.18:0));
     d.scale.set(part.sx*bodyScale,part.sy*bodyScale,part.sz*bodyScale);
     d.updateMatrix();
     mesh.setMatrixAt(part.paired?i*2+j:i,d.matrix);
    }
   }
   mesh.instanceMatrix.needsUpdate=true;
  }
  const swirl=T.MathUtils.smoothstep(age,.12,.33)*(1-T.MathUtils.smoothstep(age,.75,1.06));
  for(const [i,curl] of this.vortex.entries()){
   curl.visible=this.ids.length>0&&!reducedMotion&&swirl>.01;
   const theta=i*.36-age*5.6;
   const reach=3.77-(i%3)*.33-gather*.64;
   curl.position.set(Math.cos(theta)*reach,.16+i*.044+gather*.56,Math.sin(theta)*reach);
   const size=.72+(i%4)*.23+gather*.24;
   curl.scale.set(size*1.25,size*.79,1);
   curl.material.rotation=theta*.51;
   curl.material.opacity=swirl*(.35+(i%4)*.085);
  }
  this.updateSmoke(age,reducedMotion,camera);
 }

 updateSmoke(age,reducedMotion,camera){
  this.smoke.visible=this.landed&&this.ids.length>0;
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
