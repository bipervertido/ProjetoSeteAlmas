const $=s=>document.querySelector(s);
/* ---- configurações salvas (volume da voz e da música: 0 a 10) ---- */
const DEFAULT_VOICE=3, DEFAULT_MUSIC=4;
function loadSetting(k,def){try{const v=parseInt(localStorage.getItem(k),10);return Number.isFinite(v)?Math.max(0,Math.min(10,v)):def}catch(e){return def}}
function saveSetting(k,v){try{localStorage.setItem(k,String(v))}catch(e){}}
const settings={voice:loadSetting('sa_voice',DEFAULT_VOICE),music:loadSetting('sa_music',DEFAULT_MUSIC)};

let settingsOpen=false;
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
  if(act==='new')startReport();
  else if(act==='settings')openSettings();
  // "continue": ainda sem função
}
items.forEach((el,n)=>{
  el.addEventListener('mouseenter',()=>{if(ready)select(n)});
  el.addEventListener('click',()=>{if(ready){select(n);activate()}});
});
addEventListener('keydown',e=>{
  if(settingsOpen){settingsKey(e);return}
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


/* =====================================================================
   REPORTAGEM (New Game)
   Edite os textos/tempos em SEQUENCE. Cada "chunk" é uma legenda.
   ===================================================================== */
const FACES=['assets/reportagem/jornalista_01.png','assets/reportagem/jornalista_02.png','assets/reportagem/jornalista_03.png'];
FACES.forEach(src=>{const i=new Image();i.src=src});        // pré-carrega
const MOUTH_MS=150;          // velocidade da boca abrindo/fechando
const TYPE_SECS_PER_CHAR=0.06; // velocidade da digitação da legenda (s por letra)
const PUNCT_PAUSE=0.25;      // pausa extra em , . ? : (s)
const HOLD_AFTER=0.8;        // quanto a legenda fica na tela depois de digitada (s)
const MUSIC_VOLUME=0.4;      // volume-base da música da reportagem (na config. padrão)
const VOICE_ON_FOOTAGE=true; // false = voz só quando o jornalista aparece na tela
const FADE_IN_S=1.4;         // duração do fade-in (ônibus e cartazes)

const news=$('#news'), frame=$('#frame'), anchorImg=$('#anchorImg'), sub=$('#sub'), tag=$('#tag'), fadeBlack=$('#fadeBlack');
const layers={anchor:$('#lAnchor'),cidade:$('#lCidade'),carro:$('#lCarro'),garotos:$('#lGarotos'),onibus:$('#lOnibus')};
const poster=$('#poster');

const SEQUENCE=[
  {layer:'anchor',talk:true,chunks:['Olá, boa noite.','Eu me chamo Antônio e você está assistindo ao Jornal Mineiro.']},
  {layer:'anchor',pause:1.0},                      // pausa, olha para a câmera
  {layer:'anchor',smile:2.0},                      // imagem 02 (sorriso)
  {layer:'anchor',talk:true,chunks:['Minas Gerais amanheceu sob um céu nublado.']},
  {layer:'cidade',chunks:['Ruas vazias, estabelecimentos fechados e uma população cada vez mais apreensiva.','O motivo? Uma onda de desaparecimentos que vem assustando moradores de todo o estado.']},
  {layer:'carro',chunks:['Nos últimos dias, os números atingiram níveis alarmantes.','Segundo os dados apresentados nesta reportagem, os casos de desaparecimento registraram um aumento de 45% em apenas uma semana,','um índice sem precedentes na história do país.']},
  {layer:'garotos',chunks:['O dado mais preocupante está na faixa etária das vítimas:','78% dos desaparecidos são jovens entre 15 e 22 anos.']},
  {layer:'onibus',fade:true,chunks:['Além disso, aproximadamente 64% desses jovens são do sexo feminino.']},
  {layer:'anchor',fade:true,poster:true,talk:true,chunks:['Diante desse cenário, autoridades reforçam o alerta à população e recomendam que as famílias redobrem os cuidados,','mantenham contato frequente com seus filhos e estejam atentas a qualquer situação suspeita.','Enquanto as investigações continuam, uma pergunta permanece no ar:','o que está acontecendo com os jovens de Minas Gerais?'],hold:3.5}
];

// falas do jornalista: alterna entre os áudios a cada legenda
const voices=[1,2,3].map(n=>{const a=new Audio(`assets/reportagem/fala_jornal_${n}.mp3`);a.preload='auto';a.volume=voiceVol();return a});
let voiceIdx=0;
// música de fundo: começa na 1ª imagem de Minas Gerais e vai até o fim da reportagem
const music=new Audio('assets/reportagem/jornal_loop.mp3');music.loop=true;music.preload='auto';music.volume=0;
function startMusic(){if(!music.paused)return;music.currentTime=0;music.volume=0;music.play().catch(()=>{});fadeAudio(music,musicVol(),1500)}
function stopMusic(){music.pause();music.currentTime=0;music.volume=0}
function playVoice(){stopVoice();const v=voices[voiceIdx++%voices.length];v.currentTime=0;v.play().catch(()=>{})}
function stopVoice(){voices.forEach(v=>v.pause())}

let reportRun=0, mouthTimer=null, zTop=1;
const wait=(s,id)=>new Promise((res,rej)=>setTimeout(()=>id===reportRun?res():rej('cancel'),s*1000));

function setMouth(on){
  clearInterval(mouthTimer); mouthTimer=null;
  if(!on){anchorImg.src=FACES[0];return}
  let open=true; anchorImg.src=FACES[2];
  mouthTimer=setInterval(()=>{open=!open;anchorImg.src=open?FACES[2]:FACES[0]},MOUTH_MS);
}
function showLayer(name,fade){
  const el=layers[name]; if(!el)return;
  el.style.zIndex=++zTop;
  const vid=el.querySelector('video');
  if(vid){vid.currentTime=0;vid.play().catch(()=>{})}
  if(fade){
    el.classList.remove('fade');el.style.opacity=0;void el.offsetWidth;
    el.classList.add('fade');el.style.opacity=1;
  }else{el.classList.remove('fade');el.style.opacity=1}
  const old=Object.values(layers).filter(l=>l!==el);
  setTimeout(()=>old.forEach(l=>{if(+l.style.zIndex<zTop){l.style.opacity=0;const v=l.querySelector('video');if(v)v.pause()}}),fade?FADE_IN_S*1000+60:60);
}
function setSub(t){
  sub.replaceChildren();
  if(!t){sub.classList.remove('show');return}
  sub.textContent=t;sub.classList.add('show');
}
// animação de digitação (teclado) com cursor piscando
async function typeText(t,id){
  sub.classList.add('show');
  for(let i=1;i<=t.length;i++){
    const typed=document.createTextNode(t.slice(0,i));
    const cur=document.createElement('span');cur.className='cur';
    const ghost=document.createElement('span');ghost.className='ghost';ghost.textContent=t.slice(i);
    sub.replaceChildren(typed,cur,ghost);
    const extra=/[,.?:!]/.test(t[i-1])&&i<t.length?PUNCT_PAUSE:0;
    await wait(TYPE_SECS_PER_CHAR+extra,id);
  }
  sub.replaceChildren(document.createTextNode(t)); // tira o cursor
}
function fadeAudio(a,to,ms){
  const from=a.volume,t0=performance.now();
  const step=()=>{const k=Math.min(1,(performance.now()-t0)/ms);a.volume=Math.max(0,Math.min(1,from+(to-from)*k));if(k<1)requestAnimationFrame(step)};
  step();
}

async function startReport(){
  if(reportRun&&news&&!news.classList.contains('hidden'))return;
  const id=++reportRun;
  try{
    // transição: menu -> preto
    ready=false; list.classList.remove('show');
    fadeAudio(audio,0,900); fadeAudio(noise,0,900);
    await wait(1,id);
    audio.pause();noise.pause();loopVid.pause();
    frame.classList.add('hidden');
    news.classList.remove('hidden');
    Object.values(layers).forEach(l=>{l.style.opacity=0;l.style.zIndex=0});
    zTop=1; setSub(''); tag.classList.remove('show'); setMouth(false); poster.classList.remove('show'); stopMusic();
    showLayer('anchor',false);
    await wait(.3,id);
    fadeBlack.classList.add('clear'); tag.classList.add('show');
    await wait(1.2,id);

    for(const seg of SEQUENCE){
      showLayer(seg.layer,!!seg.fade);
      if(seg.layer==='cidade')startMusic();
      if(seg.poster)poster.classList.add('show');
      const isAnchor=seg.layer==='anchor';
      if(isAnchor&&seg.smile){setSub('');setMouth(false);anchorImg.src=FACES[1];await wait(seg.smile,id);anchorImg.src=FACES[0];continue}
      if(isAnchor&&!seg.chunks){setSub('');setMouth(false);await wait(seg.pause||0,id);continue}
      if(seg.fade)await wait(FADE_IN_S*.6,id);
      for(const c of seg.chunks){
        const speaks=isAnchor||VOICE_ON_FOOTAGE;
        if(isAnchor&&seg.talk)setMouth(true);
        if(speaks)playVoice();
        await typeText(c,id);
        stopVoice(); if(isAnchor)setMouth(false);
        await wait(HOLD_AFTER,id);
      }
      setSub('');
      if(seg.hold)await wait(seg.hold,id);
    }
    await endReport(id);
  }catch(e){ stopVoice(); stopMusic(); if(e!=='cancel')console.error(e) }
}

async function endReport(id){
  setSub(''); tag.classList.remove('show'); fadeAudio(music,0,1200);
  fadeBlack.classList.remove('clear');
  await wait(1.2,id);
  backToMenu();
  // ligar aqui: próxima cena do jogo, depois da reportagem
}
function backToMenu(){
  reportRun++; stopVoice(); stopMusic(); poster.classList.remove('show');                     // cancela qualquer espera pendente
  clearInterval(mouthTimer);mouthTimer=null;
  Object.values(layers).forEach(l=>{const v=l.querySelector('video');if(v)v.pause()});
  news.classList.add('hidden'); frame.classList.remove('hidden');
  loopVid.play().catch(()=>{});
  applyVolumes();
  audio.play().catch(()=>{});noise.play().catch(()=>{});
  list.classList.add('show'); ready=true;
}
// ESC pula a reportagem e volta ao menu (útil para testes)
addEventListener('keydown',e=>{ if(e.key==='Escape'&&!news.classList.contains('hidden'))backToMenu() });


/* =====================================================================
   CONFIGURAÇÕES (volume da voz e da música) — salvas no navegador
   Cada barra vai de 0 a 10.  Padrão: voz 3, música 4.
   ===================================================================== */
function voiceVol(){return Math.min(1,settings.voice/10)}
function musicMul(){return settings.music/DEFAULT_MUSIC}                       // 1 = volume padrão
function musicVol(){return Math.min(1,MUSIC_VOLUME*musicMul())}                // música da reportagem
function menuVol(){return Math.min(1,MENU_VOLUME*musicMul())}                  // música do menu
function noiseVol(){return Math.min(1,NOISE_VOLUME*musicMul())}                // ruído do menu
function applyVolumes(){
  voices.forEach(v=>v.volume=voiceVol());
  audio.volume=menuVol(); noise.volume=noiseVol();
  if(!music.paused)music.volume=musicVol();
}

const settingsEl=$('#settings');
const sRows=[...settingsEl.querySelectorAll('.row')];
let sIdx=0;
function renderSettings(){
  sRows.forEach((r,n)=>{
    r.classList.toggle('sel',n===sIdx);
    const k=r.dataset.row; if(k==='back')return;
    const bar=r.querySelector('.bar');
    if(!bar.children.length)for(let i=0;i<10;i++){const b=document.createElement('i');b.dataset.v=i+1;bar.appendChild(b)}
    [...bar.children].forEach((b,i)=>b.classList.toggle('on',i<settings[k]));
    r.querySelector('.val').textContent=settings[k]*10+'%';
  });
}
let sampleTimer=null;
function playSample(){            // pequena amostra da voz ao ajustar
  stopVoice();const v=voices[0];v.currentTime=0;v.play().catch(()=>{});
  clearTimeout(sampleTimer);sampleTimer=setTimeout(stopVoice,700);
}
function setSetting(k,val){
  settings[k]=Math.max(0,Math.min(10,val));saveSetting('sa_'+k,settings[k]);
  applyVolumes();renderSettings();
  if(k==='voice')playSample();
}
function openSettings(){
  settingsOpen=true;sIdx=0;renderSettings();
  list.classList.remove('show');settingsEl.classList.add('show');
}
function closeSettings(){
  settingsOpen=false;stopVoice();
  settingsEl.classList.remove('show');list.classList.add('show');
}
function settingsKey(e){
  const k=e.key;
  if(k==='Escape'){closeSettings();return}
  if(k==='ArrowDown'||k==='s')sIdx=(sIdx+1)%sRows.length;
  else if(k==='ArrowUp'||k==='w')sIdx=(sIdx+sRows.length-1)%sRows.length;
  else if(k==='ArrowLeft'||k==='a'){const r=sRows[sIdx].dataset.row;if(r!=='back')setSetting(r,settings[r]-1)}
  else if(k==='ArrowRight'||k==='d'){const r=sRows[sIdx].dataset.row;if(r!=='back')setSetting(r,settings[r]+1)}
  else if(k==='Enter'||k===' '){if(sRows[sIdx].dataset.row==='back')closeSettings();return}
  renderSettings();
}
sRows.forEach((r,n)=>{
  const key=r.dataset.row;
  r.addEventListener('mouseenter',()=>{sIdx=n;renderSettings()});
  if(key==='back'){r.addEventListener('click',closeSettings);return}
  r.querySelectorAll('.arr').forEach(a=>a.addEventListener('click',ev=>{ev.stopPropagation();setSetting(key,settings[key]+parseInt(a.dataset.d,10))}));
  r.querySelector('.bar').addEventListener('click',ev=>{
    const b=ev.target.closest('i');if(b)setSetting(key,settings[key]===+b.dataset.v?+b.dataset.v-1:+b.dataset.v);
  });
});
applyVolumes();renderSettings();
