import * as T from './vendor/three.r170.min.js';
import {RoomEnvironment} from './vendor/RoomEnvironment.r170.js';
import {Actor} from './actors.js?v=17.1.0';

export function studioLighting(renderer){
 const studio=new RoomEnvironment();
 const generator=new T.PMREMGenerator(renderer);
 const map=generator.fromScene(studio,.06);
 generator.dispose();
 studio.dispose();
 return map;
}

export function createFoyer(renderer){
 const scene=new T.Scene();
 scene.background=new T.Color('#d4edf4');
 scene.fog=new T.FogExp2('#dceff1',.036);
 const camera=new T.PerspectiveCamera(41,1,.05,70);
 const stage=new T.Group();
 scene.add(stage);
 const materials=new Map();
 const material=(color,roughness=.79)=>{
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness}));
  return materials.get(color);
 };
 const cube=new T.BoxGeometry();
 function block(w,h,d,x,y,z,color){
  const m=new T.Mesh(cube,material(color));
  m.scale.set(w,h,d);m.position.set(x,y,z);stage.add(m);return m;
 }
 function plank(points,color){
  const mesh=new T.Mesh(new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p))),material(color));
  mesh.geometry.setIndex([0,1,2,0,2,3]);mesh.geometry.computeVertexNormals();stage.add(mesh);
 }
 block(15,.18,52,-1,-.09,-13,'#e5e4d9');
 const floorLines=[];
 for(let x=-7;x<=5;x+=1.25)floorLines.push(x,.002,7,x,.002,-33);
 for(let z=7;z>=-33;z-=1.3)floorLines.push(-7,.002,z,5,.002,z);
 const floorGeometry=new T.BufferGeometry();
 floorGeometry.setAttribute('position',new T.Float32BufferAttribute(floorLines,3));
 stage.add(new T.LineSegments(floorGeometry,new T.LineBasicMaterial({color:'#c6cbc8',transparent:true,opacity:.63})));
 block(.12,.021,45,2.26,.008,-14,'#e4bd58');
 block(.22,.04,45,2.63,-.01,-14,'#8b9898');
 // A parked train occupies the side of the platform, leaving the center quiet.
 for(let i=0;i<4;i++){
  const z=-.60-i*7.1;
  block(2.31,1.30,6.94,3.96,.85,z,'#f1f2ed');
  block(2.18,.15,6.88,4.01,1.57,z,'#eaf1ef');
  block(.025,.18,6.92,2.794,.57,z,'#4c8794');
  block(.030,.07,6.92,2.791,.39,z,'#aec6c9');
  for(let j=-2;j<=2;j++){
   block(.036,.38,.74,2.776,1.07,z+j*1.19,'#5a7987');
   block(.039,.073,.72,2.772,1.204,z+j*1.19,'#8badba');
  }
 }
 for(let i=0;i<7;i++){
  const z=3-i*4.7;
  for(const x of [-3.55,3.08]){
   block(.18,4.28,.19,x,2.14,z,'#d9dfda');
   block(.33,.30,.32,x,.15,z,'#c4cfcc');
   block(.26,.15,.27,x,3.90,z,'#c5d4d5');
  }
  const arch=new T.QuadraticBezierCurve3(new T.Vector3(-3.59,4.0,z),new T.Vector3(-.26,5.7,z),new T.Vector3(3.16,4.0,z));
  stage.add(new T.Mesh(new T.TubeGeometry(arch,20,.039,6),material('#bdced1')));
  if(i<6){
   for(const x of [-2.64,-1.33,0,1.33,2.64]){
    const y=4.0+.86*(1-(x/3.4)**2);
    block(.040,.047,4.71,x,y,z-2.35,'#c8d8da');
   }
   plank([[-3.55,4.04,z],[-1.50,4.68,z],[-1.50,4.68,z-4.7],[-3.55,4.04,z-4.7]],'#d7e9eb');
   plank([[1.50,4.68,z],[3.11,4.04,z],[3.11,4.04,z-4.7],[1.50,4.68,z-4.7]],'#d7e9eb');
  }
 }
 for(const z of [-.70,-7.4,-15.5]){
  block(1.48,.09,.39,-2.53,.43,z,'#9baeaa');
  block(1.48,.34,.08,-2.53,.66,z-.16,'#95aba8');
  for(const x of [-3.03,-2.03])block(.07,.43,.25,x,.21,z,'#a4b5b1');
 }
 const slate=block(1.30,.40,.06,-1.22,2.84,-6.75,'#5a8790');
 const label=document.createElement('canvas');label.width=304;label.height=88;
 const ctx=label.getContext('2d');
 ctx.fillStyle='#537d89';ctx.fillRect(0,0,304,88);
 ctx.fillStyle='#f3faf5';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 40px system-ui';ctx.fillText('清风东站',152,45);
 const board=new T.CanvasTexture(label);
 board.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.PlaneGeometry(1.30,.40),new T.MeshBasicMaterial({map:board}));
 sign.position.copy(slate.position);sign.position.z+=.034;stage.add(sign);

 const hero=new Actor('hero');
 hero.root.position.set(0,0,.55);
 scene.add(hero.root);
 const key=new T.DirectionalLight('#fff8ea',1.92);key.position.set(-3,7,7);
 const fill=new T.DirectionalLight('#e2f4ff',.94);fill.position.set(2.5,3,-5);
 scene.add(key,fill,new T.HemisphereLight('#f5fcff','#c9d3cd',1.36));
 const shadowCanvas=document.createElement('canvas');
 shadowCanvas.width=shadowCanvas.height=64;
 const shadowContext=shadowCanvas.getContext('2d'),radial=shadowContext.createRadialGradient(32,32,4,32,32,31);
 radial.addColorStop(0,'#506b6946');radial.addColorStop(1,'#506b6900');
 shadowContext.fillStyle=radial;shadowContext.fillRect(0,0,64,64);
 const shadow=new T.Mesh(new T.PlaneGeometry(1.30,1.05),new T.MeshBasicMaterial({
  map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,
 }));
 shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.013,.58);scene.add(shadow);
 let environment;
 function render(w,h,skin){
  if(!environment){
   environment=studioLighting(renderer);
   scene.environment=environment.texture;scene.environmentIntensity=.35;
  }
  hero.setCosmeticGlove(skin);
  hero.root.rotation.y=-.14;
  hero.poseDisplay(0);
  camera.aspect=w/h;
  camera.fov=camera.aspect<.75?48:43;
  camera.position.set(camera.aspect>1?-.7:.06,1.47,camera.aspect>1?6.45:7.9);
  camera.lookAt(camera.aspect>1?-.38:.02,camera.aspect>1?1.30:.88,.34);
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 return {render};
}
