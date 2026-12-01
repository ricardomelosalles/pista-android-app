/* Pista · Medalhas: calculadas a partir das corridas (vão junto com elas para a nuvem, sem tabela nova) */
const MD_CATS=[
 ['dist','Distância numa corrida','#1762f5'],
 ['total','Distância acumulada','#12a17c'],
 ['freq','Frequência','#f08a24'],
 ['rec','Recordes','#d9a400'],
 ['meta','Meta semanal','#7a4be0'],
 ['esp','Especiais','#5b6b7c']];
const MD_DEF=[
 ...[[3,'3 km'],[5,'5 km'],[10,'10 km'],[15,'15 km'],[21.1,'Meia maratona'],[42.2,'Maratona']].map(([k,n])=>({id:'d'+k,cat:'dist',name:n,lab:k>=21?(k<30?'21K':'42K'):k+'K',desc:`Correr ${k>=21?String(k).replace('.',',')+' km':k+' km'} numa só corrida`,kind:'dist',v:k*1000})),
 ...[25,50,100,250,500,1000].map(k=>({id:'t'+k,cat:'total',name:k+' km no total',lab:String(k),desc:`Somar ${k} km de corridas no Pista`,kind:'total',v:k*1000})),
 ...[[1,'Primeira corrida'],[10,'10 corridas'],[25,'25 corridas'],[50,'50 corridas'],[100,'100 corridas'],[200,'200 corridas']].map(([k,n])=>({id:'c'+k,cat:'freq',name:n,lab:k===1?'1ª':'×'+k,desc:k===1?'Registrar a primeira corrida':`Registrar ${k} corridas`,kind:'count',v:k})),
 ...[2,4,8,12,26,52].map(k=>({id:'w'+k,cat:'freq',name:k+' semanas seguidas',lab:k+'S',desc:`Correr pelo menos uma vez por semana, ${k} semanas sem falhar`,kind:'streak',v:k})),
 ...[[5000,35],[5000,30],[5000,25],[10000,70],[10000,60],[10000,50]].map(([m,min])=>({id:'r'+m+'_'+min,cat:'rec',name:`${m/1000} km abaixo de ${min} min`,lab:`${m/1000}K`,sub:min+"'",desc:`Fazer ${m/1000} km em menos de ${min} minutos`,kind:'best',m,v:min*60})),
 ...[[1,'Superação'],[5,'5 recordes'],[10,'10 recordes']].map(([k,n])=>({id:'b'+k,cat:'rec',name:n,lab:'★'+(k>1?k:''),desc:k===1?'Bater um recorde seu (5 km, 10 km ou km mais rápido)':`Bater os seus recordes ${k} vezes`,kind:'beat',v:k})),
 ...[[1,'Meta batida'],[4,'4 metas'],[12,'12 metas'],[26,'26 metas']].map(([k,n])=>({id:'g'+k,cat:'meta',name:n,lab:'M'+(k>1?k:''),desc:k===1?'Cumprir a meta semanal de km':`Cumprir a meta semanal em ${k} semanas`,kind:'goal',v:k})),
 {id:'e_cedo',cat:'esp',name:'Madrugador',lab:'☀',desc:'Começar uma corrida antes das 6h',kind:'early'},
 {id:'e_noite',cat:'esp',name:'Coruja',lab:'☾',desc:'Começar uma corrida depois das 20h',kind:'late'},
 {id:'e_longa',cat:'esp',name:'Mais longe',lab:'↗',desc:'Superar a sua corrida mais longa',kind:'longest'}];

let mdCache=null,mdKey='';const MD_BEST=new Map();
/* melhor tempo da corrida para a distância (usa o recorde salvo ou calcula pelo trajeto, como no Desempenho) */
function mdBest(r,m){const k=r.id+':'+m+':'+((r.pts&&r.pts.length)||0);if(!MD_BEST.has(k)){let t=null;try{t=bestDistanceTime(r,m)}catch(e){}MD_BEST.set(k,t>0?t:null)}return MD_BEST.get(k)}
function mdRuns(list){return (list||runs).filter(r=>r&&!r.deleted&&r.dist>0&&r.time>0&&(r.type||'Corrida')!=='Caminhada').slice().sort((a,b)=>a.date-b.date)}
/* devolve cada medalha com a data em que foi conquistada (ou null) e o quanto falta */
function medalsCompute(list){
 const R=mdRuns(list),key=R.length+':'+(R.length?R[R.length-1].id+R[R.length-1].dist:'')+':'+goal;
 if(!list&&mdCache&&mdKey===key)return mdCache;
 const got={},first=(id,ts)=>{if(!got[id])got[id]=ts};
 let total=0,count=0,beats=0,longest=0;const best={},wk={},wkDone={};let goalsHit=0;
 for(const r of R){count++;total+=r.dist;
  MD_DEF.forEach(m=>{
   if(m.kind==='dist'&&r.dist>=m.v)first(m.id,r.date);
   if(m.kind==='total'&&total>=m.v)first(m.id,r.date);
   if(m.kind==='count'&&count>=m.v)first(m.id,r.date);
   if(m.kind==='best'){const t=mdBest(r,m.m);if(t>0&&t<m.v)first(m.id,r.date)}
   const h=new Date(r.date).getHours();
   if(m.kind==='early'&&h<6)first(m.id,r.date);
   if(m.kind==='late'&&h>=20)first(m.id,r.date)});
  if(longest&&r.dist>longest)first('e_longa',r.date);longest=Math.max(longest,r.dist);
  /* recordes: 5 km, 10 km e km mais rápido (só conta quando já havia um recorde antes) */
  const km=(r.splits||[]).map((t,i)=>t-(r.splits[i-1]||0)).filter(x=>x>0);
  const cand={5000:mdBest(r,5000),10000:mdBest(r,10000),km:km.length?Math.min(...km):0};
  for(const k in cand){const t=cand[k];if(!(t>0))continue;if(best[k]&&t<best[k]){beats++;MD_DEF.filter(m=>m.kind==='beat'&&beats>=m.v).forEach(m=>first(m.id,r.date))}if(!best[k]||t<best[k])best[k]=t}
  /* meta semanal (usa a meta atual) */
  const w=weekStart(r.date);wk[w]=(wk[w]||0)+r.dist;
  if(goal>0&&!wkDone[w]&&wk[w]>=goal*1000){wkDone[w]=1;goalsHit++;MD_DEF.filter(m=>m.kind==='goal'&&goalsHit>=m.v).forEach(m=>first(m.id,r.date))}}
 /* semanas seguidas: maior sequência já feita */
 const ws=[...new Set(R.map(r=>weekStart(r.date)))].sort((a,b)=>a-b);let run=0,maxRun=0,prev=null;
 for(const w of ws){const lastRun=R.filter(r=>weekStart(r.date)===w)[0];run=prev!==null&&Math.round((w-prev)/(7*864e5))===1?run+1:1;prev=w;maxRun=Math.max(maxRun,run);
  MD_DEF.filter(m=>m.kind==='streak'&&run>=m.v).forEach(m=>first(m.id,lastRun.date))}
 const maxDist=R.reduce((a,r)=>Math.max(a,r.dist),0);
 const out=MD_DEF.map(m=>{let pct=0,prog='';
  if(m.kind==='dist'){pct=maxDist/m.v;prog='maior corrida: '+fK(maxDist)+' km'}
  else if(m.kind==='total'){pct=total/m.v;prog='faltam '+fK(Math.max(0,m.v-total))+' km'}
  else if(m.kind==='count'){pct=count/m.v;prog=count+' de '+m.v+' corridas'}
  else if(m.kind==='streak'){pct=maxRun/m.v;prog='melhor sequência: '+maxRun+(maxRun===1?' semana':' semanas')}
  else if(m.kind==='best'){const b=best[m.m];pct=b?Math.min(1,m.v/b):0;prog=b?'seu melhor: '+fT(b):'ainda sem '+m.m/1000+' km'}
  else if(m.kind==='beat'){pct=beats/m.v;prog=beats+' de '+m.v}
  else if(m.kind==='goal'){pct=goalsHit/m.v;prog=goalsHit+' de '+m.v+' semanas'}
  else if(m.kind==='longest'){prog=count<2?'faça mais corridas':'passe de '+fK(maxDist)+' km'}
  return {...m,got:got[m.id]||null,pct:Math.max(0,Math.min(1,pct)),prog}});
 if(!list){mdCache=out;mdKey=key}
 return out}
/* medalhas que esta corrida acabou de dar */
function medalsNewFrom(r){const before=new Set(medalsCompute(runs.filter(x=>x.id!==r.id)).filter(m=>m.got).map(m=>m.id));
 return medalsCompute(runs.filter(x=>x.id!==r.id).concat([r])).filter(m=>m.got&&!before.has(m.id))}
function mdColor(m){return (MD_CATS.find(c=>c[0]===m.cat)||[])[2]||'#1762f5'}
function medalSVG(m,size=56){const on=!!m.got,c=on?mdColor(m):'#c3ccd6',t=esc(m.lab||''),fs=t.length>3?13:t.length>2?15:18;
 return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><path d="M20 4h10l4 14H24z" fill="${on?c:'#d5dce3'}" opacity=".75"/><path d="M44 4H34l-4 14h10z" fill="${on?c:'#d5dce3'}"/>
 <circle cx="32" cy="38" r="22" fill="${c}"/><circle cx="32" cy="38" r="17" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
 <text x="32" y="${m.sub?39:44}" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="${fs}" fill="#fff">${t}</text>${m.sub?`<text x="32" y="51" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="10" fill="#fff">${esc(m.sub)}</text>`:''}</svg>`}
const mdDate=ts=>new Date(ts).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
/* cartão na aba Você › Progresso */
function renderMedalsCard(){const el=$('#mdCard');if(!el)return;const L=medalsCompute(),g=L.filter(m=>m.got).sort((a,b)=>b.got-a.got);
 el.innerHTML=`<div class="row"><h2 style="margin:0">Medalhas</h2><span class="md-count"><b>${g.length}</b> de ${L.length}</span></div>
 ${g.length?`<div class="md-row">${g.slice(0,4).map(m=>`<div class="md-mini">${medalSVG(m,48)}<small>${esc(m.name)}</small></div>`).join('')}</div>`:`<p class="note">Sua primeira medalha vem com a primeira corrida.</p>`}
 <button class="link" id="mdAll" style="padding:0;margin-top:6px">Ver todas as medalhas</button>`;
 $('#mdAll').onclick=medalsSheet}
function medalsSheet(){const L=medalsCompute();
 sheet(`<h1>Medalhas</h1><p class="note">${L.filter(m=>m.got).length} de ${L.length} conquistadas. Toque numa medalha para ver o que falta.</p>
 ${MD_CATS.map(([id,nm])=>{const it=L.filter(m=>m.cat===id);return `<h2 class="md-h">${nm}</h2><div class="md-grid">${it.map(m=>`<button class="md-tile${m.got?' on':''}" data-md="${m.id}">${medalSVG(m,56)}<b>${esc(m.name)}</b><small>${m.got?mdDate(m.got):m.pct>0?`<i class="md-bar"><i style="width:${Math.round(m.pct*100)}%;background:${mdColor(m)}"></i></i>`:'—'}</small></button>`).join('')}</div>`}).join('')}
 <div class="shfoot"><button class="sec" id="mdX" style="width:100%">Fechar</button></div>`);
 $('#mdX').onclick=close;
 document.querySelectorAll('.md-tile').forEach(b=>b.onclick=()=>{const m=L.find(x=>x.id===b.dataset.md);if(!m)return;
  const box=$('#mdInfo')||Object.assign(document.createElement('div'),{id:'mdInfo',className:'md-info'});
  box.innerHTML=`<b>${esc(m.name)}</b><span>${esc(m.desc)}.</span><span>${m.got?'Conquistada em '+mdDate(m.got):esc(m.prog)}</span>`;
  b.closest('.md-grid').after(box)})}
