import {T,box,mergeColored} from './world.js?v=18.0.0';
import {TUNING} from './pace-config.js?v=17.0.0';
import {BOUNCE,landingReach} from './bounce.js?v=20.5.0';
import {ENDLESS} from './endless.js?v=20.5.2';

const smooth=T.MathUtils.smoothstep;
const depth=d=>TUNING.startZ-d;

function warningStars(root){
 const shape=new T.Shape();
 for(let i=0;i<10;i++){
  const radius=i%2?.091:.20,a=Math.PI/2+i*Math.PI/5;
  shape[i===0?'moveTo':'lineTo'](Math.cos(a)*radius,Math.sin(a)*radius);
 }
 shape.closePath();
 const geometry=new T.ShapeGeometry(shape);
 return [-1,1].map(()=>{
  const star=new T.Group();
  const edge=new T.Mesh(geometry,new T.MeshBasicMaterial({color:'#845322',side:T.DoubleSide}));
  edge.scale.setScalar(1.18);
  const fill=new T.Mesh(geometry,new T.MeshBasicMaterial({color:'#ffe567',side:T.DoubleSide}));
  fill.position.z=.012;
  edge.position.z=-.012;
  const back=fill.clone();back.position.z=-.020;
  star.add(edge,fill,back);
  star.scale.setScalar(1.36);
  star.visible=false;root.add(star);return star;
 });
}

function palmOutline(geometry){
 const positions=geometry.attributes.position,points=[];
 for(let i=0;i<positions.count;i++)points.push([positions.getX(i),positions.getY(i)]);
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const edge=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const half=list=>{
  const hull=[];
  for(const p of list){
   while(hull.length>1&&edge(hull.at(-2),hull.at(-1),p)<1e-8)hull.pop();
   hull.push(p);
  }
  return hull.slice(0,-1);
 };
 return [...half(points),...half(points.reverse())];
}

// The downward airflow uses the projected edge of the giant hand, not its
// translucent wake. Check intermediate profiles when either actor moves.
export function airPalmContact(previous,current,before,after,radius){
 const old=previous??current,from=before??after;
 for(const f of [0,.25,.5,.75,1]){
  const x=T.MathUtils.lerp(from.x,after.x,f),z=T.MathUtils.lerp(from.z,after.z,f);
  let left=false,right=false,nearest=Infinity;
  for(let i=0,j=current.length-1;i<current.length;j=i++){
   const [ax,az]=old[j], [bx,bz]=old[i];
   const aX=T.MathUtils.lerp(ax,current[j][0],f),aZ=T.MathUtils.lerp(az,current[j][1],f);
   const dX=T.MathUtils.lerp(bx,current[i][0],f)-aX,dZ=T.MathUtils.lerp(bz,current[i][1],f)-aZ;
   const rx=x-aX,rz=z-aZ,side=dX*rz-dZ*rx;
   left||=side>0;right||=side<0;
   const u=T.MathUtils.clamp((rx*dX+rz*dZ)/Math.max(1e-8,dX*dX+dZ*dZ),0,1);
   nearest=Math.min(nearest,(rx-u*dX)**2+(rz-u*dZ)**2);
  }
  if(!left||!right||nearest<=radius*radius)return f;
 }
 return null;
}

export function improveStation(world){
 const {scene,stationTemplate}=world;
 const floor=stationTemplate.segment.children.find(node=>node.isMesh).material;
 floor.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 stationPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\nstationPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 stationPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(stationPoint.y>.011 && stationPoint.y<.024 && abs(stationPoint.x)<6.3){
    float along=fract((stationPoint.z-.63*stationPoint.x)/10.);
    float side=fract(stationPoint.x/4.+.06);
    float light=smoothstep(.00,.09,along)*(1.-smoothstep(.71,.80,along))*smoothstep(.02,.09,side)*(1.-smoothstep(.93,.99,side));
    float warm=light*(.44+.56*(1.-smoothstep(-6.,7.,stationPoint.x)));
    diffuseColor.rgb=mix(vec3(.33,.416,.475),vec3(.80,.68,.50),warm)*(.83+.24*diffuseColor.r);
   }`);
 };
 floor.customProgramCacheKey=()=>'station-glass-v1';
 scene.background.set('#c8e2f0');
 scene.fog.color.set('#d6e8f0');scene.fog.near=38;scene.fog.far=91;
 const roofGrid=new T.Group();
 for(const side of [-1,1]){
  box(roofGrid,side*7.5,6.84,-12,3.20,.105,24,'#dde9ee');
  box(roofGrid,side*5.22,6.77,-12,1.05,.12,24,'#c6d6df');
  for(let z=-2;z>-24;z-=6){
   box(roofGrid,side*6.4,6.61,z,3.1,.065,.09,'#8ea9ba');
   box(roofGrid,side*7.8,6.49,z-2.9,.085,.09,5.9,'#b7cbd4');
  }
 }
 const canopy=mergeColored(roofGrid);
 for(const roof of world.roof.children)roof.add(canopy.clone());
 const glassGrid=new T.Group();
 for(let z=-3;z>-24;z-=6){
  box(glassGrid,-9.46,2.08,z,.15,4.26,.17,'#aec3ce');
  box(glassGrid,-9.38,3.56,z-3,.10,.105,6,'#a8bfca');
  box(glassGrid,-9.36,1.18,z-3,.13,.14,6,'#a8bfca');
 }
 const frontage=mergeColored(glassGrid),geometry=stationTemplate.segment.children[0].geometry;
 for(const segment of world.stage.children){
  // The widened station bays use the template geometry and are later cloned for streaming.
  if(segment.children[0]?.geometry===geometry)segment.add(frontage.clone());
 }
}
const colors={wall:'#9fb3be',base:'#4e687b',trim:'#c1d1d7',rib:'#527083',strip:'#137b89',floor:'#788995'};
function tunnelMesh(world,data){
 const root=new T.Group(),geo=new T.Group(),signs=new T.Group();
 const length=data.to-data.from;
 root.position.z=depth(data.from);
 box(geo,0,.024,-length/2,13.05,.020,length,colors.floor);
 for(let x=-6;x<=6;x+=1.5)box(geo,x,.037,-length/2,.017,.002,length,'#5b7282');
 for(let z=-2;z>-length;z-=2)box(geo,0,.037,z,13.05,.002,.017,'#5b7282');
 for(const sign of [-1,1]){
  const x=sign*6.54;
  box(geo,x,2.03,-length/2,.25,4.06,length,colors.wall);
  box(geo,x-sign*.17,.47,-length/2,.09,.95,length,colors.base);
  box(geo,x-sign*.15,2.67,-length/2,.08,.16,length,colors.strip);
  for(let d=1.3;d<length;d+=6.8){
   box(geo,x-sign*.07,2.03,-d,.41,4.06,.38,colors.rib);
   box(geo,x-sign*.27,3.67,-d-2,.11,.12,3.8,'#effbfa');
  }
 }
 const roof=new T.Group(),panels=new T.Group();
 for(const sign of [-1,1]){
  box(roof,sign*5.1,4.05,-length/2,2.9,.23,length,'#748b99');
  const led=box(roof,sign*3.7,3.91,-length/2,.13,.035,length,'#e8ffff');
  led.material=new T.MeshBasicMaterial({color:'#efffff'});
 }
 const ceiling=new T.Group();
 for(let offset=0;offset<length;offset+=4){
  const size=Math.min(4,length-offset),z=-offset-size/2;
  const panel=new T.Group();
  box(panel,0,4.1,z,13.14,.17,size,'#8ea4af');
  box(panel,0,3.995,z,3.15,.036,.12,'#b6cbd5');
  for(const x of [-2.8,2.8])box(panel,x,3.98,z,.079,.045,size-.15,'#efffff');
  mergeColored(panel);panels.add(panel);
  panel.userData.offset=offset;
 }
 for(const offset of [0,length]){
  box(ceiling,0,4.43,-offset,13.55,.74,.65,colors.trim);
  for(const sign of [-1,1])box(geo,sign*6.58,2.16,-offset,.38,4.35,.76,colors.trim);
 }
 world.sign(signs,'地下换乘','TRANSFER　↑',3.38,.66,0,4.50,-.38,'#155969','#edfafa',93);
 world.sign(signs,data.exit??'站台方向',data.exit?'CONCOURSE　↑':'PLATFORMS　↑',3.30,.62,0,3.72,-length+.78,'#225b6b','#edfafa',93);
 mergeColored(geo);
 // Overhead panels are only visible beyond the play area, exposing the floor under the camera.
 root.add(geo,roof,signs,panels,ceiling);
 return {root,panels,ceiling,signs,item:data};
}
function hallMesh(world,item){
 const root=new T.Group(),structure=new T.Group();
 root.position.z=depth(item.from);
 for(const side of [-1,1]){
  box(structure,side*6.66,2.3,-13,.34,4.6,.48,'#a5b7bd');
  box(structure,side*6.66,.08,-22,.38,.14,21,'#b3c7cf');
  box(structure,side*5.3,4.78,-18,2.6,.12,17,'#eff5f2');
 }
 mergeColored(structure);root.add(structure);
 world.sign(root,'换乘大厅','CONCOURSE',4.1,.7,0,4.28,-20,'#255866','#eef8f6',100);
 return root;
}
const treadGap=.46;
const treadGeometry=new T.BoxGeometry(1,.012,.10);
const treadMaterial=new T.MeshBasicMaterial({color:'#174d63'});
const treadMatrix=new T.Matrix4();
function beltMesh(item){
 const root=new T.Group(),arrows=new T.Group(),bed=new T.Group();
 const len=item.to-item.from,z=-len/2;
 root.position.set(item.x,0,depth(item.from));
 root.scale.y=.19;
 box(bed,0,.12,z,item.half*2,.10,len,'#314e61');
 box(bed,0,.177,z,item.half*2-.19,.035,len-.10,'#278a94');
 for(const side of [-1,1]){
  box(bed,side*(item.half-.055),.205,z,.096,.06,len,'#bcd6de');
  box(bed,side*(item.half-.06),.234,z,.040,.019,len,'#7ce2ea');
 }
 for(const at of [-.13,-len+.13])box(bed,0,.205,at,item.half*2,.045,.24,'#eac35f');
 mergeColored(bed);
 for(let n=0;n<Math.ceil(len/1.8);n++){
  const arrow=new T.Group();
  for(const sign of [-1,1]){
   const part=box(arrow,sign*.19,.22,0,.097,.017,.52,'#dcffff');
   part.rotation.y=sign*.85;
  }
  mergeColored(arrow);arrows.add(arrow);
 }
 const treads=new T.InstancedMesh(treadGeometry,treadMaterial,Math.ceil(len/treadGap));
 treads.instanceMatrix.setUsage(T.DynamicDrawUsage);
 treads.frustumCulled=false;
 root.add(bed,treads,arrows);
 return {root,arrows,treads,len};
}
const packMaterials={
 silver:new T.MeshStandardMaterial({color:'#dfeaf0',roughness:.36}),
 dark:new T.MeshStandardMaterial({color:'#214959',roughness:.62}),
 yellow:new T.MeshStandardMaterial({color:'#ff9d42',roughness:.39}),
 teal:new T.MeshBasicMaterial({color:'#72e8fa'}),
 flame:new T.MeshBasicMaterial({color:'#79ddff',transparent:true,opacity:.88})
};
const tankGeo=new T.CapsuleGeometry(.19,.41,5,12),ringGeo=new T.CylinderGeometry(.175,.15,.14,14);
const shellGeo=new T.BoxGeometry(.70,.48,.27),coneGeo=new T.ConeGeometry(.112,1.03,10);
const airLinkGeometry=new T.CylinderGeometry(.045,.22,1,10);
function makePack(){
 const root=new T.Group(),plumes=[];
 const part=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);root.add(o);return o;};
 part(shellGeo,packMaterials.yellow,0,0,-.031);
 for(const side of [-1,1]){
  const x=.25*side;
  part(tankGeo,packMaterials.silver,x,.036,.075);
  part(ringGeo,packMaterials.yellow,x,.283,.075);
  part(ringGeo,packMaterials.dark,x,-.29,.075);
  part(ringGeo,packMaterials.teal,x,-.35,.075);
  const plume=part(coneGeo,packMaterials.flame,x,-.77,.22);
  plume.rotation.x=Math.PI+.34;plume.visible=false;plumes.push(plume);
 }
 return {root,plumes};
}
function dispose(root){
 const meshes=new Set(),textures=new Set(),materials=new Set();
 root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  if(mesh.geometry.attributes.color||mesh.material.map)meshes.add(mesh.geometry);
  if(mesh.material.map){textures.add(mesh.material.map);materials.add(mesh.material);}
 });
 for(const geometry of meshes)geometry.dispose();
 for(const texture of textures)texture.dispose();
 for(const material of materials)material.dispose();
 root.removeFromParent();
}
export class Interchange{
 constructor(world){
  this.world=world;
  this.tunnels=new Map();this.belts=new Map();this.jets=new Map();this.halls=new Map();
  this.pack=makePack();
  world.hero.body.add(this.pack.root);
  this.pack.root.position.set(0,.20,-.30);
  this.pack.root.rotation.y=Math.PI;
  this.pack.root.visible=false;
  const shadow=new T.Mesh(new T.CircleGeometry(.46,28),new T.MeshBasicMaterial({color:'#235c6a',transparent:true,depthWrite:false,opacity:.36}));
  shadow.rotation.x=-Math.PI/2;shadow.visible=false;world.scene.add(shadow);
  this.shadow=shadow;
  this.fog=world.scene.fog.color.clone();this.sky=world.scene.background.clone();
  this.underground=new T.Color('#8ca6b5');
  this.airPalms=world.hero.arms.map(arm=>{
   const mesh=new T.Mesh(arm.hand.children[0].geometry,
    new T.MeshBasicMaterial({color:'#7deffb',transparent:true,opacity:.49,depthWrite:false}));
   mesh.visible=false;
   world.hero.root.add(mesh);
   const link=new T.Mesh(airLinkGeometry,new T.MeshBasicMaterial({
    color:'#7deffb',transparent:true,opacity:0,depthWrite:false,
   }));
   link.visible=false;
   world.hero.root.add(link);
   return {mesh,link,arm,wrist:new T.Vector3(),swungAt:-Infinity,hit:-Infinity,previous:null};
  });
  this.palmOutline=palmOutline(this.airPalms[0].mesh.geometry);
  this.palmBasis=new T.Matrix4();
  this.palmY=new T.Vector3();
  this.palmX=new T.Vector3();
  this.palmZ=new T.Vector3();
  this.palmUp=new T.Vector3(0,1,0);
  this.wakes=Array.from({length:5},()=>{
   const ring=new T.Mesh(new T.RingGeometry(.61,.72,28),new T.MeshBasicMaterial({
    color:'#c3f9fe',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide
   }));
   const arc=new T.Mesh(new T.RingGeometry(.76,.94,24,1,-.65,1.84),ring.material.clone());
   ring.rotation.x=arc.rotation.x=-Math.PI/2;ring.visible=arc.visible=false;
   world.scene.add(ring);
   world.scene.add(arc);
   return {ring,arc,time:-Infinity,side:0};
  });
  this.trails=Array.from({length:2},()=>{
   const trail=new T.Mesh(new T.BoxGeometry(.045,.018,.90),new T.MeshBasicMaterial({
    color:'#f7ffff',opacity:.53,transparent:true,depthWrite:false
   }));
   trail.visible=false;world.scene.add(trail);
   return trail;
  });
 }
 add(section){
  for(const item of section.halls??[]){
   const root=hallMesh(this.world,item);
   this.world.scene.add(root);this.halls.set(item.id,root);
  }
  for(const item of section.tunnels){
   const mesh=tunnelMesh(this.world,item);
   this.world.scene.add(mesh.root);this.tunnels.set(item.id,mesh);
  }
  for(const item of section.belts){
   const mesh=beltMesh(item);
   this.world.scene.add(mesh.root);this.belts.set(item.id,{...mesh,item});
  }
  for(const item of section.jets){
   const {root,plumes}=makePack();
   root.scale.setScalar(1.27);
   for(const plume of plumes){plume.visible=true;plume.scale.y=.20;}
   const ring=new T.Mesh(new T.RingGeometry(.63,.73,36),packMaterials.teal);
   ring.rotation.x=-Math.PI/2;ring.position.y=.12;
   const marker=new T.Group();
   marker.position.set(item.x,0,item.z);marker.add(ring,root);
   this.world.scene.add(marker);this.jets.set(item.id,{item,root,marker,ring});
  }
 }
 remove(section){
  for(const item of section.halls??[]){
   const root=this.halls.get(item.id);
   if(root)dispose(root);
   this.halls.delete(item.id);
  }
  for(const item of section.tunnels){const m=this.tunnels.get(item.id);if(m)dispose(m.root);this.tunnels.delete(item.id);}
  for(const item of section.belts){
   const m=this.belts.get(item.id);
   if(m){m.treads.dispose();dispose(m.root);}
   this.belts.delete(item.id);
  }
  for(const item of section.jets){
   const m=this.jets.get(item.id);
   if(m){m.ring.geometry.dispose();m.marker.removeFromParent();}
   this.jets.delete(item.id);
  }
 }
 impact(time,x,z,side){
  const wake=this.wakes.reduce((a,b)=>a.time<b.time?a:b);
  wake.time=time;wake.side=side;
  wake.ring.position.set(x,.077,z);
  wake.arc.position.set(x,.43,z);
  wake.arc.rotation.z=side<0?0:Math.PI;
  if(side)this.airPalms[side>0?0:1].hit=time;
 }
 startAirSweep(side,time){
  const palm=this.airPalms[side>0?0:1];
  if(time-palm.swungAt>=.21)palm.swungAt=time;
 }
 poseAirPalm(palm,time,takeoff,height){
  const {mesh,arm,hit,swungAt}=palm,side=arm.side;
  const age=time-swungAt;
  const recovery=1-smooth(age,.085,.23);
  const cross=recovery*smooth(age,0,.085);
  const brightness=1-smooth(time-hit,.012,.145);
  const fold=smooth(time-takeoff,.10,.40)*(1-smooth(time-takeoff,2.62,3));
  const spread=smooth(height,0,1.4);
  palm.wrist.set(side*(.34+.42*spread-cross*.53),1.03-.38+spread*.49-cross*.33,.25+spread*.11+cross*.48);
  mesh.position.copy(palm.wrist);
  mesh.position.y-=height/TUNING.heroScale*(.62+.35*cross);
  const yaw=.36+cross*1.88;
  this.palmY.set(-side*Math.cos(yaw),.09+cross*.15,-Math.sin(yaw)).normalize();
  this.palmX.crossVectors(this.palmY,this.palmUp).normalize();
  this.palmZ.crossVectors(this.palmX,this.palmY);
  mesh.quaternion.setFromRotationMatrix(this.palmBasis.makeBasis(this.palmX,this.palmY,this.palmZ));
  const size=1.5+fold*(2.5+recovery*.38);
  mesh.scale.set(size*side,size,size*(1+brightness*.48));
  mesh.material.opacity=.08+.25*fold+.47*brightness;
  return cross;
 }
 sampleAirPalm(palm,time,takeoff,height){
  this.poseAirPalm(palm,time,takeoff,height);
  palm.mesh.updateWorldMatrix(true,false);
  const m=palm.mesh.matrixWorld.elements;
  const outline=this.palmOutline.map(([x,y])=>[m[0]*x+m[4]*y+m[12],m[2]*x+m[6]*y+m[14]]);
  const previous=palm.previous;
  palm.previous=outline;
  return {outline,previous};
 }
 clearAirPalms(){
  for(const palm of this.airPalms){palm.previous=null;palm.swungAt=palm.hit=-Infinity;}
 }
 resetEffects(){
  for(const wake of this.wakes){wake.time=-Infinity;wake.ring.visible=wake.arc.visible=false;}
  this.clearAirPalms();
  for(const palm of this.airPalms)palm.mesh.visible=palm.link.visible=false;
  for(const trail of this.trails)trail.visible=false;
  this.pack.root.visible=this.shadow.visible=false;
  if(this.landingFans)for(const fan of this.landingFans)fan.visible=false;
  if(this.gateStars)for(const star of this.gateStars)star.visible=false;
 }
 drawLanding(t,landing){
  if(landing&&!this.landingFans){
   this.landingFans=[0,Math.PI/2].map(a=>{
    const geometry=new T.RingGeometry(.12,1,30,1,a,Math.PI/2);
    const fan=new T.Mesh(geometry,new T.MeshBasicMaterial({
     color:'#a8f8ef',side:T.DoubleSide,transparent:true,depthWrite:false,
    }));
    fan.rotation.x=-Math.PI/2;this.world.scene.add(fan);return fan;
   });
  }
  for(const fan of this.landingFans??[]){
   const age=landing?t-landing.at:Infinity;
   fan.visible=age>=0&&age<.29;
   if(!fan.visible)continue;
   fan.position.set(landing.x,.079,landing.z);
   fan.scale.setScalar(landingReach(age));
   fan.material.opacity=.48*(1-smooth(age,.065,.29));
  }
 }
 drawGateWarning(t,warning){
  const visible=Boolean(warning)&&t<warning.until;
  if(visible&&!this.gateStars)this.gateStars=warningStars(this.world.hero.root);
  for(const [i,star] of (this.gateStars??[]).entries()){
   star.visible=visible;
   if(!visible)continue;
   const phase=t*8+i*Math.PI;
   star.position.set(Math.cos(phase)*.66,2.48+Math.sin(phase)*.16,Math.sin(phase)*.30);
   star.rotation.z=phase*.31;
  }
 }
 restoreAmbient(){
  const {scene}=this.world;
  scene.background.copy(this.sky);
  scene.fog.color.copy(this.fog);
  scene.fog.near=38;scene.fog.far=91;
 }
 update(t,player,flight,blend,used,belt,beltAt,takeoff,stride=null,bounce=false){
  const {scene}=this.world;
  for(const {panels,ceiling,signs,item} of this.tunnels.values()){
   const dist=TUNING.startZ-player.z;
   ceiling.children.forEach((node,i)=>node.visible=(i?item.to:item.from)>dist+16);
   signs.children.forEach((node,i)=>node.visible=(i?item.to:item.from)>dist+12);
   const camDist=TUNING.startZ-this.world.camera.position.z;
   const inside=camDist>item.from&&camDist<item.to&&this.world.camera.position.y<3.94;
   for(const panel of panels.children)panel.visible=inside||item.from+panel.userData.offset>dist+18;
   for(const roof of this.world.roof.children){
    const far=TUNING.startZ-roof.position.z+24;
    if(far>item.from&&far-24<item.to)roof.visible=false;
   }
  }
  scene.background.copy(this.sky).lerp(this.underground,blend);
  scene.fog.color.copy(this.fog).lerp(this.underground,blend);
  scene.fog.near=38-23*blend;scene.fog.far=91-44*blend;
  this.pack.root.visible=this.shadow.visible=flight;
  for(const {mesh,link,wrist} of this.airPalms){
   mesh.visible=link.visible=flight||bounce;
   if(flight||bounce){
    link.position.copy(wrist).lerp(mesh.position,.5);
    link.scale.y=Math.abs(wrist.y-mesh.position.y);
    link.material.opacity=mesh.material.opacity*.45;
   }
  }
  for(const {ring,arc,time,side} of this.wakes){
   const age=(t-time)/(side?.29:.39);
   arc.visible=Boolean(side)&&age>=0&&age<.65;
   if(arc.visible){
    arc.position.y=.43+age*.40;
    arc.scale.setScalar(.82+age*2.45);
    arc.material.opacity=.92*(1-age/.65);
   }
   ring.visible=age>=0&&age<1;
   if(!ring.visible)continue;
   ring.scale.set((side?.63:.87)+age*2.25,(side?.56:1.05)+age*1.48,1);
   ring.material.opacity=.72*(1-age);
  }
  for(const [i,trail] of this.trails.entries()){
   trail.visible=Boolean(belt);
   if(!belt)continue;
   const u=((stride===null?t*9:stride/Math.PI*1.55)+i*.42)%1;
   const entry=1-smooth(t-beltAt,0,.32);
   const boost=belt.speed===undefined?1:belt.speed/ENDLESS.beltSpeed;
   trail.position.set(player.x+(i-.5)*.42,.073,player.z+.66+u*.71+entry*.24);
   trail.scale.z=(.96+.65*u+entry*1.03)*boost;
   trail.material.opacity=(.76+.23*entry)*(1-u*.75);
  }
  if(flight){
   this.shadow.position.set(player.x,.104,player.z-.26);
   this.shadow.scale.setScalar(1.05+player.y*.14);
   for(const [i,flame] of this.pack.plumes.entries()){
    flame.visible=true;flame.scale.y=.88+.18*Math.sin(t*28+i);
   }
  }
  for(const {item,root,marker,ring} of this.jets.values()){
   marker.visible=!used.has(item.id)&&Math.abs(item.z-player.z)<60;
   if(!marker.visible)continue;
   root.position.y=1.22+.16*Math.sin(t*4.1);root.rotation.y=t*1.36;
   ring.scale.setScalar(1+.12*Math.sin(t*4.1));
  }
  for(const {item,root,arrows,treads,len} of this.belts.values()){
   root.visible=depth(item.from)-player.z<70&&player.z-depth(item.to)<90;
   if(!root.visible)continue;
   let count=0;
   const beltMotion=t*(item.speed??ENDLESS.beltSpeed);
   for(let travel=.25+beltMotion%treadGap;travel<len-.26;travel+=treadGap){
    treadMatrix.makeScale(item.half*2-.26,1,1).setPosition(0,.207,-travel);
    treads.setMatrixAt(count++,treadMatrix);
   }
   treads.count=count;
   treads.instanceMatrix.needsUpdate=true;
   arrows.children.forEach((arrow,i)=>{
    const travel=(beltMotion+i*1.8)%len;
    arrow.position.z=-travel;arrow.visible=travel>.34&&travel<len-.32;
   });
  }
 }
}

export function tunnelBlend(tunnels,distance){
 let blend=0;
 for(const {from,to} of tunnels)blend=Math.max(blend,smooth(distance,from-9,from+2)*(1-smooth(distance,to-4,to+10)));
 return blend;
}

