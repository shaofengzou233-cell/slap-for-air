import * as T from './vendor/three.r170.min.js';
import {TUNING} from './pace-config.js?v=7.0.0';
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
const palette={hero:{shirt:'#31b6b1',sleeve:'#31b6b1',skin:'#31b6b1',pants:'#31b6b1',hair:'#31b6b1'},normal:{shirt:'#c97648',sleeve:'#c97648',skin:'#d4a17c',pants:'#495264',hair:'#45423d'},heavy:{shirt:'#654e64',sleeve:'#654e64',skin:'#d2a07b',pants:'#333e50',hair:'#34373d'},bench:{shirt:'#71989c',sleeve:'#71989c',skin:'#ddb28b',pants:'#53606b',hair:'#b4b8ad'},queue:{shirt:'#e9bc61',sleeve:'#e9bc61',skin:'#b98565',pants:'#547779',hair:'#413b39'},chat:{shirt:'#a0b897',sleeve:'#a0b897',skin:'#dfad87',pants:'#625466',hair:'#664739'},staff:{shirt:'#284b70',sleeve:'#284b70',skin:'#dcaa85',pants:'#23364c',hair:'#303a42'}};
function armGeometry(key,upper,lower,colors){
 if(geometries.has(key))return geometries.get(key);
 const pos=[],skin=[],weights=[],rgb=[],uv=[],indices=[],rings=24,sides=14,L=upper+lower;
 for(let j=0;j<=rings;j++){const d=j/rings*L;const radius=(j===0?.175:j===rings?.079:.11+.045*Math.exp(-Math.pow((d-.17)/.2,2))-.012*Math.exp(-Math.pow((d-upper)/.12,2)))*(key==='arm-hero'?.67:1);const c=new T.Color(d<upper*.65?colors.sleeve:colors.skin);
  let blend=T.MathUtils.smoothstep(d,upper-.14,upper+.14),wrist=T.MathUtils.smoothstep(d,L-.13,L);
  for(let k=0;k<=sides;k++){const a=k/sides*Math.PI*2;pos.push(Math.cos(a)*radius,-d,Math.sin(a)*radius);skin.push(0,1,2,0);weights.push(1-blend,blend*(1-wrist),blend*wrist,0);rgb.push(c.r,c.g,c.b);uv.push(k/sides,j/rings);
   if(j<rings&&k<sides){const n=j*(sides+1)+k;indices.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);}
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();geometries.set(key,geo);return geo;
}
function makeHand(kind,skin){
 const g=new T.Group(),wide=kind==='hero'?1.72:.65;
 const shape=new T.Shape();shape.moveTo(-.065,0);shape.bezierCurveTo(-.13,-.08,-.14,-.16,-.105,-.23);shape.bezierCurveTo(-.06,-.26,.075,-.26,.11,-.22);shape.bezierCurveTo(.14,-.15,.11,-.04,.065,0);shape.closePath();
 const palm=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.055,bevelSize:.035,bevelThickness:.025,bevelSegments:3,curveSegments:8,steps:1}),material(skin));palm.position.z=-.03;g.add(palm);
 for(let i=0;i<4;i++){const l=[.19,.23,.21,.16][i],r=.033;const finger=new T.Mesh(new T.CapsuleGeometry(r,l-2*r,4,10),material(skin));finger.position.set(-.095+i*.064,-.22-l/2,0);finger.rotation.z=(i-1.5)*(kind==='hero'?.17:.065);g.add(finger);}
 const thumb=new T.Mesh(new T.CapsuleGeometry(.045,.10,4,10),material(skin));thumb.position.set(-.15,-.12,.015);thumb.rotation.z=-.65;g.add(thumb);bake(g,'hand-'+kind);g.scale.set(wide,wide,wide);return g;
}
function makeArm(kind,side,colors){
 const hero=kind==='hero',upper=hero?.50:.37,lower=hero?.48:.36,group=new T.Group();
 const shoulder=new T.Bone(),elbow=new T.Bone(),wrist=new T.Bone();shoulder.name='shoulder';elbow.name='elbow';wrist.name='wrist';elbow.position.y=-upper;wrist.position.y=-lower;shoulder.add(elbow);elbow.add(wrist);
 const mesh=new T.SkinnedMesh(armGeometry('arm-'+kind+(kind==='normal'?colors.shirt:''),upper,lower,colors),vertexMaterial);mesh.add(shoulder);group.add(mesh);mesh.bind(new T.Skeleton([shoulder,elbow,wrist]));mesh.frustumCulled=false;
 const hand=makeHand(kind,hero?'#ffab70':colors.skin);if(side<0)hand.scale.x*=-1;wrist.add(hand);
 return{group,shoulder,elbow,wrist,hand,upper,lower,side,mesh};
}
const down=new T.Vector3(0,-1,0);
export class Actor{
 constructor(kind='normal',variant=0){
  this.variant=variant;this.kind=kind;this.hero=kind==='hero';this.citizen=['bench','queue','chat'].includes(kind);this.colors=kind==='normal'?{...palette.normal,shirt:['#d29b38','#ad6458','#6d8da2'][variant%3],sleeve:['#d29b38','#ad6458','#6d8da2'][variant%3]}:palette[kind];const c=this.colors;this.root=new T.Group();this.root.name='actor-'+kind;
  this.rig=new T.Group();this.root.add(this.rig);this.body=new T.Group();this.body.position.y=this.hero?1.03:.85;this.rig.add(this.body);
  const broad=kind==='heavy'?1.35:this.hero?.67:kind==='normal'?[.92,1.02,1.12][variant%3]:1;this.width=broad;
  const profile=[[.23,-.12],[.29,-.08],[.32,.1],[.37,.38],[.29,.51],[.13,.56]].map(([x,y])=>new T.Vector2(x*broad,y));
  const torso=new T.Mesh(new T.LatheGeometry(profile,24),material(c.shirt));torso.scale.z=.7;this.body.add(torso);
  ell(this.body,0,.58,0,.10,.13,.10,c.skin);
  for(const side of [-1,1])ell(this.body,side*.35*broad,.43,0,this.hero?.115:.18,.115,this.hero?.12:.165,c.sleeve);
  if(this.hero){}
  else if(kind==='heavy'){ell(this.body,0,.33,.24,.28,.17,.065,'#e3c9a2');box(this.body,0,-.04,.2,.52,.09,.06,'#333641');}
  else if(kind==='normal'){box(this.body,0,.19,.23,.025,.52,.03,'#f4dfbb');box(this.body,-.2,.2,.24,.13,.13,.025,'#e3bb87');}
  else if(kind==='staff'){box(this.body,0,.34,.24,.05,.29,.02,'#deb65d');box(this.body,-.18,.33,.25,.15,.065,.02,'#f3e7c8');}
  else {box(this.body,0,.1,.225,.028,.48,.015,'#f6e4c4');if(kind==='chat'){const strap=box(this.body,.02,.17,.24,.055,.6,.03,'#624d42');strap.rotation.z=-.5;ell(this.body,.27,-.03,.21,.14,.19,.08,'#9b7761');}}
  bake(this.body,'body-'+kind+(kind==='normal'?c.shirt:''));
  this.head=new T.Group();this.head.position.set(0,.72,0);this.body.add(this.head);const headsize=this.hero?.255:kind==='heavy'?.26:.235;
  ell(this.head,0,.11,0,headsize,.295,.235,c.skin);
  // Smooth anonymous silhouettes: no gender-specific hair or facial features.
  if(kind==='staff'){ell(this.head,0,.35,0,.26,.075,.24,'#254c70');box(this.head,0,.32,.20,.36,.045,.18,'#244363');box(this.head,0,.37,.205,.08,.07,.02,'#e3c772');}
  
  if(kind==='heavy'){ell(this.head,0,-.01,.09,.20,.09,.14,'#51423e');}
  if(kind==='chat'){ell(this.head,.13,.19,-.18,.13,.16,.13,c.hair);}
  // No identifiable face or celebrity likeness; expression comes from pose.
  bake(this.head,'head-'+kind);
  this.arms=[-1,1].map(side=>{const arm=makeArm(kind,side,c);arm.group.position.set(side*.35*broad,.43,0);this.body.add(arm.group);return arm;});
  this.legs=[];
  for(const side of [-1,1]){
   const hip=new T.Group();hip.position.set(side*.16,.85,0);this.rig.add(hip);const thigh=new T.Group();hip.add(thigh);ell(thigh,0,-.19,0,this.hero?.105:.14,.28,this.hero?.11:.15,c.pants);bake(thigh,'thigh-'+kind);
   const knee=new T.Group();knee.position.y=-.36;hip.add(knee);const lower=new T.Group();knee.add(lower);ell(lower,0,-.19,0,this.hero?.09:.115,.27,this.hero?.095:.12,c.pants);ell(lower,0,-.41,.08,.15,.10,.24,this.hero?c.skin:'#53606b');if(!this.hero)box(lower,0,-.465,.08,.28,.035,.4,'#727c78');bake(lower,'shin-'+kind);this.legs.push({hip,knee,side});
  }
  this.prop=new T.Group();this.root.add(this.prop);
  if(!this.citizen&&!this.hero&&kind!=='staff'){
   this.cigarette=new T.Group();
   // Deliberately readable at phone distance: white body, ochre filter, dark ash, bright tip.
   box(this.cigarette,.055,-.13,.045,.105,.090,.090,'#c18a45');box(this.cigarette,.245,-.13,.045,.285,.085,.086,'#fffdf0');box(this.cigarette,.395,-.13,.045,.025,.090,.090,'#665d56');box(this.cigarette,.412,-.13,.045,.018,.095,.095,'#ff8b3e');bake(this.cigarette,'cigarette-v5');
   this.tip=new T.Object3D();this.tip.position.set(.42,-.13,.045);this.cigarette.add(this.tip);this.arms[1].wrist.add(this.cigarette);

  }
  if(kind==='chat'){box(this.prop,.17,1.18,.32,.15,.24,.035,'#344b5d');bake(this.prop,'phone');}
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
 pose(time,{run=0,lean=0,prepared=0,prepSide=1,attack=null,target=null,affected=false,recover=0,activity='',thank=0,hitAge=-1,hitSide=1,heavy=false,sit=0,staff=0}={}){
  const phase=time*(run>1.1?17:14),walk=Math.sin(phase)*Math.min(1,run);
  this.rig.position.set(0,run*Math.abs(Math.sin(phase))*.035,0);this.rig.rotation.set(0,0,-lean*.075);this.body.rotation.set(run>1.1?.19:run*.065,0,0);this.body.position.y=this.hero?1.03:.85;this.head.rotation.set(0,0,0);
  for(const leg of this.legs){leg.hip.rotation.set(walk*.52*leg.side,0,0);leg.knee.rotation.x=Math.max(0,-walk*leg.side)*.62;}
  for(const arm of this.arms){arm.shoulder.rotation.set(-walk*.57*arm.side,0,arm.side*(this.hero?.16:.08));arm.elbow.rotation.set(this.hero?-.38-Math.max(0,walk*arm.side)*.30:-.28,0,0);arm.wrist.rotation.set(this.hero?.55:0,this.hero?arm.side*.25:0,0);}
  if(this.cigarette?.visible){this.smokingPose(time,0);}
  if(this.citizen){
   if(affected){this.solveArm(this.arms[0],new T.Vector3(-.10,.67,.24));this.head.rotation.set(.10,0,-.08);this.body.rotation.z=.05;}
   if(recover>0&&recover<1){const v=1-recover;this.arms[0].shoulder.rotation.x=-.95*v;this.arms[0].elbow.rotation.x=-1.45*v;this.head.rotation.x=.1*v;}
   if(activity==='chat'&&!affected){this.arms[1].shoulder.rotation.z=-.3;this.arms[1].elbow.rotation.x=-.7+.12*Math.sin(time*2);this.head.rotation.y=.15*Math.sin(time);}
   if(thank>0){this.arms[1].shoulder.rotation.set(.1,0,-1.8);this.arms[1].elbow.rotation.x=-.5;this.arms[1].wrist.rotation.z=Math.sin(time*8)*.2;this.head.rotation.x=Math.sin(thank*Math.PI)*.13;}
   if(sit>0){this.body.position.y-=.4*sit;for(const leg of this.legs){leg.hip.position.y=.85-.4*sit;leg.hip.rotation.x=-Math.PI/2*sit;leg.knee.rotation.x=Math.PI/2*sit;}}
  }
  if(staff){this.arms[0].shoulder.rotation.set(-.7,0,.75);this.arms[0].elbow.rotation.x=-.5;this.arms[1].shoulder.rotation.set(-1.15,0,-.25);this.arms[1].elbow.rotation.x=-.5;this.head.rotation.x=.05*Math.sin(time*2);}
  if(prepared&&!attack){const arm=this.arms[prepSide>0?1:0];this.body.rotation.y=-prepSide*.33*prepared;arm.shoulder.rotation.set(.5*prepared,0,-prepSide*.85*prepared);arm.elbow.rotation.x=-.9;this.head.rotation.y=prepSide*.2*prepared;}
  if(attack&&target){
   const {age,impact,duration,prepare,heavy}=attack,side=attack.poseSide??attack.side,arm=this.arms[(attack.armSide??side)>0?1:0];const wind=Math.min(age/prepare,1),swing=T.MathUtils.clamp((age-prepare)/(impact-prepare),0,1),after=T.MathUtils.clamp((age-impact)/(duration-impact),0,1);const ease=swing*swing;
   const strength=heavy?1:.58;this.body.rotation.y=age<impact?T.MathUtils.lerp(-side*.58*strength,side*.32*strength,ease):side*.32*strength*(1-after);this.body.rotation.z=-side*.06*strength*Math.sin(Math.min(age/impact,1)*Math.PI);this.head.rotation.y=-this.body.rotation.y*.55;
   this.root.updateMatrixWorld(true);const local=this.body.worldToLocal(target.clone());const toward=local.clone().sub(arm.group.position).normalize();local.addScaledVector(toward,-.22);
   const windPoint=new T.Vector3(side*(heavy?1.08:.82),.50,-(heavy?.72:.36));
   let handGoal;if(age<prepare){handGoal=windPoint.clone().lerp(new T.Vector3(side*.72,-.15,.12),1-wind);}else if(age<impact){handGoal=windPoint.clone().lerp(local,ease);}else if(after<.23){handGoal=local.clone();handGoal.x-=side*after*1.15;}else{handGoal=local.clone().lerp(new T.Vector3(side*.48,-.35,.15),(after-.23)/.77);}
   this.solveArm(arm,handGoal);arm.wrist.rotation.y=side*(age>=impact?.45:.15);this.arms[(attack.armSide??side)>0?0:1].shoulder.rotation.x=.3*strength;
  }
  if(hitAge>=0){const k=hitAge<.07?Math.sin(hitAge/.07*Math.PI/2):Math.exp(-(hitAge-.07)*3.3),bodyK=T.MathUtils.smoothstep(hitAge,0,.11)*k;this.head.rotation.z=-hitSide*k*(heavy?.47:.26);this.head.rotation.y=hitSide*k*.28;this.body.rotation.z=-hitSide*bodyK*(heavy?.38:.19);this.body.rotation.x=-bodyK*.13;for(const arm of this.arms){arm.shoulder.rotation.z=arm.side*(.2+bodyK*.8);arm.elbow.rotation.x=-.4;}for(const leg of this.legs){leg.hip.rotation.x=hitAge>.105?Math.sin(hitAge*9)*.35:0;}}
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
