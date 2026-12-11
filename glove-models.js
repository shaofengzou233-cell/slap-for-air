import * as T from './vendor/three.r170.min.js';
import {gloveShell} from './glove-shell.js?v=17.1.0';
import {makeRefinedGlove} from './refined-gloves.js?v=17.1.0';

const models=new Map(), palette=new Map();
const color=hex=>{
 if(!palette.has(hex))palette.set(hex,new T.Color(hex));
 return palette.get(hex);
};
const five=[[-.095,-.268,-.141,-.374,.026],[-.037,-.285,-.049,-.425,.027],
 [.030,-.285,.050,-.405,.027],[.085,-.261,.137,-.350,.024],[-.09,-.156,-.177,-.226,.034]];
const nailColors=['#ff649e','#ffd158','#74e3ac','#65acf4','#ab72eb'];
const dots=[[0,-.174,.023],[-.065,-.20,.012],[.063,-.253,.013],[-.041,-.357,.011],[.039,-.323,.011],[.10,-.311,.008],[-.151,-.222,.012]];
const profiles={
 cleaning:['#ffd448','#30af8d',.115,.43],medical:['#bc8de7','#d8aff1',.092,.56],
 garden:['#eecf93','#789936',.082,.85],nails:['#f08db7','#e477a5',.057,.44],
 goalie:['#e6e2d8','#aadd26',.061,.72],racing:['#263344','#ff9435',.056,.69],
 ski:['#73b8ee','#315a9b',.083,.82],robot:['#ec7932','#c6c6bd',.076,.38],
 space:['#ece8dd','#3989d4',.086,.57],jelly:['#a6e648','#b8ed54',.063,.19],
 pixel:['#883dc7','#5f28ad',.062,.62],galaxy:['#393187','#984fc4',.069,.28],
 champion:['#edac2e','#fff1bd',.069,.32],
};
const paws={tiger:['#f18627','#ffe5b9','#eb8290'],cat:['#f2b3cd','#fff2e7','#de668e'],
 bear:['#975533','#7e482b','#eeb36b'],dragon:['#9850bd','#7742a4','#e0ffe4']};
const sphere=new T.SphereGeometry(1,15,11);
const materials=new Map();
function solid(hex,roughness=.57){
 const key=hex+roughness;
 if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color:hex,roughness}));
 return materials.get(key);
}
const ellipse=(x,y,cx,cy,rx,ry)=>((x-cx)/rx)**2+((y-cy)/ry)**2<1;
function star(x,y,cx,cy,r){
 const u=x-cx,v=y-cy;
 return Math.hypot(u,v)<r*(.66+.27*Math.cos(5*Math.atan2(u,v)));
}
function build(id){
 const shell=[],extras=new T.Group();
 const add=(x,y,z,a,b,c,hex,angle=0)=>{
  const shape=new T.Object3D();
  shape.position.set(x,y,z);shape.scale.set(a,b,c);shape.rotation.z=angle;
  shape.material={color:color(hex)};shell.push(shape);return shape;
 };
 const detail=(x,y,z,a,b,c,hex)=>{
  const m=new T.Mesh(sphere,solid(hex));m.position.set(x,y,z);m.scale.set(a,b,c);extras.add(m);
 };
 const finger=(data,hex,fat=1)=>{
  const [x,y,tx,ty,r]=data;
  const dx=tx-x,dy=ty-y;
  const segment=add((x+tx)/2,(y+ty)/2,0,r*fat,Math.hypot(dx,dy)/2+r*.70,r*fat*.94,hex,Math.atan2(dx,-dy));
  segment.userData.roundTip=true;
  segment.userData.block=id==='pixel';
 };
 const cuff=(hex,length=.060,width=.089)=>add(0,length*.35,0,width,length,.059,hex);
 const bridge=(hex,width=.082)=>add(0,-.051,0,width,.079,.047,hex);
 let tint=id.endsWith('nails')?'#f08db7':'#ffd448',roughness=.57,paint=(key,x,y,z,base)=>base;
 if(profiles[id]){
  const [main,band,arm,finish]=profiles[id];
  tint=main;roughness=finish;
  const fat=['goalie','ski','robot','space','champion'].includes(id)?1.20:1;
  add(0,-.149,0,.107*fat,.143,.057*fat,main).userData.block=id==='pixel';
  bridge(main,.073);
  cuff(main,arm,.078);
  const bandY=arm*1.17;
  add(0,bandY,0,.091,.019,.065,main);
  for(const p of five)finger(p,main,fat);
  paint=(key,x,y,z,base)=>{
   if(y>arm*.79)return color(band);
   if(id==='nails'&&z>.009){
    for(const [i,[fx,fy,tx,ty]] of five.entries()){
     const angle=Math.atan2(tx-fx,fy-ty),dx=x-tx,dy=y-ty;
     if(ellipse(Math.cos(angle)*dx+Math.sin(angle)*dy,-Math.sin(angle)*dx+Math.cos(angle)*dy,0,.007,.021,.037))return color(nailColors[i]);
    }
    if(star(x,y,0,-.182,.055))return color('#ffe289');
    if(y>.005&&y<.031&&Math.cos(x*146)>.12)return color('#fff3d7');
   }
   if(id==='cleaning'&&z>.016&&y<-.065&&y>-.265&&Math.cos(x*215)*Math.cos(y*215)>.81)return color('#f5b926');
   if(id==='garden'){
    if(z<0)return color('#668b3a');
    if(y<-.271||ellipse(x,y,-.026,-.161,.037,.017)||ellipse(x,y,.024,-.139,.039,.018))return color('#618534');
   }
   if(id==='goalie'&&z>0)return color(y<-.075?'#aada36':'#2c3338');
   if(id==='racing'){
    if(Math.abs(x)>.079||y>-.07&&y<-.043)return color('#ee8a31');
    if(z>0&&x<.040&&x>-.073&&y>-.225&&y<-.155&&(Math.floor(x*57)+Math.floor(y*57))%2===0)return color('#fff3e3');
   }
   if(id==='ski'&&z>0){
    const u=x+.013,v=y+.17;
    if(Math.hypot(u,v)<.067&&Math.abs(Math.sin(Math.atan2(u,v)*3))<.17)return color('#e6f7ff');
    if(y<-.218&&Math.cos(y*90)>.85)return color('#a7d8f5');
   }
   if(id==='robot'||id==='space'){
    if(y<-.245&&Math.cos((y+Math.abs(x)*.30)*93)>.37)return color(id==='robot'?'#51595b':'#93939a');
    if(id==='robot'&&(y<-.245||z<0))return color('#dbdddb');
    if(id==='robot'&&z>0&&ellipse(x,y,0,-.16,.049,.049))return color('#71f3e5');
    if(id==='space'&&z>0&&star(x,y,0,-.165,.052))return color('#f1bc3d');
   }
   if(id==='pixel'&&((y<-.34)||(z>0&&ellipse(x,y,0,-.175,.086,.087)&&(Math.floor(x*50)+Math.floor(y*50))%2===0)))return color('#ffcf34');
   if(id==='galaxy'){
    if(z>0&&ellipse(x,y,.018,-.168,.051,.057)&&!ellipse(x,y,.042,-.183,.047,.06))return color('#fff082');
    if(Math.sin(x*362+y*218)*Math.sin(y*290-x*190)>.91)return color('#e9d9ff');
   }
   if(id==='champion'&&z>0&&y>-.211&&y<-.126&&Math.abs(x)<.068&&y>-.195-.04*Math.cos(x*100))return color('#b6761f');
   return base;
  };
 }else if(paws[id]){
  const [body,band,pad]=paws[id];
  add(0,-.164,0,.152,.126,.070,body);bridge(body,.088);cuff(band,.058,.110);
  for(const [x,y] of [[-.108,-.26],[-.042,-.318],[.042,-.316],[.112,-.258]]){
   add(x,y,0,.055,.076,.057,body);
   if(id==='dragon'||id==='tiger')add(x*1.12,y-.057,.012,.026,.049,.030,'#ffefc7',x*2);
   if(id!=='dragon')detail(x,y,.047,.035,.039,.019,pad);
  }
  if(id==='dragon'){
   for(const [x,y] of [[-.055,-.219],[.049,-.219],[0,-.174],[-.043,-.135],[.044,-.135]])detail(x,y,.061,.052,.046,.014,'#9fdfae');
  }else detail(0,-.169,.062,.083,.064,.021,pad);
  if(id==='tiger')paint=(key,x,y,z,base)=>y<-.08&&Math.sin((y+Math.abs(x)*.40)*95)>.56&&Math.abs(x)>.046?color('#48251b'):base;
 }else if(id==='crab'){
  add(0,-.125,0,.132,.124,.080,'#ee6352');bridge('#ee6352',.097);cuff('#ffd259',.052,.109);
  add(-.094,-.239,0,.072,.142,.068,'#f26654',.20);
  add(.095,-.206,0,.060,.117,.066,'#f67b60',-.42);
 }else if(id==='frog'){
  add(0,-.120,0,.095,.129,.059,'#9fd43c');bridge('#9fd43c');cuff('#a4d747',.060,.107);
  for(const [x,y] of [[-.135,-.244],[0,-.327],[.135,-.244]]){
   finger([x*.3,-.127,x,y,.037],'#9acf39',1.37);
   add(x,y,0,.052,.052,.052,'#a9d340');
   detail(x*.55,y+.08,.047,.021,.021,.008,'#f3d654');
  }
 }else if(id==='baseball'){
  add(0,-.171,-.027,.158,.151,.046,'#a85632');bridge('#a85632',.089);cuff('#b76a3b',.057,.098);
  paint=(key,x,y,z,base)=>z>.009&&ellipse(x,y,.008,-.17,.081,.092)?color('#753d26'):base;
  for(const [x,y] of [[-.097,-.235],[-.051,-.290],[.011,-.310],[.090,-.274],[.129,-.198]]){
   add(x,y,0,.048,.087,.044,'#a45532',x*3);
  }
  for(let i=0;i<14;i++){
   const a=i*Math.PI/7;
   detail(.134*Math.cos(a),-.168+.152*Math.sin(a),.031,.017,.015,.017,'#f1b968');
  }
  for(let i=0;i<3;i++){
   detail(.061+i*.019,-.218-i*.023,.050,.047,.010,.014,'#e9a86a');
   detail(.068+i*.026,-.247,.049,.012,.046,.012,'#c68449');
  }
 }else{
  const mitten={oven:['#f49868','#fce0aa',.154,.187],boxing:['#e84344','#fff2e5',.165,.156],
   foam:['#62aeed','#367cbc',.151,.163],knit:['#edd6ad','#c44249',.132,.178]}[id];
  if(!mitten)return null;
  const [body,band,w,h]=mitten;
  add(.023,-.207,0,w,h,id==='boxing'?.100:.072,body);
  add(-.111,-.157,.008,.060,.091,.051,body,-.54);
  bridge(body,.091);cuff(body,.063,.092);
  paint=(key,x,y,z,base)=>{
   if(y>-.040)return color(band);
   if(id==='oven'&&y<-.076)return color((Math.floor((x+y)*21)+Math.floor((x-y)*21))%2===0?'#ffb479':'#f9d09e');
   if(id==='boxing'&&z>0&&y<-.125&&y>-.281&&Math.abs(x+(y+.21)*.67-(y<-.208?.025:-.010))<.024)return color('#fff5e7');
   if(id==='knit'&&Math.cos(x*116+Math.sin(y*74)*1.4)>.62)return color('#f7e5c6');
   return base;
  };
  if(id==='foam'){
   for(const sign of [-1,1])for(const x of [-.075,-.02,.04,.10])for(const y of [-.28,-.218,-.155]){
    const part=add(x,y,sign*.054,.022,.030,.027,'#7ebfee',x*2);
    part.userData.roundTip=true;
   }
  }
  if(id==='foam')for(const [x,y,z,r] of [[-.09,-.30,.062,.026],[.09,-.33,.065,.03],[.01,-.21,.075,.034],[.095,-.18,.065,.033],[-.084,-.139,.067,.034],[.002,-.344,.077,.039]])detail(x,y,z,r,r,r*.63,'#d6f1ff');
  if(id==='knit')detail(-.11,-.001,.024,.038,.041,.034,'#e9d1a2');
 }
 const geometry=gloveShell('collection-'+id,shell,{blend:profiles[id]?.014:.022,paint});
 const jelly=id==='jelly';
 const material=new T.MeshPhysicalMaterial({vertexColors:true,color:'#ffffff',roughness,
  clearcoat:roughness<.45?.68:.17,clearcoatRoughness:.21,metalness:id==='champion'?.28:0,
  transparent:jelly,opacity:jelly?.66:1,depthWrite:!jelly});
 const root=new T.Group();
 if(jelly){
  for(const [x,y,r] of dots)detail(x,y,0,r,r,r,'#cffa9b');
  extras.renderOrder=0;
 }
 root.add(extras);
 const skin=new T.Mesh(geometry,material);
 skin.renderOrder=jelly?2:0;
 root.add(skin);
 return root;
}

export function makeCollectionGlove(id){
 if(!models.has(id))models.set(id,makeRefinedGlove(id)??build(id));
 return models.get(id)?.clone(true)??null;
}
