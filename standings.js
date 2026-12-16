import {readChapter} from './chapter-progress.js?v=21.1.0';
import {readCareer,careerNumber} from './career.js?v=21.2.1';
import {LAST_STAGE} from './stage-config.js?v=21.0.0';
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export function cleared(chapter){
 const levels=new Set(Object.values(chapter.runs));
 for(const [n,record] of Object.entries(chapter.records))if(record?.stars>0)levels.add(+n);
 return [...levels].filter(n=>safe(n)&&n>0&&n<=LAST_STAGE).length;
}
export function rankOf(list,score){return 1+list.filter(n=>n>score).length;}
export function readInvite(hash){
 if(!/^#score=[a-f0-9]{12}(?:\.[0-9]{1,15}){4,5}$/.test(hash))return null;
 const [id,...fields]=hash.slice(7).split('.'),[palms,levels,distance,date,campaign]=fields.map(Number);
 if(![palms,levels,distance,date].every(safe)||levels>LAST_STAGE||date<1||date>Date.now()+86400000)return null;
 if(campaign!==undefined&&(!safe(campaign)||campaign>palms))return null;
 return {id,palms,levels,distance,date,campaign};
}
const $=id=>document.getElementById(id);
function element(tag,text,cls){
 const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;
}

// A link previews one snapshot. Only a confirmed, newer score replaces a saved one.
export function friendRows(mine,peers,preview=null){
 const scores=new Map([[mine.id,mine]]);
 for(const p of [...peers,preview]){
  if(!p||p.id===mine.id||!safe(p.palms)||!safe(p.date))continue;
  const saved=scores.get(p.id);
  if(!saved||p.date>saved.date)scores.set(p.id,p);
 }
 const sorted=[...scores.values()].sort((a,b)=>b.palms-a.palms);
 let rank=0;
 return sorted.map((p,i)=>{
  if(!i||p.palms!==sorted[i-1].palms)rank=i+1;
  return {...p,place:sorted.length>1?rank:null};
 });
}

export function setupRanks(test){
 const key='air-scores-v1'+(test?'-test':'');
 const read=(name,def)=>{try{return JSON.parse(localStorage.getItem(key+name))??def;}catch{return def;}};
 const write=(name,data)=>{try{localStorage.setItem(key+name,JSON.stringify(data));return true;}catch{return false;}};
 const board=$('rank-board'),list=$('rank-list'),share=$('rank-share'),note=$('rank-note'),field=$('rank-link');
 const id=read('id',null)??Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>v.toString(16).padStart(2,'0')).join('');
 write('id',id);
 const friends=()=>{const items=read('friends',[]);return Array.isArray(items)?items:[];};
 let preview=null,lastDistance=0;
 function me(){
  const ch=readChapter(test),{palms,campaign}=readCareer(test,true);
  return {id,palms,campaign,levels:cleared(ch),distance:Math.max(lastDistance,ch.challengeBest.distance||0),date:Date.now()};
 }
 function row(p){
  const self=p.id===id,item=element('li','','standing'+(self?' my-row':''));
  if(p.place)item.dataset.place=p.place;
  const label=self?'我':'跑友 '+p.id.slice(-4).toUpperCase();
  const detail=element('small','','rank-line');
  detail.append(element('span','已过 '+p.levels+' 关'),
    element('span',safe(p.campaign)?'闯关 '+careerNumber(p.campaign)+' 掌':'闯关 —','rank-campaign'),
    element('span','极限 '+careerNumber(p.distance)+' 米','rank-distance'));
  item.append(element('b',p.place??'—'),element('span',label,'rank-name'),element('strong',careerNumber(p.palms)+' 掌'),detail);
  return item;
 }
 function open(){
  const scores=friendRows(me(),friends(),preview);
  list.replaceChildren(...scores.map(row));
  share.textContent=preview?'保存好友成绩':'邀请好友比一比';
  field.hidden=true;note.textContent='';
  if(!board.open)board.showModal();
  list.scrollTop=0;
 }
 $('rank-home').onclick=open;
 board.addEventListener('close',()=>{preview=null;});
 share.onclick=async()=>{
  if(preview){
   if(!write('friends',[preview,...friends().filter(p=>p.id!==preview.id)])){
    note.textContent='未能保存好友成绩';return;
   }
   preview=null;open();return;
  }
  const mine=me(),link=new URL('./?v=21.2.2'+(test?'&test=1':''),location.href);
  link.hash='score='+[id,mine.palms,mine.levels,mine.distance,mine.date,mine.campaign].join('.');
  if(navigator.share){
   try{
    await navigator.share({title:'这一巴掌，为了空气',text:'我打了 '+careerNumber(mine.palms)+' 掌，来比一比！',url:link.href});
    return;
   }catch(e){if(e.name==='AbortError')return;}
  }
  try{
   await navigator.clipboard.writeText(link.href);
   note.textContent='已复制成绩链接，发给好友吧';
  }catch{
   field.hidden=false;field.value=link.href;field.select();note.textContent='长按复制成绩链接';
  }
 };
 const invite=readInvite(location.hash);
 if(invite&&!test&&invite.id!==id){
  if(!friends().some(p=>p.id===invite.id&&p.date>=invite.date))preview=invite;
  open();
 }
 if(invite)history.replaceState(null,'',location.pathname+location.search);
 return function record(stage,runId,value,hits,stars,palms){
  if(!stage)lastDistance=Math.max(lastDistance,value);
  const button=$(stage?'rank-result':'rank-endless');
  // Keep old run history intact, separate from the shared scores.
  const name='stage-'+stage,entry={id:runId,date:Date.now(),value,hits,stars,palms};
  const prev=read(name,[]);
  if(Array.isArray(prev))write(name,[entry,...prev.filter(r=>r.id!==runId)].slice(0,50));
  button.hidden=false;
  button.textContent='好友排行榜 ›';
  button.onclick=open;
 };
}
