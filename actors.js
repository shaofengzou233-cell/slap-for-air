import * as T from './vendor/three.r170.min.js';
import {makeHeroSurface} from './hero-surface.js?v=16.1.2';
import {TUNING} from './pace-config.js?v=16.1.2';
import {floorTop} from './cover-fit.js?v=16.1.2';
const materials=new Map(),geometries=new Map();
const material=c=>{if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c}));return materials.get(c)};
const vertexMaterial=new T.MeshLambertMaterial({vertexColors:true});
const sphere=new T.SphereGeometry(1,16,12),cube=new T.BoxGeometry(1,1,1);
function ell(g,x,y,z,sx,sy,sz,c){const m=new T.Mesh(sphere,material(c));m.position.set(x,y,z);m.scale.set(sx,sy,sz);g.add(m);return m;}
function box(g,x,y,z,sx,sy,sz,c){const m=new T.Mesh(cube,material(c));m.position.set(x,y,z);m.scale.set(sx,sy,sz);g.add(m);return m;}
function bake(group,key){
 if(geometries.has(key)){group.clear();group.add(new T.Mesh(geometries.get(key),vertexMaterial));return;}
 group.updateMatrixWorld(true);const inverse=group.matrixWorld.clone().invert(),parts=[];
 group.traverse(m=>{if(!m.isMesh)return;const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld));parts.push({g,c:m.material.color});});
 const count=parts.reduce((s,p)=>s+p.g.attributes.position.array.length,0),pos=new Float32Array(count),norm=new Float32Array(count),colors=new Float32Array(count);let at=0;
 for(const {g,c} of parts){pos.set(g.attributes.position.array,at);norm.set(g.attributes.normal.array,at);for(let j=0;j<g.attributes.position.array.length;j+=3)colors.set([c.r,c.g,c.b],at+j);at+=g.attributes.position.array.length;g.dispose();}
 const out=new T.BufferGeometry();out.setAttribute('position',new T.BufferAttribute(pos,3));out.setAttribute('normal',new T.BufferAttribute(norm,3));out.setAttribute('color',new T.BufferAttribute(colors,3));out.computeBoundingSphere();geometries.set(key,out);group.clear();group.add(new T.Mesh(out,vertexMaterial));
}
const palette={hero:{shirt:'#31b6b1',sleeve:'#31b6b1',skin:'#31b6b1',pants:'#31b6b1',hair:'#31b6b1'},normal:{shirt:'#c97648',sleeve:'#c97648',skin:'#e5aa62',pants:'#495264',hair:'#45423d'},heavy:{shirt:'#654e64',sleeve:'#654e64',skin:'#d2a07b',pants:'#333e50',hair:'#34373d'},bench:{shirt:'#9a96b4',sleeve:'#9a96b4',skin:'#ddb28b',pants:'#53606b',hair:'#b4b8ad'},queue:{shirt:'#7292ab',sleeve:'#7292ab',skin:'#b98565',pants:'#547779',hair:'#413b39'},chat:{shirt:'#a8a9bd',sleeve:'#a8a9bd',skin:'#dfad87',pants:'#625466',hair:'#664739'},phone:{shirt:'#b5a4c5',sleeve:'#b5a4c5',skin:'#dbad8a',pants:'#606881',hair:'#746273'},staff:{shirt:'#284b70',sleeve:'#284b70',skin:'#dcaa85',pants:'#23364c',hair:'#303a42'}};
function armGeometry(key,upper,lower,colors){
 if(geometries.has(key))return geometries.get(key);
 const pos=[],skin=[],weights=[],rgb=[],uv=[],indices=[],rings=24,sides=14,L=upper+lower;
 for(let j=0;j<=rings;j++){const d=j/rings*L;const radius=(j===0?.175:j===rings?.079:.11+.045*Math.exp(-Math.pow((d-.17)/.2,2))-.012*Math.exp(-Math.pow((d-upper)/.12,2)))*(key.startsWith('arm-normal')?.66:1);const c=new T.Color(d<(colors.longSleeve?L-.085:upper*.65)?colors.sleeve:colors.skin);
  let blend=T.MathUtils.smoothstep(d,upper-.14,upper+.14),wrist=T.MathUtils.smoothstep(d,L-.13,L);
  for(let k=0;k<=sides;k++){const a=k/sides*Math.PI*2;pos.push(Math.cos(a)*radius,-d,Math.sin(a)*radius);skin.push(0,1,2,0);weights.push(1-blend,blend*(1-wrist),blend*wrist,0);rgb.push(c.r,c.g,c.b);uv.push(k/sides,j/rings);
   if(j<rings&&k<sides){const n=j*(sides+1)+k;indices.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);}
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();geometries.set(key,geo);return geo;
}
const fingerLengths=[.19,.23,.21,.16];
const fingerRadius=.033;
function fingerLayout(i,hero){
 const length=fingerLengths[i];
 return {length,x:-.095+i*.064,y:-.22-length/2,angle:(i-1.5)*(hero?.17:.065)};
}
const thumbLayout={length:.19,x:-.15,y:-.12,z:.015,angle:-.65};
function handCapsule(name,{length,x,y,z=0,angle},r){
 const spread=length/2-r;
 const dx=-Math.sin(angle)*spread,dy=Math.cos(angle)*spread;
 return {name,a:new T.Vector3(x-dx,y-dy,z),b:new T.Vector3(x+dx,y+dy,z),r};
}
const handVolumes=[
 ...[-.061,-.145,-.225].map((y,i)=>({
  name:'palm',a:new T.Vector3(-[.054,.091,.065][i],y,.003),
  b:new T.Vector3([.061,.087,.074][i],y,.003),r:.040,
 })),
 ...fingerLengths.map((_,i)=>handCapsule('finger-'+(i+1),fingerLayout(i,true),fingerRadius)),
 handCapsule('thumb',thumbLayout,.045),
];
function capsuleOn(node,name,a,b,r){
 const matrix=node.matrixWorld,e=matrix.elements;
 return {name,a:a.clone().applyMatrix4(matrix),b:b.clone().applyMatrix4(matrix),r:r*Math.hypot(e[4],e[5],e[6])};
}
export function makeHand(kind,skin,key=kind){
 const g=new T.Group(),wide=kind==='hero'?1.72:.65;
 const shape=new T.Shape();shape.moveTo(-.065,0);shape.bezierCurveTo(-.13,-.08,-.14,-.16,-.105,-.23);shape.bezierCurveTo(-.06,-.26,.075,-.26,.11,-.22);shape.bezierCurveTo(.14,-.15,.11,-.04,.065,0);shape.closePath();
 const palm=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.055,bevelSize:.035,bevelThickness:.025,bevelSegments:3,curveSegments:8,steps:1}),material(skin));palm.position.z=-.03;g.add(palm);
 for(let i=0;i<4;i++){
  const {length,x,y,angle}=fingerLayout(i,kind==='hero');
  const finger=new T.Mesh(new T.CapsuleGeometry(fingerRadius,length-2*fingerRadius,4,10),material(skin));
  finger.position.set(x,y,0);finger.rotation.z=angle;g.add(finger);
 }
 const thumb=new T.Mesh(new T.CapsuleGeometry(.045,.10,4,10),material(skin));
 thumb.position.set(thumbLayout.x,thumbLayout.y,thumbLayout.z);thumb.rotation.z=thumbLayout.angle;g.add(thumb);
 bake(g,'hand-'+key);g.scale.set(wide,wide,wide);return g;
}
const jellyMaterial=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.68,depthWrite:false,shininess:100});
const roundDetail=new T.SphereGeometry(1,10,8);

export function makeCosmeticGlove(id){
 const group=new T.Group(), shell=new T.Group(), details=new T.Group();
 const oval=(g,x,y,z,a,b,c,color)=>{
  const mesh=new T.Mesh(roundDetail,material(color));
  mesh.position.set(x,y,z);mesh.scale.set(a,b,c);g.add(mesh);
  return mesh;
 };
 const cuff=(color,length=.077)=>{
  oval(shell,0,-.033,0,.087,.077,.055,color);
  oval(shell,0,.010+length*.18,0,.105,length,.073,color);
 };
 const fingerprint=(color)=>{
  oval(shell,0,-.141,0,.133,.137,.061,color);
  for(let i=0;i<4;i++){
   const {x,y,length,angle}=fingerLayout(i,true);
   oval(shell,x,y+.012,0,.043,length*.61,.043,color).rotation.z=angle;
  }
  oval(shell,-.147,-.126,.007,.051,.101,.043,color).rotation.z=-.64;
 };
 const pads=(pink,backing)=>{
  for(const [x,y] of [[-.126,-.293],[-.045,-.358],[.048,-.355],[.131,-.292]]){
   if(backing)oval(details,x,y,.049,.037,.042,.014,backing);
   oval(details,x,y,.062,.029,.033,.012,pink);
  }
  oval(details,0,-.18,.057,.093,.070,.025,pink);
 };
 if(id==='cleaning'){
  fingerprint('#ffce27');
  oval(shell,0,.024,.002,.095,.112,.058,'#ffce27');
  oval(shell,0,.107,.003,.111,.031,.074,'#2bc49e');
  for(const x of [-.061,0,.061])for(const y of [-.1,-.16,-.22])oval(details,x,y,.063,.013,.013,.006,'#d99f16');
 }else if(id==='oven'){
  oval(shell,.026,-.217,0,.151,.211,.074,'#ed8b55');
  oval(shell,-.12,-.15,.005,.063,.104,.053,'#e07843').rotation.z=-.65;
  cuff('#ffe1b2',.058);
  for(let row=0;row<5;row++)for(let col=0;col<4;col++){
   const x=-.079+col*.065,y=-.092-row*.066;
   const edge=1-((x-.026)/.151)**2-((y+.217)/.211)**2;
   if(edge<.22)continue;
   const patch=box(details,x,y,.071*Math.sqrt(edge),.045,.045,.010,(row+col)%2?'#fff0d5':'#f7ba82');
   patch.rotation.z=Math.PI/4;
  }
 }else if(id==='boxing'){
  oval(shell,.026,-.228,0,.15,.178,.092,'#e93639');
  oval(shell,-.105,-.16,.048,.075,.096,.060,'#b51d31').rotation.z=-.24;
  cuff('#fff5e8',.055);
  const badge=box(details,.043,-.239,.091,.027,.107,.008,'#fff5e8');
  badge.rotation.z=-.65;
  const tail=box(details,.036,-.268,.088,.055,.023,.010,'#fff5e8');
  tail.rotation.z=.32;
 }else if(id==='baseball'){
  oval(shell,.015,-.183,-.030,.156,.197,.045,'#884127');
  oval(shell,.021,-.192,.012,.118,.155,.028,'#5d2c20');
  oval(shell,-.120,-.185,.018,.068,.140,.051,'#a65630').rotation.z=-.30;
  cuff('#b86a38',.053);
  for(let i=0;i<14;i++){
   const theta=i*Math.PI*2/14;
   oval(details,.015+.144*Math.cos(theta),-.193+.181*Math.sin(theta),.047,.015,.023,.014,'#ffc478').rotation.z=theta;
  }
  for(const x of [-.059,0,.059])box(details,x,-.271,.046,.012,.159,.013,'#dc9655');
  for(const y of [-.205,-.253,-.30])box(details,0,y,.050,.188,.012,.015,'#dc9655');
 }else if(id==='nails'){
  fingerprint('#f5a6c9');cuff('#e277a3',.049);
  const enamel=['#f9bf48','#79d4a5','#69b9fa','#bb84e7'];
  for(let i=0;i<4;i++){
   const p=fingerLayout(i,true);
   oval(details,p.x+p.angle*.053,p.y-p.length*.35,.038,.026,.045,.016,enamel[i]).rotation.z=p.angle;
  }
  oval(details,-.177,-.176,.044,.024,.04,.014,'#ff699f').rotation.z=-.58;
  for(const x of [-.072,-.035,0,.035,.072])oval(details,x,.018,.049,.017,.013,.015,'#fff0cf');
 }else if(id==='cat'||id==='tiger'){
  const tiger=id==='tiger',color=tiger?'#f88b27':'#f7b5d4';
  oval(shell,0,-.171,0,.164,.137,.067,color);
  for(const [x,y] of [[-.126,-.293],[-.045,-.358],[.048,-.355],[.131,-.292]]){
   oval(shell,x,y,0,.054,.065,.048,color);
   if(tiger)oval(shell,x,y-.042,.004,.025,.029,.023,'#fff0cc');
  }
  oval(shell,-.154,-.157,0,.055,.067,.050,color).rotation.z=-.5;
  if(tiger){
   oval(details,0,-.172,.045,.115,.093,.029,'#ffdfa6');
   for(const [x,y,angle] of [[-.10,-.13,.54],[.10,-.14,-.48],[-.085,-.24,-.28],[.085,-.25,.30]]){
    oval(details,x,y,-.049,.071,.017,.012,'#3f2726').rotation.z=angle;
   }
  }
  pads(tiger?'#ed827e':'#db4c89',tiger?'#ffdfa6':null);
  cuff(tiger?'#fddca3':'#fff0f1',.054);
 }else if(id==='jelly'){
  fingerprint('#9de720');cuff('#cafa42',.052);
  for(const [x,y,r] of [[-.06,-.17,.031],[.035,-.23,.027],[.06,-.11,.023],[0,-.07,.017],[-.055,-.31,.015],[.055,-.35,.015]]){
   oval(details,x,y,.046,r,r,.015,'#cffa74');
   oval(details,x-r*.29,y-r*.31,.058,r*.26,r*.22,.009,'#ffffd3');
  }
 }
 bake(shell,'cosmetic-shell-'+id);
 if(id==='jelly'){
  shell.children[0].material=jellyMaterial;
  shell.children[0].renderOrder=2;
 }
 if(details.children.length){bake(details,'cosmetic-detail-'+id);group.add(details);}
 group.add(shell);
 return group;
}
function makeArm(kind,side,colors){
 const hero=kind==='hero',upper=hero?.54:.37,lower=hero?.51:.36,group=new T.Group();
 const shoulder=new T.Bone(),elbow=new T.Bone(),wrist=new T.Bone();shoulder.name='shoulder';elbow.name='elbow';wrist.name='wrist';elbow.position.y=-upper;wrist.position.y=-lower;shoulder.add(elbow);elbow.add(wrist);
 let mesh;
 if(hero)group.add(shoulder);
 else{
  mesh=new T.SkinnedMesh(armGeometry('arm-'+kind+(kind==='normal'?colors.shirt:''),upper,lower,colors),vertexMaterial);
  mesh.add(shoulder);group.add(mesh);mesh.bind(new T.Skeleton([shoulder,elbow,wrist]));mesh.frustumCulled=false;
 }
 const hand=makeHand(kind,hero?'#ffab70':colors.skin);if(side<0)hand.scale.x*=-1;wrist.add(hand);
 return{group,shoulder,elbow,wrist,hand,upper,lower,side,mesh};
}
const down=new T.Vector3(0,-1,0);
const gaitCycle=Math.PI*2;
// The running sole is the oval attached to the knee bone in hero-surface.
const shoeCenterY=-.414,shoeCenterZ=.063,shoeX=.075,shoeY=.064,shoeZ=.125;
// Blending the shoe oval into the shin lowers the visible sole slightly.
const blendedSoleCorrection=.008;

export class Actor{
 constructor(kind='normal',variant=0){
  this.variant=variant;this.kind=kind;this.hero=kind==='hero';this.citizen=['bench','queue','chat','phone'].includes(kind);this.colors=kind==='normal'?{...palette.normal,shirt:['#b95544','#d6a228','#bf7155'][variant%3],sleeve:['#b95544','#d6a228','#bf7155'][variant%3],longSleeve:variant%3===2}:palette[kind];const c=this.colors;this.root=new T.Group();this.root.name='actor-'+kind;
  this.rig=new T.Group();this.root.add(this.rig);this.body=new T.Group();this.body.position.y=this.hero?1.03:.85;this.rig.add(this.body);
  const broad=kind==='heavy'?1.35:this.hero?.55:kind==='normal'?.66:1;this.width=broad;
  if(!this.hero){
   const silhouette=[[0,-.15],[.23,-.12],[.3,-.05],[.32,.15],[.34,.36],[.27,.49],[.13,.54],[0,.55]];
   const outline=silhouette.map(([radius,height])=>new T.Vector2(radius*broad,height));
   const profile=new T.SplineCurve(outline).getPoints(25);
   for(const point of profile)point.x=Math.max(0,point.x);
   const torso=new T.Mesh(new T.LatheGeometry(profile,24),material(c.shirt));
   torso.scale.z=.75;
   this.body.add(torso);
   ell(this.body,0,.55,0,.095,.14,.096,c.skin);
   for(const side of [-1,1])ell(this.body,side*.32*broad,.38,0,kind==='normal'?.090:.14,kind==='normal'?.087:.119,kind==='normal'?.080:.13,c.sleeve);
   if(kind==='heavy'){ell(this.body,0,.33,.24,.28,.17,.065,'#e3c9a2');box(this.body,0,-.04,.2,.52,.09,.06,'#333641');}
   else if(kind==='normal'){
    if(variant%3===2){
     box(this.body,0,.24,.165,.013,.34,.010,'#f1d5b3');
     box(this.body,-.085,.075,.145,.054,.013,.020,'#b44d41').rotation.z=.32;
     box(this.body,.085,.075,.145,.054,.013,.020,'#b44d41').rotation.z=-.32;
    }else{
     const neck=ell(this.body,0,.494,0,.101,.028,.079,variant%3===0?'#8f3e35':'#a98026');
     neck.rotation.x=.18;
    }
   }
   else if(kind==='staff'){box(this.body,0,.34,.24,.05,.29,.02,'#deb65d');box(this.body,-.18,.33,.25,.15,.065,.02,'#f3e7c8');}
   else {box(this.body,0,.1,.225,.028,.48,.015,'#f6e4c4');if(kind==='chat'){const strap=box(this.body,.02,.17,.24,.055,.6,.03,'#624d42');strap.rotation.z=-.5;ell(this.body,.27,-.03,.21,.14,.19,.08,'#9b7761');}}
   bake(this.body,'body-'+kind+(kind==='normal'?c.shirt:''));
  }
  this.head=new T.Group();
  this.head.position.set(0,this.hero?.64:.68,0);
  this.body.add(this.head);
  if(!this.hero){
   ell(this.head,0,.11,0,kind==='heavy'?.26:.235,.275,.218,c.skin);
   if(kind==='staff'){ell(this.head,0,.35,0,.26,.075,.24,'#254c70');box(this.head,0,.32,.20,.36,.045,.18,'#244363');box(this.head,0,.37,.205,.08,.07,.02,'#e3c772');}
   if(kind==='heavy')ell(this.head,0,-.01,.09,.20,.09,.14,'#51423e');
   if(kind==='chat')ell(this.head,.13,.19,-.18,.13,.16,.13,c.hair);
   bake(this.head,'head-'+kind);
  }
  this.arms=[-1,1].map(side=>{const arm=makeArm(kind,side,c);arm.group.position.set(side*(this.hero?.172:.32*broad),this.hero?.41:.38,0);this.body.add(arm.group);return arm;});
  this.legs=[];
  for(const side of [-1,1]){
   const hip=new T.Group(),knee=new T.Group();
   hip.position.set(side*(this.hero?.108:kind==='normal'?.091:.143),this.hero?.9:.85,0);
   knee.position.y=this.hero?-.409:-.36;
   this.rig.add(hip);hip.add(knee);
   if(!this.hero){
    const thigh=new T.Group(),lower=new T.Group();
    hip.add(thigh);knee.add(lower);
    ell(thigh,0,-.19,0,.12,.294,.13,c.pants);
    ell(lower,0,-.19,0,.101,.267,.11,c.pants);
    ell(lower,0,-.41,.08,.15,.10,.24,kind==='normal'?'#ce964e':'#53606b');
    box(lower,0,-.465,.08,.28,.035,.4,kind==='normal'?'#9d6f3c':'#727c78');
    if(kind==='normal'){thigh.scale.set(.63,1,.66);lower.scale.set(.65,1,.68);}
    bake(thigh,'thigh-'+kind);bake(lower,'shin-'+kind);
   }
   this.legs.push({hip,knee,side});
  }
  if(this.hero)this.surface=makeHeroSurface(this,material(c.skin));
  this.prop=new T.Group();this.root.add(this.prop);
  if(!this.citizen&&!this.hero&&kind!=='staff'){
   this.cigarette=new T.Group();
   // Deliberately readable at phone distance: white body, ochre filter, dark ash, bright tip.
   box(this.cigarette,.055,-.13,.045,.105,.090,.090,'#c18a45');box(this.cigarette,.245,-.13,.045,.285,.085,.086,'#fffdf0');box(this.cigarette,.395,-.13,.045,.025,.090,.090,'#665d56');box(this.cigarette,.412,-.13,.045,.018,.095,.095,'#ff8b3e');bake(this.cigarette,'cigarette-v5');
   this.tip=new T.Object3D();this.tip.position.set(.42,-.13,.045);this.cigarette.add(this.tip);this.arms[1].wrist.add(this.cigarette);

  }
  if(kind==='phone'){
   const phone=new T.Group();
   box(phone,0,-.12,.055,.14,.23,.053,'#344b5d');
   box(phone,0,-.12,.083,.105,.174,.01,'#83a7bd');
   bake(phone,'phone');
   this.arms[1].wrist.add(phone);
  }
  if(kind==='queue'){
   box(this.prop,.42,.32,.06,.30,.52,.23,'#567e89');box(this.prop,.42,.70,.06,.025,.28,.025,'#52696c');box(this.prop,.42,.84,.06,.20,.025,.025,'#3d535a');for(const x of [.32,.52])ell(this.prop,x,.07,.07,.045,.05,.05,'#37454f');bake(this.prop,'case');
  }
  this.root.scale.setScalar(this.hero?TUNING.heroScale:kind==='heavy'?1.12:kind==='bench'?.94:1);
  this.root.userData.actor=this;this.pose(0);
 }
 solveArm(arm,target,bend=1){
  const d=target.clone().sub(arm.group.position),distance=Math.min(d.length(),arm.upper+arm.lower-.005);d.normalize();
  let pole=new T.Vector3(arm.side*.9,-.25,-.45*bend);pole.addScaledVector(d,-pole.dot(d)).normalize();
  const a=(arm.upper*arm.upper-arm.lower*arm.lower+distance*distance)/(2*Math.max(distance,.01));const h=Math.sqrt(Math.max(0,arm.upper*arm.upper-a*a));const elbow=d.clone().multiplyScalar(a).addScaledVector(pole,h),wrist=d.clone().multiplyScalar(distance);
  arm.shoulder.quaternion.setFromUnitVectors(down,elbow.clone().normalize());
  const lowerDir=wrist.sub(elbow).normalize().applyQuaternion(arm.shoulder.quaternion.clone().invert());arm.elbow.quaternion.setFromUnitVectors(down,lowerDir);arm.wrist.rotation.set(.1,0,0);
 }
 poseRunnerFeet(phase,run){
  const roll=this.rig.rotation.z,sinRoll=Math.sin(roll),cosRoll=Math.cos(roll);
  for(const leg of this.legs){
   const cycle=(phase/gaitCycle+(leg.side>0?.5:0))%1;
   const planted=cycle<.46;
   const part=planted?cycle/.46:(cycle-.46)/.54;
   const arc=planted?0:Math.sin(Math.PI*part);
   const stride=.255+.083*Math.max(0,run-1);
   const travel=planted?1-2*part:-1+2*T.MathUtils.smoothstep(part,0,1);
   const knee=.14+.62*arc;
   const behind=-.409+shoeCenterY*Math.cos(knee)-shoeCenterZ*Math.sin(knee);
   const forward=shoeCenterY*Math.sin(knee)+shoeCenterZ*Math.cos(knee);
   const hip=Math.atan2(forward,-behind)-Math.asin(stride*travel/Math.hypot(behind,forward));
   const shin=hip+knee;
   const localSoleY=behind*Math.cos(hip)-forward*Math.sin(hip);
   const sideRadius=shoeX*sinRoll;
   const upRadius=shoeY*Math.cos(shin)*cosRoll;
   const toeRadius=shoeZ*Math.sin(shin)*cosRoll;
   const sole=localSoleY*cosRoll-Math.hypot(sideRadius,upRadius,toeRadius);
   const clearance=.125*Math.pow(arc,1.24);
   leg.hip.rotation.set(hip,0,0);
   leg.knee.rotation.x=knee;
   leg.hip.position.y=((floorTop+blendedSoleCorrection)/this.root.scale.x+clearance-this.rig.position.y-
    leg.hip.position.x*sinRoll-sole)/cosRoll;
  }
 }
 poseJump(progress,lead){
  const smooth=T.MathUtils.smoothstep;
  const rising=smooth(progress,0,.18),land=smooth(progress,.66,1);
  const airborne=rising*(1-land),recoil=Math.sin(Math.PI*smooth(progress,.91,1.13));
  this.body.rotation.x+=.57*airborne+.14*recoil;
  this.head.rotation.x-=.19*airborne;
  this.rig.position.z=.20*airborne;
  this.rig.position.y-=.106*recoil;
  for(const leg of this.legs){
   const forward=leg.side===lead;
   const hip=(forward?-1.18:1.32)*airborne+(forward?-.36:.30)*land*(1-smooth(progress,1,1.13));
   const knee=(forward?.58:.79)*airborne+.55*recoil;
   leg.hip.rotation.x=T.MathUtils.lerp(leg.hip.rotation.x,hip,Math.max(rising*(1-smooth(progress,1,1.13)),recoil));
   leg.hip.rotation.z=leg.side*.18*airborne;
   leg.knee.rotation.x=T.MathUtils.lerp(leg.knee.rotation.x,knee,Math.max(rising*(1-smooth(progress,1,1.13)),recoil));
  }
 }
 pose(time,{run=0,stridePhase,groundedStride=false,lean=0,ready=0,swings=[],jumpProgress=-1,jumpLead=1,jumpOffset=0,affected=false,recover=0,activity='',thank=0,hitAge=-1,hitSide=1,heavy=false,sit=0,staff=0}={}){
  const phase=stridePhase??time*(run>1.1?17:14);
  const walk=Math.sin(phase)*Math.min(1,run);
  const pitch=stridePhase===undefined?(run>1.1?.19:run*.115):.115+.075*(run-1)/TUNING.boost.runEffort;
  this.body.scale.set(1,1,1);
  this.rig.position.set(0,run*Math.abs(Math.sin(phase))*.059,0);this.rig.rotation.set(0,0,-lean*.075);this.body.rotation.set(pitch,0,0);this.body.position.y=this.hero?1.03:.85;this.head.rotation.set(0,0,0);
  if(this.hero&&groundedStride)this.poseRunnerFeet(phase,run);
  else for(const leg of this.legs){
   if(this.hero)leg.hip.position.y=.9;
   leg.hip.rotation.set(walk*.52*leg.side,0,0);
   leg.knee.rotation.x=Math.max(0,-walk*leg.side)*.62;
  }
  for(const arm of this.arms){arm.shoulder.rotation.set(-walk*.57*arm.side,0,arm.side*(this.hero?.41:.08));arm.elbow.rotation.set(this.hero?-.38-Math.max(0,walk*arm.side)*.30:-.28,0,0);arm.wrist.rotation.set(this.hero?.55:0,this.hero?arm.side*.25:0,0);}
  if(this.cigarette?.visible){this.smokingPose(time,0);}
  if(this.citizen){
   if(this.kind==='phone'){
    this.solveArm(this.arms[1],new T.Vector3(.20,.37,.39));
    this.arms[1].wrist.rotation.set(-.62,.15,.18);
    this.head.rotation.x=.24;
   }
   if(this.kind==='queue')this.solveArm(this.arms[1],new T.Vector3(.41,-.025,.08));
   if(affected){this.solveArm(this.arms[0],new T.Vector3(-.10,.67,.24));this.head.rotation.set(.10,0,-.08);this.body.rotation.z=.05;}
   if(recover>0&&recover<1){const v=1-recover;this.arms[0].shoulder.rotation.x=-.95*v;this.arms[0].elbow.rotation.x=-1.45*v;this.head.rotation.x=.1*v;}
   if(activity==='chat'&&!affected){this.arms[1].shoulder.rotation.z=-.3;this.arms[1].elbow.rotation.x=-.7+.12*Math.sin(time*2);this.head.rotation.y=.15*Math.sin(time);}
   if(thank>0){this.arms[1].shoulder.rotation.set(.1,0,-1.8);this.arms[1].elbow.rotation.x=-.5;this.arms[1].wrist.rotation.z=Math.sin(time*8)*.2;this.head.rotation.x=Math.sin(thank*Math.PI)*.13;}
   if(sit>0){this.body.position.y-=.33*sit;for(const leg of this.legs){leg.hip.position.y=.85-.33*sit;leg.hip.rotation.x=-Math.PI/2*sit;leg.knee.rotation.x=Math.PI/2*sit;}}
  }
  if(staff){this.arms[0].shoulder.rotation.set(-.7,0,.75);this.arms[0].elbow.rotation.x=-.5;this.arms[1].shoulder.rotation.set(-1.15,0,-.25);this.arms[1].elbow.rotation.x=-.5;this.head.rotation.x=.05*Math.sin(time*2);}
  if(this.hero&&jumpProgress>=0&&jumpProgress<1.13)this.poseJump(jumpProgress,jumpLead);
  if(this.hero&&(ready>0||swings.some(Boolean)))this.posePalms(ready,swings,jumpOffset);
  if(hitAge>=0){const k=hitAge<.07?Math.sin(hitAge/.07*Math.PI/2):Math.exp(-(hitAge-.07)*3.3),bodyK=T.MathUtils.smoothstep(hitAge,0,.11)*k;this.body.scale.set(1+bodyK*.10,1-bodyK*.10,1);this.head.rotation.z=-hitSide*k*(heavy?.47:.26);this.head.rotation.y=hitSide*k*.28;this.body.rotation.z=-hitSide*bodyK*(heavy?.38:.19);this.body.rotation.x=-bodyK*.13;for(const arm of this.arms){arm.shoulder.rotation.z=arm.side*(.2+bodyK*.8);arm.elbow.rotation.x=-.4;}for(const leg of this.legs){leg.hip.rotation.x=hitAge>.105?Math.sin(hitAge*9)*.35:0;}}
 }
 gripDome(time,grips,weight,run=0,lift=1){
  this.pose(time,{lean:-.24*weight,run});
  this.body.rotation.x+=weight*(.26-.55*lift);
  this.rig.position.y-=weight*(1-lift)*.15;
  this.head.rotation.x+=weight*(1-lift)*.20;
  if(weight===0)return;
  this.root.updateMatrixWorld(true);
  for(const arm of this.arms){
   const grip=grips[arm.side<0?1:0];
   const idle=arm.wrist.getWorldPosition(new T.Vector3());
   this.solveArm(arm,this.body.worldToLocal(idle.lerp(grip,weight)));
   arm.wrist.rotation.x=-.62;
  }
 }
 posePalms(ready,swings,jumpOffset=0){
  this.root.updateMatrixWorld(true);
  const relaxed=this.arms.map(arm=>({
   position:arm.wrist.getWorldPosition(new T.Vector3()),
   rotation:arm.wrist.getWorldQuaternion(new T.Quaternion()),
  }));
  const turn=swings.reduce((sum,attack)=>sum+(attack
   ?attack.side*Math.sin(Math.PI*attack.age/attack.duration)*.30:0),0);
  this.body.rotation.y+=turn;
  this.root.updateMatrixWorld(true);

  for(const [index,arm] of this.arms.entries()){
   const side=-arm.side;
   const attack=swings[side<0?0:1];
   const shoulder=arm.group.getWorldPosition(new T.Vector3());
   const restVector=relaxed[index].position.clone().sub(shoulder);
   const length=(arm.upper+arm.lower)*this.root.scale.x;
   const spreadYaw=-.08;
   let yaw=spreadYaw, wristLength=length*.994, lift=ready, height=0;
   let fingerYaw=spreadYaw,fingerDrop=0;

   if(attack){
    const target=attack.contact??attack.targetPoint;
    const relative=target.clone().sub(shoulder);
    const bear=Math.atan2(-relative.z,relative.x*side);
    // A near target is met with the fingers across the stroke. An outside
    // target is met farther along the open palm while the elbow stays extended.
    const distance=Math.max(.001,Math.hypot(relative.x,relative.z));
    const palmLength=.18*arm.hand.scale.y*this.root.scale.x;
    const vertical=jumpOffset?Math.min(length*.78,Math.max(0,-relative.y)*.76):0;
    const extended=length*.99;
    const horizontal=Math.sqrt(Math.max(.04,extended**2-vertical**2));
    const cosine=(distance**2+palmLength**2-horizontal**2)/(2*distance*palmLength);
    const across=Math.acos(T.MathUtils.clamp(cosine,Math.cos(2.38),Math.cos(.46)));
    const contactFingers=bear-across;
    const drop=jumpOffset?T.MathUtils.clamp(-relative.y*.62,0,.62):0;
    const contactRotation=this.flatHand(side,contactFingers,drop);
    const offset=new T.Vector3(0,-.18,.04).multiplyScalar(arm.hand.scale.y*this.root.scale.x)
     .applyQuaternion(contactRotation);
    const contactWrist=relative.sub(offset);
    const strikeYaw=Math.atan2(-contactWrist.z,side*contactWrist.x);
    const windYaw=spreadYaw-.20;
    const swing=T.MathUtils.smoothstep(attack.age,attack.prepare,attack.impact);
    const release=T.MathUtils.smoothstep(attack.age,attack.impact+.013,attack.duration);
    const finish=T.MathUtils.smoothstep(attack.age,attack.impact,attack.impact+.032);
    yaw=T.MathUtils.lerp(T.MathUtils.lerp(windYaw,strikeYaw,swing)+.22*finish,spreadYaw,release);
    height=T.MathUtils.clamp(contactWrist.y,jumpOffset?-length*.83:-.09,.09)*swing*(1-release);
    fingerDrop=drop*swing*(1-release);
    wristLength=T.MathUtils.lerp(wristLength,
     T.MathUtils.clamp(contactWrist.length(),length*(jumpOffset?.66:.982),length*.998),swing*(1-release));
    fingerYaw=T.MathUtils.lerp(T.MathUtils.lerp(spreadYaw,contactFingers,swing)+.19*finish,spreadYaw,release);
    lift=1-(1-ready)*release;
   }

   const pitch=jumpOffset?Math.sqrt(1-Math.min(1,(height/wristLength)**2)):1;
   const axis=new T.Vector3(side*Math.cos(yaw)*pitch,height/wristLength,-Math.sin(yaw)*pitch);
   const restLength=restVector.length();
   const extend=T.MathUtils.smoothstep(lift,0,.26);
   const raisedWrist=restVector.normalize().lerp(axis.normalize(),lift).normalize()
    .multiplyScalar(T.MathUtils.lerp(restLength,wristLength,extend)).add(shoulder);
   this.solveArm(arm,this.body.worldToLocal(raisedWrist));
   arm.elbow.updateWorldMatrix(true,false);
   const orientation=this.flatHand(side,fingerYaw,fingerDrop).slerp(relaxed[index].rotation,1-lift);
   arm.wrist.quaternion.copy(arm.elbow.getWorldQuaternion(new T.Quaternion()).invert().multiply(orientation));
  }
 }

 flatHand(side,yaw,drop=0){
  // The fingers and palm sit across the movement plane, open toward the camera.
  const finger=new T.Vector3(side*Math.cos(yaw),.025-drop,-Math.sin(yaw)).normalize();
  const localY=finger.clone().negate();
  const localX=new T.Vector3().crossVectors(localY,new T.Vector3(0,.96,.28)).normalize();
  const localZ=new T.Vector3().crossVectors(localX,localY);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(localX,localY,localZ));
 }

 setCosmeticGlove(id){
  if(!this.hero||this.cosmeticGlove===id)return;
  this.cosmeticGlove=id;
  for(const arm of this.arms){
   arm.hand.children[0].visible=!id;
   arm.cosmetic?.removeFromParent();
   arm.cosmetic=id?makeCosmeticGlove(id):null;
   if(arm.cosmetic)arm.hand.add(arm.cosmetic);
   if(arm.cuff)arm.cuff.visible=this.gloves&&!id;
  }
 }

 setGloves(active){
  if(this.gloves===active)return;
  this.gloves=active;
  for(const arm of this.arms){
   const palm=arm.hand.children[0];
   const size=1.72*Math.max(this.temporaryPalm??1,active?1.14:1);
   arm.hand.scale.set(size*arm.side,size,size);
   if(active&&!arm.cuff){
    arm.bareMaterial=palm.material;
    arm.gloveMaterial=palm.material.clone();
    arm.gloveMaterial.color.set('#ffbd59');
    arm.cuff=new T.Mesh(new T.CylinderGeometry(.078,.087,.103,12),material('#bc7144'));
    arm.cuff.position.y=.022;
    arm.wrist.add(arm.cuff);
   }
   if(arm.cuff){
    arm.cuff.visible=active&&!this.cosmeticGlove;
    palm.material=active?arm.gloveMaterial:arm.bareMaterial;
   }
  }
 }

 setTemporaryPalm(scale=1){
  if((this.temporaryPalm??1)===scale)return;
  this.temporaryPalm=scale;
  const size=1.72*Math.max(scale,this.gloves?1.14:1);
  for(const arm of this.arms)arm.hand.scale.set(size*arm.side,size,size);
 }

 handVolumes(side){
  const hand=this.arms[side>0?0:1].hand;
  hand.updateWorldMatrix(true,false);
  return handVolumes.map(({name,a,b,r})=>capsuleOn(hand,name,a,b,r));
 }

 torsoVolumes(airborne=false){
  const body=this.body;
  body.updateWorldMatrix(true,false);
  return [
   capsuleOn(body,'upper torso',new T.Vector3(0,.21,0),new T.Vector3(0,.38,0),this.kind==='normal'?.156:.206),
   capsuleOn(body,'shoulders',new T.Vector3(-.29*this.width,.37,0),new T.Vector3(.29*this.width,.37,0),this.kind==='normal'?.112:.127),
   ...(airborne?[capsuleOn(this.head,'head',new T.Vector3(0,.055,0),new T.Vector3(0,.165,0),this.kind==='heavy'?.205:.190)]:[]),
  ];
 }

 palmPose(){
  this.root.updateMatrixWorld(true);
  return this.arms.map(arm=>{
   const palm=arm.hand.localToWorld(new T.Vector3(0,-.18,.04));
   const tip=arm.hand.localToWorld(new T.Vector3(0,-.43,.04));
   const shoulder=arm.group.getWorldPosition(new T.Vector3());
   const elbow=arm.elbow.getWorldPosition(new T.Vector3());
   const wrist=arm.wrist.getWorldPosition(new T.Vector3());
   const bend=Math.acos(T.MathUtils.clamp(elbow.clone().sub(shoulder).normalize().dot(wrist.clone().sub(elbow).normalize()),-1,1));
   return {side:-arm.side,palm:palm.toArray(),fingerUp:tip.sub(palm).normalize().y,
    armBendDeg:bend*180/Math.PI,wristHeightDelta:wrist.y-shoulder.y,
    wrist:wrist.toArray(),shoulder:shoulder.toArray()};
  });
 }
 smokingPose(time,phase=0,style=0){
  const cycle=((time+phase)%TUNING.smoke.cycle)/TUNING.smoke.cycle;this.smokePhase=cycle;
  // Raise -> hold at mouth -> lower -> exhale; all actors use staggered phases.
  const lift=cycle<.22?T.MathUtils.smoothstep(cycle,0,.22):cycle<.40?1:cycle<.60?1-T.MathUtils.smoothstep(cycle,.40,.60):0;
  const hand=new T.Vector3(.74,.34,.25).lerp(new T.Vector3(.19,.83,.31),lift);
  this.solveArm(this.arms[1],hand);this.arms[1].wrist.rotation.y=-.25;this.arms[1].wrist.rotation.z=-.12;
  this.head.rotation.x=.045*lift;this.body.rotation.z=style===1?.055:style===2?-.035:0;
  this.arms[0].shoulder.rotation.set(style===2?-.25:.08,0,.12);this.arms[0].elbow.rotation.x=style===1?-.9:-.2;
  this.exhaling=cycle>.49&&cycle<.83;if(style===2&&cycle>.66&&cycle<.80){this.head.rotation.x=.10+Math.sin(time*18)*.055;this.body.rotation.x=.045;}
  // Keep the cigarette broadside to the normal approach angle, attached to the holding wrist.
  this.root.updateMatrixWorld(true);const wristQ=this.arms[1].wrist.getWorldQuaternion(new T.Quaternion()),rootQ=this.root.getWorldQuaternion(new T.Quaternion());this.cigarette.quaternion.copy(wristQ.invert().multiply(rootQ));
 }
 smokePoints(){this.root.updateMatrixWorld(true);return{tip:this.tip.getWorldPosition(new T.Vector3()),mouth:this.head.localToWorld(new T.Vector3(0,.05,.25)),exhaling:this.exhaling,phase:this.smokePhase};}
 palmPosition(side=1){const arm=this.arms[side>0?1:0];this.root.updateMatrixWorld(true);return arm.hand.localToWorld(new T.Vector3(0,-.18,.04));}
}
