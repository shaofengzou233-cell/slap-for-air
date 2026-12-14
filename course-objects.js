import {T,box,mat,mergeColored} from './world.js?v=18.0.0';
import {obstacleAt} from './second-chapter.js?v=17.0.0';

function columnBox({halfX:x,halfZ:z,corner:r},height,material){
 const shape=new T.Shape();
 shape.moveTo(-x+r,-z);shape.lineTo(x-r,-z);shape.quadraticCurveTo(x,-z,x,-z+r);
 shape.lineTo(x,z-r);shape.quadraticCurveTo(x,z,x-r,z);
 shape.lineTo(-x+r,z);shape.quadraticCurveTo(-x,z,-x,z-r);
 shape.lineTo(-x,-z+r);shape.quadraticCurveTo(-x,-z,-x+r,-z);
 const geometry=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:4});
 geometry.rotateX(-Math.PI/2);
 return new T.Mesh(geometry,material);
}

export function setCourseObjects(world,obstacles=[]){
 for(const item of world.courseObjects??[]){
  item.root.removeFromParent();
  item.root.traverse(node=>{if(node.isMesh)node.geometry.dispose();});
  item.column?.material.dispose();
  if(item.worker)world.removeActor(item.worker);
 }
 world.courseObjects=obstacles.filter(item=>item.kind!=='lift').map(obstacle=>{
  const root=new T.Group();
  const {kind,halfX,height,halfZ}=obstacle;
  let worker=null,column=null;
  if(kind==='case'){
   const count=obstacle.joinedCases??1,width=halfX*2/count;
   for(let i=0;i<count;i++){
    const x=-halfX+(i+.5)*width;
    box(root,x,height/2,0,width,height,halfZ*2,['#567486','#78685e','#507a80'][i%3]);
    for(const side of [-1,1])box(root,x+width*.305*side,height+.007,0,.115,.014,halfZ*1.97,'#efbf63');
    box(root,x,height+.025,0,.36,.045,.081,'#263e4d');
   }
  }else if(kind==='column'){
   column=columnBox(obstacle,height-.23,mat('#9ab0b8').clone());
   column.position.y=.23;column.material.transparent=true;
   root.add(column,columnBox(obstacle,.23,mat('#607988')));
   const stripes=new T.Group();
   box(stripes,0,.80,halfZ+.002,halfX*1.68,.11,.018,'#cfb270');
   box(stripes,0,.80,-halfZ-.002,halfX*1.68,.11,.018,'#cfb270');
   mergeColored(stripes);root.add(stripes);
  }else if(kind==='seat'){
   box(root,0,.41,0,halfX*2,.20,halfZ*2,'#587d92');
   box(root,0,.87,0,.16,.71,halfZ*2,'#517c94');
   for(const z of [-halfZ+.24,halfZ-.24])box(root,0,.22,z,halfX*1.72,.40,.13,'#728994');
  }else{
   box(root,0,.32,0,2.14,.18,1.11,'#4e7677');
   box(root,-.82,.55,0,.075,.42,1.08,'#52737d');
   box(root,.80,.57,0,.075,.47,1.08,'#52737d');
   for(const x of [-.78,.78])for(const z of [-.49,.49])box(root,x,.15,z,.30,.29,.21,'#3b454b');
   for(const [x,y,z,w,h,depth,color] of [[-.44,.65,-.13,.73,.51,.64,'#ac6641'],
    [.33,.69,.12,.66,.59,.68,'#ceaa60'],[-.35,1.06,-.1,.64,.29,.54,'#577b91']]){
    box(root,x,y,z,w,h,depth,color);
    box(root,x,y+h*.51,z,w*.30,.045,depth*.20,'#425059');
   }
   worker=world.addActor('staff',obstacle.x,obstacle.z);
   worker.root.scale.setScalar(.82);
  }
  if(!column)mergeColored(root);
  world.scene.add(root);
  return {root,obstacle,worker,column};
 });
 poseCourseObjects(world,0,4);
}

export function poseCourseObjects(world,time,runnerZ,runnerX=0){
 for(const {root,obstacle,worker,column} of world.courseObjects??[]){
  const {x,z}=obstacleAt(obstacle,time);
  const visible=runnerZ-z<42&&runnerZ-z>-13;
  root.position.set(x,0,z);root.visible=visible;
  if(column){
   const behind=z-runnerZ,back=Math.max(1,world.camera.position.z-runnerZ);
   const sightX=T.MathUtils.lerp(runnerX,world.camera.position.x,T.MathUtils.clamp(behind/back,0,1));
   const view=(1-T.MathUtils.smoothstep(Math.abs(x-sightX),.67,1.45))*
    T.MathUtils.smoothstep(behind,-.65,.82)*(1-T.MathUtils.smoothstep(behind,back-.45,back+1));
   column.material.opacity=1-.88*view;
   column.material.depthWrite=view<.02;
  }
  if(!worker)continue;
  const {from,to,start,end}=obstacle.travel;
  const direction=Math.sign(to-from);
  worker.root.position.set(x-direction*.96,0,z+.23);
  worker.root.rotation.y=direction*Math.PI/2;
  worker.pose(time,{run:time>=start&&time<end?.60:0,staff:.8});
  worker.root.visible=visible;
 }
}
