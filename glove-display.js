import * as T from './vendor/three.r170.min.js';
import {studioLighting} from './foyer.js?v=17.1.0';
import {Actor,makeCosmeticGlove} from './actors.js?v=17.1.0';

export function gloveDisplay(canvas,{studio=false}={}){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 if(studio)renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(), subject=new T.Group();
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,50);
 scene.add(subject,new T.HemisphereLight('#fff4de','#7c9ca9',studio?1.35:2.25));
 const key=new T.DirectionalLight('#fff1dc',studio?1.62:2.6);
 key.position.set(-3,6,8);scene.add(key);
 let hero,model,environment;
 function fit(w,h,vertical){
  if(studio&&!environment){
   environment=studioLighting(renderer);
   scene.environment=environment.texture;scene.environmentIntensity=.46;
  }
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
  dispose(){environment?.dispose();renderer.dispose();},
 };
}
