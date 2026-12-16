import * as T from './vendor/three.r170.min.js';
export { T };
import {Actor} from './actors.js?v=17.1.0';
import {TUNING,LEVEL} from './pace-config.js?v=17.0.0';
const mats=new Map(),boxGeo=new T.BoxGeometry(1,1,1),ballGeo=new T.SphereGeometry(1,16,10),cylGeo=new T.CylinderGeometry(1,1,1,12);
const coloredMaterial=new T.MeshLambertMaterial({vertexColors:true});
export function mat(color){if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}));return mats.get(color);}
export function box(parent,x,y,z,sx,sy,sz,color){const m=new T.Mesh(boxGeo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
export function ball(parent,x,y,z,sx,sy,sz,color){const m=new T.Mesh(ballGeo,mat(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function cylinder(parent,x,y,z,r,h,color){const m=new T.Mesh(cylGeo,mat(color));m.position.set(x,y,z);m.scale.set(r,h,r);parent.add(m);return m;}
// Bake transform + color into a single shared-material draw, rather than one per limb/color.
export function mergeColored(root,recursive=true){
 root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),parts=[],sources=[];
 const collect=m=>{if(!m.isMesh||m.material.map)return;const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));parts.push({g,c:m.material.color});sources.push(m);};
 if(recursive)root.traverse(collect);else root.children.forEach(collect);if(!parts.length)return;
 let count=parts.reduce((n,p)=>n+p.g.attributes.position.count,0),pos=new Float32Array(count*3),norm=new Float32Array(count*3),colors=new Float32Array(count*3),offset=0;
 for(const {g,c} of parts){pos.set(g.attributes.position.array,offset);norm.set(g.attributes.normal.array,offset);for(let i=0;i<g.attributes.position.count;i++){colors[offset+i*3]=c.r;colors[offset+i*3+1]=c.g;colors[offset+i*3+2]=c.b;}offset+=g.attributes.position.array.length;g.dispose();}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(norm,3));geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.computeBoundingSphere();for(const m of sources)m.parent.remove(m);const mesh=new T.Mesh(geo,coloredMaterial);root.add(mesh);return mesh;
}
function radialTexture(){const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');for(const [cx,cy,r]of [[31,52,24],[55,50,27],[43,29,24],[65,30,18]]){const g=x.createRadialGradient(cx-4,cy-5,2,cx,cy,r);g.addColorStop(0,'rgba(221,228,234,.95)');g.addColorStop(.55,'rgba(184,197,208,.82)');g.addColorStop(.83,'rgba(137,155,170,.46)');g.addColorStop(1,'rgba(137,155,170,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fill();}const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;}

function binLabels(){
 const canvas=document.createElement('canvas');canvas.width=192;canvas.height=54;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#285f85';ctx.fillRect(3,3,87,48);
 ctx.fillStyle='#475965';ctx.fillRect(102,3,87,48);
 ctx.strokeStyle='#f7fbf9';ctx.fillStyle='#f7fbf9';ctx.lineWidth=3;
 for(let i=0;i<3;i++){
  ctx.save();ctx.translate(47,27);ctx.rotate(i*Math.PI*2/3);
  ctx.beginPath();ctx.moveTo(-9,-8);ctx.lineTo(8,-8);ctx.stroke();
  ctx.beginPath();ctx.moveTo(11,-8);ctx.lineTo(3,-13);ctx.lineTo(3,-3);ctx.fill();
  ctx.restore();
 }
 ctx.beginPath();ctx.moveTo(139,17);ctx.lineTo(153,17);ctx.moveTo(142,13);ctx.lineTo(150,13);
 ctx.moveTo(141,20);ctx.lineTo(143,38);ctx.lineTo(150,38);ctx.lineTo(152,20);ctx.stroke();
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 return new T.MeshBasicMaterial({map});
}

export class World{
 constructor(container){
  this.scene=new T.Scene();this.scene.background=new T.Color('#aebfcb');this.scene.fog=new T.Fog('#acbdc9',43,100);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.3:1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.0;container.append(this.renderer.domElement);
  this.camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.1,100);this.scene.add(new T.HemisphereLight('#eaf1f5','#485f72',1.5));const sun=new T.DirectionalLight('#fff3db',1.85);sun.position.set(-8,18,10);this.scene.add(sun);
  this.stage=new T.Group();this.roof=new T.Group();this.scene.add(this.stage,this.roof);this.buildStation();this.widenPlatform();this.addWaitingBenches();this.actors=[];this.props=[];
  this.bins=[];this.seatIslands=new Map();
  this.hero=new Actor('hero');this.hero.root.rotation.y=Math.PI;this.scene.add(this.hero.root);
  this.dummy=new T.Object3D();this.zero=new T.Matrix4().makeScale(0,0,0);
  this.smokePool=Array.from({length:TUNING.limits.smoke},()=>({life:0,id:'',pos:new T.Vector3(),velocity:new T.Vector3()}));
  this.smokeBatch=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:radialTexture(),transparent:true,opacity:.92,depthWrite:false}),TUNING.limits.smoke);this.smokeBatch.frustumCulled=false;this.smokeBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.smokeBatch);
  this.shadows=new T.InstancedMesh(new T.CircleGeometry(.40,16),new T.MeshBasicMaterial({color:'#243a4a',transparent:true,opacity:.28,depthWrite:false}),48);this.shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);this.shadows.frustumCulled=false;this.scene.add(this.shadows);
  const arc=new T.RingGeometry(.20,.29,18,1,-1.05,2.1);
  this.impacts=Array.from({length:4},()=>{
   const mesh=new T.Mesh(arc,new T.MeshBasicMaterial({color:'#fff0ba',transparent:true,opacity:0,
    depthWrite:false,depthTest:false,side:T.DoubleSide}));
   mesh.visible=false;
   mesh.renderOrder=1;
   this.scene.add(mesh);
   return {mesh,life:0,side:1};
  });
  this.cameraKick=0;
  this.actorFrustum=new T.Frustum();
  this.viewProjection=new T.Matrix4();
  this.actorBounds=new T.Sphere(new T.Vector3(),2.28);
  this.frames=0;
  this.slowFrames=0;
  this.updateEffects(0);

 }
 sign(parent,text,sub,w,h,x,y,z,bg='#173f3c',fg='#f2f6dc',size=72){
  const c=document.createElement('canvas');c.width=768;c.height=Math.round(768*h/w);const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${size}px "PingFang SC",sans-serif`;ctx.fillText(text,384,c.height*(sub?.4:.5));if(sub){ctx.font=`400 ${size*.27}px sans-serif`;ctx.fillText(sub,384,c.height*.77);}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.position.set(x,y,z);parent.add(m);m.userData.overhead=y>3;return m;
 }
 buildStation(){
  // One visual family: silver CRH-like cars, pale steel canopy, dark displays,
  // indigo platform numbers and blue carriage ground markers (reference notes in research/).
  const segment=new T.Group(),canopy=new T.Group();
  box(segment,0,-.31,-12,11.2,.62,24,'#9ca8b1');box(segment,0,.005,-12,11.1,.02,24,'#b4bec6');
  box(segment,0,.018,-12,8.4,.009,24,'#a4b0b9');
  for(const x of [-5.05,5.05]){box(segment,x,.03,-12,.10,.018,24,'#e7b64c');box(segment,x+(x>0?.35:-.35),.03,-12,.085,.017,24,'#e3e6e3');const tactile=x+(x>0?-.45:.45);box(segment,tactile,.027,-12,.32,.025,24,'#d5af58');for(let z=-.15;z>-24;z-=.36)for(const dx of [-.09,0,.09])box(segment,tactile+dx,.046,z,.035,.012,.23,'#ebcb72');}
  for(let x=-5.4;x<=5.4;x+=1.2)box(segment,x,.025,-12,.015,.008,24,'#8f9ea7');for(let z=0;z>-24;z-=1.2)box(segment,0,.025,z,11.1,.008,.014,'#91a0a9');
  for(const x of [-7.35,7.35]){box(segment,x,-1.4,-12,3.35,.22,24,'#52616c');for(let z=0;z>-24;z-=.72)box(segment,x,-1.22,z,2.6,.15,.18,'#7d8589');for(const rail of [-.72,.72])box(segment,x+rail,-1.1,-12,.13,.14,24,'#b6c0c7');}
  const fixedTrain=new T.Group();
  // A 24 m visual bay compresses event distances without changing the carriage proportions.
  box(fixedTrain,7.35,1.15,-12,3.2,3.35,23.5,'#e0e4e7');box(fixedTrain,7.35,2.80,-12,2.95,.24,23.3,'#c7d0d6');
  box(fixedTrain,5.738,1.8,-12,.025,.89,23.3,'#293c4b');box(fixedTrain,5.718,.74,-12,.023,.11,23.3,'#2c527a');box(fixedTrain,5.714,.6,-12,.02,.035,23.3,'#8a9ca9');
  for(let z=-1.7;z>-23.5;z-=2.65){box(fixedTrain,5.71,1.82,z,.018,.69,1.72,'#345565');box(fixedTrain,5.695,2.09,z,.012,.045,1.65,'#7996a5');box(fixedTrain,5.69,1.8,z+.76,.012,.65,.035,'#233844');}
  for(const z of [-3,-21]){box(fixedTrain,5.70,1.18,z,.055,2.27,1.10,'#b6c3cb');box(fixedTrain,5.66,1.18,z,.022,2.15,.98,'#dce2e5');box(fixedTrain,5.64,1.72,z,.018,.74,.68,'#304451');box(fixedTrain,5.62,1.17,z,.018,2.14,.022,'#61737e');box(fixedTrain,5.56,.10,z,.32,.13,1.10,'#7e909b');}
  box(fixedTrain,7.35,1.0,-23.89,2.5,2.45,.28,'#3a4854');for(let z=-23.73;z>-24;z-=.06)box(fixedTrain,5.94,1.04,z,.18,2.45,.024,'#6c7780');
  box(segment,-12,-.12,-12,4,.25,24,'#a6b2ba');
  const support=new T.Group();
  box(support,0,3.13,0,.34,6.26,.34,'#d0d8dd');
  box(support,0,.15,0,.55,.3,.61,'#909fa9');
  mergeColored(support);
  this.supports=[];
  for(const z of [-2,-14]){
   const shade=box(segment,0,.031,z+1,8.35,.01,.40,'#8395a2');shade.rotation.y=-.18;
   box(canopy,0,6.26,z,12.0,.16,.18,'#8e9da8');
   for(const side of [-1,1]){box(canopy,side*4.6,6.78,z-3,3.0,.13,6.1,'#d1d8dd');const brace=box(canopy,side*2.4,6.56,z,5.1,.10,.12,'#a6b4be');brace.rotation.z=side*.13;}
   box(canopy,0,6.9,z-3,3.2,.08,6.1,'#c0ced8');for(const x of [-4.3,-1.7,1.7,4.3])box(canopy,x,6.48,z-3,.065,.10,6.1,'#899ba9');
  }
  mergeColored(segment);mergeColored(canopy);
  // Trials supply their own moving doors. Keep a single shared mesh for the regular carriage.
  const carriage=mergeColored(fixedTrain);
  carriage.name='fixed-carriage';
  segment.add(carriage);
  this.stationTail=[];
  for(let i=-1;i<17;i++){
   const s=segment.clone(true);s.position.z=-i*24;this.stage.add(s);
   const r=canopy.clone(true);r.position.z=-i*24;this.roof.add(r);
   if(i===16)this.stationTemplate={segment:s,canopy:r,posts:[]};
   for(const z of [-2,-14]){
    const post=support.clone(true);
    post.position.set(-6.075,0,s.position.z+z);
    this.stage.add(post);this.supports.push(post);
    if(i===16)this.stationTemplate.posts.push(post);
   }
  }
  for(let i=0;i<15;i++){
   const z=-i*24-3;
   const mark=this.sign(this.stage,String(8+i%3)+' 车','蓝色地标',.72,.58,4.05,.054,z,'#34659a','#f3f5f3',150);mark.rotation.x=-Math.PI/2;
   this.sign(this.stage,String(8+i%3), '车厢',.38,.43,5.59,2.50,z,'#365474','#f1f3ed',150).rotation.y=-Math.PI/2;
  }
  const signs=new T.Group();
  this.sign(signs,'清风东站','QINGFENG EAST',3.9,.8,-1.3,5.05,-12,'#31565a','#f3f5f4',83);
  this.sign(signs,'3','站台',.80,.88,1.2,5.05,-12,'#525eaa','#f4f5f5',180);
  this.sign(signs,'G060   清风东 — 晴川','08车     请按蓝色地标候车',4.2,.75,-.9,5.0,-31,'#25343f','#d5e6c6',67);
  for(let i=0;i<8;i++){const s=signs.clone(true);s.position.z=-i*48;this.stage.add(s);}
  const boost=new T.Group();
  boost.position.z=TUNING.startZ-LEVEL.finaleStart;
  box(boost,0,.052,0,8.24,.017,.082,'#38a6aa');
  for(const x of [-3,-1.5,0,1.5,3]){
   for(const side of [-1,1]){
    const arrow=box(boost,x+side*.24,.061,.34,.139,.015,.68,'#51c8bd');
    arrow.rotation.y=side*.72;
   }
  }
  this.boostMarker=mergeColored(boost);
  this.boostMarker.material=new T.MeshBasicMaterial({vertexColors:true,color:'#edf8f6'});
  this.stage.add(boost);
  this.finishSign=this.sign(this.stage,'清风东站','QINGFENG EAST',4.5,.9,0,5.1,-155,'#31565a','#f0f4f2',78);
  this.lookBackSign=this.sign(this.stage,'清风东站','QINGFENG EAST',4.1,.82,0,3.7,-155,'#31565a','#f0f4f2',82);
  this.lookBackSign.rotation.y=Math.PI;
  this.lookBackSign.material.side=T.FrontSide;
  const scenery=new T.Group();for(let i=0;i<18;i++){ball(scenery,-17-(i%3)*3,1.6+(i%4)*.5,-i*12,3,2.8,4,'#819b9c');}mergeColored(scenery);this.stage.add(scenery);
 }
 setTrainVisible(visible){
  for(const bay of this.stage.children){
   const train=bay.children.find(child=>child.name==='fixed-carriage');
   if(train)train.visible=visible;
  }
 }
 widenPlatform(){const cache=new Map(),wide=x=>Math.abs(x)<=5.6?x*1.5:x+Math.sign(x)*2.8;for(const root of [this.stage,this.roof])root.traverse(m=>{if(!m.isMesh)return;if(m.geometry.attributes.color){if(!cache.has(m.geometry)){const g=m.geometry.clone(),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,wide(p.getX(i)));p.needsUpdate=true;g.computeBoundingSphere();cache.set(m.geometry,g);}m.geometry=cache.get(m.geometry);}else m.position.x=wide(m.position.x);});}
 streamStation(z){
  const first=Math.max(17,Math.floor(-z/24)-1);
  const template=this.stationTemplate;
  if(!this.streamBays)this.streamBays=Array.from({length:6},()=>{
   const segment=template.segment.clone(true),roof=template.canopy.clone(true);
   const posts=template.posts.map(post=>post.clone(true));
   this.stage.add(segment,...posts);this.roof.add(roof);
   return {segment,roof,posts};
  });
  this.streamBays.forEach(({segment,roof,posts},i)=>{
   const offset=-(first+i-16)*24;
   segment.position.z=template.segment.position.z+offset;
   roof.position.z=template.canopy.position.z+offset;
   posts.forEach((post,n)=>{post.position.z=template.posts[n].position.z+offset;});
  });
 }
 extendStation(exitZ){
  const last=Math.max(16,Math.ceil((-exitZ+23)/24)-1);
  const template=this.stationTemplate;
  for(let i=17;i<=last;i++){
   const n=i-17;
   if(this.stationTail[n])continue;
   const segment=template.segment.clone(true),roof=template.canopy.clone(true);
   const offset=-(i-16)*24;
   segment.position.z+=offset;roof.position.z+=offset;
   const posts=template.posts.map(post=>{
    const clone=post.clone(true);clone.position.z+=offset;this.supports.push(clone);
    return clone;
   });
   this.stationTail[n]={segment,roof,posts};
   this.stage.add(segment,...posts);this.roof.add(roof);
  }
 }
 setEndingBay(exitZ){
  // A long-span canopy gives the finishing bay a clear floor for the glass.
  for(const post of this.supports){
   const distance=post.position.z-exitZ;
   post.position.x=distance>=-6&&distance<=21?-7.96:-6.075;
  }
 }

 buildBin(){
  const bin=new T.Group();
  const steel=new T.MeshStandardMaterial({color:'#aab9c2',metalness:.43,roughness:.36});
  const lip=new T.MeshStandardMaterial({color:'#d4dce0',metalness:.34,roughness:.30});
  const dark=new T.MeshStandardMaterial({color:'#263740',roughness:.71});
  function outline(width,height,round){
   const l=-width*.5,r=width*.5,b=-height*.5,t=height*.5,shape=new T.Shape();
   shape.moveTo(l+round,b);shape.lineTo(r-round,b);shape.quadraticCurveTo(r,b,r,b+round);
   shape.lineTo(r,t-round);shape.quadraticCurveTo(r,t,r-round,t);shape.lineTo(l+round,t);
   shape.quadraticCurveTo(l,t,l,t-round);shape.lineTo(l,b+round);shape.quadraticCurveTo(l,b,l+round,b);
   return shape;
  }
  function panel(width,height,depth,y,material){
   const geometry=new T.ExtrudeGeometry(outline(width,height,.026),{
    depth,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:2,curveSegments:4,steps:1,
   });
   geometry.translate(0,y,-depth*.5);
   bin.add(new T.Mesh(geometry,material));
  }
  panel(.65,.085,.51,.087,dark);
  panel(.70,.83,.56,.505,steel);
  panel(.735,.10,.597,.943,lip);
  // Recesses have a separate dark inner face and a lighter sill.
  const portTrim=new T.Group();
  for(const side of [-1,1]){
   for(const x of [-.174,.174]){
    box(portTrim,x,.786,side*.296,.281,.18,.027,'#435760');
    box(portTrim,x,.801,side*.314,.237,.112,.013,'#172831');
    box(portTrim,x,.738,side*.317,.244,.024,.024,'#b5c4c9');
   }
   box(portTrim,0,.431,side*.284,.013,.53,.018,'#5c707c');
  }
  mergeColored(portTrim);bin.add(portTrim);
  const label=binLabels();
  for(const side of [-1,1]){
   const plate=new T.Mesh(new T.PlaneGeometry(.579,.153),label);
   plate.position.set(0,.608,side*.297);
   plate.rotation.y=side===1?0:Math.PI;
   bin.add(plate);
  }
  bin.visible=false;
  return bin;
 }

 buildSeatIsland({halfX,halfZ,corner}){
  const island=new T.Group();
  // The platform plinth follows the same rounded rectangle as its collision.
  const shape=new T.Shape();
  shape.moveTo(-halfX+corner,-halfZ);
  shape.lineTo(halfX-corner,-halfZ);
  shape.absarc(halfX-corner,-halfZ+corner,corner,-Math.PI*.5,0,false);
  shape.lineTo(halfX,halfZ-corner);
  shape.absarc(halfX-corner,halfZ-corner,corner,0,Math.PI*.5,false);
  shape.lineTo(-halfX+corner,halfZ);
  shape.absarc(-halfX+corner,halfZ-corner,corner,Math.PI*.5,Math.PI,false);
  shape.lineTo(-halfX,-halfZ+corner);
  shape.absarc(-halfX+corner,-halfZ+corner,corner,Math.PI,Math.PI*1.5,false);
  const base=new T.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:false,curveSegments:4});
  base.rotateX(-Math.PI*.5);
  island.add(new T.Mesh(base,mat('#74868f')));
  const length=2*halfZ-.42;
  const seats=Math.round(length/1.46),pitch=length/seats;
  box(island,0,.57,0,.29,1.12,length,'#a0b0b7');
  for(const side of [-1,1]){
   box(island,side*.53,.29,0,.75,.29,length,'#758891');
   for(let i=0;i<seats;i++){
    const z=-length/2+(i+.5)*pitch;
    box(island,side*.54,.52,z,.84,.19,pitch-.06,'#678dad');
    box(island,side*.19,.82,z,.12,.54,pitch-.06,'#7398b5');
   }
  }
  mergeColored(island);
  return island;
 }

 setObstacles(obstacles){
  const bins=obstacles.filter(obstacle=>obstacle.kind==='bin');
  while(this.bins.length<bins.length){
   const mesh=this.bins.length?this.bins[0].clone(true):this.buildBin();
   this.bins.push(mesh);
   this.stage.add(mesh);
  }
  this.bins.forEach((mesh,i)=>{
   const obstacle=bins[i];
   mesh.visible=!!obstacle;
   if(!obstacle)return;
   mesh.position.set(obstacle.x,.032,obstacle.z);
   mesh.scale.setScalar(obstacle.scale);
  });
  for(const mesh of this.seatIslands.values())mesh.visible=false;
  for(const obstacle of obstacles){
   if(obstacle.kind!=='seat')continue;
   if(!this.seatIslands.has(obstacle.id)){
    const mesh=this.buildSeatIsland(obstacle);
    this.seatIslands.set(obstacle.id,mesh);
    this.stage.add(mesh);
   }
   const mesh=this.seatIslands.get(obstacle.id);
   mesh.visible=true;
   mesh.position.set(obstacle.x,.032,obstacle.z);
  }
 }

 noSmoking(x,z){
  const g=new T.Group();box(g,0,1.05,0,.06,2.1,.06,'#526e68');
  const c=document.createElement('canvas');c.width=256;c.height=300;const x2=c.getContext('2d');x2.fillStyle='#fff9e9';x2.fillRect(0,0,256,300);x2.strokeStyle='#d45e4e';x2.lineWidth=15;x2.beginPath();x2.arc(128,113,83,0,Math.PI*2);x2.stroke();x2.fillStyle='#425852';x2.fillRect(65,121,115,17);x2.fillStyle='#d69d5d';x2.fillRect(177,121,18,17);x2.strokeStyle='#738980';x2.lineWidth=6;for(let i=0;i<2;i++){x2.beginPath();x2.moveTo(173+i*16,108);x2.quadraticCurveTo(155+i*16,86,177+i*16,68);x2.stroke();}x2.strokeStyle='#d45e4e';x2.lineWidth=15;x2.beginPath();x2.moveTo(66,52);x2.lineTo(191,177);x2.stroke();x2.fillStyle='#254840';x2.font='bold 36px sans-serif';x2.textAlign='center';x2.fillText('全站禁烟',128,253);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const panel=new T.Mesh(new T.PlaneGeometry(.85,1),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));panel.position.y=2;g.add(panel);g.position.set(x,0,z);this.stage.add(g);return g;
 }
 addActor(kind,x,z,variant=0){const a=new Actor(kind,variant);a.root.position.set(x,0,z);this.scene.add(a.root);this.actors.push(a);return a;}
 removeActor(a){this.scene.remove(a.root);const i=this.actors.indexOf(a);if(i>=0)this.actors.splice(i,1);for(const arm of a.arms)arm.mesh.skeleton.dispose();}
 clearActors(){for(const a of [...this.actors])this.removeActor(a);for(const p of this.props){this.scene.remove(p);p.traverse(m=>{if(m.isMesh)m.geometry.dispose();});}this.props=[];for(const s of this.smokePool)s.life=0;for(const impact of this.impacts){impact.life=0;impact.mesh.visible=false;}this.cameraKick=0;}
 addWaitingBenches(){
  const bench=new T.Group();
  box(bench,0,.48,0,.68,.10,2.6,'#638c94');
  box(bench,.30,.78,0,.095,.59,2.62,'#6c9299');
  for(const z of [-1.05,1.05])box(bench,0,.235,z,.57,.45,.12,'#657680');
  mergeColored(bench);
  for(const passenger of LEVEL.background.filter(p=>p.bench)){
   const seat=bench.clone(true);
   seat.position.set(passenger.x,0,TUNING.startZ-passenger.d-.56);
   seat.rotation.y=passenger.x<0?Math.PI:0;
   this.stage.add(seat);
  }
 }
 queue(z,n=2){const g=new T.Group();for(let i=0;i<n;i++){box(g,3.98,.04,z-i*.65,.6,.015,.05,'#e7bc56');}mergeColored(g);this.scene.add(g);this.props.push(g);return g;}
 emitSmoke(source,unused,dt){
  if(!source.active)return;const points=source.actor.smokePoints(),t=TUNING.smoke;
  source.smokeAt=(source.smokeAt||0)-dt;source.puffAt=(source.puffAt||0)-dt;
  const emit=(type,pos,life,radius)=>{const p=this.smokePool.find(p=>p.life<=0);if(!p)return;p.id=source.id;p.type=type;p.life=p.max=life;p.radius=radius;p.pos.copy(pos);p.velocity.set(type==='tip'?.12:1.0,type==='tip'?.95:.46,type==='tip'?.03:.10);};
  if(source.smokeAt<=0){source.smokeAt=t.tipInterval;emit('tip',points.tip,t.tipLife,t.tipSize);}
  if(points.exhaling&&source.puffAt<=0){source.puffAt=t.puffInterval;emit('mouth',points.mouth,t.puffLife,t.puffSize);}
 }
 clearSmoke(id){for(const s of this.smokePool)if(s.id===id)s.life=Math.min(s.life,.12);}
 impact(pos,heavy,side){
  const effect=this.impacts.find(effect=>effect.life<=0)??this.impacts.reduce((a,b)=>a.life<b.life?a:b);
  Object.assign(effect,{life:.11,side,weight:heavy?1.25:1});
  effect.mesh.position.set(pos.x+side*.12,pos.y+.10,pos.z+.21);
  effect.mesh.visible=true;
  this.cameraKick=T.MathUtils.clamp(this.cameraKick+side*.087,-.087,.087);
 }
 lightBoost(strength){
  this.boostMarker.material.color.setRGB(.85+.36*strength,.94+.29*strength,.92+.33*strength);
 }

 cullActors(){
  this.camera.updateMatrixWorld();
  this.viewProjection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);
  this.actorFrustum.setFromProjectionMatrix(this.viewProjection);
  for(const actor of this.actors){
   // The arm meshes intentionally skip per-skinned-mesh culling. Test the
   // whole posed actor conservatively so offscreen limbs do not cost draws.
   this.actorBounds.center.copy(actor.root.position);
   this.actorBounds.center.y+=.83;
   actor.root.visible=this.actorFrustum.intersectsSphere(this.actorBounds);
  }
 }
 updateEffects(dt){
  const d=this.dummy;for(let i=0;i<this.smokePool.length;i++){const s=this.smokePool[i];s.life=Math.max(0,s.life-dt);if(!s.life){this.smokeBatch.setMatrixAt(i,this.zero);continue;}s.pos.addScaledVector(s.velocity,dt);d.position.copy(s.pos);d.quaternion.copy(this.camera.quaternion);const age=1-s.life/s.max;d.scale.setScalar((s.radius||.1)*(1+age*1.1)*Math.min(1,s.life/.14));d.updateMatrix();this.smokeBatch.setMatrixAt(i,d.matrix);}this.smokeBatch.instanceMatrix.needsUpdate=true;
  const visible=[this.hero,...this.actors].filter(a=>a.root.visible);for(let i=0;i<this.shadows.count;i++){const a=visible[i];if(!a){this.shadows.setMatrixAt(i,this.zero);continue;}const {x,z}=a.root.position;const ground=this.groundHeight?.(z,x)??0;d.position.set(x,this.groundHeight?ground+.053:.04,z);d.rotation.set(-Math.PI/2+Math.atan(this.groundGrade?.(z,x)??0),0,0);d.scale.setScalar(Math.max(.25,1-(a.root.position.y-ground)*.2)*(a.kind==='heavy'?1.3:1));d.updateMatrix();this.shadows.setMatrixAt(i,d.matrix);}this.shadows.instanceMatrix.needsUpdate=true;
  this.cameraKick*=Math.exp(-dt*36);
  for(const effect of this.impacts){
   effect.life=Math.max(0,effect.life-dt);
   effect.mesh.visible=effect.life>0;
   if(!effect.mesh.visible)continue;
   const fade=effect.life/.11;
   effect.mesh.quaternion.copy(this.camera.quaternion);
   if(effect.side<0)effect.mesh.rotateZ(Math.PI);
   effect.mesh.scale.setScalar(effect.weight*(1+(1-fade)*1.9));
   effect.mesh.material.opacity=.98*Math.min(1,fade*1.45);
  }

 }
 cutaway(z){
  for(const g of this.roof.children){const high=g.position.z,low=high-24;const bridge=this.bridgeOcclusion;
   g.visible=!(bridge&&high>bridge[0]&&low<bridge[1])&&(high<z-18||low>z+14);}
  this.stage.traverse(m=>{if(m.userData.overhead){const wz=m.getWorldPosition(new T.Vector3()).z;m.visible=wz<z-18||wz>z+14;}});
 }
 sampleFrame(ms){if(ms>29)this.slowFrames++;if(++this.frames>=150){if(this.slowFrames>70&&this.renderer.getPixelRatio()>.9)this.renderer.setPixelRatio(Math.max(.9,this.renderer.getPixelRatio()-.2));this.frames=0;this.slowFrames=0;}}
 resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);}
 render(){this.renderer.render(this.scene,this.camera);}
}
