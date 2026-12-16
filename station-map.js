const chapters=[
 [1,5,'第一章','清风站台','#a4e8ce','#e2f7d7'],
 [6,10,'第二章','行李通道','#ffe1ad','#fff1cc'],
 [11,20,'第三章','站厅突围','#b3def0','#d4f4ec'],
 [21,30,'第四章','地下换乘','#96c5d6','#cfe9f3'],
 [31,35,'第五章','雨天站台','#99bbde','#d7e0fa'],
 [36,40,'第六章','春运高峰','#ffc9ab','#ffecb1']
];
const points=[[49,85],[163,114],[292,83],[245,181],[91,181],[61,258],[179,279],[297,254],[239,352],[90,350]];
const train='<path d="M0 30Q8 5 38 5H132V32H0Z" fill="#fff"/><path d="M10 19Q22 8 35 8H45L37 19Z" fill="#35637b"/><path stroke="#ec8351" stroke-width="3" d="M4 25H132"/><path stroke="#658da3" stroke-width="8" stroke-dasharray="11 5" d="M51 15H132"/><path stroke="#558396" stroke-width="4" d="M0 34H132"/>';
const luggage='<path d="M14 18V4H29V18" fill="none" stroke="#8d725f" stroke-width="4"/><rect x="2" y="14" width="40" height="42" rx="8" fill="#e59354"/><path d="M11 14V56M33 14V56" stroke="#ffde8b" stroke-width="4"/><circle cx="9" cy="58" r="4" fill="#77605a"/><circle cx="34" cy="58" r="4" fill="#77605a"/>';
function scene(i,h){
 const footer=h-60;
 const art=[
  '<circle cx="42" cy="27" r="19" fill="#fff5bd"/><g transform="translate(247,9) scale(.85)">'+train+'</g>',
  '<g transform="translate(16,1) rotate(-10 21 30) scale(.72)">'+luggage+'</g><g transform="translate(297,1) rotate(11 21 30) scale(.83)">'+luggage+'</g>',
  '<path d="M0 43L76 6V44H0M360 43L284 6V44H360" fill="#6597af"/><path d="M0 32L76 0M360 32L284 0" stroke="#fff" stroke-width="6"/><g transform="translate(252,305) scale(.85)">'+train+'</g>',
  '<path d="M0 66V0H360V66L309 22H51Z" fill="#49748d"/><path d="M0 245L126 46H234L360 245M0 320L115 165H245L360 320" stroke="#6092a7" stroke-width="9" opacity=".38" fill="none"/><path d="M0 72L80 0M360 72L280 0M0 161L61 83M360 161L299 83" stroke="#eaffff" stroke-width="6"/><path d="M6 221l28 13-28 13m22-26 28 13-28 13" stroke="#fff" stroke-width="7" fill="none"/>',
  '<path fill="#f4f9ff" d="M5 33a12 12 0 0 1 14-13 18 18 0 0 1 35 2 12 12 0 0 1 11 18H12ZM284 39a12 12 0 0 1 15-14 19 19 0 0 1 36-2 11 11 0 0 1 13 16Z"/><path stroke="#fff" stroke-width="3" stroke-linecap="round" d="'+Array.from({length:40},(_,n)=>'M'+(n*97%362)+' '+(42+n*61%176)+'l-5 11').join('')+'"/><ellipse cx="172" cy="175" rx="43" ry="11" fill="#84b6e1"/><ellipse cx="172" cy="174" rx="25" ry="6" stroke="white" fill="none"/>',
  '<g transform="translate(248,14) scale(.94)">'+train+'</g><path fill="none" stroke="#fff" stroke-width="2" d="M0 0Q38 35 109 0"/><path d="M6 7l19 7-15 13M29 15l20 1-10 15M54 16l22-5-6 18" fill="#eb7852"/><g transform="translate(310,142) scale(.84)">'+luggage+'</g>'
 ];
 return art[i]+'<g opacity=".55" fill="#fff"><circle cx="18" cy="'+footer+'" r="6"/><circle cx="339" cy="'+(footer-9)+'" r="5"/><circle cx="331" cy="'+(footer+8)+'" r="3"/></g>';
}
const words='one two three four five six seven eight nine ten'.split(' ');
export function buildMap(container){
 const nodes=[];
 for(const [i,[first,last,chapter,title,top,bottom]] of chapters.entries()){
  const group=document.createElement('section'),height=last-first===4?230:403;
  group.className='route-zone';group.style.background='linear-gradient('+top+','+bottom+')';
  group.style.aspectRatio='360 / '+height;
  const path='M49 85 C95 85 105 114 163 114 S240 83 292 83 C350 83 350 181 245 181 S153 181 91 181'+
   (height>300?' C-6 181 2 258 61 258 S117 279 179 279 S254 254 297 254 C355 254 345 352 239 352 L90 350':'');
  group.innerHTML='<svg viewBox="0 0 360 '+height+'" aria-hidden="true"><g opacity=".86">'+scene(i,height)+'</g>'+
    '<g fill="none" stroke-linecap="round"><path d="'+path+'" stroke="#fff" stroke-width="19"/><path d="'+path+'" stroke="#7da7ac" stroke-width="13"/><path d="'+path+'" stroke="#fff" stroke-width="2.5" stroke-dasharray="6 8"/></g></svg>'+
    '<h3>'+chapter+' · '+title+'</h3><div class="level-picker" role="group" aria-label="'+chapter+'"></div>';
  for(let n=first;n<=last;n++){
   const [x,y]=points[n-first],b=document.createElement('button');
   b.type='button';b.id='choose-'+(words[n-1]||n);
   b.style.left=x/3.6+'%';b.style.top=y*100/height+'%';
   b.innerHTML='<b>'+n+'</b><small></small>';
   group.lastElementChild.append(b);nodes.push(b);
  }
  container.append(group);
 }
 return nodes;
}
export function centerStage(button){
 const view=document.getElementById('stage-map'),rect=button.getBoundingClientRect();
 view.scrollTop+=rect.top+rect.height/2-view.getBoundingClientRect().top-view.clientHeight/2;
}
