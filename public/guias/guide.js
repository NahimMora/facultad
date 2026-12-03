(function(){
'use strict';
const KEY=document.body.dataset.key||'guia';
const store={
  get(k,d){try{const v=localStorage.getItem(KEY+':'+k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(KEY+':'+k,JSON.stringify(v))}catch(e){}}
};
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- cuenta regresiva ---------- */
const examAt=new Date(document.body.dataset.exam||'');
const leftEl=$('#left');
function tick(){
  if(!leftEl||isNaN(examAt))return;
  const ms=examAt-Date.now();
  if(ms<=0){leftEl.innerHTML='Hoy es el día<small>¡éxitos!</small>';return}
  const h=Math.floor(ms/36e5),m=Math.floor(ms%36e5/6e4);
  leftEl.innerHTML=h>=48?Math.floor(h/24)+' días<small>y '+(h%24)+' h para el final</small>':h+' h '+String(m).padStart(2,'0')+' min<small>para el final</small>';
}
tick();setInterval(tick,30000);

/* ---------- progreso por módulo ---------- */
const mods=$$('section.mod[data-short]');
let done=new Set(store.get('done',[]));
mods.forEach((sec,idx)=>{
  const next=mods[idx+1];
  const end=document.createElement('div');end.className='mod-end';
  const b=document.createElement('button');b.type='button';b.className='got';b.dataset.m=sec.id;
  end.appendChild(b);
  const a=document.createElement('a');
  if(next){a.href='#'+next.id;a.textContent='Seguir con '+(next.dataset.short||next.id.toUpperCase())+' →'}
  else{a.href='#dev';a.textContent='Pasar a desarrollo →'}
  end.appendChild(a);
  sec.appendChild(end);
  b.addEventListener('click',()=>{done.has(sec.id)?done.delete(sec.id):done.add(sec.id);store.set('done',[...done]);paint()});
});
function paint(){
  $$('.got').forEach(b=>{const on=done.has(b.dataset.m);b.setAttribute('aria-pressed',on);b.textContent=on?'✓ Lo tengo':'Ya lo tengo'});
  $$('.rail a[href^="#m"]').forEach(a=>a.classList.toggle('done',done.has(a.getAttribute('href').slice(1))));
  const n=mods.filter(s=>done.has(s.id)).length;
  const bar=$('#meter');if(bar)bar.style.width=(n/mods.length*100)+'%';
  const p=$('#prog');if(p)p.innerHTML=n===mods.length?'<b>Los '+mods.length+' módulos listos.</b> Ahora el simulacro.':'<b>'+n+' de '+mods.length+'</b> módulos marcados como "lo tengo".';
}
paint();

/* ---------- módulo actual en el riel ---------- */
const railLinks=new Map($$('.rail a[href^="#"]').map(a=>[a.getAttribute('href').slice(1),a]));
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){railLinks.forEach(a=>a.classList.remove('here'));const a=railLinks.get(e.target.id);if(a){a.classList.add('here');if(innerWidth<1080)a.scrollIntoView({block:'nearest',inline:'center',behavior:reduce?'auto':'smooth'})}}})},{rootMargin:'-30% 0px -60% 0px'});
  [...mods,...$$('.big-section')].forEach(s=>io.observe(s));
}

/* ---------- sellos: verdadero o falso ---------- */
const probeState=store.get('probes',{});
$$('.probe').forEach((pr,idx)=>{
  const id=pr.closest('section')?.id+'-'+idx;
  const ans=pr.dataset.ans;
  const why=$('.why',pr);if(why)why.hidden=true;
  const pb=document.createElement('div');pb.className='pb';pb.setAttribute('role','group');pb.setAttribute('aria-label','Elegí verdadero o falso');
  [['V','Verdadero'],['F','Falso']].forEach(([v,t])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.addEventListener('click',()=>{probeState[id]=v;store.set('probes',probeState);reveal(true)});pb.appendChild(b)});
  pr.insertBefore(pb,why);
  function reveal(anim){
    const pick=probeState[id];pr.classList.add('answered');pb.hidden=true;if(why)why.hidden=false;
    let s=$('.stamp',pr);if(!s){s=document.createElement('span');pr.appendChild(s)}
    s.className='stamp '+(ans==='V'?'v':'f')+(anim&&!reduce?' anim':'');s.textContent=ans==='V'?'VERDADERO':'FALSO';
    let y=$('.you',pr);if(!y){y=document.createElement('span');why.prepend(y)}
    y.className='you '+(pick===ans?'ok':'no');y.textContent=pick===ans?'Acertaste. ':'Ojo, era '+(ans==='V'?'verdadero':'falso')+'. ';
  }
  if(probeState[id])reveal(false);
});

/* ---------- desarrollo: autoevaluación ---------- */
const rates=store.get('rates',{});
let devN=0;
$$('.dev').forEach(d=>{
  const id=d.dataset.id||('d'+(devN++));const sum=$('summary',d);
  const dot=document.createElement('span');dot.className='rate-dot';dot.setAttribute('aria-hidden','true');sum.appendChild(dot);
  const r=document.createElement('div');r.className='rate';r.innerHTML='<span>¿Cómo te salió?</span>';
  [['2','La sabía'],['1','Más o menos'],['0','No la sabía']].forEach(([v,t])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.dataset.v=v;b.addEventListener('click',()=>{rates[id]=v;store.set('rates',rates);set()});r.appendChild(b)});
  $('.ans',d).appendChild(r);
  function set(){const v=rates[id];if(v!==undefined)d.dataset.r=v;$$('button',r).forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v))}
  set();
});

/* ---------- simulacro ---------- */
const Q=window.QUIZ||[];
if(!Q.length||!$('#qcard'))return;
const el={text:$('#qtext'),opts:$('#opts'),why:$('#why'),mod:$('#qmod'),pos:$('#qpos'),score:$('#score'),dots:$('#dots'),card:$('#qcard'),sum:$('#qsum')};
let filter='all',list=[],i=0,answers=store.get('quiz',{});
const key=q=>q[3];
const modLink=m=>{const id='m'+m.replace(/\D/g,'');return document.getElementById(id)?'<a href="#'+id+'">repasá '+m+'</a>':''};
function build(){list=Q.filter(q=>filter==='all'||(filter==='final'?q[2]===1:String(q[1])===filter));i=0;render()}
function render(){
  const q=list[i];if(!q)return;
  el.card.hidden=false;el.sum.hidden=true;
  el.mod.innerHTML=q[0]+(q[2]?' · <span class="fin">salió en un final</span>':'');
  el.pos.textContent=(i+1)+' de '+list.length;
  el.text.textContent=q[3];
  el.opts.innerHTML='';
  const chosen=answers[key(q)];
  q[4].forEach((o,idx)=>{
    const b=document.createElement('button');b.type='button';b.className='opt';
    b.innerHTML='<span class="k">'+(idx+1)+'</span><span></span>';b.lastChild.textContent=o;
    if(chosen!==undefined){b.disabled=true;if(idx===q[5])b.classList.add('right');else if(idx===chosen)b.classList.add('wrong')}
    b.addEventListener('click',()=>pick(idx));
    el.opts.appendChild(b);
  });
  if(chosen!==undefined){el.why.hidden=false;el.why.innerHTML=(chosen===q[5]?'<b>Bien.</b> ':'<b>Era "'+q[4][q[5]]+'".</b> ')+q[6]+(chosen!==q[5]?' '+modLink(q[0]):'')}
  else el.why.hidden=true;
  el.dots.innerHTML=list.map((x,k)=>{const a=answers[key(x)];return '<i class="'+(a===undefined?'':a===x[5]?'ok':'no')+(k===i?' cur':'')+'"></i>'}).join('');
  const d=list.filter(x=>answers[key(x)]!==undefined),ok=d.filter(x=>answers[key(x)]===x[5]);
  el.score.textContent=d.length?ok.length+' de '+d.length+' bien ('+Math.round(ok.length/d.length*100)+' %)':'Sin respuestas todavía';
}
function pick(idx){const q=list[i];if(answers[key(q)]!==undefined)return;answers[key(q)]=idx;store.set('quiz',answers);render()}
function next(){
  if(list.every(x=>answers[key(x)]!==undefined)&&i===list.length-1){summary();return}
  i=(i+1)%list.length;render();
}
function summary(){
  const ok=list.filter(x=>answers[key(x)]===x[5]).length,pct=Math.round(ok/list.length*100);
  const bad={};list.forEach(x=>{if(answers[key(x)]!==x[5])bad[x[0]]=(bad[x[0]]||0)+1});
  const worst=Object.entries(bad).sort((a,b)=>b[1]-a[1]);
  el.card.hidden=true;el.sum.hidden=false;
  el.sum.innerHTML='<h3>'+ok+' de '+list.length+' ('+pct+' %)</h3><p>'+(pct>=80?'Estás para aprobar. Repasá igual lo que falló y dormí bien.':pct>=60?'Vas bien. Repasá estos módulos y volvé a mezclar.':'Todavía flojo. Volvé a los módulos de abajo y repetí el simulacro.')+'</p>'+
    (worst.length?'<ul>'+worst.map(([m,n])=>'<li>'+m+': '+n+' error'+(n>1?'es':'')+' · '+modLink(m)+'</li>').join('')+'</ul>':'')+
    '<div class="qnav"><button type="button" id="again">Mezclar y empezar de nuevo</button><button type="button" id="review">Revisar respuestas</button></div>';
  $('#again').onclick=reset;$('#review').onclick=()=>{i=0;render()};
}
function reset(){list.forEach(q=>delete answers[key(q)]);store.set('quiz',answers);for(let k=list.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[list[k],list[j]]=[list[j],list[k]]}i=0;render()}
$('#next').onclick=next;
$('#prev').onclick=()=>{i=(i-1+list.length)%list.length;render()};
$('#shuffle').onclick=reset;
$$('.qbar button').forEach(b=>b.addEventListener('click',()=>{$$('.qbar button').forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');filter=b.dataset.f;build()}));
document.addEventListener('keydown',e=>{
  if(e.target.closest&&e.target.closest('input,textarea,select'))return;
  const r=$('#quiz').getBoundingClientRect();if(r.top>innerHeight||r.bottom<0||el.card.hidden)return;
  if(/^[1-4]$/.test(e.key)){const b=el.opts.children[+e.key-1];if(b&&!b.disabled)b.click()}
  else if(e.key==='ArrowRight'||e.key==='Enter'&&!e.target.closest('button,a'))next();
  else if(e.key==='ArrowLeft')$('#prev').click();
});
build();
})();
