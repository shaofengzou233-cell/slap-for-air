import {readChapter,equipGlove} from './chapter-progress.js?v=17.0.0';
import {GLOVE_NAMES,REWARD_NODES,STAR_DOME_REWARD} from './glove-rewards.js?v=17.0.0';
import {gloveDisplay} from './glove-display.js?v=17.1.0';

const $=selector=>document.querySelector(selector);
const button=$('#equip'),status=$('#skin-status'),canvas=$('#preview'),grid=$('#grid');
const chapter=readChapter(),params=new URLSearchParams(location.search);
const urls=Object.entries(GLOVE_NAMES);
const preview=gloveDisplay(canvas,{studio:true});
const thumbs=document.createElement('canvas'),thumbnail=gloveDisplay(thumbs);
const tiles=new Map();
let selected=Object.hasOwn(GLOVE_NAMES,params.get('skin'))?params.get('skin'):chapter.equippedSkin;
let equipped=chapter.equippedSkin;
let angle=.22,drag;
$('#count').textContent=chapter.skins.length+'/'+urls.length;
function draw(){
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(width&&height)preview.hero(selected,width,height,angle);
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
 draw();
}
for(const [id,label] of [[null,'裸手'],...urls]){
 const tile=document.createElement('button');tile.type='button';tile.className='tile';
 tile.dataset.skin=id??'bare';
 const image=document.createElement('img');image.alt='';
 const name=document.createElement('b');name.textContent=label;
 const badge=document.createElement('small');tile.append(image,name,badge);
 tile.addEventListener('click',()=>select(id));
 grid.append(tile);tiles.set(id,{tile,badge,image});
}
select(selected);
const queue=[...tiles];
function renderNext(){
 const next=queue.shift();
 if(!next){thumbnail.dispose();return;}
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
 angle=drag.angle+(event.clientX-drag.x)*.016;draw();
});
for(const event of ['lostpointercapture','pointercancel'])canvas.addEventListener(event,()=>{drag=null;});
addEventListener('resize',draw);
button.onclick=async()=>{
 const wanted=selected;
 button.disabled=true;
 if(await equipGlove(wanted)){equipped=wanted;select(selected);}
 else {button.disabled=false;status.textContent='保存失败，请重试';}
};
