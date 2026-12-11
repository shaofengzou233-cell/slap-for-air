import * as T from './vendor/three.r170.min.js';

const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tetrahedra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
const cache=new Map();
const paintPalette=new Map();
function tint(hex){
 if(!paintPalette.has(hex))paintPalette.set(hex,new T.Color(hex));
 return paintPalette.get(hex);
}

function signedDistance(x,y,z,part){
 const m=part.inverse;
 const px=m[0]*x+m[4]*y+m[8]*z+m[12],py=m[1]*x+m[5]*y+m[9]*z+m[13],pz=m[2]*x+m[6]*y+m[10]*z+m[14];
 const distance=part.block?Math.pow(Math.abs(px)**5+Math.abs(py)**5+Math.abs(pz)**5,.2):
  part.roundTip?Math.hypot(px,Math.sign(py)*Math.pow(Math.abs(py),1.42),pz):Math.hypot(px,py,pz);
 return (distance-1)*part.radius;
}

function surfaceColor(id,x,y,z,base){
 if(id==='boxing'&&z>.047&&y<-.12&&y>-.32){
  const u=x-.033,v=y+.229;
  if((v>0&&u>-.022-v*.35&&u<.017+v*.53)||(v<=0&&u>-.015+v*.61&&u<.027+v*.47))return tint('#fff4db');
 }
 if(id==='tiger'&&y<-.075&&y>-.315){
  const stripe=Math.sin((y+(Math.abs(x)*.45)**1.45)*98);
  if(stripe>.50&&(z<-.020||Math.abs(x)>.093))return tint('#4a281e');
 }
 if(id==='oven'&&y<-.075&&Math.abs(z)>.038){
  const u=Math.floor((x+y)*17),v=Math.floor((x-y)*17);
  return tint((u+v)%2===0?'#f2a16b':'#ffd3a1');
 }
 if(id==='baseball'&&z>.035&&y<-.077&&y>-.31){
  const edge=Math.hypot((x-.015)/.145,(y+.19)/.17);
  if(edge>.74&&edge<1.05&&Math.cos(Math.atan2(y+.19,x-.015)*23)>.05)return tint('#edb879');
 }
 return base;
}

export function gloveShell(id,parts,{blend=.027,paint=surfaceColor,field,base,resolution=[44,60,26]}={}){
 if(cache.has(id))return cache.get(id);
 const shapes=parts.map(mesh=>{
  mesh.updateMatrix();
  return {inverse:mesh.matrix.clone().invert().elements,radius:Math.min(mesh.scale.x,mesh.scale.y,mesh.scale.z),color:mesh.material.color,...mesh.userData};
 });
 const sample=field??((x,y,z)=>{
  let d=Infinity;
  for(const part of shapes){
   const next=signedDistance(x,y,z,part),seam=Math.max(0,blend-Math.abs(d-next))/blend;
   d=Math.min(d,next)-seam*seam*blend*.25;
  }
  return d;
 });
 const n=resolution,start=[-.30,-.52,-.16],step=[.60/n[0],.73/n[1],.32/n[2]];
 const stride=n[0]+1,slice=stride*(n[1]+1);
 const points=[],values=[];
 for(let k=0;k<=n[2];k++)for(let j=0;j<=n[1];j++)for(let i=0;i<=n[0];i++){
  const point=new T.Vector3(start[0]+i*step[0],start[1]+j*step[1],start[2]+k*step[2]);
  points.push(point);values.push(sample(point.x,point.y,point.z));
 }
 const positions=[],colors=[],normals=[],indices=[],edges=new Map();
 function intersection(a,b){
  const key=Math.min(a,b)*points.length+Math.max(a,b);
  if(edges.has(key))return edges.get(key);
  const p=points[a].clone().lerp(points[b],values[a]/(values[a]-values[b]));
  const {x,y,z}=p,eps=.002;
  const normal=new T.Vector3(sample(x+eps,y,z)-sample(x-eps,y,z),
   sample(x,y+eps,z)-sample(x,y-eps,z),sample(x,y,z+eps)-sample(x,y,z-eps)).normalize();
  let nearest=Infinity,color=base??shapes[0].color;
  for(const part of shapes){
   const d=signedDistance(x,y,z,part);
   if(d<nearest){nearest=d;color=part.color;}
  }
  color=paint(id,x,y,z,color);
  const index=positions.length/3;
  positions.push(x,y,z);normals.push(normal.x,normal.y,normal.z);colors.push(color.r,color.g,color.b);
  edges.set(key,index);return index;
 }
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3(),normal=new T.Vector3();
 function triangle(i,j,k){
  a.fromArray(positions,i*3);b.fromArray(positions,j*3);c.fromArray(positions,k*3);
  ab.subVectors(b,a);ac.subVectors(c,a);normal.fromArray(normals,i*3);
  indices.push(i,...(ab.cross(ac).dot(normal)>0?[j,k]:[k,j]));
 }
 for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++){
  const vertices=corners.map(([dx,dy,dz])=>i+dx+(j+dy)*stride+(k+dz)*slice);
  const mask=vertices.reduce((sum,index)=>sum+(values[index]<0?1:0),0);
  if(mask===0||mask===8)continue;
  for(const tet of tetrahedra){
   const inside=[],outside=[];
   for(const corner of tet)(values[vertices[corner]]<0?inside:outside).push(vertices[corner]);
   if(!inside.length||!outside.length)continue;
   if(inside.length===1||outside.length===1){
    const [first,rest]=inside.length===1?[inside,outside]:[outside,inside];
    triangle(...rest.map(other=>intersection(first[0],other)));
   }else{
    const p=intersection(inside[0],outside[0]),q=intersection(inside[0],outside[1]);
    const r=intersection(inside[1],outside[0]),s=intersection(inside[1],outside[1]);
    triangle(p,q,r);triangle(q,s,r);
   }
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);geometry.computeBoundingSphere();
 cache.set(id,geometry);
 return geometry;
}
