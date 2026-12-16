import {TUNING,rng} from './pace-config.js?v=17.0.0';
import {springBox} from './bounce.js?v=20.5.0';

export const TRANSFER_CHAPTER=Object.freeze({
 21:{name:'第二十一关',title:'换乘加速',hint:'离开步道，切进候车队',description:'地下换乘通道，两侧有不同的击打路线。',ratios:[.40,.63,.81],pace:{base:15.5,tunnel:22,belt:29}},
 22:{name:'第二十二关',title:'柱子后面有人',hint:'看柱侧烟雾，提前选路',description:'绕过承重柱，在大厅接住两侧人群。',ratios:[.39,.62,.80],pace:{base:14,tunnel:22}},
 23:{name:'第二十三关',title:'赶车的人',hint:'借速度追上快队',description:'烟民也在赶车，抓住超车机会。',ratios:[.40,.62,.79],pace:{base:15.5,tunnel:22,belt:29},comboBoost:true},
 24:{name:"第二十四关",title:"弹射换乘",hint:"踏上弹跳箱后横移",description:"借弹跳箱越障，在落地时扫过密集队伍。",ratios:[.40,.60,.76],pace:{base:16.4},comboBoost:true},
});

const ROUTES={
 21:[
  {key:'board',length:64,belt:[[12,44,1.30]],tunnel:[0,64],rows:[
   [5,0],[9,.45],[14,1.27],[19,1.42,2],[24,1.35],[31,1.03],
   [39,-2.1],[43,-2.7,2],[48,-2.68],[52,-3.1],[57,-4.2],[62,-2.9],
  ]},
  {key:'switch',length:66,belt:[[9,41,-2.24]],tunnel:[0,66],rows:[
   [1,-2.35],[6,-2.04],[13,-2.3],[19,-2.46,2],[25,-1.92],
   [34,1.12],[41,2.3,2],[46,2.64],[50,2.95],[55,3.1],[60,5.15],[64,3.02],
  ]},
  {key:'parallel',length:127,belt:[[12,39,-1.72],[65,99,1.81]],tunnel:[0,127],rows:[
   [4,-1.3],[8,-1.66],[12,-1.82],[16,-1.66],[20,-1.88,2],[24,-1.67],[28,-1.75],
   [35,-3.33],[39,-4.47],[44,-5.17],[49,-4.45],[54,-3.42],[59,-2],
   [66,1.11],[70,1.83],[74,2.07,2],[78,1.9],[82,1.72],[86,1.9],[90,1.72,2],
   [98,-1.30],[103,-2.74],[107,-2.57],[111,-2.53,2],[115,-2.48],[119,-2.2],[124,-1.61],
  ]},
  {key:'double-exit',length:100,belt:[[9,32,2.30],[55,78,-1.98]],tunnel:[0,99],rows:[
   [5,1.9],[11,2.28],[16,2.44],[21,1.93],[28,-1.6],[32,-2.53,2],[36,-2.42],[40,-2.22],[44,-1.82],[48,-1.75],
   [55,-1.92],[60,-2.15],[65,-1.9],[73,1.26],[77,2.25,2],[81,2.40],[85,2.36,2],[90,2.66],[95,1.7],
  ]},
 ],
 22:[
  {key:'columns',length:75,columns:[[28,.32],[52,-1.72]],tunnel:[12,75],rows:[
   [5,0],[10,-1.85],[14,-2.3],[19,-2.5],[23,-1.73],
   [32,1.75,2],[36,2.33],[42,2.8],[47,2.05],[55,-.13],[58,-.75],[63,-2.91],[68,-3.44],[73,-2.65],
  ],emerge:[[29.8,.32,-1],[53.9,-1.72,1]]},
  {key:'blind-corners',length:76,columns:[[17,1.56],[45,-.42],[60,2.1]],tunnel:[0,73],rows:[
   [5,-4.88],[10,-2.7],[14,-1.3],[22,-.9],[28,2.59],[33,3.1,2],[39,2.5],
   [47,.95],[51,1.2],[56,-1.67],[63,.58],[67,-1.6],[72,-2.03],
  ],emerge:[[18.9,1.56,-1],[47,-.42,1],[62.15,2.1,-1]]},
  {key:'sightlines',length:124,columns:[[25,-1.42],[53,1.65],[85,-.75],[105,.8]],tunnel:[0,117],rows:[
   [4,2.06],[9,2.62,2],[14,3.48],[19,4.89],[24,3.76],
   [30,-.02],[34,-.28],[38,-.87],[42,-1.69,2],[46,-2.36],[50,-1.97],
   [57,.33],[61,1.76],[65,2.36,2],[70,2.61],[75,1.92],[81,1.24],
   [89,-2.34,2],[93,-2.52],[97,-1.56],[101,-1.73],[109,-.51],[113,1.52],[117,2.57],[122,2.96],
  ],emerge:[[26.85,-1.42,1],[54.8,1.65,-1],[86.8,-.75,-1],[106.8,.8,1]]},
  {key:'open-hall',length:65,rows:[
   [6,-3.65],[10,-4.45,2],[14,-4.7],[18,-4.35],[22,-3.95],[29,-1.6],
   [34,2.15],[38,3.1,2],[42,4.4],[46,5.08],[50,4.35],[54,3.05],[59,1.55],
  ],hall:true},
 ],
 23:[
  {key:'commuters',length:77,rows:[[5,0],[9,.5],[13,-.44],[18,-.8],[22,.24],[27,1.15],[68,2.48],[73,1.90]],
   runners:[[34,1.3,4.2],[39,1.63,4.8],[44,1.94,5.0],[51,2.38,5.3],[57,2.58,5.85],[61,2.73,6.4]]},
  {key:'weave',length:75,rows:[[4,1.66],[8,1.8],[12,2.06],[16,2.30],[20,2.16],[52,-1.84],[56,-1.70],[60,-1.42],[64,-.90],[69,-.62]],
   runners:[[29,2.04,6.8,-1.3],[34,1.64,7,-2.6],[39,.4,7.6,-2.15],[43,-.88,7.9,-1.58],[47,-1.65,7.6,1.1]]},
  {key:'overtake',length:117,rows:[
   [4,-.62],[8,-.82],[12,-.64],[16,-.44,2],[20,-.42],[23,-.20],[27,-.10],
   [52,.22],[56,.41],[60,.50,2],[64,.71],[68,.86],[72,1.06],[76,1.12],[80,1.15],
   [97,-1.03],[100,-1.23],[103,-1.63,2],[106,-1.76],[109,-1.68],[112,-1.38],
  ],runners:[[30,.02,6.4],[33,.10,6.55],[36,.35,6.70],[39,.38,6.84],[42,.51,6.93],
   [83,.96,7.2,-1.56],[86,.40,7.35,-1.52],[89,-.21,7.55,-1.3],[93,-.73,7.75,-.65]]},
  {key:'last-train',length:108,belt:[[6,47,1.30],[60,82,-2.12]],rows:[
   [3,-.64],[7,1.02],[11,1.42],[15,1.25],[19,1.35],[28,-1.86],[32,-2.58],[36,-2.36],[40,-2.05],[44,-1.86],
   [53,-2.11],[57,-2.19],[61,-2.2],[65,-2.12],[69,-2.36],[91,-1.16],[94,-.75],[98,-.28],[102,.2],
  ],runners:[[17,1.13,12.6,0,8.8],[19,1.43,12.9,.08,11.8],[22,1.5,13.1,.16,13.8],
   [68,-2.36,12.7,0,8.6],[71,-2.05,12.8,.10,11.3],[74,-2.18,13.0,-.12,13.5]],lastTrain:true},
 ],
 24:[
  {key:'spring-entry',length:92,springs:[[33,0]],cases:[[39,0,1.72],[46,.42,1.05]],rows:[
   [5,0],[9,.46],[13,.38,2],[17,-.46],[21,-.28],[25,.12],[29,.1],
   [41,.65],[44,-.73],[48.9,.05,2],[50,-1.18,2],[51.2,1.02,2],[55,.6],[59,1.42],[63,2.46],[67,2.77,2],[72,2.37],[77,1.36],[82,.82],[87,1.08],
  ]},
  {key:'spring-cross',length:98,springs:[[29,2.52]],cases:[[36,1.25,1.40],[41,-.24,1.04]],rows:[
   [4,1.31],[8,1.74,2],[13,2.18],[17,2.38],[21,2.48],[25,2.49],
   [35,1.21],[39,-.8],[43,-2.08],[45.2,-2.28,2],[46.1,-2.70,2],[47.2,-1.86,2],
   [52,-2.38],[57,-2.05],[62,-1.72],[67,-1.25,2],[71,-.68],[76,.52],[82,2.73],[87,3.52,2],[93,2.9],
  ]},
  {key:'spring-escape',length:109,springs:[[32,-1.88]],cases:[[38,-1.63,1.60],[45.2,-1.16,1.28]],rows:[
   [5,2.65],[9,2.02],[13,1.42],[17,.52,2],[21,-.48],[25,-1.61],[28,-1.87],
   [39,-.8],[43,-.6],[47.6,-.86,2],[49,-1.56,2],[50.2,.08,2],[54,-.83],[58,-.28],
   [62,.31,2],[67,.83],[71,1.29],[75,1.57,2],[80,1.46],[84,1.37,2],[88,1.02],[92,.64,2],[96,.15],[100,-.30,2],[105,-.21],
  ]},
 ],

};

const zAt=d=>TUNING.startZ-d;
const variation=(random,amount)=>(random()-.5)*2*amount;
const onCourse=(value,min,max)=>Math.min(max,Math.max(min,value));
const point=(id,d,x)=>({id,d,x,z:zAt(d)});

export function transferCourse(level,seed,fragment=null){
 const route=ROUTES[level];
 const selected=fragment?route.filter(piece=>piece.key===fragment):route;
 if(!selected.length)return transferCourse(level,seed);
 const pace=TRANSFER_CHAPTER[level].pace;
 const layout={id:'transfer-'+level,seed,number:(seed%3)+1,targets:[],obstacles:[],courseObstacles:[],
  belts:[],tunnels:[],jets:[],dashes:[],lifts:[],palms:[],halls:[],fragments:[],length:0,jump:level===24,pace};
 const routeSide=rng(seed^Math.imul(level,0x4f1bbcdc))()<.5?-1:1;
 for(const piece of selected){
  const index=route.indexOf(piece),base=layout.length,tag='l'+level+'-'+piece.key;
  const random=rng(seed^Math.imul(level*7+index,0x9e3779b9));
  const sign=piece.lastTrain||level>=23?routeSide:routeSide*(random()<.31?-1:1);
  const shift=variation(random,.16);
  const lane=x=>(x+shift)*sign;
  const add=(d,x,options={})=>{
   const at=base+d;
   layout.targets.push({...point(tag+'-'+layout.targets.length,at,x),
    section:piece.key,type:'normal',pose:Math.floor(random()*3),phase:random()*6.28,
    fall:Math.floor(random()*3),...options});
  };
  layout.fragments.push({key:piece.key,from:base,to:base+piece.length});
  for(const [offset,x,count=1] of piece.rows){
   const d=offset+variation(random,.31),center=lane(x)+variation(random,.20);
   if(count===2){
    const pairOffset=.53+random()*.22;
    if(random()<.5){add(d,center-pairOffset);add(d+.24,center+pairOffset);}
    else{add(d,center+pairOffset);add(d+.24,center-pairOffset);}
   }else add(d,center);
  }
  for(const [i,[from,to,x]] of (piece.belt??[]).entries()){
   const delay=variation(random,.76),end=variation(random,1.25);
   layout.belts.push({id:tag+'-belt-'+i,from:base+from+delay,to:base+to+end,x:lane(x),half:1.13,speed:pace.belt-(piece.tunnel?pace.tunnel:pace.base)});
  }
  if(piece.tunnel){
   const [from,to]=piece.tunnel;
   layout.tunnels.push({id:tag+'-walkway',from:base+from,to:base+to,exit:level===22?'换乘大厅':undefined});
  }
  for(const [i,[offset,x]] of (piece.columns??[]).entries()){
   layout.courseObstacles.push({...point(tag+'-column-'+i,base+offset,lane(x)),
    kind:'column',halfX:.65,halfZ:.70,corner:.10,height:4.0});
  }
  for(const [i,[offset,x]] of (piece.springs??[]).entries()){
   const laneX=x===0?0:lane(x);
   layout.courseObstacles.push(springBox(tag+'-spring-'+i,base+offset,laneX,TUNING.startZ));
  }
  for(const [i,[offset,x,halfX]] of (piece.cases??[]).entries()){
   layout.courseObstacles.push({...point(tag+'-case-'+i,base+offset,lane(x)),kind:'case',
    halfX,halfZ:.48,corner:.12,height:.40});
  }
  for(const [offset,x,direction] of piece.emerge??[]){
   const at=(base+offset)/(pace.tunnel??pace.base),side=sign*direction;
   add(offset,lane(x)+side*.74,{walk:{kind:'linear',dx:side*(1.75+random()*.64),dz:0,
    start:at-.70-variation(random,.18),end:at+.30}});
  }
  for(const [meet,x,speed,turn=0,gap=0] of piece.runners??[]){
   const fast=gap>0;
   const speedNow=speed+(fast?3.3:0)+variation(random,.24);
   const at=base+meet+variation(random,.36);
   const lead=fast?0:1.75+random()*.72;
   const firstPack=meet<40;
   const release=fast?base+(firstPack?6:60):null;
   const start=fast?null:Math.max(.25,at/pace.base-lead);
   const d=fast?release+gap*(firstPack?.68:.50):Math.max(base+1,at-speedNow*lead);
   const until=base+piece.length-(piece.lastTrain?2:2.4);
   add(d-base,lane(x)+variation(random,.17),{commuter:true,fast,walk:{
    kind:'runner',start,release,speed:speedNow,turn:turn*sign,exit:until,gateOffset:fast?sign*.50:0,
   }});
  }
  if(piece.hall)layout.halls.push({id:tag,from:base,to:base+piece.length});
  layout.length+=piece.length;
 }
 const tunnels=[];
 for(const tunnel of layout.tunnels){
  const previous=tunnels.at(-1);
  if(previous?.to===tunnel.from){previous.to=tunnel.to;previous.exit=tunnel.exit;}
  else tunnels.push(tunnel);
 }
 layout.tunnels=tunnels;
 layout.targets.sort((a,b)=>a.d-b.d);
 layout.finish=Math.max(layout.targets.at(-1).d+1,layout.length-3);
 if(level>=22&&!fragment){
  const windows=level===22?[[75,92],[163,190],[244,270]]:
   level===23?[[111,131],[208,233],[311,339]]:[[199,221],[243,271]];
  layout.pursuit={pressure:1.16,chasePace:pace.base,visibleCatch:true,waterX:100,waterDistance:-90,stopDistance:layout.finish-12,waves:level===24?[{key:'spring-chase',from:190,to:219,max:3,cap:3}]:[],
   attackWindows:windows.map(([from,to])=>({from,to,attack:'pounce'}))};
 }
 return layout;
}

export function commuterPosition(target,time){
 const {walk}=target,origin=target.baseZ??target.z;
 const start=walk.release==null?walk.start:target.releasedAt??Infinity;
 const age=Math.max(0,time-start);
 const travel=Math.min(age*walk.speed,origin-zAt(walk.exit)+3.9);
 const phase=(age-.42)/1.23;
 const t=onCourse(phase,0,1);
 const switchLane=t*t*(3-2*t)*walk.turn;
 const merge=onCourse((age*walk.speed-(origin-zAt(walk.exit))+7.5)/7.5,0,1)*walk.gateOffset;
 const heading=Math.atan2((phase>0&&phase<1?6*t*(1-t)*walk.turn/1.23:0),-walk.speed);
 return {x:(target.baseX??target.x)+switchLane+merge,z:origin-travel,heading,
  speed:age>0?walk.speed:0,travelled:travel,escaped:origin-travel<zAt(walk.exit)-3.8};
}

export function transferIssues(layout){
 const issues=[];
 const ids=new Set();
 for(const target of layout.targets){
  if(ids.has(target.id)||!Number.isFinite(target.d)||target.d<0||target.d>=layout.length)issues.push(target.id);
  ids.add(target.id);
  const endpoints=[target.x,target.x+(target.walk?.turn??target.walk?.dx??0)+(target.walk?.gateOffset??0)];
  if(endpoints.some(x=>Math.abs(x)>5.65))issues.push(target.id+':lane');
 }
 for(const belt of layout.belts)if(belt.to-belt.from<12||Math.abs(belt.x)+belt.half>5.65)issues.push(belt.id);
 for(const column of layout.courseObstacles){
  if(layout.targets.some(t=>Math.abs(t.x-column.x)<column.halfX&&Math.abs(t.d-column.d)<column.halfZ))issues.push(column.id+':overlap');
 }
 return issues;
}
