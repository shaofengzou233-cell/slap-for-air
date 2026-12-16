import {LAST_STAGE} from './stage-config.js?v=21.0.0';
import {readChapter} from './chapter-progress.js?v=21.0.0';
import {careerNumber,careerTitle,compactCareer,readCareer} from './career.js?v=20.2.0';

const test=new URLSearchParams(location.search).get('test')==='1';
const get=id=>document.getElementById(id);
if(test)get('back').href='./?test=1&v=20.2.0';

function render(){
 const {palms,sources}=readCareer(test);
 const {current,next,remaining}=careerTitle(palms);
 const chapter=readChapter(test);
 const stars=Array.from({length:LAST_STAGE},(_,i)=>chapter.records[i+1]?.stars)
  .reduce((sum,n)=>sum+(Number.isInteger(n)?Math.max(0,Math.min(3,n)):0),0);
 get('palms').textContent=careerNumber(palms);
 get('sources').textContent=careerNumber(sources);
 get('title').textContent=current?.name??'还没有称号';
 get('next-title').textContent=next?'再打 '+careerNumber(remaining)+' 掌，解锁「'+next.name+'」':'已解锁全部称号';
 const meter=get('title-progress');
 meter.max=next?next.at-(current?.at??0):1;
 meter.value=next?palms-(current?.at??0):1;
 meter.setAttribute('aria-valuetext',next?'距离'+next.name+'还有'+careerNumber(remaining)+'掌':'全部称号已解锁');
 get('stars').textContent=careerNumber(stars)+' 颗';
 get('best-score').textContent=chapter.challengeBest.score==null?'—':careerNumber(chapter.challengeBest.score)+' 分';
 get('best-distance').textContent=chapter.challengeBest.distance==null?'—':careerNumber(chapter.challengeBest.distance)+' 米';
}
render();
void compactCareer(test).then(render);
addEventListener('pageshow',render);
addEventListener('storage',render);

