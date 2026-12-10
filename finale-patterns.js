// Independent randomness keeps existing approach sections and their actor poses reproducible.
export function segmentedFinale(seed,level,startZ,extended=false){
 let value=(seed^Math.imul(level,0x9e3779b1))>>>0;
 const random=()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296);
 const pick=list=>list[Math.floor(random()*list.length)];
 const between=(low,high)=>low+(high-low)*random();
 const shuffled=list=>[...list].sort((a,b)=>a.order-b.order);
 const four=random()<.45&&level!==4;
 const sizes=extended?(four?[7,8,8,8]:[10,11,11]):level===1?(four?[2,3,3,4]:[3,4,5]):(four?[3,3,4,4]:[4,5,5]);
 const lanes=shuffled([-3.08,-.88,1.12,3.04].map(x=>({x,order:random()})));
 const counts=shuffled(sizes.map(n=>({n,order:random()}))).map(o=>o.n);
 const styles=shuffled(['paired','diagonal','staggered','shifting'].map(style=>({style,order:random()})));
 let depth=(level===1?276.6:276.05)+between(-.23,.23);
 const targets=[];
 for(const [group,count] of counts.entries()){
  const style=styles[group].style;
  const lane=lanes[group].x+between(-.19,.19);
  const turn=pick([-1,1])*between(.17,.34);
  const lateSide=pick([-1,1]);
  let last=depth;
  for(let i=0;i<count;i++){
   const shift=style==='diagonal'?(i-(count-1)/2)*turn:
    style==='shifting'?(i%2-.5)*turn*1.8:0;
   const center=lane+shift;
   for(const row of [-1,1]){
    const lag=style==='staggered'?(row===lateSide?between(.19,.43):0):
     style==='shifting'&&i===count-1&&row===lateSide?between(.31,.49):
     i%3===1&&row===lateSide?between(.09,.20):0;
    const d=depth+lag;
    targets.push({id:'burst-'+level+'-'+group+'-'+i+'-'+row,d,z:startZ-d,
     x:center+row*between(.72,.80),corridorX:center,row,rank:'burst-'+group+'-'+i,
     finale:true,group,section:'burst-'+group,style,hard:false,motion:0,type:'normal',
     pose:Math.floor(random()*3),fall:Math.floor(random()*3),phase:random()*3});
    last=Math.max(last,d);
   }
   if(i<count-1)depth+=extended?between(2.54,2.95):level===1?between(2.84,3.43):between(2.42,2.93);
  }
  depth=last+(level===1?between(6.65,9.2):between(7.55,10.20));
 }
 return targets.sort((a,b)=>a.d-b.d);
}
