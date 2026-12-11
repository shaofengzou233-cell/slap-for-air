import * as T from './vendor/three.r170.min.js';
import {gloveShell} from './glove-shell.js?v=17.1.0';

const styles={
 cleaning:{color:'#f9bf21',rim:'#23a886',depth:.050,rough:.37,sleeve:.058,fingers:.98,width:1},
 nails:{color:'#f38bad',rim:'#f7aebe',depth:.048,rough:.35,sleeve:.036,fingers:1.035,width:.96},
 jelly:{color:'#82cf27',rim:'#a9e944',depth:.060,rough:.18,sleeve:.041,fingers:1.01,width:1.07},
};

function outline({sleeve,fingers}){
 const path=new T.Shape();
 path.moveTo(-.069,sleeve);
 path.bezierCurveTo(-.100,sleeve,-.100,.026,-.088,.014);
 path.bezierCurveTo(-.074,-.021,-.074,-.048,-.096,-.074);
 path.bezierCurveTo(-.129,-.105,-.170,-.129,-.196,-.170);
 path.bezierCurveTo(-.221,-.211,-.193,-.227,-.167,-.211);
 path.bezierCurveTo(-.137,-.188,-.107,-.163,-.107,-.191);
 // The four finger valleys are drawn into the contour, not seams between parts.
 const finger=(...values)=>{
  for(let i=1;i<values.length;i+=2)values[i]=-.18+(values[i]+.18)*fingers;
  path.bezierCurveTo(...values);
 };
 finger(-.114,-.243,-.134,-.292,-.143,-.339);
 finger(-.151,-.378,-.123,-.391,-.107,-.367);
 finger(-.094,-.344,-.073,-.254,-.067,-.247);
 finger(-.063,-.240,-.055,-.242,-.056,-.258);
 finger(-.060,-.293,-.078,-.372,-.070,-.407);
 finger(-.065,-.438,-.033,-.442,-.021,-.413);
 finger(-.011,-.384,-.012,-.295,-.010,-.262);
 finger(-.010,-.251,-.002,-.249,.001,-.263);
 finger(.006,-.299,.007,-.363,.018,-.402);
 finger(.029,-.432,.060,-.424,.068,-.397);
 finger(.077,-.368,.052,-.292,.050,-.250);
 finger(.049,-.239,.057,-.236,.061,-.249);
 finger(.073,-.283,.083,-.336,.098,-.357);
 finger(.114,-.380,.142,-.370,.143,-.344);
 finger(.143,-.324,.129,-.280,.118,-.245);
 path.bezierCurveTo(.106,-.208,.117,-.172,.103,-.127);
 path.bezierCurveTo(.091,-.089,.073,-.057,.076,-.027);
 path.bezierCurveTo(.077,-.005,.089,.019,.093,.035);
 path.bezierCurveTo(.103,sleeve*.91,.085,sleeve,.066,sleeve);
 path.bezierCurveTo(.018,sleeve+.006,-.035,sleeve+.006,-.069,sleeve);
 return path.getPoints(10);
}

function sculpt(config){
 const points=outline(config);
 const plane=(x,y)=>{
  let shortest=Infinity,inside=false;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y;
   const t=T.MathUtils.clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy),0,1);
   shortest=Math.min(shortest,(x-a.x-t*dx)**2+(y-a.y-t*dy)**2);
   if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return (inside?-1:1)*Math.sqrt(shortest);
 };
 const columns=new Map();
 const profile=(x,y,z)=>{
  x/=config.width;
  const k=x+','+y;
  let d=columns.get(k);
  if(d===undefined){d=plane(x,y);columns.set(k,d);}
  const cuff=T.MathUtils.smoothstep(y,config.sleeve-.034,config.sleeve-.013);
  const depth=config.depth*(1-.22*T.MathUtils.smoothstep(-y,.23,.41))+.008*cuff;
  const thickness=Math.abs(z)/depth;
  const shell=(thickness**2+Math.exp(Math.min(4,(d-.004*cuff)/.031))-1)*.040;
  const ellipse=(Math.hypot(x/.086,z/.049)-1)*.049;
  const roll=(Math.hypot(ellipse/.010,(y-config.sleeve+.012)/.016)-1)*.010;
  const union=Math.max(0,.012-Math.abs(shell-roll));
  const outer=Math.min(shell,roll)-union**2/.048;
  // A recessed opening receives the wrist without a paper-thin decorative plate.
  const recess=((Math.hypot(x/.067,(y-config.sleeve-.012)/.042,z/.039)-1)*.039);
  const blend=Math.max(0,.004-Math.abs(outer+recess));
  return Math.max(outer,-recess)+blend**2/.016;
 };
 return profile;
}

const nailTips=[[-.124,-.355,-.23,'#ef5c9e'],[-.045,-.401,-.10,'#f9c044'],
 [.040,-.387,.17,'#62c993'],[.114,-.338,.26,'#55b5ee'],[-.177,-.192,-.69,'#9b70db']];
const bubbles=[[-.044,-.138,.022],[.038,-.174,.014],[-.054,-.219,.010],[.019,-.099,.010],
 [-.125,-.331,.008],[-.044,-.368,.011],[.036,-.352,.008],[.107,-.323,.009],[-.161,-.178,.009]];
const smooth=T.MathUtils.smoothstep;
const bubbleGeometry=new T.SphereGeometry(1,20,14);
const bubbleMaterial=new T.MeshPhysicalMaterial({color:'#ddff9e',roughness:.17,clearcoat:1,transparent:true,opacity:.66,depthWrite:false});
const paintColor=new T.Color();
const models=new Map();

function build(id,clay){
 const config=styles[id],base=new T.Color(clay?'#b6c3c9':config.color),rim=new T.Color(config.rim);
 const region=sculpt(config);
 const paint=(key,x,y,z)=>{
  if(clay)return base;
  const cuff=smooth(y,config.sleeve-.035,config.sleeve-.023);
  if(cuff>.003)return paintColor.copy(base).lerp(rim,cuff);
  if(id==='cleaning'&&z<-.014&&y<-.08&&y>-.242&&Math.abs(x)<.079&&Math.cos(x*247)*Math.cos(y*247)>.89){
   return paintColor.copy(base).multiplyScalar(.91);
  }
  if(id==='nails'&&z>.008){
   for(const [px,py,angle,shade] of nailTips){
    const dx=x-px,dy=y-py,u=Math.cos(angle)*dx+Math.sin(angle)*dy,v=-Math.sin(angle)*dx+Math.cos(angle)*dy;
    const distance=Math.hypot(u/.018,v/.034);
    if(distance<1){
     paintColor.set(shade);return paintColor.lerp(base,smooth(distance,.84,1));
    }
   }
   const distance=Math.hypot(x-.004,y+.147);
   const angle=Math.atan2(x-.004,-(y+.147));
   const edge=.041*(.72+.24*Math.cos(angle*5));
   if(distance<edge)return paintColor.set('#ffdb75');
  }
  return base;
 };
 const body=gloveShell('sculpt-'+id+(clay?'-clay':''),[],{field:region,base,paint,resolution:[56,72,30]});
 const jelly=id==='jelly'&&!clay;
 const material=new T.MeshPhysicalMaterial({
  vertexColors:true,roughness:clay?.67:config.rough,clearcoat:clay?0:.78,clearcoatRoughness:.17,
  transparent:jelly,opacity:jelly?.56:1,depthWrite:!jelly,ior:1.41,
 });
 const model=new T.Group();
 if(jelly){
  for(const [x,y,r] of bubbles){
   const bubble=new T.Mesh(bubbleGeometry,bubbleMaterial);
   bubble.position.set(x,y,0);bubble.scale.setScalar(r);bubble.renderOrder=1;model.add(bubble);
  }
 }
 if(!clay&&id==='nails'){
  const beadMat=new T.MeshStandardMaterial({color:'#fff1e2',roughness:.34});
  for(const x of [-.057,-.034,-.011,.012,.035,.058]){
   let z=.025;
   while(region(x,.007,z)<0&&z<.07)z+=.001;
   const bead=new T.Mesh(bubbleGeometry,beadMat);
   bead.position.set(x,.007,z-.004);bead.scale.set(.009,.009,.006);model.add(bead);
  }
 }
 const skin=new T.Mesh(body,material);
 skin.renderOrder=jelly?2:0;
 model.add(skin);
 return model;
}

export function makeRefinedGlove(id,{clay=false}={}){
 if(!Object.hasOwn(styles,id))return null;
 const key=clay?id+'-clay':id;
 if(!models.has(key))models.set(key,build(id,clay));
 return models.get(key).clone(true);
}
