import {TRIAL_STAGES,railPassengerPose,TRAIN} from './trial-courses.js?v=21.1.0';
import {TrialScene} from './trial-scene.js?v=21.1.0';
import {CareerCounter,careerNumber,compactCareer,readCareer} from './career.js?v=20.2.0';
import {dressRunner} from './runner/model.js?v=20.0.0';
import {improveStation,Interchange,tunnelBlend,airPalmContact} from './interchange.js?v=20.5.2';
import {ENDLESS,EndlessRun,endlessSection,challengePace,challengeSpeed,difficultyAge} from './endless.js?v=21.1.0';
import {LIFT,FREE_PALM} from './third-chapter.js?v=20.1.0';
import {LAST_STAGE,TRANSFER_FIRST_STAGE} from './stage-config.js?v=21.0.0';
import {commuterPosition} from './transfer-chapter.js?v=21.1.0';
import {BOUNCE,bounceHeight,crossesSpring,landingReach,inLandingSweep} from './bounce.js?v=20.5.0';
import {SERVICE_GATE,createGateDanger,gatePose,gateRecovery,gateLead} from './warning-gate.js?v=20.5.2';
import {setChapterProps,drawChapterProps} from './lift-scene.js?v=17.1.0';
import {JUMP,jumpHeight,isJumpGesture,obstacleAt} from './second-chapter.js?v=20.1.0';
import {setCourseObjects,poseCourseObjects} from './course-objects.js?v=21.1.0';
import {GLOVE_NAMES,REWARD_NODES} from './glove-rewards.js?v=17.0.0';
import {Chase} from './chase.js?v=21.1.0';
import {posedBounds,boxMetric,floorTop} from './cover-fit.js?v=17.0.0';
import {sweptHand} from './contact.js?v=17.0.0';
import {DomeEnding,DOME_TIMING} from './ending.js?v=17.0.0';
import {World,T,box} from './world.js?v=20.5.3';
import {TUNING,LEVEL,course,runSpeed,boostProgress,normalizeSeed} from './pace-config.js?v=17.0.0';
import {CHEER_WAV} from './cheer-sample.js?v=17.0.0';
import {clamp,movementStep,canReach,Leverage,Round} from './mechanics.js?v=17.0.0';
import {blocksPalm,reachesLiftDoor,slidePastBins,slidePastCourse,RUNNER_RADIUS} from './obstacles.js?v=20.5.2';
import {levelTwoCourse,readLevelTwoRecord,LEVEL_TWO_SEEDS,LEVEL_TWO_RECORD,LEVEL_TWO_BURST} from './level-two.js?v=17.0.0';
import {CHAPTER,chapterResult,chapterStarGates,chapterBoost,chapterCourse,crossing,dashSpeed} from './chapter.js?v=21.1.0';
import {CHAPTER_KEY,TEST_CHAPTER_KEY,readChapter,beginChapterLevel,saveChapterResult,saveChallenge,hasBonus,markTutorial,rewardProgress,collectionComplete,WINS_PER_TICKET} from './chapter-progress.js?v=21.1.0';
import {setChapterTerrain} from './chapter-terrain.js?v=21.0.0';
const $=s=>document.querySelector(s),show=(s,v=true)=>$(s).classList.toggle('hidden',!v),store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let world;try{world=new World($('#world'));}catch(e){show('#load-error');throw e;}
// Eight encounters of at most thirteen targets, plus eighteen approach targets and twenty-eight finale targets.
const figureCapacity=Math.max(330,course(false,1).targets.length,...LEVEL_TWO_SEEDS.flatMap(seed=>[
 levelTwoCourse(seed).targets.length,...[3,4,5].map(stage=>chapterCourse(stage,seed).targets.length),
]));
const dome=new DomeEnding(world,figureCapacity);
const exitDepth=.63, finishCrowdPreview=29;
let exitDistance=0,lastTargetDistance=0,endingCutoff=0;
const query=new URLSearchParams(location.search);
const endlessMode=query.get('challenge')==='1';
improveStation(world);
const syncHero=dressRunner(world.hero,{alignHands:true});
let interchange=endlessMode?new Interchange(world):null;
let chapterScenery=null,chapterBoostUntil=0,chapterNextBoost=0;
let transferStride=0,transferEffort=1;
const showcase=endlessMode&&query.get('tour')==='1';
const previewAge=endlessMode&&[30,60,90,180,240].includes(Number(query.get('from')))?Number(query.get('from')):0;
let flightAt=-Infinity,flightLanded=true,activeBelt=null,beltAt=-Infinity;
let bounceRun=null,bounceLand=null,gateFall=null,gateDanger=null,gateClearance=null,escapeBeat=0;
const spentSprings=new Set();
let springBoxes=[],playerCourseObstacles=[];
const bouncing=(t=round.elapsed)=>!!bounceRun&&t-bounceRun.at<BOUNCE.seconds;
const flightWrist=new T.Vector3();
const previousAirTargets=new Map();
const usedJets=new Set();
const flying=(t=round.elapsed)=>t>=flightAt&&t-flightAt<ENDLESS.flightSeconds;
const flightHeight=t=>{
 const age=t-flightAt;
 return ENDLESS.flightHeight*T.MathUtils.smoothstep(age,0,.39)*(1-T.MathUtils.smoothstep(age,2.38,ENDLESS.flightSeconds));
};
let endlessRun=null,nextSection=0,challengeSections=[],nextStreamBay=-1,activeWater=null,caseBypass=null,steerIntentUntil=-Infinity;
const endlessArrays=['targets','courseObstacles','lifts','palms','dashes','attackWindows','tunnels','belts','jets'];
const challengeMetrics=()=>({score:endlessRun.score,hits:round.hits,distance:Math.floor(round.distance)});
const devMode=query.get('dev')==='1'||query.get('test')==='1';
$('#developer-tools').hidden=!devMode;
let short=devMode&&query.get('segment')==='short',variant=devMode&&query.get('mechanism')==='cut'?'cut':'auto';$('#segment').value=short?'short':'full';$('#mechanism').value=variant;
function freshSeed(){return crypto.getRandomValues(new Uint32Array(1))[0];}
const requestedSeed=query.has('seed')?normalizeSeed(query.get('seed')):null;
const testChapter=devMode||Boolean(previewAge);
const career=new CareerCounter(testChapter);
const careerEntry=$('#career-entry');
if(testChapter)careerEntry.href='./career.html?v=21.0.0&test=1';
let careerRoll=null;
for(const panel of document.querySelectorAll('.career-increase')){
 panel.querySelector('button').addEventListener('click',()=>drawCareerRoll(careerRoll?.until??0));
}
function refreshCareerEntry(){
 $('#career-total').textContent=careerNumber(readCareer(testChapter).palms);
}
function drawCareerRoll(now){
 if(!careerRoll)return;
 const {panel,value,from,total,start,until}=careerRoll;
 const phase=clamp((now-start)/(until-start),0,1);
 value.textContent=careerNumber(Math.round(total-(total-from)*(1-phase)**3));
 if(phase===1){
  panel.removeAttribute('data-counting');
  careerRoll=null;
 }
}
function displayRunCareer(){
 if(isTrial()){show('#career-increase',false);return;}
 const panel=$(endlessRun?'#challenge-career-increase':'#career-increase');
 const palms=career.round.palms;
 const saved=career.flush(true);
 const total=readCareer(testChapter).palms;
 const from=saved?Math.max(0,total-palms):total;
 const animate=saved&&palms>0&&!reduced;
 const value=panel.querySelector('strong');
 const summary=panel.querySelector('.career-summary-line');
 const titleLine=panel.querySelector('.career-unlocked');
 show('#'+panel.id);
 summary.setAttribute('aria-label',`累计 ${careerNumber(total)} 掌，${saved?'本局加 '+careerNumber(palms)+' 掌':'本局掌数暂未保存'}`);
 value.textContent=careerNumber(animate?from:total);
 panel.querySelector('.career-delta').textContent=saved?'本局 +'+careerNumber(palms):'掌数暂未保存';
 titleLine.textContent='';
 panel.toggleAttribute('data-counting',animate);
 const start=performance.now();
 careerRoll=animate?{panel,value,from,total,start,until:start+480}:null;
 if(!palms||!saved||short)return;
 const stamp=runId;
 void compactCareer(testChapter,()=>round.state==='result'&&stamp===runId).then(title=>{
  if(title&&round.state==='result'&&stamp===runId)titleLine.textContent='解锁称号「'+title.name+'」';
 });
}
window.addEventListener('pagehide',()=>career.flush(true));
window.addEventListener('storage',refreshCareerEntry);
document.addEventListener('freeze',()=>career.flush(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)career.flush(true);});

const transferPicker=$('#transfer-picker');
$('#stage-map').append(transferPicker);
const chapters=[[21,30,'第四章 · 地下换乘'],[31,35,'第五章 · 雨天站台'],[36,LAST_STAGE,'第六章 · 春运高峰']];
const pickers=chapters.map(([from,to,title],i)=>{
 const picker=i?transferPicker.cloneNode(false):transferPicker;
 if(i){picker.id='chapter-'+from;picker.innerHTML='<summary></summary><div class="level-picker"></div>';transferPicker.parentNode.append(picker);}
 picker.classList.add('express-picker');
 picker.querySelector('summary').textContent=title+' · '+from+'–'+to;
 for(let stage=from;stage<=to;stage++){
  const button=document.createElement('button');
  button.id='choose-'+stage;
  button.type='button';
  button.dataset.upperLevel=stage;
  button.textContent='第 '+stage+' 关';
  button.append(document.createElement('small'));
  picker.querySelector('.level-picker').append(button);
  const quick=document.createElement('button');
  quick.type='button';quick.dataset.trial=stage;
  const number=document.createElement('b');
  number.textContent=button.textContent;
  quick.append(number,CHAPTER[stage].title);
  $('.trial-grid').append(quick);
 }
 return picker;
});
const levelButtons=['#choose-one','#choose-two','#choose-three','#choose-four','#choose-five','#choose-six','#choose-seven','#choose-eight','#choose-nine','#choose-ten'].map($).concat([...document.querySelectorAll('[data-upper-level]')]);
let chapter=readChapter(testChapter);
const requestedLevel=Number(query.get('level'));
const validLevel=Number.isInteger(requestedLevel)&&requestedLevel>=1&&requestedLevel<=LAST_STAGE;
const firstLevelLink=!validLevel&&(requestedSeed!==null||query.has('segment')||query.has('mechanism'));
const directLevel=firstLevelLink?1:validLevel&&(testChapter||requestedLevel<=chapter.unlocked)?requestedLevel:chapter.recent;
// Trial rounds never advance the campaign, spend gloves or earn tickets.
let freePlay=!endlessMode&&validLevel&&requestedLevel>=TRANSFER_FIRST_STAGE&&
 (query.get('trial')==='1'||!testChapter&&requestedLevel>chapter.unlocked);
const isTrial=()=>freePlay;
let trialScene=null,returnStage=chapter.recent;
let level=endlessMode?11:freePlay?requestedLevel:directLevel;
const previewFragment=()=>devMode&&level===requestedLevel?query.get('fragment'):null;
let previewTwo=level===2&&devMode&&query.get('devSlice')==='1';
const seeds=Object.fromEntries(levelButtons.map((_,i)=>{
 const number=i+1;
 return [number,number===2?
  (level===number&&LEVEL_TWO_SEEDS.includes(requestedSeed)?requestedSeed:LEVEL_TWO_SEEDS[0]):
  (level===number?requestedSeed??(number===1||number>=25?freshSeed():17):number===1||number>=25?freshSeed():17)];
}));
let boostTuning=TUNING.boost, finaleStart=LEVEL.finaleStart, starting=false, chapterSave=Promise.resolve();
let seed=isTrial()?requestedSeed??freshSeed():seeds[level],detour=null,blockedLast=null,combo=0,bestCombo=0,lastComboHit=-Infinity;
let scoredResult=null,runId=null;
const starNames=['一星','二星','三星'];
const starTicks=[...$('#star-meter').querySelectorAll('span')];
let starGates=CHAPTER[2].gates,maxStarScore=starGates.at(-1);
const round=new Round(),leverage=new Leverage();let layout,player={x:0,z:TUNING.startZ},steerX=0,sources=[],background=[],routeIndex=0,backgroundIndex=0,swings=[null,null],drag=null,keys=new Set(),lastInput=-10;
let time=0,last=performance.now(),endAge=0,fromPause='playing',firstHit=null,events=[],frameTimes=[],maxActors=0,maxDraws=0,maxSources=0,strikeSide=1,boostAt=null,stridePhase,ready=0;
const fallPivot=new T.Vector3();
let previousHands=null, previousTorsos=new Map();
let muted=store.get('air-muted')==='1',audio=null,noiseBuffer=null,crowdBuffer=null,toastTimer=0;
let impactBus=null,actionClips=null,impactIndex=0;
const actionVoices=new Map(),pendingImpacts=[];
const audioTrace=query.get('auditAudio')==='1'?{impacts:[],peakVoices:0}:null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function soundUI(){
 const button=$('#sound');
 button.classList.toggle('muted',muted);
 button.setAttribute('aria-label',muted?'开启音效':'关闭音效');
}soundUI();
function unlockAudio(){
 if(muted)return;
 try{
  if(!audio){
   audio=new(window.AudioContext||window.webkitAudioContext)();
   noiseBuffer=audio.createBuffer(1,audio.sampleRate*.18,audio.sampleRate);
   const buffer=noiseBuffer.getChannelData(0);
   for(let i=0;i<buffer.length;i++)buffer[i]=(Math.random()*2-1)*Math.exp(-i/buffer.length*9);
   impactBus=audio.createDynamicsCompressor();
   impactBus.threshold.value=-3.5;impactBus.knee.value=2;impactBus.ratio.value=8;
   impactBus.attack.value=.001;impactBus.release.value=.032;
   impactBus.connect(audio.destination);
   actionClips=Object.fromEntries(['hit','burst','heavy','double'].map(kind=>[
    kind,[0,1,2].map(i=>makeActionClip(kind,i)),
   ]));
   const wav=Uint8Array.from(atob(CHEER_WAV),c=>c.charCodeAt(0));
   audio.decodeAudioData(wav.buffer).then(buffer=>{crowdBuffer=buffer;}).catch(()=>{});
  }
  audio.resume().catch(()=>{});
 }catch{}
}
const endingAudio=new Set();
function trackEnding(node){endingAudio.add(node);node.onended=()=>endingAudio.delete(node);}
function stopEndingAudio(){for(const node of endingAudio){try{node.stop();}catch{}}endingAudio.clear();}
function tone(freq,dur=.1,gain=.04,end=80,ending=false){
 if(muted||!audio)return;
 const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
 o.type='triangle';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);
 g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
 o.connect(g);g.connect(audio.destination);
 if(ending)trackEnding(o);
 o.start(t);o.stop(t+dur);
}
function noise(gain=.2,cutoff=4500,ending=false,delay=0,pan=0){
 if(muted||!audio)return;
 const n=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();
 n.buffer=noiseBuffer;g.gain.value=gain;f.type='lowpass';f.frequency.value=cutoff;n.connect(f);f.connect(g);
 if(pan&&audio.createStereoPanner){
  const p=audio.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(audio.destination);
 }else g.connect(audio.destination);
 if(ending)trackEnding(n);
 n.start(audio.currentTime+delay);
}
function celebrate(){
 if(muted||!audio||!crowdBuffer)return false;
 const source=audio.createBufferSource(),gain=audio.createGain();
 source.buffer=crowdBuffer;
 gain.gain.value=.58;
 source.connect(gain);gain.connect(audio.destination);
 trackEnding(source);
 source.start();
 return true;
}
function makeActionClip(kind,variant){
 const pair=kind==='double',heavy=kind==='heavy',burst=kind==='burst';
 const duration=heavy?.097:.086;
 const rate=audio.sampleRate;
 const clip=audio.createBuffer(1,Math.round(rate*duration),rate),data=clip.getChannelData(0);
 const frequency=heavy?123:[180,215,197][variant];
 const alpha=1-Math.exp(-2*Math.PI*(heavy?4600:6500)/rate);
 const logSlide=Math.log(52/frequency)/duration;
 let random=4987+variant*231,fast=0;
 for(let i=0;i<data.length;i++){
  const t=i/rate;
  random=(Math.imul(random,1664525)+1013904223)>>>0;
  const raw=random/2147483648-1;
  fast+=(raw-fast)*alpha;
  // V13.2's broad noise attack and short downward triangle, with a faster tail.
  const phase=frequency*Math.expm1(logSlide*t)/logSlide;
  const triangle=2/Math.PI*Math.asin(Math.sin(2*Math.PI*phase));
  const noiseGain=pair?.48:heavy?.42:burst?.40:.34;
  const slideGain=pair?.115:heavy?.135:.105;
  const attack=fast*noiseGain*Math.exp(-t*59);
  const timbre=triangle*slideGain*Math.exp(-t*67);
  data[i]=Math.min(1,t*3400)*(attack+timbre)*Math.max(0,1-t/duration);
 }
 return clip;
}
function playAction(kind,variant,volume,pan,delay=0,trace=null){
 if(muted||audio?.state!=='running'||!actionClips)return;
 if(actionVoices.size>=6){
  const old=actionVoices.keys().next().value;
  old.stop();actionVoices.delete(old);
 }
 const source=audio.createBufferSource(),gain=audio.createGain();
 source.buffer=actionClips[kind][variant%actionClips[kind].length];
 gain.gain.value=volume;
 source.connect(gain);
 if(pan&&audio.createStereoPanner){
  const stereo=audio.createStereoPanner();stereo.pan.value=pan;gain.connect(stereo);stereo.connect(impactBus);
 }else gain.connect(impactBus);
 actionVoices.set(source,kind);
 source.onended=()=>actionVoices.delete(source);
 source.start(audio.currentTime+delay);
 if(audioTrace){
  audioTrace.peakVoices=Math.max(audioTrace.peakVoices,actionVoices.size);
  audioTrace.impacts.push({...trace,clip:kind,volume});
 }
}
// One filtered, continuous air sound. Foot cadence and sprint speed never start it.
let beltAir=null,airBuffer=null;
function syncBeltAir(){
 const audible=activeBelt&&!player.y&&!bouncing()&&!flying()&&!liftRun&&!muted&&audio?.state==='running'&&round.state==='playing';
 if(!audible){stopBeltAir();return;}
 if(beltAir)return;
 if(!airBuffer){
  airBuffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
  const data=airBuffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1);
 }
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
 source.buffer=airBuffer;source.loop=true;filter.type='lowpass';filter.frequency.value=740;filter.Q.value=.1;
 gain.gain.value=0;gain.gain.setTargetAtTime(.11,audio.currentTime,.085);
 source.connect(filter);filter.connect(gain);gain.connect(audio.destination);
 source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
 source.start();beltAir={source,gain};
}
function stopBeltAir(){
 if(!beltAir)return;
 const {source,gain}=beltAir;beltAir=null;
 gain.gain.setTargetAtTime(0,audio.currentTime,.019);
 source.stop(audio.currentTime+.10);
}
function stopActionAudio(){
 stopBeltAir();
 for(const source of actionVoices.keys()){
  try{source.stop();}catch{}
 }
 actionVoices.clear();
 pendingImpacts.length=0;
}
function flushImpacts(){
 if(!pendingImpacts.length)return;
 const firstTime=pendingImpacts[0].time;
 for(let i=0;i<pendingImpacts.length;){
  const impact=pendingImpacts[i++];
  let count=1,heavy=impact.heavy,pan=impact.side*.21;
  while(i<pendingImpacts.length&&pendingImpacts[i].time-impact.time<=.011){
   heavy||=pendingImpacts[i].heavy;
   pan+=pendingImpacts[i++].side*.21;count++;
  }
  const kind=count>1?'double':heavy?'heavy':impact.finale||impact.fromAir?'burst':'hit';
  playAction(kind,impactIndex++,count>1?.97:1,
   clamp(pan/count,-.21,.21),impact.time-firstTime,
   {time:impact.time,count});
  if(!muted&&navigator.vibrate&&!reduced)navigator.vibrate(heavy?19:8);
 }
 pendingImpacts.length=0;
}
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),1400);}
function resetInput(){drag=null;keys.clear();}
function uiState(){
 if(round.state!=='playing'){show('#gesture-guide',false);show('#case-swipe',false);}
 const playing=round.state==='playing';
 show('#home',!endlessMode&&round.state==='home');
 show('#challenge-gate',endlessMode&&round.state==='home');
 show('#hud',playing);
 show('#challenge-hud',endlessMode&&playing);
 show('#pause',playing||round.state==='ending');
 show('#pause-screen',round.state==='paused');
 if(round.state==='paused')$('#pause-screen h2').textContent=endlessMode?'极限挑战':$('#result-level-label').textContent;
 show('#result',!endlessMode&&round.state==='result');
 show('#challenge-result',endlessMode&&round.state==='result');
 document.body.classList.toggle('playing',round.state!=='home');
 document.body.classList.toggle('result-open',round.state==='result');
 document.body.classList.toggle('endless-active',endlessMode&&playing);
}
const groundAt=(z,x=0)=>world.groundHeight?.(z,x)??0;
function point(s){
 const {x,y,z}=s.actor.root.position;
 const torso=new T.Vector3(x,y+1.42,z+.10);
 const air=layout.jump?heightInAir():0;
 if(air<=.12)return torso;
 const head=s.actor.head.localToWorld(new T.Vector3(0,.085,.04));
 return torso.lerp(head,T.MathUtils.smoothstep(air,.12,.95));
}
function placeSource(source,dt){
 if(source.doorWalk){placeDoorSource(source);return;}
 if(source.walk){
  if(source.walk.kind==='linear'&&source.walk.seconds&&source.walk.start===Infinity&&round.distance>=source.walk.release){
   source.walk.start=round.elapsed;source.walk.end=round.elapsed+source.walk.seconds;
  }
  if(source.fast&&source.releasedAt===undefined&&round.distance>=source.walk.release){
   source.releasedAt=round.elapsed;
   events.push({kind:'commuter-release',target:source.id,time:round.elapsed,distance:round.distance});
  }
  const pose=source.walk.start===Infinity?{x:source.baseX,z:source.baseZ,heading:0,speed:0,travelled:0}:source.commuter?commuterPosition(source,round.elapsed):crossing(source,round.elapsed);
  source.x=pose.x;source.z=pose.z;
  source.gait=pose.speed===undefined?null:{effort:Math.min(source.commuter?1.15:.52,pose.speed*.18),phase:pose.travelled*5.6};
  if(pose.escaped&&source.active){
   source.active=false;source.state='commuter-exit';round.missed++;
   world.clearSmoke(source.id);
   events.push({kind:'commuter-escaped',target:source.id,time:round.elapsed,x:source.x,z:source.z});
  }
  const offset=pose.heading-source.actor.root.rotation.y;
  source.actor.root.rotation.y+=Math.atan2(Math.sin(offset),Math.cos(offset))*Math.min(1,dt*4);
 }else if(source.motion){
  source.x=source.baseX+Math.sin(round.elapsed*TUNING.generation.motionRate+source.phase)*source.motion;
 }
 source.actor.root.position.set(source.x,groundAt(source.z,source.x),source.z);
}
function streamChallenge(){
 let changed=false;
 const distance=round.distance;
 while(nextSection*ENDLESS.span<distance+TUNING.previewDistance+5){
  const section=endlessSection(seed,nextSection++,round.elapsed,distance,previewAge);
  challengeSections.push(section);
  interchange.add(section);
  for(const key of endlessArrays)layout[key].push(...section[key]);
  changed=true;
 }
 while(challengeSections.length>1&&(nextSection-challengeSections.length+1)*ENDLESS.span<distance-28){
  const expired=challengeSections.shift();
  interchange.remove(expired);
  for(const jet of expired.jets)usedJets.delete(jet.id);
  for(const obstacle of expired.courseObstacles)if(obstacle.kind==='spring')spentSprings.delete(obstacle.id);
  routeIndex-=expired.targets.length;
  for(const key of endlessArrays)layout[key].splice(0,expired[key].length);
  for(const target of expired.targets)chase?.selected.delete(target.id);
  for(const lift of expired.lifts)usedLifts.delete(lift.id);
  for(const palm of expired.palms)spentPalms.delete(palm.id);
  for(const window of expired.attackWindows)chase?.windowUsed.delete(window);
  changed=true;
 }
 if(changed){
  setCourseObjects(world,layout.courseObstacles);
  indexSpringBoxes();
  setChapterTerrain(world,null,layout.dashes);
  setChapterProps(world,layout.lifts,layout.palms);
 }
 const water=challengeSections.find(section=>section.water?.d>=distance-17)?.water??null;
 if(chase&&water!==activeWater){chase.placeWater(water);activeWater=water;}
 const bay=Math.floor(-player.z/24);
 if(bay!==nextStreamBay){world.streamStation(player.z);nextStreamBay=bay;}
}
function fillRoute(){
 while(routeIndex<layout.targets.length&&layout.targets[routeIndex].d<round.distance+TUNING.previewDistance){const r=layout.targets[routeIndex++],actor=world.addActor('normal',r.doorWalk?TRAIN.inside:r.x,r.doorWalk?r.doorWalk.entryZ:r.z,r.pose);actor.root.rotation.y=(r.pose-1)*.13;const source={...r,baseX:r.x,baseZ:r.z,actor,active:!r.doorWalk,state:r.doorWalk?'disembarking':'smoking',age:0,smokeAt:0,puffAt:0,heavy:false,side:1};
 if(source.commuter){
  const hand=actor.arms[0].wrist;
  box(hand,0,-.25,.05,.26,.19,.15,source.fast?'#385a73':'#8a6046');
  box(hand,0,-.137,.05,.095,.05,.065,'#3a4d58');
  box(hand,0,-.238,.128,.049,.028,.008,'#d7b77b');
 }
 if(r.doorWalk)actor.cigarette.visible=false;
 if(level>2)placeSource(source,1);
 sources.push(source);}
 while(!endlessRun&&backgroundIndex<LEVEL.background.length&&LEVEL.background[backgroundIndex].d<Math.min(layout.length,round.distance+TUNING.previewDistance)){
  const r=LEVEL.background[backgroundIndex];
  const ending=r.group===LEVEL.background.at(-1).group;
  if(level===36&&!ending){backgroundIndex++;continue;}
  if(ending&&exitDistance-round.distance>finishCrowdPreview)break;
  backgroundIndex++;
  const actor=world.addActor(r.type,r.x,TUNING.startZ-r.d);
  const inward=r.x>0?-1:1;
  if(ending)dome.addSpectator(actor);
  else actor.root.rotation.y=r.type==='chat'?inward*(backgroundIndex%2?.67:2.45):inward*Math.PI*.5;
  background.push({...r,actor,id:'b'+backgroundIndex,ending});
 }
 maxActors=Math.max(maxActors,world.actors.length);maxSources=Math.max(maxSources,sources.filter(s=>s.active).length);
}
let chase;
function reset(gloves=false){
 trialScene?.dispose();
 trialScene=null;
 setCourseObjects(world);chase?.dispose();chase=null;stopEndingAudio();stopActionAudio();impactIndex=0;world.hero.setGloves(gloves);world.hero.setCosmeticGlove(readChapter(testChapter).equippedSkin);
if(audioTrace){audioTrace.impacts.length=0;audioTrace.peakVoices=0;}dome.reset();boostAt=null;stridePhase=undefined;world.lightBoost(0);ready=0;strikeSide=1;world.clearActors();round.reset();leverage.reset();variant=level===1?$('#mechanism').value:'auto';
short=level===1?$('#segment').value==='short':level===2&&previewTwo;
layout=level===1?course(short,seed):level===2?levelTwoCourse(seed,short):chapterCourse(level,seed,previewFragment());
caseBypass=null;activeBelt=null;beltAt=-Infinity;flightAt=-Infinity;flightLanded=true;usedJets.clear();previousAirTargets.clear();
bounceRun=bounceLand=gateFall=gateDanger=gateClearance=null;escapeBeat=0;spentSprings.clear();
chapterBoostUntil=chapterNextBoost=0;
transferStride=0;transferEffort=1;
if(chapterScenery){
 interchange.remove(chapterScenery);interchange.resetEffects();interchange.restoreAmbient();chapterScenery=null;
}
if(endlessMode&&endlessRun){
 for(const section of challengeSections)interchange.remove(section);
 flightAt=beltAt=-Infinity;flightLanded=true;activeBelt=null;usedJets.clear();interchange.resetEffects();previousAirTargets.clear();
 nextSection=0;challengeSections=[];nextStreamBay=-1;activeWater=undefined;caseBypass=null;steerIntentUntil=-Infinity;
 layout={id:'endless',jump:true,obstacles:[],length:Infinity,...Object.fromEntries(endlessArrays.map(key=>[key,[]]))};
 layout.pursuit={endless:true,previewAge,waterX:100,waterDistance:-96,stopDistance:Infinity,waves:[],attackWindows:layout.attackWindows};
}else if(level>=TRANSFER_FIRST_STAGE){
 interchange??=new Interchange(world);
 chapterScenery=layout;
 interchange.add(chapterScenery);
}
if(TRIAL_STAGES[level]){
 trialScene=new TrialScene(world,layout);
 caseBypass=null;
}
if(!endlessRun)setStarGates();
boostTuning=endlessRun?{...TUNING.boost,start:Infinity}:chapterBoost(level);
if(trialScene)boostTuning={...boostTuning,start:layout.finale,maxSpeed:24};
finaleStart=boostTuning.start??LEVEL.finaleStart;
world.boostMarker.parent.visible=!endlessRun;world.boostMarker.parent.position.z=endlessRun?0:TUNING.startZ-finaleStart;
setChapterTerrain(world,layout.ramp,layout.dashes);
activeDash=null;gestureDismiss=0;firstBoxHint=false;firstBoxCleared=false;
jumpAt=-Infinity;liftHop=false;courseContact=null;liftSeconds=0;
setCourseObjects(world,layout.courseObstacles);
indexSpringBoxes();
liftRun=liftBypass=liftExit=null;liftStall=0;usedLifts.clear();spentPalms.clear();palmClock=0;palmUntil=0;palmScale=basePalmScale();palmFx=null;world.hero.setTemporaryPalm(palmScale);
setChapterProps(world,layout.lifts,layout.palms);
detour=blockedLast=null;combo=bestCombo=0;lastComboHit=-Infinity;scoredResult=null;
lastTargetDistance=layout.targets.at(-1)?.d??layout.length;
exitDistance=layout.finish??lastTargetDistance+exitDepth;
const lastTarget=layout.targets.at(-1);
endingCutoff=lastTarget?.finale
 ?layout.targets.find(t=>t.finale&&t.group===lastTarget.group).d-.01
 :lastTargetDistance-12.8;
const finishZ=endlessRun?-2000:TUNING.startZ-exitDistance;
dome.prepare(finishZ,layout.targets.at(-1)?.corridorX??layout.targets.at(-1)?.x??0);
world.lookBackSign.position.set(-.8,3.85,finishZ+18.5);
world.setObstacles(layout.obstacles??[]);
if(!endlessRun&&level>=6)world.extendStation(finishZ);
world.setEndingBay(finishZ);
world.setTrainVisible(!trialScene);
player={x:0,z:TUNING.startZ};steerX=0;routeIndex=0;backgroundIndex=0;sources=[];background=[];swings=[null,null];previousHands=null;previousTorsos.clear();endAge=0;firstHit=null;events=[];frameTimes=[];maxActors=0;maxSources=0;maxDraws=0;lastInput=-10;resetInput();world.hero.root.position.set(0,0,player.z);world.hero.root.rotation.set(0,Math.PI,0);world.finishSign.visible=!endlessRun;world.lookBackSign.visible=!endlessRun;world.finishSign.position.z=finishZ-14.7;chase=level===2&&!short||layout.pursuit?new Chase(world,layout,seed,events,layout.pursuit,endlessRun?11:level,()=>tone(215,.065,.046,82)):null;if(endlessRun)streamChallenge();fillRoute();world.camera.fov=innerWidth<700?TUNING.camera.portraitFov:TUNING.camera.landscapeFov;world.camera.updateProjectionMatrix();followCamera();last=performance.now();}
function updateUrl(){
 const url=new URL(location.href);
 url.searchParams.set('seed',seed);
 if(freePlay)url.searchParams.set('trial','1');else url.searchParams.delete('trial');
 if(level!==1||testChapter)url.searchParams.set('level',level);
 else url.searchParams.delete('level');
 if(!previewTwo)url.searchParams.delete('devSlice');
 if(!previewFragment())url.searchParams.delete('fragment');
 try{history.replaceState(null,'',url);}catch{}
}
function setStarGates(){
 starGates=!short?chapterStarGates(level,layout):CHAPTER[2].gates;
 maxStarScore=starGates.at(-1);
 $('#star-meter').setAttribute('aria-valuemax',maxStarScore);
 for(const [i,tick] of starTicks.entries())tick.style.left=starGates[i]/maxStarScore*100+'%';
}
function stageRecord(stage){
 if(stage===2&&!testChapter)return chapter.records[2]??readLevelTwoRecord(store.get(LEVEL_TWO_RECORD));
 return chapter.records[stage]??(Object.values(chapter.runs).includes(stage)?{stars:1}:null);
}
function updateLevelUI(){
 chapter=readChapter(testChapter);
 const scored=level>=2;
 const settings=TRIAL_STAGES[level]??CHAPTER[level];
 const record=stageRecord(level);
 $('#third-picker').open=level>=11&&level<=20;
 pickers.forEach((picker,i)=>{const [from,to]=chapters[i];picker.open=level>=from&&level<=to;});
 document.body.classList.toggle('level-two',scored);
 for(const [i, button] of levelButtons.entries()){
  const available=i+1<=chapter.unlocked||testChapter;
  button.disabled=!available;
  button.setAttribute('aria-pressed',String(i+1===level));
  const record=stageRecord(i+1);
  const subtitle=button.querySelector('small');
  subtitle.textContent=available?(i===0?'站台连掌':CHAPTER[i+1].title):'待解锁';
  button.classList.toggle('map-current',available&&i+1===chapter.unlocked);
  button.dataset.stars=record?.stars?'★'.repeat(record.stars)+'☆'.repeat(3-record.stars):'';

 }
 const label='清风东站 · '+(settings?settings.name:'第一关');
 $('#home-level-label').textContent=label;
 const number='第 '+level+' 关';
 $('#live-stage').textContent=(isTrial()?'试玩 · ':'')+number;
 $('#result-level-label').textContent=(isTrial()?'试玩 · ':'')+number+' · '+(settings?.title??'站台连掌');
 $('#home-description').innerHTML=settings?
  (level===2?'左右走位，接住下一波。':'<b>'+settings.title+'</b>')+'<br><strong>'+settings.description+'</strong>'
  :'左右走位，一路扇过去。<br><strong>直臂横扇 · 对准双排。</strong>';
 $('#live-score').textContent='';
 $('#home-instruction').innerHTML=scored
  ?'<b>'+settings.hint+'。</b><br>'+starGates[0]+' 分即可通关 · 每个烟源 100 分'
  :'<b>靠近抽烟的人，自动挥掌。</b><br>左右拖动 · 不用点选目标';
 $('#start').textContent=isTrial()?'试玩第 '+level+' 关':`${record||chapter.unlocked>1?'继续':'开始'}第 ${level} 关`;
 $('#challenge-entry').href=devMode?'?challenge=1&test=1':'?challenge=1';
 $('#again').textContent=scored?'重试本关':'再试这局';
 $('#new-round').textContent=scored?'换个布局':'换个队形';
 $('#back-home').textContent=isTrial()?'选另一关':'返回主页';
 $('#quit').textContent=isTrial()?'返回选关':'返回首页';
 $('#test-levels').href=testChapter?'./':'?test=1';
 $('#test-levels').textContent=testChapter?'返回正式选关':'测试选关';
 $('#best-record').textContent=record?'最好 '+(starNames[record.stars-1]??'未通关')+' · '+record.score+' 分 · '+record.hits+' 个烟源':'';
 show('#best-record',Number.isFinite(record?.score));
 $('#current-skin').textContent=GLOVE_NAMES[chapter.equippedSkin]??'裸手';
 $('#use-glove').checked=false;
 $('#glove-stock').textContent='库存 '+chapter.gloves;
 show('#glove-option',!isTrial()&&scored&&chapter.gloves>0);
 configureRewardLink('#bonus-home',rewardForLevel(level));
 show('#next-level',false);
 show('#bonus-result',false);
 show('#score-counter',!short);show('#result-two',true);
 show('#hit-counter',short);
 for(const id of ['#dev-settings','#route-progress'])show(id,!scored);
 for(const id of ['#result-one','#clear-badge','#share','#save-card','#result-note'])show(id,devMode&&!scored);
 show('#new-round',devMode);
 show('#result .reward-progress',!isTrial()&&!collectionComplete(chapter));
 for(const button of document.querySelectorAll('[data-trial]'))button.setAttribute('aria-pressed',String(+button.dataset.trial===level));
}
function rewardForLevel(index){
 return Object.keys(REWARD_NODES).find(id=>REWARD_NODES[id].level===index);
}
function configureRewardLink(selector,preferred){
 chapter=readChapter(testChapter);
 if(collectionComplete(chapter)||isTrial()){
  show(selector,false);
  show(selector==='#bonus-home'?'#reward-progress-home':'#result .reward-progress',false);
  return;
 }
 const {part,pending}=rewardProgress(chapter);
 const filled=pending.length?WINS_PER_TICKET:part;
 const label=testChapter?'测试奖励':'奖励';
 const fixed=Object.keys(REWARD_NODES).filter(key=>hasBonus(chapter,key));
 $(selector==='#bonus-home'?'#reward-progress-home':'#reward-progress-result').textContent=
  label+'进度 '+filled+'/'+WINS_PER_TICKET+(pending.length>1?' · 待领取 ×'+pending.length:'');
 const ticket=pending[0];
 const id=ticket||selector==='#bonus-result'?null:fixed.includes(preferred)?preferred:fixed.at(-1);
 const button=$(selector);
 show(selector,Boolean(id||ticket));
 if(selector==='#bonus-home')show('#reward-progress-home',!id&&!ticket);
 if(selector==='#bonus-result')$('#reward-dots').replaceChildren(...Array.from({length:WINS_PER_TICKET},(_,i)=>{
  const dot=document.createElement('i');dot.classList.toggle('earned',i<filled);return dot;
 }));
 if(!id&&!ticket)return;
 if(location.protocol==='file:'){
  button.href='https://shaofengzou233-cell.github.io/slap-for-air/quick-dome.html?v=21.1.0';
  button.textContent='扣罩预览 · 离线奖励记录保留';
  return;
 }
 const url=new URL('./quick-dome.html?v=21.1.0',location.href);
 if(id)url.searchParams.set('bonus',id);
 if(ticket)url.searchParams.set('ticket',ticket);
 if(testChapter)url.searchParams.set('test','1');
 url.searchParams.set('return',level);
 if(selector==='#bonus-result'&&!short&&(level===1||scoredResult?.stars)&&level<LAST_STAGE)url.searchParams.set('next',level+1);
 button.href=url.href;
 button.textContent=selector==='#bonus-result'?'扣罩奖励 '+WINS_PER_TICKET+'/'+WINS_PER_TICKET+(pending.length>1?' ×'+pending.length:'')+'  ›':
  id?'领取关卡奖励':pending.length>1?'领取奖励 · '+pending.length+' 份待领取':'领取奖励';
}
function setLevel(selected){
 seeds[level]=seed;
 level=selected;seed=seeds[level]??freshSeed();
}
function selectLevel(selected){
 if((level===selected&&!freePlay)||(!testChapter&&selected>chapter.unlocked))return;
 freePlay=false;
 setLevel(selected);
 updateUrl();
 home();
}
function play(gloves){
 career.start();
 runId=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
 if(endlessMode){seed=showcase?ENDLESS.showcaseSeed:requestedSeed??freshSeed();endlessRun=new EndlessRun();}else updateUrl();
 reset(gloves);round.state='playing';uiState();updateHUD();
}
function start(){
 if(starting)return;
 if(isTrial()){unlockAudio();play(false);return;}
 unlockAudio();
 if(endlessMode){play(false);return;}
 const want=round.state==='home'&&level>1&&$('#use-glove').checked;
 $('#use-glove').checked=false;
 if(!want){
  void beginChapterLevel(level,false,testChapter);
  play(false);
  return;
 }
 starting=true;
 $('#start').disabled=true;
 beginChapterLevel(level,true,testChapter).then(used=>{
  if(!used)toast('大手套库存不足，本局用普通手掌。');
  play(used);
 }).finally(()=>{
  starting=false;$('#start').disabled=false;
 });
}
function home(){career.flush(true);refreshCareerEntry();if(endlessRun){location.href='./';return;}reset();round.state='home';updateLevelUI();uiState();world.camera.fov=innerWidth<innerHeight?65:53;world.camera.position.set(.82,2.46,10.1);world.camera.lookAt(0,1.36,3.9);world.camera.updateProjectionMatrix();}
function pause(){if(!['playing','ending'].includes(round.state))return;career.flush(true);fromPause=round.state;round.state='paused';stopActionAudio();resetInput();uiState();}
function resume(){if(round.state!=='paused')return;round.state=fromPause;last=performance.now();uiState();}
function finish(){
 stopBeltAir();
 if(round.state!=='playing')return;
 round.state='ending';
 endAge=0;
 swings=[null,null];
 leverage.token=null;
 resetInput();
 dome.showJar();
 dome.fillSpectators();
 const hits=layout.targets.filter(target=>round.cleared.has(target.id));
 scoredResult=chapterResult(level,round.hits,short&&level===1?[0,...starGates.slice(1)]:starGates);
 dome.begin(sources,hits,level===1||scoredResult.stars>0);
 events.push({kind:'finish-turn',distance:round.distance,lastTargetDistance,time:round.elapsed,
  x:player.x,pickup:0,jar:dome.dome.id,camera:world.camera.position.toArray()});
 uiState();
}

function animateEnding(dt){
 const previousAge=endAge;
 endAge+=dt;
 const {release,land,cheer}=DOME_TIMING;
 const grasp=dome.grasp;
 if(endAge<=land)updatePeople(dt);
 dome.update(endAge,time,reduced,innerWidth,innerHeight);
 if(previousAge<grasp&&endAge>=grasp){
  noise(.13,1750,true);
  events.push({kind:'dome-grasp',time:endAge,x:0,jar:dome.dome.id});
 }
 if(previousAge<release&&endAge>=release){
  noise(.16,1450,true,0,.14);
  events.push({kind:'dome-release',time:endAge,jar:dome.dome.id});
 }
 if(previousAge<land&&endAge>=land){
  noise(.33,3200,true);
  tone(116,.19,.18,47,true);
  events.push({kind:'dome-land',count:round.hits,covered:[...dome.coveredIds],time:endAge});
  if(navigator.vibrate&&!reduced)navigator.vibrate(22);
  result();
 }
 if((level===1||scoredResult.stars>0)&&previousAge<land+cheer&&endAge>=land+cheer)events.push({kind:'cheer',time:endAge,audible:celebrate()});
}
function setResultActions(won,canContinue=won){
 const again=$('#again'),next=$('#next-level'),back=$('#back-home');
 const advance=won&&canContinue&&level<LAST_STAGE;
 show('#next-level',advance);
 next.textContent=advance?(isTrial()?'继续试玩 · ':'下一关 · ')+'第 '+(level+1)+' 关':'';
 again.classList.toggle('primary',!won);
 again.classList.toggle('secondary',won);
 again.textContent='重试第 '+level+' 关';
 back.classList.toggle('primary',won&&!advance);
 back.classList.toggle('text-button',!won||advance);
 if(!won)show('#bonus-result',false);
 show('#result .reward-progress',won&&!short&&!isTrial()&&!collectionComplete(chapter));
}
function challengeResult(){
 round.state='result';resetInput();stopActionAudio();uiState();displayRunCareer();
 const run=challengeMetrics();
 $('#challenge-final-score').textContent=run.score.toLocaleString('zh-CN');
 $('#challenge-final-run').textContent='清除 '+run.hits+' 个烟源 · '+run.distance+' 米';
 const refresh=()=>{
  const saved=readChapter(testChapter),best=saved.challengeBest;
  const {part,pending}=rewardProgress(saved);
  $('#challenge-best').textContent='个人最佳 '+Math.max(run.score,best.score??0)+' 分 · '+Math.max(run.hits,best.hits??0)+' 个 · '+Math.max(run.distance,best.distance??0)+' 米';
  $('#challenge-reward-progress').textContent='奖励进度 '+(pending.length?WINS_PER_TICKET:part)+'/'+WINS_PER_TICKET+(pending.length?' · 待领取 '+pending.length+' 份':'');
  const link=$('#challenge-reward');
  show('#challenge-reward-progress',!collectionComplete(saved));
  show('#challenge-reward',pending.length>0&&!collectionComplete(saved));
  if(pending.length)link.href='./quick-dome.html?v=21.1.0&challenge=1&ticket='+pending[0]+(testChapter?'&test=1':'');
 };
 refresh();
 const completed=runId;
 void saveChallenge(completed,endlessRun.credits,run,testChapter).then(saved=>{
  if(runId!==completed||round.state!=='result')return;
  if(!saved)toast('本局记录未能保存');
  refresh();
 });
}
function showContact(){
 round.state='contact';
 escapeBeat=.34;
 career.flush(true);resetInput();stopActionAudio();uiState();
}
function failedChase(){
 if(endlessRun){showContact();return;}
 round.state='result';resetInput();stopActionAudio();world.hero.setGloves(false);palmScale=1;world.hero.setTemporaryPalm();uiState();displayRunCareer();
 show('#next-level',false);show('#bonus-result',false);
 $('#star-heading').textContent='未通关';
 $('#final-stars').textContent='☆☆☆';
 $('#final-score').textContent=round.hits*100;
 $('#final-hits').textContent=round.hits;
 $('#star-gap').textContent='';
 if(!isTrial())configureRewardLink('#bonus-result',rewardForLevel(level));
 setResultActions(false);
}

function result(){
 world.hero.setGloves(false);palmScale=1;world.hero.setTemporaryPalm();
 round.state='result';uiState();displayRunCareer();
 const won=scoredResult?.stars>0;
 show('#next-level',false);
 $('#again').classList.remove('primary');
 $('#again').classList.add('secondary');
 show('#result .reward-progress',false);
 show('#bonus-result',false);
 const completedLevel=level,savedRun=runId;
 if(!isTrial()&&!short&&!previewFragment()){
  chapterSave=saveChapterResult(completedLevel,scoredResult,testChapter,savedRun).then(saved=>{
   if(!saved&&round.state==='result')toast('本局记录未能保存');
   if(runId===savedRun&&completedLevel===level&&round.state==='result'){configureRewardLink('#bonus-result',rewardForLevel(level));setResultActions(won,saved&&won);}
  });
 }else setResultActions(won,isTrial()&&won);
 if(level===1){
  $('#result-cleared').textContent=round.hits;
  $('#result-total').textContent=layout.targets.length;
  $('#clear-badge').textContent=round.hits===layout.targets.length?'全场清空！':`还差 ${layout.targets.length-round.hits} 个！`;
  $('#result-note').textContent=short?'精修短段 · 同一布局可反复试玩':`${round.elapsed.toFixed(1)} 秒 · 局号 ${seed}`;
 }
 const {score,stars,hits,next}=scoredResult;
 if(level===2&&!short&&!testChapter){
  const previous=readLevelTwoRecord(store.get(LEVEL_TWO_RECORD));
  if(!previous||hits>previous.hits)store.set(LEVEL_TWO_RECORD,JSON.stringify({score,stars:Math.max(stars,previous?.stars??0),hits}));
 }
 $('#final-score').textContent=score.toLocaleString('zh-CN');
 $('#final-hits').textContent=hits;
 $('#final-stars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
 $('#star-heading').textContent=stars?'过关！':'未通关';
 $('#star-gap').textContent=stars&&next?`距离${starNames[stars]}还差 ${next} 分`:'';

}
$('#next-level').onclick=async()=>{
 if(round.state!=='result'||short||level>=LAST_STAGE||!scoredResult?.stars)return;
 if(!isTrial()){
  await chapterSave;
  if(round.state!=='result')return;
 }
 previewTwo=false;
 setLevel(level+1);
 updateLevelUI();
 start();
};

for(const [i, button] of levelButtons.entries())button.onclick=()=>{
 $('#map-dialog').close();selectLevel(i+1);
};
function openMap(trialsOnly){
 const dialog=$('#map-dialog');
 dialog.classList.toggle('trials-only',trialsOnly);
 dialog.querySelector('.map-title').textContent=trialsOnly?'新关试玩':'关卡地图';
 dialog.showModal();
 dialog.scrollTop=0;
}
$('#open-map').onclick=()=>openMap(false);
$('#open-trials').onclick=()=>openMap(true);
for(const button of document.querySelectorAll('[data-trial]')){
 button.onclick=()=>{
  if(starting||round.state!=='home')return;
  $('#map-dialog').close();
  if(!isTrial())returnStage=level;
  freePlay=true;
  setLevel(+button.dataset.trial);
  seed=freshSeed();
  updateLevelUI();
  start();
 };
}
function returnHome(){
 if(!isTrial()){home();return;}
 freePlay=false;
 setLevel(returnStage);
 updateUrl();
 home();
 openMap(true);
}
addEventListener('pageshow',event=>{
 if(!event.persisted||round.state!=='home')return;
 chapter=readChapter(testChapter);
 world.hero.setCosmeticGlove(chapter.equippedSkin);
 updateLevelUI();
});
$('#start').onclick=start;
$('#challenge-start').onclick=start;
$('#challenge-again').onclick=start;
$('#again').onclick=start;
$('#new-round').onclick=()=>{
 seed=level===2?LEVEL_TWO_SEEDS[(LEVEL_TWO_SEEDS.indexOf(seed)+1)%LEVEL_TWO_SEEDS.length]:freshSeed();
 start();
};
$('#restart').onclick=start;$('#back-home').onclick=returnHome;$('#quit').onclick=returnHome;$('#pause').onclick=pause;$('#resume').onclick=resume;$('#segment').onchange=home;$('#mechanism').onchange=home;
$('#sound').onclick=()=>{muted=!muted;store.set('air-muted',muted?'1':'0');soundUI();if(muted){stopEndingAudio();stopActionAudio();}else unlockAudio();};
const surface=world.renderer.domElement;
surface.addEventListener('pointerdown',e=>{if(round.state!=='playing'||drag||e.button>0)return;e.preventDefault();unlockAudio();surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,goal:steerX,anchorX:e.clientX,anchorY:e.clientY};lastInput=time;});
surface.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 if(layout.jump){
  const dx=e.clientX-drag.anchorX,dy=e.clientY-drag.anchorY;
  if(isJumpGesture(dx,dy)){
   startJump();
   drag.anchorX=e.clientX;drag.anchorY=e.clientY;
   drag.x=e.clientX;drag.goal=steerX;
   return;
  }
  if(Math.abs(dx)>28||dy>20){drag.anchorX=e.clientX;drag.anchorY=e.clientY;}
 }
 const previousGoal=steerX;
 steerX=clamp(drag.goal+(e.clientX-drag.x)/innerWidth*TUNING.touchTravel,-TUNING.laneLimit,TUNING.laneLimit);
 if(Math.abs(steerX-previousGoal)>.04)steerIntentUntil=round.elapsed+.5;
 if(Math.abs(e.clientX-drag.x)>22)learn('steer');
 lastInput=time;
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{if(drag?.id===e.pointerId){drag=null;lastInput=time;}});
addEventListener('keydown',e=>{if(layout.jump&&round.state==='playing'&&(e.code==='Space'||e.code==='ArrowUp')){e.preventDefault();if(!e.repeat)startJump();}if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){if(round.state==='playing'){e.preventDefault();learn('steer');}keys.add(e.code);lastInput=time;}if(e.code==='Escape')round.state==='paused'?resume():pause();});addEventListener('keyup',e=>keys.delete(e.code));document.addEventListener('visibilitychange',()=>{if(document.hidden){stopEndingAudio();pause();}});addEventListener('blur',()=>{resetInput();pause();});
function targets(){return sources.map(s=>({id:s.id,x:s.x,z:s.z,active:s.active}));}
const attackable=source=>source.active||source.counterUntil>round.elapsed&&!source.countered;
function indexSpringBoxes(){
 const items=layout.courseObstacles??[];
 springBoxes=items.filter(item=>item.kind==='spring');
 playerCourseObstacles=springBoxes.length?items.filter(item=>item.kind!=='spring'):items;
}
function reachable(source){
 if(!attackable(source))return false;
 if(palmScale<=1)return canReach(player,source.active?source:{x:source.x,z:source.z,active:true});
 const dx=Math.abs(source.x-player.x),depth=player.z-source.z;
 return dx<TUNING.combat.width+1.9*(palmScale-1)&&depth>-.5&&depth<TUNING.combat.reach+.80*(palmScale-1)&&
  Math.hypot(dx,depth)<TUNING.combat.maxPlanar+2.1*(palmScale-1);
}
function targetSide(source){
 const offset=source.x-player.x;
 return Math.abs(offset)>.018?Math.sign(offset):strikeSide;
}
function exitCounter(source){
 return liftExit&&round.elapsed-liftExit.time<=.55&&source.counterUntil>round.elapsed;
}
function liftCenter(source){
 if(!exitCounter(source))return false;
 return Math.abs(source.x-liftExit.item.x)<.44&&Math.abs(source.x-player.x)<.61;
}
function findTarget(side){
 let best=null;
 for(const source of sources){
  if(player.z-source.z<(liftCenter(source)?.16:.72)||targetSide(source)!==side||!reachable(source)||
   (layout.ramp&&Math.abs(groundAt(player.z,player.x)-source.actor.root.position.y)>.42)||blocksPalm(player,source,chase?.obstacles??layout.obstacles??[]))continue;
  if(!best||liftCenter(source)&&!liftCenter(best)||liftCenter(source)===liftCenter(best)&&source.z>best.z)best=source;
 }
 return best;
}
function landHit(source,side,attack,contact,palms,special=null){
 const fromAir=special==='jet'||special==='bounce-air';
 const heavy=!!attack?.heavy;
 const counter=!source.active;
 if(counter){
  if(!attackable(source)||!chase?.counter(source,round.elapsed))return;
  source.countered=true;source.pursuer=false;source.finalBounds=null;source.floorAdjust=0;
 }else{
  if(endlessRun){round.hits++;source.counted=true;}
  else if(!round.hit(source.id,heavy))return;
  chase?.hit(source,round.elapsed);
 }
 if(endlessRun){
  const first=!counter||!source.counted;
  if(counter&&first){source.counted=true;round.hits++;}
  endlessRun.hit(round.elapsed,counter,first);
 }
 if(!short&&!isTrial())career.record(source);
 firstHit??=round.elapsed;
 if(level>1){
  combo=round.elapsed-lastComboHit<=.34?combo+1:1;
  bestCombo=Math.max(combo,bestCombo);lastComboHit=round.elapsed;
  if((layout.comboBoost||CHAPTER[level]?.comboBoost)&&(!trialScene||round.distance>64)&&combo>=(trialScene?6:4)&&round.elapsed>=chapterNextBoost){
   chapterBoostUntil=round.elapsed+1.45;
   chapterNextBoost=round.elapsed+4.5;
   events.push({kind:'commuter-boost',time:round.elapsed,distance:round.distance});
  }
 }
 const recoverScale=endlessRun&&source.pursuer?1-.32*clamp((difficultyAge(round.elapsed+previewAge,round.distance)-65)/116,0,1):1;
 Object.assign(source,{active:false,state:'falling',age:0,side,heavy,fromAir,recoverScale,startX:source.x,startZ:source.z});
 source.actor.cigarette.visible=false;
 world.clearSmoke(source.id);
 const cameraKick=world.cameraKick;
 world.impact(contact.point,heavy||Boolean(special),fromAir?-side:side);
 if(special)world.cameraKick=cameraKick;
 pendingImpacts.push({time:round.elapsed,heavy,side,finale:source.finale,fromAir:Boolean(special)});
 if(heavy)leverage.consume(source.id,player.z);
 events.push({kind:special?special+'-hit':counter?'lift-counter':heavy?'heavy-hit':'quick-hit',target:source.id,side,
  hand:side<0?'left':'right',throwSide:fromAir?-side:side,time:round.elapsed,
  palmGap:world.hero.palmPosition(-side).distanceTo(point(source)),
  contact:{part:contact.part,body:contact.body,fraction:contact.fraction,point:contact.point.toArray(),
   mode:fromAir?'airflow':attack?'swing':'edge'},palms,playerX:player.x,palmScale,palmOffset:Math.abs(source.x-player.x),...(layout.jump?{airHeight:heightInAir(),jumpPhase:jumpPose()?.jumpProgress}:{}),finale:source.finale,smokingBeforeHit:!counter,counter,...(source.walk?.kind==='linear'?{movingTarget:{x:source.x,z:source.z}}:{})});
}

function beginSwing(target,side,dt){
 const heavy=!target.finale&&variant==='cut'&&leverage.token?.id===target.id;
 const timing=target.finale&&level>1?LEVEL_TWO_BURST:TUNING[heavy?'heavy':target.finale?'finale':'quick'];
 const depth=player.z-target.z;
 const speed=forwardPace();
 const impact=clamp((depth-.83)/speed+dt,.010,timing.impact);
 const prepare=Math.min(timing.prepare,impact*.36);
 return {...timing,impact,prepare,age:0,heavy,side,target,armSide:-side,targetPoint:point(target)};
}

function attackStep(dt,run,poseTime,previousPlayer){
 if(gateFall||trialScene&&chase.skidding){
  swings=[null,null];previousHands=null;previousTorsos.clear();
  return;
 }
 if(liftRun||flying()||bouncing()||bounceLand&&round.elapsed-bounceLand.at<=BOUNCE.sweepSeconds){
  swings=[null,null];previousHands=null;previousTorsos.clear();
  if(flying())airStrike(flightHeight(round.elapsed),flightAt,'jet');
  else if(bouncing())airStrike(heightInAir(),bounceRun.at-.24,'bounce-air');
  else if(!liftRun)landingStrike();
  return;
 }
 for(const s of sources){
  if(!s.counterUntil)continue;
  s.x=s.actor.root.position.x;s.z=s.actor.root.position.z;
 }
 for(const [i,side] of [-1,1].entries()){
  let attack=swings[i];
  if(attack&&((!attackable(attack.target)&&!attack.contact)||attack.age>=attack.duration)){
   attack=swings[i]=null;
  }
  if(attack&&!liftCenter(attack.target)&&!attack.contact&&liftExit&&round.elapsed-liftExit.time<.43){
   const center=findTarget(side);
   if(center&&liftCenter(center))attack=swings[i]=beginSwing(center,side,dt);
  }
  if(!attack){
   const target=findTarget(side);
   if(!target||swings.some(other=>other?.target===target))continue;
   attack=swings[i]=beginSwing(target,side,dt);
   if(Math.abs(target.x-player.x)<=.018)strikeSide=-side;
  }
  if(!attack.contact)attack.targetPoint=point(attack.target);
  // Sample the authored strike pose even when a physics step crosses its exact time.
  attack.age=attack.age<attack.impact?Math.min(attack.impact,attack.age+dt):attack.age+dt;
 }

 const candidates=sources.filter(s=>attackable(s)&&Math.abs(s.x-player.x)<2.65+1.30*(palmScale-1)&&Math.abs(s.z-player.z)<2.55+.75*(palmScale-1)
  &&(!exitCounter(s)||Math.abs(s.x-player.x)<=TUNING.combat.width+1.9*(palmScale-1))
  &&(!layout.ramp||Math.abs(groundAt(player.z,player.x)-s.actor.root.position.y)<.83));
 if(!candidates.length){
  previousHands=null;
  previousTorsos.clear();
  return;
 }

 const leap=jumpPose();
 world.hero.pose(poseTime,{run,stridePhase,ready,swings,
  ...(leap?{groundedStride:true,lean:chase?.slip?Math.sin(chase.slip*15)*.48:0,...leap}:null)});
 const eligible=[0,1].map(i=>ready>.72||!!swings[i]);
 const hands=eligible.map((enabled,i)=>enabled?world.hero.handVolumes(i===0?-1:1):null);
 const torsos=new Map(candidates.map(source=>[source.id,source.actor.torsoVolumes(leap?.jumpOffset>.12)]));
 const hits=[];
 for(const [i,hand] of hands.entries()){
  if(!hand)continue;
  const oldHand=previousHands?.[i]??hand;
  for(const source of candidates){
   const torso=torsos.get(source.id);
   const contact=sweptHand(oldHand,hand,previousTorsos.get(source.id)??torso,torso);
   if(!contact)continue;
   if(layout.courseObstacles?.some(item=>item.height>=contact.point.y-.10&&
    blocksPalm(player,source,[obstacleAt(item,round.elapsed)],round.elapsed)))continue;
   if(layout.obstacles?.length){
    const from={x:T.MathUtils.lerp(previousPlayer.x,player.x,contact.fraction),
     z:T.MathUtils.lerp(previousPlayer.z,player.z,contact.fraction)};
    if(blocksPalm(from,source,chase?.obstacles??layout.obstacles)||blocksPalm(from,contact.point,chase?.obstacles??layout.obstacles))continue;
   }
   hits.push({source,i,contact,attack:swings[i]});
  }
 }

 previousHands=hands;
 previousTorsos=torsos;
 if(!hits.length)return;
 hits.sort((a,b)=>a.contact.fraction-b.contact.fraction||a.source.z-b.source.z);
 const palms=world.hero.palmPose();
 for(const {source,i,contact,attack} of hits){
  if(!attackable(source))continue;
  const side=i===0?-1:1;
  landHit(source,side,attack,contact,palms);
  if(attack)attack.contact??=attack.targetPoint;
  else if(!swings[i]){
   const follow=beginSwing(source,side,dt);
   follow.age=follow.impact;
   follow.contact=contact.point.clone();
   swings[i]=follow;
   // This hit came from the extended palm. Re-sample the changed pose next
   // step instead of pretending the newly started follow-through already ran.
   previousHands[i]=null;
  }
 }
}
function closePassedTargets(){
 for(const source of sources){
  if(!source.active||source.z-player.z+1e-8<exitDepth)continue;
  source.active=false;
  if(endlessRun&&source.patrol&&chase?.patrol(source,round.elapsed)){world.clearSmoke(source.id);continue;}
  round.missed++;
  if(!flying()&&!bouncing())endlessRun?.breakChain();
  events.push({kind:'passed',target:source.id,time:round.elapsed,x:source.x-player.x,
   ...(source.walk?.kind==='linear'?{depth:player.z-source.z,worldX:source.x,worldZ:source.z}:{}),
  });
 }
}

function fallDuration(s){return TUNING.combat.takeoff+((s.heavy?.47:s.pursuer?.29:.36)+(s.pursuer?.15:.30))*(s.recoverScale??1);}

function poseFall(s,age){
 const airborne=(s.heavy?.47:s.pursuer?.29:.36)*(s.recoverScale??1);
 const flight=Math.max(0,age-TUNING.combat.takeoff);
 const air=clamp(flight/airborne,0,1);
 const roll=clamp((flight-airborne)/((s.pursuer?.15:.30)*(s.recoverScale??1)),0,1);
 const lateral=(s.pursuer?.68:1)*((s.heavy?1.75:1.3)*(1-(1-air)**2)+.37*roll);
 const spin=s.fall===1?Math.PI*.57:Math.PI*.46;
 const side=s.fromAir?-s.side:s.side;
 const root=s.actor.root;
 root.rotation.set((s.fall===1?.34:-.20)*air+(s.fall===2?.73:.22)*roll,
  (s.pose-1)*.13-side*(air*.53+roll*.51),-side*(spin*air+roll*(Math.PI*.5-spin)+(s.fromAir?.56*Math.sin(roll*Math.PI):0)));
 fallPivot.set(0,.97,0).applyQuaternion(root.quaternion);
 const clearance=Math.abs(fallPivot.y)+.26*air;
 const lift=Math.sin(air*Math.PI)*(s.heavy?.75:.57);
 const forward=s.pursuer?1.53*air+.56*roll:(s.fall===1?.43:.19)*air;
 const targetZ=s.startZ-forward,limit=world.bridgeLimit?.(targetZ)??7.6;
 const target={x:clamp(s.startX+side*lateral*(s.fromAir?1.25:1),-limit,limit),z:targetZ};
 const {x,z}=s.pursuer?slidePastBins({x:s.startX,z:s.startZ},target,chase.obstacles).position:target;
 const floor=groundAt(z,x)+(s.floorAdjust??0)*T.MathUtils.smoothstep(roll,.24,1);
 root.position.set(x,clearance+lift-fallPivot.y+floor,z);
 s.actor.pose(time,{hitAge:age,hitSide:side,heavy:s.heavy});
 if(roll>1-1e-6){
  s.actor.legs[0].knee.rotation.x=.55;
  s.actor.arms[0].elbow.rotation.x=-.8;
 }
}

function updatePeople(dt){
 for(const s of [...sources]){
  if(s.state==='disembarking'||s.state==='lighting'||s.state==='lit'){
   poseDoorSource(s);
  }else if(s.state==='smoking'||s.state==='commuter-exit'){s.actor.pose(round.elapsed,{run:s.gait?.effort??(s.walk?.28:0),stridePhase:s.gait?.phase});s.actor.smokingPose(round.elapsed,s.phase,s.pose);
    if(s.commuter){
     s.actor.body.rotation.x=.12;
     const arm=s.actor.arms[0];
     arm.elbow.rotation.x=-.38-.27*Math.sin(s.gait?.phase??0);
     arm.wrist.rotation.x=.16;
     s.actor.cigarette.visible=s.state==='smoking';
    }
    if(s.gaze!==undefined){
     s.actor.head.rotation.y=s.gaze+.10*Math.sin(round.elapsed*2+s.phase);
     if(Math.abs(s.gaze)<.1){
      const free=s.actor.arms[0];
      free.shoulder.rotation.x=-.62+.13*Math.sin(round.elapsed*3+s.phase);
      free.elbow.rotation.x=-.83;
     }
    }
    world.emitSmoke(s,null,dt);}
  else if(s.state==='falling'){
   s.age+=dt;
   const duration=fallDuration(s);
   if(!s.finalBounds){
    poseFall(s,duration);
    s.finalBounds=posedBounds(s.actor);
    s.floorAdjust=floorTop+groundAt(s.actor.root.position.z,s.actor.root.position.x)-s.finalBounds.min.y;
    s.finalBounds.translate(new T.Vector3(0,s.floorAdjust,0));
   }
   poseFall(s,Math.min(s.age,duration));
   if(s.age>=duration)s.state='down';
  }

  if(!chase?.keeps(s)&&s.d<endingCutoff&&(s.state==='chase-exit'?s.actor.root.position.z:s.z)>player.z+TUNING.retainBehind&&round.state==='playing'){world.removeActor(s.actor);sources.splice(sources.indexOf(s),1);}
 }
 for(const b of [...background]){if(!b.ending)b.actor.pose(time,{activity:b.type==='chat'?'chat':'',sit:b.type==='bench'?1:0});if(TUNING.startZ-b.d>player.z+TUNING.retainBehind&&round.state==='playing'){world.removeActor(b.actor);background.splice(background.indexOf(b),1);}}
}
const followRunCamera={height:12.55,back:8.05,lookAhead:2.05};
let actualSpeed=0,activeDash=null,jumpAt=-Infinity,jumpLead=1,liftHop=false,courseContact=null;
const jumpPose=()=>{
 if(bouncing())return {jumpProgress:(round.elapsed-bounceRun.at)/BOUNCE.seconds,jumpLead,jumpOffset:heightInAir()};
 const jumpProgress=(round.elapsed-jumpAt)/jumpDuration();
 return layout.jump&&jumpProgress<=1.13?{jumpProgress,jumpLead,jumpOffset:heightInAir()}:null;
};
const jumpDuration=()=>liftHop?LIFT.exitHopSeconds:JUMP.seconds;
const heightInAir=(t=round.elapsed)=>{
 if(flying(t))return flightHeight(t);
 if(bounceRun)return bounceHeight(t-bounceRun.at);
 const age=t-jumpAt;
 if(!liftHop)return jumpHeight(age);
 const progress=clamp(age/LIFT.exitHopSeconds,0,1);
 return 4*LIFT.exitHopHeight*progress*(1-progress);
};
function startJump(){
 if(round.state!=='playing'||!layout.jump||gateFall||flying()||bouncing()||round.elapsed-jumpAt<jumpDuration()||groundAt(player.z,player.x)>.08)return;
 jumpLead=Math.sin(stridePhase??time*14)<0?-1:1;
 liftHop=false;
 jumpAt=round.elapsed;
 learn('jump');
 events.push({kind:'jump-start',time:jumpAt,distance:round.distance,x:player.x});
}
function courseCruise(){
 return T.MathUtils.lerp(layout.pace.base,layout.pace.tunnel??layout.pace.base,tunnelBlend(layout.tunnels,round.distance));
}
const forwardPace=()=>{
 const pad=dashSpeed(activeDash?[activeDash]:null,round.distance);
 if(trialScene){
  const cruise=courseCruise();
  if(flying())return cruise*ENDLESS.flightSpeed;
  if(bouncing())return cruise*BOUNCE.speed;
  return Math.max(cruise+pad,activeBelt?layout.pace.belt:0,
   round.elapsed<chapterBoostUntil?cruise+ENDLESS.boostSpeed:0,
   T.MathUtils.lerp(cruise,24,boostProgress(round.distance,false,boostTuning)));
 }
 if(bouncing())return (endlessRun?challengePace(round.elapsed+previewAge,round.distance):layout.pace.base)*BOUNCE.speed;
 if(chapterScenery)return Math.max(activeBelt?layout.pace.belt:0,
  courseCruise()+Math.max(pad,round.elapsed<chapterBoostUntil?ENDLESS.boostSpeed:0));
 if(!endlessRun)return Math.max(!liftHop&&heightInAir()>0?16.4:0,runSpeed(round.distance,short,boostTuning)+Math.max(pad,
  activeBelt?ENDLESS.beltSpeed:0,round.elapsed<chapterBoostUntil?ENDLESS.boostSpeed:0));
 return challengeSpeed(round.elapsed+previewAge,{
  distance:round.distance,flight:flying(),pad,belt:Boolean(activeBelt),combo:round.elapsed<endlessRun.boostUntil,
 });
};
// One framing for the whole chase course. Windups have no camera input.
const pursuitCue=$('#pursuit-edge-cue');
const pursuitPoint=new T.Vector3();
function showPursuitEdgeCue(){
 const attacker=round.state==='playing'&&chase?.people.find(person=>person.state==='windup');
 if(!attacker){pursuitCue.hidden=true;return;}
 const camera=world.camera;
 camera.updateMatrixWorld();
 attacker.source.actor.head.getWorldPosition(pursuitPoint).project(camera);
 const outside=Math.abs(pursuitPoint.x)>1||Math.abs(pursuitPoint.y)>1;
 pursuitCue.hidden=!outside;
 if(!outside)return;
 pursuitCue.style.left=`clamp(18px, ${50+50*pursuitPoint.x}%, calc(100% - 18px))`;
 pursuitCue.style.top=`clamp(100px, ${50-50*pursuitPoint.y}%, calc(100% - 42px - env(safe-area-inset-bottom)))`;
 pursuitCue.style.setProperty('--cue-angle',`${Math.atan2(-pursuitPoint.y,pursuitPoint.x)}rad`);
}
function followCamera(){
 const c=TUNING.camera;
 const hasAttacks=endlessRun||layout.pursuit?.attackWindows?.length||
  layout.pursuit?.waves?.some(wave=>wave.lunge);
 const openView=(level===36||level===37||level===40)?{height:12.2,back:7.65,lookAhead:3.6}:level===2&&chase?followRunCamera:c;
 const edgeFollow=Math.sign(player.x)*Math.max(0,Math.abs(player.x)-3)*.40;
 const blend=endlessRun||chapterScenery?tunnelBlend(layout.tunnels,round.distance):0;
 const tunnelFollow=chapterScenery||endlessRun ? .68 : .88;
 const cameraX=T.MathUtils.lerp((level===36||level===37||level===40)?1.12+player.x*.57+edgeFollow*.68:player.x*c.lateralFollow+edgeFollow,player.x*tunnelFollow,blend);
 const lift=flying()?flightHeight(round.elapsed):0;
 const view=blend?{height:T.MathUtils.lerp(openView.height,3.72,blend),back:T.MathUtils.lerp(openView.back,6.5,blend),
  lookAhead:T.MathUtils.lerp(openView.lookAhead,4.75,blend)}:openView;
 const kick=reduced||chapterScenery?0:world.cameraKick;
 world.camera.userData.lookAhead=view.lookAhead;
 world.camera.position.set(cameraX+kick,view.height+groundAt(player.z,player.x)+lift*.72,player.z+view.back);
 world.camera.lookAt(cameraX+(hasAttacks?kick:0),c.lookHeight+blend*.18+lift*.82+
  groundAt(layout.ramp?player.z:player.z-view.lookAhead,player.x),player.z-view.lookAhead);
}
const tutorials={steer:'↔',jump:'↑'};
const learned=new Set();
const CASE_JUMP_TUTORIAL='caseJumpV2';
let gestureDismiss=0,firstBoxHint=false,firstBoxCleared=false;
const firstJumpCase=()=>level===7&&!endlessRun?layout.courseObstacles.find(item=>item.kind==='case'):null;
function learn(id){
 if(isTrial())return;
 if(learned.has(id)||chapter.tutorials[id])return;
 const guide=$('#gesture-guide');
 if(guide.dataset.kind===id&&!guide.classList.contains('hidden'))gestureDismiss=round.elapsed+.19;
 learned.add(id);void markTutorial(id,testChapter);
}
function showGesture(){
 if(isTrial())return;
 const guide=$('#gesture-guide');
 const box=firstJumpCase();
 let showCase=false;
 if(box&&!firstBoxCleared&&!learned.has(CASE_JUMP_TUTORIAL)&&!chapter.tutorials[CASE_JUMP_TUTORIAL]){
  const gap=box.d-round.distance;
  if(!firstBoxHint&&gap>=4&&gap<=28){
   const top=new T.Vector3(box.x,box.height,box.z+box.halfZ).project(world.camera);
   if(Math.abs(top.x)<1.05&&top.y<.94&&top.y>-.92){
    firstBoxHint=true;
    $('#case-swipe').dataset.edge=box.x<0?'right':'left';
   }
  }
  showCase=firstBoxHint&&gap>-1.1;
 }
 show('#case-swipe',showCase);
 if(showCase){show('#gesture-guide',false);return;}
 if(gestureDismiss&&round.elapsed<gestureDismiss&&!guide.classList.contains('hidden')){
  guide.dataset.dismiss='true';
  return;
 }
 gestureDismiss=0;
 delete guide.dataset.dismiss;
 const unseen=id=>!learned.has(id)&&!chapter.tutorials[id];
 let clue=(level===1||endlessRun)&&round.distance<25&&unseen('steer')?'steer':null;
 if(!testChapter&&level!==24&&!liftRun&&!flying()&&layout.jump&&unseen('jump')&&layout.courseObstacles?.some(item=>
  item!==box&&item.kind==='case'&&!item.id.includes('jet-case')&&item.d>=round.distance-.4&&item.d<=round.distance+24))clue='jump';
 show('#gesture-guide',Boolean(clue&&!testChapter));
 if(clue&&!testChapter){
  const icon=tutorials[clue];
  guide.dataset.kind=clue;
  $('#gesture-guide span').textContent=icon;
 }
}
function updateHUD(){
 if(round.state!=='playing')return;
 showGesture();
 if(endlessRun){
  const {score,hits,distance}=challengeMetrics();
  $('#challenge-score').textContent=score;
  $('#challenge-hits').textContent=hits;
  $('#challenge-distance').textContent=distance;
  $('#challenge-chain').textContent=endlessRun.chain>=3&&round.elapsed-endlessRun.lastHit<=ENDLESS.chainSeconds?'×2':'';
  return;
 }
 $('#cleared').textContent=round.hits;
 $('#total').textContent=layout.targets.length;
 $('#route-fill').style.width=round.distance/exitDistance*100+'%';
 if(!short){
  const {score,stars}=chapterResult(level,round.hits,starGates);
  if($('#live-score').textContent!==String(score)){
   $('#live-score').textContent=score;
   $('#star-fill').style.width=Math.min(100,100*score/maxStarScore)+'%';
   for(const [i,tick] of starTicks.entries())tick.classList.toggle('earned',i<stars);
   $('#star-meter').setAttribute('aria-valuenow',Math.min(score,maxStarScore));
   $('#star-meter').setAttribute('aria-valuetext',score+' 分，'+stars+' 星');
  }
 }
}
let liftRun=null,liftBypass=null,liftExit=null,liftStall=0,liftSeconds=0,palmClock=0,palmUntil=0,palmScale=1,palmFx=null;
const usedLifts=new Set(),spentPalms=new Set();
function moveInLift(step){
 const ride=liftRun,item=ride.item,age=round.elapsed-ride.entered;
 liftSeconds+=step;
 ride.shut=clamp(age/.15,0,1);
 const middle=item.z+.13,front=item.z-item.halfZ-.40;
 const {eligible,ready}=chase?.liftProgress(item)??{eligible:0,ready:[]};
 const quorum=Math.ceil(eligible*LIFT.readyShare);
 if(ride.openAt===null&&(age>=LIFT.maxHold||age>=LIFT.minHold&&ready.length>=quorum))ride.openAt=round.elapsed;
 ride.open=ride.openAt===null?0:clamp((round.elapsed-ride.openAt)/LIFT.openSeconds,0,1);
 let z=Math.max(middle,player.z-TUNING.speed*step);
 if(ride.open>=.78)z=Math.max(front,player.z-TUNING.speed*step);
 const x=player.x+clamp(item.x-player.x,-step*9,step*9);
 if(z<=front+1e-4){
  events.push({kind:'lift-exit',id:item.id,time:round.elapsed,duration:age,passed:ready.length,eligible,ready,followers:ride.followers});
  chase?.exitLift(item,round.elapsed);
  liftExit={item,time:round.elapsed};
  liftRun=null;
  jumpLead=1;liftHop=true;jumpAt=round.elapsed-.014;
 }
 return {x,z,y:0};
}
// One size drives the pose, acquisition envelope and actual hand contact volumes.
function basePalmScale(){return world.hero.gloves?1.50:1;}
function tickPalm(step){
 if(!liftRun)palmClock+=step;
 for(const pad of layout.palms??[]){
  if(level===39&&spentPalms.size)break;
  if(liftRun||spentPalms.has(pad.id)||Math.abs(player.z-pad.z)>.76||Math.abs(player.x-pad.x)>.94||player.y>.62)continue;
  learn('palm');
  spentPalms.add(pad.id);palmUntil=palmClock+FREE_PALM.seconds;
  palmFx={id:pad.id,at:palmClock,from:palmScale};
  events.push({kind:'palm-start',id:pad.id,time:round.elapsed,until:palmUntil,clock:palmClock});
  tone(530,.092,.055,820);tone(795,.15,.031,1200);
 }
 if(palmUntil&&palmClock>=palmUntil){
  events.push({kind:'palm-end',time:round.elapsed,clock:palmClock});
  palmUntil=0;
 }
 if(palmFx){
  const rise=T.MathUtils.smoothstep(palmClock-palmFx.at,0,FREE_PALM.bloom);
  const fall=T.MathUtils.smoothstep(palmClock-palmFx.at,FREE_PALM.seconds-FREE_PALM.release,FREE_PALM.seconds);
  const peak=world.hero.gloves?1.90:FREE_PALM.scale;
  palmScale=T.MathUtils.lerp(T.MathUtils.lerp(palmFx.from,peak,rise),basePalmScale(),fall);
  world.hero.setTemporaryPalm(palmScale);
  if(fall===1)palmFx=null;
 }
 const hint=$('#power-note');
 const left=palmUntil?Math.max(0,palmUntil-palmClock):0;
 hint.textContent=left?'✋':'';
 hint.setAttribute('aria-label',left?'大手掌强化':'');
 hint.classList.toggle('expiring',left>0&&left<=1);
}
function moveRunner(step){
 if(liftRun)return moveInLift(step);
 const height=heightInAir(round.elapsed+step);
 let goal=steerX;
 if(liftBypass){
  const {item,side}=liftBypass;
  const clearance=RUNNER_RADIUS+.10;
  if(player.z<item.z-item.halfZ-clearance)liftBypass=null;
  else goal=Math.abs(goal-item.x)>item.halfX+clearance&&Math.sign(goal-item.x)===side?
   goal:item.x+side*(item.halfX+clearance);
 }
 if(caseBypass){
  const {item,side}=caseBypass;
  if(item.kind==='queue'&&Math.abs(player.z-item.z)<=item.halfZ+RUNNER_RADIUS){
   if((goal-item.x)*side<item.halfX+RUNNER_RADIUS+.08)goal=item.x+side*(item.halfX+RUNNER_RADIUS+.1);
  }else if(player.z<item.z-item.halfZ-RUNNER_RADIUS)caseBypass=null;
  else if(endlessRun?(goal-item.x)*side<item.halfX+RUNNER_RADIUS+.05:Math.abs(goal-item.x)<item.halfX+RUNNER_RADIUS)
   goal=item.x+side*(item.halfX+RUNNER_RADIUS+.30);
 }
 if(gateClearance){
  const {x,z,side}=gateClearance;
  if(player.z<z-1.35){
   gateClearance=null;
  }else{
   const open=x-side*(SERVICE_GATE.length+RUNNER_RADIUS+.44);
   if((goal-open)*side>0)goal=open;
  }
 }
 const pace=forwardPace();
 const speed=gateFall?pace*(.24+.76*T.MathUtils.smoothstep(round.elapsed-gateFall.at,.20,SERVICE_GATE.fall)):
  pace*(flying()?1:chase?.slowdown()??1);
 const next=movementStep(player,step,goal,speed);
 if(gateFall){
  const grip=step*(round.elapsed-gateFall.at<.47?14:25);
  next.x=player.x+clamp(next.x-player.x,-grip,grip);
 }
 if((trialScene||endlessRun)&&!gateFall&&chase?.slip>0&&!flying()&&!bouncing()){
  const grip=TUNING.lateralSpeed*step*(chase.slip>.25?.30:.62);
  next.x=player.x+clamp(next.x-player.x,-grip,grip);
 }
 if(height&&!flying()){
  const limit=TUNING.lateralSpeed*step*JUMP.airSteer;
  next.x=player.x+clamp(next.x-player.x,-limit,limit);
 }
 if(layout.ramp?.split){
  const d=TUNING.startZ-next.z,r=layout.ramp;
  if(d>=r.start&&d<r.start+r.up+r.deck+r.down){
   layout.upper??=next.x<0;
   next.x=layout.upper?clamp(next.x,-5.31,-1.0):Math.max(.4,next.x);
  }
 }
 const edge=world.bridgeLimit?.(next.z);
 if(edge!==undefined)next.x=clamp(next.x,-edge,edge);
 const entrance=layout.lifts?.find(item=>!usedLifts.has(item.id)&&reachesLiftDoor(player,next,item,height));
 if(entrance){
  learn('lift');
  liftBypass=null;
  usedLifts.add(entrance.id);
  const followers=chase?.enterLift(entrance,player,round.elapsed)??[];
  liftRun={item:entrance,entered:round.elapsed,shut:0,open:0,openAt:null,followers};
  events.push({kind:'lift-enter',id:entrance.id,time:round.elapsed,followers:followers.length,ids:followers});
  return moveInLift(step);
 }
 if(layout.courseObstacles?.length){
  // Buffer the requested turn along the divider until the runner clears its end.
  // Side contact slides at full pace. The leading post still causes a stumble.
  for(const rail of playerCourseObstacles){
   if(rail.kind!=='queue'||player.z>rail.z+rail.halfZ||player.z<rail.z-rail.halfZ-RUNNER_RADIUS)continue;
   const side=Math.sign(player.x-rail.x)||1;
   const gap=rail.halfX+RUNNER_RADIUS+.002;
   if((next.x-rail.x)*side<gap)next.x=rail.x+side*gap;
  }
  const moved=slidePastCourse(player,next,playerCourseObstacles,obstacleAt,round.elapsed,round.elapsed+step,height);
  const lift=moved.touched;
  if(lift?.kind==='lift'&&moved.position.z>next.z+1e-5){
   const aligned=Math.abs(steerX-lift.x)<lift.opening*.5-.16;
   const stalled=player.z-moved.position.z<step*.65;
   liftStall=stalled?liftStall+step:0;
   if(!liftBypass&&(!aligned||liftStall>.16)){
    const offset=player.x-lift.x;
    const side=Math.sign(Math.abs(offset)>.23?offset:steerX-lift.x)||1;
    liftBypass={item:lift,side};
    events.push({kind:'lift-bypass',id:lift.id,time:round.elapsed,distance:round.distance,x:player.x,side,recovered:aligned});
   }
  }else liftStall=0;
  const blocking=moved.touched?.kind==='cart'&&moved.position.z-next.z<step*2.6?null:moved.touched;
  if(blocking&&courseContact!==blocking.id){
   const item=blocking;
   if((item.kind==='column'||item.kind==='queue'||(endlessRun||level===24||trialScene)&&item.kind==='case')&&!caseBypass)
    caseBypass={item,side:Math.sign((item.kind==='queue'?player.x:steerX)-item.x)||1};
   events.push({kind:item.kind+'-contact',id:item.id,time:round.elapsed,distance:round.distance,x:player.x});
   if(item.kind==='gate'&&(endlessRun||trialScene))startGateFall(item);
   else chase?.stumble(round.elapsed,'player-bump',player);
   endlessRun?.breakChain();
  }
  if(blocking)courseContact=blocking.id;
  else if(!moved.touched)courseContact=null;
  return {...moved.position,x:clamp(moved.position.x,-TUNING.laneLimit,TUNING.laneLimit),y:height};
 }
 if(layout.jump)return {...next,y:height};
 if(!layout.obstacles?.length)return next;
 if(detour){
  const {bin,side}=detour;
  const clearance=bin.halfX+RUNNER_RADIUS+.07;
  const explicitSide=Math.sign(steerX-bin.x);
  const onChosenSide=(steerX-bin.x)*side>clearance;
  const newDirection=Math.abs(steerX-detour.originalGoal)>.3&&player.z>bin.z+bin.halfZ+RUNNER_RADIUS-.02;
  const pastSeatFront=bin.kind==='seat'&&player.z<bin.z+bin.halfZ-.03;
  if(player.z<bin.z-bin.halfZ-RUNNER_RADIUS||pastSeatFront||onChosenSide||newDirection||(bin.kind==='seat'&&explicitSide!==side&&Math.abs(steerX-bin.x)>clearance))detour=null;
  else next.x=player.x+clamp(bin.x+side*clearance-player.x,-7.5*step,7.5*step);
 }
 const {position,touched}=slidePastBins(player,next,chase?.obstacles??layout.obstacles);
 if(touched&&blockedLast!==touched){
  events.push({kind:touched.kind==='seat'?'seat-contact':'bin-contact',bin:touched.id,time:round.elapsed,distance:round.distance});
  const aim=steerX-touched.x;
  if(!detour&&(touched.kind!=='seat'||player.z>=touched.z+touched.halfZ-.03)){
   const offset=position.x-touched.x;
   const side=Math.abs(offset)>touched.halfX-touched.corner?Math.sign(offset):Math.sign(aim)||Math.sign(offset)||1;
   detour={bin:touched,side,originalGoal:steerX};
  }
 }
 if(touched&&touched!==blockedLast)chase?.stumble(round.elapsed,'player-bump',player);
 blockedLast=touched;
 return position;
}
function airStrike(height,takeoff,special){
 const t=round.elapsed;
 const candidates=sources.filter(s=>s.active&&Math.abs(s.x-player.x)<3.35&&
  player.z-s.z<3.5&&player.z-s.z>-1.5);
 if(height>=.58){
  for(const target of candidates){
   const x=target.x-player.x,d=player.z-target.z;
   const reach=.98+forwardPace()*.064*(1-T.MathUtils.smoothstep(Math.abs(x),.48,2.12));
   if(d>=0&&d<=reach&&Math.abs(x)<2.4)interchange.startAirSweep(Math.sign(x)||strikeSide,t);
  }
 }
 const palms=interchange.airPalms.map(palm=>interchange.sampleAirPalm(palm,t,takeoff,height));
 if(height>=.58){
  for(const target of candidates){
   const first=Math.sign(target.x-player.x)===-1?1:0;
   for(const index of [first,1-first]){
    const {outline,previous}=palms[index];
    const fraction=airPalmContact(previous,outline,previousAirTargets.get(target),target,.20);
    if(fraction===null)continue;
    const side=index===0?1:-1;
    strikeSide=-side;
    const contactPoint=new T.Vector3(target.x,1.07,target.z);
    interchange.impact(t,target.x,target.z,side);
    landHit(target,side,null,{point:contactPoint,part:'air-palm',body:'upper torso',fraction},[],special);
    break;
   }
  }
 }
 previousAirTargets.clear();
 for(const target of candidates)if(target.active)previousAirTargets.set(target,{x:target.x,z:target.z});
}
function startGateFall(item){
 if(gateFall||item.playerHit)return;
 item.playerHit=true;
 gateFall={item,at:round.elapsed,lead:Math.sign(player.x-item.x)||-item.side};
 gateClearance=item;
 gateDanger=null;
 caseBypass=null;
 chase.dangerUntil=0;chase.pressureUntil=0;
 chase.contactGraceUntil=round.elapsed+SERVICE_GATE.fall+SERVICE_GATE.grace;
 jumpAt=-Infinity;liftHop=false;
 events.push({kind:'gate-fall',id:item.id,time:round.elapsed,distance:round.distance});
 noise(.16,1130,true,0,.12);tone(146,.14,.082,73);
}
function updateServiceGates(){
 const t=round.elapsed,pace=forwardPace();
 const cruise=trialScene?courseCruise():challengePace(t+previewAge,endlessRun?round.distance:0),approach=Math.max(actualSpeed,Math.min(pace,cruise*.88));
 for(const item of playerCourseObstacles){
  if(item.kind!=='gate')continue;
  const gap=item.d-round.distance;
  if(item.closesAt===null&&item.opensAt===null&&gap<=approach*gateLead(cruise)){
   // A late or already passed gate remains parked rather than cutting in on a runner.
   if(gap<Math.max(7,pace*.66)){item.opensAt=t;continue;}
   item.closesAt=t+SERVICE_GATE.warning;
   events.push({kind:'gate-warning',id:item.id,time:t,gap,approach});
   tone(610,.12,.055,710);
  }
  if(item.closesAt!==null&&t>=item.closesAt&&!item.turnStarted){
   item.turnStarted=true;
   events.push({kind:'gate-closing',id:item.id,time:t,gap,approach});
  }
  if(item.closesAt!==null&&item.opensAt===null&&gap< -12){
   item.opensAt=t;
   events.push({kind:'gate-opening',id:item.id,time:t});
  }
 }
}
function stepGateRecovery(){
 const t=round.elapsed;
 if(gateFall&&t-gateFall.at>=SERVICE_GATE.fall){
  events.push({kind:'gate-recovered',id:gateFall.item.id,time:t,fall:t-gateFall.at});
  gateFall=null;
  if(!endlessRun){tone(320,.19,.053,189);return;}
  gateDanger=createGateDanger(t);
  chase.dangerUntil=gateDanger.until;
  tone(320,.19,.053,189);
 }
 if(!gateDanger)return;
 gateDanger.lastMistake=Math.max(gateDanger.lastMistake,chase.lastMistake);
 const nearest=chase.people.reduce((gap,person)=>{
  if(['out','down','trip','form','search'].includes(person.state))return gap;
  const p=person.source.actor.root.position;
  return Math.min(gap,Math.hypot(player.x-p.x,p.z-player.z));
 },Infinity);
 let escape=null;
 if(flying()&&t-flightAt>.38)escape='jet';
 else if(bouncing()&&t-bounceRun.at>.35)escape='spring';
 else if(liftExit&&liftExit.time>=gateDanger.since)escape='lift';
 else if(activeBelt&&t-beltAt>.48&&actualSpeed>challengePace(t+previewAge,endlessRun?round.distance:0)+1.6)escape='belt';
 else if(activeDash&&round.distance-activeDash.from>8&&actualSpeed>challengePace(t+previewAge,endlessRun?round.distance:0)+1.6&&nearest>2.4)escape='dash';
 else if(chase.lastPursuitSetback>=gateDanger.since&&t-chase.lastPursuitSetback<.75&&nearest>5.5)
  escape='pursuer-obstacle';
 const reason=gateRecovery(gateDanger,t,!gateClearance&&actualSpeed>=challengePace(t+previewAge,endlessRun?round.distance:0)*.93&&nearest>=3.6&&chase.slip<=0,escape);
 if(!reason)return;
 events.push({kind:'gate-danger-cleared',reason,time:t,duration:t-gateDanger.since});
 gateDanger=null;
 chase.dangerUntil=chase.pressureUntil=0;
 tone(438,.093,.027,624);
}
function poseGateFall(){
 const hero=world.hero,age=round.elapsed-gateFall.at,s=T.MathUtils.smoothstep;
 const dive=s(age,.025,.23),up=s(age,.36,.68),weight=dive*(1-up);
 hero.body.position.y-=.70*weight;
 hero.body.rotation.x+=1.35*weight+.22*Math.sin(Math.PI*s(age,.36,.74));
 hero.rig.position.y*=1-weight;
 hero.head.rotation.x=.20*weight;
 hero.rig.rotation.y=.43*gateFall.lead*weight;
 hero.rig.rotation.z=.13*gateFall.lead*weight;
 for(const leg of hero.legs){
  const far=leg.side===gateFall.lead,reach=dive*(1-s(age,.42,.73));
  leg.hip.position.y=T.MathUtils.lerp(leg.hip.position.y,far?.56:.42,reach);
  leg.hip.rotation.x=T.MathUtils.lerp(leg.hip.rotation.x,far?1.78:1.05,reach);
  leg.hip.rotation.z=leg.side*(far?.69:.46)*reach;
  leg.knee.rotation.x=T.MathUtils.lerp(leg.knee.rotation.x,far?.39:.38,reach);
 }
 const support=s(age,0,.15)*(1-s(age,.43,.68));
 for(const arm of hero.arms){
  const wrist=arm.wrist.getWorldPosition(new T.Vector3());
  const far=arm.side===gateFall.lead;
  const plant=hero.rig.localToWorld(new T.Vector3(arm.side*(far?.54:.61),.105,far?.80:.66));
  hero.solveArm(arm,hero.body.worldToLocal(wrist.lerp(plant,support)));
  const planted=hero.flatHand(arm.side,far?1.08:.74);
  arm.wrist.quaternion.slerp(arm.elbow.getWorldQuaternion(new T.Quaternion()).invert().multiply(planted),support);
 }
}
function stepBounce(previous){
 const t=round.elapsed;
 let relayed=null;
 if(bounceRun&&t-bounceRun.at>=BOUNCE.seconds){
  relayed=springBoxes.find(box=>box.chainFrom===bounceRun.id&&!spentSprings.has(box.id)&&
   Math.abs(player.x-box.x)<=box.halfX-.10&&Math.abs(player.z-box.z)<=box.halfZ+.18);
  if(!relayed){
   bounceLand={at:t,x:player.x,z:player.z};
   events.push({kind:'bounce-land',id:bounceRun.id,time:t,distance:round.distance,x:player.x});
   tone(118,.075,.068,83);
  }else{
   bounceLand=null;
   events.push({kind:'bounce-chain',from:bounceRun.id,id:relayed.id,time:t,distance:round.distance,x:player.x});
  }
  bounceRun=null;interchange.clearAirPalms();previousAirTargets.clear();
 }
 if(gateFall||bounceRun||liftRun||flying()||bounceLand&&t-bounceLand.at<BOUNCE.sweepSeconds)return;
 const spring=relayed??springBoxes.find(item=>!spentSprings.has(item.id)&&crossesSpring(previous,player,item));
 if(!spring)return;
 spentSprings.add(spring.id);
 bounceRun={id:spring.id,at:t};
 const sceneBox=world.courseObjects.find(item=>item.obstacle===spring);
 if(sceneBox)sceneBox.bouncedAt=t;
 jumpAt=-Infinity;liftHop=false;caseBypass=null;
 interchange.clearAirPalms();previousAirTargets.clear();
 events.push({kind:'bounce-start',id:spring.id,time:t,distance:round.distance,x:player.x});
 tone(172,.19,.075,589);tone(325,.075,.036,655);
}
function landingStrike(){
 if(!bounceLand)return;
 const radius=landingReach(round.elapsed-bounceLand.at);
 for(const target of sources){
  if(!target.active||!inLandingSweep(bounceLand,target,radius)||
   playerCourseObstacles.some(item=>item.height>1&&blocksPalm(bounceLand,target,[obstacleAt(item,round.elapsed)],round.elapsed)))continue;
  const side=Math.sign(target.x-bounceLand.x)||strikeSide;
  const contact={point:new T.Vector3(target.x,1.07,target.z),part:'landing-palm',body:'upper torso',fraction:1};
  landHit(target,side,null,contact,[],'bounce-land');
 }
}
function stepInterchange(previous){
 const t=round.elapsed,d=round.distance;
 const picked=layout.jets.find(jet=>!usedJets.has(jet.id)&&previous.z>=jet.z-.76&&player.z<=jet.z+.76
  &&Math.abs(player.x-jet.x)<.94);
 if(picked&&!gateFall&&!flying()&&!liftRun&&!bouncing()){
  usedJets.add(picked.id);flightAt=t;flightLanded=false;jumpAt=-Infinity;liftHop=false;
  interchange.clearAirPalms();
  previousAirTargets.clear();
  events.push({kind:'jet-start',time:t,distance:d,id:picked.id});
  tone(245,.23,.10,920);
 }
 const air=flying();
 if(air&&chase)chase.immunity=Math.max(.12,chase.immunity);
 if(!air&&!flightLanded){
  flightLanded=true;
  interchange.impact(t,player.x,player.z,0);
  events.push({kind:'jet-land',time:t,distance:d,x:player.x});
  tone(92,.09,.045,160);
 }
 const belt=gateFall||air||bouncing()||player.y>.15?null:layout.belts.find(item=>d>=item.from&&d<item.to&&Math.abs(player.x-item.x)<item.half)??null;
 if(belt!==activeBelt){
  if(activeBelt){
   events.push({kind:'belt-exit',time:t,distance:d,id:activeBelt.id});
  }
  if(belt){
   events.push({kind:'belt-enter',time:t,distance:d,id:belt.id});
   beltAt=t;
  }
  activeBelt=belt;
 }
}
function advanceTransferStride(step){
 const ratio=clamp(actualSpeed/TUNING.speed,0,chapterScenery?2.32:1.80);
 const next=transferStride+Math.min(chapterScenery?29:23.5,14*ratio)*step;
 syncBeltAir();
 transferStride=next;
 transferEffort=T.MathUtils.damp(transferEffort,clamp(1+(ratio-1)*.56,.42,1.44),19,step);
}
function frame(now){requestAnimationFrame(frame);const elapsed=Math.max(0,(now-last)/1000);last=Math.max(last,now);if(document.hidden)return;const dt=['paused','result'].includes(round.state)?0:Math.min(elapsed,.05);time+=dt;
 if(careerRoll)drawCareerRoll(round.state==='result'?now:careerRoll.until);
 if(round.state==='playing'){
  const left=keys.has('KeyA')||keys.has('ArrowLeft'),right=keys.has('KeyD')||keys.has('ArrowRight');if(left||right){steerX=clamp(steerX+((right?1:0)-(left?1:0))*TUNING.keyboardSpeed*dt,-TUNING.laneLimit,TUNING.laneLimit);lastInput=time;}
  const boost=boostTuning;
  let run=1+boost.runEffort*boostProgress(round.distance,short,boost);
  const steps=Math.max(1,Math.ceil(dt/TUNING.simulationStep)),step=dt/steps;
  for(let i=0;i<steps;i++){
   const poseTime=time-dt+step*(i+1),previousPlayer=player;
   player=moveRunner(step);
   if(level===7&&!firstBoxCleared){
    const box=firstJumpCase();
    if(box&&firstBoxHint&&previousPlayer.z>box.z&&player.z<=box.z&&player.y>=box.height&&
     Math.abs(player.x-box.x)<=box.halfX+RUNNER_RADIUS*.5){
     firstBoxCleared=true;
     learn(CASE_JUMP_TUTORIAL);
    }
   }
   actualSpeed=step?(previousPlayer.z-player.z)/step:0;
   round.elapsed+=step;
   if(level>=11||endlessRun)tickPalm(step);
   if(previousPlayer.y>0&&!player.y)events.push({kind:'jump-land',time:round.elapsed,distance:TUNING.startZ-player.z,x:player.x});
   round.distance=Math.min(exitDistance,TUNING.startZ-player.z);
   if(trialScene){
    trialScene.advance(round.distance,round.elapsed,()=>tone(590,.18,.043,732),events);
    updateServiceGates();
    for(const cart of playerCourseObstacles){
     if(!cart.pendingCrossing||cart.d-round.distance>31)continue;
     const arrival=round.elapsed+(cart.d-round.distance)/chase.trialPace;
     const span=cart.span??1.39;
     cart.travel.start=arrival-span;cart.travel.end=arrival+span;cart.pendingCrossing=false;
    }
   }
   if(springBoxes.length||bounceRun)stepBounce(previousPlayer);
   if(chapterScenery){
    if(chase)chase.trialPace=courseCruise();
    stepInterchange(previousPlayer);
    advanceTransferStride(step);
   }
   if(endlessRun){
    advanceTransferStride(step);
    if(!gateFall&&(round.elapsed<=steerIntentUntil||left||right))endlessRun.windowSteer+=Math.abs(player.x-previousPlayer.x);
    streamChallenge();
    updateServiceGates();
    for(const item of playerCourseObstacles){
     if(!item.pendingCrossing||item.d-round.distance>36)continue;
     item.pendingCrossing=false;
     const span=2.65-.64*clamp((difficultyAge(round.elapsed+previewAge,round.distance)-105)/110,0,1);
     const arrival=round.elapsed+(item.d-round.distance)/(challengePace(round.elapsed+previewAge,round.distance)+.85);
     item.travel.start=arrival-span/2;
     item.travel.end=arrival+span/2;
    }
    stepInterchange(previousPlayer);
    if(endlessRun.advance(round.elapsed)){
     void saveChallenge(runId,endlessRun.credits,challengeMetrics(),testChapter).then(saved=>{
      if(!saved)toast('奖励进度未能保存');
     });
    }
    if(events.length>256)events.splice(0,events.length-192);
   }
   if(activeDash&&round.distance>=activeDash.to){
    events.push({kind:'dash-end',time:round.elapsed,distance:round.distance});
    activeDash=null;
   }
   if(!activeDash){
    activeDash=layout.dashes?.find(pad=>round.distance>=pad.from&&round.distance<pad.from+2.4&&
     Math.abs(player.x-pad.x)<=pad.width)??null;
    if(activeDash){
     events.push({kind:'dash-start',time:round.elapsed,distance:round.distance,x:player.x});
     tone(218,.19,.086,790);
    }
   }
   const dashEffort=dashSpeed(activeDash?[activeDash]:null,round.distance)/(boost.maxSpeed-TUNING.speed||1);
   const progress=boostProgress(round.distance,short,boost);
   if(!short&&boostAt===null&&round.distance>=finaleStart){
    boostAt=round.elapsed;
    stridePhase=poseTime*14;
    events.push({kind:'boost-start',time:boostAt,distance:round.distance});
    tone(218,.19,.086,790);
   }else if(boostAt!==null)stridePhase+=(14+(boost.cadence-14)*progress)*step;
   run=1+boost.runEffort*Math.max(progress,dashEffort);
   for(const s of sources)if((s.doorWalk&&!s.active&&(s.state==='disembarking'||s.state==='lighting'||s.state==='lit'))||(s.active&&(layout.ramp||s.motion||s.walk||s.doorWalk))||
    (s.walk?.kind==='linear'&&s.state==='smoking')||s.state==='commuter-exit')placeSource(s,step);
   leverage.update(player,targets(),round.elapsed,variant==='cut'&&round.distance<finaleStart);
   fillRoute();
   world.hero.root.position.set(player.x,groundAt(player.z,player.x)+heightInAir(),player.z);
   world.hero.root.rotation.set(Math.atan(world.groundGrade?.(player.z,player.x)??0),Math.PI,0);
   const approaching=!(trialScene&&chase.skidding)&&!liftRun&&!flying()&&sources.some(s=>attackable(s)&&player.z-s.z>TUNING.combat.minDepth
    &&player.z-s.z<TUNING.combat.readyDepth+.85*(palmScale-1)&&Math.abs(s.x-player.x)<2.05+1.30*(palmScale-1));
   ready=T.MathUtils.damp(ready,approaching?1:0,approaching?26:15,step);
   attackStep(step,run,poseTime,previousPlayer);
   closePassedTargets();
   const wasSlipping=chase?.slip>0;
   chase?.step(step,player,round.distance,round.elapsed,previousPlayer);
   if(!wasSlipping&&chase?.slip>0)endlessRun?.breakChain();
   if((endlessRun||trialScene)&&(gateFall||gateDanger))stepGateRecovery();
   if(chase?.caught){failedChase();break;}
   if(round.distance>=exitDistance)break;
  }
  flushImpacts();
  if(round.distance>exitDistance-21)dome.showJar();
  if(round.distance>exitDistance-13)dome.fillSpectators();
  if(boostAt!==null)world.lightBoost(Math.max(0,1-(round.elapsed-boostAt)/boost.cueTime));
  world.hero.pose(time,{run:chapterScenery||endlessRun?transferEffort:liftRun?.38:run,
   stridePhase:chapterScenery||endlessRun?transferStride:stridePhase,groundedStride:true,
   lean:chase?.slip?Math.sin(chase.slip*15)*.48:0,ready,swings,...jumpPose()});
  if(trialScene&&chase.skidding){
   const wobble=Math.sin(Math.PI*chase.slip/.62);
   world.hero.body.rotation.x-=.52*wobble;
   world.hero.body.rotation.z+=.22*Math.sin(chase.slip*16)*wobble;
   for(const arm of world.hero.arms)arm.shoulder.rotation.z+=arm.side*wobble*1.15;
  }
  if(gateFall)poseGateFall();
  else if(flying()||bouncing()){
   const h=heightInAir(),strength=T.MathUtils.smoothstep(h,0,1.4);
   const takeoff=flying()?flightAt:bounceRun.at-.24;
   const hero=world.hero;
   hero.pose(time,{run:0});
   hero.body.rotation.x=.23*strength;
   for(const palm of interchange.airPalms){
    const {arm,wrist}=palm,cross=interchange.poseAirPalm(palm,round.elapsed,takeoff,h);
    if(arm.side===strikeSide)hero.body.rotation.y=-strikeSide*cross*.24;
    hero.solveArm(arm,hero.body.worldToLocal(hero.root.localToWorld(flightWrist.copy(wrist))));
    arm.wrist.rotation.set(.55+cross*.48,arm.side*.34,0);
   }
   for(const leg of hero.legs){
    leg.hip.rotation.x=.36*strength;leg.knee.rotation.x=.62*strength;
   }
  }else if(bounceLand&&round.elapsed-bounceLand.at<.23){
   const swing=T.MathUtils.smoothstep(round.elapsed-bounceLand.at,0,.12);
   for(const arm of world.hero.arms){
    flightWrist.set(arm.side*(.36+swing*.65),.16,.56-swing*.48);
    world.hero.solveArm(arm,flightWrist);
   }
  }
  poseCourseObjects(world,round.elapsed,player.z,player.x);
  if(level>=11||endlessRun)drawChapterProps(world,liftRun,usedLifts,spentPalms,round.elapsed,player.z);
  updatePeople(dt);chase?.pose(time);followCamera();updateHUD();if(frameTimes.length<4000)frameTimes.push(elapsed*1000);world.sampleFrame(elapsed*1000);if(round.distance>=exitDistance)finish();
 }else if(round.state==='contact'){
  escapeBeat-=dt;
  if(escapeBeat<=0)challengeResult();
 }else if(round.state==='ending'){animateEnding(dt);}else if(round.state==='result'&&!endlessRun&&!chase?.caught){animateEnding(Math.min(elapsed,.05));}
 showPursuitEdgeCue();
 world.cutaway(player.z);
 world.cullActors();
 if(round.state!=='result'||endAge<3.0)world.updateEffects(round.state==='result'?Math.min(elapsed,.05):dt);
 if(endlessRun||chapterScenery){
  interchange.update(round.elapsed,player,flying(),tunnelBlend(layout.tunnels,round.distance),
   usedJets,activeBelt,beltAt,flightAt,transferStride,bouncing());
  interchange.drawLanding(round.elapsed,bounceLand);
  interchange.drawGateWarning(round.elapsed,gateDanger);
 }
 if(round.state!=='home'){
  syncHero(ready,swings,heightInAir(),chapterScenery||endlessRun?transferStride:stridePhase,round.state!=='playing'||flying()||bouncing()||Boolean(gateFall));
  trialScene?.draw(round.elapsed,player,events);
  world.render();
 }
 if(round.state==='playing')maxDraws=Math.max(maxDraws,world.renderer.info.render.calls);

}
addEventListener('resize',()=>{world.resize();if(dome.field)dome.frame(endAge,reduced,innerWidth,innerHeight);if(round.state!=='home'){world.camera.fov=innerWidth<700?TUNING.camera.portraitFov:TUNING.camera.landscapeFov;world.camera.updateProjectionMatrix();}});
function challengeUrl(){const u=new URL(location.href);u.search='';u.searchParams.set('seed',seed);if(level>1)u.searchParams.set('level',level);return u.href;}
$('#share').onclick=async()=>{const data={title:'这一巴掌，为了空气',text:`清风东站，清除 ${round.hits} / ${layout.targets.length} 个烟源。${round.hits===layout.targets.length?'全场清空！':'再爽一局！'}`,url:challengeUrl()};try{if(navigator.share){await navigator.share(data);return;}await navigator.clipboard.writeText(data.text+'\n'+data.url);toast('战绩与链接已复制');}catch(e){if(e.name!=='AbortError')toast('可保存战绩，或复制浏览器地址分享');}};
$('#save-card').onclick=()=>{const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');x.fillStyle='#eef2f3';x.fillRect(0,0,1080,1440);x.fillStyle='#243e51';x.fillRect(0,0,1080,360);x.fillStyle='#f0f3ed';x.font='bold 76px sans-serif';x.fillText('这一巴掌，',80,160);x.fillText('为了空气。',80,260);x.fillStyle='#294c62';x.textAlign='center';x.font='44px sans-serif';x.fillText('这一路，空气好多了！',540,530);x.font='bold 180px sans-serif';x.fillText(`${round.hits} / ${layout.targets.length}`,540,790);x.font='42px sans-serif';x.fillText('个烟源已清除',540,900);x.font='bold 64px sans-serif';x.fillText(round.hits===layout.targets.length?'全场清空！':`还差 ${layout.targets.length-round.hits} 个！`,540,1130);x.font='26px sans-serif';x.fillText('清风东站 · 第一关',540,1320);c.toBlob(b=>{if(!b)return;const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=`清风东站-清除${round.hits}个烟源.png`;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);});};
for(const z of [-3,-112,-218])world.noSmoking(-6.9,z);
function smokingSnapshot(s){const p=s.actor.smokePoints(),a=s.actor.cigarette.localToWorld(new T.Vector3(.07,-.13,.045)).project(world.camera),b=s.actor.cigarette.localToWorld(new T.Vector3(.42,-.13,.045)).project(world.camera);return{id:s.id,depth:player.z-s.z,phase:p.phase,exhaling:p.exhaling,tip:p.tip.toArray(),mouth:p.mouth.toArray(),cigarettePixels:Math.hypot((a.x-b.x)*innerWidth/2,(a.y-b.y)*innerHeight/2),smoke:world.smokePool.filter(p=>p.life>0&&p.id===s.id).map(p=>p.type)};}
window.airGame={snapshot:()=>({freePlay,beltAir:!!beltAir,beltId:activeBelt?.id,flight:flying(),jets:layout.jets,trial:trialScene?{mirror:layout.mirror,belts:layout.belts,water:layout.water,doors:trialScene?.trace(round.elapsed),gateSources:sources.filter(s=>s.doorWalk).map(s=>({id:s.id,state:s.state,active:s.active,x:s.x,z:s.z,litAt:s.litAt,cigarette:s.actor.cigarette.visible}))}:null,challenge:endlessRun?{...challengeMetrics(),cruise:challengePace(round.elapsed+previewAge,round.distance),failure:chase?.caught?'pursuit':null,gateDanger,gateFall:gateFall?{id:gateFall.item.id,at:gateFall.at}:null,previewAge,credits:endlessRun.credits,chain:endlessRun.chain,sections:challengeSections.length,bays:world.streamBays?.length,belts:layout.belts,tunnels:layout.tunnels,jets:layout.jets,belt:activeBelt?.id??null,flight:flying(),usedJets:[...usedJets]}:null,chase:chase?.snapshot()??null,actualSpeed,bounce:bounceRun?{...bounceRun}:null,cameraRun:{lookAhead:world.camera.userData.lookAhead,height:world.camera.position.y,back:world.camera.position.z-player.z,pitch:world.camera.rotation.x,fov:world.camera.fov},version:'21.1.0',state:round.state,variant,short,seed,level,layoutNumber:layout.number,boosted:boostAt!==null,forwardSpeed:forwardPace(),jumpHeight:heightInAir(),courseObstacles:(layout.courseObstacles??[]).map(item=>item.kind==='gate'?{...item,pose:gatePose(item,round.elapsed)}:obstacleAt(item,round.elapsed)),dash:activeDash,dashPads:layout.dashes??[],boostMarkerZ:world.boostMarker.parent.position.z,dome:{count:round.state==='result'&&!chase?.caught?round.hits:0,covered:[...dome.coveredIds],visible:dome.root.visible,landed:dome.landed,age:endAge,...dome.smokeSnapshot()},courseId:layout.id,layout:layout.targets.map(t=>({...t})),routeLength:exitDistance,lastTargetDistance,lifts:layout.lifts??[],palmsOnRoute:layout.palms??[],lift:liftRun?.item.id??null,liftSeconds,palmClock,palmScale,palmLeft:Math.max(0,palmUntil-palmClock),
 endingPose:{hero:world.hero.root.position.toArray(),yaw:world.hero.root.rotation.y,camera:world.camera.position.toArray(),
  cameraRotation:world.camera.quaternion.toArray(),
  domeY:dome.dome.position.y,jar:dome.dome.id,jarScale:dome.dome.scale.x,jarPosition:dome.dome.position.toArray(),
  shownFigures:dome.figures.group.visible?dome.figures.subjects.length:0,
  spectators:dome.crowd.map(({actor,place})=>({id:actor.root.id,kind:actor.kind,gesture:place.gesture,inside:dome.contains(actor.root.position),
   screen:(()=>{const p=actor.root.position.clone().add(new T.Vector3(0,1.65,0)).project(world.camera);
    return [(1+p.x)*.5,(1-p.y)*.5];})()})),
  unhitUnder:sources.filter(s=>s.state==='smoking'&&dome.landed&&dome.contains(s.actor.root.position)).length,
  confetti:dome.confetti.filter(mesh=>mesh.visible).length,endingAudio:endingAudio.size,crowdAudioReady:!!crowdBuffer},
 obstacles:layout.obstacles??[],starGates:[...starGates],rewardProgress:rewardProgress(chapter),score:!short?(chase?.caught?{score:round.hits*100,stars:0,hits:round.hits,next:0}:chapterResult(level,round.hits,starGates)):null,
 chapter:{unlocked:chapter.unlocked,recent:readChapter(testChapter).recent,gloves:readChapter(testChapter).gloves,
  equipped:Boolean(world.hero.gloves),skin:world.hero.cosmeticGlove,ramp:layout.ramp??null,ground:groundAt(player.z,player.x),rootY:world.hero.root.position.y,
  handScale:world.hero.arms[0].hand.scale.y,bonusAvailable:hasBonus(chapter,rewardForLevel(level))},
 bestCombo,record:level===2?readLevelTwoRecord(store.get(LEVEL_TWO_RECORD)):readChapter(testChapter).records[level]??null,
 smokeGroups:[],station:world.stage.id,visibleHitActors:sources.filter(s=>s.state!=='smoking').map(s=>({id:s.id,node:s.actor.root.id,position:s.actor.root.position.toArray()})),
 onscreenSmokeGroups:world.bins.filter(bin=>bin.visible).map(bin=>{const v=bin.position.clone().add(new T.Vector3(0,.8,0)).project(world.camera);return {x:(1+v.x)*.5,y:(1-v.y)*.5};}),
 settings:TUNING,elapsed:round.elapsed,distance:round.distance,player:{...player,screenX:(()=>{const v=new T.Vector3(player.x,1+groundAt(player.z,player.x),player.z).project(world.camera);return (v.x+1)/2;})()},steerX,dragging:!!drag,hits:round.hits,total:layout.targets.length,clearedIds:[...round.cleared],heavyHits:round.heavyHits,missed:round.missed,firstHitSeconds:firstHit,leverage:leverage.token?{...leverage.token}:null,attack:swings.some(Boolean),ready,swings:swings.map(a=>a?{side:a.side,age:a.age,impact:a.impact}:null),palms:world.hero.palmPose(),events:[...events],actors:world.actors.length,maxActors,maxSources,maxDraws,drawCalls:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles,geometryCount:world.renderer.info.memory.geometries,textureCount:world.renderer.info.memory.textures,frameMs:frameTimes.slice(-500),hero:{screenHeight:(()=>{world.hero.root.updateMatrixWorld(true);const top=world.hero.root.localToWorld(new T.Vector3(0,2.22,0)).project(world.camera),bottom=world.hero.root.localToWorld(new T.Vector3(0,0,0)).project(world.camera);return Math.abs(top.y-bottom.y)/2;})(),skinnedArms:world.hero.surface.isSkinnedMesh},targets:sources.filter(s=>s.active).map(s=>({id:s.id,worldX:s.x,worldY:s.actor.root.position.y,worldZ:s.z,onScreen:(()=>{const p=new T.Vector3(s.x,s.actor.root.position.y+1.4,s.z).project(world.camera);return Math.abs(p.x)<.95&&Math.abs(p.y)<.91;})(),depth:player.z-s.z,finale:s.finale,hard:s.hard,motion:s.motion,walk:s.walk,corridorX:s.corridorX,slope:s.slope,group:s.group,row:s.row,rank:s.rank,section:s.section,branch:s.branch})),background:background.map(b=>({id:b.id,kind:b.type,smoking:!!b.actor.cigarette})),smokers:sources.filter(s=>s.active).map(smokingSnapshot),responses:sources.filter(s=>s.state!=='smoking').map(s=>({id:s.id,fall:s.fall,side:s.side,displacement:s.actor.root.position.x-s.startX,tilt:s.actor.root.rotation.z,heavy:s.heavy,age:s.age,y:s.actor.root.position.y,state:s.state,cigaretteVisible:s.actor.cigarette.visible,smoke:world.smokePool.filter(p=>p.life>0&&p.id===s.id).length}))})};
if(audioTrace)window.airGame.audioAudit=()=>({...audioTrace,voices:[...actionVoices.values()],state:audio?.state??'idle',muted});
if(query.get('debugContact')==='1'){
 const pack=volumes=>volumes?.map(({name,a,b,r})=>({name,a:a.toArray(),b:b.toArray(),r}))??[];
 window.airGame.contactTrace=()=>({
  hands:[pack(previousHands?.[0]),pack(previousHands?.[1])],
  torsos:[...previousTorsos].map(([id,volumes])=>({id,volumes:pack(volumes)})),
 });
}
if(query.get('auditEnding')==='1'){
 window.airGame.coverAudit=()=>{
  const jars=[];
  world.scene.traverse(node=>{if(node.userData.endingJar)jars.push(node.id);});
  const field=dome.field;
  world.camera.updateMatrixWorld();
  const projection=new T.Matrix4().multiplyMatrices(world.camera.projectionMatrix,world.camera.matrixWorldInverse);
  const view=new T.Frustum().setFromProjectionMatrix(projection);
  return {
   field,rimY:dome.dome.position.y,scale:dome.dome.scale.toArray(),
   jars,shownJar:dome.root.visible?dome.dome.id:null,
   scene:world.scene.id,gripGap:dome.gripGap,
   preparedAreaInView:dome.figures.subjects.some(({bounds})=>view.intersectsBox(bounds)),
   heroOutside:field?dome.outside(posedBounds(world.hero)):null,
   subjects:dome.figures.subjects.map(({id,bounds})=>({id,floor:bounds.min.y,metric:boxMetric(bounds,field)})),
   renderedHeads:dome.figures.group.visible?dome.figures.batches[0].mesh.count:0,
   figureCapacity:dome.figures.batches[0].mesh.instanceMatrix.count,
   originals:sources.filter(s=>s.state!=='smoking').map(s=>s.id),
   unhit:sources.filter(s=>s.state==='smoking').map(s=>({id:s.id,outside:field?dome.outside(posedBounds(s.actor)):null})),
   crowd:dome.crowd.map(({actor})=>field?dome.outside(posedBounds(actor)):null),
  };
 };
}
addEventListener('storage',event=>{if(event.key===(testChapter?TEST_CHAPTER_KEY:CHAPTER_KEY)&&round.state==='home')updateLevelUI();});
addEventListener('pageshow',event=>{refreshCareerEntry();if(event.persisted&&round.state==='home')updateLevelUI();});
home();$('#start').disabled=false;show('#loading-note',false);requestAnimationFrame(frame);


function placeDoorSource(source){
 const now=round.elapsed,age=trialScene.age(source.doorWalk.door,now);
 const pose=railPassengerPose(source.doorWalk,age);
 source.x=pose.x;source.z=pose.z;source.d=TUNING.startZ-source.z;
 source.actor.root.position.set(pose.x,0,pose.z);
 if(source.state==='disembarking'){
  source.actor.root.rotation.y=pose.walking?pose.heading:-.25;
  if(pose.standing)source.state='lighting';
 }
 if(source.state==='lighting'&&pose.smoke){
  source.state='lit';source.litAt=now;
  trialScene.startSmoke(source,now,events);
 }
 if(source.state==='lit'&&now-source.litAt>=.14){
  source.active=true;source.state='smoking';
  source.phase=TUNING.smoke.cycle*.58-now;
  events.push({kind:'smoke-target-ready',id:source.id,time:now,x:source.x});
 }
 if(source.active){
  source.gait={effort:pose.walking?.50:0,phase:pose.travel*18};
  source.actor.root.rotation.y=pose.walking?pose.heading:-.25;
 }
 source.walkingOut=pose.walking;
}
function poseDoorSource(source){
 const {actor,state}=source;
 actor.pose(round.elapsed,{run:source.walkingOut?.70:0});
 if(state==='disembarking'){actor.cigarette.visible=false;return;}
 actor.cigarette.visible=true;
 const phase=state==='lit'?.54:.22;
 actor.smokingPose(TUNING.smoke.cycle*phase,0,source.pose);
}
