(()=>{

const $=s=>document.getElementById(s), film=$('film'),stage=$('stage'),paper=$('paper'),stack=$('stack'),nav=$('controls'),play=$('play'),dots=$('dots');
const album=$('album');
const note=$('fullNote'), readNote=$('readNote');
let resumeAfterNote=false;
const times=[0,133,259,411,563],names=['Birthday card','Photo album','Postcard','Lace portraits','Locket'];
let clean=true;
let songFrame=0;
function videoPos(){
 const t=Math.max(0,Math.min(563,film.currentTime*30));
 const i=Math.floor(t);
 return offsets[i]+(offsets[i+1]-offsets[i])*(t-i);
}
function followSong(){
 if(!requested||manual||film.paused)return;
 render(videoPos());
 songFrame=requestAnimationFrame(followSong);
}
$('mode').onclick=()=>{
 clean=!clean;album.classList.toggle('clean',clean);
 $('mode').textContent=clean?'Portrait view':'Scrapbook view';

};
let y=0,start=null,manual=true,done=false,requested=false;
const limit=n=>Math.min(2304,Math.max(0,n));
let current=-1;
function render(pos){
 y=limit(pos);
 readNote.hidden=false;
 stack.style.transform='translate3d(0,'+(-100*y/2880)+'%,0)';
 if(current===Math.round(y/576))return;
 current=Math.round(y/576);
 [...dots.children].forEach((el,i)=>el.setAttribute('aria-current',String(i===Math.round(y/576))));
}
function controls(label){
 nav.hidden=false;play.querySelector('span').textContent=label;
}
function pause(){
 requested=false;film.pause();cancelAnimationFrame(songFrame);
 if(!manual)render(videoPos());
 controls('Resume');
}
function browse(pos){
 if(!film.paused||requested)pause();

 if(!manual||done||play.querySelector('span').textContent!=='Play from here')controls('Play from here');
 manual=true;done=false;paper.hidden=false;render(pos);
}
function page(i){stopRoll();rollTo(576*i,160)}
names.forEach((name,i)=>{
 const button=document.createElement('button');button.setAttribute('aria-label',name);button.title=name;button.onclick=()=>page(i);dots.append(button);
});
function frameAt(pos){
 const i=Math.round(pos/576);
 if(Math.abs(pos-i*576)<2)return times[i];
 return offsets.findIndex(v=>v>=pos);
}
async function toggle(){
 stopRoll();
 if(!done&&(requested||!film.paused)){pause();return}
 if(done)browse(0);
 if(manual)film.currentTime=Math.max(0,frameAt(y))/30;
 requested=true;nav.hidden=true;
 try{await film.play();if(requested){manual=false;followSong()}}
 catch(e){if(requested){requested=false;controls('Try again')}}
}
film.onended=()=>{cancelAnimationFrame(songFrame);requested=false;done=true;paper.hidden=false;render(2304);controls('Replay')};

play.onclick=toggle;render(0);
const surface=album.querySelector('main');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let raf=0,goal=0,previous=0;
function stopRoll(){
 cancelAnimationFrame(raf);raf=0;goal=y;
}
function rollTo(value,decay=115){
 goal=limit(value);
 if(reduced){browse(goal);return}
 if(raf)return;
 previous=performance.now();
 function step(now){
  const dt=Math.max(0,now-previous);previous=now;
  const next=goal+(y-goal)*Math.exp(-dt/decay);
  if(Math.abs(next-goal)<0.12){browse(goal);raf=0;return}
  browse(next);raf=requestAnimationFrame(step);
 }
 raf=requestAnimationFrame(step);
}
surface.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||e.target.closest("button"))return;
 stopRoll();
 surface.setPointerCapture(e.pointerId);
 start={py:e.clientY,last:e.clientY,t:e.timeStamp,y,drag:false,v:0};
};
surface.onpointermove=e=>{
 if(!start||!e.isPrimary)return;
 const delta=start.py-e.clientY;
 if(!start.drag&&Math.abs(delta)<4)return;
 if(!start.drag)start.y=manual?y:videoPos();
 const scale=720/stage.getBoundingClientRect().width;
 const dt=Math.max(4,e.timeStamp-start.t);
 const speed=(start.last-e.clientY)*scale/dt;
 start.v=start.drag?start.v*.45+speed*.55:speed;
 start.last=e.clientY;start.t=e.timeStamp;start.drag=true;
 browse(start.y+delta*scale);
};
surface.onpointerup=e=>{
 if(!start||!e.isPrimary)return;
 const s=start;start=null;
 if(!s.drag){toggle();return}
 if(!reduced&&e.timeStamp-s.t<80&&Math.abs(s.v)>.05)
  rollTo(y+Math.max(-5,Math.min(5,s.v))*185,185);
};
surface.onpointercancel=()=>start=null;
album.addEventListener('wheel',e=>{
 if(note.open)return;
 if(e.ctrlKey||!e.deltaY||start)return;
 e.preventDefault();
 const scale=e.deltaMode===2?576:(e.deltaMode===1?18:1)*720/stage.getBoundingClientRect().width;
 const delta=e.deltaY*scale;
 const base=raf&&(goal-y)*delta>0?goal:(manual?y:videoPos());
 rollTo(base+delta,Math.abs(e.deltaY)<40?38:95);
},{passive:false});
album.onkeydown=e=>{
 if(note.open)return;
 const keys={ArrowDown:96,ArrowUp:-96,ArrowRight:576,ArrowLeft:-576,PageDown:576,PageUp:-576};
 if(e.key in keys){e.preventDefault();rollTo((raf?goal:y)+keys[e.key])}
 else if(e.key==='Home'||e.key==='End'){e.preventDefault();rollTo(e.key==='Home'?0:2304)}
 else if((e.key===' '||e.key==='Enter')&&!e.target.closest('button')){e.preventDefault();toggle()}
};
document.onvisibilitychange=()=>{if(document.hidden&&!film.paused)pause()};

readNote.onclick=()=>{
 stopRoll();
 resumeAfterNote=requested||!film.paused;
 if(resumeAfterNote)pause();
 note.showModal();
};
note.onclose=()=>{
 if(resumeAfterNote&&album.open&&!document.hidden)toggle();
 resumeAfterNote=false;
};
const opener=$('openBook');
opener.onclick=()=>{
 if(album.open)return;
 if(treeRAF){cancelAnimationFrame(treeRAF);treeRAF=0}
 album.showModal();
 stage.focus({preventScroll:true});
 if(!reduced)toggle();
};
$('backCard').onclick=()=>album.close();
album.onclose=()=>{
 stopRoll();start=null;
 if(requested||!film.paused)pause();
 manual=true;done=false;paper.hidden=false;render(0);
 controls('Play with sound');
 if(!reduced&&!treeRAF&&played)treeRAF=requestAnimationFrame(treeFrame);
 opener.focus({preventScroll:true});
};

})();