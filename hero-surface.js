import * as T from './vendor/three.r170.min.js';

let sharedGeometry;
const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tetrahedra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
const soften=(a,b,k)=>{
 const mix=Math.max(k-Math.abs(a-b),0);
 return Math.min(a,b)-mix*mix/(4*k);
};

function tube(a,b,ra,rb,bone){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length2=dx*dx+dy*dy+dz*dz;
 return {bone,distance(x,y,z){
  const t=T.MathUtils.clamp(((x-a.x)*dx+(y-a.y)*dy+(z-a.z)*dz)/length2,0,1);
  return Math.hypot(x-a.x-t*dx,y-a.y-t*dy,z-a.z-t*dz)-T.MathUtils.lerp(ra,rb,t);
 }};
}
function oval(p,sx,sy,sz,bone){
 return {bone,distance:(x,y,z)=>(Math.hypot((x-p.x)/sx,(y-p.y)/sy,(z-p.z)/sz)-1)*Math.min(sx,sy,sz)};
}

function surface(pieces){
 const field=(x,y,z)=>pieces.reduce((d,part)=>soften(d,part.distance(x,y,z),part.blend??.061),Infinity);
 const step=.046,min=[-1.43,-.055,-.27],nx=64,ny=52,nz=14,n=nx*ny*nz;
 const values=new Float32Array(n);
 const index=(x,y,z)=>(z*ny+y)*nx+x;
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  values[index(x,y,z)]=field(min[0]+x*step,min[1]+y*step,min[2]+z*step);
 }
 const verts=[],indices=[],skinIndices=[],skinWeights=[],normals=[],edges=new Map();
 const at=(i,axis)=>min[axis]+step*(axis===0?i%nx:axis===1?Math.floor(i/nx)%ny:Math.floor(i/(nx*ny)));
 function crossing(a,b){
  const key=Math.min(a,b)*n+Math.max(a,b),found=edges.get(key);
  if(found!==undefined)return found;
  const t=values[a]/(values[a]-values[b]);
  const x=T.MathUtils.lerp(at(a,0),at(b,0),t),y=T.MathUtils.lerp(at(a,1),at(b,1),t),
   z=T.MathUtils.lerp(at(a,2),at(b,2),t),id=verts.length/3;
  verts.push(x,y,z);
  const h=.005,normal=new T.Vector3(field(x+h,y,z)-field(x-h,y,z),field(x,y+h,z)-field(x,y-h,z),field(x,y,z+h)-field(x,y,z-h)).normalize();
  normals.push(...normal);
  const closest=pieces.map(p=>[p.bone,p.distance(x,y,z)]).sort((p,q)=>p[1]-q[1]);
  const weights=new Map();
  for(const [bone,d] of closest){
   const weight=1-(d-closest[0][1])/.13;
   if(weight<=0)break;
   weights.set(bone,(weights.get(bone)??0)+weight*weight);
  }
  const four=[...weights].sort((p,q)=>q[1]-p[1]).slice(0,4);
  const sum=four.reduce((total,entry)=>total+entry[1],0);
  for(let i=0;i<4;i++){
   skinIndices.push(four[i]?.[0]??0);
   skinWeights.push((four[i]?.[1]??0)/sum);
  }
  edges.set(key,id);
  return id;
 }
 function triangle(a,b,c){
  const ia=a*3,ib=b*3,ic=c*3;
  const ux=verts[ib]-verts[ia],uy=verts[ib+1]-verts[ia+1],uz=verts[ib+2]-verts[ia+2];
  const vx=verts[ic]-verts[ia],vy=verts[ic+1]-verts[ia+1],vz=verts[ic+2]-verts[ia+2];
  const outward=(uy*vz-uz*vy)*normals[ia]+(uz*vx-ux*vz)*normals[ia+1]+(ux*vy-uy*vx)*normals[ia+2];
  indices.push(a,outward>=0?b:c,outward>=0?c:b);
 }
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const ids=corners.map(([dx,dy,dz])=>index(x+dx,y+dy,z+dz));
  const mask=ids.reduce((bits,i,k)=>bits|((values[i]<0?1:0)<<k),0);
  if(mask===0||mask===255)continue;
  for(const tetra of tetrahedra){
   const inside=[],outside=[];
   for(const bit of tetra)(mask&(1<<bit)?inside:outside).push(ids[bit]);
   if(!inside.length||!outside.length)continue;
   if(inside.length===2){
    const [a,b]=inside,[c,d]=outside;
    triangle(crossing(a,c),crossing(a,d),crossing(b,c));
    triangle(crossing(a,d),crossing(b,d),crossing(b,c));
   }else{
    const [single]=inside.length===1?inside:outside;
    const other=inside.length===1?outside:inside;
    triangle(crossing(single,other[0]),crossing(single,other[1]),crossing(single,other[2]));
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));
 geo.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4));
 geo.setIndex(indices);
 return geo;
}

// One watertight surface follows the existing gameplay skeleton from head to toes.
// Palms stay on the original wrist joints, with their original hit volumes.
export function makeHeroSurface(actor,material){
 const {root,body,head,arms,legs}=actor;
 for(const arm of arms)arm.shoulder.rotation.z=arm.side*1.38;
 for(const leg of legs)leg.hip.rotation.z=leg.side*.16;
 root.updateMatrixWorld(true);
 const local=(node,x=0,y=0,z=0)=>root.worldToLocal(node.localToWorld(new T.Vector3(x,y,z)));
 const bones=[body,head];
 const v=(x,y,z=0)=>new T.Vector3(x,y,z);
 const parts=[
  tube(v(0,.98),v(0,1.32),.104,.124,0),
  tube(v(0,1.30),v(0,1.47),.124,.112,0),
  tube(v(0,1.44),v(0,1.70),.085,.068,0),
  oval(local(head,0,.103),.204,.244,.189,1),
 ];
 for(const arm of arms){
  const bone=bones.length;
  bones.push(arm.shoulder,arm.elbow,arm.wrist);
  parts.push({...tube(local(arm.shoulder,0,.039),local(arm.elbow),.078,.060,bone),blend:.047});
  parts.push({...tube(local(arm.elbow),local(arm.wrist,0,.067),.060,.054,bone+1),blend:.039});
  parts.push(tube(local(arm.wrist,0,.105),local(arm.wrist,0,-.006),.053,.055,bone+2));
 }
 for(const leg of legs){
  const bone=bones.length;
  bones.push(leg.hip,leg.knee);
  parts.push({...tube(local(leg.hip,-leg.side*.032,.105),local(leg.knee),.070,.058,bone),blend:.036});
  parts.push({...tube(local(leg.knee),local(leg.knee,0,-.407),.058,.050,bone+1),blend:.031});
  parts.push({...oval(local(leg.knee,0,-.414,.063),.075,.064,.125,bone+1),blend:.041});
 }
 sharedGeometry??=surface(parts);
 const mesh=new T.SkinnedMesh(sharedGeometry,material);
 root.add(mesh);
 root.updateMatrixWorld(true);
 mesh.bind(new T.Skeleton(bones));
 mesh.frustumCulled=false;
 return mesh;
}
