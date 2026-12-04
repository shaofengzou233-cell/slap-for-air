import * as T from './vendor/three.r170.min.js';

const radius=4.3;
const domeAspect=.63;
export const DOME_TIMING=Object.freeze({cut:.22,uncover:.48,drop:.50,land:.93,cheer:.15});
const skin='#ebbc90';
const shirts=['#e1a247','#c46c58','#cf8a51'];
const slots=[];
for(let row=-5;row<=5;row++){
 for(let col=0;col<=9;col++){
  const x=-1.63+col*.55+(Math.abs(row)%2)*.20, z=row*.62;
  if(x*x+z*z<3.50**2)slots.push({x,z});
 }
}
slots.sort((a,b)=>Math.hypot(a.x-.38,a.z)-Math.hypot(b.x-.38,b.z));

const boxGeometry=new T.BoxGeometry(1,1,1);
const materials=new Map();
function material(color){
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.64}));
 return materials.get(color);
}
function box(parent,x,y,z,sx,sy,sz,color){
 const mesh=new T.Mesh(boxGeometry,material(color));
 mesh.position.set(x,y,z);
 mesh.scale.set(sx,sy,sz);
 parent.add(mesh);
 return mesh;
}
function disc(parent,radius,height,y,color){
 const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,height,80),material(color));
 mesh.position.y=y;
 parent.add(mesh);
 return mesh;
}

function makePlatform(parent){
 disc(parent,5.15,.53,-.36,'#274c57');
 disc(parent,5.18,.10,-.49,'#497780');
 disc(parent,5.09,.12,-.085,'#91b5b4');
 disc(parent,5.07,.042,-.039,'#65959a');
 disc(parent,4.98,.044,-.025,'#a8c8c3');
 disc(parent,4.37,.032,-.014,'#b8c4c3');

 // Scale clues drawn into the small station model: rail, platform edge and car.
 box(parent,-2.89,.012,0,1.25,.028,5.64,'#62747b');
 for(const x of [-3.17,-2.64])box(parent,x,.039,0,.043,.034,5.55,'#b6ced0');
 box(parent,-2.20,.057,0,.115,.060,5.12,'#ebc57a');
 box(parent,-2.95,.29,.04,.91,.43,4.52,'#d8e9ed');
 box(parent,-2.95,.53,.04,.80,.15,4.39,'#b6d2d8');
 box(parent,-2.47,.27,.03,.020,.078,4.46,'#5198a4');
 for(let i=0;i<7;i++)box(parent,-2.455,.405,-1.83+i*.61,.026,.125,.43,'#3d6878');
 for(const z of [-1.70,1.83])box(parent,-1.98,.27,z,.058,.40,.07,'#6c9193');
 box(parent,-1.97,.49,-1.70,.07,.21,.51,'#43808e');
 for(const z of [-2.16,0,2.16])box(parent,1.38,.016,z,4.13,.018,.024,'#8fabae');

 const halo=new T.Mesh(new T.RingGeometry(4.27,4.31,72),
  new T.MeshBasicMaterial({color:'#f0d294',side:T.DoubleSide}));
 halo.rotation.x=-Math.PI/2;
 halo.position.y=.009;
 parent.add(halo);
}

// Four shared batches represent the little rubber figures even on a full clear.
const parts=[
 {y:.61,sx:.155,sy:.174,sz:.153,shirt:false,spread:0,paired:false},
 {y:.365,sx:.166,sy:.174,sz:.123,shirt:true,spread:0,paired:false},
 {y:.34,sx:.055,sy:.146,sz:.055,shirt:true,spread:.179,paired:true},
 {y:.134,sx:.063,sy:.132,sz:.072,shirt:false,spread:.076,paired:true,pants:true},
];

function roundPart(parent,geometry,color,x,y,z,sx,sy,sz){
 const mesh=new T.Mesh(geometry,material(color));
 mesh.position.set(x,y,z);
 mesh.scale.set(sx,sy,sz);
 parent.add(mesh);
 return mesh;
}

const shadowGeometry=new T.PlaneGeometry(1,1);
const shadowMaterial=new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 uniforms:{opacity:{value:.29}},
 vertexShader:`
  varying vec2 point;
  void main(){point=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
 `,
 fragmentShader:`
  varying vec2 point;
  uniform float opacity;
  void main(){gl_FragColor=vec4(.09,.21,.24,opacity*(1.0-smoothstep(.16,1.0,length(point))));}
 `,
});
function shadow(parent,x,y,z,width,depth,opacity){
 const mat=shadowMaterial.clone();
 mat.uniforms.opacity.value=opacity;
 const mesh=new T.Mesh(shadowGeometry,mat);
 mesh.position.set(x,y,z);
 mesh.rotation.x=-Math.PI/2;
 mesh.scale.set(width,depth,1);
 parent.add(mesh);
}

function makeSpectators(parent,geometry){
 const positions=[[-4.61,.28],[-3.93,-2.48],[-1.86,4.22],[2.10,4.12],[4.61,-.57]];
 return positions.map(([x,z],i)=>{
  const root=new T.Group();
  root.position.set(x,0,z);
  root.rotation.y=Math.atan2(-x,-z)*.42;
  parent.add(root);
  shadow(parent,x,.004,z,.67,.57,.38);
  const shirt=['#85a7c2','#b7a1c4','#86b8ba','#9daacb','#b2a4bb'][i];
  for(const side of [-1,1])roundPart(root,geometry,'#465f72',side*.075,.127,0,.064,.132,.074);
  roundPart(root,geometry,shirt,0,.36,0,.157,.178,.119);
  roundPart(root,geometry,'#edbe9a',0,.60,0,.153,.163,.14);
  const arms=[-1,1].map(side=>{
   const arm=new T.Group();
   arm.position.set(side*.139,.439,0);
   root.add(arm);
   roundPart(arm,geometry,shirt,0,-.092,0,.05,.108,.056);
   roundPart(arm,geometry,'#edbe9a',0,-.197,.012,.043,.06,.046);
   return arm;
  });
  if(i===0||i===4){
   const luggageSide=Math.sign(x);
   box(parent,x+luggageSide*.27,.15,z+.27,.18,.29,.25,'#657e97');
   box(parent,x+luggageSide*.27,.37,z+.27,.039,.18,.125,'#5b7c86');
  }
  return {root,arms};
 });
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
 constructor(heroHand){
  this.scene=new T.Scene();
  this.scene.background=new T.Color('#9abcbc');
  this.scene.fog=new T.Fog('#a4c5c5',24,44);
  this.camera=new T.PerspectiveCamera(43,1,.10,65);
  this.scene.add(new T.HemisphereLight('#f9fbf7','#688a92',2.4));
  const key=new T.DirectionalLight('#fff3db',2.1);
  key.position.set(-4,13,5);
  this.scene.add(key);
  const surface=new T.Mesh(new T.PlaneGeometry(140,140),
   new T.MeshStandardMaterial({color:'#91b6b8',roughness:.89}));
  surface.rotation.x=-Math.PI/2;
  surface.position.y=-.65;
  this.scene.add(surface);
  shadow(this.scene,.39,-.639,.18,15.0,13.3,.42);
  // A separate presentation set. Real on-track actors stay in their original scene.
  this.root=new T.Group();
  this.root.visible=false;
  this.scene.add(this.root);
  this.platform=new T.Group();
  this.root.add(this.platform);
  makePlatform(this.platform);
  this.ids=[];
  this.dummy=new T.Object3D();
  const sphere=new T.SphereGeometry(1,12,9);
  const figureMaterial=new T.MeshStandardMaterial({color:'#ffffff',roughness:.54});
  this.figures=parts.map(part=>({part,mesh:new T.InstancedMesh(sphere,figureMaterial,slots.length*(part.paired?2:1))}));
  for(const {mesh} of this.figures){
   mesh.frustumCulled=false;
   this.platform.add(mesh);
  }

  this.spectators=makeSpectators(this.platform,sphere);
  const shapes=[celebrationShape(true),celebrationShape(false)];
  const colors=['#ffe68b','#f5a5ad','#9ce7d2','#d5b5ef'];
  this.confetti=Array.from({length:11},(_,i)=>{
   const mesh=new T.Mesh(shapes[i%2],new T.MeshBasicMaterial({
    color:colors[i%colors.length],transparent:true,depthWrite:false,side:T.DoubleSide,
   }));
   this.root.add(mesh);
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
  this.handRig=new T.Group();
  this.handRig.position.set(-.12,radius*domeAspect+.16,-.66);
  this.dome.add(this.handRig);
  const hand=heroHand.clone(true);
  hand.position.set(0,0,0);
  hand.rotation.set(-Math.PI/2,0,.13);
  hand.scale.setScalar(5.75);
  this.handRig.add(hand);
  const sleeve=new T.Mesh(new T.CapsuleGeometry(.31,3.65,6,12),material('#46b9a8'));
  const from=new T.Vector3(0,.04,-.06),to=new T.Vector3(.37,3.5,-1.35);
  sleeve.position.copy(from).lerp(to,.5);
  sleeve.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.clone().sub(from).normalize());
  this.handRig.add(sleeve);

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

  this.frameWidth=0;
  this.frameHeight=0;
  this.reset();
 }

 reset(){
  this.root.visible=false;
  this.ids=[];
  this.landed=false;
  this.figuresSettled=false;
  this.dome.visible=false;
  this.handRig.visible=false;
  this.smoke.visible=false;
  this.smoke.material.uniforms.fill.value=0;
  this.platform.position.y=0;
  this.platform.rotation.set(0,0,0);
  for(const {mesh} of this.figures){mesh.count=0;mesh.visible=false;}
  this.poseCheers(-1,true);
 }

 begin(ids,direction){
  this.reset();
  this.ids=[...ids];
  this.direction=direction;
  for(const {part,mesh} of this.figures){
   const copies=part.paired?2:1;
   mesh.count=this.ids.length*copies;
   mesh.visible=true;
   this.ids.forEach((id,i)=>{
    const tone=(Number(id.slice(1))||i)%shirts.length;
    const color=new T.Color(part.shirt?shirts[tone]:part.pants?'#566377':skin);
    for(let j=0;j<copies;j++)mesh.setColorAt(i*copies+j,color);
   });
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  this.poseFigures(0,true);
 }

 frame(width,height){
  if(width===this.frameWidth&&height===this.frameHeight)return;
  this.frameWidth=width;
  this.frameHeight=height;
  const aspect=width/height, landscape=aspect>1;
  this.camera.aspect=aspect;
  this.camera.position.set(landscape?1.8:0,12.3,13.2);
  if(landscape){
   this.camera.fov=T.MathUtils.lerp(48,38,T.MathUtils.smoothstep(aspect,1.1,2.05));
   this.camera.lookAt(T.MathUtils.lerp(2.6,3.6,T.MathUtils.smoothstep(aspect,1,2)),0,1.75);
  }else{
   // Fit the full tray above the mobile replay card, including on narrower phones.
   this.camera.fov=Math.max(43,T.MathUtils.radToDeg(2*Math.atan(.321/aspect)));
   this.camera.lookAt(0,0,height<=720?4.55:3.55);
  }
  this.camera.updateProjectionMatrix();
 }

 poseFigures(landedAge,reducedMotion){
  // Positions and poses are set before the wipe reveals the miniature.
  const bounce=reducedMotion?0:Math.sin(Math.min(1,landedAge/.28)*Math.PI)*.17;
  for(const {mesh,part} of this.figures){
   for(let i=0;i<this.ids.length;i++){
    const slot=slots[i], size=.77+(i%4)*.028;
    const laid=i%7===3;
    const lean=laid?(i%2?1:-1)*1.1:i%5===2?.35:-.1;
    const hop=bounce*(.58+(i%5)*.06);
    const sides=part.paired?[-1,1]:[0];
    for(const [j,side] of sides.entries()){
     const d=this.dummy;
     const upright=part.y*size;
     d.position.set(slot.x+Math.sin(lean)*upright+side*part.spread*size,
      upright*Math.cos(lean)+hop+(laid?.09:0),slot.z+Math.sin(i*2.6)*.069);
     d.rotation.set(.08,(i%7)*.25,-lean+(part.y<.42?side*.20:0));
     d.scale.set(part.sx*size,part.sy*size,part.sz*size);
     d.updateMatrix();
     mesh.setMatrixAt(part.paired?i*2+j:i,d.matrix);
    }
   }
   mesh.instanceMatrix.needsUpdate=true;
  }
 }

 update(age,reducedMotion,width,height){
  const {cut,drop,land}=DOME_TIMING;
  this.root.visible=age>=cut;
  if(!this.root.visible)return;
  this.frame(width,height);
  const t=T.MathUtils.clamp((age-drop)/(land-drop),0,1);
  const fall=reducedMotion?t:Math.pow(t,2.6);
  const landedAge=Math.max(0,age-land);
  this.landed=age>=land;
  this.dome.visible=age>=drop;
  const withdraw=T.MathUtils.smoothstep(landedAge,.015,.28);
  this.handRig.visible=this.dome.visible&&withdraw<1;
  this.dome.position.set(this.direction*.95*(1-fall),8.5*(1-fall),-.6*(1-fall));
  this.dome.rotation.z=this.direction*.13*(1-fall);
  this.handRig.position.set(-.12+this.direction*withdraw*.7,radius*domeAspect+.16+8.6*withdraw,-.66-withdraw);
  const shake=reducedMotion?0:.046*Math.sin(landedAge*48)*Math.exp(-landedAge*17);
  this.platform.position.y=shake;
  this.platform.rotation.z=shake*.16;
  if(this.landed&&(!this.figuresSettled||landedAge<=.28)){
   this.poseFigures(landedAge,reducedMotion);
   this.figuresSettled=landedAge>=.28;
  }
  this.poseCheers(age-land-DOME_TIMING.cheer,reducedMotion);
  this.updateSmoke(age,reducedMotion,this.camera);
 }

 poseCheers(age,reducedMotion){
  this.spectators.forEach(({root,arms},i)=>{
   const t=age-i*.033;
   const clap=t<0?0:Math.sin(Math.PI*T.MathUtils.clamp(t/.57,0,1));
   const wave=reducedMotion?0:Math.sin(t*21)*clap;
   root.position.y=reducedMotion?0:Math.max(0,clap)*(.08+i%2*.08);
   root.rotation.z=wave*.084;
   arms.forEach((arm,k)=>{
    const side=k===0?-1:1;
    arm.rotation.set(-.30*clap+wave*.19,0,side*(.14+clap*2.32+wave*.18));
   });
  });
  this.confetti.forEach((mesh,i)=>{
   const phase=(age-i*.025)/.59;
   mesh.visible=!reducedMotion&&phase>0&&phase<1;
   if(!mesh.visible)return;
   const anchor=this.spectators[i%this.spectators.length].root.position;
   const dx=((i%3)-1)*(.18+.34*phase),dz=(i%2-.5)*phase*.34;
   mesh.position.set(anchor.x+dx,.72+1.28*phase-.78*phase**2,anchor.z+dz);
   mesh.quaternion.copy(this.camera.quaternion);
   mesh.rotateZ(i*.92+phase*(i%2?2.1:-1.8));
   mesh.scale.setScalar((.082+(i%3)*.025)*Math.sin(Math.PI*Math.min(1,phase+.13)));
   mesh.material.opacity=Math.min(1,(1-phase)*1.85);
  });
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
