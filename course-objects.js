import {T,box,mat,mergeColored} from './world.js?v=18.0.0';
import {obstacleAt} from './second-chapter.js?v=17.0.0';
import {gatePose,SERVICE_GATE} from './warning-gate.js?v=20.5.2';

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

function springModel(root,obstacle){
 const {halfX,halfZ,height}=obstacle;
 const body=columnBox(obstacle,.27,mat('#f38a28'));
 const springs=[];
 root.add(body);
 for(const x of [-.66,.66]){
  const points=Array.from({length:49},(_,i)=>{
   const angle=i/48*Math.PI*8;
   return new T.Vector3(x+Math.cos(angle)*.145,.16+.27*i/48,Math.sin(angle)*.145);
  });
  const spring=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),48,.038,5,false),mat('#dae4e5'));
  springs.push(spring);
  root.add(spring);
 }
 const deck=columnBox({...obstacle,halfX:halfX-.04,halfZ:halfZ-.04},.125,mat('#ffac3b'));
 deck.position.y=height-.125;root.add(deck);
 const arrowY=height+.011;
 box(root,0,arrowY,.07,.15,.023,.49,'#fff3c2');
 const left=box(root,-.152,arrowY,-.176,.14,.023,.34,'#fff3c2');
 const right=box(root,.152,arrowY,-.176,.14,.023,.34,'#fff3c2');
 left.rotation.y=-Math.PI/4;right.rotation.y=Math.PI/4;
 for(const x of [-.78,.78])box(root,x,.095,halfZ+.014,.34,.09,.07,'#705346');
 mergeColored(root);
 body.geometry.dispose();deck.geometry.dispose();
 for(const spring of springs)spring.geometry.dispose();
}

function gateModel(root){
 const length=SERVICE_GATE.length;
 box(root,0,.91,0,.41,1.82,.47,'#343e4a');
 box(root,0,.11,0,.46,.22,.56,'#566674');
 box(root,0,1.87,0,.38,.12,.36,'#5e2630');
 const rail=new T.Group();
 box(rail,length/2,1.10,0,length,.82,.27,'#a92c33');
 const count=14,tile=(length-.09)/count;
 for(let i=0;i<count;i++){
  box(rail,.045+(i+.5)*tile,1.10,0,tile,.68,.35,i%2?'#f8f4e9':'#f04c4b');
 }
 for(const side of [-1,1]){
  const tip=length-.42,z=side*.195;
  box(rail,tip,1.105,z,.78,.74,.105,'#611f2b');
  for(const turn of [-1,1]){
   const cross=box(rail,tip,1.105,z+side*.055,.58,.12,.014,'#fff3e3');
   cross.rotation.z=turn*Math.PI/4;
  }
 }
 mergeColored(rail);
 return rail;
}

export function setCourseObjects(world,obstacles=[]){
 for(const item of world.courseObjects??[]){
  item.root.removeFromParent();
  item.root.traverse(node=>{if(node.isMesh)node.geometry.dispose();});
  item.column?.material.dispose();
  item.lamp?.material.dispose();
  if(item.worker)world.removeActor(item.worker);
 }
 world.courseObjects=obstacles.filter(item=>item.kind!=='lift').map(obstacle=>{
  const root=new T.Group();
  const {kind,halfX,height,halfZ}=obstacle;
  let worker=null,column=null,lamp=null,rail=null;
  if(kind==='spring'){
   springModel(root,obstacle);
  }else if(kind==='gate'){
   rail=gateModel(root);
  }else if(kind==='case'){
   const count=obstacle.joinedCases??1,width=halfX*2/count;
   for(let i=0;i<count;i++){
    const x=-halfX+(i+.5)*width;
    box(root,x,height/2,0,width,height,halfZ*2,'#567486');
    for(const side of [-1,1])box(root,x+width*.305*side,height+.007,0,.115,.014,halfZ*1.97,'#a7c4d2');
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
  }else if(kind==='queue'){
   const count=Math.ceil(2*halfZ/2.6);
   for(let i=0;i<=count;i++){
    const z=halfZ*(2*i/count-1);
    box(root,0,.06,z,.43,.12,.38,'#3a5764');
    box(root,0,.64,z,.105,1.15,.105,'#acc6ce');
    box(root,0,1.24,z,.20,.20,.19,'#05476d');
   }
   for(const y of [.46,1.08])box(root,0,y,0,.11,.15,2*halfZ,'#1789b0');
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
  if(!column&&kind!=='spring')mergeColored(root);
  if(rail){
   lamp=new T.Mesh(new T.CylinderGeometry(.145,.17,.19,12),new T.MeshBasicMaterial({color:'#764045'}));
   lamp.position.set(0,2.02,0);
   root.add(rail,lamp);
  }
  world.scene.add(root);
  return {root,obstacle,worker,column,lamp,rail};
 });
 poseCourseObjects(world,0,4);
}

export function poseCourseObjects(world,time,runnerZ,runnerX=0){
 for(const {root,obstacle,worker,column,lamp,rail,bouncedAt} of world.courseObjects??[]){
  const {x,z}=obstacleAt(obstacle,time);
  // A long divider can still span the runner after its centre is behind the camera.
  const extent=obstacle.kind==='queue'?obstacle.halfZ:0;
  const visible=runnerZ-z<(rail?51:42)+extent&&runnerZ-z>-13-extent;
  root.position.set(x,0,z);root.visible=visible;
  if(bouncedAt!==undefined){
   const age=time-bouncedAt;
   root.scale.y=1-.27*(1-T.MathUtils.smoothstep(age,0,.24))*Math.cos(age*23);
  }
  if(rail){
   const pose=gatePose(obstacle,time);
   rail.rotation.y=pose.angle;
   lamp.material.color.set(pose.warning?'#ffdb40':pose.moving?(Math.floor(time*13)%2?'#ffeb65':'#ff4930'):
    pose.closed?'#ff3328':'#764045');
  }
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
