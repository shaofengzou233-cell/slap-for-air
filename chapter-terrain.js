import {T,box,mergeColored} from './world.js?v=18.0.0';
import {TUNING} from './pace-config.js?v=17.0.0';
import {bridgeLimit,rampHeight,rampGrade} from './chapter.js?v=17.0.0';
import {floorTop} from './cover-fit.js?v=17.0.0';

const steel='#547480',rail='#4a6772',deckColor='#aabec2';
const zAt=d=>TUNING.startZ-d;

function bridgeMesh(ramp) {
 const deck=new T.Group(), first=ramp.start-10, end=ramp.start+ramp.up+ramp.deck+ramp.down, last=end+9;
 const surface=new T.Group(), structure=new T.Group(), rails=new T.Group();
 const yAt=d=>floorTop+.008+rampHeight(ramp,d);
 const edge=d=>ramp.split?2.60:bridgeLimit(ramp,d)+.34;
 const geometry=(rows,color)=>{
  const positions=[], indices=[];
  for(const [i,verts] of rows.entries()){
   positions.push(...verts.flat());
   if(i){
    const b=4*i,a=b-4;
    for(const [l,r] of [[0,1],[1,2],[2,3],[3,0]])indices.push(a+l,b+r,a+r,a+l,b+l,b+r);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshLambertMaterial({color,side:T.DoubleSide}));
 };
 const steps=Math.ceil((last-first)/.65);
 const distances=Array.from({length:steps+1},(_,i)=>first+(last-first)*i/steps);
 surface.add(geometry(distances.map(d=>{
  const x=edge(d),y=yAt(d),bottom=y-Math.max(.035,Math.min(.55,rampHeight(ramp,d)));
  return [[-x,y,zAt(d)],[x,y,zAt(d)],[x,bottom,zAt(d)],[-x,bottom,zAt(d)]];
 }),deckColor));
 for(let d=ramp.start+5;d<end-3;d+=5.6){
  const h=rampHeight(ramp,d);
  for(const side of [-1,1])box(structure,side*(edge(d)-.4),h/2,zAt(d),.42,h,.53,steel);
  box(structure,0,Math.max(.15,h-.47),zAt(d),2*edge(d)-.19,.32,.41,steel);
 }
 const climbEnd=ramp.start+ramp.up,descendStart=climbEnd+ramp.deck;
 for(const [from,to] of [[ramp.start,climbEnd],[descendStart,end]]){
  for(let d=from+.65;d<to;d+=.69){
   const tread=box(rails,0,yAt(d)+.018,zAt(d),2*edge(d)-.14,.023,.070,'#788e96');
   tread.rotation.x=Math.atan(rampGrade(ramp,d));
  }
 }
 for(const side of [-1,1]){
  for(let d=first;d<last;d+=2.16)box(rails,side*edge(d),yAt(d)+.49,zAt(d),.10,.98,.10,rail);
  for(const h of [.27,.92]){
   const points=distances.map(d=>new T.Vector3(side*edge(d),yAt(d)+h,zAt(d)));
   const curve=new T.CatmullRomCurve3(points);
   rails.add(new T.Mesh(new T.TubeGeometry(curve,steps*2,.046,5,false),new T.MeshLambertMaterial({color:rail})));
  }
 }
 mergeColored(structure);
 mergeColored(rails);
 deck.add(surface,structure,rails);
 return deck;
}

function dashMarkers(dashes){
 const group=new T.Group();
 for(const {from,x,width} of dashes)for(let i=0;i<5;i++){
  const d=from-2.25+i*.63;
  const span=width*.48;
  for(const side of [-1,1]){
   const arrow=box(group,x+side*span*.53,floorTop+.011,zAt(d),.16,.018,span*1.46,'#4de1cf');
   arrow.rotation.y=side*.77;
  }
 }
 mergeColored(group);
 return group;
}

export function setChapterTerrain(world,ramp,dashes=[]){
 world.chapterDecks??=new Map();
 if(world.chapterDeck)world.chapterDeck.visible=false;
 if(ramp&&!world.chapterDecks.has(ramp)){
  world.chapterDeck=bridgeMesh(ramp);
  if(ramp.split)world.chapterDeck.position.x=-3.14;
  world.sign(world.chapterDeck,'上行廊桥','↑   通过两端出入口',2.85,.61,0,3.2,zAt(ramp.start-2),'#305965','#efffff',125);
  world.scene.add(world.chapterDeck);
  world.chapterDecks.set(ramp,world.chapterDeck);
 }
 world.chapterDeck=world.chapterDecks.get(ramp)??null;
 if(world.chapterDeck)world.chapterDeck.visible=true;
 world.bridgeOcclusion=ramp?[zAt(ramp.start+ramp.up+ramp.deck+ramp.down+3),zAt(ramp.start-3)]:null;
 world.groundHeight=ramp?(z,x=0)=>(ramp.split?Math.abs(x+3.14)<=2.65:Math.abs(x)<=bridgeLimit(ramp,TUNING.startZ-z)+.34)?
  rampHeight(ramp,TUNING.startZ-z):0:null;
 world.groundGrade=ramp?(z,x=0)=>(ramp.split?Math.abs(x+3.14)<=2.65:Math.abs(x)<=bridgeLimit(ramp,TUNING.startZ-z)+.34)?
  rampGrade(ramp,TUNING.startZ-z):0:null;
 world.bridgeLimit=ramp&&!ramp.split?z=>bridgeLimit(ramp,TUNING.startZ-z):null;
 const dashKey=JSON.stringify(dashes);
 if(world.dashKey===dashKey)return;
 world.dashKey=dashKey;
 world.dashMarkers?.removeFromParent();
 world.dashMarkers?.traverse(node=>{if(node.isMesh)node.geometry.dispose();});
 world.dashMarkers=dashes.length?dashMarkers(dashes):null;
 if(world.dashMarkers)world.scene.add(world.dashMarkers);
}
