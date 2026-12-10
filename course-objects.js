import {T,box,mergeColored} from './world.js?v=16.2.0';
import {obstacleAt} from './second-chapter.js?v=16.2.0';

export function setCourseObjects(world,obstacles=[]){
 for(const item of world.courseObjects??[]){
  item.root.removeFromParent();
  item.root.traverse(node=>{if(node.isMesh)node.geometry.dispose();});
  if(item.worker)world.removeActor(item.worker);
 }
 world.courseObjects=obstacles.filter(item=>item.kind!=='lift').map(obstacle=>{
  const root=new T.Group();
  const {kind,halfX,height,halfZ}=obstacle;
  let worker=null;
  if(kind==='case'){
   box(root,0,height/2,0,halfX*2,height,halfZ*2,'#567486');
   for(const side of [-1,1])box(root,halfX*.61*side,height+.007,0,.115,.014,halfZ*1.97,'#efbf63');
   box(root,0,height+.025,0,.36,.045,.081,'#263e4d');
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
  mergeColored(root);
  world.scene.add(root);
  return {root,obstacle,worker};
 });
 poseCourseObjects(world,0,4);
}

export function poseCourseObjects(world,time,runnerZ){
 for(const {root,obstacle,worker} of world.courseObjects??[]){
  const {x,z}=obstacleAt(obstacle,time);
  const visible=runnerZ-z<42&&runnerZ-z>-13;
  root.position.set(x,0,z);root.visible=visible;
  if(!worker)continue;
  const {from,to,start,end}=obstacle.travel;
  const direction=Math.sign(to-from);
  worker.root.position.set(x-direction*.96,0,z+.23);
  worker.root.rotation.y=direction*Math.PI/2;
  worker.pose(time,{run:time>=start&&time<end?.60:0,staff:.8});
  worker.root.visible=visible;
 }
}
