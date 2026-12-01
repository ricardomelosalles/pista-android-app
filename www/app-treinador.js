/* Pista · Desempenho e Treinador */
function renderPerformance(){
 const km=runs.reduce((a,r)=>a+(Number(r.dist)||0),0)/1000;
 const active=runs.reduce((a,r)=>a+(Number(r.time)||0),0);
 const paceRuns=runs.filter(r=>r.dist>=1000&&r.time>0);
 const avgPace=paceRuns.length?paceRuns.reduce((a,r)=>a+r.time/(r.dist/1000),0)/paceRuns.length:NaN;
 const longest=runs.reduce((m,r)=>Math.max(m,Number(r.dist)||0),0);
 const days=new Set(runs.map(r=>new Date(r.date).toDateString())).size;
 const tracked=runs.filter(r=>Array.isArray(r.pts)&&r.pts.length>1);
 const stats=tracked.map(r=>statsOf(r));
 const ascent=stats.reduce((a,x)=>a+(Number(x.ascent)||0),0);
 const maxSpeed=stats.reduce((a,x)=>Math.max(a,Number(x.maxSpeed)||0),0);
 const avgSpeed=active>0?km/(active/3600):0;
 const cards=[
  [km.toFixed(1).replace('.',','),'km acumulados'],[runs.length,'corridas registradas'],
  [fT(active),'tempo total'],[fP(avgPace)+' /km','ritmo médio'],
  [days,'dias com atividade'],[ascent+' m','subida acumulada']
 ];
 $('#performanceMetrics').innerHTML=cards.map(x=>`<div class="metric"><strong>${x[0]}</strong><span>${x[1]}</span></div>`).join('');
 const weeks=[];for(let i=5;i>=0;i--){const start=weekStart(Date.now(),i),end=start+7*86400000;const total=runs.filter(r=>r.date>=start&&r.date<end).reduce((a,r)=>a+r.dist,0)/1000;weeks.push({start,total})}
 const max=Math.max(1,...weeks.map(w=>w.total));
 $('#performanceWeeks').innerHTML=weeks.map(w=>`<div class="chart-row"><span>${new Date(w.start).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}</span><div class="chart-track"><i style="width:${w.total/max*100}%"></i></div><b>${w.total.toFixed(1).replace('.',',')}</b></div>`).join('')+'<div class="note">Distâncias em quilômetros. A semana atual pode estar incompleta.</div>';
 const recentPace=sorted().filter(r=>r.dist>=1000&&r.time>0).slice(0,6).reverse();
 if(recentPace.length){const fastest=Math.min(...recentPace.map(r=>r.time/(r.dist/1000))),slowest=Math.max(...recentPace.map(r=>r.time/(r.dist/1000)));
  $('#paceEvolution').innerHTML=recentPace.map(r=>{const p=r.time/(r.dist/1000),w=slowest===fastest?100:Math.max(8,(slowest-p)/(slowest-fastest)*92+8);return `<div class="chart-row"><span>${new Date(r.date).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}</span><div class="chart-track"><i style="width:${w}%"></i></div><b>${fP(p)}</b></div>`}).join('')+'<div class="note">Cada barra representa o ritmo médio de uma corrida; barras maiores indicam ritmo mais rápido.</div>';
 }else $('#paceEvolution').innerHTML='<div class="empty">Registre uma corrida de pelo menos 1 km para acompanhar a evolução do ritmo.</div>';
 const b5=tracked.map(r=>bestDistanceTime(r,5000)).filter(Number.isFinite),b10=tracked.map(r=>bestDistanceTime(r,10000)).filter(Number.isFinite);
 const rec=(arr)=>arr.length?fT(Math.min(...arr)):'—';
 {const ok=runs.filter(r=>r.dist>=1000),bp=ok.length?Math.min(...ok.map(r=>r.time/(r.dist/1000))):NaN;let bk=Infinity;runs.forEach(r=>(r.splits||[]).forEach((t,i)=>{bk=Math.min(bk,t-(r.splits[i-1]||0))}));
 $('#distanceRecords').innerHTML=[[rec(b5),'Melhor 5 km'],[rec(b10),'Melhor 10 km'],[isFinite(bk)?fT(bk):'—','Melhor km'],[fP(bp)+' /km','Melhor ritmo (≥ 1 km)'],[fK(longest)+' km','Corrida mais longa']].map(x=>`<div class="metric"><strong>${x[0]}</strong><span>${x[1]}</span></div>`).join('')}
 const last30=Date.now()-30*86400000, recent=runs.filter(r=>r.date>=last30);
 const runDays=new Set(recent.map(r=>new Date(r.date).toDateString())).size;
 $('#consistency').innerHTML=`<div class="row"><span>Corridas nos últimos 30 dias</span><b class="num">${recent.length}</b></div><div class="row"><span>Distância nos últimos 30 dias</span><b class="num">${(recent.reduce((a,r)=>a+r.dist,0)/1000).toFixed(1).replace('.',',')} km</b></div><div class="row"><span>Dias ativos nos últimos 30 dias</span><b class="num">${runDays}</b></div>`;
}

/* Treinador inteligente local: regras transparentes, sem enviar dados para a internet */
/* Treinador inteligente v2: carga, ritmos de referência, fase da prova, check-in e acompanhamento semanal */
const LV={beginner:'Iniciante',intermediate:'Intermediário',advanced:'Avançado'};
const CO_KIND={easy:{n:'Leve',c:'#14B8A6'},long:{n:'Longão',c:'#3B82F6'},interval:{n:'Qualidade',c:'#F97316'},walk:{n:'Caminhada',c:'#94A3B8'},run:{n:'Trote',c:'#14B8A6'}};
const CO_MINW={'5k':6,'10k':8,half:12,marathon:16},CO_DAY=86400000;
const fK1=v=>Number(v).toFixed(1).replace('.',','),fRange=a=>a?`${fP(a[0])}–${fP(a[1])} /km`:null;
const coTodayKey=()=>new Date().toLocaleDateString('sv-SE');
function coachCheckGet(){const c=store.get('pista.coachCheck',null);return c&&c.d===coTodayKey()?c.s:'ok'}
function coachGoalName(g){return({base:'Construir resistência','5k':'Melhorar nos 5 km','10k':'Preparar para 10 km',half:'Preparar para meia maratona',marathon:'Preparar para maratona',speed:'Melhorar velocidade',return:'Retomar a corrida',weight:'Condicionamento físico'})[g]||'Construir resistência'}
function coachMetrics(){
 const now=Date.now(),ws=weekStart(now),valid=runs.filter(r=>r.dist>0&&r.time>0),sum=a=>a.reduce((s,r)=>s+r.dist,0)/1000,
  wkKm=i=>{const a=weekStart(now,i);return sum(valid.filter(r=>r.date>=a&&r.date<a+7*CO_DAY))},
  done=[wkKm(4),wkKm(3),wkKm(2),wkKm(1)],avg4=done.reduce((a,b)=>a+b,0)/4,
  cur=valid.filter(r=>r.date>=ws).sort((a,b)=>a.date-b.date),
  r28=valid.filter(r=>r.date>=now-28*CO_DAY),prev=valid.filter(r=>r.date>=now-56*CO_DAY&&r.date<now-28*CO_DAY),
  last=valid.reduce((a,r)=>Math.max(a,r.date),0),pc=r=>r.time/(r.dist/1000),avgP=a=>a.reduce((s,r)=>s+pc(r),0)/a.length,
  pr=valid.filter(r=>r.dist>=1000&&r.date>=now-60*CO_DAY).sort((a,b)=>b.date-a.date),
  srt=pr.slice(0,8).map(pc).sort((a,b)=>a-b),med=srt.length?srt[Math.floor(srt.length/2)]:null,km7=sum(valid.filter(r=>r.date>=now-7*CO_DAY));
 let b5=Infinity;valid.filter(r=>r.date>=now-90*CO_DAY).forEach(r=>{const t=bestDistanceTime(r,5000);if(t)b5=Math.min(b5,t)});
 const p5=isFinite(b5)?b5/5:null;let easy=null,firm=null,src='';
 if(p5){easy=[p5+55,p5+95];firm=[p5-8,p5+4];src='seu melhor 5 km'}else if(med){easy=[med,med+35];firm=[med-45,med-25];src='suas corridas recentes'}
 return{cur,curKm:sum(cur),avg4,done,recoveryDue:done[0]>0&&done[1]>done[0]*1.03&&done[2]>done[1]*1.03&&done[3]>done[2]*1.03,
  km28:sum(r28),kmPrev:sum(prev),km7,acwr:avg4>0?km7/avg4:null,daysSince:last?Math.floor((now-last)/CO_DAY):null,runCount:r28.length,
  perWeek:valid.filter(r=>r.date>=weekStart(now,4)&&r.date<ws).length/4,easy,firm,src,
  paceNow:pr.length>=3?avgP(pr.slice(0,3)):null,pacePrev:pr.length>=6?avgP(pr.slice(3,6)):null,hasHR:r28.some(r=>r.hr&&Number(r.hr.avg)>0)}}
function coInterval(goal,level){
 if(goal==='5k')return level!=='beginner'?{name:'Tiros de 400 m',detail:'Aquecimento 10 min; 6 × 400 m firmes com 90 s leves; desaquecimento 8 min.',plan:{nome:'6 × 400 m',aq:'10min',rep:6,tiro:'400m',desc:'90s',des:'8min'}}:{name:'Intervalos curtos',detail:'Aquecimento 10 min; 5 × 2 min firmes com 2 min leves; desaquecimento 5 min.',plan:{nome:'5 × 2 min',aq:'10min',rep:5,tiro:'2min',desc:'2min',des:'5min'}};
 if(goal==='10k')return{name:'Ritmo de limiar',detail:'Aquecimento 10 min; 4 × 4 min em esforço firme com 2 min leves; desaquecimento 8 min.',plan:{nome:'4 × 4 min',aq:'10min',rep:4,tiro:'4min',desc:'2min',des:'8min'}};
 if(goal==='half'||goal==='marathon'){const L=goal==='half'?8:10;return{name:'Ritmo de prova',detail:`Aquecimento 10 min; 3 × ${L} min em ritmo de prova com 2 min leves; desaquecimento 8 min.`,plan:{nome:`3 × ${L} min`,aq:'10min',rep:3,tiro:L+'min',desc:'2min',des:'8min'}}}
 return{name:'Estímulos de velocidade',detail:'Aquecimento 10 min; 8 × 1 min rápidos (sem sprint) com 2 min leves; desaquecimento 5 min.',plan:{nome:'8 × 1 min',aq:'10min',rep:8,tiro:'1min',desc:'2min',des:'5min'}}}
function coachBuildPlan(m){
 const P=coachPrefs,goal=P.goal||'base',level=P.level||'beginner',days=Number(P.days||3),reasons=[],hist=m.avg4>0;
 const cons=Number(profile.age)>=50||(profile.health&&profile.health!=='ok'),grow=cons?1.05:(level==='beginner'?1.05:level==='advanced'?1.10:1.08);
 let target=hist?m.avg4*grow:(level==='beginner'?6:level==='intermediate'?12:18);
 reasons.push('Nível informado: '+LV[level]+(level==='beginner'?'. Sessões leves, sem treinos de qualidade.':level==='intermediate'?'. Sessões leves e um treino de qualidade quando há regularidade.':'. Mais margem de progressão e treinos de qualidade quando há regularidade.'));
 if(cons)reasons.push('Progressão mais conservadora (idade ou condição de saúde informada no questionário).');
 reasons.push(hist?`Média das últimas 4 semanas completas: ${fK1(m.avg4)} km; a meta sobe no máximo cerca de ${Math.round((grow-1)*100)}%.`:'Sem corridas nas últimas 4 semanas: recomeço gradual pelo nível informado.');
 if(m.recoveryDue){target=m.avg4*.8;reasons.push('Três semanas seguidas de aumento: esta é uma semana de recuperação, com cerca de 20% menos volume.')}
 else if(m.acwr!==null&&m.acwr>1.3){target=Math.min(target,m.avg4);reasons.push('A carga dos últimos 7 dias está acima da sua média: o volume foi mantido, sem aumento.')}
 if(hist&&m.daysSince!==null&&m.daysSince>=10){target*=.75;reasons.push(`Última corrida há ${m.daysSince} dias: retomada com 25% menos volume.`)}
 const minW=CO_MINW[goal],race=minW&&P.race?new Date(P.race+'T12:00:00').getTime():0,wr=race?Math.ceil((race-Date.now())/(7*CO_DAY)):null;
 let phase=minW?'Construção':'Construção de base',warning='';
 if(wr!==null&&wr>=0){
  phase=wr<=1?'Semana da prova':wr<=2?'Polimento':wr<=Math.max(3,Math.round(minW*.35))?'Pico':wr>=minW*2?'Base':'Construção';
  if(wr<=1){target*=.5;reasons.push('Semana da prova: volume reduzido pela metade para chegar descansado.')}
  else if(wr<=2){target*=.7;reasons.push('Polimento: volume reduzido em cerca de 30%.')}
  if(wr<minW*.7)warning=`Faltam ${wr} semana(s) para a prova, menos que o ideal para este objetivo. O plano prioriza chegar bem, não bater tempo.`;
 }else if(race&&wr<0)reasons.push('A data da prova informada já passou e foi ignorada.');
 if((goal==='half'||goal==='marathon')&&!warning)warning=(level==='beginner'||m.avg4<20)?'Prova longa: esta semana é uma etapa de base, não um ciclo completo. A preparação específica só deve começar com histórico e volume adequados.':'Para prova longa, a evolução é gradual e inclui semanas de recuperação. Este plano semanal é uma orientação inicial.';
 target=Math.max(hist?Math.min(2,m.avg4):4,target);
 const easyOnly=level==='beginner'||target<12||!hist||goal==='return'||phase==='Semana da prova'||m.perWeek<2;
 const names=Array.from({length:days},(_,i)=>'Sessão '+(i+1)),ez=fRange(m.easy),fm=fRange(m.firm),r5=v=>Math.max(1,Math.round(v*2)/2);
 let sessions=[];
 if(!hist)sessions=names.map((day,i)=>i%2===0?{day,name:'Trote e caminhada',detail:'Alterne 1 min de trote leve com 2 min de caminhada, por cerca de 25 minutos.',kind:'run',plan:{nome:'8 × 1 min de trote',label:'Trote',aq:'5min',rep:8,tiro:'1min',desc:'2min',des:'5min'}}:{day,name:'Caminhada ativa',detail:'25 minutos em passo firme, sem buscar velocidade.',kind:'walk',plan:{nome:'Caminhada 25 min',label:'Caminhada',rep:1,tiro:'25min'}});
 else{
  const q=!easyOnly&&['5k','10k','half','marathon','speed'].includes(goal),ec=Math.max(1,days-1-(q?1:0)),ls=(days===3?.40:.34)+(goal==='marathon'?.04:goal==='half'?.03:0),longKm=Math.max(2,target*ls),ek=Math.max(1,target*(1-ls-(q?.24:0))/ec);
  names.forEach((day,i)=>{
   if(i===days-1)sessions.push({day,name:'Corrida longa leve',detail:`${fK1(r5(longKm))} km bem fáceis${ez?` (~${ez})`:''}. Aumente a duração aos poucos; não é dia de prova.`,kind:'long',plan:{nome:`Longão ${fK1(r5(longKm))} km`,label:'Longão',rep:1,tiro:r5(longKm)+'km'}});
   else if(i===1&&q){const x=coInterval(goal,level);sessions.push({day,name:x.name,detail:x.detail+(fm?` Esforço firme ≈ ${fm}.`:'')+' Só se estiver descansado.',kind:'interval',plan:x.plan})}
   else sessions.push({day,name:i===0?'Rodagem leve':'Corrida fácil',detail:`${fK1(r5(ek))} km em ritmo confortável${ez?` (~${ez})`:''}; deve dar para conversar.`,kind:'easy',plan:{nome:`Rodagem ${fK1(r5(ek))} km`,label:'Rodagem',rep:1,tiro:r5(ek)+'km'}});
  })}
 coachPlan={week:weekStart(Date.now()),goal,level,days,race:P.race||'',phase,wr:wr!==null&&wr>=0?wr:null,target:+target.toFixed(1),sessions,reasons,warning,createdAt:Date.now()};
 store.set('pista.coachPlan',coachPlan);return coachPlan}
const CHECK='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function coRing(pct,big,small){const R=38,C=2*Math.PI*R,o=C*(1-Math.min(100,Math.max(0,pct))/100);
 return `<svg viewBox="0 0 100 100" width="104" height="104"><circle cx="50" cy="50" r="${R}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="9"/><circle cx="50" cy="50" r="${R}" fill="none" stroke="#19D3C5" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}" transform="rotate(-90 50 50)"/><text x="50" y="50" text-anchor="middle" fill="#fff" font-size="22" font-weight="700" font-family="Barlow Condensed,Arial Narrow,sans-serif">${big}</text><text x="50" y="66" text-anchor="middle" fill="rgba(255,255,255,.78)" font-size="10" font-family="Barlow,sans-serif">${small}</text></svg>`}
function renderCoach(){
 const P=coachPrefs;$('#coachGoal').value=P.goal||'base';$('#coachLevel').value=P.level||'beginner';$('#coachDays').value=String(P.days||3);$('#coachRace').value=P.race||'';
 const m=coachMetrics();
 if(!coachPlan||coachPlan.week!==weekStart(Date.now())||!Array.isArray(coachPlan.sessions)||coachPlan.goal!==(P.goal||'base')||coachPlan.level!==(P.level||'beginner')||coachPlan.days!==Number(P.days||3)||(coachPlan.race||'')!==(P.race||''))coachBuildPlan(m);
 const p=coachPlan,chk=coachCheckGet(),doneN=Math.min(p.sessions.length,m.cur.filter(r=>r.dist>=1000).length);
 $('#coGoal').textContent=coachGoalName(p.goal);
 $('#coPhase').textContent=(p.phase||'Plano semanal')+' · '+(LV[p.level]||'')+(p.wr!==null?` · ${p.wr} sem. para a prova`:'');
 $('#coRing').innerHTML=coRing(p.target?m.curKm/p.target*100:0,fK1(m.curKm),'de '+fK1(p.target)+' km');
 $('#coDots').innerHTML=p.sessions.map((_,i)=>`<i class="${i<doneN?'on':''}"></i>`).join('')+`<span>${doneN} de ${p.sessions.length} sessões</span>`;
 const lvl=P.level||'beginner';
 document.querySelectorAll('#coLevel button').forEach(b=>{b.classList.toggle('on',b.dataset.v===lvl);b.onclick=()=>{$('#coachLevel').value=b.dataset.v;saveCoachPrefs()}});
 const sug=m.avg4>0?(m.avg4>=35&&m.perWeek>=4?'advanced':m.avg4>=12&&m.perWeek>=2.5?'intermediate':'beginner'):null,bs=`${fK1(m.avg4)} km/semana e ${fK1(m.perWeek)} corrida(s)/semana nas últimas 4 semanas`;
 $('#coLevelHint').innerHTML=sug===null?'Sem histórico recente: escolha o nível que melhor descreve você.':sug===lvl?`Combina com seu histórico recente (${bs}).`:`Pelo seu histórico (${bs}), o nível sugerido é <b>${LV[sug]}</b>. <button class="link" data-s="${sug}">Usar</button>`;
 const sb=$('#coLevelHint').querySelector('button');if(sb)sb.onclick=()=>{$('#coachLevel').value=sb.dataset.s;saveCoachPrefs()};
 $('#coCheck').innerHTML=[['ok','Descansado'],['tired','Cansado'],['pain','Dor ou incômodo']].map(([k,t])=>`<button class="co-chip${chk===k?' on '+k:''}" data-k="${k}">${t}</button>`).join('');
 $('#coCheck').querySelectorAll('button').forEach(b=>b.onclick=()=>{store.set('pista.coachCheck',{d:coTodayKey(),s:b.dataset.k});renderCoach()});
 $('#coCheckMsg').innerHTML=chk==='pain'?'<div class="co-alert">Priorize descanso hoje. Se a dor persistir ou piorar, procure um profissional de saúde antes de voltar a treinar.</div>':chk==='tired'?'<div class="co-alert warn">Cansaço registrado: os treinos de qualidade viram corrida leve.</div>':'';
 const ac=m.acwr,acS=ac===null?'sem base':ac>1.3?'alta':ac<.7?'baixa':'equilibrada',acC=ac===null?'#94A3B8':ac>1.3?'#F59E0B':ac<.7?'#3B82F6':'#14B8A6';
 $('#coKpis').innerHTML=[['Volume recente',ac===null?'—':(ac>=1?'+':'−')+Math.round(Math.abs(ac-1)*100)+'%','7 dias vs. sua média · '+acS,acC],['Consistência',m.perWeek?fK1(m.perWeek)+'/sem':'—','corridas por semana (4 sem.)','#14B8A6'],['Ritmo leve',fRange(m.easy)||'—',m.src?'ref.: '+m.src:'ainda sem dados','#3B82F6'],['Ritmo firme',fRange(m.firm)||'—',m.src?'para os tiros':'ainda sem dados','#F97316']].map(k=>`<div class="co-k" style="--k:${k[3]}"><small>${k[0]}</small><b class="num">${k[1]}</b><span>${k[2]}</span></div>`).join('');
 const tiredPlan={nome:'Leve 25 min',label:'Leve',rep:1,tiro:'25min'};
 $('#coachPlan').innerHTML=(p.warning?`<div class="co-alert warn">${p.warning}</div>`:'')+p.sessions.map((x,i)=>{
  const adj=chk==='tired'&&x.kind==='interval',k=CO_KIND[adj?'easy':x.kind]||CO_KIND.easy,done=i<doneN;
  return `<div class="co-s${done?' done':''}" style="--k:${k.c}"><div class="co-dot">${done?CHECK:i+1}</div><div class="co-sc"><div class="row"><b>${adj?'Corrida leve (ajustada)':esc(x.name)}</b><span class="co-tag">${k.n}</span></div><small>${adj?'Troque os intervalos por 20 a 30 minutos bem leves, ou descanse.':x.detail}</small>${x.plan&&!done&&chk!=='pain'?`<button class="co-go" data-i="${i}">Usar na tela Correr</button>`:''}</div></div>`}).join('');
 $('#coachPlan').querySelectorAll('.co-go').forEach(b=>b.onclick=()=>{const x=p.sessions[+b.dataset.i];plan=chk==='tired'&&x.kind==='interval'?tiredPlan:x.plan;store.set('pista.plan',plan);tab(0);ui()});
 const A=[];
 if(!m.runCount&&m.daysSince===null)A.push(['info','Primeiros passos','Ainda não há corridas no histórico. Comece leve e curto: criar o hábito vale mais que ritmo.']);
 if(ac!==null&&ac>1.3)A.push(['warn','Carga alta',`Sua carga dos últimos 7 dias está ${Math.round((ac-1)*100)}% acima da média das últimas 4 semanas. Evite somar intensidade agora.`]);
 else if(ac!==null&&ac<.7&&m.avg4>0)A.push(['info','Carga baixa','Carga recente abaixo da sua média. Retome com regularidade antes de aumentar a distância.']);
 else if(ac!==null)A.push(['ok','Carga equilibrada','Boa base em relação à sua média recente. Mantenha a regularidade.']);
 if(m.recoveryDue)A.push(['warn','Semana de recuperação','Você subiu o volume por três semanas seguidas. Uma semana mais leve ajuda o corpo a absorver o treino.']);
 if(m.daysSince!==null&&m.daysSince>=5)A.push(['info','Retomada',`Faz ${m.daysSince} dias desde a última corrida. Volte com uma sessão fácil.`]);
 if(m.perWeek&&m.perWeek<p.days-1)A.push(['info','Regularidade',`Você correu em média ${fK1(m.perWeek)} vez(es) por semana; o plano pede ${p.days}. Comece cumprindo as duas primeiras sessões.`]);
 if(m.paceNow&&m.pacePrev){const d=m.paceNow-m.pacePrev;A.push(d<-5?['ok','Ritmo melhorando',`Nas 3 últimas corridas você ficou ${Math.round(-d)} s/km mais rápido que nas 3 anteriores.`]:d>5?['info','Ritmo mais lento',`Nas 3 últimas corridas o ritmo ficou ${Math.round(d)} s/km mais lento: comum em fase de carga ou com cansaço.`]:['info','Ritmo estável','Seu ritmo está estável. Priorize a regularidade.'])}
 if(p.wr!==null)A.push(['info','Fase: '+p.phase,p.phase==='Pico'?'Mantenha a qualidade e proteja o sono.':p.phase==='Base'?'Foco em volume leve e regularidade.':p.phase==='Polimento'||p.phase==='Semana da prova'?'Menos volume e mais descanso; não teste nada novo.':'Aumente de forma gradual.']);
 if(!m.hasHR)A.push(['info','Frequência cardíaca','Sem dados recentes de batimentos: as sugestões usam distância, frequência e ritmo.']);
 const IC={warn:'<path d="M12 4 3 20h18L12 4z"/><path d="M12 10v4M12 17v.5"/>',ok:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>'},icon=t=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[t]}</svg>`;
 const fi=['warn','ok','info'].map(t=>A.findIndex(a=>a[0]===t)).find(i=>i>=0),F=A[fi],R=A.filter((_,i)=>i!==fi),KC={warn:'#F59E0B',ok:'#14B8A6',info:'#3B82F6'};
 $('#coachAdvice').innerHTML=F?`<div class="co-focus ${F[0]}"><div class="lbl">${icon(F[0])}${F[0]==='warn'?'Atenção agora':F[0]==='ok'?'Tudo certo':'Foco da semana'}</div><b>${F[1]}</b><p>${F[2]}</p></div>`+(R.length?`<div class="co-rail">${R.map(a=>`<div class="co-ins" style="--k:${KC[a[0]]}"><div class="ic">${icon(a[0])}</div><b>${a[1]}</b><p>${a[2]}</p></div>`).join('')}</div>${R.length>1?'<div class="co-swipe">Deslize para ver mais →</div>':''}`:''):'';
 renderChat();
 $('#coWhyBody').innerHTML='<ul>'+p.reasons.map(r=>`<li>${r}</li>`).join('')+`<li>${p.days} sessões por semana, com a corrida longa por último e descanso entre as sessões.</li></ul>`}
function saveCoachPrefs(){const next={goal:$('#coachGoal').value,level:$('#coachLevel').value,days:Number($('#coachDays').value||3),race:$('#coachRace').value||''};
 const ch=next.goal!==coachPrefs.goal||next.level!==coachPrefs.level||next.days!==Number(coachPrefs.days||3)||next.race!==(coachPrefs.race||'');
 coachPrefs=next;store.set('pista.coachPrefs',coachPrefs);if(ch){coachPlan=null;store.set('pista.coachPlan',null);if($('#s5').classList.contains('on'))renderCoach()}}
$('#coachGenerate').onclick=()=>{saveCoachPrefs();coachBuildPlan(coachMetrics());renderCoach()};
$('#coachRebuild').onclick=()=>{saveCoachPrefs();coachBuildPlan(coachMetrics());renderCoach()};
['#coachGoal','#coachLevel','#coachDays','#coachRace'].forEach(x=>$(x).onchange=saveCoachPrefs);

/* Perfil e backup */
