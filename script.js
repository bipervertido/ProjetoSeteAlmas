const $=s=>document.querySelector(s);
const intro=$('#introVid'), loopVid=$('#loopVid'), list=$('#menuList'), audio=$('#menuAudio');
/* ---- ajustes rápidos ---- */
const MENU_VOLUME=.8;      // áudio base do menu
const NOISE_VOLUME=.2;     // áudio de ruído (mais baixo que o base)
const LOOP_SPEED=1.5;      // velocidade do vídeo em loop (1 = normal, 2 = dobro)

const noise=$('#noiseAudio');
audio.volume=MENU_VOLUME; noise.volume=NOISE_VOLUME;
loopVid.playbackRate=LOOP_SPEED;
let ready=false;

/* ---- vídeo de entrada -> vídeo em loop ---- */
function toLoop(){
  if(ready)return;
  loopVid.currentTime=0;
  loopVid.playbackRate=LOOP_SPEED;
  const go=()=>{loopVid.style.visibility='visible';intro.style.visibility='hidden';ready=true;list.classList.add('show')};
  loopVid.play().then(go).catch(go);
}
intro.addEventListener('ended',toLoop);
intro.addEventListener('error',toLoop);

/* ---- navegação ---- */
const items=[...document.querySelectorAll('#menuList li')]; let idx=0;
function select(i){idx=(i+items.length)%items.length;items.forEach((e,n)=>e.classList.toggle('sel',n===idx))}
function activate(){
  const act=items[idx].dataset.act;
  console.log('Menu:',act); // ligar aqui: "new" = iniciar jogo, "continue" = continuar
}
items.forEach((el,n)=>{
  el.addEventListener('mouseenter',()=>{if(ready)select(n)});
  el.addEventListener('click',()=>{if(ready){select(n);activate()}});
});
addEventListener('keydown',e=>{
  if(!ready)return;
  if(e.key==='ArrowDown'||e.key==='s')select(idx+1);
  else if(e.key==='ArrowUp'||e.key==='w')select(idx-1);
  else if(e.key==='Enter'||e.key===' ')activate();
});

/* ---- aviso -> menu (o clique libera o áudio) ---- */
$('#btnContinue').addEventListener('click',()=>{
  $('#warning').classList.add('hidden');
  $('#stage').classList.remove('hidden');
  audio.play().catch(()=>{});
  noise.play().catch(()=>{});
  intro.play().catch(toLoop);
});
