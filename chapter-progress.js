import {GLOVE_NAMES,REWARD_NODES,STAR_DOME_REWARD,availableGloves,rewardTier} from './glove-rewards.js?v=16.0.0';

export const CHAPTER_KEY = 'air-chapter-one-v1';
const LEGACY_KEY = 'air-level-two-short-bench-v4';

function parse(value) {
  try { return JSON.parse(value); } catch { return null; }
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function readChapter() {
  const fallback = {unlocked:2, recent:1, records:{}, gloves:0, bonusClaimed:false, skins:[], skinClaims:{}, equippedSkin:null};
  try {
    const chapter = parse(localStorage.getItem(CHAPTER_KEY));
    const legacy = parse(localStorage.getItem(LEGACY_KEY));
    const unlocked = Math.min(20, Math.max(legacy?.stars > 0 ? 3 : 2, count(chapter?.unlocked),chapter?.records?.[5]?.stars>0?6:0,chapter?.records?.[10]?.stars>0?11:0,chapter?.records?.[15]?.stars>0?16:0));
    const skins=Array.isArray(chapter?.skins)?[...new Set(chapter.skins.filter(id=>Object.hasOwn(GLOVE_NAMES,id)))]:[];
    const skinClaims=Object.fromEntries(Object.keys(REWARD_NODES).flatMap(id=>{
      const record=chapter?.skinClaims?.[id];
      return record&&Number.isSafeInteger(record.hits)&&record.hits>=0?[ [id,record] ]:[];
    }));
    return {
      skins,skinClaims,equippedSkin:skins.includes(chapter?.equippedSkin)?chapter.equippedSkin:null,
      unlocked, recent:Math.max(1, Math.min(unlocked, count(chapter?.recent) || 1)),
      records:chapter?.records && typeof chapter.records === 'object' ? chapter.records : {},
      gloves:count(chapter?.gloves), bonusClaimed:chapter?.bonusClaimed === true,
    };
  } catch { return fallback; }
}

function changeChapter(update,strict=false) {
  const change = () => {
    const chapter = readChapter();
    if (!update(chapter)) return false;
    try {
      localStorage.setItem(CHAPTER_KEY, JSON.stringify(chapter));
      return true;
    } catch { return false; }
  };
  if(navigator.locks?.request)return navigator.locks.request(CHAPTER_KEY,change).catch(()=>false);
  return new Promise(resolve=>{
    const fallback=()=>resolve(strict?false:change());
    if(!globalThis.indexedDB){fallback();return;}
    const request=indexedDB.open(CHAPTER_KEY+'-locks',1);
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
    if (!test) chapter.recent = level;
    if (use) {
      if (chapter.gloves < 1) return false;
      chapter.gloves--;
    }
    return true;
  });
}

export function saveChapterResult(level, score, test) {
  if (test) return Promise.resolve(false);
  return changeChapter(chapter => {
    if (score.stars > 0) chapter.unlocked = Math.max(chapter.unlocked, Math.min(20, level + 1));
    for (const [key, value] of Object.entries(chapter.records)) {
      if (+key < 3 || +key > 20 || !value || typeof value !== 'object') delete chapter.records[key];
    }
    if (level > 2) {
      const previous = chapter.records[level];
      if (!previous || score.hits > previous.hits) {
        chapter.records[level] = previous?.stars > score.stars
          ? {...score, stars:previous.stars} : score;
      }
    }
    return true;
  });
}

export function hasBonus(chapter=readChapter(),id=STAR_DOME_REWARD){
 const node=REWARD_NODES[id];
 return Boolean(node&&chapter.records[node.level]?.stars>0&&!chapter.skinClaims?.[id]);
}

export function equipGlove(id){
 return changeChapter(chapter=>{
  if(id!==null&&!chapter.skins.includes(id))return false;
  chapter.equippedSkin=id;
  return true;
 });
}

export async function claimBonus(hits,id=STAR_DOME_REWARD){
 if(!Number.isSafeInteger(hits)||hits<0)return null;
 let record=null;
 const saved=await changeChapter(chapter=>{
  if(!hasBonus(chapter,id))return false;
  const pool=availableGloves(id,hits,chapter.skins);
  const skin=pool.length?pool[crypto.getRandomValues(new Uint32Array(1))[0]%pool.length]:null;
  const boost=(id===STAR_DOME_REWARD&&!chapter.bonusClaimed)||!skin;
  if(skin)chapter.skins.push(skin);
  if(boost)chapter.gloves++;
  if(id===STAR_DOME_REWARD)chapter.bonusClaimed=true;
  record={skin,hits,tier:rewardTier(id,hits).label,boost};
  chapter.skinClaims[id]=record;
  return true;
 },true);
 return saved?record:readChapter().skinClaims[id]??null;
}
