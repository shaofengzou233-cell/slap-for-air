const CAREER_KEY='air-career-v1';
const JOURNAL_INTERVAL=1300;
const COMPACT_INTERVAL=8500;

export const TITLES=Object.freeze([
 [100,'初出茅掌'],[500,'路过就是一掌'],[1000,'站台快手'],[3000,'左右开弓'],
 [5000,'巴掌打工人'],[10000,'一掌一个'],[30000,'高铁掌门人'],[50000,'人形电风扇'],
 [100000,'掌声雷动'],[500000,'传说中的那只手'],
].map(([at,name])=>Object.freeze({at,name})));

const keyFor=test=>test?CAREER_KEY+'-test':CAREER_KEY;
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const safeJson=raw=>{try{return JSON.parse(raw);}catch{return null;}};
const format=new Intl.NumberFormat('zh-CN');
export const careerNumber=n=>format.format(n);

export function careerTitle(palms){
 const next=TITLES.find(item=>item.at>palms)??null;
 const current=TITLES.findLast(item=>item.at<=palms)??null;
 return {current,next,remaining:next?next.at-palms:0};
}

function base(raw){
 const value=safeJson(raw);
 return {campaign:Math.min(count(value?.campaign),count(value?.palms)),palms:count(value?.palms),sources:count(value?.sources),shownThrough:count(value?.shownThrough),
  applied:Array.isArray(value?.applied)?value.applied.filter(name=>typeof name==='string'):[]};
}
function pending(storage,key){
 const prefix=key+':batch:';
 const entries=[];
 for(let i=0;i<storage.length;i++){
  const name=storage.key(i);
  if(!name?.startsWith(prefix))continue;
  const row=safeJson(storage.getItem(name));
  const palms=count(row?.palms),sources=count(row?.sources);
  if(palms&&sources<=palms)entries.push({name,palms,sources,campaign:Math.min(count(row.campaign),palms)});
 }
 return entries;
}
function combine(snapshot,rows){
 for(const {name,palms,sources,campaign} of rows){
  if(snapshot.applied.includes(name))continue;
  snapshot.palms+=palms;
  snapshot.campaign+=campaign;
  snapshot.sources+=sources;
 }
 return snapshot;
}

export function readCareer(test=false,split=false){
 try{
  const key=keyFor(test),storage=localStorage;
  // A different tab may compact while this view is scanning journal keys.
  for(let retry=0;retry<4;retry++){
   const raw=storage.getItem(key),rows=pending(storage,key);
   if(raw===storage.getItem(key)){
    const {palms,sources,campaign}=combine(base(raw),rows);
    return split?{palms,sources,campaign}:{palms,sources};
   }
  }
  const {palms,sources,campaign}=combine(base(storage.getItem(key)),pending(storage,key));
  return split?{palms,sources,campaign}:{palms,sources};
 }catch{return split?{palms:0,sources:0,campaign:0}:{palms:0,sources:0};}
}

function withCareerLock(key,apply){
 if(globalThis.navigator?.locks?.request)return navigator.locks.request(key,apply).catch(()=>null);
 if(!globalThis.indexedDB)return Promise.resolve(null);
 // Older browsers can serialize the same synchronous operation in an IDB transaction.
 return new Promise(resolve=>{
  const request=indexedDB.open(key+'-mutex',1);
  let blocked=false;
  request.onupgradeneeded=()=>request.result.createObjectStore('locks');
  request.onblocked=()=>{blocked=true;resolve(null);};
  request.onerror=()=>resolve(null);
  request.onsuccess=()=>{
   const db=request.result;
   if(blocked){db.close();return;}
   let value;
   const transaction=db.transaction('locks','readwrite');
   const gate=transaction.objectStore('locks').get('career');
   gate.onsuccess=()=>{value=apply();};
   transaction.oncomplete=()=>{db.close();resolve(value);};
   transaction.onabort=transaction.onerror=()=>{db.close();resolve(null);};
  };
 });
}

export function compactCareer(test=false,claimTitle=false){
 const key=keyFor(test);
 return withCareerLock(key,()=>{
  try{
   const storage=localStorage,raw=storage.getItem(key),rows=pending(storage,key);
   const totals=combine(base(raw),rows);
   const title=careerTitle(totals.palms).current;
   const wantTitle=typeof claimTitle==='function'?claimTitle():claimTitle;
   const unlocked=wantTitle&&title?.at>totals.shownThrough?title:null;
   if(unlocked)totals.shownThrough=unlocked.at;
   // A receipt makes replay after an interruption between write and delete safe.
   // The next compaction drops receipts whose journal keys are already gone.
   totals.applied=rows.map(row=>row.name);
   if(rows.length||unlocked||raw&&base(raw).applied.length)storage.setItem(key,JSON.stringify(totals));
   for(const {name} of rows)storage.removeItem(name);
   return unlocked;
  }catch{return null;}
 });
}

export class CareerCounter{
 constructor(test=false){
  this.test=test;
  this.key=keyFor(test);
  this.queue={palms:0,sources:0,campaign:0};
  this.round={palms:0,sources:0};
  this.seen=new WeakSet();
  this.timer=null;
  this.lastCompaction=0;
 }
 record(source,campaign=false){
  const first=!this.seen.has(source);
  this.seen.add(source);
  this.queue.palms++;
  if(campaign)this.queue.campaign++;
  this.round.palms++;
  if(first){this.queue.sources++;this.round.sources++;}
  if(this.timer===null)this.timer=setTimeout(()=>this.flush(),JOURNAL_INTERVAL);
 }
 flush(forceCompact=false){
  clearTimeout(this.timer);
  this.timer=null;
  if(this.queue.palms){
   try{
    const id=crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
    localStorage.setItem(this.key+':batch:'+id,JSON.stringify(this.queue));
    this.queue={palms:0,sources:0,campaign:0};
   }catch{return false;}
  }
  if(forceCompact||Date.now()-this.lastCompaction>=COMPACT_INTERVAL){
   this.lastCompaction=Date.now();
   void compactCareer(this.test);
  }
  return true;
 }
 start(){
  this.flush(true);
  this.round={palms:0,sources:0};
 }
}

