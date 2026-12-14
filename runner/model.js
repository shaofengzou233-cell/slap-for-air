import * as T from '../vendor/three.r170.min.js';
import {bones,meshes} from './skin.js?v=19.1.0';

function unpack([name,n,packed]){
 const raw=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
 const dv=new DataView(raw.buffer),p=new Float32Array(3*n),normal=new Int8Array(3*n);
 const idx=new Uint8Array(4*n),weights=new Uint8Array(4*n);
 for(let i=0;i<n;i++){
  const a=i*18;
  for(let k=0;k<3;k++){
   p[i*3+k]=dv.getInt16(a+k*2,true)/12000;
   normal[i*3+k]=dv.getInt8(a+6+k);
  }
  idx.set(raw.subarray(a+9,a+13),i*4);
  weights.set(raw.subarray(a+13,a+17),i*4);
 }
 const g=new T.BufferGeometry();
 g.name=name;
 g.setAttribute('position',new T.BufferAttribute(p,3));
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
 g.setAttribute('skinIndex',new T.BufferAttribute(idx,4));
 g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
 g.setIndex(new T.BufferAttribute(new Uint16Array(raw.buffer,18*n),1));
 return g;
}
const skins=meshes.map(unpack);
const mint=new T.MeshPhongMaterial({color:0x42dabb,shininess:24,specular:0x334741});
const orange=new T.MeshPhongMaterial({color:0xff9028,shininess:23,specular:0x483222});
const vec=(...a)=>new T.Vector3(...a);
const mat=()=>new T.Matrix4();
const trans=(...a)=>mat().makeTranslation(...a);
const qi=()=>new T.Quaternion();
const restPalm=s=>trans(.77*s,1.44,0).multiply(mat().makeRotationZ(s*Math.PI/2)).scale(vec(s*1.15,1.15,1.15)).invert();
const handRest=[restPalm(-1),restPalm(1)];
const sat=T.MathUtils.smoothstep;
export function dressRunner(actor,{alignHands=false}={}){
 const {root,body,head}=actor;
 actor.surface.visible=false;
 for(const arm of actor.arms)arm.hand.visible=false;
 const joints=bones.map(name=>{
  const bone=new T.Bone();bone.name=name;bone.matrixAutoUpdate=false;
  root.add(bone);return bone;
 });
 const skeleton=new T.Skeleton(joints,joints.map(mat));
 const joint=Object.fromEntries(joints.map(j=>[j.name,j.matrix]));
 const palms=[];
 for(const g of skins){
  const skin=new T.SkinnedMesh(g,g.name==='Mint'?mint:orange);
  skin.name=g.name;skin.frustumCulled=false;
  skin.bind(skeleton,mat());root.add(skin);
  if(g.name!=='Mint')palms.push(skin);
 }
 const inverse=mat(),local=node=>mat().multiplyMatrices(inverse,node.matrixWorld);
 const point=node=>vec().setFromMatrixPosition(local(node));
 function set(name,m){joint[name].copy(m)}
 const restDown=vec(0,-1,0);
 // Smooth central bend, straight along the ends. Positions and tangents share the
 // same quadratic fillet so a knee doesn't open up or produce a bony outline.
 function bend(name,start,middle,end,side,arm,radial=1){
  const n=arm?5:6;
  const a=middle.clone().sub(start),b=end.clone().sub(middle);
  const extent=arm?.60:.816;
  const axis=arm?vec(side,0,0):restDown;
  const anchor=arm?vec(.17*side,1.44,0):vec(.108*side,.9,0);
  for(let j=0;j<=n;j++){
   const t=j/n,r=arm?.32:.27;
   const f=T.MathUtils.clamp((t-.5+r)/(2*r),0,1);
   const m=t>=.5+r?2*t-1:2*r*f*f;
   const center=start.clone().addScaledVector(a,2*t-m).addScaledVector(b,m);
   const tangent=a.clone().lerp(b,f);
   // The outer thigh follows the lower portion of the torso before bending.
   if(!arm&&j<2){
    const blend=j===0?.82:.17;
    tangent.lerp(vec(0,-.408,-.038),blend);
   }
   const scale=tangent.length()*2/extent;
   const rot=qi().setFromUnitVectors(axis,tangent.normalize());
   const thickness=1+(radial-1)*(.68+.32*sat(t,.34,1));
   const stretch=arm?vec(scale,thickness,thickness):vec(1,scale,1);
   const pivot=anchor.clone().addScaledVector(axis,extent*t);
   set(name+j,mat().compose(center,rot,stretch).multiply(trans(-pivot.x,-pivot.y,-pivot.z)));
  }
 }
 function sync(ready=0,swings=[],air=0,phase=null,lockHands=false){
  const wear=alignHands&&Boolean(actor.cosmeticGlove||actor.gloves);
  if(alignHands){
   for(const arm of actor.arms)arm.hand.visible=wear;
   for(const palm of palms)palm.visible=!wear;
  }
  root.updateMatrixWorld(true);
  inverse.copy(root.matrixWorld).invert();
  set('Core',local(body).multiply(trans(0,-1.03,0)));
  set('Dome',local(head).multiply(trans(0,-1.67,0)));
  for(let i=0;i<2;i++){
   const a=actor.arms[i],s=a.side,key=i?'L':'R',leg=actor.legs[i];
   const hip=point(leg.hip),knee=point(leg.knee);
   const ankle=vec(0,-.407,0).applyMatrix4(local(leg.knee));
   hip.lerp(vec(s*.108,.9,0).applyMatrix4(joint.Core),.81);
   if(!alignHands&&phase!==null&&air===0){
    const u=(phase/(Math.PI*2)+(s>0?.5:0))%1;
    const inFlight=Math.max(0,Math.sin(Math.PI*(u-.46)/.54));
    const stroke=Math.cos(Math.PI*2*u);
    ankle.z+=.24*stroke-.22*inFlight;
    ankle.y+=.23*inFlight+.053*stroke*stroke;
    knee.z+=.12*stroke+.09*inFlight;
    ankle.x+=s*.06;
    knee.x+=s*.03;
    knee.y+=.08*inFlight;
   }
   bend(key+'Leg',hip,knee,ankle,s,false);
   const start=point(a.shoulder),elbow=point(a.elbow),wrist=point(a.wrist);
   // Idle silhouette is compact. At contact the displayed glove uses the
   // unmodified wrist transform, including the temporary power-up scale.
   const swing=swings[1-i];
   const reach=Math.max(sat(ready,.04,.70),.4*sat(air,0,.32),swing?1-sat(swing.age,swing.impact+.014,swing.duration):0);
   const length=(wear||lockHands)?1:.46+.54*reach;
   elbow.lerpVectors(start,elbow,length);
   wrist.lerpVectors(start,wrist,length);
   const strength=actor.temporaryPalm||1;
   bend(key+'Arm',start,elbow,wrist,s,true,1+.25*reach+.38*(strength-1));
   const m=local(a.hand).setPosition(wrist);
   const glove=(wear||lockHands)?1:.56+.44*reach;
   m.scale(vec(glove,glove,glove));
   set(key+'Palm',m.multiply(handRest[i]));
  }
  for(const bone of joints)bone.matrixWorldNeedsUpdate=true;
 }
 return sync;
}

