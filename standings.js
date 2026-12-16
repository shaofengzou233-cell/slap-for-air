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
const day=time=>new Date(time).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
const modes={campaign:['闯关掌数','掌'],levels:['通关数','关'],distance:['极限距离','米'],palms:['累计掌数','掌']};
function element(tag,text,cls){
 const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;
}
export function setupRanks(test){
 const key='air-scores-v1'+(test?'-test':'');
 const read=(name,def)=>{try{return JSON.parse(localStorage.getItem(key+name))??def;}catch{return def;}};
 const write=(name,data)=>{try{localStorage.setItem(key+name,JSON.stringify(data));return true;}catch{return false;}};
 const board=$('rank-board'),list=$('rank-list'),tab=$('rank-tabs'),select=$('rank-scope');
 const id=read('id',null)??Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>v.toString(16).padStart(2,'0')).join('');
 write('id',id);
 let recent,mode='personal',metric='campaign',scope='campaign';
 const me=()=>{const ch=readChapter(test),{palms,campaign}=readCareer(test,true);return {id,palms,campaign,levels:cleared(ch),distance:ch.challengeBest.distance||0,date:Date.now()};};
 const records=n=>read('stage-'+n,[]);
 const stages=()=>Array.from({length:LAST_STAGE},(_,i)=>String(i+1)).filter(n=>records(n).length);
 // Old scores counted sources. Keep them in their own stage, never guess repeated hits.
 const campaignRows=()=>stages().flatMap(n=>records(n).filter(r=>safe(r.palms)).map(r=>({...r,stage:n,value:r.palms})));
 function row(place,title,detail,value,self=false){
  const item=element('li','','standing'+(self?' my-row':''));
  const who=element('div',title);who.append(element('small',detail));
  item.append(element('b',place),who,element('strong',value));list.append(item);
 }
 function render(){
  const mine=me(),friends=mode==='friends';
  $('rank-stats').replaceChildren(...Object.entries(modes).slice(0,3).map(([k,[label,unit]])=>{
   const cell=element('div',k==='campaign'?'闯关累计':label);cell.append(element('b',careerNumber(mine[k])+' '+unit));return cell;
  }));
  for(const b of tab.children)b.setAttribute('aria-pressed',b.dataset.mode===mode);
  select.hidden=friends||scope==='0';
  $('rank-personal').hidden=friends;
  for(const b of $('rank-personal').children)b.setAttribute('aria-pressed',(b.dataset.scope==='0')===(scope==='0'));
  $('rank-filter').hidden=!friends;
  $('rank-share').hidden=!friends;
  $('rank-link').hidden=true;
  $('rank-note').textContent='';
  list.replaceChildren();
  if(friends){
   for(const b of $('rank-filter').children)b.setAttribute('aria-pressed',b.dataset.metric===metric);
   const peers=read('friends',[]).filter(p=>p.id!==id);
   const scores=[mine,...peers].filter(p=>safe(p[metric])).sort((a,b)=>b[metric]-a[metric]);
   const values=scores.map(s=>s[metric]);
   for(const p of scores)row(scores.length>1?rankOf(values,p[metric]):'—',p===mine?'我':'跑友 '+p.id.slice(-4).toUpperCase(),p===mine?'我的最新成绩':day(p.date)+' 分享',careerNumber(p[metric])+' '+modes[metric][1],p===mine);
   $('rank-note').textContent=scores.length>1?'好友成绩以最近一次分享为准':peers.length?'好友还没有分享闯关掌数':'打开好友发来的成绩链接，就能加入对比。';
   return;
  }
  const campaign=scope==='campaign',extreme=scope==='0';
  select.replaceChildren(...(extreme?[new Option('极限挑战','0')]:
   [new Option('全部关卡 · 单局掌数','campaign'),...stages().map(n=>new Option('第 '+n+' 关 · 积分',n))]));
  select.value=scope;
  const rows=(campaign?campaignRows():records(scope)).sort((a,b)=>b.value-a.value||b.date-a.date);
  let place=0;
  for(const [i,r] of rows.entries()){
   if(i===0||rows[i-1].value!==r.value)place=i+1;
   const current=r.id===recent?.id;
   row(place,current?'本局':day(r.date)+' '+new Date(r.date).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}),
    (campaign?'第 '+r.stage+' 关':r.hits+' 个烟源')+(extreme?'':r.stars?' · '+'★'.repeat(r.stars):' · 未通关'),
    careerNumber(r.value)+(extreme?' 米':campaign?' 掌':' 分'),current);
  }
  $('rank-note').textContent=rows.length?(extreme?'最近 50 局':'每关保留最近 50 局'):'';
  if(!rows.length)list.append(element('li',extreme?'完成一次极限挑战即可上榜':'完成一局闯关即可上榜','empty-rank'));
 }
 function open(next='personal'){
  mode=next;render();if(!board.open)board.showModal();
  list.scrollTop=0;
  if(mode==='personal')list.querySelector('.my-row')?.scrollIntoView({block:'nearest'});
 }
 const showHome=()=>{scope='campaign';metric='campaign';open();};
 $('rank-home').onclick=showHome;
 $('career-entry').onclick=e=>{e.preventDefault();showHome();};
 $('rank-details').href=$('career-entry').href;
 select.onchange=()=>{scope=select.value;render();list.scrollTop=0;};
 for(const b of tab.children)b.onclick=()=>open(b.dataset.mode);
 for(const b of $('rank-personal').children)b.onclick=()=>{scope=b.dataset.scope;open();};
 for(const b of $('rank-filter').children)b.onclick=()=>{metric=b.dataset.metric;render();list.scrollTop=0;};
 $('rank-share').onclick=async()=>{
  const mine=me(),link=new URL('./?v=21.2.1'+(test?'&test=1':''),location.href);
  link.hash='score='+[id,mine.palms,mine.levels,mine.distance,mine.date,mine.campaign].join('.');
  try{
   await navigator.clipboard.writeText(link.href);
   $('rank-note').textContent='成绩链接已复制，发给好友即可对比';
  }catch{
   const field=$('rank-link');field.hidden=false;field.value=link.href;field.select();
   $('rank-note').textContent='长按复制成绩链接';
  }
 };
 const invite=readInvite(location.hash);
 if(invite&&!test&&invite.id!==id){
  metric=invite.campaign===undefined?'palms':'campaign';
  const area=$('rank-invite');area.hidden=false;
  area.firstElementChild.textContent='跑友 '+invite.id.slice(-4).toUpperCase()+' · '+(metric==='campaign'?'闯关 ':'')+invite[metric]+' 掌 · '+invite.levels+' 关 · '+invite.distance+' 米';
  area.lastElementChild.onclick=()=>{
   const peers=read('friends',[]),saved=peers.find(p=>p.id===invite.id);
   if(!saved||saved.date<invite.date){
    if(!write('friends',[invite,...peers.filter(p=>p.id!==invite.id)])){
     $('rank-note').textContent='未能保存好友成绩';return;
    }
   }
   area.hidden=true;open('friends');
  };
  open('friends');
 }
 if(invite)history.replaceState(null,'',location.pathname+location.search);
 return function record(stage,runId,value,hits,stars,palms){
  const n=String(stage),button=$(stage?'rank-result':'rank-endless');
  const entry={id:runId,date:Date.now(),value,hits,stars,palms};
  const rows=[entry,...records(n).filter(r=>r.id!==runId)].slice(0,50);
  const saved=write('stage-'+n,rows);
  if(saved)recent=entry;
  const place=stage?rankOf(campaignRows().map(r=>r.value),palms):rankOf(rows.map(r=>r.value),value);
  button.hidden=false;
  button.textContent=saved?(stage?'掌数个人榜':'距离个人榜')+' · 第 '+place+' 名  ›':'查看排行榜 ›';
  button.onclick=()=>{scope=stage?'campaign':'0';metric=stage?'campaign':'distance';open();};
 };
}
