import * as T from '../vendor/three.r170.min.js';
import {bones,catalog,pieces} from './wardrobe.js?v=19.2.0';

const vec=(...args)=>new T.Vector3(...args);
const matrix=()=>new T.Matrix4();
const material=new T.MeshPhongMaterial({vertexColors:true,shininess:17,specular:0x28272b});
const parts=pieces.map(([count,encoded])=>{
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 return {count,data:new DataView(bytes.buffer),indices:new Uint16Array(bytes.buffer,12*count)};
});
// Merge once per costume. All copies of a costume share a single indexed mesh.
function merge(recipe){
 let n=0,tri=0;
 for(const [id] of recipe){n+=parts[id].count;tri+=parts[id].indices.length;}
 const p=new Float32Array(n*3),normal=new Int8Array(n*3),color=new Uint8Array(n*3);
 const idx=new Uint8Array(n*4),weight=new Uint8Array(n*4),index=new Uint16Array(tri);
 let base=0,at=0;
 for(const [id,hex] of recipe){
  const {data,count,indices}=parts[id],paint=new T.Color('#'+hex);
  const rgb=paint.toArray().map(x=>Math.round(x*255));
  for(let i=0;i<count;i++){
   const a=i*12,b=base+i;
   for(let k=0;k<3;k++){
    p[b*3+k]=data.getInt16(a+2*k,true)/12000;
    normal[b*3+k]=data.getInt8(a+6+k);
    color[b*3+k]=rgb[k];
   }
   idx[b*4]=data.getUint8(a+9);idx[b*4+1]=data.getUint8(a+10);
   weight[b*4]=data.getUint8(a+11);weight[b*4+1]=255-weight[b*4];
  }
  for(const v of indices)index[at++]=base+v;
  base+=count;
 }
 const g=new T.BufferGeometry();
 for(const [name,array,width,norm] of [['position',p,3,false],['normal',normal,3,true],
   ['color',color,3,true],['skinIndex',idx,4,false],['skinWeight',weight,4,true]]){
  g.setAttribute(name,new T.BufferAttribute(array,width,norm));
 }
 g.setIndex(new T.BufferAttribute(index,1));
 return g;
}
const outfits=catalog.map(merge);
const distant=new Map();
const rest=bones.map(([,x,y])=>matrix().makeTranslation(-x,-y,0));
export function fitCast(actor,style){
 const {root,body,head,arms,legs,cigarette}=actor;
 if(style===2)root.scale.set(1.24,1.07,1.08);
 if(style===1)root.scale.set(1.03,.97,1.02);
 // Retain the existing animation and collision hierarchy. Its old mesh is never drawn.
 root.traverse(o=>{if(o.isMesh)o.visible=false;});
 for(const a of arms)a.group.position.x=a.side*.214;
 for(const leg of legs)leg.hip.position.x=leg.side*.102;
 if(cigarette)actor.tip.position.set(.36,-.1,.052);
 const geometry=outfits[style];
 const skin=new T.SkinnedMesh(geometry,material);
 const joints=bones.map(([name])=>{
  const b=new T.Bone();b.name=name;b.matrixAutoUpdate=false;
  root.add(b);return b;
 });
 skin.bind(new T.Skeleton(joints,joints.map(matrix)),matrix());
 skin.frustumCulled=false;
 root.add(skin);
 const local=matrix(),hidden=matrix().makeScale(0,0,0);
 const midpoint=new T.Quaternion(),hinge=matrix().makeTranslation(0,-.37,0),rotation=matrix();
 const moving=arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist]);
 const before=moving.map(()=>new T.Quaternion());
 function remember(){moving.forEach((node,i)=>before[i].copy(node.quaternion));}
 function followThrough(age){
  const keep=1-T.MathUtils.smoothstep(age,0,.085);
  if(keep>0)moving.forEach((node,i)=>node.quaternion.slerp(before[i],keep));
 }
 const nodes=[body,head];
 for(let i=0;i<2;i++)nodes.push(arms[i].shoulder,arms[i].elbow,arms[i].wrist,legs[i].hip,legs[i].knee);
 nodes.push(cigarette,root);
 function sync(){
  root.updateWorldMatrix(true,false);
  actor.rig.updateMatrixWorld(true);
  local.copy(root.matrixWorld).invert();
  for(let i=0;i<nodes.length;i++){
   const b=joints[i],node=nodes[i];
   if(node===cigarette&&!cigarette?.visible)b.matrix.copy(hidden);
   else b.matrix.multiplyMatrices(local,node.matrixWorld).multiply(rest[i]);
   b.matrixWorldNeedsUpdate=true;
  }
  // Neutral rotation halfway through the bend preserves the elbow silhouette.
  for(let i=0;i<2;i++){
   const a=arms[i],mid=joints[nodes.length+i];
   rotation.makeRotationFromQuaternion(midpoint.identity().slerp(a.elbow.quaternion,.5));
   mid.matrix.multiplyMatrices(local,a.shoulder.matrixWorld)
     .multiply(hinge).multiply(rotation).multiply(rest[nodes.length+i]);
   mid.matrixWorldNeedsUpdate=true;
  }
 }
 // Freeze a single posed copy per style for the background. Keep its index
 // buffer and palette; don't duplicate invisible legacy geometry.
 function background(){
  if(!distant.has(style)){
   actor.smokingPose(.87,0,style);
   hold(actor,style);
   sync();root.updateMatrixWorld(true);
   const g=new T.BufferGeometry(),pos=geometry.attributes.position.clone(),nrm=geometry.attributes.normal.clone();
   const v=vec(),d=vec();
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    d.fromBufferAttribute(nrm,i).add(v);
    skin.applyBoneTransform(i,v);skin.applyBoneTransform(i,d);
    d.sub(v).normalize();
    pos.setXYZ(i,v.x,v.y,v.z);nrm.setXYZ(i,d.x,d.y,d.z);
   }
   g.setIndex(geometry.index);g.setAttribute('position',pos);
   g.setAttribute('color',geometry.attributes.color);g.setAttribute('normal',nrm);
   distant.set(style,g);
  }
  const far=new T.Mesh(distant.get(style),material);
  root.add(far);return far;
 }
 return {skin,sync,background,remember,followThrough};
}

// The elbow points down and slightly forward when raising a hand to the face.
// Preserve the previous torso, head and hip transforms used for contact tests.
function reach(arm,point,pole,angle){
 const down=vec(0,-1,0);
 const d=point.sub(arm.group.position);
 const length=Math.min(d.length(),arm.upper+arm.lower-.002);
 d.normalize();
 pole.addScaledVector(d,-pole.dot(d)).normalize();
 const axis=(arm.upper**2-arm.lower**2+length**2)/(2*length);
 const upper=pole.multiplyScalar(Math.sqrt(Math.max(0,arm.upper**2-axis**2))).addScaledVector(d,axis);
 const lower=d.multiplyScalar(length).sub(upper);
 arm.shoulder.quaternion.setFromUnitVectors(down,upper.normalize());
 arm.elbow.quaternion.copy(arm.shoulder.quaternion).invert().multiply(new T.Quaternion().setFromUnitVectors(down,lower.normalize()));
 arm.wrist.quaternion.setFromUnitVectors(down,lower).invert().multiply(new T.Quaternion().setFromAxisAngle(vec(0,0,1),angle));
}
export function hold(actor,style){
 const phase=actor.smokePhase;
 const lift=phase<.22?T.MathUtils.smoothstep(phase,0,.22):phase<.4?1:1-T.MathUtils.smoothstep(phase,.4,.6);
 const a=actor.arms[1];
 const angle=2.68+lift*.49;
 reach(a,vec(.516,.41,.235).lerp(vec(.316,.579,.283),lift),vec(.63,-1,.26),angle);
 // The tip remains level even as the fingers turn upwards around the filter.
 const cigarette=actor.cigarette;
 cigarette.rotation.set(0,0,.23-angle);
 cigarette.position.set(-.10*Math.sin(.23-angle),-.10+.10*Math.cos(.23-angle),0);
 const free=actor.arms[0];
 free.shoulder.rotation.z=style===2?-.26:-.15;
 free.elbow.rotation.x=style===1?-.49:-.24;
}
export function reaction(t,now){
 const {actor,at,side,strong}=t,age=now-at;
 const {style}=t;
 const peak=style===2?.16:style===1?.117:.135;
 const motion=T.MathUtils.smoothstep(age,.015,peak)*(1-T.MathUtils.smoothstep(age,.25,.59));
 for(const a of actor.arms){
  const trail=side*a.side>0;
  a.shoulder.rotation.z=a.side*(.18+motion*(trail?[1.86,2.18,1.65][style]:[.46,.85,.67][style]));
  a.shoulder.rotation.x=motion*(trail?-.52:.54);
  a.elbow.rotation.x=-.23-(trail?.86:.24)*motion;
  a.wrist.rotation.z=a.side*motion*.22;
 }
 for(const leg of actor.legs){
  const kick=leg.side===side;
  leg.hip.rotation.x+=motion*(kick?-.84:.42)*(strong?1.12:.93);
  leg.hip.rotation.z=leg.side*motion*(kick?.42:.21);
  leg.knee.rotation.x=motion*(kick?.78:.48);
 }
 t.model.followThrough(age);
}
export function passenger(p,now){
 const {actor,source,side,style}=p;
 const age=source.hit?now-source.at:-1;
 const u=T.MathUtils.smoothstep(age,0,style===5?.22:.32),v=1-u;
 const sit=style===4?T.MathUtils.smoothstep(age,.06,.415):0;
 const roll=style===3?Math.max(0,age-.16):0;
 const wave=style===5?T.MathUtils.smoothstep(age,.22,.41):0;
 actor.root.position.set(side*(p.lane+(style===4?0:.24*v)),0,source.z-p.offset-roll*1.6);
 actor.root.rotation.y=-side*(style===3?.59+u*1.84:1.04);
 for(const leg of actor.legs)leg.hip.position.y=.85;
 actor.pose(now,{run:Math.min(1,roll*4)*.64,sit});
 const [right,left]=actor.arms;
 actor.body.rotation.z=side*.065*v;
 if(style===4){
  actor.rig.position.z=.38*(1-sit);
  actor.body.rotation.x=.08+Math.sin(Math.PI*sit)*.20;
 }
 actor.head.rotation.z=side*.11*v;
 actor.head.rotation.x=.12*v+.13*wave*Math.sin(8*age);
 // One continuous gesture with the free hand. The other keeps its prop.
 if(style===5&&v<.001){
  right.shoulder.rotation.z=-.15-wave*(1.95+.26*Math.sin(age*15));
  right.elbow.rotation.x=-.26-wave*.31;
  right.wrist.rotation.z=wave*.23*Math.sin(age*16);
 }else if(v>0){
  reach(right,vec(-.29,-.29,.17).lerp(vec(-.101,.622,.277),v),vec(-.38,-1,.65),-2.79*v);

 }
 if(style===3){
  const handle=vec(.48,.67,0);
  actor.body.updateMatrix();
  actor.rig.updateMatrix();
  handle.applyMatrix4(matrix().multiplyMatrices(actor.rig.matrix,actor.body.matrix).invert());
  handle.y+=.09;
  reach(left,handle,vec(.23,-.1,.97),0);
  left.wrist.quaternion.copy(left.elbow.quaternion).invert().multiply(left.shoulder.quaternion.clone().invert()).multiply(actor.body.quaternion.clone().invert());
 }else if(style===4){
  reach(left,vec(.246,-.21,.15).lerp(vec(.116,.139,.355),sit),vec(.43,-1,-.1),-.41*sit);
  if(sit>0&&v<=0)reach(right,vec(-.29,-.29,.17).lerp(vec(-.106,.135,.345),T.MathUtils.smoothstep(age,.32,.415)),vec(-.43,-1,-.1),.41*sit);
 }else{
  reach(left,vec(.32,.245-.48*wave,.36),vec(.31,-1,-.28),2.88*(1-wave));
 }
 p.model.sync();
}

