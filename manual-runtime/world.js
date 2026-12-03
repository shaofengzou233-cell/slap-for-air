import * as T from '../vendor/three.r170.min.js';
export { T };
import {Actor} from './actors.js?v=4.0.1';
import {TUNING} from './pace-config.js?v=4.0.1';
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
  this.scene=new T.Scene();this.scene.background=new T.Color('#b8d9dd');this.scene.fog=new T.Fog('#c7dcd6',33,83);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.3:1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.13;container.append(this.renderer.domElement);
  this.camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.1,100);this.scene.add(new T.HemisphereLight('#fff6e2','#607d7a',2));const sun=new T.DirectionalLight('#fff1d2',2.3);sun.position.set(-8,18,10);this.scene.add(sun);
  this.stage=new T.Group();this.roof=new T.Group();this.scene.add(this.stage,this.roof);this.buildStation();this.actors=[];this.props=[];
  this.hero=new Actor('hero');this.hero.root.rotation.y=Math.PI;this.scene.add(this.hero.root);
  this.dummy=new T.Object3D();this.zero=new T.Matrix4().makeScale(0,0,0);
  this.smokePool=Array.from({length:TUNING.limits.smoke},()=>({life:0,id:'',pos:new T.Vector3(),velocity:new T.Vector3()}));
  this.smokeBatch=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:radialTexture(),transparent:true,opacity:.53,depthWrite:false}),TUNING.limits.smoke);this.smokeBatch.frustumCulled=false;this.smokeBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.smokeBatch);
  this.shadows=new T.InstancedMesh(new T.CircleGeometry(.40,16),new T.MeshBasicMaterial({color:'#234943',transparent:true,opacity:.17,depthWrite:false}),48);this.shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);this.shadows.frustumCulled=false;this.scene.add(this.shadows);
  this.contact=new T.Mesh(new T.RingGeometry(.06,.085,24),new T.MeshBasicMaterial({color:'#fff2c5',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));this.scene.add(this.contact);this.contactLife=0;this.frames=0;this.slowFrames=0;this.updateEffects(0);
 }
 sign(parent,text,sub,w,h,x,y,z,bg='#173f3c',fg='#f2f6dc',size=72){
  const c=document.createElement('canvas');c.width=768;c.height=Math.round(768*h/w);const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${size}px "PingFang SC",sans-serif`;ctx.fillText(text,384,c.height*(sub?.4:.5));if(sub){ctx.font=`400 ${size*.27}px sans-serif`;ctx.fillText(sub,384,c.height*.77);}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.position.set(x,y,z);parent.add(m);m.userData.overhead=y>3;return m;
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
   box(canopy,0,5.35,z,13,.22,.34,'#dce4d8');for(const side of [-1,1])box(canopy,side*4.9,5.55,z-3,3.4,.16,6.3,'#dce4d8');box(canopy,0,5.25,z-3,.12,.1,6.1,'#6d9388');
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
  this.finishSign=this.sign(this.stage,'清 风 到 站','谢谢你，守护每一口好空气',5.2,1.1,0,4.4,-115,'#244f42','#e5f0b0',78);
  const scenery=new T.Group();for(let i=0;i<16;i++){box(scenery,-22-(i%3)*4,2+(i%4),-i*15,5,5+(i%5)*2,7,'#8ab1ac');}mergeColored(scenery);this.stage.add(scenery);
 } noSmoking(x,z){
  const g=new T.Group();box(g,0,1.05,0,.06,2.1,.06,'#526e68');
  const c=document.createElement('canvas');c.width=256;c.height=300;const x2=c.getContext('2d');x2.fillStyle='#fff9e9';x2.fillRect(0,0,256,300);x2.strokeStyle='#d45e4e';x2.lineWidth=15;x2.beginPath();x2.arc(128,113,83,0,Math.PI*2);x2.stroke();x2.fillStyle='#425852';x2.fillRect(65,121,115,17);x2.fillStyle='#d69d5d';x2.fillRect(177,121,18,17);x2.strokeStyle='#738980';x2.lineWidth=6;for(let i=0;i<2;i++){x2.beginPath();x2.moveTo(173+i*16,108);x2.quadraticCurveTo(155+i*16,86,177+i*16,68);x2.stroke();}x2.strokeStyle='#d45e4e';x2.lineWidth=15;x2.beginPath();x2.moveTo(66,52);x2.lineTo(191,177);x2.stroke();x2.fillStyle='#254840';x2.font='bold 36px sans-serif';x2.textAlign='center';x2.fillText('全站禁烟',128,253);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const panel=new T.Mesh(new T.PlaneGeometry(.85,1),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));panel.position.y=2;g.add(panel);g.position.set(x,0,z);this.stage.add(g);return g;
 }
 addActor(kind,x,z){const a=new Actor(kind);a.root.position.set(x,0,z);this.scene.add(a.root);this.actors.push(a);return a;}
 removeActor(a){this.scene.remove(a.root);const i=this.actors.indexOf(a);if(i>=0)this.actors.splice(i,1);for(const arm of a.arms)arm.mesh.skeleton.dispose();}
 clearActors(){for(const a of [...this.actors])this.removeActor(a);for(const p of this.props){this.scene.remove(p);p.traverse(m=>{if(m.isMesh)m.geometry.dispose();});}this.props=[];for(const s of this.smokePool)s.life=0;this.contactLife=0;}
 bench(side,z,n=2){const g=new T.Group(),len=n*.63+.3;box(g,side*4.15,.47,z,.65,.12,len,'#478e82');box(g,side*4.47,.83,z,.10,.64,len,'#488d7e');for(const d of [-1,1])box(g,side*4.16,.23,z+d*(len/2-.16),.5,.43,.11,'#67847d');mergeColored(g);this.scene.add(g);this.props.push(g);return g;}
 queue(z,n=2){const g=new T.Group();for(let i=0;i<n;i++){box(g,3.98,.04,z-i*.65,.6,.015,.05,'#e7bc56');}mergeColored(g);this.scene.add(g);this.props.push(g);return g;}
 emitSmoke(source,destination,dt){source.smokeAt=(source.smokeAt||0)-dt;if(source.smokeAt>0)return;source.smokeAt=.27;const s=this.smokePool.find(p=>p.life<=0);if(!s)return;source.actor.root.updateMatrixWorld(true);s.pos.copy(source.actor.arms[1].wrist.getWorldPosition(new T.Vector3()));s.pos.z+=.12;s.id=source.id;s.life=s.max=1.35;s.velocity.copy(destination).sub(s.pos).multiplyScalar(.7);s.velocity.y=.16;}
 clearSmoke(id){for(const s of this.smokePool)if(s.id===id)s.life=Math.min(s.life,.12);}
 impact(pos,heavy){this.contact.position.copy(pos);this.contact.quaternion.copy(this.camera.quaternion);this.contactLife=heavy?.12:.075;this.contact.scale.setScalar(heavy?2:1.2);this.contact.material.opacity=.8;}
 updateEffects(dt){
  const d=this.dummy;for(let i=0;i<this.smokePool.length;i++){const s=this.smokePool[i];s.life=Math.max(0,s.life-dt);if(!s.life){this.smokeBatch.setMatrixAt(i,this.zero);continue;}s.pos.addScaledVector(s.velocity,dt);d.position.copy(s.pos);d.quaternion.copy(this.camera.quaternion);d.scale.setScalar(.23+(1-s.life/s.max)*.45);d.updateMatrix();this.smokeBatch.setMatrixAt(i,d.matrix);}this.smokeBatch.instanceMatrix.needsUpdate=true;
  const visible=[this.hero,...this.actors].filter(a=>a.root.visible);for(let i=0;i<this.shadows.count;i++){const a=visible[i];if(!a){this.shadows.setMatrixAt(i,this.zero);continue;}d.position.set(a.root.position.x,.04,a.root.position.z);d.rotation.set(-Math.PI/2,0,0);d.scale.setScalar(Math.max(.25,1-a.root.position.y*.2)*(a.kind==='heavy'?1.3:1));d.updateMatrix();this.shadows.setMatrixAt(i,d.matrix);}this.shadows.instanceMatrix.needsUpdate=true;
  this.contactLife=Math.max(0,this.contactLife-dt);this.contact.visible=this.contactLife>0;this.contact.material.opacity=Math.min(.8,this.contactLife*8);
 }
 cutaway(z){
  for(const g of this.roof.children){const high=g.position.z,low=high-24;g.visible=high<z-18||low>z+14;}
  this.stage.traverse(m=>{if(m.userData.overhead){const wz=m.getWorldPosition(new T.Vector3()).z;m.visible=wz<z-18||wz>z+14;}});
 }
 sampleFrame(ms){if(ms>29)this.slowFrames++;if(++this.frames>=150){if(this.slowFrames>70&&this.renderer.getPixelRatio()>.9)this.renderer.setPixelRatio(Math.max(.9,this.renderer.getPixelRatio()-.2));this.frames=0;this.slowFrames=0;}}
 resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);}
 render(){this.renderer.render(this.scene,this.camera);}
}
