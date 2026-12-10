import {readChapter,equipGlove} from './chapter-progress.js?v=16.2.0';
import * as T from './vendor/three.r170.min.js';
import {Actor,makeCosmeticGlove} from './actors.js?v=16.2.0';
import {GLOVE_NAMES,REWARD_NODES,STAR_DOME_REWARD} from './glove-rewards.js?v=16.2.0';

const canvas=document.querySelector('#preview'),select=document.querySelector('#skin');
const params=new URLSearchParams(location.search),collection=params.has('collection');
const button=document.querySelector('#equip'),status=document.querySelector('#skin-status');
let chapter=readChapter();
if(collection){
 const practice=document.querySelector('a[href^="./quick-dome.html"]');
 if(practice)practice.hidden=true;
 document.querySelector('#title').textContent='我的手套';
 document.querySelector('#intro').textContent='已收藏 '+chapter.skins.length+' / 8 · 累计通关五局可领取扣罩奖励。';
}
function options(selected){
 select.replaceChildren(new Option('裸手'+(collection&&!chapter.equippedSkin?' · 当前':''),''),
  ...Object.entries(GLOVE_NAMES).map(([id,name])=>{
   const mark=!collection?'':chapter.equippedSkin===id?' · 当前':chapter.skins.includes(id)?' · 已收藏':' · 未解锁';
   return new Option(name+mark,id);
  }));
 select.value=selected??'';
}

const scene=new T.Scene();
scene.background=new T.Color('#f4f6f2');
scene.add(new T.HemisphereLight('#fffaf2','#879d9b',2.4));
const lamp=new T.DirectionalLight('#fff7df',2.4);
lamp.position.set(2,6,5);scene.add(lamp);
const renderer=new T.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
const camera=new T.OrthographicCamera(-3,3,1.7,-1.7,.1,40);
camera.position.set(0,3.4,10);
camera.lookAt(0,1.25,0);
const hero=new Actor('hero');
hero.root.position.x=1.28;
hero.root.scale.setScalar(.79);
hero.pose(0,{ready:1});
scene.add(hero.root);
const display=new T.Group();
display.position.set(-1.25,1.40,0);
scene.add(display);
const bare=hero.arms[1].hand.children[0];
const left=new T.Group(),right=new T.Group();
left.position.x=-.44;
right.position.x=.44;
left.scale.set(2.5,2.5,2.5);
right.scale.set(2.5,2.5,2.5);
left.rotation.set(-.19,.14,Math.PI-.11);
right.rotation.set(.17,Math.PI-.25,Math.PI+.10);
display.add(left,right);

function paint(){
 const {clientWidth:w,clientHeight:h}=canvas;
 const half=2.58;
 camera.left=-half;camera.right=half;
 camera.top=half*h/w;camera.bottom=-camera.top;
 camera.updateProjectionMatrix();
 renderer.setSize(w,h,false);
 renderer.render(scene,camera);
}
function choose(){
 const id=select.value||null;
 hero.setCosmeticGlove(id);
 left.clear();right.clear();
 left.add(id?makeCosmeticGlove(id):bare.clone());
 right.add(id?makeCosmeticGlove(id):bare.clone());
 if(collection){
  const owned=!id||chapter.skins.includes(id),already=chapter.equippedSkin===id;
  button.hidden=!owned;
  button.disabled=already;
  button.textContent=already?'已佩戴':'佩戴';
  if(!owned){
   const tiers=REWARD_NODES[STAR_DOME_REWARD].tiers;
   const tier=tiers.find(item=>item.pool.includes(id));
   status.textContent='未解锁 · 仅试戴。正式扣罩'+(tier.at?'达到 '+tier.at+' 人可进入'+tier.label+'档。':'完成即可获得基础档机会。');
  }else status.textContent=already?'当前佩戴 · 仅更换外观':'已收藏，可更换佩戴。';
 }
 paint();
}
const picked=params.get('skin');
options(Object.hasOwn(GLOVE_NAMES,picked)?picked:collection?chapter.equippedSkin:null);
button.onclick=async()=>{
 const id=select.value||null;
 button.disabled=true;
 const saved=await equipGlove(id);
 chapter=readChapter();
 options(id);
 choose();
 if(!saved)status.textContent='保存失败，请重试。';
};
select.onchange=choose;
addEventListener('resize',paint);
choose();
