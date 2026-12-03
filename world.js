import * as T from './vendor/three.module.js';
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
  this.scene.add(new T.HemisphereLight('#f1f8ef','#627567',2.4));const sun=new T.DirectionalLight('#ffefd9',2.6);sun.position.set(-12,24,18);this.scene.add(sun);
  this.stage=new T.Group();this.roof=new T.Group();this.scene.add(this.stage,this.roof);this.buildStation();this.buildHand();
  this.people=[];this.templates=new Map();this.personPools=new Map();this.dummy=new T.Object3D();this.zero=new T.Matrix4().makeScale(0,0,0);
  this.smokePool=Array.from({length:112},()=>({life:0,max:1,pos:new T.Vector3(),vx:0,vz:0}));
  this.smokeBatch=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:radialTexture(),transparent:true,depthWrite:false,opacity:.55}),112);this.smokeBatch.frustumCulled=false;this.smokeBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.smokeBatch);
  this.particlePool=Array.from({length:160},()=>({life:0,pos:new T.Vector3(),vel:new T.Vector3(),color:new T.Color(),size:1}));
  this.particleBatch=new T.InstancedMesh(new T.BoxGeometry(.075,.075,.075),new T.MeshBasicMaterial(),160);this.particleBatch.frustumCulled=false;this.particleBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.particleBatch);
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
  this.sign(signs,'清 风 东 站','QINGFENG EAST · PLATFORM 03',5.6,1.2,-1.1,3.7,-9,'#153d3c','#eaf5d9',78);
  this.sign(signs,'03','站 台 / PLATFORM',1.3,1.3,4,3.7,-9,'#e5be50','#173e39',140);
  this.sign(signs,'G060  清风号','本次列车终到 晴川 · 请先下后上',4.2,.8,-1.4,3.7,-31,'#183d3c','#d4efb1',60);
  this.sign(signs,'请站在黄线以内','MIND THE GAP',2.2,.6,4.7,1.5,-6,'#e8c76a','#304f44',62).rotation.y=-Math.PI/2;
  this.sign(signs,'08','车厢',.55,.65,5.65,2.75,-5,'#345d60','#eff7dd',160).rotation.y=-Math.PI/2;
  for(let i=0;i<5;i++){const s=signs.clone(true);s.position.z=-i*48;this.stage.add(s);}
  const scenery=new T.Group();for(let i=0;i<16;i++){box(scenery,-22-(i%3)*4,2+(i%4),-i*15,5,5+(i%5)*2,7,'#8ab1ac');}mergeColored(scenery);this.stage.add(scenery);
 }
 personTemplate(type,citizen){
  const key=citizen?'citizen':type;if(this.templates.has(key))return this.templates.get(key);
  const g=new T.Group(),heavy=type==='heavy',skin='#dfb396',shirt=citizen?'#80b3a0':heavy?'#82708e':type==='runner'?'#e3b453':type==='puffer'?'#6d9fac':'#dc8065';
  for(const x of [-.17,.17]){box(g,x,.4,0,.23,.72,.28,'#324e54');ball(g,x,.12,.09,.15,.12,.24,'#eee6d4');}
  ball(g,0,1.05,0,heavy?.48:.37,.43,.25,shirt);box(g,0,.88,0,heavy?.8:.61,.35,.4,shirt);
  ball(g,0,1.68,0,.255,.29,.24,skin);ball(g,0,1.86,-.015,.27,.14,.25,citizen?'#e6d9b7':'#344c49');
  if(!citizen){box(g,0,1.81,.2,.43,.035,.24,'#344c49');}
  else {box(g,.02,1.02,.24,.06,.52,.02,'#f1e4ba');box(g,-.24,.9,.21,.14,.18,.055,'#e9d4ab');}
  for(const side of [-1,1]){const arm=new T.Group();arm.name=side<0?'armL':'armR';arm.position.set(side*(heavy?.46:.38),1.32,0);g.add(arm);ball(arm,0,-.14,0,.12,.25,.13,shirt);ball(arm,0,-.4,0,.095,.18,.095,skin);ball(arm,0,-.55,0,.11,.12,.08,skin);if(side>0&&!citizen){box(arm,0,-.52,.13,.045,.045,.31,'#efead7');box(arm,0,-.52,.29,.046,.046,.045,'#f59051');arm.rotation.x=-1.35;}mergeColored(arm);}
  if(heavy)box(g,0,1.1,.247,.24,.27,.02,'#bba7c3');mergeColored(g,false);this.templates.set(key,g);return g;
 }
 createPerson(x,z,type='normal',citizen=false){
  const key=citizen?'citizen':type,pool=this.personPools.get(key)||[];let g=pool.pop();if(!g)g=this.personTemplate(type,citizen).clone(true);this.personPools.set(key,pool);g.visible=true;g.position.set(x,0,z);g.rotation.set(0,0,0);const scale=type==='heavy'?1.1:1;g.scale.setScalar(scale);this.scene.add(g);
  const p={mesh:g,armL:g.getObjectByName('armL'),armR:g.getObjectByName('armR'),type,citizen,key,active:!citizen,flying:false,hp:type==='heavy'?2:1,vel:new T.Vector3(),spin:new T.Vector3(),age:0,baseX:x,baseZ:z,phase:x+z,chainId:0,rescued:false,smokeAt:Math.random()*.2,scale,spawnAge:1};p.armL.rotation.set(0,0,0);p.armR.rotation.set(citizen?0:-1.35,0,0);this.people.push(p);return p;
 }
 removePerson(p){this.scene.remove(p.mesh);const pool=this.personPools.get(p.key)||[];if(pool.length<28)pool.push(p.mesh);this.personPools.set(p.key,pool);const i=this.people.indexOf(p);if(i>=0)this.people.splice(i,1);}
 clearPeople(){for(const p of [...this.people])this.removePerson(p);for(const pool of [this.smokePool,this.particlePool,this.rings])for(const p of pool)p.life=0;this.updateEffects(0);}
 buildHand(){
  const handSphere=new T.SphereGeometry(1,28,18),handTube=new T.CylinderGeometry(1,1,1,24);
  const handBall=(...args)=>{const m=ball(...args);m.geometry=handSphere;return m;},handCylinder=(...args)=>{const m=cylinder(...args);m.geometry=handTube;return m;};
  this.hand=new T.Group();this.camera.add(this.hand);this.palm=new T.Group();this.hand.add(this.palm);const skin='#daa180',light='#e4b497';
  // Broad muscular palm + forearm, with independently articulated finger joints.
  handBall(this.palm,0,0,0,.265,.29,.105,skin);handBall(this.palm,-.14,-.07,.035,.12,.17,.09,light);handBall(this.palm,.13,.03,.015,.1,.2,.085,skin);
  handCylinder(this.palm,0,-.36,-.015,.15,.38,skin);handBall(this.palm,0,-.63,-.035,.215,.35,.17,skin);for(const points of [[[-.18,.12,.086],[-.04,.065,.11],[.15,.105,.088]],[[-.13,-.16,.096],[-.19,-.04,.116],[-.11,.07,.103]]]){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));this.palm.add(new T.Mesh(new T.TubeGeometry(curve,12,.003,4,false),mat('#bc8c72')));}mergeColored(this.palm);
  this.fingers=[];
  for(let i=0;i<4;i++){const root=new T.Group();root.position.set(-.19+i*.125,.19,0);root.rotation.z=(1.5-i)*.085;this.hand.add(root);const len=[.34,.4,.37,.28][i];const base=new T.Group();root.add(base);handCylinder(base,0,len*.24,0,.056,len*.48,light);handBall(base,0,len*.48,0,.058,.062,.056,light);mergeColored(base);const tip=new T.Group();tip.position.y=len*.48;root.add(tip);handCylinder(tip,0,len*.23,0,.052,len*.44,light);handBall(tip,0,len*.45,0,.052,.06,.052,light);const nail=handBall(tip,0,len*.34,-.049,.034,.055,.006,'#edc5ad');mergeColored(tip);this.fingers.push({root,tip,spread:(1.5-i)*.085});}
  this.thumb=new T.Group();this.thumb.position.set(-.205,-.09,.02);this.thumb.rotation.z=.83;this.hand.add(this.thumb);handBall(this.thumb,0,.12,0,.085,.21,.08,light);mergeColored(this.thumb);
  this.wrist=box(this.hand,0,-.44,0,.35,.14,.26,'#4f9e89');this.wristBand=box(this.hand,0,-.44,.14,.11,.085,.02,'#e6eac9');
  this.hand.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.renderOrder=20;}});this.hand.scale.setScalar(.66);handSphere.dispose();handTube.dispose();
 }
 setSkin(skin){this.wrist.material=mat({mint:'#4f9e89',gold:'#d9a444',coral:'#da715e'}[skin]);this.wristBand.material=mat(skin==='gold'?'#fff1c0':'#e6eac9');}
 poseHand({charge=0,age=-1,power=.48,side=1,time=0,mobile=false}){
  let hx=mobile?.13:.58,hy=mobile?-.43:-.58,hz=-1.03,rz=-.16,ry=-.3,rx=.1,curl=.06;
  if(charge){hx+=charge*.12;hy+=charge*.02;rz-=charge*.3;ry-=charge*.35;curl=charge*.5;}
  if(age>=0){const impact=power>.85?.095:.065,duration=power>.85?.31:.23,t=age/impact;
   if(t<1){const k=t*t;hx+=side*.1*(1-k);hx-=side*.55*k;hy+=.25*k;hz-=.34*k;rz+=side*1.05*k;ry+=side*.7*k;curl=.05;}
   else {const f=Math.min(1,(age-impact)/(duration-impact)),k=(1-f)*(1-f);hx-=side*.55*k;hy+=.25*k;hz-=.34*k;rz+=side*1.05*k;ry+=side*.7*k;rx-=k*.2;curl=.12*(1-k);}
  }
  const scale=(mobile?.49:.69)*(1+(power>.85&&age>=0?.1:0));this.hand.scale.setScalar(scale);this.hand.position.set(hx,hy+Math.sin(time*3)*.005,hz);this.hand.rotation.set(rx,ry,rz);
  for(const f of this.fingers){f.root.rotation.x=curl;f.root.rotation.z=f.spread*(charge?1.35:1);f.tip.rotation.x=curl*1.4;}this.thumb.rotation.x=curl*.7;
 }
 smoke(p,dt){p.smokeAt-=dt;if(p.smokeAt>0)return;p.smokeAt=p.type==='puffer'?.16:.3;const s=this.smokePool.find(s=>s.life<=0);if(!s)return;s.life=s.max=1.5;s.pos.copy(p.mesh.position);s.pos.x+=.22;s.pos.y+=1.55;s.vx=.16+Math.random()*.16;s.vz=.1;}
 clearSmoke(pos,radius=3){for(const s of this.smokePool)if(s.life>0&&s.pos.distanceTo(pos)<radius)s.life=0;}
 burst(pos,color='#d9f2a5',amount=12){let n=0;for(const p of this.particlePool){if(p.life>0)continue;p.life=.45+Math.random()*.5;p.pos.copy(pos);p.vel.set((Math.random()-.5)*7,Math.random()*5+1,(Math.random()-.5)*7);p.color.set(n%3?color:'#fff7df');p.size=.7+Math.random()*1.6;if(++n>=amount)break;}}
 ring(pos,color='#d6f4ac',big=false){const r=this.rings.find(p=>p.life<=0)||this.rings[0];r.life=r.max=big?.7:.32;r.pos.copy(pos);r.big=big;}
 cheerPose(p,time){const phase=time*10+p.phase;if(p.phase%2>1){p.armL.rotation.set(-.2,0,-2.2+Math.sin(phase)*.2);p.armR.rotation.set(-.2,0,2.2-Math.sin(phase)*.2);}else{p.armL.rotation.set(-1.1,0,.65+Math.sin(phase)*.42);p.armR.rotation.set(-1.1,0,-.65-Math.sin(phase)*.42);}p.mesh.position.y=Math.max(0,Math.sin(time*5+p.phase))*.12;p.mesh.rotation.z=Math.sin(phase*.5)*.04;}
 updateEffects(dt){
  const d=this.dummy;
  for(let i=0;i<this.smokePool.length;i++){const s=this.smokePool[i];s.life=Math.max(0,s.life-dt);if(!s.life){this.smokeBatch.setMatrixAt(i,this.zero);continue;}s.pos.y+=dt*.55;s.pos.x+=dt*s.vx;s.pos.z+=dt*s.vz;d.position.copy(s.pos);d.quaternion.copy(this.camera.quaternion);d.scale.setScalar(.3+Math.sin(s.life/s.max*Math.PI)*1.1);d.updateMatrix();this.smokeBatch.setMatrixAt(i,d.matrix);}this.smokeBatch.instanceMatrix.needsUpdate=true;
  for(let i=0;i<this.particlePool.length;i++){const p=this.particlePool[i];p.life=Math.max(0,p.life-dt);if(!p.life){this.particleBatch.setMatrixAt(i,this.zero);continue;}p.vel.y-=dt*9;p.pos.addScaledVector(p.vel,dt);d.position.copy(p.pos);d.rotation.set(p.life*8,p.life*5,0);d.scale.setScalar(p.size*Math.min(1,p.life*4));d.updateMatrix();this.particleBatch.setMatrixAt(i,d.matrix);this.particleBatch.setColorAt(i,p.color);}this.particleBatch.instanceMatrix.needsUpdate=true;if(this.particleBatch.instanceColor)this.particleBatch.instanceColor.needsUpdate=true;
  for(let i=0;i<this.rings.length;i++){const r=this.rings[i];r.life=Math.max(0,r.life-dt);if(!r.life){this.ringBatch.setMatrixAt(i,this.zero);continue;}d.position.set(r.pos.x,.055,r.pos.z);d.rotation.set(-Math.PI/2,0,0);d.scale.setScalar(1+(1-r.life/r.max)*(r.big?28:6));d.updateMatrix();this.ringBatch.setMatrixAt(i,d.matrix);}this.ringBatch.instanceMatrix.needsUpdate=true;
  for(let i=0;i<64;i++){const p=this.people[i];if(!p||!p.mesh.visible){this.shadows.setMatrixAt(i,this.zero);continue;}d.position.set(p.mesh.position.x,.035,p.mesh.position.z);d.rotation.set(-Math.PI/2,0,0);d.scale.setScalar(Math.max(.15,1-p.mesh.position.y*.15)*p.mesh.scale.x);d.updateMatrix();this.shadows.setMatrixAt(i,d.matrix);}this.shadows.instanceMatrix.needsUpdate=true;
 }
 sampleFrame(ms){if(ms>28)this.slowFrames++;this.frames++;if(this.frames>=150){if(this.slowFrames>70&&this.renderer.getPixelRatio()>.85){this.renderer.setPixelRatio(Math.max(.85,this.renderer.getPixelRatio()-.2));this.quality='流畅';}this.frames=0;this.slowFrames=0;}}
 resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);}
 render(){this.renderer.render(this.scene,this.camera);}
}
