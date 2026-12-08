import {TUNING, rng} from './pace-config.js?v=13.12.0';

const interval=(time,start,end)=>Math.min(1,Math.max(0,(time-start)/(end-start)));

export function walkingPosition(target,time){
 const {walk}=target;
 const u=interval(time,walk.start,walk.end);
 const heading=Math.atan2(walk.dx,walk.dz);
 const velocity=Math.hypot(walk.dx,walk.dz)/(walk.end-walk.start);
 return {
  x:(target.baseX??target.x)+walk.dx*u,
  z:(target.baseZ??target.z)+walk.dz*u,
  heading, speed:time>=walk.start&&time<walk.end?velocity:0,
  travelled:Math.hypot(walk.dx,walk.dz)*u,
 };
}

function positionAt(target,time){
 return target.walk?walkingPosition({...target,z:TUNING.startZ-target.d},time):{x:target.x,z:TUNING.startZ-target.d};
}

export function thirdLayoutIssues(targets){
 const issues=[];
 const ordinary=targets.filter(t=>!t.finale);
 for(const [i,target] of ordinary.entries()){
  const times=target.walk?[target.walk.start,target.walk.end]:[0];
  for(const t of times)if(Math.abs(positionAt(target,t).x)>5.45)issues.push('edge');
  for(const other of ordinary.slice(i+1)){
   if(Math.abs(other.d-target.d)>5.5)continue;
   const knots=[0,...times,...(other.walk?[other.walk.start,other.walk.end]:[]),27].sort((a,b)=>a-b);
   let blocked=false;
   for(let j=1;j<knots.length&&!blocked;j++){
    const first=positionAt(target,knots[j-1]),second=positionAt(other,knots[j-1]);
    const a=positionAt(target,knots[j]),b=positionAt(other,knots[j]);
    const x=first.x-second.x,z=first.z-second.z;
    const dx=a.x-b.x-x,dz=a.z-b.z-z;
    const closest=Math.min(1,Math.max(0,-(x*dx+z*dz)/Math.max(.000001,dx*dx+dz*dz)));
    blocked=Math.hypot(x+dx*closest,z+dz*closest)<.65;
   }
   if(blocked)issues.push('overlap '+target.d+' '+other.d);
  }
 }
 return issues;
}

export function thirdCourse(seed,variant,finale){
 const random=rng(seed^0xc3ab812);
 const mirror=variant===1?-1:1;
 const pick=items=>items[Math.floor(random()*items.length)];
 const between=(a,b)=>a+(b-a)*random();
 const jitter=span=>between(-span/2,span/2);
 const gait=baseline=>baseline*(1+.15*(random()+random()-1));
 const shuffle=items=>items.map(item=>({item,key:random()})).sort((a,b)=>a.key-b.key).map(e=>e.item);
 const targets=[];
 const add=(section,d,x,extra={})=>targets.push({section,d,x,...extra});
 const walk=(section,d,x,dx,dz,start,duration)=>add(section,d,x,{
  walk:{kind:'linear',dx,dz,start,end:start+duration},
 });
 const cross=(section,d,sign,fraction)=>{
  const width=between(7.92,8.15),duration=width/gait(2.625);
  walk(section,d,-sign*width/2+jitter(.20),sign*width,0,d/TUNING.speed-duration*fraction,duration);
 };
 const forward=(section,d,x,start=0)=>walk(section,d,x,0,-3.65,start,3.65/gait(3.65/3.25));
 const opening=pick([4,5,6]),openingX=pick([-1,1])*between(1.15,1.62);
 let start=between(5.75,6.6);
 for(let i=0;i<opening;i++){
  forward('same-direction',start,openingX+jitter(.30));
  start+=between(2.7,3.45);
 }
 const demonstrationSign=pick([-1,1]);
 cross('first-crossing',between(26.85,27.4),demonstrationSign,.75);
 cross('first-crossing',between(30.0,30.6),demonstrationSign,.79);

 const windows=[[35,54],[56,79],[82,107],[110,137],[140,167],[170,193],[196,215],[232,254]];
 for(const [index,[lo,hi]] of windows.entries()){
  const section='mixed-'+(index+1);
  const boundary=targets.length;
  let valid=false;
  for(let attempt=0;attempt<70&&!valid;attempt++){
   targets.length=boundary;
   const forms=shuffle(['cross','double',pick(['scatter','column','forward']),'mixed']);
   const step=(hi-lo)/4;
   const crossingSide=pick([-1,1]);
   for(const [i,form] of forms.entries()){
    const d=lo+i*step+between(.08,.56);
    const lane=pick([-1,1])*between(.55,3.0);
    if(form==='cross'||form==='mixed'){
     const side=form==='cross'?crossingSide:-crossingSide;
     const crossCount=form==='cross'?pick([1,2,2,3]):1;
     for(let k=0;k<crossCount;k++)cross(section,d+k*1.45,side,between(.67,.87));
     if(form==='mixed'){
      add(section,d+1.61,lane+jitter(.45));
      add(section,d+between(2.62,3.39),lane+pick([-1,1])*between(.31,1.24));
     }
    }else if(form==='double'){
     const tip=pick([-1,1])*between(0,.60);
     for(const rank of [0,1]){
      const dRank=d+rank*between(2.52,3.04),center=lane+rank*tip;
      for(const row of [-1,1])add(section,dRank+(row>0?between(0,.35):0),center+row*between(.7,.84),{
       corridorX:center,rank:section+'-'+i+'-'+rank,row,
      });
     }
    }else{
     const count=pick([2,3,3]);
     for(let k=0;k<count;k++){
      const depth=d+k*between(1.38,1.69);
      const x=lane+(form==='scatter'?jitter(3.8):k*jitter(.50));
      if(form==='forward')forward(section,depth,x,Math.max(0,d/TUNING.speed-1.42));
      else add(section,depth,x);
     }
    }
   }
   valid=thirdLayoutIssues(targets).length===0;
  }
  if(!valid)throw new Error('Invalid third-stage encounter '+seed+' / '+section);
 }
 for(const [d,x] of [[217.7,.2],[221,.72],[225.15,2.8],[228.6,1.3],[257.4,-1.29],[261.8,-2.15],[265.3,-2.8],[268.6,-2.35]]){
  add(d<232?'puddle-approach':'boost-approach',d+jitter(.45),x*mirror+jitter(.35));
 }
 const ordinary=targets.sort((a,b)=>a.d-b.d).map((target,index)=>({
  ...target,id:'l3-'+(index+1),z:TUNING.startZ-target.d,type:'normal',motion:0,finale:false,
  pose:Math.floor(random()*3),phase:random()*TUNING.smoke.cycle,fall:Math.floor(random()*3),
 }));
 return {
  id:'qingfeng-three-mixed-'+(variant+1),seed,number:variant+1,length:finale.at(-1).d+4,
  targets:[...ordinary,...finale],obstacles:[],ramp:null,
  pursuit:{waterX:mirror*2.55,waterDistance:221.1,stopDistance:266,
   waves:[{key:'late-intro',from:174,to:186,max:1,cap:1},{key:'late-follow',from:190,to:215,max:1,cap:2}]},
 };
}
