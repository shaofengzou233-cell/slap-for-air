import {GLOVE_NAMES,REWARD_NODES,STAR_DOME_REWARD,availableGloves,rewardTier} from './glove-rewards.js?v=17.0.0';
import {LAST_STAGE,TRANSFER_FIRST_STAGE,FIRST_STAGE_TARGETS,firstStageGates} from './stage-config.js?v=21.0.0';

export const CHAPTER_KEY = 'air-chapter-one-v1';
export const TEST_CHAPTER_KEY=CHAPTER_KEY+'-test';
export const WINS_PER_TICKET=5;
const chapterKey=test=>test?TEST_CHAPTER_KEY:CHAPTER_KEY;
const LEGACY_KEY = 'air-level-two-short-bench-v4';

function parse(value) {
  try { return JSON.parse(value); } catch { return null; }
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function readChapter(test=false) {
  const fallback = {unlocked:1, recent:1, records:{}, tutorials:{}, gloves:0, bonusClaimed:false, skins:[], skinClaims:{}, equippedSkin:null, runs:{}, ticketClaims:{}, challengeRuns:{}, challengeBest:{}};
  try {
    const chapter = parse(localStorage.getItem(chapterKey(test)));
    const legacy = test?null:parse(localStorage.getItem(LEGACY_KEY));
    const records=asLedger(chapter?.records),runs=asLedger(chapter?.runs);
    const first=records[1];
    if(first?.stars>0&&Number.isSafeInteger(first.hits)&&first.hits>=0&&first.hits<=FIRST_STAGE_TARGETS){
      const score=first.hits*100;
      records[1]={...first,score,stars:Math.max(first.stars,firstStageGates().filter(gate=>score>=gate).length)};
    }
    const lastLegacyStage=TRANSFER_FIRST_STAGE-1;
    const finishedOldRoute=records[lastLegacyStage]?.stars>0||Object.values(runs).includes(lastLegacyStage);
    const finishedStage23=records[23]?.stars>0||Object.values(runs).includes(23);
    const finishedStage24=records[24]?.stars>0||Object.values(runs).includes(24);
    const storedUnlock=count(chapter?.unlocked);
    const unlocked = Math.min(LAST_STAGE, Math.max(legacy?.stars > 0 ? 3 : 1,storedUnlock,
      records[5]?.stars>0?6:0,records[10]?.stars>0?11:0,records[15]?.stars>0?16:0,
      finishedOldRoute?TRANSFER_FIRST_STAGE:0,finishedStage23?24:0,finishedStage24?25:0));
    const lastPlayed=count(chapter?.recent)||1;
    let recent=lastPlayed;
    if(finishedOldRoute&&storedUnlock===lastLegacyStage&&lastPlayed===lastLegacyStage)recent=TRANSFER_FIRST_STAGE;
    if(finishedStage23&&storedUnlock===23&&lastPlayed===23)recent=24;
    if(finishedStage24&&storedUnlock===24&&lastPlayed===24)recent=25;
    const skins=Array.isArray(chapter?.skins)?[...new Set(chapter.skins.filter(id=>Object.hasOwn(GLOVE_NAMES,id)))]:[];
    const skinClaims=Object.fromEntries(Object.keys(REWARD_NODES).flatMap(id=>{
      const record=chapter?.skinClaims?.[id];
      return record&&Number.isSafeInteger(record.hits)&&record.hits>=0?[ [id,record] ]:[];
    }));
    return {
      challengeRuns:asLedger(chapter?.challengeRuns),challengeBest:asLedger(chapter?.challengeBest),
      tutorials:asLedger(chapter?.tutorials),runs,ticketClaims:asLedger(chapter?.ticketClaims),
      skins,skinClaims,equippedSkin:skins.includes(chapter?.equippedSkin)?chapter.equippedSkin:null,
      unlocked,recent:Math.max(1,Math.min(test?LAST_STAGE:unlocked,recent)),
      records,
      gloves:count(chapter?.gloves), bonusClaimed:chapter?.bonusClaimed === true,
    };
  } catch { return fallback; }
}

function asLedger(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}

function changeChapter(update,strict=false,test=false) {
  const key=chapterKey(test);
  const change = () => {
    const chapter = readChapter(test);
    if (!update(chapter)) return false;
    try {
      localStorage.setItem(key, JSON.stringify(chapter));
      return true;
    } catch { return false; }
  };
  if(navigator.locks?.request)return navigator.locks.request(key,change).catch(()=>false);
  return new Promise(resolve=>{
    const fallback=()=>resolve(strict?false:change());
    if(!globalThis.indexedDB){fallback();return;}
    const request=indexedDB.open(key+'-locks',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('locks');
    let blocked=false;
    request.onerror=fallback;
    request.onblocked=()=>{blocked=true;fallback();};
    request.onsuccess=()=>{
      const db=request.result;
      if(blocked){db.close();return;}
      const tx=db.transaction('locks','readwrite');
      let result=false;
      const lock=tx.objectStore('locks').get('chapter');
      lock.onsuccess=()=>{result=change();};
      tx.oncomplete=()=>{db.close();resolve(result);};
      tx.onabort=tx.onerror=()=>{db.close();resolve(false);};
    };
  });
}

export function beginChapterLevel(level, use, test) {
  return changeChapter(chapter => {
    chapter.recent = level;
    if (use) {
      if (chapter.gloves < 1) return false;
      chapter.gloves--;
    }
    return true;
  },false,test);
}

export function saveChapterResult(level,score,test,runId){
  return changeChapter(chapter=>{
    if(score.stars>0&&Number.isInteger(level)&&level>=1&&level<=LAST_STAGE){
      chapter.unlocked=Math.max(chapter.unlocked,Math.min(LAST_STAGE,level+1));
      if(typeof runId==='string'&&/^[a-f0-9-]{24,64}$/.test(runId)&&!Object.hasOwn(chapter.runs,runId)){
        chapter.runs[runId]=level;
        bankFullCollection(chapter);
      }
    }
    for(const [key,value] of Object.entries(chapter.records)){
      if(!Number.isInteger(+key)||+key<1||+key>LAST_STAGE||!value||typeof value!=='object')delete chapter.records[key];
    }
    if(Number.isInteger(level)&&level>=1&&level<=LAST_STAGE){
      const previous=chapter.records[level];
      if(!previous||score.hits>previous.hits||score.stars>previous.stars){
        chapter.records[level]=!previous?score:score.hits>previous.hits?
          {...score,stars:Math.max(score.stars,previous.stars)}:{...previous,stars:score.stars};
      }
    }
    return true;
  },false,test);
}

export function saveChallenge(runId,credits,record,test=false){
 if(typeof runId!=='string'||!/^[a-f0-9-]{24,64}$/.test(runId))return Promise.resolve(false);
 return changeChapter(chapter=>{
  if(count(credits)>count(chapter.challengeRuns[runId])){
   chapter.challengeRuns[runId]=credits;
   bankFullCollection(chapter);
  }
  for(const metric of ['score','hits','distance']){
   chapter.challengeBest[metric]=Math.max(count(chapter.challengeBest[metric]),count(record[metric]));
  }
  return true;
 },false,test);
}

export function collectionComplete(chapter){
 return Object.keys(GLOVE_NAMES).every(key=>chapter.skins?.includes(key));
}

// After the last unlock every further ticket would only give a boost.
// Credit it inside the same locked save, including unspent tickets from older builds.
function bankFullCollection(chapter){
 if(!collectionComplete(chapter))return;
 for(const ticket of rewardProgress(chapter).pending){
  chapter.ticketClaims[ticket]={skin:null,boost:true,auto:true};
  chapter.gloves++;
 }
}

export function rewardProgress(chapter){
 const wins=Object.keys(chapter.runs).length+
  Object.values(chapter.challengeRuns??{}).reduce((total,value)=>total+count(value),0);
 const earned=Math.floor(wins/WINS_PER_TICKET);
 const pending=[];
 for(let id=1;id<=earned;id++)if(!Object.hasOwn(chapter.ticketClaims,id))pending.push(id);
 return {wins,part:wins%WINS_PER_TICKET,pending};
}

export function hasBonus(chapter=readChapter(),id=STAR_DOME_REWARD){
 const node=REWARD_NODES[id];
 return Boolean(node&&(chapter.records[node.level]?.stars>0||(!((node.level===5)&&chapter.bonusClaimed)&&node.level<LAST_STAGE&&chapter.unlocked>node.level))&&!chapter.skinClaims?.[id]);
}

export function markTutorial(id,test=false){
 return changeChapter(chapter=>{chapter.tutorials[id]=true;return true;},false,test);
}

export function equipGlove(id,test=false){
 return changeChapter(chapter=>{
  if(id!==null&&!chapter.skins.includes(id))return false;
  chapter.equippedSkin=id;
  return true;
 },false,test);
}

function award(chapter,hits,id,legacy=false){
 const pool=availableGloves(id,hits,chapter.skins);
 const skin=pool.length?pool[crypto.getRandomValues(new Uint32Array(1))[0]%pool.length]:null;
 const boost=legacy||!skin;
 if(skin)chapter.skins.push(skin);
 if(boost)chapter.gloves++;
 return {skin,hits,tier:rewardTier(id,hits).label,boost};
}

export async function claimRewards(hits,{id=null,ticket=null,test=false}={}){
 if(!Number.isSafeInteger(hits)||hits<0)return null;
 let record=null;
 const saved=await changeChapter(chapter=>{
  const validTicket=Number.isSafeInteger(ticket)&&rewardProgress(chapter).pending.includes(ticket);
  const validNode=Boolean(id&&hasBonus(chapter,id));
  if(ticket!==null&&!validTicket)return false;
  if(!validTicket&&!validNode)return false;
  const ticketRecord=validTicket?award(chapter,hits,STAR_DOME_REWARD):null;
  let fixed=null;
  if(validNode){
   fixed=award(chapter,hits,id,id===STAR_DOME_REWARD&&!chapter.bonusClaimed);
   chapter.skinClaims[id]=fixed;
   if(id===STAR_DOME_REWARD)chapter.bonusClaimed=true;
  }
  record=ticketRecord?{...ticketRecord,fixed}:fixed;
  if(ticketRecord)chapter.ticketClaims[ticket]=record;
  bankFullCollection(chapter);
  return true;
 },true,test);
 if(saved)return record;
 const current=readChapter(test);
 return ticket!==null?current.ticketClaims[ticket]??null:current.skinClaims[id]??null;
}

export function claimBonus(hits,id=STAR_DOME_REWARD){
 return claimRewards(hits,{id});
}
