import * as T from './vendor/three.r170.min.js';

export const coverShape=Object.freeze({x:.24,y:.70,z:.19});
export const floorTop=.038;

export function capMetric(x,y,z){
 const axis=(n,r)=>Math.max(0,Math.abs(n)-(1-r))/r;
 return axis(x,coverShape.x)**2+axis(y,coverShape.y)**2+axis(z,coverShape.z)**2;
}

export function boxMetric(box,field){
 return capMetric(
  Math.max(Math.abs(box.min.x-field.x),Math.abs(box.max.x-field.x))/field.rx,
  Math.max(0,box.max.y-floorTop)/field.h,
  Math.max(Math.abs(box.min.z-field.z),Math.abs(box.max.z-field.z))/field.rz,
 );
}

export function fitCover(subjects,x,exitZ){
 // The bay stays recognizable on partial and zero-hit runs. Expand it using
 // the actual settled bounds, including caps, hands and shoes.
 const area=new T.Box3(new T.Vector3(x-1.38,floorTop,exitZ+.37),new T.Vector3(x+1.38,1.4,exitZ+9.35));
 for(const {bounds} of subjects)area.union(bounds);
 const center=area.getCenter(new T.Vector3());
 const size=area.getSize(new T.Vector3());
 const field={x:center.x,z:center.z,rx:(size.x*.5+.23)/.91,rz:(size.z*.5+.32)/.92,h:Math.max(2.73,(area.max.y-floorTop)/.54)};
 return field;
}

const vertex=new T.Vector3(),piece=new T.Box3(),armBounds=new T.Box3();
export function posedBounds(actor,out=new T.Box3()){
 // Culling is for rendering only. Inspect the real visible meshes and skin
 // deformation independent of whether the actor is in the current camera.
 actor.root.updateWorldMatrix(true,false);
 // SkinnedMesh.updateMatrixWorld also refreshes the inverse bind transform.
 // updateWorldMatrix alone leaves that transform from the previous pose.
 actor.root.updateMatrixWorld(true);
 out.makeEmpty();
 actor.root.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.visible||mesh.parent===actor.cigarette&&!actor.cigarette.visible)return;
  if(mesh.isSkinnedMesh){
   armBounds.makeEmpty();
   const positions=mesh.geometry.attributes.position;
   for(let i=0;i<positions.count;i++)armBounds.expandByPoint(mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld));
   out.union(armBounds);
  }else{
   if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
   piece.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
   // Use the actual lower silhouette for the floor, since a rotated local
   // bounding box can put an empty corner below the shoe or sleeve.
   const position=mesh.geometry.attributes.position;
   const matrix=mesh.matrixWorld.elements;
   let low=Infinity,high=-Infinity;
   for(let i=0;i<position.count;i++){
    const y=matrix[1]*position.getX(i)+matrix[5]*position.getY(i)+matrix[9]*position.getZ(i)+matrix[13];
    low=Math.min(low,y);high=Math.max(high,y);
   }
   piece.min.y=low;piece.max.y=high;
   out.union(piece);
  }
 });
 return out;
}
