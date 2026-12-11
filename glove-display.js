import * as T from './vendor/three.r170.min.js';
import {Actor,makeCosmeticGlove} from './actors.js?v=17.0.0';

export function gloveDisplay(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 const scene=new T.Scene(), subject=new T.Group();
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,50);
 scene.add(subject,new T.HemisphereLight('#fff4de','#7c9ca9',2.25));
 const key=new T.DirectionalLight('#fff1dc',2.6);
 key.position.set(-3,6,8);scene.add(key);
 let hero,model;
 function fit(w,h,vertical){
  renderer.setSize(w,h,false);
  camera.top=vertical;camera.bottom=-vertical;
  camera.left=-vertical*w/h;camera.right=-camera.left;
  camera.updateProjectionMatrix();
 }
 return {
  model(id,w,h,turn=.30){
   if(!model||model.userData.id!==id){
    model=makeCosmeticGlove(id);
    if(!model)return;
    model.userData.id=id;
   }
   subject.clear();subject.add(model);
   model.rotation.set(-.17,turn,Math.PI+.10);
   model.position.set(0,-.15,0);
   camera.position.set(0,.018,4);camera.lookAt(0,.018,0);
   fit(w,h,.36);renderer.render(scene,camera);
  },
  hero(id,w,h,angle=.36,pose={}){
   hero??=new Actor('hero');
   subject.clear();subject.add(hero.root);
   hero.setCosmeticGlove(id);
   hero.root.rotation.y=angle;
   if(Object.keys(pose).length)hero.pose(pose.time??.36,pose);
   else hero.poseDisplay(.36);
   camera.position.set(0,2.2,6);camera.lookAt(0,1.14,0);
   fit(w,h,1.21);renderer.render(scene,camera);
  },
  dispose(){renderer.dispose();},
 };
}
