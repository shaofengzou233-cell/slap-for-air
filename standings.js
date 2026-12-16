import {readChapter} from './chapter-progress.js?v=21.1.0';
import {readCareer,careerNumber} from './career.js?v=20.2.0';
import {LAST_STAGE} from './stage-config.js?v=21.0.0';
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export function cleared(chapter){
 const levels=new Set(Object.values(chapter.runs));
 for(const [n,record] of Object.entries(chapter.records))if(record?.stars>0)levels.add(+n);
 return [...levels].filter(n=>safe(n)&&n>0&&n<=LAST_STAGE).length;
}
export function rankOf(list,score){return 1+list.filter(n=>n>score).length;}
export function readInvite(hash){
 if(!/^#score=[a-f0-9]{12}(?:\.[0-9]{1,15}){4}$/.test(hash))return null;
 const [id,...fields]=hash.slice(7).split('.'),[palms,levels,distance,date]=fields.map(Number);
 if(![palms,levels,distance,date].every(safe)||levels>LAST_STAGE||date<1||date>Date.now()+86400000)return null;
 return {id,palms,levels,distance,date};
}
const $=id=>document.getElementById(id);
const day=time=>new Date(time).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
const modes={palms:['累计掌数','掌'],levels:['通关数','关'],distance:['最远距离','米']};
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
 let recent,mode='personal',metric='palms',scope='0';
 const me=()=>{const ch=readChapter(test);return {id,palms:readCareer(test).palms,levels:cleared(ch),distance:ch.challengeBest.distance||0,date:Date.now()};};
 const records=n=>read('stage-'+n,[]);
 function row(place,title,detail,value,self=false){
  const item=element('li','','standing'+(self?' my-row':''));
  const who=element('div',title);who.append(element('small',detail));
  item.append(element('b',place),who,element('strong',value));list.append(item);
 }
 function render(){
  const mine=me(),friends=mode==='friends';
  $('rank-stats').replaceChildren(...Object.entries(modes).map(([k,[label,unit]])=>{
   const cell=element('div',label);cell.append(element('b',careerNumber(mine[k])+' '+unit));return cell;
  }));
  for(const b of tab.children)b.setAttribute('aria-pressed',b.dataset.mode===mode);
  select.hidden=friends;
  $('rank-filter').hidden=!friends;
  $('rank-share').hidden=!friends;
  $('rank-link').hidden=true;
  $('rank-note').textContent='';
  list.replaceChildren();
  if(friends){
   for(const b of $('rank-filter').children)b.setAttribute('aria-pressed',b.dataset.metric===metric);
   const peers=read('friends',[]).filter(p=>p.id!==id);
   const scores=[mine,...peers].sort((a,b)=>b[metric]-a[metric]);
   const values=scores.map(s=>s[metric]);
   for(const p of scores)row(peers.length?rankOf(values,p[metric]):'—',p===mine?'我':'跑友 '+p.id.slice(-4).toUpperCase(),p===mine?'我的最新成绩':day(p.date)+' 分享',careerNumber(p[metric])+' '+modes[metric][1],p===mine);
   $('rank-note').textContent=peers.length?'好友成绩以最近一次分享为准':'打开好友发来的成绩链接，就能加入对比。';
   return;
  }
  const options=['0',...Array.from({length:LAST_STAGE},(_,i)=>String(i+1))].filter(n=>records(n).length);
  if(!options.includes(scope))scope=options[0]??'0';
  select.replaceChildren(...options.map(n=>new Option(n==='0'?'极限挑战 · 距离':'第 '+n+' 关 · 积分',n)));
  select.value=scope;select.hidden=!options.length;
  const rows=records(scope).sort((a,b)=>b.value-a.value||b.date-a.date);
  const scores=rows.map(r=>r.value);
  for(const r of rows){
   const current=r.id===recent?.id;
   row(rankOf(scores,r.value),current?'本局':day(r.date)+' '+new Date(r.date).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}),
    r.hits+' 个烟源'+(scope==='0'?'':r.stars?' · '+'★'.repeat(r.stars):' · 未通关'),
    careerNumber(r.value)+(scope==='0'?' 米':' 分'),current);
  }
  $('rank-note').textContent=rows.length?'本机每关及极限挑战各保留最近 50 局':'完成一局后，来看看自己的名次。';
  if(!rows.length)list.append(element('li','还没有单局记录','empty-rank'));
 }
 function open(next='personal'){
  mode=next;render();if(!board.open)board.showModal();
  list.scrollTop=0;
  if(mode==='personal')list.querySelector('.my-row')?.scrollIntoView({block:'nearest'});
 }
 const showHome=()=>{scope=read('last','0');open(read('friends',[]).length?'friends':'personal');};
 $('rank-home').onclick=showHome;
 $('career-entry').onclick=e=>{e.preventDefault();showHome();};
 $('rank-details').href=$('career-entry').href;
 select.onchange=()=>{scope=select.value;render();list.scrollTop=0;};
 for(const b of tab.children)b.onclick=()=>open(b.dataset.mode);
 for(const b of $('rank-filter').children)b.onclick=()=>{metric=b.dataset.metric;render();list.scrollTop=0;};
 $('rank-share').onclick=async()=>{
  const mine=me(),link=new URL('./?v=21.2.0'+(test?'&test=1':''),location.href);
  link.hash='score='+[id,mine.palms,mine.levels,mine.distance,mine.date].join('.');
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
  const area=$('rank-invite');area.hidden=false;
  area.firstElementChild.textContent='跑友 '+invite.id.slice(-4).toUpperCase()+' · '+invite.palms+' 掌 · '+invite.levels+' 关 · '+invite.distance+' 米';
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
 return function record(stage,runId,value,hits,stars){
  const n=String(stage),button=$(stage?'rank-result':'rank-endless');
  const entry={id:runId,date:Date.now(),value,hits,stars};
  const rows=[entry,...records(n).filter(r=>r.id!==runId)].slice(0,50);
  const saved=write('stage-'+n,rows);
  if(saved){recent=entry;write('last',n);}
  const place=rankOf(rows.map(r=>r.value),value);
  button.hidden=false;
  button.textContent=saved?(stage?'本关':'极限')+'个人榜 · 第 '+place+' 名  ›':'查看排行榜 ›';
  button.onclick=()=>{scope=n;open();};
 };
}
