import * as T from './vendor/three.r170.min.js';
import {floorTop,fitCircle} from './cover-fit.js?v=15.1.0';

const step=.81;
const slots=[];
for(let row=-7;row<=7;row++){
 for(let column=-7;column<=7;column++){
  slots.push({x:(column+(row%2===0?0:.5))*step,z:row*step*Math.sqrt(3)/2});
 }
}
slots.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
const overflow=[];
for(let row=-11;row<=11;row++)for(let column=-11;column<=11;column++){
 if(Math.abs(row)<=7&&Math.abs(column)<=7)continue;
 overflow.push({x:(column+(row%2===0?0:.5))*step,z:row*step*Math.sqrt(3)/2});
}
slots.push(...overflow.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)));
const tint={skin:'#e4b084',shoe:'#465465',pants:'#67747e'};
const coats=['#dca33c','#b46353','#cb8750'];
const pieces=[
 {at:[0,1.30,.02],size:[.179,.204,.169],color:'skin'},
 {at:[0,.91,0],size:[.211,.294,.157],color:'coat'},
 {at:[-.242,.83,0],size:[.071,.228,.077],roll:-.30,color:'coat'},
 {at:[.242,.83,0],size:[.071,.228,.077],roll:.30,color:'coat'},
 {at:[-.305,.655,.01],size:[.068,.079,.068],color:'skin'},
 {at:[.305,.655,.01],size:[.068,.079,.068],color:'skin'},
 {at:[-.094,.392,0],size:[.088,.270,.097],color:'pants'},
 {at:[.094,.392,0],size:[.088,.270,.097],color:'pants'},
 {at:[-.097,.159,.052],size:[.092,.082,.146],color:'shoe'},
 {at:[.097,.159,.052],size:[.092,.082,.146],color:'shoe'},
];
const geometry=new T.SphereGeometry(1,10,7);
const material=new T.MeshStandardMaterial({color:'#ffffff',roughness:.63});
const matrixNode=new T.Object3D();
const child=new T.Object3D();

function ellipsoidBounds(matrix){
 const e=matrix.elements;
 const dx=Math.hypot(e[0],e[4],e[8]),dy=Math.hypot(e[1],e[5],e[9]),dz=Math.hypot(e[2],e[6],e[10]);
 return new T.Box3(new T.Vector3(e[12]-dx,e[13]-dy,e[14]-dz),new T.Vector3(e[12]+dx,e[13]+dy,e[14]+dz));
}

export class ResultFigures{
 constructor(scene,capacity){
  this.group=new T.Group();
  scene.add(this.group);
  this.batches=pieces.map(piece=>{
   const mesh=new T.InstancedMesh(geometry,material,capacity);
   this.group.add(mesh);
   return {piece,mesh};
  });
  this.transforms=[];
  this.reset();
 }

 reset(){
  this.group.visible=false;
  this.subjects=[];
  for(const {mesh} of this.batches)mesh.count=0;
 }

 prepare(entries,z){
  this.reset();
  this.group.position.z=z;
  this.subjects=entries.map((entry,i)=>{
   const slot=slots[i];
   const phase=(i+2)*2.39996323;
   const horizontal=phase*.72;
   const x=slot.x*.966-slot.z*.259+Math.sin(phase)*.047;
   const localZ=slot.x*.259+slot.z*.966+Math.cos(phase*1.8)*.041;
   const posture=i%5;
   const lean=posture===0?.35:posture===3?.91:1.21+(i%3)*.079;
   matrixNode.position.set(x,0,localZ+z);
   matrixNode.rotation.set((posture===0?-.30:.18)*Math.sin(phase),horizontal,Math.cos(phase)>0?lean:-lean,'YXZ');
   matrixNode.scale.setScalar(.43+(i%3)*.013);
   matrixNode.updateMatrix();
   const bounds=new T.Box3();
   this.transforms.length=0;
   for(const {piece} of this.batches){
    child.position.fromArray(piece.at).y-=.70;
    // Alternate bent legs give the dropped figures some variation without overlap.
    if(piece.color==='pants'||piece.color==='shoe'){
     child.position.z+=(piece.at[0]<0?1:-1)*.092*Math.sin(phase);
     child.position.y+=posture===3?.046:0;
    }
    child.rotation.set(piece.color==='pants'?Math.sin(phase)*.27:0,0,piece.roll??0);
    child.scale.fromArray(piece.size);
    child.updateMatrix();
    const matrix=new T.Matrix4().multiplyMatrices(matrixNode.matrix,child.matrix);
    bounds.union(ellipsoidBounds(matrix));
    this.transforms.push(matrix);
   }
   const y=floorTop-bounds.min.y;
   for(const [j,{piece,mesh}] of this.batches.entries()){
    const matrix=this.transforms[j];
    matrix.elements[13]+=y;
    matrix.elements[14]-=z;
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,new T.Color(piece.color==='coat'?coats[entry.pose%3]:tint[piece.color]));
   }
   bounds.translate(new T.Vector3(0,y,0));
   return {id:entry.id,bounds};
  });
  for(const {mesh} of this.batches){
   mesh.count=this.subjects.length;
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   mesh.computeBoundingSphere();
  }
  return fitCircle(this.subjects,0,z);
 }
}
