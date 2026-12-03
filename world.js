import * as T from './vendor/three.module.js';
export { T };
const materials = new Map();
export function mat(color, roughness=.8) { if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness,metalness:.04})); return materials.get(color); }
const boxGeo=new T.BoxGeometry(1,1,1), ballGeo=new T.SphereGeometry(1,12,8), cylGeo=new T.CylinderGeometry(1,1,1,12);
export function box(parent,x,y,z,sx,sy,sz,color){const m=new T.Mesh(boxGeo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
export function ball(parent,x,y,z,sx,sy,sz,color){const m=new T.Mesh(ballGeo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;}
function cylinder(parent,x,y,z,r,h,color){const m=new T.Mesh(cylGeo,mat(color));m.position.set(x,y,z);m.scale.set(r,h,r);m.castShadow=true;parent.add(m);return m;}
function mergeStatic(root,recursive=true){
  root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),groups=new Map(),sources=[];
  const collect=m=>{if(!m.isMesh||Array.isArray(m.material))return;sources.push(m);const key=m.material.uuid;if(!groups.has(key))groups.set(key,{material:m.material,geos:[],shadow:false,receive:false});const b=groups.get(key),geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));b.geos.push(geo);b.shadow||=m.castShadow;b.receive||=m.receiveShadow;};
  if(recursive)root.traverse(collect);else root.children.forEach(collect);
  for(const m of sources)m.parent.remove(m);
  for(const b of groups.values()){
    const geom=new T.BufferGeometry();for(const name of ['position','normal','uv']){const size=name==='uv'?2:3;const count=b.geos.reduce((n,g)=>n+(g.attributes[name]?.array.length||0),0);if(!count)continue;const a=new Float32Array(count);let offset=0;for(const g of b.geos){if(g.attributes[name]){a.set(g.attributes[name].array,offset);offset+=g.attributes[name].array.length;}}geom.setAttribute(name,new T.BufferAttribute(a,size));}
    for(const geo of b.geos)geo.dispose();geom.computeBoundingSphere();const mesh=new T.Mesh(geom,b.material);mesh.castShadow=b.shadow;mesh.receiveShadow=b.receive;mesh.userData.ownedGeometry=true;root.add(mesh);
  }
}
export class World {
  constructor(container) {
    this.scene=new T.Scene(); this.scene.background=new T.Color('#d9e8dc');this.scene.fog=new T.Fog('#d9e8dc',32,85);
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.setSize(innerWidth,innerHeight);
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.18;
    container.append(this.renderer.domElement);this.camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.08,130);
    this.scene.add(new T.HemisphereLight('#e9fff3','#7d8f6f',2.35));
    const sun=new T.DirectionalLight('#fff3d4',3.3);sun.position.set(-12,21,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-25;sun.shadow.camera.right=25;sun.shadow.camera.top=25;sun.shadow.camera.bottom=-25;sun.shadow.camera.far=65;sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;this.scene.add(sun);
    this.stage=new T.Group();this.scene.add(this.stage);this.buildStation();
    this.roof=new T.Group();this.scene.add(this.roof);this.stage.updateMatrixWorld(true);
    const upper=[];this.stage.traverse(m=>{if(m.isMesh&&m.getWorldPosition(new T.Vector3()).y>6.3)upper.push(m);});for(const m of upper)this.roof.attach(m);
    mergeStatic(this.stage);mergeStatic(this.roof);
    this.scene.add(this.camera);this.buildHand();this.particles=[];this.rings=[];this.people=[];
    this.smokeGeometry=new T.IcosahedronGeometry(1,1);this.shardGeo=new T.BoxGeometry(.08,.08,.08);
    this.smokeMaterial=new T.MeshStandardMaterial({color:'#a7b0ad',transparent:true,opacity:.25,depthWrite:false,roughness:1});
    this.smokePool=[];
    for(let i=0;i<130;i++){const m=new T.Mesh(this.smokeGeometry,this.smokeMaterial);m.visible=false;this.scene.add(m);this.smokePool.push({mesh:m,life:0,max:1});}
    this.shadowMat=new T.MeshBasicMaterial({color:'#294238',transparent:true,opacity:.11,depthWrite:false});
    this.shadowGeo=new T.CircleGeometry(.52,24);
    this.targetRing=new T.Mesh(new T.RingGeometry(.63,.69,48),new T.MeshBasicMaterial({color:'#effeb5',side:T.DoubleSide,transparent:true,opacity:.9}));this.targetRing.rotation.x=-Math.PI/2;this.targetRing.visible=false;this.scene.add(this.targetRing);
    this.aimArrow=new T.ArrowHelper(new T.Vector3(0,0,-1),new T.Vector3(),2,0xe4f59b,.5,.32);this.aimArrow.visible=false;this.scene.add(this.aimArrow);
    this.resize();
  }
  sign(text,sub,w,h,x,y,z,bg='#18433e',fg='#e7f4dd',fontSize=70){
    const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.font=`700 ${fontSize}px "PingFang SC",sans-serif`;ctx.fillText(text,512,c.height*(sub?.40:.5));if(sub){ctx.font=`400 ${fontSize*.29}px sans-serif`;ctx.fillText(sub,512,c.height*.75);}
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.position.set(x,y,z);this.stage.add(m);return m;
  }
  buildStation(){
    const g=this.stage;
    box(g,0,-.16,-4,38,.3,49,'#d9ded0');
    for(let x=-18;x<=18;x+=3)box(g,x,.002,-4,.018,.008,48,'#aabdb3');
    for(let z=-27;z<=20;z+=3)box(g,0,.005,z,37,.008,.018,'#afbeb2');
    // Tactile paving and its deliberately oversized station markings.
    box(g,-7.5,.015,-4,.32,.025,46,'#e5b64f');box(g,7.5,.015,-4,.32,.025,46,'#e5b64f');
    for(let z=-24;z<17;z+=.44){box(g,-7.5,.031,z,.24,.01,.055,'#f2ce71');box(g,7.5,.031,z,.24,.01,.055,'#f2ce71');}
    box(g,0,.02,-21,15,.02,.32,'#e5b64f');
    // Glass facade: train and landscape remain visible through open bays.
    box(g,0,4,-27.5,38,8,.45,'#e3e8da');
    box(g,-18.8,3,-4,.5,6,48,'#ceddd3');
    for(let z=-24;z<=18;z+=7){
      box(g,17.5,3.4,z,.3,6.8,.3,'#e9eee0');box(g,-14,3.4,z,.48,6.8,.48,'#d5dfcf');
      box(g,0,7,z,36,.38,.42,'#edf0e0');
      box(g,17.5,6.6,z+3.5,.23,.25,7,'#c5d5c8');
    }
    for(let x=-16;x<=17;x+=3.6)box(g,x,7.25,-5,.12,.18,43,'#dde6d5');
    box(g,17.6,.8,-4,.2,1.6,48,'#bbcec6');
    // Streamlined high-speed train outside the windows.
    const train=new T.Group();g.add(train);train.position.set(21,0,-4);
    box(train,0,1.55,0,3,2.7,40,'#f5f5e7');box(train,-1.51,1.0,0,.02,.24,40,'#448879');
    for(let z=-18;z<19;z+=2.8){box(train,-1.53,2.05,z,.04,.85,1.85,'#32575a');box(train,-1.56,2.4,z,.015,.04,1.7,'#799b99');}
    for(let z=-18;z<19;z+=8){box(train,-1.55,1.7,z,.03,2.15,.65,'#cadad1');box(train,-1.58,1.7,z,.02,2.02,.035,'#819a92');}
    // Distant mint skyline.
    for(let i=0;i<12;i++)box(g,31+i%3*5,2+i%5,-28+i*4,3,4+i%5*1.4,2,'#adc9bd');
    for(const x of [-10.6,10.6])for(const z of [-17,-8,1,10])this.bench(x,z,x<0?1:-1);
    for(const x of [-15.6,15.8])for(const z of [-19,-5,10])this.plant(x,z);
    // Big rear gate and hanging information boards.
    box(g,0,2.3,-26.9,15,4.6,.2,'#c6d8c9');
    for(let x=-6;x<=6;x+=2){box(g,x,1,-24.3,.8,2,1.4,'#c5d3c8');box(g,x,2.03,-24.3,.7,.07,1.25,'#31594f');box(g,x+.45,1.1,-24.3,.04,.6,.65,'#7fcdb1');}
    this.sign('清 风 东 站','QINGFENG EAST RAILWAY STATION',11,2.15,0,5.45,-27.1,'#21554a','#e7f3da',88);
    this.sign('候车厅  A','WAITING HALL   /   HAVE A PLEASANT JOURNEY',7,1.15,-4,4.6,-11,'#193f3c','#edf4d5',84);
    this.sign('03 — 06','检票口   /   DEPARTURES',4,1.15,6.8,4.6,-11,'#c6e39c','#21483c',105);
    for(const x of [-7.3,-.7,4.9,8.7])box(g,x,5.8,-11,.045,1.3,.045,'#4e6d5c');
    this.sign('全站禁止吸烟','NO SMOKING  ·  FRESH AIR FOR EVERYONE',4.5,1.15,-11.6,3.2,-26.7,'#f2ebd4','#a75542',74);
    this.sign('清风行动','让每个赶路的人，畅快呼吸。',4.4,2.6,11.5,3,-26.7,'#8cbba2','#eff8dc',95);
    this.sign('下一站，好空气。','NEXT STOP, A BREATH OF FRESH AIR.',5,1.3,-18.4,2.9,-6,'#416a59','#e7f2cf',70).rotation.y=Math.PI/2;
    // Departure display with a textured timetable.
    const c=document.createElement('canvas');c.width=1024;c.height=640;const cx=c.getContext('2d');cx.fillStyle='#173d37';cx.fillRect(0,0,1024,640);cx.fillStyle='#d6ebae';cx.font='bold 66px sans-serif';cx.fillText('列车时刻 / DEPARTURES',50,92);cx.font='33px sans-serif';['G060   清风东 — 晴川   12:30   正在检票','G088   清风东 — 云屿   12:45   候车中','G126   清风东 — 森野   13:00   候车中','G208   清风东 — 远山   13:15   候车中'].forEach((s,i)=>{cx.fillStyle=i===0?'#daf3a8':'#a9c7ac';cx.fillText(s,50,210+i*100);cx.fillStyle='#34564a';cx.fillRect(50,238+i*100,924,2);});
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const board=new T.Mesh(new T.PlaneGeometry(5.2,3.25),new T.MeshBasicMaterial({map:tex}));board.position.set(-10,3.2,-21);g.add(board);box(g,-10,3.2,-21.15,5.4,3.45,.25,'#37574a');box(g,-10,1.2,-21.15,.25,2,.25,'#546f5c');
  }
  bench(x,z,dir){
    const g=new T.Group();g.position.set(x,0,z);this.stage.add(g);
    for(let i=0;i<4;i++){
      const px=(i-1.5)*.94;
      box(g,px,.65,0,.84,.17,.8,'#77a895');box(g,px,1.17,-.36,.84,.94,.13,'#85b59f');
      box(g,px-.41,.89,.02,.045,.38,.73,'#c2cdbb');box(g,px+.41,.89,.02,.045,.38,.73,'#c2cdbb');
    }
    for(const px of [-1.4,1.4]){box(g,px,.3,0,.12,.65,.6,'#667f70');}
    box(g,0,.45,0,3.9,.12,.12,'#a1b3a1');
    // Small luggage adds human scale without cluttering the central play lane.
    const bag=box(g,2.2,.38,.15,.46,.7,.35,dir===1?'#dfaa69':'#c8d19b');bag.rotation.y=.15;box(g,2.2,.91,.1,.24,.4,.035,'#5e7668');
  }
  plant(x,z){const g=new T.Group();g.position.set(x,0,z);this.stage.add(g);cylinder(g,0,.35,0,.48,.7,'#eceddc');cylinder(g,0,1.05,0,.045,1.3,'#8b9b69');for(let i=0;i<7;i++){const a=i*2.4;const leaf=ball(g,Math.cos(a)*.3,1.1+i*.1,Math.sin(a)*.3,.18,.48,.12,i%2?'#679777':'#8cb18b');leaf.rotation.z=Math.cos(a)*.7;leaf.rotation.x=Math.sin(a)*.6;}}
  createPerson(x,z,type='normal',citizen=false){
    const g=new T.Group();g.position.set(x,0,z);const heavy=type==='heavy';const shirt=citizen?'#b5c788':heavy?'#675b76':type==='runner'?'#d5a64b':type==='puffer'?'#7195a7':'#db8366';
    const skin='#d8af8c';
    box(g,-.17,.38,0,.22,.74,.27,'#435b57');box(g,.17,.38,0,.22,.74,.27,'#435b57');
    box(g,-.17,.07,.09,.27,.14,.41,'#f0e8d4');box(g,.17,.07,.09,.27,.14,.41,'#f0e8d4');
    const torso=box(g,0,1.03,0,heavy?.85:.65,.7,.4,shirt);
    const head=ball(g,0,1.66,0,.25,.29,.25,skin);
    // Faceless stylized figures, no player face or portrait anywhere.
    const cap=ball(g,0,1.84,-.025,.265,.16,.26,heavy?'#4a3d55':citizen?'#799363':'#355a4e');
    box(g,0,1.8,.21,.45,.045,.24,heavy?'#4a3d55':citizen?'#799363':'#355a4e');
    const armL=new T.Group();armL.position.set(-.39,1.31,0);g.add(armL);box(armL,0,-.2,0,.19,.43,.22,shirt);ball(armL,0,-.46,0,.1,.12,.1,skin);
    const armR=new T.Group();armR.position.set(.39,1.31,0);g.add(armR);box(armR,0,-.19,0,.19,.4,.22,shirt);ball(armR,0,-.43,0,.1,.12,.1,skin);
    if(!citizen){armR.rotation.x=-1.3;box(armR,0,-.45,.12,.055,.055,.29,'#f4e9c8');box(armR,0,-.45,.28,.056,.056,.045,'#f1844c');}
    else {box(g,.37,.8,.04,.28,.32,.18,'#e7d2a1');}
    if(heavy){box(g,0,1.06,.216,.18,.35,.02,'#c1b0c5');g.scale.setScalar(1.13);}
    this.scene.add(g);mergeStatic(armL);mergeStatic(armR);mergeStatic(g,false);
    const shadow=new T.Mesh(this.shadowGeo,this.shadowMat);shadow.rotation.x=-Math.PI/2;shadow.position.set(x,.04,z);this.scene.add(shadow);
    const p={mesh:g,shadow,armL,armR,head,type,citizen,active:!citizen,flying:false,hp:heavy?2:1,vel:new T.Vector3(),spin:new T.Vector3(),age:0,baseX:x,baseZ:z,phase:x*2+z,chain:0,chainId:0,rescued:false,smokeAt:0};this.people.push(p);return p;
  }
  removePerson(p){this.scene.remove(p.mesh,p.shadow);p.mesh.traverse(m=>{if(m.userData.ownedGeometry)m.geometry.dispose();});const i=this.people.indexOf(p);if(i>=0)this.people.splice(i,1);}
  clearPeople(){for(const p of [...this.people])this.removePerson(p);for(const s of this.smokePool){s.life=0;s.mesh.visible=false;}for(const r of this.rings){this.scene.remove(r.mesh);r.mesh.geometry.dispose();r.mesh.material.dispose();}this.rings=[];for(const p of this.particles)this.scene.remove(p.mesh);this.particles=[];}
  buildHand(){
    this.hand=new T.Group();this.camera.add(this.hand);
    // A real modeled palm, four tapered fingers and a thumb; camera-mounted.
    const skin='#e5b48e';
    const palm=ball(this.hand,0,0,0,.25,.3,.095,skin);
    box(this.hand,0,-.38,0,.32,.42,.15,skin);
    for(let i=0;i<4;i++){
      const x=-.18+i*.12,h=[.33,.43,.46,.35][i];
      const finger=new T.Group();finger.position.set(x,.2,0);finger.rotation.z=(1.5-i)*.075;this.hand.add(finger);
      box(finger,0,h*.45,0,.102,h,.105,skin);ball(finger,0,h*.94,0,.051,.06,.053,skin);
      box(finger,0,h*.8,.054,.064,.095,.008,'#f0c7a3');
      box(finger,0,h*.35,.054,.064,.009,.005,'#ce9b79');
    }
    const thumb=new T.Group();thumb.position.set(-.19,-.08,.015);thumb.rotation.z=.85;this.hand.add(thumb);box(thumb,0,.12,0,.14,.28,.14,skin);ball(thumb,0,.28,0,.072,.09,.07,skin);
    this.wrist=box(this.hand,0,-.43,0,.36,.18,.2,'#79b69e');
    this.wristBand=box(this.hand,0,-.43,.108,.12,.12,.02,'#e9f0cd');
    box(this.hand,0,-.74,-.02,.39,.46,.24,'#315e51');
    this.hand.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;o.renderOrder=20;o.material=o.material.clone();}});
    this.hand.position.set(.67,-.64,-1.05);this.hand.rotation.set(-.06,-.4,-.16);this.hand.scale.setScalar(.7);
  }
  setSkin(skin){this.wrist.material.color.set({mint:'#79b69e',gold:'#efb940',coral:'#df7c67'}[skin]);this.wristBand.material.color.set(skin==='gold'?'#fff0b7':'#e9f0cd');}
  smoke(p,dt){p.smokeAt-=dt;if(p.smokeAt>0)return;p.smokeAt=p.type==='puffer'?.1:.21;const slot=this.smokePool.find(s=>s.life<=0);if(!slot)return;const pos=p.mesh.position;slot.life=1.8;slot.max=1.8;slot.mesh.visible=true;slot.mesh.position.set(pos.x+.22,pos.y+1.48,pos.z+.4);slot.mesh.scale.setScalar(.15);slot.vx=(Math.random()-.5)*.5;slot.vz=(Math.random()-.5)*.5;}
  burst(pos,color='#d9f2a5',amount=15){for(let i=0;i<amount;i++){if(this.particles.length>180)break;const mesh=new T.Mesh(this.shardGeo,mat(i%3?color:'#f8f5d5'));mesh.position.copy(pos);mesh.scale.setScalar(.8+Math.random()*1.4);this.scene.add(mesh);this.particles.push({mesh,life:.6+Math.random()*.6,vel:new T.Vector3((Math.random()-.5)*7,Math.random()*5+1,(Math.random()-.5)*7)});}}
  ring(pos,color='#e8f7bd',big=false){const mesh=new T.Mesh(new T.RingGeometry(.5,.54,48),new T.MeshBasicMaterial({color,transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.position.set(pos.x,.08,pos.z);this.scene.add(mesh);this.rings.push({mesh,life:big?1.1:.5,max:big?1.1:.5,big});}
  updateEffects(dt){
    for(const s of this.smokePool){if(s.life<=0)continue;s.life-=dt;s.mesh.visible=s.life>0;s.mesh.position.y+=dt*.6;s.mesh.position.x+=s.vx*dt;s.mesh.position.z+=s.vz*dt;const v=(s.max-s.life)/s.max;s.mesh.scale.setScalar(.12+Math.sin(v*Math.PI)*.48);s.mesh.rotation.y+=dt*.4;}
    for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.life-=dt;p.vel.y-=dt*9;p.mesh.position.addScaledVector(p.vel,dt);p.mesh.rotation.x+=dt*8;p.mesh.rotation.z+=dt*6;p.mesh.scale.multiplyScalar(Math.pow(.7,dt));if(p.life<=0){this.scene.remove(p.mesh);this.particles.splice(i,1);}}
    for(let i=this.rings.length-1;i>=0;i--){const r=this.rings[i];r.life-=dt;const t=1-r.life/r.max;r.mesh.scale.setScalar(1+t*(r.big?32:7));r.mesh.material.opacity=Math.max(0,1-t);if(r.life<=0){this.scene.remove(r.mesh);r.mesh.geometry.dispose();r.mesh.material.dispose();this.rings.splice(i,1);}}
  }
  resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);}
  render(){this.renderer.render(this.scene,this.camera);}
}
