import {T} from '../world.js?v=18.0.0';

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let audio,bus,clips;
let muted=false;
try{muted=localStorage.getItem('air-muted')==='1';}catch{}

// One sharp transient, then a short resonant body and a much quieter reflection.
function sample(strong,index){
 const rate=audio.sampleRate;
 const buffer=audio.createBuffer(1,Math.round(rate*(strong?.175:.108)),rate);
 const data=buffer.getChannelData(0);
 let low=0;
 const pitch=(strong?142:206)+index*9;
 for(let i=0;i<data.length;i++){
  const t=i/rate;
  const noise=Math.random()*2-1;
  low+=.6*(noise-low);
  const crack=(noise*.36+low*.32)*Math.exp(-t*82);
  const knock=Math.sin(2*Math.PI*pitch*(1-Math.exp(-20*t))/20);
  const bass=knock*(strong?.36:.23)*Math.exp(-t*(strong?27:45));
  const reflection=t>.018?low*.13*Math.exp(-(t-.018)*53):0;
  data[i]=Math.min(1,t*4200)*(crack+bass+reflection);
 }
 return buffer;
}
export function unlock(){
 if(muted||!window.AudioContext)return;
 if(!audio){
  audio=new AudioContext();
  bus=audio.createDynamicsCompressor();bus.threshold.value=-8;
  bus.attack.value=.002;bus.release.value=.055;bus.connect(audio.destination);
  clips=[false,true].map(strong=>[0,1,2].map(i=>sample(strong,i)));
 }
 audio.resume().catch(()=>{});
}
const sound=document.getElementById('sound');
function label(){
 sound.setAttribute('aria-pressed',String(muted));
 sound.setAttribute('aria-label',muted?'打开声音':'静音');
}
sound.onclick=()=>{
 muted=!muted;
 try{localStorage.setItem('air-muted',muted?'1':'0');}catch{}
 if(muted)audio?.suspend().catch(()=>{});else unlock();
 label();
};
label();

export function contact(world,point,side,strong,index){
 world.impact(point,strong,side);
 if(reduced.matches)world.cameraKick=0;
 else world.cameraKick=side*(strong?.083:.027);
 if(muted)return;
 if(!reduced.matches)navigator.vibrate?.(strong?18:7);
 if(!audio)return;
 const voice=audio.createBufferSource();
 voice.buffer=clips[Number(strong)][index%3];
 if(audio.createStereoPanner){
  const pan=audio.createStereoPanner();pan.pan.value=side*.25;
  voice.connect(pan);pan.connect(bus);
 }else voice.connect(bus);
 voice.start();
}

export function fall(target,now){
 const {actor,strong,side,x,z,at}=target;
 const age=now-at;
 const root=actor.root;
 const delay=strong?.056:.038;
 const progress=T.MathUtils.smoothstep(age,delay,delay+(strong?.42:.34));
 const travel=1-(1-progress)**2;
 const spin=target.style===1?.9:1.18;
 const landing=T.MathUtils.smoothstep(age,.46,.7);
 actor.pose(now,{hitAge:age,hitSide:side,heavy:strong});
 root.rotation.set(-.28*progress,side*progress*spin,-side*(progress*1.52+landing*.1));
 const height=(strong?1.03:.54)*Math.sin(progress*Math.PI);
 const push=Math.min(age,delay)*7.8;
 root.position.set(x+side*((strong?2.92:1.84)*travel+landing*.55),
  height+.96*Math.sin(progress*1.55)-.67*progress,
  z-push-(strong?2.6:1.35)*travel);
 actor.arms[0].shoulder.rotation.z-=.7*progress;
 actor.arms[1].shoulder.rotation.z+=.65*progress;
 actor.legs[0].knee.rotation.x=progress*.88;
 actor.legs[1].knee.rotation.x=progress*.41;
}
