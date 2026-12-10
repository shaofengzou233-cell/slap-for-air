import {T,box,mergeColored} from './world.js?v=16.0.0';

export function setChapterProps(world,lifts=[],palms=[]){
 for(const root of world.chapterProps??[]){
  root.removeFromParent();
  root.traverse(node=>{
   if(!node.isMesh)return;
   if(node.geometry.attributes.color||node.material.map)node.geometry.dispose();
   if(node.material.map){node.material.map.dispose();node.material.dispose();}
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
    box(frame,side*(width+(x-width)/2),1.14,end*z,x-width,2.28,.19,'#6c8d9e');
    box(frame,side*width,1.18,end*z,.12,2.36,.16,'#b9cbd0');
   }
  }
  for(const end of [-1,1])box(frame,0,2.30,end*z,x*2,.29,.23,'#426f84');
  mergeColored(frame);root.add(frame);
  world.sign(root,'↕','电梯',1.12,.34,0,2.31,z+.122,'#244d6a','#f4f6ec',113);
  const entry=[],exit=[];
  for(const [door,end] of [[entry,1],[exit,-1]]){
   for(const side of [-1,1]){
    const leaf=new T.Group();
    box(leaf,0,0,0,opening*.49,2.06,.112,end===1?'#8cb1bf':'#a2b6bf');
    box(leaf,-side*.025,-.52,.063,.073,.77,.025,'#d1dee3');
    mergeColored(leaf);root.add(leaf);
    leaf.position.set(side*opening*.25,1.14,end*z);
    door.push(leaf);
   }
  }
  world.scene.add(root);world.chapterProps.push(root);
  return {item,root,entry,exit};
 });
 world.freePalms=palms.map(item=>{
  const root=new T.Group(),token=new T.Group();
  root.position.set(item.x,.06,item.z);
  box(root,0,0,0,1.49,.038,1.49,'#1a8d86');
  box(token,0,.38,0,.55,.36,.21,'#ffba4f');
  for(let i=0;i<4;i++)box(token,(i-1.5)*.143,.65+(i%2)*.06,0,.11,.35,.19,'#ffd374');
  box(token,-.34,.44,.015,.21,.11,.19,'#ffbe62').rotation.z=.65;
  mergeColored(token);root.add(token);
  world.scene.add(root);world.chapterProps.push(root);
  return {item,root,token};
 });
}

export function drawChapterProps(world,active,used,spent,time,z){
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
 for(const {item,root,token} of world.freePalms??[]){
  root.visible=!spent.has(item.id)&&z-item.z<44&&z-item.z>-12;
  if(root.visible){
   token.position.y=.055*Math.sin(time*7);
   token.rotation.y=.31*Math.sin(time*3.6);
  }
 }
}
