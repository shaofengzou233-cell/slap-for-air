import {T,ball,box,mergeColored} from '../world.js?v=18.0.0';
import {gloveShell} from '../glove-shell.js?v=17.1.0';

const {smoothstep,clamp}=T.MathUtils;
function softUnion(a,b,k){
 const seam=Math.max(0,k-Math.abs(a-b));
 return Math.min(a,b)-seam*seam/(4*k);
}

// Join the fingers to one soft palm, following the existing contact capsules.
function handField(x,y,z){
 let field=(Math.hypot(x/.143,(y+.155)/.144,z/.066)-1)*.066;
 const wrist=(Math.hypot(x/.073,(y+.027)/.086,z/.055)-1)*.055;
 field=softUnion(field,wrist,.032);
 function digit(ax,ay,bx,by,radius,blend){
  const dx=bx-ax,dy=by-ay;
  const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
  const gap=Math.hypot(x-ax-dx*t,y-ay-dy*t,z-.014*t*t)-radius*(1-.09*t);
  field=softUnion(field,gap,blend);
 }
 digit(-.087,-.214,-.131,-.377,.037,.024);
 digit(-.032,-.238,-.042,-.416,.038,.023);
 digit(.031,-.228,.042,-.398,.037,.023);
 digit(.088,-.208,.123,-.35,.034,.026);
 digit(-.096,-.102,-.19,-.18,.046,.035);
 return field;
}

function sculptHero(hero){
 const mesh=hero.surface;
 const geometry=mesh.geometry.clone();
 const {position,normal,skinIndex,skinWeight}=geometry.attributes;
 // Offset the original continuous skin by bone weight, keeping the joint pivots.
 for(let i=0;i<position.count;i++){
  let offset=0,head=0;
  for(let k=0;k<4;k++){
   const bone=skinIndex.getComponent(i,k),weight=skinWeight.getComponent(i,k);
   offset+=weight*(bone===1?.034:bone===0?.019:bone<8?.018:.016);
   if(bone===1)head+=weight;
  }
  const foot=smoothstep(position.getY(i),-.01,.13);
  position.setXYZ(i,position.getX(i)+normal.getX(i)*offset,
   position.getY(i)+normal.getY(i)*offset*(1-.64*head)*foot,
   position.getZ(i)+normal.getZ(i)*offset);
 }
 geometry.computeBoundingSphere();
 mesh.geometry=geometry;
 mesh.material=new T.MeshPhongMaterial({color:0x1dc5b2,shininess:30,specular:0x365755});
 const palm=gloveShell('sprint-palm',[],{
  field:handField,base:new T.Color('#ffb06e'),resolution:[42,52,22],
 });
 const rubber=new T.MeshPhongMaterial({color:'#ffad64',shininess:24,specular:0x503022});
 for(const arm of hero.arms){
  const hand=arm.hand.children[0];
  hand.geometry=palm;
  hand.material=rubber;
  const band=new T.Mesh(new T.TorusGeometry(.064,.014,8,28),new T.MeshPhongMaterial({color:'#fff2ce'}));
  band.rotation.x=Math.PI/2;
  band.position.y=.012;
  band.scale.y=.82;
  arm.hand.add(band);
 }
}

const outfits=new Map();
export function dress(actor,style){
 if(!outfits.has(style)){
  const hat=new T.Group(),clothes=new T.Group();
  if(style===0){
   ball(hat,0,.282,-.027,.259,.141,.241,'#3e2b31');
   ball(hat,-.075,.301,.125,.184,.109,.135,'#4d353a');
   for(const x of [-.205,.205])ball(hat,x,.19,-.051,.041,.102,.123,'#3e2b31');
   box(clothes,0,.405,.157,.204,.09,.043,'#f9e8cc');
   box(clothes,0,.26,.195,.043,.245,.032,'#253859');
  }else if(style===1){
   ball(hat,0,.255,0,.252,.17,.24,'#204c74');
   ball(hat,0,.229,.205,.245,.034,.176,'#28638a');
   ball(hat,0,.427,0,.044,.022,.044,'#ffe7a7');
   for(const y of [.16,.23])box(clothes,0,y,.195,.36,.036,.035,'#fff0b5');
  }else{
   ball(hat,0,.27,0,.25,.16,.24,'#733f2b');
   ball(hat,0,.34,-.16,.136,.118,.125,'#633426');
   ball(clothes,0,.43,-.128,.24,.141,.165,'#854434');
   for(const x of [-.084,.084])box(clothes,x,.346,.205,.018,.17,.025,'#fffadf');
  }
  mergeColored(hat);mergeColored(clothes);
  outfits.set(style,{hat,clothes});
 }
 const {hat,clothes}=outfits.get(style);
 actor.head.add(hat.clone());
 actor.body.add(clothes.clone());
 actor.body.scale.x=1;
 if(style===2)actor.root.scale.set(1.24,1.07,1.08);
 if(style===1)actor.root.scale.set(1.03,.97,1.02);
}

function sunlight(world){
 const material=world.stationTemplate.segment.children.find(o=>o.isMesh).material;
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 stationPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\nstationPos=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 stationPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(stationPos.y<.052 && stationPos.y>-.01 && abs(stationPos.x)<6.29){
    float a=fract((stationPos.z-.63*stationPos.x)/10.);
    float b=fract(stationPos.x/4.+.06);
    float light=smoothstep(.0,.09,a)*(1.-smoothstep(.71,.79,a))*smoothstep(.02,.09,b)*(1.-smoothstep(.91,.98,b));
    float gradient=1.-smoothstep(-6.,7.,stationPos.x);
    float warm=light*(.44+.56*gradient);
    float seam=min(abs(fract(stationPos.x/2.2)-.5),abs(fract(stationPos.z/2.2)-.5));
    diffuseColor.rgb=mix(vec3(.35,.435,.49),vec3(.88,.75,.55),warm)*(.79+.31*diffuseColor.r);
    diffuseColor.rgb*=.9+.1*smoothstep(.0,.012,seam);
   }`);
 };
 material.customProgramCacheKey=()=>'sprint-glass';
 const shadow=world.shadows;
 shadow.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 ovalUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\novalUV=uv;');
  shader.fragmentShader='varying vec2 ovalUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(.05,.5,length(ovalUV-.5));\n#include <opaque_fragment>');
 };
 shadow.material.opacity=.44;
 shadow.geometry.scale(1.75,1.22,1);
}

function station(world){
 const scenery=new T.Group();
 // Group decorative structures by bay so distant ones can be culled.
 for(let i=0;i<11;i++){
  const bay=new T.Group(),z=-24*i;
  for(let j=0;j<4;j++){
   const at=z-j*6;
   box(bay,-9.5,2.2,at,.16,6.4,.18,'#aac1cd');
   box(bay,-9.48,3.45,at-3,.12,.12,6,'#94b7c6');
   box(bay,-9.48,1.38,at-3,.12,.14,6,'#94b7c6');
   const green=j%2?'#9dcc87':'#72b09b';
   ball(bay,-13-j%2,1.1,at,2.8,2.55+(j%3)*.54,3.8,green);
   box(bay,-20,1.4,at,4,5+(i+j)%5,5.8,'#adc9d8');
  }
  for(const side of [-1,1]){
   box(bay,side*7.7,5.85,z-12,.22,.3,24,'#acc4cf');
   box(bay,side*7.7,3.5,z-12,.24,5.1,.22,'#c5d5da');
  }
  mergeColored(bay);scenery.add(bay);
 }
 world.stage.add(scenery);
 for(const d of [14,63,107,155,195])world.noSmoking(-5.74,4-d);
 world.boostMarker.parent.position.z=4-155;
 world.finishSign.position.z=-210;
 world.lookBackSign.visible=false;
 // Keep the ceiling continuous above the distant train.
 for(const roof of world.roof.children){
  for(const side of [-1,1]){
   box(roof,side*6.8,6.94,-12,3.1,.12,24,'#d6e3e9');
   box(roof,side*3.9,6.86,-12,2.1,.12,24,'#d8e5ea');
  }
 }
}

export function setLook(world){
 const {scene,hero,renderer}=world;
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
 scene.background.set('#cfebfb');
 scene.fog.color.set('#e8f4ff');
 scene.fog.near=17;scene.fog.far=42;
 const sky=scene.children.find(l=>l.isHemisphereLight);
 sky.color.set('#f3fcff');sky.groundColor.set('#b3b9cb');sky.intensity=1.85;
 const sun=scene.children.find(l=>l.isDirectionalLight);
 sun.color.set('#fff1d6');sun.position.set(-7,11,1.9);sun.intensity=2.1;
 const rim=new T.DirectionalLight('#c9f9ff',1.32);
 rim.position.set(5,3,-8);scene.add(rim);
 sculptHero(hero);
 sunlight(world);
 station(world);
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d'),puff=ctx.createRadialGradient(32,32,0,32,32,31);
 puff.addColorStop(0,'#ffffffdf');puff.addColorStop(.48,'#eff3f794');puff.addColorStop(1,'#d1dfeb00');
 ctx.fillStyle=puff;ctx.fillRect(0,0,64,64);
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 world.smokeBatch.material.map.dispose();
 world.smokeBatch.material.map=texture;
}

export function aim(world,player,kick,boost){
 const {camera}=world;
 const tall=camera.aspect<.85;
 const lateral=player.x*.42+Math.sign(player.x)*Math.max(0,Math.abs(player.x)-2)*.43;
 const height=tall?8.2:6.1;
 const back=tall?7.45:6.8;
 const fov=(tall?68:56)+boost*3-kick*1.45;
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
 camera.position.set(lateral+world.cameraKick,height,player.z+back);
 camera.lookAt(lateral, .48,player.z-(tall?4.1:5.3));
}
