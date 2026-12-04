import * as T from './vendor/three.r170.min.js';

export const floorTop=.038;
export const domeAspect=.63;

function envelopeDistance(box,x,z){
 const dx=Math.max(Math.abs(box.min.x-x),Math.abs(box.max.x-x));
 const dz=Math.max(Math.abs(box.min.z-z),Math.abs(box.max.z-z));
 return Math.hypot(dx,Math.max(0,box.max.y-floorTop)/domeAspect,dz);
}

export function boxMetric(box,field){
 return (envelopeDistance(box,field.x,field.z)/field.r)**2;
}

export function fitCircle(subjects,x,z){
 const r=Math.max(2.03,...subjects.map(({bounds})=>envelopeDistance(bounds,x,z)+.31));
 return {x,z,r,h:r*domeAspect};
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
