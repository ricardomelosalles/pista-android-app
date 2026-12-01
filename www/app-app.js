/* Pista · Abertura, notificações, Health Connect, tela de gravação, questionário e início do app */
if(!NATIVE&&'serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
const sp=$('#splash');let seen=false;try{seen=sessionStorage.getItem('pista.sp')}catch(e){}
/* a abertura toca sempre que o app é aberto do zero; só não toca se houver corrida em andamento */
try{if(store.get('pista.activeSession',null))seen=true}catch(e){}
const stamp=()=>{try{localStorage.setItem('pista.lastOpen',String(Date.now()))}catch(e){}};stamp();addEventListener('pagehide',stamp);
let spT=0;function endSplash(){clearTimeout(spT);sp.classList.add('off');setTimeout(()=>sp.remove(),650)}
if(seen)sp.remove();else{try{sessionStorage.setItem('pista.sp','1')}catch(e){}
 /* Abertura: toca o vídeo intro.mp4 (com som no app Android; mudo no navegador). Toque na tela para pular.
    Se o vídeo não começar em 1,5 s, entra a animação do logo no lugar. */
 sp.onclick=endSplash;sp.classList.add('vid');
 const v=document.createElement('video');v.muted=!NATIVE;v.defaultMuted=!NATIVE;v.autoplay=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.className='sp-vid';
 const fallback=()=>{if(sp.classList.contains('playing'))return;sp.classList.remove('vid');sp.classList.add('play');clearTimeout(spT);spT=setTimeout(endSplash,2300)};
 v.onplaying=()=>{clearTimeout(spT);sp.classList.add('playing');spT=setTimeout(endSplash,9000)};
 v.onended=endSplash;v.onerror=fallback;spT=setTimeout(fallback,1500);
 v.src='intro.mp4';sp.appendChild(v);try{const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{v.muted=true;v.play().catch(fallback)})}catch(e){fallback()}}
try{if(navigator.storage&&navigator.storage.persist){const pp=navigator.storage.persist();if(pp&&pp.catch)pp.catch(()=>{})}}catch(e){}
/* (a abertura do app foi para o fim do script, depois de tudo declarado) */
/* Notificações: sem elas o Android troca a notificação do Pista por um aviso genérico que abre "Informações do app" */
let notifOK=null,notifIgnore=false;
async function ensureNotif(){
 if(!NATIVE)return true;
 try{const LN=capPlugin('LocalNotifications');if(!LN||!LN.checkPermissions)return true;
  let st=(await LN.checkPermissions()).display;if(st!=='granted')st=(await LN.requestPermissions()).display;return st==='granted'}catch(e){return true}}
function bgGuide(block){return new Promise(ok=>{
 sheet(`<h1>${block?'Ative as notificações':'Gravar com a tela bloqueada'}</h1>
 <p class="note">${block?'As notificações do Pista estão desativadas. Sem elas, o Android mostra só um aviso genérico (“Pista está em execução”) que abre as informações do app, e a gravação pode parar com a tela bloqueada.':'Para o GPS continuar com a tela bloqueada, confira estes ajustes no celular:'}</p>
 <ol class="note" style="padding-left:20px"><li><b>Notificações:</b> Configurações &gt; Apps &gt; Pista &gt; Notificações &gt; permitir.</li><li><b>Localização:</b> permitir “Durante o uso do app” (ou “Sempre”).</li><li><b>Pausar atividade do app quando sem uso:</b> desligue (em Apps &gt; Pista).</li><li><b>Bateria:</b> em Apps &gt; Pista, escolha “Sem restrições” e ative a inicialização automática (Xiaomi).</li></ol>
 <div class="btns" style="margin-top:14px">${block?'<button class="sec" id="ngC">Cancelar</button><button class="main" id="ngG">Gravar assim mesmo</button>':'<button class="main" id="ngG">Entendi</button>'}</div>`);
 const c=$('#ngC');if(c)c.onclick=()=>{close();ok(false)};$('#ngG').onclick=()=>{close();ok(true)}})}
/* Aviso antes do primeiro pedido de localização (exigência da Play): explica para que o GPS é usado,
   inclusive com a tela bloqueada durante a corrida. Aparece uma vez; quem já deu a permissão não vê. */
let locAsk=0;
async function locGranted(){try{const p=await navigator.permissions.query({name:'geolocation'});return p.state==='granted'}catch(e){return false}}
function locInfo(){return new Promise(ok=>{
 sheet(`<h1>Localização</h1>
 <p class="note">O Pista usa a localização do celular para medir a distância e o ritmo e desenhar o trajeto das suas corridas.</p>
 <p class="note">Enquanto uma corrida está sendo gravada, a localização continua sendo usada <b>mesmo com a tela bloqueada ou com outro app aberto</b>, para não perder nenhum trecho. Durante esse tempo, uma notificação do Pista fica visível.</p>
 <p class="note">Fora das corridas, a localização só é usada com a tela Correr aberta, para mostrar onde você está no mapa. Os trajetos ficam na sua conta e não são vendidos nem compartilhados.</p>
 <p class="note">Na próxima tela, o Android vai pedir a permissão. Escolha <b>“Durante o uso do app”</b>.</p>
 <div class="btns" style="margin-top:14px"><button class="sec" id="liN">Agora não</button><button class="main" id="liY">Continuar</button></div>`);
 $('#liN').onclick=()=>{close();ok(false)};$('#liY').onclick=()=>{store.set('pista.locInfo',1);close();ok(true)}})}
async function locReady(){if(store.get('pista.locInfo',0))return true;if(await locGranted()){store.set('pista.locInfo',1);return true}return locInfo()}
async function start(){
 if(!(await locReady()))return;
 if(NATIVE&&!notifIgnore){notifOK=await ensureNotif();if(!notifOK){const go=await bgGuide(true);if(!go)return;notifIgnore=true}}
 startNow()}
/* ===== Health Connect: grava cada corrida como treino (só escrita) ===== */
const HC_PERMS=['WRITE_WORKOUTS','WRITE_ROUTE','WRITE_DISTANCE','WRITE_ACTIVE_CALORIES'];
const hcPlugin=()=>{const C=window.Capacitor;return C&&C.isPluginAvailable&&C.isPluginAvailable('HealthPlugin')?capPlugin('HealthPlugin'):null};
const hcOn=()=>store.get('pista.hc',false)===true;
function hcPaint(){const e=$('#hcState');if(e)e.textContent=hcOn()?'ligado':'desligado'}
function hcPayload(r){
 const t0=Number(r.date),act=Number(r.time)||0,end=Math.max(Number(r.end)||0,t0+act*1000+1000);
 const out={activityType:'running',startDate:new Date(t0).toISOString(),endDate:new Date(end).toISOString(),distance:Math.round(Number(r.dist)||0),metadata:{title:r.title?r.title+' · Pista':'Corrida no Pista'}};
 const kg=Number(profile.weight);if(kg>=30&&kg<=250&&r.dist>0)out.calories=Math.round(kg*r.dist/1000);
 const route=[];let last=0;(r.pts||[]).forEach(p=>{const ts=t0+Math.round((Number(p[3])||0)*1000);if(!Number.isFinite(p[0])||!Number.isFinite(p[1])||ts<=last||ts>end)return;last=ts;const q={timestamp:new Date(ts).toISOString(),lat:p[0],lng:p[1]};if(Number.isFinite(p[4]))q.alt=p[4];route.push(q)});
 if(route.length>1)out.route=route;return out}
let hcLastErr='';
async function hcSave(r,quiet){const H=hcPlugin();if(!H||!hcOn()||!r||r.hc||!(r.dist>0))return false;
 /* se faltar alguma permissão (rota, distância, calorias), envia sem aquele dado em vez de perder a corrida */
 const pl=hcPayload(r);let m='';
 for(let k=0;k<4;k++){
  try{await H.saveWorkout(pl);r.hc=1;store.set('pista.runs',runs);hcLastErr='';if(!quiet)toast('Corrida enviada ao Health Connect');return true}
  catch(e){m=String(e&&e.message||e);console.warn('Health Connect',m);
   if((/ROUTE|cannot be cast/i.test(m))&&pl.route)delete pl.route;else if(/CALORIES/i.test(m)&&pl.calories!=null)delete pl.calories;else if(/DISTANCE/i.test(m)&&pl.distance!=null)delete pl.distance;else break}}
 hcLastErr=m;if(!quiet)toast(/WORKOUTS|permission/i.test(m)?'Health Connect sem permissão. Abra Você › Mais › Health Connect.':'Não foi possível enviar ao Health Connect');return false}
async function hcEnable(){const H=hcPlugin();if(!H)return 'noplugin';
 try{const a=await H.isHealthAvailable();if(!a||!a.available)return 'unavailable'}catch(e){return 'unavailable'}
 try{const res=await H.requestHealthPermissions({permissions:HC_PERMS}),g=res&&res.permissions||{};if(!g.WRITE_WORKOUTS)return 'denied';store.set('pista.hc',true);return 'ok'}catch(e){return 'denied'}}
function hcSheet(){
 const H=hcPlugin(),on=hcOn(),pend=runs.filter(r=>!r.hc&&r.dist>0&&!r.manual).length;
 sheet(`<h1>Health Connect</h1>
 <p class="note">Com esta opção ligada, cada corrida que você salvar no Pista também vai para o Health Connect do Android: o treino, o trajeto, a distância e as calorias estimadas. Assim ela aparece em outros apps de saúde, como o Google Fit e o Samsung Health.</p>
 <p class="note">O Pista só <b>grava</b> as suas corridas lá. Ele não lê nenhum outro dado de saúde.</p>
 ${H?'':'<p class="note" style="color:#FFD5D1">Esta versão do app ainda não tem o Health Connect. Ele chega com o próximo APK.</p>'}
 <label for="hcKg">Seu peso em kg (opcional, para estimar as calorias)</label><input type="text" id="hcKg" inputmode="decimal" maxlength="5" placeholder="Ex.: 72" value="${profile.weight?String(profile.weight).replace('.',','):''}">
 <div id="hcPerm"></div><p class="note" id="hcMsg"></p>
 <div class="btns" style="margin-top:12px;flex-wrap:wrap">${on?'<button class="sec" id="hcOff">Desligar</button>':''}<button class="main" id="hcGo"${H?'':' disabled'}>${on?'Salvar':'Ligar'}</button></div>
 ${on&&pend?`<button class="profile-action" id="hcOld" style="margin-top:10px">Enviar ${pend} ${pend===1?'corrida antiga':'corridas antigas'}</button>`:''}
 ${H?'<button class="profile-action" id="hcSet" style="margin-top:10px">Abrir o Health Connect</button>':''}`);
 const msg=t=>{$('#hcMsg').textContent=t};
 const saveKg=()=>{const v=parseFloat(($('#hcKg').value||'').replace(',','.'));profile={...profile,weight:v>=30&&v<=250?Math.round(v*10)/10:undefined};store.set('pista.profile',profile)};
 const off=$('#hcOff');if(off)off.onclick=()=>{store.set('pista.hc',false);hcPaint();close();toast('Health Connect desligado')};
 $('#hcGo').onclick=async()=>{saveKg();if(on){hcPaint();close();toast('Salvo');return}
  msg('Abrindo as permissões do Health Connect…');const r=await hcEnable();
  if(r==='ok'){hcPaint();close();toast('Health Connect ligado')}
  else if(r==='unavailable'){msg('O Health Connect não está instalado neste celular.');const b=document.createElement('button');b.className='profile-action';b.textContent='Instalar pela Play Store';b.onclick=()=>{try{H.showHealthConnectInPlayStore()}catch(e){}};$('#hcMsg').after(b)}
  else if(r==='denied')msg('A permissão para gravar treinos não foi dada. Toque em Ligar para tentar de novo, ou libere em Abrir o Health Connect.');
  else msg('Esta versão do app ainda não tem o Health Connect.')};
 const old=$('#hcOld');if(old)old.onclick=async()=>{old.disabled=true;let n=0;const list=runs.filter(r=>!r.hc&&r.dist>0&&!r.manual);for(const r of list){old.textContent='Enviando '+(n+1)+' de '+list.length+'…';if(await hcSave(r,true))n++}old.textContent=n+' de '+list.length+' enviadas';if(n<list.length)msg('Algumas não foram enviadas. Confira as permissões em Abrir o Health Connect.'+(hcLastErr?' Detalhe: '+hcLastErr:''))};
 const st=$('#hcSet');if(st)st.onclick=()=>{try{H.openHealthConnectSettings()}catch(e){}};
 if(H&&on)hcPermCheck()}
/* confere no próprio Health Connect quais permissões o Pista tem e oferece pedir as que faltam */
const HC_NOMES={WRITE_WORKOUTS:'Exercício',WRITE_ROUTE:'Trajeto do exercício',WRITE_DISTANCE:'Distância',WRITE_ACTIVE_CALORIES:'Calorias ativas'};
async function hcPermCheck(){const H=hcPlugin(),box=$('#hcPerm');if(!H||!box||!H.checkHealthPermissions)return;
 let g={};try{const r=await H.checkHealthPermissions({permissions:HC_PERMS});g=(r&&r.permissions)||{}}catch(e){return}
 if(!$('#hcPerm'))return;const falta=HC_PERMS.filter(p=>!g[p]);
 box.innerHTML=falta.length?'<p class="note">Falta liberar '+falta.map(p=>HC_NOMES[p].toLowerCase()).join(', ')+' no Health Connect.</p><button class="main" id="hcFix" style="width:100%">Liberar permissões</button>':'';
 const fx=$('#hcFix');if(fx)fx.onclick=async()=>{fx.disabled=true;try{await H.requestHealthPermissions({permissions:HC_PERMS})}catch(e){}hcPermCheck()}}
$('#hcBtn').onclick=hcSheet;hcPaint();const PRIV_URL='https://ricardomelosalles.github.io/pista-android-app/privacidade.html';
function openPrivacy(){const C=window.Capacitor;
 if(NATIVE&&C&&C.isPluginAvailable&&C.isPluginAvailable('Browser')){capPlugin('Browser').open({url:PRIV_URL}).catch(()=>window.open(PRIV_URL,'_blank'))}
 else window.open(PRIV_URL,'_blank')}
$('#privBtn').onclick=openPrivacy;$('#delAcc').onclick=deleteSheet;
$('#bgHelp').onclick=()=>bgGuide(false);

/* Tela de gravação em tela cheia (mapa, cartão de dados e botões grandes) */

const SVG_I=(x,w=28)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${x}</svg>`;
const I_PAUSE=SVG_I('<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'),I_PLAY=SVG_I('<path d="M8 5v14l11-7z" fill="currentColor"/>'),I_LOOP=SVG_I('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>'),I_FLAG=SVG_I('<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>');
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)}
function syncRec(){const show=S.st!=='idle'&&curTab===0;if(!show){const bg=$('#rBig');if(bg){bg.hidden=true;$('#rec').classList.remove('big')}}$('#rec').hidden=!show;document.body.classList.toggle('rec',show);
 const a=document.querySelector('nav a[data-t="0"]>span');if(a)a.textContent=S.st==='idle'?'Correr':'Gravando';
 if(S.st==='running'){$('#rMain').innerHTML=I_PAUSE+'Pausar';$('#rSec').innerHTML=I_LOOP+'Volta';$('#rSec').className=''}
 else if(S.st==='paused'){$('#rMain').innerHTML=I_PLAY+'Continuar';$('#rSec').innerHTML=I_FLAG+'Finalizar';$('#rSec').className='fin'}}
function recUI(){
 $('#rWarn').hidden=!(NATIVE&&notifOK===false);
 $('#rTm').textContent=fT(el());$('#rAp').textContent=fP(S.dist>=50?el()/(S.dist/1000):NaN);$('#rDist').textContent=fK(S.dist);$('#rCp').textContent=fP(curPace());$('#rLaps').textContent=S.mlaps.length;
 const ch=$('#chip');$('#rGps').textContent=ch.textContent;$('#rGps').className='rec-gps '+ch.className;
 $('#rHr').textContent=$('#hr').hidden?'—':$('#hr').textContent.replace('♥ ','');
 $('#rTitle').textContent=S.auto?'Pausa automática':S.sg.length&&plan?plan.nome:'Corrida';$('#rec').classList.toggle('autop',!!S.auto);
 const sg=$('#seg');$('#rSeg').hidden=sg.hidden;$('#rSeg').innerHTML=sg.innerHTML;
 fitNums('#recCard .rec-grid b');showRoute($('#recMap'),S.pts,S.st==='running');bigUI()}
function fitNums(sel){document.querySelectorAll(sel).forEach(b=>{b.style.fontSize='';let f=parseFloat(getComputedStyle(b).fontSize)||34,n=0;while(b.scrollWidth>b.clientWidth+1&&n++<12){f*=.92;b.style.fontSize=f.toFixed(1)+'px'}})}
function bigUI(){const B=$('#rBig');if(!B||B.hidden)return;
 $('#bTm').textContent=fT(el());$('#bAp').textContent=fP(S.dist>=50?el()/(S.dist/1000):NaN);$('#bDist').textContent=fK(S.dist);$('#bCp').textContent=fP(curPace());
 const sp=S.splits||[],ps=sp.map((t,i)=>t-(sp[i-1]||0)),rest=S.dist-ps.length*1000,rt=el()-(sp[ps.length-1]||0),cur=rest>=20?rt/(rest/1000):NaN;
 const slots=ps.slice(-2).map(p=>({p}));slots.push({p:cur,part:Math.max(0,Math.min(1,rest/1000))});
 const vs=slots.map(x=>x.p).filter(v=>isFinite(v)&&v>0),bp=vs.length?Math.min(...vs):1;
 let h=slots.map(x=>{const ok=isFinite(x.p)&&x.p>0,ht=ok?Math.round(34+22*Math.min(1,bp/x.p)):14;return `<div class="bs"><em>${ok?fP(x.p):''}</em><i class="${ok?'on':''}" style="height:${ht}px"></i>${x.part!=null?`<u style="width:${Math.round(x.part*100)}%"></u>`:''}</div>`}).join('');
 for(let i=slots.length;i<3;i++)h+='<div class="bs"><em></em><i style="height:14px"></i></div>';
 $('#bSp').innerHTML=h;
 const parts=[];if(!$('#hr').hidden)parts.push($('#hr').textContent);if(S.mlaps.length)parts.push(S.mlaps.length+(S.mlaps.length>1?' voltas':' volta'));$('#bX').textContent=parts.join(' · ');
 const sg=$('#seg');$('#bSeg').hidden=sg.hidden;$('#bSeg').innerHTML=sg.innerHTML}
function lap(){const e=el(),d=S.dist,q=S.mlaps[S.mlaps.length-1]||[0,0],dd=d-q[0],dt=e-q[1];S.mlaps.push([+d.toFixed(1),+e.toFixed(1)]);
 const t=`Volta ${S.mlaps.length}: ${fK(dd)} km · ${fP(dd>=20?dt/(dd/1000):NaN)} /km`;toast(t);say('Volta '+S.mlaps.length);recUI()}

{const gm=()=>{const m=MAPS.get($('#recMap'));return m&&m.gl?m:null};
$('#recNorth').onclick=()=>{const m=gm();if(m)m.map.easeTo({bearing:0,duration:400})};
$('#rec3d').onclick=()=>{const m=gm();if(m)m.map.easeTo({pitch:m.map.getPitch()>10?0:60,duration:500})};
$('#recLayers').onclick=()=>{$('#recPop').hidden=!$('#recPop').hidden};
$('#popPoi').onchange=e=>{const m=gm();if(m){m.pois=e.target.checked;glApply(m)}};
document.querySelectorAll('#popTheme button').forEach(b=>b.onclick=()=>{store.set('pista.mapTheme',b.dataset.v);applyMapTheme()});
$('#popB3d').onchange=e=>{const m=gm();if(m){m.b3d=e.target.checked;glApply(m);if(m.b3d&&m.map.getPitch()<10)m.map.easeTo({pitch:60,duration:500})}}}
$('#rMain').onclick=toggle;$('#rSec').onclick=()=>{S.st==='running'?lap():finish()};
$('#recBack').onclick=()=>tab(1);$('#rExp').onclick=()=>{$('#rBig').hidden=false;$('#rec').classList.add('big');bigUI()};$('#rBigX').onclick=()=>{$('#rBig').hidden=true;$('#rec').classList.remove('big')};
$('#recCenter').onclick=()=>{const m=MAPS.get($('#recMap')),P=S.pts,l=P[P.length-1];if(!m)return;if(m.gl){m.follow=true;$('#recCenter').classList.remove('off');const ll=glPosLL(m);if(ll)m.map.easeTo({center:ll,zoom:Math.max(m.map.getZoom(),17),duration:500});return}m.follow=true;$('#recCenter').classList.remove('off');if(l)m.map.setView([l[0],l[1]],Math.max(m.map.getZoom(),17))};

/* ===== Tela de partida: GPS de pré-visualização, mapa na sua posição, meta da semana, voz ===== */
function previewStart(){if(prevW!=null||S.st!=='idle'||document.visibilityState==='hidden'||!navigator.geolocation)return;
 if(!store.get('pista.locInfo',0)){if(locAsk)return;locAsk=1;
  (async()=>{if(await locGranted()){store.set('pista.locInfo',1);locAsk=0;previewStart();return}
   const free=!$('#splash')&&(!$('#ob')||$('#ob').hidden)&&$('#sheet').hidden&&(!$('#gate')||$('#gate').hidden)&&curTab===0;
   if(!free){locAsk=0;return}
   if(await locInfo()){locAsk=0;previewStart()}})();return}
 try{prevW=navigator.geolocation.watchPosition(p=>{onPos(p);idleMap()},e=>{if(e&&e.code===1){previewStop()}else{gps=null;chip()}},{enableHighAccuracy:true,maximumAge:5000,timeout:30000})}catch(e){prevW=null}chip()}
function previewStop(){if(prevW!=null){try{navigator.geolocation.clearWatch(prevW)}catch(e){}prevW=null;if(S.st==='idle'){gps=null;chip()}}}
function idleMap(){if(S.st!=='idle'||!$('#s0').classList.contains('on'))return;const box=$('#map');let m=MAPS.get(box);
 if(m&&m.gl){const sh=$('.go-sheet');try{m.map.setPadding({top:40,bottom:(sh?sh.offsetHeight:0)+10,left:0,right:0})}catch(e){}
  if(LIVE.lat==null&&!m.idleInit){m.idleInit=1;const last=sorted().find(r=>r.pts&&r.pts.length);if(last)m.map.jumpTo({center:[last.pts[0][1],last.pts[0][0]],zoom:15})}
  if(LIVE.lat!=null&&!m.userMoved){m.f=0;m.live=true;glUpdate(m)}return}
 if(!window.L||!m)return;const map=m.map;
 if(!m.idleInit){m.idleInit=1;map.on('dragstart',()=>{m.userMoved=1});
  if(LIVE.lat==null){const last=sorted().find(r=>r.pts&&r.pts.length);if(last)centerAt(m,[last.pts[0][0],last.pts[0][1]],15,false)}}
 if(LIVE.lat==null)return;const ll=[LIVE.lat,LIVE.lon],acc=Math.min(Number(LIVE.acc)||20,200);
 if(!m.me){m.accC=L.circle(ll,{radius:acc,stroke:false,fillColor:'#1565D8',fillOpacity:.12,interactive:false}).addTo(map);m.me=L.marker(ll,{icon:L.divIcon({className:'',html:'<div class="me-dot"></div>',iconSize:[20,20],iconAnchor:[10,10]}),interactive:false,keyboard:false}).addTo(map)}
 else{m.me.setLatLng(ll);m.accC.setLatLng(ll).setRadius(acc)}
 if(!m.located){m.located=1;centerAt(m,ll,16,false)}else if(!m.userMoved)centerAt(m,ll,null,true)}
function centerAt(m,ll,z,anim){const map=m.map,zz=z==null?map.getZoom():z,off=(($('.go-sheet')||{}).offsetHeight||0)/2,pt=map.project(ll,zz).add([0,off]);map.setView(map.unproject(pt,zz),zz,{animate:!!anim})}
function goWeek(){const B=$('#goWeek');if(!B)return;const ws=weekStart(Date.now()),km=runs.filter(r=>r.date>=ws).reduce((a,r)=>a+r.dist,0)/1000,g=Number(goal)||0;
 B.innerHTML=g>0?`<div class="row"><span>Esta semana</span><span><b class="num">${fK1(km)}</b> de ${fK1(g)} km${km>=g?' ✓':''}</span></div><div class="bar"><i style="width:${Math.min(100,km/g*100)}%"></i></div>`:`<div class="row"><span>Esta semana</span><b class="num">${fK1(km)} km</b></div>`}
{const b=$('#bauto'),paint=()=>{const on=autoOn();b.classList.toggle('on',on);b.innerHTML=`<i></i>Pausa automática: <b>${on?'ligada':'desligada'}</b>`};paint();b.onclick=()=>{store.set('pista.autoPause',!autoOn());paint()}}
applyMapTheme();

function setNavH(){const n=document.querySelector('nav');if(n)document.documentElement.style.setProperty('--navh',n.offsetHeight+'px')}
addEventListener('resize',setNavH);setNavH();
{const v=store.get('pista.voz',true),cb=$('#voz'),b=$('#bvoz'),sync=()=>{b.classList.toggle('on',cb.checked);b.setAttribute('aria-pressed',cb.checked);b.querySelector('span').textContent=cb.checked?'Voz':'Sem voz';b.querySelector('.x').style.display=cb.checked?'none':'';b.querySelector('.w').style.display=cb.checked?'':'none'};
 cb.checked=v!==false;sync();b.onclick=()=>{cb.checked=!cb.checked;store.set('pista.voz',cb.checked);sync()}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')previewStop();else if(curTab===0&&S.st==='idle'&&store.get('pista.onboarded',null))previewStart()});
document.body.classList.toggle('t0',curTab===0);
if(curTab===0&&S.st==='idle'&&store.get('pista.onboarded',null))previewStart();
goWeek();

/* Ilustrações do questionário: desenhadas à mão em SVG, nas cores do Pista */
const OBI=(()=>{
 const N='#0B2D61',B='#1762F5',L='#DCE8FB',T='#19D3C5',O='#FF7A3D',W='#fff';
 const st=(c,w)=>`fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
 /* boneco no estilo da logo do Pista: corpo branco com contorno escuro e riscos de velocidade azuis */
 const POSES={
  run:{h:[77,11],l:['M67 28L54 33L49 45','M54 52L41 67L20 72','M70 24L54 52','M54 52L73 57L68 80','M68 28L81 39L91 29']},
  jog:{h:[60,12],l:['M56 28L45 37L43 48','M50 53L42 72L31 84','M57 25L50 53','M50 53L61 70L60 92','M56 29L66 40L75 35']},
  walk:{h:[52,11],l:['M51 29L41 40L39 52','M50 53L45 74L41 94','M51 23L50 53','M50 53L56 74L60 94','M51 29L61 40L63 52']},
  wave:{h:[52,11],l:['M51 29L41 40L39 52','M50 53L46 74L43 94','M51 23L50 53','M50 53L55 74L58 94','M51 29L62 21L64 6']},
  win:{h:[50,13],l:['M50 30L38 20L33 5','M50 55L42 75L36 94','M50 25L50 55','M50 55L60 74L72 86','M50 30L62 20L67 5']}};
 const STREAK=(x,y,len,w,o)=>`<path d="M${x} ${y}L${x+len} ${y-w/2}Q${x+len+w} ${y} ${x+len} ${y+w/2}Z" fill="url(#obStreak)" opacity="${o}"/>`;
 const fig=(x,y,s,pose,c=N,streaks)=>{const P=POSES[pose],F=c===W?B:W;let g='';
  if(streaks)g+=STREAK(-12,22,52,6,1)+STREAK(-2,34,42,5,.85)+STREAK(-18,46,54,6,.95)+STREAK(-4,60,34,4,.7);
  P.l.forEach(d=>{g+=`<path d="${d}" ${st(c,12.5)}/>`});P.l.forEach(d=>{g+=`<path d="${d}" ${st(F,7.5)}/>`});
  g+=`<circle cx="${P.h[0]}" cy="${P.h[1]}" r="9" fill="${F}" stroke="${c}" stroke-width="2.6"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`};
 const speed=(x,y,c=T)=>`<path d="M${x} ${y}h-22M${x+4} ${y+12}h-30M${x} ${y+24}h-18" ${st(c,4)}/>`;
 const sparks=(pts,c=T)=>pts.map(([x,y,r])=>`<path d="M${x} ${y-r}V${y+r}M${x-r} ${y}H${x+r}" ${st(c,3)}/>`).join('');
 const svg=b=>`<svg class="ob-ill" viewBox="0 0 320 170" aria-hidden="true"><defs><linearGradient id="obStreak" x1="0" x2="1"><stop offset="0" stop-color="#2FB8FF" stop-opacity="0"/><stop offset="1" stop-color="#1E9BFF"/></linearGradient></defs>${b}</svg>`;
 const S={
  welcome:svg(`<circle cx="226" cy="70" r="58" fill="${L}"/><circle cx="226" cy="70" r="36" fill="#FFE2C8"/>
   <path d="M-10 150C80 112 220 112 330 146V170H-10z" fill="${B}"/><path d="M-10 160C90 128 220 128 330 158" ${st(W,3)} stroke-dasharray="10 9" opacity=".7"/>
   ${fig(118,36,1.05,'run',N,1)}${sparks([[60,40,6],[282,128,5],[40,96,4]])}`),
  name:svg(`<rect x="150" y="22" width="128" height="62" rx="22" fill="${W}" stroke="${L}" stroke-width="3"/><path d="M170 82l-8 18 26-16z" fill="${W}"/>
   <text x="214" y="64" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-style="italic" font-size="34" fill="${B}">OLÁ!</text>
   <ellipse cx="108" cy="160" rx="60" ry="7" fill="${L}"/>${fig(58,60,1,'wave')}${sparks([[296,30,5],[136,24,4]])}`),
  level:svg(`<rect x="34" y="122" width="80" height="42" rx="6" fill="${L}"/><rect x="120" y="98" width="80" height="66" rx="6" fill="#B9D0F7"/><rect x="206" y="70" width="80" height="94" rx="6" fill="${B}"/>
   ${fig(44,52,.72,'walk')}${fig(130,28,.72,'jog')}${fig(210,0,.72,'run',N,1)}`),
  vol:svg(`<path d="M30 140H290" ${st(L,4)}/>${[[50,118],[100,98],[150,104],[200,72],[250,50]].map(([x,y],i)=>`<rect x="${x-14}" y="${y}" width="28" height="${140-y}" rx="7" fill="${i===4?B:L}"/>`).join('')}
   <path d="M50 104L100 84L150 90L200 58L250 36" ${st(T,4)}/><circle cx="250" cy="36" r="7" fill="${T}"/><path d="M258 20l14-8" ${st(O,4)}/>`),
  goal:svg(`<circle cx="190" cy="86" r="62" fill="${L}"/><circle cx="190" cy="86" r="44" fill="${W}"/><circle cx="190" cy="86" r="27" fill="#B9D0F7"/><circle cx="190" cy="86" r="11" fill="${B}"/>
   <path d="M104 150L182 92" ${st(N,5)}/><path d="M182 92l-14 2 4 7z" fill="${N}"/><path d="M104 150l-10-4m10 4l2-10" ${st(O,5)}/>${sparks([[276,28,6],[96,50,5]])}`),
  race:svg(`<rect x="70" y="30" width="180" height="124" rx="16" fill="${W}" stroke="${L}" stroke-width="3"/><rect x="70" y="30" width="180" height="34" rx="16" fill="${B}"/><rect x="70" y="50" width="180" height="14" fill="${B}"/>
   <path d="M110 22v20M210 22v20" ${st(N,7)}/>
   <rect x="96" y="78" width="128" height="58" rx="8" fill="#FFF3EA" stroke="${O}" stroke-width="3"/><text x="160" y="117" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="30" fill="${O}">PROVA</text>
   <path d="M262 58v86" ${st(N,4)}/><path d="M264 60h34l-8 12 8 12h-34z" fill="${T}"/>`),
  days:svg(`<rect x="22" y="40" width="276" height="96" rx="18" fill="${W}" stroke="${L}" stroke-width="3"/>
   ${['S','T','Q','Q','S','S','D'].map((d,i)=>{const x=50+i*37,on=[0,2,4,5].includes(i);return `<text x="${x}" y="70" text-anchor="middle" font-family="Barlow,sans-serif" font-weight="700" font-size="15" fill="#617287">${d}</text><circle cx="${x}" cy="102" r="14" fill="${on?T:L}"/>${on?`<path d="M${x-6} ${102}l4 5 8-9" ${st(W,3.5)}/>`:''}`}).join('')}`),
  health:svg(`<path d="M160 150C92 106 70 80 70 56c0-22 17-38 38-38 22 0 34 14 52 30 18-16 30-30 52-30 21 0 38 16 38 38 0 24-22 50-90 94z" fill="#FFE3E0"/>
   <path d="M64 92h58l12-26 18 52 16-40 10 14h78" ${st('#E5534B',6)}/>${sparks([[268,30,6],[50,40,5]],B)}`),
  weekly:svg(`<path d="M128 40h64l84 124H44z" fill="#C9D3DF"/><path d="M160 46v12M160 72v18M160 106v24M160 146v18" ${st(W,5)}/>
   <path d="M-10 164h340" ${st(L,6)}/>
   <path d="M60 150V96M260 150V96" ${st(N,4)}/><rect x="30" y="76" width="60" height="26" rx="6" fill="${B}"/><rect x="230" y="76" width="60" height="26" rx="6" fill="${T}"/>
   <text x="60" y="95" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="18" fill="${W}">5 KM</text>
   <text x="260" y="95" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="18" fill="${N}">10 KM</text>
   ${fig(126,62,.86,'jog',N,1)}${sparks([[300,30,5],[24,36,5]])}`),
  summary:svg(`<path d="M70 160V40M250 160V40" ${st(N,7)}/><rect x="62" y="30" width="196" height="34" rx="8" fill="${B}"/>
   <text x="160" y="54" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-style="italic" font-size="22" fill="${W}">CHEGADA</text>
   <path d="M78 160h164" ${st(L,6)} stroke-dasharray="12 10"/>${fig(118,70,.88,'win')}
   ${[[40,30,O],[290,40,T],[30,110,B],[296,120,O],[110,90,T],[214,96,O],[200,20,T]].map(([x,y,c],i)=>`<rect x="${x}" y="${y}" width="9" height="5" rx="2" fill="${c}" transform="rotate(${i*37} ${x} ${y})"/>`).join('')}`)
 };
 /* ícones das opções (24×24) */
 const ic=b=>`<svg viewBox="0 0 24 24" width="26" height="26" ${st('currentColor',2)} aria-hidden="true">${b}</svg>`;
 const tx=t=>`<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><text x="12" y="16.5" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="${t.length>2?11:13}" fill="currentColor">${t}</text></svg>`;
 const I={
  walk:ic('<circle cx="12" cy="4" r="2"/><path d="M12 7v6l-3 7M12 13l3 7M12 9l-3 3M12 9l3 3"/>'),
  jog:ic('<circle cx="14" cy="4" r="2"/><path d="M13 7l-2 6 4 3 1 5M11 13l-3 6M12 9l-4 1M13 8l4 3"/>'),
  medal:ic('<circle cx="12" cy="15" r="5"/><path d="M8.5 11.5L6 3h4l2 5 2-5h4l-2.5 8.5"/><path d="M12 13v4"/>'),
  habit:ic('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9h16M8 3v4M16 3v4M9 14l2 2 4-4"/>'),
  back:ic('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>'),
  fit:ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  bolt:ic('<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>'),
  ok:ic('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>'),
  hurt:ic('<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)"/><path d="M10 11h.01M12 13h.01M14 11h.01"/>'),
  cond:ic('<path d="M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6z"/><path d="M12 9v6M9 12h6"/>'),
  k5:tx('5K'),k10:tx('10K'),k21:tx('21K'),k42:tx('42K')};
 return {S,I}})();

/* Questionário inicial: boas-vindas, nome, nível, volume atual, objetivo, prova, dias, saúde (+idade), meta semanal e resumo */
const OB_RACE=new Set(['5k','10k','half','marathon']);let OB={i:0,a:{},dir:1};
const OB_Q={
 welcome:{ill:'welcome',type:'intro'},
 name:{ill:'name',t:'Como podemos te chamar?',s:'Aparece no seu perfil e nos cartões de compartilhar. Pode deixar em branco.',type:'text',key:'name',ph:'Seu nome'},
 level:{ill:'level',t:'Qual é a sua experiência com corrida?',type:'opt',key:'level',req:1,auto:1,opts:[['beginner','Estou começando','Ou voltando depois de uma pausa longa','walk'],['intermediate','Corro de vez em quando','Consigo correr uns 5 km','jog'],['advanced','Corro com regularidade','Já treino ou participo de provas','medal']]},
 vol:{ill:'vol',t:'Quanto você corre hoje, por semana?',s:'Uma média das últimas semanas. Ajuda a sugerir uma meta realista.',type:'chips',key:'vol',req:1,auto:1,opts:[['0','Ainda não corro'],['lt10','Até 10 km'],['10-20','10 a 20 km'],['20-40','20 a 40 km'],['40+','Mais de 40 km']]},
 goal:{ill:'goal',t:'Qual é o seu objetivo principal?',type:'opt',key:'goal',req:1,auto:1,opts:[['base','Criar o hábito','Ganhar resistência aos poucos','habit'],['return','Voltar a correr','Com segurança, depois de uma pausa','back'],['weight','Condicionamento','Saúde e controle de peso','fit'],['speed','Ficar mais rápido','Melhorar o ritmo','bolt'],['5k','Melhorar nos 5 km','','k5'],['10k','Correr 10 km','','k10'],['half','Meia maratona','21,1 km','k21'],['marathon','Maratona','42,2 km','k42']]},
 race:{ill:'race',t:'Você já tem uma prova marcada?',s:'Opcional. Com a data, o plano passa pelas fases de preparação e chega descansado no dia.',type:'date',key:'race'},
 days:{ill:'days',t:'Quantos dias por semana você pode correr?',s:'Os outros dias ficam para descanso, que também faz parte do treino.',type:'days',key:'days',req:1,auto:1,opts:[['3','Bom para começar'],['4','Equilíbrio'],['5','Exige boa recuperação']]},
 health:{ill:'health',t:'Como está sua saúde para correr?',s:'Fica só no seu aparelho e deixa o plano mais cuidadoso quando preciso.',type:'opt',key:'health',req:1,opts:[['ok','Estou bem','Sem dor ou restrição','ok'],['injury','Tenho dor ou lesão recente','','hurt'],['cond','Tenho condição que exige acompanhamento','Coração, pressão, diabetes, gestação…','cond']]},
 weekly:{ill:'weekly',t:'Qual será sua meta semanal?',type:'weekly',key:'weekly'}};
const obSteps=()=>['welcome','name','level','vol','goal',...(OB_RACE.has(OB.a.goal)?['race']:[]),'days','health','weekly','summary'];
const obSick=()=>!!(OB.a.health&&OB.a.health!=='ok');
const OB_VOL={'0':6,'lt10':8,'10-20':15,'20-40':28,'40+':45};
const obSug=()=>{const a=OB.a,l=obSick()?'beginner':a.level||'beginner';let v=OB_VOL[a.vol]||(l==='beginner'?8:l==='intermediate'?15:25);if(a.goal==='marathon')v=Math.max(v,20);else if(a.goal==='half')v=Math.max(v,15);if(obSick())v=Math.min(v,8);return v};
function obEff(){const a=OB.a,sick=obSick();return{level:sick?'beginner':(a.level||'beginner'),goal:sick?'return':(a.goal||'base'),days:Number(a.days||3),race:sick||!OB_RACE.has(a.goal)?'':(a.race||''),weekly:Math.max(1,parseFloat(String(a.weekly||obSug()).replace(',','.'))||obSug())}}
function obStart(redo){
 OB={i:redo?1:0,dir:1,a:redo?{name:profile.name||'',level:coachPrefs.level,vol:profile.vol||'',goal:coachPrefs.goal,days:String(coachPrefs.days||3),race:coachPrefs.race||'',health:profile.health||'',age:profile.age||'',weekly:goal}:{}};
 $('#ob').hidden=false;obRender()}
function obSummary(){const e=obEff(),a=OB.a;
 return `${OBI.S.summary}<h1>Tudo pronto${a.name?', '+esc(a.name.trim().split(' ')[0]):''}!</h1><p class="ob-s">Montamos seu ponto de partida. Dá para ajustar tudo depois no Treinador e no Perfil.</p><div class="ob-sum"><div><small>Nível</small><b>${LV[e.level]}</b></div><div><small>Objetivo</small><b>${coachGoalName(e.goal)}</b></div><div><small>Dias por semana</small><b>${e.days}</b></div><div><small>Meta semanal</small><b>${fK1(e.weekly)} km</b></div>${e.race?`<div><small>Prova</small><b>${new Date(e.race+'T12:00:00').toLocaleDateString('pt-BR')}</b></div>`:''}</div>`+(obSick()?'<div class="ob-warn">Pela sua resposta sobre saúde, o plano começa bem conservador (nível Iniciante, objetivo Voltar a correr). Procure orientação profissional antes de treinar.</div>':'')}
function obNextStep(){const st=obSteps();if(OB.i===st.length-1)obFinish();else{OB.i++;OB.dir=1;obRender()}}
function obRender(){
 const st=obSteps(),k=st[OB.i],last=OB.i===st.length-1,a=OB.a,q=OB_Q[k]||{};let h='';
 const n=st.length-2+(OB.a.goal?0:1),pos=Math.min(n,Math.max(0,OB.i-1));
 $('#obBar').style.width=(k==='welcome'?0:k==='summary'?100:(pos+1)/n*100)+'%';$('#obCount').textContent=k==='welcome'||k==='summary'?'':(pos+1)+' de '+n;
 $('#obBack').style.visibility=OB.i?'visible':'hidden';$('#ob').classList.toggle('intro',k==='welcome');
 if(k==='summary')h=obSummary();
 else if(k==='welcome')h=`${OBI.S.welcome}<h1>Bem-vindo ao Pista</h1><p class="ob-s ob-lead">Responda algumas perguntas rápidas (leva cerca de 1 minuto) e montamos um plano de treino do seu jeito.</p><ul class="ob-feats"><li>${OBI.I.habit}<span>Plano semanal que se ajusta ao seu histórico</span></li><li>${OBI.I.jog}<span>Corridas com GPS, ritmo e aviso por voz</span></li><li>${OBI.I.fit}<span>Seus dados ficam no seu aparelho</span></li></ul>`;
 else{h=`${OBI.S[q.ill]||''}<h1>${q.t}</h1>`+(q.s?`<p class="ob-s">${q.s}</p>`:'');
  if(q.type==='opt')h+=q.opts.map(o=>`<button class="ob-opt${String(a[q.key])===o[0]?' on':''}" data-v="${o[0]}">${o[3]?`<i class="ob-ic">${OBI.I[o[3]]}</i>`:''}<span><b>${o[1]}</b>${o[2]?`<small>${o[2]}</small>`:''}</span></button>`).join('');
  else if(q.type==='chips')h+=`<div class="ob-list">${q.opts.map(o=>`<button class="ob-opt ob-row${String(a[q.key])===o[0]?' on':''}" data-v="${o[0]}"><b>${o[1]}</b></button>`).join('')}</div>`;
  else if(q.type==='days')h+=`<div class="ob-days">${q.opts.map(o=>`<button class="ob-day${String(a.days)===o[0]?' on':''}" data-v="${o[0]}"><b>${o[0]}</b><span>dias</span><small>${o[1]}</small></button>`).join('')}</div>`;
  else if(q.type==='text')h+=`<input type="text" id="obIn" maxlength="40" autocomplete="given-name" placeholder="${q.ph}" value="${esc(a.name||'')}">`;
  else if(q.type==='date')h+=`<input type="date" id="obIn" value="${esc(a.race||'')}"><button class="link ob-nodate" id="obNoDate">Ainda não tenho data</button>`;
  else if(q.type==='weekly'){if(!a.weekly)a.weekly=obSug();const sg=obSug(),vals=[...new Set([5,8,10,15,20,25,30,40,sg])].sort((x,y)=>x-y);
   h+=`<p class="ob-s">Sugestão para você: <b>${sg} km</b>. O Treinador aumenta aos poucos conforme você evolui.</p><div class="ob-chips">${vals.map(v=>`<button class="ob-chip${+a.weekly===v?' on':''}" data-w="${v}">${v} km${v===sg?' ★':''}</button>`).join('')}</div><label for="obIn">Ou digite outro valor (km)</label><input type="text" id="obIn" inputmode="decimal" value="${esc(a.weekly)}">`}
  if(k==='health'){h+=`<label for="obAge">Sua idade (opcional)</label><input type="text" id="obAge" inputmode="numeric" maxlength="2" placeholder="Ex.: 35" value="${esc(a.age||'')}"><p class="ob-s" style="margin-top:6px">A partir dos 50 anos a progressão fica mais gradual.</p>`;
   if(obSick())h+='<div class="ob-warn">Antes de treinar, converse com um médico ou profissional de saúde. Vamos começar com um plano bem conservador.</div>'}}
 const B=$('#obBody');B.innerHTML=`<div class="ob-step ${OB.dir<0?'bk':''}">${h}</div>`;B.scrollTop=0;
 $('#obNext').textContent=k==='welcome'?'Vamos lá':last?'Começar a treinar':'Continuar';$('#obNext').disabled=!!(q.req&&!a[q.key]);
 $('#obSkip').hidden=last;
 B.querySelectorAll('.ob-opt,.ob-day').forEach(b=>b.onclick=()=>{a[q.key]=b.dataset.v;B.querySelectorAll('.ob-opt,.ob-day').forEach(x=>x.classList.toggle('on',x===b));$('#obNext').disabled=false;
  if(k==='health'){obRender();return}
  if(q.auto){const my=OB.i;setTimeout(()=>{if(OB.i===my&&!$('#ob').hidden)obNextStep()},260)}});
 B.querySelectorAll('.ob-chip').forEach(b=>b.onclick=()=>{a.weekly=b.dataset.w;obRender()});
 const inp=$('#obIn');if(inp){inp.oninput=()=>{a[q.key]=inp.value;if(k==='weekly')B.querySelectorAll('.ob-chip').forEach(c=>c.classList.toggle('on',parseFloat(String(inp.value).replace(',','.'))===+c.dataset.w))};inp.onkeydown=e=>{if(e.key==='Enter')$('#obNext').click()}}
 const ag=$('#obAge');if(ag)ag.oninput=()=>{a.age=ag.value.replace(/\D/g,'')};
 const nd=$('#obNoDate');if(nd)nd.onclick=()=>{a.race='';obNextStep()}}
function obFinish(){const e=obEff(),a=OB.a,age=parseInt(a.age);
 profile={...profile,name:(a.name||'').trim()||profile.name||'',age:age>0&&age<110?age:null,health:a.health||'ok',vol:a.vol||''};store.set('pista.profile',profile);
 coachPrefs={goal:e.goal,level:e.level,days:e.days,race:e.race};store.set('pista.coachPrefs',coachPrefs);coachPlan=null;store.set('pista.coachPlan',null);
 goal=e.weekly;store.set('pista.goal',goal);store.set('pista.onboarded',{v:2,at:Date.now()});
 $('#ob').hidden=true;navAvatar();tab(5)}
$('#obNext').onclick=obNextStep;
$('#obBack').onclick=()=>{if(OB.i>0){OB.i--;OB.dir=-1;obRender()}};
$('#obSkip').onclick=()=>{store.set('pista.onboarded',{v:2,at:Date.now(),skipped:true});$('#ob').hidden=true;if(curTab===0)previewStart()};
$('#obRedo').onclick=()=>obStart(true);
(async()=>{
 if(await kvRestore()){sbAuth=store.get('pista.auth',null);profile=store.get('pista.profile',{name:''});goal=store.get('pista.goal',20);coachPrefs=store.get('pista.coachPrefs',{goal:'base',level:'beginner'});coachPlan=store.get('pista.coachPlan',null);plan=store.get('pista.plan',null)}
 navAvatar();restoreActiveSession();
 ui();
 dbBoot();
 googleListen();
 updStart();
 if(!sbAuth)showGate();
 else if(!store.get('pista.onboarded',null)){if(runs.length)store.set('pista.onboarded',{v:1,at:Date.now(),auto:true});else obStart(false)}
})();
