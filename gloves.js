import {readChapter,equipGlove} from './chapter-progress.js?v=17.0.0';
import {GLOVE_NAMES,REWARD_NODES,STAR_DOME_REWARD} from './glove-rewards.js?v=17.0.0';

import {wardrobeArt} from './wardrobe-art.js?v=17.3.0';

const $=selector=>document.querySelector(selector);
const button=$('#equip'),status=$('#skin-status'),preview=$('#preview'),grid=$('#grid');
const chapter=readChapter(),params=new URLSearchParams(location.search);
const urls=Object.entries(GLOVE_NAMES);
let displayed;
const tiles=new Map();
const thumbnailObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting)continue;
  target.src=target.dataset.src;
  thumbnailObserver.unobserve(target);
 }
},{root:grid,rootMargin:'85px'}):null;
let selected=Object.hasOwn(GLOVE_NAMES,params.get('skin'))?params.get('skin'):chapter.equippedSkin;
let equipped=chapter.equippedSkin;
$('#count').textContent=chapter.skins.length+'/'+urls.length;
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
 if(displayed===id){
  preview.parentElement.removeAttribute('aria-busy');
  return;
 }
 const next=new Image();
 next.src=wardrobeArt(id,'worn');
 preview.parentElement.setAttribute('aria-busy','true');
 void next.decode().then(()=>{
  if(selected!==id)return;
  displayed=id;
  preview.src=next.src;
  preview.alt='静态佩戴图 · '+title;
  $('#preview-name').textContent=title;
  preview.parentElement.removeAttribute('aria-busy');
 }).catch(()=>{
  if(selected!==id)return;
  preview.parentElement.removeAttribute('aria-busy');
  status.textContent='佩戴图加载失败，点选款式重试';
 });
}
for(const [id,label] of [[null,'裸手'],...urls]){
 const tile=document.createElement('button');tile.type='button';tile.className='tile';
 tile.dataset.skin=id??'bare';
 const image=document.createElement('img');image.alt='';
 image.width=96;image.height=74;image.decoding='async';
 image.dataset.src=wardrobeArt(id,'item');
 const name=document.createElement('b');name.textContent=label;
 const badge=document.createElement('small');tile.append(image,name,badge);
 tile.addEventListener('click',()=>select(id));
 grid.append(tile);tiles.set(id,{tile,badge,image});
 if(thumbnailObserver)thumbnailObserver.observe(image);
 else image.src=image.dataset.src;
}
select(selected);
button.onclick=async()=>{
 const wanted=selected;
 button.disabled=true;
 if(await equipGlove(wanted)){equipped=wanted;select(selected);}
 else {button.disabled=false;status.textContent='保存失败，请重试';}
};
