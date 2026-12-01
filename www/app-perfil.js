/* Pista · Você, editar perfil, folhas e detalhe da corrida */
const USER_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/></svg>',FLAME='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.48 12.35c-1.57-4.08-7.16-4.3-5.81-10.23.1-.44-.37-.78-.75-.55C9.29 3.71 6.68 8 8.87 13.62c.18.46-.36.89-.75.59-1.81-1.37-2-3.34-1.84-4.75.06-.52-.62-.77-.91-.34C4.69 10.16 4 11.84 4 14.37c.38 5.6 5.11 7.32 6.81 7.54 2.43.31 5.06-.14 6.95-1.87 2.08-1.93 2.84-5.01 1.72-7.69zm-9.28 5.03c1.44-.35 2.18-1.39 2.38-2.31.33-1.43-.96-2.83-.09-5.09.33 1.87 3.27 3.04 3.27 5.08.08 2.53-2.66 4.7-5.56 2.32z"/></svg>';
const avatarHTML=()=>profile.photo?`<img src="${profile.photo}" alt="">`:USER_SVG;
function navAvatar(){const m=$('#navMe');if(m)m.innerHTML=profile.photo?`<img class="navav" src="${profile.photo}" alt="">`:USER_SVG}
function fHM(s){s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'h '+m+'min':m+'min '+pad(s%60)+'s'}
function streakWeeks(){const set=new Set(runs.map(r=>weekStart(r.date)));let w=weekStart(Date.now());if(!set.has(w))w=weekStart(Date.now(),1);let n=0;while(set.has(w)){n++;const d=new Date(w);d.setDate(d.getDate()-7);w=d.getTime()}return n}
function renderProfile(){
 $('#pfName').textContent=profile.name||'Corredor';$('#pfCount').textContent=runs.length+(runs.length===1?' atividade':' atividades');
 const st=streakWeeks();$('#pfStreak').innerHTML=st?FLAME+'<b>'+st+'</b> '+(st===1?'semana seguida':'semanas seguidas'):'<span style="color:var(--mut)">Corra esta semana para começar sua sequência</span>';
 $('#pfAv').innerHTML=avatarHTML();navAvatar();renderGoals();renderList();renderCloud();if(typeof renderMedalsCard==='function')renderMedalsCard();
 $('#storageInfo').textContent=runs.length+(runs.length===1?' corrida':' corridas')+(dbReady?' no banco local do aparelho.':' neste aparelho.');try{if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(s=>{const mb=(s.usage||0)/1048576;$('#storageInfo').textContent+=` Espaço usado pelo Pista: ${mb.toFixed(1).replace('.',',')} MB.`}).catch(()=>{})}catch(e){}
 updVersionText().then(t=>{if(t)$('#storageInfo').textContent+=' '+t+'.'})

}
$('#pfEdit').onclick=()=>{sheet(`<h1>Editar perfil</h1><div style="display:flex;align-items:center;gap:14px;margin:8px 0"><div class="pf-av" id="epAv">${avatarHTML()}</div><div style="display:flex;flex-direction:column;gap:8px;flex:1"><label class="lb" style="padding:12px">Tirar foto<input type="file" accept="image/*" capture="user" id="epF" hidden></label><label class="lb" style="padding:12px">Escolher da galeria<input type="file" accept="image/*" id="epG" hidden></label></div></div><label for="epN">Nome</label><input type="text" id="epN" maxlength="40" value="${esc(profile.name||'')}"><label for="epL">Link do Pista (opcional, vai junto ao compartilhar)</label><input type="text" id="epL" inputmode="url" placeholder="https://seuusuario.github.io/pista" value="${esc(profile.link||'')}"><div class="btns" style="margin-top:18px"><button class="sec" id="epC">Cancelar</button><button class="main" id="epS">Salvar</button></div>`);
 let photo=profile.photo||'';
 $('#epF').onchange=$('#epG').onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),q=Math.min(im.width,im.height);c.width=c.height=256;c.getContext('2d').drawImage(im,(im.width-q)/2,(im.height-q)/2,q,q,0,0,256,256);photo=c.toDataURL('image/jpeg',.8);$('#epAv').innerHTML=`<img src="${photo}" alt="">`;URL.revokeObjectURL(im.src)};im.src=URL.createObjectURL(f)};
 $('#epC').onclick=close;$('#epS').onclick=()=>{profile={...profile,name:$('#epN').value.trim(),link:$('#epL').value.trim(),photo};store.set('pista.profile',profile);close();renderProfile()}};
async function profileCard(){
 try{await document.fonts.load('700 100px "Barlow Condensed"')}catch(e){}
 const img=src=>new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src});
 const [lg,av]=await Promise.all([img('logo.png'),profile.photo?img(profile.photo):Promise.resolve(null)]);
 const c=document.createElement('canvas'),W=1200,H=630,g=c.getContext('2d'),F="'Barlow Condensed','Arial Narrow',sans-serif";c.width=W;c.height=H;
 const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#0B3BD9');gr.addColorStop(.5,'#050A1C');gr.addColorStop(1,'#02040F');g.fillStyle=gr;g.fillRect(0,0,W,H);
 g.lineCap='round';[[-60,420,700,40,.45],[500,630,1250,260,.3],[-40,200,380,-20,.3]].forEach(l=>{g.strokeStyle='rgba(60,200,255,'+l[4]+')';g.lineWidth=5;g.beginPath();g.moveTo(l[0],l[1]);g.lineTo(l[2],l[3]);g.stroke()});
 const cx=170,cy=190,r=100;g.save();g.beginPath();g.arc(cx,cy,r,0,7);g.clip();
 if(av){const q=Math.min(av.width,av.height);g.drawImage(av,(av.width-q)/2,(av.height-q)/2,q,q,cx-r,cy-r,2*r,2*r)}
 else{g.fillStyle='#16306B';g.fillRect(cx-r,cy-r,2*r,2*r);g.fillStyle='#fff';g.font=`700 110px ${F}`;g.textAlign='center';g.fillText((profile.name||'P').trim().charAt(0).toUpperCase()||'P',cx,cy+38)}
 g.restore();g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();
 const km=runs.reduce((a,x)=>a+x.dist,0)/1000,st=streakWeeks(),wk=runs.filter(x=>x.date>=weekStart(Date.now())).reduce((a,x)=>a+x.dist,0)/1000;
 g.fillStyle='#fff';g.textAlign='left';const nm=profile.name||'Corredor';let fs=84;g.font=`700 ${fs}px ${F}`;while(g.measureText(nm).width>650&&fs>40){fs-=4;g.font=`700 ${fs}px ${F}`}
 g.fillText(nm,310,180);g.font=`600 40px ${F}`;g.globalAlpha=.85;g.fillText(runs.length+(runs.length===1?' atividade':' atividades'),310,235);g.globalAlpha=1;
 [[km.toFixed(1).replace('.',','),'km no total'],[wk.toFixed(1).replace('.',','),'km esta semana'],[st,st===1?'semana seguida':'semanas seguidas']].forEach((x,i)=>{const px=80+i*360;g.font=`700 110px ${F}`;g.fillText(x[0],px,470);g.font=`600 38px ${F}`;g.globalAlpha=.85;g.fillText(x[1],px,520);g.globalAlpha=1});
 if(lg){const h=90,w=lg.width/lg.height*h;g.drawImage(lg,W-60-w,40,w,h)}
 g.font=`600 32px ${F}`;g.globalAlpha=.7;g.fillText('Veja meu perfil no Pista',80,590);g.globalAlpha=1;
 return new Promise(ok=>c.toBlob(ok,'image/jpeg',.92))}
$('#pfShare').onclick=async()=>{const btn=$('#pfShare');btn.disabled=true;
 try{const blob=await profileCard(),nm='pista-perfil.jpg',web=/^https?:$/.test(location.protocol)&&!/^(localhost|127\.)/.test(location.hostname)?location.href.split(/[?#]/)[0].replace(/index\.html$/,''):'',lk=/^https?:\/\//i.test(profile.link||'')?profile.link:web,
  txt='Veja o perfil de '+(profile.name||'um corredor')+' no Pista'+(lk?'\n'+lk:'');
  if(NATIVE){await saveFile(blob,nm,txt);return}
  const f=new File([blob],nm,{type:'image/jpeg'});
  if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],text:txt,title:'Perfil no Pista'});
  else{await saveFile(blob,nm);try{await navigator.clipboard.writeText(txt)}catch(e){}alert('Cartão salvo e texto copiado. Envie os dois juntos.')}
 }catch(e){}finally{btn.disabled=false}};
document.querySelectorAll('.pf-tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.pf-tabs button').forEach(x=>x.classList.toggle('on',x===b));document.querySelectorAll('.pf-pane').forEach((x,i)=>x.classList.toggle('on',i==+b.dataset.p))});
function downloadBlob(blob,name){saveFile(blob,name)}

/* Detalhe, manual, GPX */
const dropDetached=()=>MAPS.forEach((m,b)=>{if(!b.isConnected){try{if(m.ro)m.ro.disconnect();m.map.remove()}catch(e){}MAPS.delete(b)}});
const sheet=h=>{$('#sin').innerHTML=h;$('#sheet').hidden=false;dropDetached()};
const close=()=>{MAPS.forEach((m,b)=>{if(b.id==='dmap'){m.map.remove();MAPS.delete(b)}});$('#sheet').hidden=true;$('#sin').innerHTML=''};
$('#sheet').onclick=e=>{if(e.target.id==='sheet')close()};
function openRun(id){const r=runs.find(x=>x.id==id);if(!r)return;
 const ps=(r.splits||[]).map((t,i)=>t-(r.splits[i-1]||0)),rest=r.dist-ps.length*1000,rt=r.time-((r.splits||[])[ps.length-1]||0);
 const rows=ps.map(p=>p),bp=Math.min(...ps,rt/(rest/1000)||1e9);
 let sp=ps.map((p,i)=>`<div class="sp"><span>${i+1}</span><i style="width:${Math.round(bp/p*100)}%"></i><b>${fP(p)}</b></div>`).join('');
 if(ps.length&&rest>=100)sp+=`<div class="sp"><span>${fK(rest)}</span><i style="width:${Math.round(bp/(rt/(rest/1000))*100)}%;opacity:.5"></i><b>${fP(rt/(rest/1000))}</b></div>`;
 sheet(`<h1 style="margin-bottom:2px">${fK(r.dist)} km</h1><div style="color:var(--mut)">${fD(r.date)}</div>${r.title?`<div style="font-weight:700;margin-top:6px">${esc(r.title)}</div>`:''}${r.desc?`<div style="color:var(--mut)">${esc(r.desc)}</div>`:''}${(r.type||r.effort||r.gear)?`<div class="note">${[r.type,r.effort?'Esforço '+r.effort+'/10':'',r.gear].filter(Boolean).map(esc).join(' · ')}</div>`:''}${r.notes?`<div class="note">🔒 ${esc(r.notes)}</div>`:''}${r.hr?`<div style="color:var(--mut)">♥ ${r.hr.avg} bpm médio${r.hr.max?' · máx '+r.hr.max:''}</div>`:''}
 ${r.pts.length?(()=>{const z=statsOf(r);return `<div class="note">Subida estimada: ${z.ascent||0} m · Velocidade máxima GPS: ${formatSpeed(z.maxSpeed)}${z.gpsAccuracy?` · Precisão média: ±${Math.round(z.gpsAccuracy)} m`:''}</div>`})():''}
 ${r.aiNote?`<div class="ai-note sv-card" style="margin-top:10px"><div class="ai-hd">${AI_IC}<b>Comentário do treinador</b></div><p>${esc(r.aiNote)}</p></div>`:''}
 ${r.pts.length?'<div id="dmap"></div>':''}
 <div class="stats"><div><b class="num">${fT(r.time)}</b><span>Tempo</span></div><div><b class="num">${fP(r.time/(r.dist/1000))}</b><span>Ritmo médio /km</span></div><div><b class="num">${r.pts.length?String(Math.round(r.dist/r.time*3.6*10)/10).replace('.',','):'–'}</b><span>km/h</span></div></div>
 ${sp?'<h2>Parciais por km (ritmo)</h2>'+sp:''}
 ${r.mlaps&&r.mlaps.length?'<h2>Voltas</h2>'+r.mlaps.map((l,i)=>{const q=r.mlaps[i-1]||[0,0],pd=l[0]-q[0],pt=l[1]-q[1];return `<div class="row" style="padding:5px 0;border-bottom:1px solid var(--line)"><span>Volta ${i+1}</span><span class="num">${fK(pd)} km · ${fT(pt)} · ${fP(pt/(pd/1000))}</span></div>`}).join(''):''}
 ${r.laps&&r.laps.length?'<h2>Treino</h2>'+r.laps.map(l=>`<div class="row" style="padding:5px 0;border-bottom:1px solid var(--line)"><span>${esc(l.n)}</span><span class="num">${fT(l.t)} · ${l.d} m · ${fP(l.t/(l.d/1000))}</span></div>`).join(''):''}
 <button class="main" id="xf" style="width:100%;margin-top:18px">Criar foto com estatísticas</button>
 <div class="btns" style="margin-top:10px">${r.pts.length?'<button class="sec" id="xg">Exportar GPX</button>':''}<button class="sec" id="xh">♥ bpm</button><button class="sec danger" id="xd">Excluir</button></div><div class="shfoot"><button class="main" id="xc">Fechar</button></div>`);
 if(r.pts.length)showRoute($('#dmap'),r.pts,false);
 $('#xc').onclick=close;$('#xf').onclick=()=>photoCard(r);$('#xh').onclick=()=>{const v=parseInt(prompt('Batimentos médios (bpm):',r.hr?r.hr.avg:''));if(v>0){r.hr={...(r.hr||{}),avg:v};store.set('pista.runs',runs);close();openRun(id)}};$('#xd').onclick=()=>{if(confirm('Excluir esta corrida?')){runs=runs.filter(x=>x.id!=id);store.set('pista.runs',runs);close();renderList();renderGoals()}};
 if($('#xg'))$('#xg').onclick=()=>gpx(r)}
function gpx(r){const iso=new Date(r.date).toISOString();
 let s='<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Pista" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Corrida '+iso.slice(0,10)+'</name><trkseg>';
 r.pts.forEach(p=>{s+=`<trkpt lat="${p[0]}" lon="${p[1]}">${Number.isFinite(p[4])?`<ele>${p[4].toFixed(1)}</ele>`:''}<time>${new Date(r.date+p[3]*1000).toISOString()}</time></trkpt>`});s+='</trkseg></trk></gpx>';
 saveFile(new Blob([s],{type:'application/gpx+xml'}),'corrida-'+iso.slice(0,10)+'.gpx')}
$('#bman').onclick=()=>{const d=new Date(),t=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 sheet(`<h1>Corrida manual</h1><label for="md">Data</label><input type="date" id="md" value="${t}"><label for="mk">Distância (km)</label><input type="text" id="mk" inputmode="decimal" placeholder="5,2"><label for="mtM">Tempo</label><div id="mt" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px"><div><input type="text" id="mtH" inputmode="numeric" maxlength="2" placeholder="0"><small class="note">horas</small></div><div><input type="text" id="mtM" inputmode="numeric" maxlength="3" placeholder="28"><small class="note">minutos</small></div><div><input type="text" id="mtS" inputmode="numeric" maxlength="2" placeholder="30"><small class="note">segundos</small></div></div><label for="mh">Batimentos médios, bpm (opcional)</label><input type="text" id="mh" inputmode="numeric" placeholder="150">
 <div class="btns" style="margin-top:18px"><button class="sec" id="mc">Cancelar</button><button class="main" id="ms">Salvar corrida</button></div>`);
 $('#mc').onclick=close;
 $('#ms').onclick=()=>{const km=parseFloat($('#mk').value.replace(',','.')),dt=$('#md').value,n=id=>{const v=$(id).value.trim();return v===''?0:/^\d+$/.test(v)?+v:NaN},h=n('#mtH'),m=n('#mtM'),sg=n('#mtS');
  if(!(km>0)||!dt){alert('Informe a distância em km.');return}
  if([h,m,sg].some(isNaN)||sg>59){alert('Confira o tempo: use só números, e os segundos vão de 0 a 59.');return}
  const sec=h*3600+m*60+sg;if(sec<=0){alert('Informe o tempo da corrida.');return}
  const r={id:Date.now(),date:new Date(dt+'T08:00:00').getTime(),dist:km*1000,time:sec,pts:[],splits:[],manual:true,hr:+$('#mh').value>0?{avg:Math.round(+$('#mh').value)}:null};
  runs.push(r);store.set('pista.runs',runs);close();tab(1)}};
addEventListener('resize',()=>{if($('#s0').classList.contains('on'))live()});
$('#bplan').onclick=planSheet;
/* Instalação como app (PWA) */
