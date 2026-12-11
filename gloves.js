import {readChapter,equipGlove} from './chapter-progress.js?v=17.0.0';
import {GLOVE_NAMES,REWARD_NODES,STAR_DOME_REWARD} from './glove-rewards.js?v=17.0.0';

import {gloveDisplay} from './glove-display.js?v=17.1.0';

const pilot=new Set(['cleaning','nails','jelly']);
const $=selector=>document.querySelector(selector);
const button=$('#equip'),status=$('#skin-status'),preview=$('#preview'),canvas=$('#preview-model'),grid=$('#grid');
const chapter=readChapter(),params=new URLSearchParams(location.search);
const urls=Object.entries(GLOVE_NAMES);
let modelPreview,angle=.22,drag;
const tiles=new Map();
let selected=Object.hasOwn(GLOVE_NAMES,params.get('skin'))?params.get('skin'):chapter.equippedSkin;
let equipped=chapter.equippedSkin;
$('#count').textContent=chapter.skins.length+'/'+urls.length;
function drawModel(){
 if(canvas.hidden)return;
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(width&&height){
  modelPreview??=gloveDisplay(canvas,{studio:true});
  modelPreview.hero(selected,width,height,angle);
 }
}
function select(id){
 selected=id;
 for(const [key,{tile,badge}] of tiles){
  tile.classList.toggle('selected',key===selected);
  tile.setAttribute('aria-pressed',key===selected);
  tile.dataset.equipped=key===equipped;
  badge.textContent=key===equipped?'✓':key&&!chapter.skins.includes(key)?'锁定':'';
  badge.hidden=!badge.textContent;
 }
 const owned=!id||chapter.skins.includes(id);
 const tier=REWARD_NODES[STAR_DOME_REWARD].tiers.find(item=>item.pool.includes(id));
 button.disabled=!owned||equipped===id;
 button.textContent=equipped===id?'已佩戴':owned?'戴上它':'尚未获得';
 status.textContent=!owned?'可试戴 · 扣罩'+(tier.at?'达到 '+tier.at+' 人进入'+tier.label+'档':'奖励基础档'):(id?GLOVE_NAMES[id]:'裸手');
 const title=GLOVE_NAMES[id]??'裸手';
 const isStatic=pilot.has(id);
 preview.hidden=!isStatic;
 canvas.hidden=isStatic;
 if(isStatic){
  preview.src='./art/gloves/'+id+'-worn.webp?v=17.2.0';
  preview.alt='静态佩戴图 · '+title;
 }else drawModel();
 $('#preview-name').textContent=title;
}
for(const [id,label] of [...urls.filter(([id])=>pilot.has(id)),[null,'裸手'],...urls.filter(([id])=>!pilot.has(id))]){
 const tile=document.createElement('button');tile.type='button';tile.className='tile';
 tile.dataset.skin=id??'bare';
 const image=document.createElement('img');image.alt='';
 image.width=96;image.height=74;image.decoding='async';image.loading=tiles.size<12?'eager':'lazy';
 if(pilot.has(id))image.src='./art/gloves/'+id+'-item.webp?v=17.2.0';
 const name=document.createElement('b');name.textContent=label;
 const badge=document.createElement('small');tile.append(image,name,badge);
 tile.addEventListener('click',()=>select(id));
 grid.append(tile);tiles.set(id,{tile,badge,image});
}
select(selected);
for(const id of pilot)if(id!==selected){
 const preload=new Image();preload.src='./art/gloves/'+id+'-worn.webp?v=17.2.0';
}
const remaining=[...tiles].filter(([id])=>!pilot.has(id));
let thumbnail,thumbs;
function renderNext(){
 const next=remaining.shift();
 if(!next){thumbnail?.dispose();return;}
 if(!thumbnail){
  thumbs=document.createElement('canvas');thumbnail=gloveDisplay(thumbs);
 }
 const [id,{image}]=next;
 if(id)thumbnail.model(id,112,89);else thumbnail.hero(null,112,89);
 image.src=thumbs.toDataURL();
 requestAnimationFrame(renderNext);
}
requestAnimationFrame(renderNext);
canvas.addEventListener('pointerdown',event=>{
 drag={pointer:event.pointerId,x:event.clientX,angle};canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
 if(drag?.pointer!==event.pointerId)return;
 angle=drag.angle+(event.clientX-drag.x)*.016;drawModel();
});
for(const event of ['lostpointercapture','pointercancel'])canvas.addEventListener(event,()=>{drag=null;});
addEventListener('resize',drawModel);
button.onclick=async()=>{
 const wanted=selected;
 button.disabled=true;
 if(await equipGlove(wanted)){equipped=wanted;select(selected);}
 else {button.disabled=false;status.textContent='保存失败，请重试';}
};
