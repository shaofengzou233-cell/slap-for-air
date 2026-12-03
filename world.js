import * as T from './vendor/three.r170.min.js';
export { T };
const mats=new Map(),boxGeo=new T.BoxGeometry(1,1,1),ballGeo=new T.SphereGeometry(1,16,10),cylGeo=new T.CylinderGeometry(1,1,1,12);
const coloredMaterial=new T.MeshLambertMaterial({vertexColors:true});
export function mat(color){if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}));return mats.get(color);}
export function box(parent,x,y,z,sx,sy,sz,color){const m=new T.Mesh(boxGeo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
export function ball(parent,x,y,z,sx,sy,sz,color){const m=new T.Mesh(ballGeo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function cylinder(parent,x,y,z,r,h,color){const m=new T.Mesh(cylGeo,mat(color));m.position.set(x,y,z);m.scale.set(r,h,r);parent.add(m);return m;}
// Bake transform + color into a single shared-material draw, rather than one per limb/color.
function mergeColored(root,recursive=true){
 root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),parts=[],sources=[];
 const collect=m=>{if(!m.isMesh||m.material.map)return;const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));parts.push({g,c:m.material.color});sources.push(m);};
 if(recursive)root.traverse(collect);else root.children.forEach(collect);if(!parts.length)return;
 let count=parts.reduce((n,p)=>n+p.g.attributes.position.count,0),pos=new Float32Array(count*3),norm=new Float32Array(count*3),colors=new Float32Array(count*3),offset=0;
 for(const {g,c} of parts){pos.set(g.attributes.position.array,offset);norm.set(g.attributes.normal.array,offset);for(let i=0;i<g.attributes.position.count;i++){colors[offset+i*3]=c.r;colors[offset+i*3+1]=c.g;colors[offset+i*3+2]=c.b;}offset+=g.attributes.position.array.length;g.dispose();}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(norm,3));geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.computeBoundingSphere();for(const m of sources)m.parent.remove(m);const mesh=new T.Mesh(geo,coloredMaterial);root.add(mesh);return mesh;
}
function radialTexture(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,3,32,32,31);g.addColorStop(0,'rgba(160,171,171,.8)');g.addColorStop(.55,'rgba(167,178,178,.35)');g.addColorStop(1,'rgba(167,178,178,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c);}
export class World{
 constructor(container){
  this.scene=new T.Scene();this.scene.background=new T.Color('#a6cbd4');this.scene.fog=new T.Fog('#b9d3d2',26,88);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.maxRatio=Math.min(devicePixelRatio,innerWidth<700?1.25:1.5);this.renderer.setPixelRatio(this.maxRatio);this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=false;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;container.append(this.renderer.domElement);
  this.camera=new T.PerspectiveCamera(64,innerWidth/innerHeight,.07,105);this.scene.add(this.camera);
  this.scene.add(new T.HemisphereLight('#f1f8ef','#627567',1.8));const sun=new T.DirectionalLight('#ffefd9',2.1);sun.position.set(-12,24,18);this.scene.add(sun);
  this.stage=new T.Group();this.roof=new T.Group();this.scene.add(this.stage,this.roof);this.buildStation();this.buildHand();
  this.people=[];this.templates=new Map();this.personPools=new Map();this.dummy=new T.Object3D();this.zero=new T.Matrix4().makeScale(0,0,0);
  this.smokePool=Array.from({length:40},()=>({life:0,max:1,pos:new T.Vector3(),vx:0,vz:0}));
  this.smokeBatch=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:radialTexture(),transparent:true,depthWrite:false,opacity:.4}),40);this.smokeBatch.frustumCulled=false;this.smokeBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.smokeBatch);
  this.particlePool=Array.from({length:64},()=>({life:0,pos:new T.Vector3(),vel:new T.Vector3(),color:new T.Color(),size:1}));
  this.particleBatch=new T.InstancedMesh(new T.BoxGeometry(.075,.075,.075),new T.MeshBasicMaterial(),64);this.particleBatch.frustumCulled=false;this.particleBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.particleBatch);
  this.shadows=new T.InstancedMesh(new T.CircleGeometry(.48,16),new T.MeshBasicMaterial({color:'#183b36',transparent:true,opacity:.16,depthWrite:false}),64);this.shadows.frustumCulled=false;this.shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.shadows);
  this.rings=Array.from({length:12},()=>({life:0,max:1,pos:new T.Vector3(),big:false}));this.ringBatch=new T.InstancedMesh(new T.RingGeometry(.45,.49,32),new T.MeshBasicMaterial({color:'#e3ffb5',transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false}),12);this.ringBatch.frustumCulled=false;this.scene.add(this.ringBatch);
  this.targetRing=new T.Mesh(new T.RingGeometry(.57,.62,40),new T.MeshBasicMaterial({color:'#efffbc',transparent:true,opacity:.85,side:T.DoubleSide}));this.targetRing.rotation.x=-Math.PI/2;this.scene.add(this.targetRing);
  this.aimArrow=new T.ArrowHelper(new T.Vector3(0,0,-1),new T.Vector3(),2,0xe4f59b,.45,.28);this.aimArrow.visible=false;this.scene.add(this.aimArrow);
  for(const batch of [this.smokeBatch,this.particleBatch,this.shadows,this.ringBatch])for(let i=0;i<batch.count;i++)batch.setMatrixAt(i,this.zero);
  this.quality='标准';this.slowFrames=0;this.frames=0;this.updateEffects(0);
 }
 sign(parent,text,sub,w,h,x,y,z,bg='#173f3c',fg='#f2f6dc',size=72){
  const c=document.createElement('canvas');c.width=768;c.height=Math.round(768*h/w);const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${size}px "PingFang SC",sans-serif`;ctx.fillText(text,384,c.height*(sub?.4:.5));if(sub){ctx.font=`400 ${size*.27}px sans-serif`;ctx.fillText(sub,384,c.height*.77);}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.position.set(x,y,z);parent.add(m);return m;
 }
 buildStation(){
  const segment=new T.Group(),canopy=new T.Group();
  box(segment,0,-.29,-12,10.4,.58,24,'#b9c6c5');box(segment,0,.005,-12,10.2,.02,24,'#cbd2cd');
  for(const x of [-4.5,4.5]){box(segment,x,.025,-12,.36,.025,24,'#efc453');box(segment,x+(x>0?.55:-.55),.025,-12,.08,.02,24,'#f1eee0');for(let z=-.3;z>-24;z-=.6)box(segment,x,.043,z,.25,.008,.065,'#d19d35');}
  for(let x=-4;x<=4;x+=2)box(segment,x,.024,-12,.012,.008,24,'#abbcb5');for(let z=0;z>-24;z-=2)box(segment,0,.024,z,10.2,.008,.012,'#adbfba');
  // Track ballast, sleepers, rails and the near train, all outside the yellow line.
  for(const x of [-7.4,7.4]){box(segment,x,-.6,-12,4.1,.22,24,'#64797b');for(let z=0;z>-24;z-=.85)box(segment,x,-.43,z,3,.12,.17,'#4c5f63');for(const rail of [-.76,.76])box(segment,x+rail,-.32,-12,.12,.18,24,'#a2b1b0');}
  box(segment,7.4,1.55,-12,3.1,3.2,23.7,'#eceee7');box(segment,7.4,3.12,-12,2.65,.38,23.5,'#e8ede6');box(segment,5.83,1.05,-12,.04,.18,23.65,'#158784');box(segment,5.8,1.27,-12,.03,.045,23.65,'#f0b94e');
  for(let z=-1.5;z>-24;z-=3.3){box(segment,5.825,2.18,z,.045,.9,2.2,'#24434c');box(segment,5.795,2.51,z,.01,.04,2.05,'#94b8bb');box(segment,5.79,2.17,z+.74,.02,.78,.03,'#789ca0');}
  for(const z of [-5,-19]){box(segment,5.76,1.65,z,.08,2.65,1.25,'#c3d5d1');box(segment,5.7,2.14,z,.025,.9,.85,'#23474d');box(segment,5.68,1.6,z,.02,2.6,.025,'#658985');box(segment,5.59,.24,z,.35,.15,1.25,'#7b9690');}
  // Opposite platform and long open skyline make the exterior unmistakable.
  box(segment,-13,-.1,-12,4,.3,24,'#a9bbb4');box(segment,-13,2.3,-12,4,.12,24,'#719996');
  for(const z of [-2,-14]){
   box(segment,-4.4,2.6,z,.32,5.2,.32,'#3e6b66');box(segment,-4.4,.08,z+.9,1.9,.03,1.5,'#b7c5bb');
   const shade=box(segment,-2.9,.04,z+1.4,4.5,.012,.38,'#b3c4b9');shade.rotation.y=-.23;
   box(canopy,0,5.35,z,13,.22,.34,'#dce4d8');box(canopy,-.1,5.55,z-3,13,.16,6.3,'#dce4d8');box(canopy,0,5.25,z-3,.12,.1,6.1,'#6d9388');
   box(segment,-4.45,.65,z-1.9,1.8,.15,.68,'#3c8b78');box(segment,-4.45,1.03,z-2.2,1.8,.72,.12,'#4c9b87');box(segment,-4.45,.3,z-1.9,1.4,.5,.16,'#6b827b');
  }
  mergeColored(segment);mergeColored(canopy);
  for(let i=-1;i<10;i++){const s=segment.clone(true);s.position.z=-i*24;this.stage.add(s);const r=canopy.clone(true);r.position.z=-i*24;this.roof.add(r);}
  const signs=new T.Group();
  this.sign(signs,'清 风 东 站','QINGFENG EAST · PLATFORM 03',5.6,1.2,-1.1,4.4,-9,'#153d3c','#eaf5d9',78);
  this.sign(signs,'03','站 台 / PLATFORM',1.3,1.3,4,4.4,-9,'#e5be50','#173e39',140);
  this.sign(signs,'G060  清风号','本次列车终到 晴川 · 请先下后上',4.2,.8,-1.4,4.4,-31,'#183d3c','#d4efb1',60);
  this.sign(signs,'请站在黄线以内','MIND THE GAP',2.2,.6,4.7,1.5,-6,'#e8c76a','#304f44',62).rotation.y=-Math.PI/2;
  this.sign(signs,'08','车厢',.55,.65,5.65,2.75,-5,'#345d60','#eff7dd',160).rotation.y=-Math.PI/2;
  for(let i=0;i<5;i++){const s=signs.clone(true);s.position.z=-i*48;this.stage.add(s);}
  this.sign(this.stage,'清 风 到 站','谢谢你，守护每一口好空气',5.2,1.1,0,4.4,-115,'#244f42','#e5f0b0',78);
  const scenery=new T.Group();for(let i=0;i<16;i++){box(scenery,-22-(i%3)*4,2+(i%4),-i*15,5,5+(i%5)*2,7,'#8ab1ac');}mergeColored(scenery);this.stage.add(scenery);
 }
 personTemplate(type,citizen){
  const key=citizen?'citizen':type;if(this.templates.has(key))return this.templates.get(key);
  const g=new T.Group(),body=new T.Group(),heavy=type==='heavy',skin='#dba387',shirt=citizen?'#68a995':heavy?'#49586e':'#bb6753';body.name='body';body.position.y=.86;g.add(body);
  const smooth=new T.SphereGeometry(1,24,16),capsule=new T.CapsuleGeometry(.12,.42,6,16);
  const sphere=(parent,x,y,z,sx,sy,sz,color)=>{const m=ball(parent,x,y,z,sx,sy,sz,color);m.geometry=smooth;return m;};
  const limb=(parent,x,y,z,sx,sy,sz,color)=>{const m=new T.Mesh(capsule,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;};
  const profile=[[.26,-.12],[.32,-.08],[heavy?.44:.34,.14],[heavy?.48:.37,.37],[heavy?.38:.31,.52],[.16,.56]].map(([x,y])=>new T.Vector2(x,y));
  const torso=new T.Mesh(new T.LatheGeometry(profile,28),mat(shirt));torso.scale.z=.65;body.add(torso);
  // Jacket collar, zipper, pockets and a shirt give the silhouette a readable front.
  sphere(body,0,.39,.19,.22,.22,.045,citizen?'#ece6cc':'#e7dfd0');
  for(const side of [-1,1]){const collar=box(body,side*.13,.42,.225,.12,.24,.035,shirt);collar.rotation.z=side*-.3;box(body,side*.21,.07,.213,.14,.105,.035,shirt);}
  box(body,0,.14,.238,.018,.49,.015,citizen?'#e3cf9e':'#483f38');
  sphere(body,0,.61,0,.11,.16,.11,skin);
  const head=new T.Group();head.name='head';head.position.set(0,.76,0);body.add(head);
  sphere(head,0,.12,0,heavy?.255:.225,.29,.22,skin);sphere(head,-.225,.11,-.005,.044,.075,.048,skin);sphere(head,.225,.11,-.005,.044,.075,.048,skin);
  sphere(head,0,.325,-.055,.233,.13,.195,citizen?'#665549':heavy?'#3c3c3c':'#39433e');
  if(!citizen){const hair=sphere(head,0,.25,-.13,.235,.18,.105,'#39433e');hair.rotation.x=-.2;}
  // Faces deliberately remain featureless; no celebrity likeness is used.
  mergeColored(head);mergeColored(body,false);
  for(const side of [-1,1]){
   const arm=new T.Group();arm.name=side<0?'armL':'armR';arm.position.set(side*(heavy?.47:.365),.43,0);body.add(arm);
   limb(arm,0,-.17,0,1.06,.65,1.08,shirt);sphere(arm,0,-.37,.035,.105,.18,.105,skin);sphere(arm,0,-.49,.065,.11,.105,.075,skin);
   if(side>0&&!citizen){const cigarette=cylinder(arm,0,-.49,.17,.018,.23,'#f2e8d9');cigarette.rotation.x=Math.PI/2;const ember=sphere(arm,0,-.49,.29,.019,.019,.02,'#e89543');}
   mergeColored(arm);
   const leg=new T.Group();leg.name=side<0?'legL':'legR';leg.position.set(side*.16,.8,0);g.add(leg);limb(leg,0,-.29,0,1.05,1.06,1.1,citizen?'#526966':'#35424e');sphere(leg,0,-.68,.065,.145,.105,.23,'#e9e8df');box(leg,0,-.745,.07,.265,.04,.38,'#bcc3bd');mergeColored(leg);
  }
  this.templates.set(key,g);smooth.dispose();capsule.dispose();return g;
 }
 createPerson(x,z,type='normal',citizen=false){
  const key=citizen?'citizen':type,pool=this.personPools.get(key)||[];let g=pool.pop();if(!g)g=this.personTemplate(type,citizen).clone(true);this.personPools.set(key,pool);g.visible=true;g.position.set(x,0,z);g.rotation.set(0,0,0);const scale=type==='heavy'?1.14:1;g.scale.setScalar(scale);this.scene.add(g);
  const p={mesh:g,body:g.getObjectByName('body'),head:g.getObjectByName('head'),armL:g.getObjectByName('armL'),armR:g.getObjectByName('armR'),legL:g.getObjectByName('legL'),legR:g.getObjectByName('legR'),type,citizen,key,active:!citizen,flying:false,hp:type==='heavy'?2:1,vel:new T.Vector3(),spin:new T.Vector3(),age:0,baseX:x,baseZ:z,phase:x+z,rescued:false,smokeAt:Math.random()*.2,scale,spawnAge:1};
  for(const part of [p.body,p.head,p.armL,p.armR,p.legL,p.legR])part.rotation.set(0,0,0);p.body.scale.setScalar(1);p.armR.rotation.x=citizen?0:-1.45;this.people.push(p);return p;
 }
 removePerson(p){this.scene.remove(p.mesh);const pool=this.personPools.get(p.key)||[];if(pool.length<28)pool.push(p.mesh);this.personPools.set(p.key,pool);const i=this.people.indexOf(p);if(i>=0)this.people.splice(i,1);}
 clearPeople(){for(const p of [...this.people])this.removePerson(p);for(const pool of [this.smokePool,this.particlePool,this.rings])for(const p of pool)p.life=0;this.updateEffects(0);}
 buildHand(){
  this.hand=new T.Group();this.camera.add(this.hand);this.palm=new T.Group();this.hand.add(this.palm);const skin='#d99d79',light='#e3ad8a';
  const sphere=new T.SphereGeometry(1,32,20),capsule=new T.CapsuleGeometry(1,1,8,24);
  const soft=(parent,x,y,z,sx,sy,sz,color)=>{const m=ball(parent,x,y,z,sx,sy,sz,color);m.geometry=sphere;return m;};
  // One softly beveled palm replaces the visible stack of intersecting balls.
  const outline=new T.Shape();outline.moveTo(-.15,-.36);outline.bezierCurveTo(-.28,-.18,-.34,.02,-.285,.23);outline.bezierCurveTo(-.23,.31,.18,.34,.28,.23);outline.bezierCurveTo(.34,.02,.26,-.22,.15,-.36);outline.closePath();
  const palmMesh=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.105,bevelEnabled:true,bevelSize:.055,bevelThickness:.055,bevelSegments:6,curveSegments:18,steps:1}),mat(skin));palmMesh.position.z=-.07;this.palm.add(palmMesh);
  soft(this.palm,-.18,-.11,.075,.105,.18,.055,light);
  const forearm=new T.Mesh(new T.CylinderGeometry(.17,.235,.85,32),mat(skin));forearm.position.set(0,-.77,-.015);this.palm.add(forearm);soft(this.palm,0,-.4,-.01,.17,.18,.135,skin);
  for(const points of [[[-.21,.12,.107],[-.05,.07,.115],[.19,.12,.107]],[[-.11,-.23,.11],[-.21,-.08,.125],[-.13,.055,.12]]]){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));this.palm.add(new T.Mesh(new T.TubeGeometry(curve,32,.0038,8,false),mat('#c18b69')));}mergeColored(this.palm);
  this.fingers=[];
  for(let i=0;i<4;i++){
   const root=new T.Group();root.position.set(-.228+i*.151,.25,0);root.rotation.z=(1.5-i)*.075;this.hand.add(root);const len=[.38,.44,.415,.32][i],r=[.066,.07,.067,.057][i];
   // Smooth tapered capsule, with no exposed joint cuffs.
   const finger=new T.Mesh(new T.CapsuleGeometry(r,len-2*r,10,24),mat(light));finger.position.y=len*.5-.035;root.add(finger);
   const nail=soft(root,0,len-.09,-r*.94,r*.6,.055,.008,'#efc4aa');mergeColored(root);this.fingers.push({root,spread:(1.5-i)*.075});
  }
  this.thumb=new T.Group();this.thumb.position.set(-.24,-.1,.035);this.thumb.rotation.z=.84;this.hand.add(this.thumb);const thumb=new T.Mesh(new T.CapsuleGeometry(.085,.23,10,24),mat(light));thumb.position.y=.115;this.thumb.add(thumb);mergeColored(this.thumb);
  this.wrist=new T.Mesh(new T.CylinderGeometry(.183,.19,.12,32),mat('#4f9e89'));this.wrist.position.set(0,-.49,-.01);this.hand.add(this.wrist);this.wristBand=box(this.hand,0,-.49,.181,.105,.075,.018,'#e6eac9');
  this.hand.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.renderOrder=20;}});sphere.dispose();capsule.dispose();
 }
 setSkin(skin){this.wrist.material=mat({mint:'#4f9e89',gold:'#d9a444',coral:'#da715e'}[skin]);this.wristBand.material=mat(skin==='gold'?'#fff1c0':'#e6eac9');}
 poseHand({charge=0,age=-1,power=.55,side=1,time=0,mobile=false,aimX=0,aimY=0}){
  const idleX=mobile?.19:.7,idleY=mobile?-.7:-.73;let hx=idleX,hy=idleY,hz=-1.26,rz=-.12,ry=-.12,rx=.06,curl=.025;
  if(charge){hx+=charge*.18;hy+=charge*.1;rz-=charge*.28;ry-=charge*.48;curl=charge*.22;}
  if(age>=0){const impact=power>.85?.2:.125,duration=power>.85?.64:.39,t=age/impact;
   if(t<.5){const k=t*2;hx+=side*.18*k;hy+=.08*k;ry-=side*.55*k;rz-=side*.2*k;}
   else if(t<1){const k=1-Math.pow(1-(t-.5)*2,3);hx=T.MathUtils.lerp(idleX+side*.18,aimX,k);hy=T.MathUtils.lerp(idleY+.08,aimY-.015,k);hz-=.21*k;rz=T.MathUtils.lerp(-.32,side*1.05,k);ry=T.MathUtils.lerp(-side*.67,side*.22,k);curl=.015;}
   else{const f=Math.min(1,(age-impact)/(duration-impact));if(f<.22){const k=1-Math.pow(1-f/.22,2);hx=aimX-side*.18*k;hy=aimY-.015-.22*k;hz=-1.47;rz=side*(1.05+.25*k);ry=side*(.22+.38*k);}
    else{const u=(f-.22)/.78,k=1-Math.pow(1-u,2);hx=T.MathUtils.lerp(aimX-side*.18,idleX,k);hy=u<.5?T.MathUtils.lerp(aimY-.235,idleY-.24,1-Math.pow(1-u*2,2)):T.MathUtils.lerp(idleY-.24,idleY,(u-.5)*2);hz=T.MathUtils.lerp(-1.47,-1.26,k);rz=T.MathUtils.lerp(side*1.3,-.12,k);ry=T.MathUtils.lerp(side*.6,-.12,k);}curl=.04;}
  }
  this.hand.scale.setScalar((mobile?.79:1.02)*(power>.85&&age>=0?1.08:1));this.hand.position.set(hx,hy+Math.sin(time*3)*.004,hz);this.hand.rotation.set(rx,ry,rz);
  for(const f of this.fingers){f.root.rotation.x=curl;f.root.rotation.z=f.spread*(charge?1.3:1);}this.thumb.rotation.x=curl*.5;
 }
 hitPose(p,t,side,heavy=false){
  const recoil=t<.11?Math.sin(t/.11*Math.PI/2):Math.exp(-(t-.11)*5),flight=Math.max(0,t-.1);
  p.body.rotation.z=side*recoil*.32;p.body.rotation.x=-recoil*.16;p.body.scale.y=1-recoil*.075;p.head.rotation.z=side*recoil*.2;
  p.armL.rotation.set(-.3-flight*.8,0,-.5-recoil*.4);p.armR.rotation.set(-.5-flight*.6,0,.5+recoil*.5);p.legL.rotation.x=Math.sin(flight*7)*.4;p.legR.rotation.x=-Math.sin(flight*7+.4)*.4;
 }
 smoke(p,dt){p.smokeAt-=dt;if(p.smokeAt>0)return;p.smokeAt=.65;const s=this.smokePool.find(s=>s.life<=0);if(!s)return;s.life=s.max=1.15;s.pos.copy(p.mesh.position);s.pos.x+=.22;s.pos.y+=1.55;s.vx=.16+Math.random()*.16;s.vz=.1;}
 clearSmoke(pos,radius=3){for(const s of this.smokePool)if(s.life>0&&s.pos.distanceTo(pos)<radius)s.life=0;}
 burst(pos,color='#d9f2a5',amount=12){let n=0;for(const p of this.particlePool){if(p.life>0)continue;p.life=.45+Math.random()*.5;p.pos.copy(pos);p.vel.set((Math.random()-.5)*7,Math.random()*5+1,(Math.random()-.5)*7);p.color.set(n%3?color:'#fff7df');p.size=.7+Math.random()*1.6;if(++n>=amount)break;}}
 ring(pos,color='#d6f4ac',big=false){const r=this.rings.find(p=>p.life<=0)||this.rings[0];r.life=r.max=big?.7:.32;r.pos.copy(pos);r.big=big;}
 cheerPose(p,time){const phase=time*10+p.phase;if(p.phase%2>1){p.armL.rotation.set(-.2,0,-2.2+Math.sin(phase)*.2);p.armR.rotation.set(-.2,0,2.2-Math.sin(phase)*.2);}else{p.armL.rotation.set(-1.1,0,.65+Math.sin(phase)*.42);p.armR.rotation.set(-1.1,0,-.65-Math.sin(phase)*.42);}p.body.rotation.z=0;p.mesh.position.y=Math.max(0,Math.sin(time*5+p.phase))*.08;p.mesh.rotation.z=Math.sin(phase*.5)*.04;}
 updateEffects(dt){
  const d=this.dummy;
  for(let i=0;i<this.smokePool.length;i++){const s=this.smokePool[i];s.life=Math.max(0,s.life-dt);if(!s.life){this.smokeBatch.setMatrixAt(i,this.zero);continue;}s.pos.y+=dt*.55;s.pos.x+=dt*s.vx;s.pos.z+=dt*s.vz;d.position.copy(s.pos);d.quaternion.copy(this.camera.quaternion);d.scale.setScalar(.18+Math.sin(s.life/s.max*Math.PI)*.5);d.updateMatrix();this.smokeBatch.setMatrixAt(i,d.matrix);}this.smokeBatch.instanceMatrix.needsUpdate=true;
  for(let i=0;i<this.particlePool.length;i++){const p=this.particlePool[i];p.life=Math.max(0,p.life-dt);if(!p.life){this.particleBatch.setMatrixAt(i,this.zero);continue;}p.vel.y-=dt*9;p.pos.addScaledVector(p.vel,dt);d.position.copy(p.pos);d.rotation.set(p.life*8,p.life*5,0);d.scale.setScalar(p.size*Math.min(1,p.life*4));d.updateMatrix();this.particleBatch.setMatrixAt(i,d.matrix);this.particleBatch.setColorAt(i,p.color);}this.particleBatch.instanceMatrix.needsUpdate=true;if(this.particleBatch.instanceColor)this.particleBatch.instanceColor.needsUpdate=true;
  for(let i=0;i<this.rings.length;i++){const r=this.rings[i];r.life=Math.max(0,r.life-dt);if(!r.life){this.ringBatch.setMatrixAt(i,this.zero);continue;}d.position.set(r.pos.x,.055,r.pos.z);d.rotation.set(-Math.PI/2,0,0);d.scale.setScalar(1+(1-r.life/r.max)*(r.big?28:6));d.updateMatrix();this.ringBatch.setMatrixAt(i,d.matrix);}this.ringBatch.instanceMatrix.needsUpdate=true;
  for(let i=0;i<64;i++){const p=this.people[i];if(!p||!p.mesh.visible){this.shadows.setMatrixAt(i,this.zero);continue;}d.position.set(p.mesh.position.x,.035,p.mesh.position.z);d.rotation.set(-Math.PI/2,0,0);d.scale.setScalar(Math.max(.15,1-p.mesh.position.y*.15)*p.mesh.scale.x);d.updateMatrix();this.shadows.setMatrixAt(i,d.matrix);}this.shadows.instanceMatrix.needsUpdate=true;
 }
 sampleFrame(ms){if(ms>28)this.slowFrames++;this.frames++;if(this.frames>=150){if(this.slowFrames>70&&this.renderer.getPixelRatio()>.85){this.renderer.setPixelRatio(Math.max(.85,this.renderer.getPixelRatio()-.2));this.quality='流畅';}this.frames=0;this.slowFrames=0;}}
 resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);}
 render(){this.renderer.render(this.scene,this.camera);}
}
