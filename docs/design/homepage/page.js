const el = selector => document.querySelector(selector);
const modal=el('#modal'), content=el('#content'), menu=el('#menu'), nav=el('nav');
function expand(on){
  nav.classList.toggle('open',on);
  menu.setAttribute('aria-expanded',String(on));
  menu.setAttribute('aria-label',on?'Close menu':'Open menu');
}
menu.onclick=()=>expand(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))expand(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){expand(false);menu.focus()}});
function show(html){
  content.innerHTML=html;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  el('.close').focus({preventScroll:true});
}
el('.close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}};
function contact(booking){
  const message=booking?'Hello The Pause, I’d like to book a session. Could you share available times and fees?':'Hello The Pause, I have a question about your clinic.';
  show('<h2 id="title">'+(booking?'Book a session':'Get in touch')+'</h2><p>'+(booking?'Ask the clinic about available times and fees. Your appointment is confirmed directly by the clinic.':'Call or message The Pause with questions about our care, location or appointment options.')+'</p><a class="solid" rel="noopener noreferrer" target="_blank" href="https://wa.me/919560333537?text='+encodeURIComponent(message)+'">Message on WhatsApp</a><a class="outline" href="tel:+919560333537">Call +91 95603 33537</a><small>WhatsApp opens with a draft you can edit before sending. You can keep personal details for your session.</small>');
}
document.querySelectorAll('[data-book]').forEach(button=>button.onclick=()=>contact(true));
document.querySelectorAll('[data-contact]').forEach(button=>button.onclick=()=>contact(false));

const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const hero=el('.hero'), sound=el('.sound'), sceneButtons=[...document.querySelectorAll('.scenes button')];
const views=[...document.querySelectorAll('.scene')];
let selected=0;
function labelAudio(on){
  sound.setAttribute('aria-pressed',String(on));
  sound.lastElementChild.textContent=on?'Sound on':'Sound off';
}
sound.onclick=async()=>{
  try{labelAudio(await nature.toggle())}
  catch{nature.silence();labelAudio(false);sound.lastElementChild.textContent='Audio unavailable'}
};
function silence(){
  nature.silence();
  labelAudio(false);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
window.addEventListener('pagehide',silence);
function switchScene(index){
  if(selected===index)return;
  selected=index;
  hero.dataset.scene=index;
  views.forEach((img,i)=>{
    img.classList.toggle('active',index===i);
    sceneButtons[i].setAttribute('aria-pressed',String(index===i));
  });
  nature.change(index);
  const colors=['#c5d9e8','#e6c6c6','#cee0c9'];
  el('meta[name=theme-color]').setAttribute('content',colors[index]);
}
sceneButtons.forEach((button,index)=>button.onclick=()=>switchScene(index));

const rest=el('.rest'), timer=el('[role="timer"]'), finish=el('#finish'), quiet=el('#quiet');
const pageParts=[el('.wall'),el('#support'),el('#clinic'),el('#faq'),el('footer')];
const phrases=['Give yourself a moment to settle.','Notice a small detail in the distance.','Let your shoulders rest.','Listen for a sound nearby.','Take these last few seconds for yourself.','Your minute is complete.'];
let interval, until, previousScroll;
function tick(){
  const seconds=Math.max(0,Math.ceil((until-Date.now())/1000));
  timer.textContent=seconds===60?'1:00':'0:'+String(seconds).padStart(2,'0');
  el('#progress').style.strokeDashoffset=1-seconds/60;
  const phase=Math.floor((60-seconds)/12);
  if(el('.rest p').textContent!==phrases[phase])el('.rest p').textContent=phrases[phase];
  if(!seconds){clearInterval(interval);finish.textContent='Back to The Pause'}
}
function endRest(){
  clearInterval(interval);
  document.body.classList.remove('still');
  rest.hidden=true;
  silence();
  el('meta[name=theme-color]').content='#c5d9e8';
  window.scrollTo({top:previousScroll,behavior:'instant'});
  pageParts.forEach(section=>section.inert=false);
  quiet.focus({preventScroll:true});
}
finish.onclick=endRest;
el('header .logo').addEventListener('click',()=>{if(!rest.hidden)endRest()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!rest.hidden)endRest()});
quiet.onclick=()=>{
  previousScroll=window.scrollY;
  pageParts.forEach(section=>section.inert=true);
  document.body.classList.add('still');
  rest.hidden=false;
  finish.textContent='End early';
  until=Date.now()+60000;
  tick();
  interval=setInterval(tick,250);
  finish.focus({preventScroll:true});
};

if('IntersectionObserver' in window){
  const rise=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if(isIntersecting){target.classList.add('in');rise.unobserve(target)}
    });
  },{rootMargin:'0px 0px -5% 0px'});
  document.querySelectorAll('.split>div, #clinic .wrap>div').forEach(section=>{
    section.classList.add('reveal');
    rise.observe(section);
  });
}

// Three distant swifts. Wing beats break into long glides.
const sky=el('#swifts'), ink=sky.getContext('2d');
let W,H,ratio,frame,hasSky=true,last=0;
function resize(){
  W=sky.clientWidth;H=sky.clientHeight;ratio=Math.min(2,window.devicePixelRatio||1);
  sky.width=Math.round(W*ratio);sky.height=Math.round(H*ratio);
  ink.setTransform(ratio,0,0,ratio,0,0);
  fly();
}
new ResizeObserver(resize).observe(sky);
resize();
function drawSwift(x,y,s,angle,up){
  ink.save();ink.translate(x,y);ink.rotate(angle);ink.scale(s,s);
  const tip=up*4.4-2;
  ink.beginPath();ink.moveTo(-10,tip);
  ink.quadraticCurveTo(-4,tip*.9,0,0);
  ink.quadraticCurveTo(4,tip*.87,10,tip-1);
  ink.quadraticCurveTo(4,tip*.32,.6,1.3);
  ink.lineTo(-.4,2.3);ink.lineTo(-1,1.2);
  ink.quadraticCurveTo(-5,tip*.43,-10,tip);
  ink.fill();ink.restore();
}
function paint(now){
  if(rest.hidden||!hasSky||reduced.matches|| (W<=600&&H<=710))return;
  frame=requestAnimationFrame(paint);
  if(now-last<38)return;
  last=now;
  ink.clearRect(0,0,W,H);
  const t=now*.001;
  const small=W<930, unit=Math.min(W/1350,H/800);
  const x=W*(.845+.038*Math.sin(t*.12)), y=H*(.4+.038*Math.sin(.23*t));
  ink.fillStyle='rgba(39,53,54,.7)';
  const scale=small ? .55 : Math.max(.75,unit);
  for(let i=0;i<3;i++){
    const flap=Math.sin(t*14+i*3)*Math.pow(Math.max(0,Math.sin(.88*t+i*2)),3);
    const dx=scale*([0,44,73][i]+Math.sin(.51*t+i*2)*8);
    const dy=scale*([0,-33,-8][i]+Math.sin(.91*t+i*2)*6);
    drawSwift((small?W*(.115+.035*Math.sin(.25*t)):x)+dx,(small?H*.159:y)+dy,scale*[.85,1.15,.66][i],[-.24,.23,.16][i]+Math.sin(t*.8+i)*.15,flap-.36);
  }
}
function fly(){
  cancelAnimationFrame(frame);
  if(!rest.hidden&&hasSky&&!reduced.matches)frame=requestAnimationFrame(paint);
  else ink.clearRect(0,0,W,H);
}
reduced.addEventListener('change',fly);
new IntersectionObserver(entries=>{
  hasSky=entries[0].isIntersecting;
  if(!hasSky)silence();
  fly();
}).observe(hero);

document.querySelectorAll('.print').forEach(button=>{
  button.onclick=()=>{
    const image=button.querySelector('img');
    show('<h2 id="title" class="sr-only"></h2><img class="art-view" alt="">');
    el('#title').textContent=image.alt;
    el('.art-view').src=image.src;
  };
});
