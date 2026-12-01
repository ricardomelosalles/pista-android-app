/* Pista · Abas, Início e metas */
function tab(n){document.querySelectorAll('.scr').forEach(x=>x.classList.toggle('on',x.id==='s'+n));document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',+a.dataset.t===n));curTab=n;syncRec();document.body.classList.toggle('t0',n===0);if(n===0&&S.st==='idle')previewStart();else previewStop();
 if(n==0){live();goWeek()}if(n==1)renderHome();if(n==3)renderPerformance();if(n==4)renderProfile();if(n==5)renderCoach();$('main').scrollTop=0}
document.querySelectorAll('nav a').forEach(a=>a.onclick=e=>{e.preventDefault();tab(+a.dataset.t)});
const sorted=()=>[...runs].sort((a,b)=>b.date-a.date);
function renderList(){['#list','#pfList'].forEach(sel=>{const L=$(sel);if(!L)return;const lim=sel==='#list'?5:1e9;
 if(!runs.length){L.innerHTML='<div class="empty">Nenhuma corrida ainda. Toque em Correr para começar.</div>';return}
 L.innerHTML=sorted().slice(0,lim).map(r=>`<button class="item" data-id="${r.id}"><span><b class="num">${fK(r.dist)} km</b><small>${r.title?esc(r.title)+' · ':''}${fD(r.date)}${r.manual?' · manual':''}</small></span><span class="r"><b class="num">${fT(r.time)}</b><small>${fP(r.time/(r.dist/1000))} /km</small></span></button>`).join('');
 L.querySelectorAll('.item').forEach(b=>b.onclick=()=>openRun(+b.dataset.id))})}
function weekStart(ts,back=0){const d=new Date(ts);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)-7*back);return d.getTime()}
function renderGoals(){
 const ws=[];for(let i=11;i>=0;i--)ws.push(weekStart(Date.now(),i));
 const tot=ws.map((s,i)=>runs.filter(r=>r.date>=s&&(i==11||r.date<ws[i+1])).reduce((a,r)=>a+r.dist,0)/1000);
 const cur=tot[11];{const wr=runs.filter(r=>r.date>=ws[11]);$('#wDist').textContent=cur.toFixed(2).replace('.',',')+' km';$('#wTime').textContent=fHM(wr.reduce((a,r)=>a+r.time,0));$('#wElev').textContent=Math.round(wr.reduce((a,r)=>a+(statsOf(r).ascent||0),0))+' m'}$('#gv').textContent=cur.toFixed(1).replace('.',',');$('#gb').style.width=Math.min(100,cur/goal*100)+'%';
 $('#gt').textContent=cur>=goal?`Meta de ${goal} km batida!`:`Faltam ${(goal-cur).toFixed(1).replace('.',',')} km de ${goal} km`;
 const mx=Math.max(...tot,goal,1);
 $('#wk').innerHTML=tot.map((v,i)=>`<div class="${i==11?'cur':''}"><span>${v?v.toFixed(0):''}</span><i style="height:${v/mx*80}px"></i><span>${new Date(ws[i]).getDate()}/${new Date(ws[i]).getMonth()+1}</span></div>`).join('');
}
$('#bgoal').onclick=()=>{const v=parseFloat((prompt('Meta semanal em km:',goal)||'').replace(',','.'));if(v>0){goal=v;store.set('pista.goal',v);renderGoals()}};

/* ===== Início: resumo do dia ===== */
function ensureCoachPlan(m){const P=coachPrefs;if(!coachPlan||coachPlan.week!==weekStart(Date.now())||!Array.isArray(coachPlan.sessions)||coachPlan.goal!==(P.goal||'base')||coachPlan.level!==(P.level||'beginner')||coachPlan.days!==Number(P.days||3)||(coachPlan.race||'')!==(P.race||''))coachBuildPlan(m);return coachPlan}
function renderHome(){
 const now=new Date(),h=now.getHours(),nm=(profile.name||'').trim().split(' ')[0];
 {const d=now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});$('#hmDate').textContent=d.charAt(0).toUpperCase()+d.slice(1)}
 $('#hmHello').textContent=(h<12?'Bom dia':h<18?'Boa tarde':'Boa noite')+(nm?', '+nm:'')+'!';
 const ws=weekStart(Date.now()),wr=runs.filter(r=>r.date>=ws),km=wr.reduce((a,r)=>a+r.dist,0)/1000,g=Number(goal)||0,st=streakWeeks();
 $('#hmWeek').innerHTML=`<div class="hm-card hm-wk"><div class="ring">${miniRing(g?km/g*100:0)}</div><div><small>Esta semana</small><b class="big num">${fK1(km)} km</b><small>${g?(km>=g?'Meta de '+fK1(g)+' km batida!':'faltam '+fK1(g-km)+' km da meta de '+fK1(g)+' km'):''}</small>
  <div class="pills"><span>${wr.length} ${wr.length===1?'corrida':'corridas'}</span><span>${fHM(wr.reduce((a,r)=>a+r.time,0))}</span>${st?`<span>🔥 ${st} ${st===1?'semana':'semanas'} seguidas</span>`:''}</div></div></div>`;
 /* próximo treino do plano */
 let nx='';try{const m=coachMetrics(),p=ensureCoachPlan(m),done=Math.min(p.sessions.length,m.cur.filter(r=>r.dist>=1000).length),x=p.sessions[done],chk=coachCheckGet();
  if(x)nx=`<div class="hm-next"><div class="k">Próximo treino · ${done+1} de ${p.sessions.length}</div><b>${esc(x.name)}</b><p>${x.detail}</p>${chk==='pain'?'<p style="margin-top:8px;color:#FFD5D1">Você marcou dor hoje: priorize descanso.</p>':`<div class="acts">${x.plan?'<button class="go" id="hmGo">Começar este treino</button>':''}<button class="alt" id="hmPlan">Ver plano</button></div>`}</div>`;
  else nx=`<div class="hm-next"><div class="k">Plano da semana</div><b>Semana completa ✓</b><p>Você cumpriu as ${p.sessions.length} sessões. Descanse bem; o plano novo sai na segunda.</p></div>`;
  $('#hmNext').innerHTML=nx;const go=$('#hmGo');if(go)go.onclick=()=>{plan=x.plan;store.set('pista.plan',plan);tab(0);ui()};const pl=$('#hmPlan');if(pl)pl.onclick=()=>tab(5)}catch(e){$('#hmNext').innerHTML=''}
 /* última corrida */
 const last=sorted()[0];
 if(!last){$('#hmLast').innerHTML=`<div class="hm-card" style="text-align:center"><b style="font-size:18px">Nenhuma corrida ainda</b><p class="note" style="margin:6px 0 12px">Sua primeira corrida aparece aqui.</p><button class="main" id="hmFirst" style="width:100%">Ir para Correr</button></div>`;$('#hmFirst').onclick=()=>tab(0);$('.hm-rec').style.display='none';$('#list').innerHTML='';return}
 $('.hm-rec').style.display='';
 $('#hmLast').innerHTML=`<button class="hm-last" id="hmL">${last.pts.length>1?'<canvas id="hmCv"></canvas>':''}<div><div class="k">Última corrida</div><b class="num">${fK(last.dist)} km</b><small>${fT(last.time)} · ${fP(last.time/(last.dist/1000))} /km</small><small>${esc(last.title||autoTitle(last.date))} · ${new Date(last.date).toLocaleDateString('pt-BR',{day:'numeric',month:'short'})}</small></div></button>`;
 $('#hmL').onclick=()=>openRun(last.id);const cv=$('#hmCv');if(cv)requestAnimationFrame(()=>drawRoute(cv,last.pts));
 renderList()}
function miniRing(pct){const R=30,C=2*Math.PI*R,o=C*(1-Math.min(100,Math.max(0,pct))/100);return `<svg viewBox="0 0 76 76" width="76" height="76" aria-hidden="true"><circle cx="38" cy="38" r="${R}" fill="none" stroke="#E8EEF7" stroke-width="8"/><circle cx="38" cy="38" r="${R}" fill="none" stroke="#1762F5" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}" transform="rotate(-90 38 38)"/><text x="38" y="43" text-anchor="middle" font-size="15" font-weight="700" fill="#0b1b31" font-family="Barlow,sans-serif">${Math.round(Math.min(999,pct))}%</text></svg>`}
$('#hmAll').onclick=()=>{tab(4);const b=document.querySelector('.pf-tabs button[data-p="1"]');if(b)b.click()};

/* ===== Banco local (IndexedDB): corridas sem o limite de ~5 MB do localStorage =====
   As corridas ficam no store "runs" (chave = id). Perfil, metas e preferências continuam no localStorage (são pequenos).
   Na primeira abertura, as corridas antigas do localStorage são copiadas, conferidas e só então apagadas de lá. */
