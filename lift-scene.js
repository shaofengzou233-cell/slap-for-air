import {T,box,mergeColored} from './world.js?v=16.2.0';
import {makeHand} from './actors.js?v=16.2.0';

export function setChapterProps(world,lifts=[],palms=[]){
 for(const root of world.chapterProps??[]){
  root.removeFromParent();
  root.traverse(node=>{
   if(!node.isMesh)return;
   if(node.userData.chapterOwned||node.material.map)node.geometry.dispose();
   if(node.material.map){node.material.map.dispose();node.material.dispose();}
   if(node.userData.chapterMaterial)node.material.dispose();
  });
 }
 world.chapterProps=[];
 world.lifts=lifts.map(item=>{
  const root=new T.Group(),frame=new T.Group();
  root.position.set(item.x,0,item.z);
  const {halfX:x,halfZ:z,opening}=item,width=opening/2;
  box(frame,0,.052,0,x*2,.080,z*2,'#849eaa');
  box(frame,0,.099,0,opening,.012,z*1.9,'#adc3c6');
  for(const side of [-1,1]){
   box(frame,side*(x-.057),.58,0,.115,1.16,z*2,'#52798a');
   box(frame,side*(x-.062),1.20,0,.13,.14,z*2,'#aec6ce');
   for(const end of [-1,1]){
    box(frame,side*(width+(x-width)/2),1.14,end*z,x-width,2.28,.19,'#82969c');
    box(frame,side*width,1.18,end*z,.12,2.36,.16,'#d0dbdf');
   }
  }
  for(const end of [-1,1])box(frame,0,2.30,end*z,x*2,.29,.23,'#9faeb5');
  for(const end of [-1,1]){
   box(frame,.99,.99,end*(z+.112),.19,.41,.085,'#283b4b');
   box(frame,.99,1.05,end*(z+.159),.079,.071,.018,'#ffc45f').rotation.z=.785;
   box(frame,.99,.91,end*(z+.159),.079,.071,.018,'#ffc45f').rotation.z=.785;
  }
  mergeColored(frame);frame.traverse(node=>{if(node.isMesh)node.userData.chapterOwned=true;});root.add(frame);
  for(const end of [-1,1]){
   const sign=world.sign(root,'','',1.60,.39,0,2.60,end*z+.10,'#17283a','#fff',113);
   sign.rotation.x=-.58;
   const canvas=sign.material.map.image,ctx=canvas.getContext('2d');
   ctx.strokeStyle='#f6f9f7';ctx.lineWidth=11;ctx.strokeRect(38,35,158,114);
   ctx.fillStyle='#f6f9f7';
   for(const x of [90,146]){
    ctx.beginPath();ctx.arc(x,63,10,0,Math.PI*2);ctx.fill();
    ctx.fillRect(x-11,78,22,33);ctx.fillRect(x-8,104,6,29);ctx.fillRect(x+3,104,6,29);
   }
   ctx.fillStyle='#ffbd55';ctx.font='800 100px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText('▲ 1F',465,canvas.height/2+5);
   sign.material.map.needsUpdate=true;
  }
  const entry=[],exit=[];
  for(const [door,end] of [[entry,1],[exit,-1]]){
   for(const side of [-1,1]){
    const leaf=new T.Group();
    box(leaf,0,0,0,opening*.49,2.06,.112,end===1?'#b5c2c8':'#abb9c0');
    box(leaf,-side*.025,-.52,.063,.073,.77,.025,'#d1dee3');
    mergeColored(leaf);leaf.traverse(node=>{if(node.isMesh)node.userData.chapterOwned=true;});root.add(leaf);
    leaf.position.set(side*opening*.25,1.14,end*z);
    door.push(leaf);
   }
  }
  world.scene.add(root);world.chapterProps.push(root);
  return {item,root,entry,exit};
 });
 world.freePalms=palms.map(item=>{
  const root=new T.Group(),hover=new T.Group(),token=makeHand('hero','#ffd06a','free-palm');
  root.position.set(item.x,.06,item.z);
  token.rotation.z=Math.PI;
  token.scale.setScalar(2.48);
  hover.add(token);root.add(hover);
  const halo=new T.Mesh(new T.TorusGeometry(.59,.035,8,32),new T.MeshBasicMaterial({color:'#ffe38b'}));
  halo.userData.chapterOwned=halo.userData.chapterMaterial=true;
  hover.add(halo);
  const ring=new T.Mesh(new T.RingGeometry(.43,.49,28),new T.MeshBasicMaterial({color:'#af7634',side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  ring.userData.chapterOwned=ring.userData.chapterMaterial=true;
  root.add(ring);
  const pair=[0,1].map(()=>{
   const hand=token.clone();root.add(hand);hand.visible=false;return hand;
  });
  world.scene.add(root);world.chapterProps.push(root);
  return {item,root,hover,token,pair,ring};
 });

}

export function drawChapterProps(world,active,used,spent,time,z,fx,clock){
 for(const scene of world.lifts??[]){
  const {root,item,entry,exit}=scene;
  root.visible=z-item.z<54&&z-item.z>-14;
  if(!root.visible)continue;
  const here=active?.item===item;
  const open=here?active.open:used.has(item.id)?1:0;
  for(const [leaves,amount] of [[entry,here?1-active.shut:used.has(item.id)?0:1],[exit,open]]){
   leaves.forEach((leaf,i)=>{
    const side=i===0?-1:1;
    leaf.visible=amount<.97;
    leaf.position.x=side*(item.opening*.25+amount*item.opening*.49);
   });
  }
 }
 for(const {item,root,hover,token,pair,ring} of world.freePalms??[]){
  const age=fx?.id===item.id?clock-fx.at:Infinity;
  const flying=age<.26;
  const idle=!spent.has(item.id)&&z-item.z<44&&z-item.z>-12;
  root.visible=idle||flying;
  hover.visible=ring.visible=idle;
  if(idle){
   hover.position.y=.97+.14*Math.sin(time*5);
   hover.rotation.y=time*3.4;
   token.position.y=-.49;
  }
  const glow=1-Math.min(1,age/.26);
  pair.forEach((hand,i)=>{
   hand.visible=flying;
   if(!flying)return;
   const goal=world.hero.palmPosition(i===0?-1:1).sub(root.position);
   hand.position.set(0,1.10,0).lerp(goal,1-glow*glow);
   hand.rotation.y=time*5;
   hand.scale.setScalar(.35+1.9*glow);
  });
 }
}
