/* Pista · Treinos, GPS, gravação, estatísticas e salvar corrida */
const PRE=[{nome:'Corrida livre'},{nome:'6 × 400 m',aq:'10min',rep:6,tiro:'400m',desc:'90s',des:'5min'},{nome:'5 × 1 km',aq:'10min',rep:5,tiro:'1km',desc:'2min',des:'5min'},{nome:'Fartlek 8 × 1 min',aq:'8min',rep:8,tiro:'1min',desc:'2min',des:'5min'}];
let plan=store.get('pista.plan',null);
function parseSeg(x){const m=String(x||'').trim().toLowerCase().replace(',','.').match(/^(\d+(?:\.\d+)?)\s*(km|m|min|s)$/);if(!m)return null;const v=+m[1],u=m[2];return u==='km'?{t:'d',v:v*1000}:u==='m'?{t:'d',v}:u==='min'?{t:'t',v:v*60}:{t:'t',v}}
const lab=q=>q.t==='t'?(q.v<60?q.v+' s':q.v%60?fT(q.v):q.v/60+' min'):(q.v>=1000?q.v/1000+' km':q.v+' m');
function segs(d){if(!d||!d.rep)return[];const o=[],add=(n,x)=>{const p=parseSeg(x);if(p)o.push({n,...p})};add('Aquecimento',d.aq);for(let i=1;i<=d.rep;i++){add(d.rep>1?`${d.label||'Tiro'} ${i}/${d.rep}`:(d.label||'Tiro'),d.tiro);if(i<d.rep)add(`Descanso ${i}/${d.rep}`,d.desc)}add('Desaquecimento',d.des);return o}
function segTick(){const q=S.sg[S.si];if(S.st!=='running'||!q)return;const e=el(),d=q.t==='t'?e-S.s0.e:S.dist-S.s0.d;
 if(d>=q.v){S.laps.push({n:q.n,t:+(e-S.s0.e).toFixed(1),d:Math.round(S.dist-S.s0.d)});S.s0={e,d:S.dist};S.si++;const nx=S.sg[S.si];say(nx?nx.n+', '+lab(nx):'Treino concluído. Bom trabalho!');if(navigator.vibrate)navigator.vibrate([300,100,300])}}
function segUI(){const B=$('#seg');B.hidden=!S.sg.length;if(!S.sg.length)return;const q=S.sg[S.si];
 if(!q){B.innerHTML='<b class="num">Treino concluído</b>';return}
 const dn=q.t==='t'?el()-S.s0.e:S.dist-S.s0.d,rem=Math.max(0,q.v-dn),nx=S.sg[S.si+1];
 B.innerHTML=`<div class="row"><b class="num">${q.n}</b><b class="num">${q.t==='t'?fT(rem):Math.round(rem)+' m'}</b></div><div class="bar"><i style="width:${Math.min(100,dn/q.v*100)}%"></i></div><small>${nx?'Depois: '+nx.n+' · '+lab(nx):'Último trecho'}</small>`}
function planSheet(){const d=plan||{},f=(id,l,v,im)=>`<label for="${id}">${l}</label><input type="text" id="${id}" value="${esc(v)}"${im?' inputmode="numeric"':''}>`;
 sheet(`<h1>Treino</h1>${PRE.map((p,i)=>`<button class="item" data-i="${i}"><b class="num">${p.nome}</b></button>`).join('')}<h2>Personalizar</h2>${f('pa','Aquecimento (ex.: 10min)',d.aq)}${f('pr','Repetições',d.rep,1)}${f('pt','Tiro (ex.: 400m, 1km, 2min)',d.tiro)}${f('pd','Descanso (ex.: 90s)',d.desc)}${f('pz','Desaquecimento (ex.: 5min)',d.des)}<div class="btns" style="margin-top:18px"><button class="sec" id="pc">Cancelar</button><button class="main" id="ps">Usar este treino</button></div>`);
 $('#sin').querySelectorAll('.item').forEach(b=>b.onclick=()=>{const p=PRE[+b.dataset.i];plan=p.rep?p:null;store.set('pista.plan',plan);close();ui()});
 $('#pc').onclick=close;
 $('#ps').onclick=()=>{const g=id=>$('#'+id).value.trim(),rep=parseInt(g('pr'));
  if(!(rep>0)||!parseSeg(g('pt'))||[g('pa'),g('pd'),g('pz')].some(x=>x&&!parseSeg(x))){alert('Use valores como 400m, 1km, 90s ou 2min, e informe as repetições.');return}
  plan={nome:`${rep} × ${g('pt')}`,aq:g('pa'),rep,tiro:g('pt'),desc:g('pd'),des:g('pz')};store.set('pista.plan',plan);close();ui()}}

/* GPS */
function chip(){const c=$('#chip');if(S.st==='idle'&&prevW==null){c.textContent='GPS desligado';c.className='';return}
 if(gps==null){c.textContent='Buscando sinal…';c.className='fraco'}else if(gps<=15){c.textContent='GPS forte';c.className='ok'}else{c.textContent='GPS fraco';c.className='fraco'}}
function onErr(e){if(e.code===1){alert('Permita o acesso à localização para registrar a corrida.');reset()}else{gps=null;chip()}}
/* Filtro de Kalman simples: suaviza o "serrilhado" do GPS pesando cada ponto pela precisão informada */
function gpsSmooth(lat,lon,acc,ts){acc=Math.max(Number(acc)||10,3);const K=S.kf;
 if(!K||S.gap){S.kf={lat,lon,v:acc*acc,t:ts};return[lat,lon]}
 const dt=Math.max(0,(ts-K.t)/1000);if(dt>0){K.v+=dt*9;K.t=ts}const k=K.v/(K.v+acc*acc);K.lat+=k*(lat-K.lat);K.lon+=k*(lon-K.lon);K.v=(1-k)*K.v;return[K.lat,K.lon]}
const autoOn=()=>store.get('pista.autoPause',true)!==false;
function autoPauseNow(){const t=Math.max(S.last,S.moveT||S.last);S.act+=Math.max(0,t-S.last);S.st='paused';S.auto=true;const q=S.pts[S.pts.length-1];S.autoPt=q?[q[0],q[1]]:null;
 saveActiveSession();say('Pausa automática');if(navigator.vibrate)navigator.vibrate(200);ui()}
function autoResume(){S.st='running';S.last=Date.now();S.gap=true;S.auto=false;S.moveT=Date.now();saveActiveSession();say('Corrida retomada');if(navigator.vibrate)navigator.vibrate([100,80,100]);ui()}
function autoCheck(){if(S.st!=='running'||!autoOn()||S.dist<30)return;const now=Date.now();if(now-(S.fixT||0)<8000&&now-Math.max(S.moveT||0,S.last)>12000)autoPauseNow()}
function onPos(p){
 const a=p.coords.accuracy;
 {const la=Number(p.coords.latitude),lo=Number(p.coords.longitude);if(Number.isFinite(la)&&Number.isFinite(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180){LIVE.lat=la;LIVE.lon=lo;LIVE.acc=a;const h=Number(p.coords.heading),sp=p.coords.speed==null?NaN:Number(p.coords.speed);LIVE.sp=Number.isFinite(sp)?sp:0;if(p.coords.heading!=null&&Number.isFinite(h)&&h>=0&&(sp>=1||!Number.isFinite(sp)))LIVE.hd=h;glPos()}}
 gps=a;chip();
 if(Number.isFinite(a)&&a<=30&&S.st!=='idle')S.fixT=Date.now();
 if(S.st==='paused'&&S.auto&&Number.isFinite(a)&&a<=30){const la=Number(p.coords.latitude),lo=Number(p.coords.longitude),sp=Number(p.coords.speed);
  if(S.autoPt&&hav(S.autoPt,[la,lo])>Math.max(12,a)&&(!Number.isFinite(sp)||sp>=1.2))autoResume();else if(!S.autoPt)S.autoPt=[la,lo];return}
 if(S.st!=='running'||!Number.isFinite(a)||a>30)return;
 const lat=Number(p.coords.latitude),lon=Number(p.coords.longitude);if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
 const sm=gpsSmooth(lat,lon,a,p.timestamp),pt=[+sm[0].toFixed(6),+sm[1].toFixed(6)],n=S.pts.length,q=S.pts[n-1];
 if(!q||S.gap){S.pts.push([...pt,+S.dist.toFixed(1),+el().toFixed(1),Number.isFinite(p.coords.altitude)?p.coords.altitude:null,a]);S.gap=false;S.ptT=p.timestamp;return}
 const d=hav(q,pt),dt=(p.timestamp-S.ptT)/1000;
 if(!Number.isFinite(d)||d<2.5||dt<=0||d/dt>Math.min(9,Math.max(5,8-(a/30))))return;
 S.dist+=d;S.ptT=p.timestamp;S.moveT=Date.now();S.pts.push([...pt,+S.dist.toFixed(1),+el().toFixed(1),Number.isFinite(p.coords.altitude)?p.coords.altitude:null,a]);
 segTick();while(S.dist>=(S.splits.length+1)*1000){const t=el(),k=S.splits.length+1,prev=S.splits[k-2]||0,s=Math.round(t-prev);S.splits.push(t);
  say(`${k} ${k>1?'quilômetros':'quilômetro'}. Último quilômetro em ${Math.floor(s/60)} minutos e ${s%60} segundos.`)}
}
function say(t){if(!$('#voz').checked||!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';speechSynthesis.speak(u)}
async function lock(){try{if(navigator.wakeLock&&S.st==='running')S.wl=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')lock();else{saveActiveSession();try{localStorage.setItem('pista.lastOpen',String(Date.now()))}catch(e){}}});
window.addEventListener('pagehide',()=>saveActiveSession());
window.addEventListener('beforeunload',e=>{if(S.st!=='idle'){e.preventDefault();e.returnValue=''}});

function curPace(){const P=S.pts,n=P.length;if(n<2)return NaN;const b=P[n-1];if(el()-b[3]>20)return NaN;
 for(let i=n-2;i>=0;i--){const dd=b[2]-P[i][2],de=b[3]-P[i][3];if((de>=20&&dd>=30)||i===0)return dd>5?de/(dd/1000):NaN}return NaN}
let lastSessionSave=0;
/* Notificação da corrida: km, tempo e ritmo médio, atualizados durante a gravação; tocar nela abre o app */
const NID=28351;let nfT=0,nfTxt='',nfCh=false,nfOn=false;
async function liveNotify(force){
 if(!NATIVE||S.st==='idle')return;const now=Date.now();if(!force&&now-nfT<4000)return;nfT=now;nfOn=true;
 const LN=capPlugin('LocalNotifications');if(!LN||!LN.schedule)return;
 try{
  const ap=fP(S.dist>=50?el()/(S.dist/1000):NaN),title=S.st==='paused'?'Corrida pausada':'Pista · gravando corrida',body=fK(S.dist)+' km  ·  '+fT(el())+'  ·  '+ap+' /km';
  if(title+body===nfTxt)return;
  if(!nfCh){nfCh=true;if(LN.createChannel)await LN.createChannel({id:'pista_live',name:'Corrida em andamento',description:'Distância, tempo e ritmo durante a corrida',importance:2,visibility:1,vibration:false})}
  nfTxt=title+body;
  await LN.schedule({notifications:[{id:NID,title,body,channelId:'pista_live',ongoing:true,autoCancel:false}]});
  if(!nfOn)liveNotifyOff()
 }catch(e){}}
function liveNotifyOff(){nfOn=false;nfTxt='';nfT=0;if(!NATIVE)return;try{const LN=capPlugin('LocalNotifications');if(!LN)return;/* cancel() só apaga as agendadas; a que já está na barra sai com removeDeliveredNotifications */
 if(LN.removeDeliveredNotifications)LN.removeDeliveredNotifications({notifications:[{id:NID,title:'',body:''}]}).catch(()=>{});if(LN.cancel)LN.cancel({notifications:[{id:NID}]}).catch(()=>{})}catch(e){}}
function live(){liveNotify();autoCheck();segTick();if($('#s0').classList.contains('on'))liveUI();if(S.st!=='idle'&&Date.now()-lastSessionSave>15000){saveActiveSession();lastSessionSave=Date.now()}}
function liveUI(){segUI();if(S.st!=='idle'){recUI();return}$('#dist').textContent=fK(S.dist);$('#tm').textContent=fT(el());$('#cp').textContent=fP(curPace());$('#ap').textContent=fP(S.dist>=50?el()/(S.dist/1000):NaN);showRoute($('#map'),S.pts,S.st==='running'||(S.st==='idle'&&LIVE.lat!=null));idleMap()}
function ui(){const m=$('#bmain'),e=$('#bend');
 if(S.st==='idle'){m.textContent='Iniciar';m.className='go-btn';e.disabled=true}
 else if(S.st==='running'){m.textContent='Pausar';m.className='go-btn';e.disabled=false}
 else{m.textContent='Continuar';m.className='go-btn';e.disabled=false}
 $('#bman').hidden=$('#bplan').hidden=S.st!=='idle';$('#bplanT').textContent=plan?plan.nome:'Corrida livre';goWeek();syncRec();chip();live()}
function stop(){gpsStop();liveNotifyOff();clearInterval(S.tick);try{S.wl&&S.wl.release()}catch(e){}S.wl=null}
function reset(){stop();clearActiveSession();S={st:'idle',pts:[],dist:0,act:0,last:0,splits:[],sg:[],si:0,s0:{e:0,d:0},laps:[],mlaps:[],wid:null,tick:null,wl:null,gap:true,ptT:0,start:0};gps=null;ui();if(curTab===0)previewStart()}
function startNow(){
 if(!BG&&!navigator.geolocation){alert('Este navegador não tem acesso a GPS.');return}
 previewStop();S.st='running';S.last=Date.now();S.start=Date.now();S.moveT=Date.now();S.fixT=0;S.auto=false;S.kf=null;S.gap=true;hrv=[];S.sg=segs(plan);S.si=0;S.s0={e:0,d:0};S.laps=[];if(S.sg.length)say(S.sg[0].n+', '+lab(S.sg[0]));
 gpsStart();
 S.tick=setInterval(live,1000);lock();saveActiveSession();ui();say('Corrida iniciada.')}
function toggle(){
 if(S.st==='idle')return start();
 if(S.st==='running'){S.act+=Date.now()-S.last;S.st='paused';S.auto=false;gpsStop();try{S.wl&&S.wl.release()}catch(e){}S.wl=null}else{S.last=Date.now();S.gap=true;S.st='running';S.auto=false;S.moveT=Date.now();if(S.wid==null)gpsStart();clearInterval(S.tick);S.tick=setInterval(live,1000);lock()}
 saveActiveSession();ui()}
/* Subida acumulada: a altitude do GPS oscila muito; usa só pontos com boa precisão,
   média aparada numa janela de ±40 s e só conta subidas de 5 m ou mais */
function elevGain(P,W=40,H=5){
 const q=P.filter(p=>p[4]!=null&&Number.isFinite(Number(p[4]))&&!(Number(p[5])>20)).map(p=>[Number(p[3]),Number(p[4])]);
 if(q.length<10)return 0;const n=q.length,sm=[];let j0=0,j1=0;
 for(let i=0;i<n;i++){while(q[j0][0]<q[i][0]-W)j0++;while(j1<n-1&&q[j1+1][0]<=q[i][0]+W)j1++;
  const w=q.slice(j0,j1+1).map(x=>x[1]).sort((a,b)=>a-b),k=Math.floor(w.length/4),c=w.length-2*k>0?w.slice(k,w.length-k):w;sm.push(c.reduce((a,b)=>a+b,0)/c.length)}
 let a=0,ref=sm[0];for(const v of sm){if(v-ref>=H){a+=v-ref;ref=v}else if(ref-v>=H)ref=v}return Math.round(a)}
const STATS=new Map();
function statsOf(r){if(!r)return{};const P=Array.isArray(r.pts)?r.pts:[];if(P.length<2)return r.gpsStats||{};
 const k=r.id+':'+P.length;let z=STATS.get(k);if(!z){z={...routeStats(P),...(r.gpsStats?{maxSpeed:r.gpsStats.maxSpeed,gpsAccuracy:r.gpsStats.gpsAccuracy}:{})};z.ascent=elevGain(P);STATS.set(k,z)}return z}
function routeStats(points){
 const P=Array.isArray(points)?points:[];let ascent=0,maxSpeed=0,accSum=0,accN=0;
 for(const p of P)if(Number.isFinite(p[5])){accSum+=p[5];accN++}
 for(let i=0,j=0;i<P.length;i++){
  while(j<i&&Number(P[i][3])-Number(P[j+1][3])>=10)j++;
  const dt=Number(P[i][3])-Number(P[j][3]),dd=Number(P[i][2])-Number(P[j][2]);
  if(dt>=10&&dd>=0)maxSpeed=Math.max(maxSpeed,dd/dt*3.6);
 }
 ascent=elevGain(P);
 return {ascent:Math.round(ascent),maxSpeed:+maxSpeed.toFixed(1),gpsAccuracy:accN?+(accSum/accN).toFixed(1):null};
}
const rd=q=>[q[0],q[1],q[2],q[3],q[4]==null?null:Math.round(q[4]*10)/10,q[5]==null?null:Math.round(q[5])];
function thin(P,max=2200){if(P.length>max){const k=P.length/max,o=[];for(let i=0;i<max;i++)o.push(P[Math.floor(i*k)]);o.push(P[P.length-1]);P=o}return P.map(rd)}
// Interpola o tempo no ponto exato de uma distância acumulada, inclusive entre amostras GPS.
function timeAtDistance(points,target){
 if(!points||points.length<2)return null;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],da=Number(a[2]),db=Number(b[2]);
  if(da<=target&&db>=target&&db>da){const f=(target-da)/(db-da);return Number(a[3])+(Number(b[3])-Number(a[3]))*f}
 }
 return null;
}
function bestDistanceTime(run,meters){
 if(run.best&&run.best[meters]>0)return run.best[meters];
 const P=run.pts;if(!Array.isArray(P)||P.length<2||Number(P[P.length-1][2])<meters)return null;
 let best=Infinity,j=1;const tot=Number(P[P.length-1][2]);
 for(let i=0;i<P.length;i++){
  const end=Number(P[i][2])+meters;if(end>tot)break;
  while(j<P.length&&Number(P[j][2])<end)j++;
  const b=P[j];if(!b)break;const a=P[j-1],da=Number(a[2]),db=Number(b[2]);if(db<=da)continue;
  const t1=Number(a[3])+(Number(b[3])-Number(a[3]))*((end-da)/(db-da)),t0=Number(P[i][3]);
  if(t1>t0)best=Math.min(best,t1-t0);
 }
 return Number.isFinite(best)?best:null;
}
function formatSpeed(kmh){return Number.isFinite(kmh)&&kmh>0?kmh.toFixed(1).replace('.',',')+' km/h':'—'}

/* ===== Salvar atividade (após finalizar) ===== */
const EFFORT=['Muito leve','Leve','Leve','Moderado','Moderado','Forte','Forte','Muito forte','Muito forte','Máximo'];
function svClose(){MAPS.forEach((m,b)=>{if(b.id==='svmap'){try{m.map.remove()}catch(e){}MAPS.delete(b)}});$('#save').hidden=true;$('#svBody').innerHTML='';if(curTab===0)previewStart()}
function saveScreen(r){
 const gears=[...new Set(runs.map(x=>x.gear).filter(Boolean))],others=runs.filter(x=>x.id!==r.id),pace=r.time/(r.dist/1000);
 const z=statsOf(r),elev=Math.round(z.ascent||0);
 /* conquistas desta corrida */
 const bd=[];const ob=m=>others.map(x=>x.best&&x.best[m]>0?x.best[m]:null).filter(Boolean);
 if(!others.length)bd.push('Primeira corrida no Pista!');
 [[5000,'5 km'],[10000,'10 km']].forEach(([m,n])=>{const t=r.best&&r.best[m];if(t){const o=ob(m);if(o.length&&t<Math.min(...o))bd.push('Novo recorde nos '+n+': '+fT(t))}});
 if(others.length&&r.dist>Math.max(...others.map(x=>x.dist)))bd.push('Corrida mais longa até hoje');
 const op=others.filter(x=>x.dist>=1000).map(x=>x.time/(x.dist/1000));if(r.dist>=1000&&op.length>=2&&pace<Math.min(...op))bd.push('Melhor ritmo médio');
 try{if(typeof medalsNewFrom==='function')medalsNewFrom(r).filter(m=>!(m.id==='c1'&&!others.length)).forEach(m=>bd.push('Nova medalha: '+m.name))}catch(e){}
 const STAR='<svg viewBox="0 0 24 24" width="16" height="16" fill="#E0A100" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';
 /* parciais */
 const ps=(r.splits||[]).map((t,i)=>t-(r.splits[i-1]||0)),fast=ps.length?Math.min(...ps):0,slow=ps.length?Math.max(...ps):0;
 const spH=ps.length>=2?`<div class="sv-card"><h2 class="sv-h">Parciais por km</h2>${ps.map((p,i)=>`<div class="sv-sp${p===fast?' best':''}"><span>${i+1}</span><i style="width:${slow===fast?100:Math.round(55+45*(slow-p)/(slow-fast))}%"></i><b>${fP(p)}</b></div>`).join('')}</div>`:'';
 const g3=[[fT(r.time),'Tempo'],[fP(pace),'Ritmo /km'],r.hr?[r.hr.avg+'','bpm médio']:[elev+' m','Elevação']];
 const when=new Date(r.date).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+' · '+new Date(r.date).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
 $('#svBody').innerHTML=`${r.pts.length>1?'<div id="svmap"></div>':''}
 <div class="sv-card sv-hero${r.pts.length>1?'':' nomap'}"><div class="sv-big">${fK(r.dist)}<small>km</small></div><div class="sv-when">${when}</div>
  <div class="sv-grid">${g3.map(x=>`<div><b class="num">${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div></div>
 ${bd.length?`<div class="sv-badges">${bd.map(t=>`<span class="sv-badge">${STAR}${esc(t)}</span>`).join('')}</div>`:''}
 ${spH}
 <div class="sv-card">
  <label class="sv-lbl" for="svT">Título</label><input id="svT" type="text" maxlength="60" value="${esc(r.title||autoTitle(r.date))}">
  <label class="sv-lbl" for="svD">Como foi?</label><textarea id="svD" rows="2" maxlength="500" placeholder="Conte como foi a corrida (opcional)">${esc(r.desc||'')}</textarea>
  <span class="sv-lbl">Tipo</span><div class="sv-chips" id="svY">${['Corrida','Caminhada','Trilha'].map(t=>`<button data-v="${t}">${t}</button>`).join('')}</div>
  <span class="sv-lbl">Esforço percebido</span><div class="sv-eff" id="svE">${EFFORT.map((t,i)=>`<button data-v="${i+1}" style="--c:hsl(${150-i*16},70%,${i<3?40:45}%)" aria-label="${i+1} – ${t}">${i+1}</button>`).join('')}</div><div class="sv-effl" id="svEl"></div>
  <details${r.gear||r.notes?' open':''}><summary>Equipamento e notas privadas</summary>
   <input id="svG" type="text" list="svGl" maxlength="40" placeholder="Equipamento (ex.: tênis)" value="${esc(r.gear||'')}"><datalist id="svGl">${gears.map(g=>`<option value="${esc(g)}">`).join('')}</datalist>
   <textarea id="svN" rows="2" maxlength="500" placeholder="Notas privadas: só você vê">${esc(r.notes||'')}</textarea></details>
 </div>
 <button class="sv-del danger" id="svDel">Descartar corrida</button>`;
 {const hero=document.querySelector('#svBody .sv-hero');if(hero)hero.insertAdjacentHTML('afterend','<div class="sv-card ai-note" id="svAi"></div>')}
 let typ=r.type||'Corrida',eff=r.effort||0;
 const paint=()=>{document.querySelectorAll('#svY button').forEach(b=>b.classList.toggle('on',b.dataset.v===typ));document.querySelectorAll('#svE button').forEach(b=>b.classList.toggle('on',+b.dataset.v===eff));$('#svEl').textContent=eff?eff+' – '+EFFORT[eff-1]:'Toque de 1 (muito leve) a 10 (máximo)'};
 document.querySelectorAll('#svY button').forEach(b=>b.onclick=()=>{typ=b.dataset.v;paint()});
 document.querySelectorAll('#svE button').forEach(b=>b.onclick=()=>{eff=eff===+b.dataset.v?0:+b.dataset.v;paint()});paint();
 $('#save').hidden=false;$('#svBody').scrollTop=0;aiRunNote(r,$('#svAi'));
 if(r.pts.length>1)showRoute($('#svmap'),r.pts,false);
 const keep=()=>{r.title=$('#svT').value.trim()||autoTitle(r.date);r.desc=$('#svD').value.trim();r.type=typ;r.effort=eff;r.notes=$('#svN').value.trim();r.gear=$('#svG').value.trim();store.set('pista.runs',runs);svClose();renderList();renderGoals();goWeek()};
 $('#svBack').onclick=()=>{keep();toast('Corrida salva')};
 $('#svSave').onclick=()=>{keep();toast('Corrida salva');photoCard(r,true)};
 $('#svOnly').onclick=()=>{keep();toast('Corrida salva')};
 let delArm=0;$('#svDel').onclick=()=>{const b=$('#svDel');if(!delArm){delArm=1;b.textContent='Toque de novo para excluir esta corrida';setTimeout(()=>{delArm=0;if(b.isConnected)b.textContent='Descartar corrida'},4000);return}
  runs=runs.filter(x=>x.id!==r.id);store.set('pista.runs',runs);svClose();renderList();renderGoals();goWeek();toast('Corrida descartada')}}
function finSheet(html,acts){const B=$('#finBox');B.innerHTML=html;$('#fin').hidden=false;Object.entries(acts).forEach(([id,f])=>{const b=document.getElementById(id);if(b)b.onclick=()=>{$('#fin').hidden=true;f()}})}
function finish(){
 const wasRun=S.st==='running';if(wasRun)S.act+=Date.now()-S.last;S.st='paused';ui();
 const resume=()=>{if(wasRun){S.last=Date.now();S.st='running'}ui()};
 const discard=()=>{reset();toast('Corrida descartada')};
 if(S.dist<100){finSheet(`<h2>Corrida muito curta</h2><p>Com menos de 100 m (${fT(S.act/1000)}) não há o que salvar.</p><button class="fin-go" id="fA">${wasRun?'Continuar correndo':'Voltar'}</button><button class="fin-del" id="fB">Descartar</button>`,{fA:resume,fB:discard});return}
 finSheet(`<h2>Finalizar corrida?</h2><div class="fin-km">${fK(S.dist)} km</div><p>${fT(S.act/1000)} · ${fP(S.act/1000/(S.dist/1000))} /km</p><button class="fin-go" id="fA">Salvar corrida</button><button class="fin-back" id="fB">${wasRun?'Continuar correndo':'Voltar'}</button><button class="fin-del" id="fC">Descartar</button>`,
  {fA:saveRun,fB:resume,fC:()=>finSheet(`<h2>Descartar corrida?</h2><p>Os ${fK(S.dist)} km desta corrida serão apagados. Isso não pode ser desfeito.</p><button class="fin-go" id="fA" style="background:var(--bad);box-shadow:none">Descartar</button><button class="fin-back" id="fB">Voltar</button>`,{fA:discard,fB:finish})})}
function saveRun(){
 const q=S.sg[S.si];if(q&&S.act/1000-S.s0.e>5)S.laps.push({n:q.n,t:+(S.act/1000-S.s0.e).toFixed(1),d:Math.round(S.dist-S.s0.d)});
 const best={};[5000,10000].forEach(m=>{const t=bestDistanceTime({pts:S.pts},m);if(t)best[m]=+t.toFixed(1)});const gpsStats=routeStats(S.pts);const r={id:Date.now(),date:S.start,dist:S.dist,time:S.act/1000,best,pts:thin(S.pts),splits:S.splits,laps:S.laps,mlaps:S.mlaps,gpsStats,hr:hrv.length?{avg:Math.round(hrv.reduce((a,b)=>a+b)/hrv.length),max:Math.max(...hrv)}:null};
 r.end=Date.now();runs.push(r);store.set('pista.runs',runs);clearActiveSession();reset();previewStop();saveScreen(r);hcSave(r)}
$('#bmain').onclick=toggle;$('#bend').onclick=finish;

/* Telas */
