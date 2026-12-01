/* Pista · Banco local, nuvem (Supabase), login, IA, Google, atualização e sessão ativa */
var dbReady=false,dbSeen=new Map(),dbQ=Promise.resolve();
const DB={db:null,
 open(){return new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error('IndexedDB indisponível'));const q=indexedDB.open('pista',1);
  q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains('runs'))d.createObjectStore('runs',{keyPath:'id'})};
  q.onsuccess=()=>{DB.db=q.result;DB.db.onversionchange=()=>DB.db.close();ok()};q.onerror=()=>no(q.error);q.onblocked=()=>no(new Error('banco bloqueado'))})},
 all(){return new Promise((ok,no)=>{const q=DB.db.transaction('runs','readonly').objectStore('runs').getAll();q.onsuccess=()=>ok(q.result||[]);q.onerror=()=>no(q.error)})},
 write(puts,dels){return new Promise((ok,no)=>{const tx=DB.db.transaction('runs','readwrite'),s=tx.objectStore('runs');puts.forEach(r=>s.put(r));dels.forEach(id=>s.delete(id));tx.oncomplete=()=>ok();tx.onerror=tx.onabort=()=>no(tx.error||new Error('falha ao gravar'))})}};
const runFP=r=>{const{pts,...m}=r;return JSON.stringify(m)+'|'+(Array.isArray(pts)?pts.length:0)};
function dbSaveRuns(arr){
 if(!dbReady||!Array.isArray(arr))return false;
 const ids=new Set(arr.map(r=>r.id)),puts=arr.filter(r=>dbSeen.get(r.id)!==runFP(r)),dels=[...dbSeen.keys()].filter(id=>!ids.has(id));
 if(!puts.length&&!dels.length)return true;
 if(!syncApplying){const t=Date.now();puts.forEach(r=>{r.upd=t});if(dels.length&&sbAuth){const tb=store.get('pista.tomb',{});dels.forEach(id=>{tb[id]=t});localStorage.setItem('pista.tomb',JSON.stringify(tb))}cloudSoon()}
 const copy=puts.map(r=>JSON.parse(JSON.stringify(r)));puts.forEach(r=>dbSeen.set(r.id,runFP(r)));dels.forEach(id=>dbSeen.delete(id));
 dbQ=dbQ.then(()=>DB.write(copy,dels)).catch(e=>{console.warn(e);dbSeen=new Map();try{toast('Não foi possível salvar no banco local')}catch(x){}});
 return true}
async function dbBoot(){
 try{await DB.open()}catch(e){console.warn(e);return}
 try{
  const stored=(await DB.all()).map(normRun).filter(r=>r.dist>0&&r.time>0);
  let legacyRaw=null;try{legacyRaw=localStorage.getItem('pista.runs')}catch(e){}
  const mem=Array.isArray(runs)?runs:[],byId=new Map(stored.map(r=>[r.id,r]));mem.forEach(r=>byId.set(r.id,r));
  const merged=[...byId.values()];
  if(mem.length){await DB.write(mem.map(r=>JSON.parse(JSON.stringify(r))),[]);
   const chk=new Set((await DB.all()).map(r=>r.id));if(!mem.every(r=>chk.has(r.id)))throw new Error('conferência da migração falhou')}
  if(legacyRaw!=null){try{localStorage.removeItem('pista.runs')}catch(e){}if(mem.length)toast(mem.length+(mem.length===1?' corrida movida':' corridas movidas')+' para o banco local')}
  runs=merged;dbSeen=new Map(runs.map(r=>[r.id,runFP(r)]));dbReady=true;if(sbAuth)setTimeout(()=>cloudSync(),1500);
  try{if(curTab===1)renderHome();else if(curTab===3)renderPerformance();else if(curTab===4)renderProfile();else if(curTab===5)renderCoach();goWeek()}catch(e){}
 }catch(e){console.warn('Banco local: mantendo localStorage',e)}}

/* ===== Conta e nuvem (Supabase), sem biblioteca: só fetch =====
   Endereço e chave PÚBLICA do projeto. A proteção dos dados está nas regras do banco (cada conta só vê as próprias linhas).
   Nunca coloque aqui a chave secret/service_role. */
const SB={url:'https://xolrtkhzvuouesnuyvjp.supabase.co',key:'sb_publishable__U5jMsJdsoTd9PRNwq0ksA_LxiXeNbG'};
let sbAuth=store.get('pista.auth',null),cloudBusy=false,cloudT=0,cloudMsg={t:'',c:''};
const sbErr=(j,st)=>{const c=(j&&(j.error_code||j.code||j.error))||'',m=String((j&&(j.msg||j.message||j.error_description||j.error))||'');
 if(/invalid_credentials|Invalid login/i.test(c+m))return'E-mail ou senha incorretos.';
 if(/user_already_exists|already registered/i.test(c+m))return'Este e-mail já tem conta. Toque em "Já tenho conta" e entre.';
 if(/weak_password|at least/i.test(c+m))return'A senha precisa ter pelo menos 6 caracteres.';
 if(/email_address_invalid|invalid.*email|validate email/i.test(c+m))return'Confira o e-mail digitado.';
 {const w=/after (\d+) seconds?/i.exec(m);if(w)return`Aguarde ${w[1]} segundos para pedir outro código.`}
 if(/otp_expired|expired|invalid.*(token|otp)|token.*invalid/i.test(c+m))return'Código errado ou vencido. Confira o código ou peça outro.';
 if(/same_password|different from the old/i.test(c+m))return'A nova senha precisa ser diferente da antiga.';
 if(/email_send_rate|rate|too many/i.test(c+m)||st===429)return'Muitas tentativas. Espere alguns minutos e tente de novo.';
 if(/not_confirmed|confirm/i.test(c+m))return'Este e-mail ainda não foi confirmado.';
 return'Não foi possível concluir ('+(m||st||'erro')+').'};
async function sbReq(path,{method='GET',body,auth=true,headers={}}={}){
 const H={apikey:SB.key,'Content-Type':'application/json',...headers};if(auth)H.Authorization='Bearer '+await sbToken();
 let r;try{r=await fetch(SB.url+path,{method,headers:H,body:body==null?undefined:JSON.stringify(body)})}catch(e){const x=new Error('Sem conexão com a internet.');x.net=1;throw x}
 const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null}catch(e){}
 if(!r.ok){const x=new Error(sbErr(j,r.status));x.status=r.status;x.body=j;throw x}return j}
function sbSaveAuth(j){sbAuth={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(j.expires_in||3600),user:{id:j.user&&j.user.id,email:j.user&&j.user.email}};store.set('pista.auth',sbAuth)}
let sbRefreshing=null;
async function sbToken(){if(!sbAuth)throw new Error('Entre na sua conta.');
 if(sbAuth.expires_at-90>Date.now()/1000)return sbAuth.access_token;
 /* uma renovação por vez: duas renovações com o mesmo código podem derrubar a sessão */
 if(!sbRefreshing)sbRefreshing=(async()=>{const rt=sbAuth.refresh_token;
  try{const j=await sbReq('/auth/v1/token?grant_type=refresh_token',{method:'POST',auth:false,body:{refresh_token:rt}});sbSaveAuth(j);return sbAuth.access_token}
  catch(e){if(!e.net&&[400,401,403,404].includes(e.status)&&sbAuth&&sbAuth.refresh_token===rt){sbAuth=null;store.set('pista.auth',null);renderCloud();throw new Error('Sua sessão expirou. Entre de novo.')}throw e}
  finally{sbRefreshing=null}})();
 return sbRefreshing}
async function sbSignIn(email,pw,create){
 const j=create?await sbReq('/auth/v1/signup',{method:'POST',auth:false,body:{email,password:pw}}):await sbReq('/auth/v1/token?grant_type=password',{method:'POST',auth:false,body:{email,password:pw}});
 if(!j||!j.access_token)throw new Error('Conta criada, mas o Supabase pediu confirmação por e-mail. Desligue "Confirm email" no painel.');
 sbAfterLogin(j)}
function sbAfterLogin(j){sbSaveAuth(j);localStorage.removeItem('pista.syncPushed');localStorage.removeItem('pista.lastPull');localStorage.removeItem('pista.profPushed');localStorage.removeItem('pista.profUpd') /* ao entrar, o perfil da nuvem vale mais que o que sobrou no aparelho */}
async function sbRecover(email){await sbReq('/auth/v1/recover',{method:'POST',auth:false,body:{email}})}
async function sbVerifyRecovery(email,token,pw){const j=await sbReq('/auth/v1/verify',{method:'POST',auth:false,body:{type:'recovery',email,token}});if(!j||!j.access_token)throw new Error('Código errado ou vencido. Confira o código ou peça outro.');sbAfterLogin(j);await sbReq('/auth/v1/user',{method:'PUT',body:{password:pw}})}
async function sbSignOut(){const tok=sbAuth&&sbAuth.access_token;sbAuth=null;aiHist=0;store.set('pista.auth',null);
 if(tok)fetch(SB.url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:SB.key,Authorization:'Bearer '+tok}}).catch(()=>{});
 /* com login obrigatório, os dados de uma conta não ficam no aparelho para a próxima pessoa */
 syncApplying=true;try{runs=[];store.set('pista.runs',runs)}finally{syncApplying=false}
 const keep=new Set(['pista.voz','pista.lastOpen','pista.lastEmail','pista.hc','pista.mapTheme','pista.autoPause','pista.locInfo']); /* ajustes do aparelho continuam valendo depois de sair */
 try{Object.keys(localStorage).filter(k=>k.startsWith('pista.')&&!keep.has(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}
 profile={name:''};goal=20;coachPrefs={goal:'base',level:'beginner'};coachPlan=null;plan=null;
 cloudMsg={t:'',c:''};navAvatar();tab(0);ui();showGate()}
function cloudSchedule(){if(!sbAuth)return;clearTimeout(cloudT);cloudT=setTimeout(()=>{cloudT=0;cloudSync()},2500)}
function refreshViews(){try{if(curTab===1)renderHome();else if(curTab===3)renderPerformance();else if(curTab===4)renderProfile();else if(curTab===5)renderCoach();goWeek()}catch(e){}renderCloud()}
async function cloudSync(manual){
 if(!sbAuth||cloudBusy||!dbReady)return;cloudBusy=true;cloudMsg={t:'Sincronizando…',c:''};renderCloud();
 try{
  const uid=sbAuth.user.id,pushed=store.get('pista.syncPushed',{}),tomb=store.get('pista.tomb',{});let up=0,down=0;
  let runErr=null,changed=false;try{
  /* 1. enviar corridas novas ou alteradas */
  const todo=runs.filter(r=>pushed[r.id]===undefined||pushed[r.id]!==(r.upd||0));
  for(let i=0;i<todo.length;i+=10){const part=todo.slice(i,i+10);
   await sbReq('/rest/v1/runs?on_conflict=user_id,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:part.map(r=>({user_id:uid,id:r.id,run_date:new Date(r.date).toISOString(),dist_m:r.dist,time_s:r.time,data:r,deleted:false}))});
   part.forEach(r=>{pushed[r.id]=r.upd||0});up+=part.length;localStorage.setItem('pista.syncPushed',JSON.stringify(pushed))}
  /* 2. enviar exclusões */
  const tids=Object.keys(tomb);
  if(tids.length){await sbReq('/rest/v1/runs?on_conflict=user_id,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:tids.map(id=>({user_id:uid,id:Number(id),data:{upd:tomb[id]},deleted:true}))});
   tids.forEach(id=>delete pushed[id]);localStorage.setItem('pista.syncPushed',JSON.stringify(pushed));localStorage.removeItem('pista.tomb')}
  /* 3. baixar o que mudou na nuvem (outro aparelho) */
  const since=localStorage.getItem('pista.lastPull')||'1970-01-01T00:00:00Z';let maxT=since;changed=false;
  for(let off=0;;off+=25){const rows=await sbReq(`/rest/v1/runs?select=id,data,deleted,updated_at&updated_at=gt.${encodeURIComponent(since)}&order=updated_at.asc,id.asc&limit=25&offset=${off}`);
   syncApplying=true;try{for(const row of rows||[]){if(row.updated_at>maxT)maxT=row.updated_at;const id=Number(row.id),i=runs.findIndex(r=>r.id===id),ru=(row.data&&row.data.upd)||0;
     if(row.deleted){if(i>=0&&(runs[i].upd||0)<=ru){runs.splice(i,1);changed=true;down++}delete pushed[id];continue}
     if(i<0||(runs[i].upd||0)<ru){const n=normRun(row.data);n.upd=ru;if(n.dist>0&&n.time>0){if(i<0)runs.push(n);else runs[i]=n;changed=true;down++}}
     if(i<0||(runs[i]&&(runs[i].upd||0)<=ru))pushed[id]=ru}
    if(changed)store.set('pista.runs',runs)}finally{syncApplying=false}
   if(!rows||rows.length<25)break}
  localStorage.setItem('pista.lastPull',maxT);localStorage.setItem('pista.syncPushed',JSON.stringify(pushed));
  }catch(e){if(e.net)throw e;runErr=e;console.warn('corridas',e)}
  /* 4. perfil, meta e preferências do treinador */
  const lp=Number(localStorage.getItem('pista.profUpd')||0),pp=Number(localStorage.getItem('pista.profPushed')||0);
  const pr=await sbReq('/rest/v1/profiles?select=data,updated_at&limit=1'),rp=pr&&pr[0]&&pr[0].data||null,ru=rp&&rp.upd||0;
  if(rp&&ru>lp){syncApplying=true;try{if(rp.profile)profile={...rp.profile};if(Number(rp.goal)>0)goal=Number(rp.goal);if(rp.coachPrefs)coachPrefs={...rp.coachPrefs};store.set('pista.profile',profile);store.set('pista.goal',goal);store.set('pista.coachPrefs',coachPrefs);coachPlan=null;store.set('pista.coachPlan',null)}finally{syncApplying=false}
   localStorage.setItem('pista.profUpd',String(ru));localStorage.setItem('pista.profPushed',String(ru));changed=true;navAvatar();if(!store.get('pista.onboarded',null))store.set('pista.onboarded',{v:2,at:Date.now(),cloud:1})}
  else if(lp>pp||!rp){const t=lp||Date.now();await sbReq('/rest/v1/profiles?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{user_id:uid,data:{profile,goal,coachPrefs,upd:t}}});localStorage.setItem('pista.profUpd',String(t));localStorage.setItem('pista.profPushed',String(t))}
  if(runErr)throw runErr;
  localStorage.setItem('pista.lastSync',String(Date.now()));
  cloudMsg={t:up||down?`Sincronizado: ${up} enviada(s), ${down} recebida(s).`:'Tudo sincronizado.',c:'ok'};
  if(changed)refreshViews();
 }catch(e){console.warn(e);cloudMsg={t:e.net?'Sem internet: sincroniza quando a conexão voltar.':e.message,c:e.net?'':'err'};}
 finally{cloudBusy=false;renderCloud()}}
const CLOUD_IC='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/></svg>';
function cloudPending(){const p=store.get('pista.syncPushed',{});return runs.filter(r=>p[r.id]!==(r.upd||0)).length}
function renderCloud(){const C=$('#cloudCard');if(!C)return;
 if(!sbAuth){C.innerHTML=`<div class="cl-head"><span class="cl-ic">${CLOUD_IC}</span><div><b>Você não está conectado</b><small>Entre de novo para continuar salvando na nuvem.</small></div></div><div class="cl-btns"><button class="main" id="clIn">Entrar</button></div>`;$('#clIn').onclick=showGate;return}
 const ls=Number(localStorage.getItem('pista.lastSync')||0),stale=cloudPending()>0&&Date.now()-ls>3*86400000;
 C.innerHTML=`<div class="cl-head"><span class="cl-ic">${CLOUD_IC}</span><div><b>Sua conta</b><small>${esc(sbAuth.user.email||'')}</small></div></div>
  <div class="cl-btns"><button class="sec" id="clOut">Sair da conta</button></div>`;
 $('#clOut').onclick=logoutSheet}
function loginSheet(mode){
 if(mode===true)mode='up';else if(mode===false||mode==null)mode='choose';
 const em0=esc(store.get('pista.lastEmail','')),E=(id,ph)=>`<label for="${id}">E-mail</label><input type="email" id="${id}" autocomplete="email" inputmode="email" placeholder="${ph||'voce@email.com'}" value="${em0}">`,
  PW=(id,lab,ac)=>`<label for="${id}">${lab}</label><input type="password" id="${id}" autocomplete="${ac}">`,
  done=(msg)=>{store.set('pista.lastEmail',sbAuth&&sbAuth.user.email||'');close();toast(msg);afterLogin()},
  busy=(b,t)=>{b.disabled=!!t;if(t)b.dataset.t=b.textContent,b.textContent=t;else if(b.dataset.t)b.textContent=b.dataset.t},
  err=t=>{$('#clErr').innerHTML=t?`<div class="cl-err">${esc(t)}</div>`:''},
  okEmail=v=>/^\S+@\S+\.\S+$/.test(v);
 if(mode==='choose'){
  sheet(`<div class="cl-intro">${CLOUD_IC}</div><h1>Sua conta Pista</h1><p class="note" style="margin-top:-6px">Com uma conta, suas corridas ficam guardadas na nuvem e você pode usar o treinador com IA.</p>
   ${gBtn('clG')}<button class="main" id="clChIn" style="width:100%;margin-top:6px">Entrar</button>
   <button class="sec" id="clChUp" style="width:100%;margin-top:10px">Criar conta</button>
   <div class="shfoot"><button class="link" id="clX" style="width:100%;text-align:center">Voltar</button></div>`);
  {const g=$('#clG');if(g)g.onclick=googleLogin}$('#clChIn').onclick=()=>loginSheet('in');$('#clChUp').onclick=()=>loginSheet('up');$('#clX').onclick=close;return}
 if(mode==='in'||mode==='up'){const up=mode==='up';
  sheet(`<h1>${up?'Criar conta':'Entrar'}</h1><p class="note" style="margin-top:-6px">${up?'Use seu e-mail e crie uma senha.':'Entre com o e-mail e a senha da sua conta Pista.'}</p>
   ${gBtn('clG')}<form class="cl-form" id="clF" novalidate>${E('clE')}${PW('clP',up?'Senha (mínimo 6 caracteres)':'Senha',up?'new-password':'current-password')}${up?PW('clP2','Repita a senha','new-password'):''}
   <div id="clErr"></div><button class="main" id="clGo" style="width:100%" type="submit">${up?'Criar conta':'Entrar'}</button></form>
   ${up?'':'<div class="cl-sw"><button class="link" id="clFg">Esqueci minha senha</button></div>'}
   <div class="cl-sw"><button class="link" id="clSw">${up?'Já tenho conta: entrar':'Ainda não tenho conta: criar'}</button></div>
   <div class="shfoot"><button class="sec" id="clX" style="width:100%">Cancelar</button></div>`);
  $('#clSw').onclick=()=>loginSheet(up?'in':'up');{const g=$('#clG');if(g)g.onclick=googleLogin}$('#clX').onclick=close;if($('#clFg'))$('#clFg').onclick=()=>loginSheet('forgot');
  $('#clF').onsubmit=async e=>{e.preventDefault();const em=$('#clE').value.trim().toLowerCase(),pw=$('#clP').value,b=$('#clGo');err('');
   if(!okEmail(em))return err('Confira o e-mail digitado.');
   if(pw.length<6)return err('A senha precisa ter pelo menos 6 caracteres.');
   if(up&&pw!==$('#clP2').value)return err('As duas senhas não são iguais.');
   busy(b,'Aguarde…');try{await sbSignIn(em,pw,up);done(up?'Conta criada':'Você entrou')}catch(x){err(x.message);busy(b)}};return}
 if(mode==='forgot'){
  sheet(`<h1>Esqueci minha senha</h1><p class="note" style="margin-top:-6px">Digite o e-mail da sua conta. Vamos mandar um código para você criar uma senha nova.</p>
   <form class="cl-form" id="clF" novalidate>${E('clE')}<div id="clErr"></div><button class="main" id="clGo" style="width:100%" type="submit">Enviar código</button></form>
   <div class="cl-sw"><button class="link" id="clHave">Já tenho um código</button></div>
   <div class="shfoot"><button class="sec" id="clX" style="width:100%">Voltar</button></div>`);
  $('#clX').onclick=()=>loginSheet('in');
  $('#clHave').onclick=()=>{const em=$('#clE').value.trim().toLowerCase();if(!okEmail(em))return err('Digite o e-mail da conta primeiro.');store.set('pista.lastEmail',em);loginSheet('code')};
  $('#clF').onsubmit=async e=>{e.preventDefault();const em=$('#clE').value.trim().toLowerCase(),b=$('#clGo');err('');if(!okEmail(em))return err('Confira o e-mail digitado.');
   busy(b,'Enviando…');try{await sbRecover(em);store.set('pista.lastEmail',em);store.set('pista.recoverAt',Date.now());loginSheet('code')}catch(x){err(x.message);busy(b)}};return}
 if(mode==='code'){const em=store.get('pista.lastEmail','');
  sheet(`<h1>Digite o código</h1><p class="note" style="margin-top:-6px">Se existir uma conta com <b>${esc(em)}</b>, enviamos um código para esse e-mail. <b>Não chegou? Olhe a caixa de spam</b> e marque "Não é spam".</p>
   <form class="cl-form" id="clF" novalidate><label for="clC">Código do e-mail</label><input type="text" id="clC" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Ex.: 123456" class="cl-code">
   ${PW('clP','Nova senha (mínimo 6 caracteres)','new-password')}${PW('clP2','Repita a nova senha','new-password')}
   <div id="clErr"></div><button class="main" id="clGo" style="width:100%" type="submit">Salvar nova senha</button></form>
   <div class="cl-sw"><button class="link" id="clRe">Reenviar código</button></div>
   <div class="shfoot"><button class="sec" id="clX" style="width:100%">Voltar</button></div>`);
  $('#clX').onclick=()=>loginSheet('forgot');
  $('#clC').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'')};
  const re=$('#clRe'),tick=()=>{if(!re.isConnected)return;const w=60-Math.floor((Date.now()-Number(store.get('pista.recoverAt',0)))/1000);if(w>0){re.disabled=true;re.textContent=`Reenviar código (${w}s)`;setTimeout(tick,1000)}else{re.disabled=false;re.textContent='Reenviar código'}};tick();
  re.onclick=async()=>{err('');busy(re,'Enviando…');try{await sbRecover(em);store.set('pista.recoverAt',Date.now());toast('Código reenviado');re.dataset.t='';tick()}catch(x){err(x.message);busy(re)}};
  $('#clF').onsubmit=async e=>{e.preventDefault();const c=$('#clC').value.trim(),pw=$('#clP').value,b=$('#clGo');err('');
   if(c.length<6)return err('Digite o código que chegou no e-mail.');
   if(pw.length<6)return err('A nova senha precisa ter pelo menos 6 caracteres.');
   if(pw!==$('#clP2').value)return err('As duas senhas não são iguais.');
   busy(b,'Salvando…');try{await sbVerifyRecovery(em,c,pw);done('Senha alterada. Você entrou.')}catch(x){err(x.message);busy(b)}}}}
/* Excluir conta: apaga corridas, perfil e login na nuvem (função delete_my_account no Supabase) e limpa o aparelho */
function deleteSheet(){
 sheet(`<h1>Excluir minha conta</h1>
 <p class="note">Isto apaga <b>para sempre</b> a sua conta do Pista: todas as corridas, o perfil, a foto, o plano e o histórico do treinador, na nuvem e neste aparelho. Não dá para desfazer.</p>
 <p class="note">As corridas que já foram para o Health Connect ou o Google Fit continuam lá; apague por esses apps se quiser.</p>
 <label for="delTx">Para confirmar, digite <b>EXCLUIR</b></label><input type="text" id="delTx" autocomplete="off" autocapitalize="characters" placeholder="EXCLUIR">
 <p class="note" id="delMsg"></p>
 <button class="sec danger" id="delGo" style="width:100%;margin-top:6px" disabled>Excluir minha conta para sempre</button>
 <div class="shfoot"><button class="link" id="delX" style="width:100%;text-align:center">Cancelar</button></div>`);
 const tx=$('#delTx'),go=$('#delGo'),msg=t=>{const m=$('#delMsg');if(m)m.textContent=t};
 $('#delX').onclick=close;
 tx.oninput=()=>{go.disabled=tx.value.trim().toUpperCase()!=='EXCLUIR'};
 go.onclick=async()=>{go.disabled=true;tx.disabled=true;go.textContent='Excluindo…';msg('');
  try{await sbReq('/rest/v1/rpc/delete_my_account',{method:'POST',body:{}});
   close();await sbSignOut();toast('Sua conta foi excluída.')}
  catch(e){tx.disabled=false;go.disabled=false;go.textContent='Excluir minha conta para sempre';
   msg(e.net?'Sem internet. Conecte e tente de novo.':e.status===404?'A exclusão pelo app ainda não está disponível. Peça pelo e-mail ricardo2melo3salles@gmail.com.':'Não foi possível excluir agora. Tente de novo em instantes.')}}}
function logoutSheet(){
 const pend=cloudPending();
 sheet(`<h1>Sair da conta</h1><p class="note">Ao sair, suas corridas e seu perfil saem deste aparelho e continuam guardados na nuvem. É só entrar de novo para trazer tudo de volta.</p>
 ${pend?`<div class="cl-err"><b>${pend} corrida(s) ainda não foram para a nuvem.</b> Conecte à internet e tente salvar antes de sair, ou elas serão perdidas.</div><button class="main" id="loS" style="width:100%">Salvar na nuvem agora</button>`:''}
 <button class="sec danger" id="loK" style="width:100%;margin-top:10px">${pend?`Sair mesmo assim (perde ${pend})`:'Sair da conta'}</button>
 <div class="shfoot"><button class="link" id="loX" style="width:100%;text-align:center">Cancelar</button></div>`);
 $('#loX').onclick=close;$('#loK').onclick=()=>{close();sbSignOut()};
 if($('#loS'))$('#loS').onclick=async()=>{const b=$('#loS');b.disabled=true;b.textContent='Salvando…';await cloudSync(true);logoutSheet()}}
addEventListener('online',()=>cloudSchedule());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&sbAuth&&Date.now()-Number(localStorage.getItem('pista.lastSync')||0)>5*60000)cloudSchedule();else if(document.visibilityState==='hidden'&&sbAuth&&cloudT){clearTimeout(cloudT);cloudT=0;cloudSync()}});

/* ===== Treinador com IA (pela função "coach" no Supabase; a chave da IA nunca fica no app) =====
   Vai para a IA só um resumo em texto: perfil do treino, plano da semana e números das corridas.
   Não vão notas privadas, pontos de GPS, e-mail nem foto. */
const AI_IC='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M19 15l.8 2 2 .8-2 .8L19 21l-.8-2.4-2-.8 2-.8z"/></svg>';
function aiContext(run){
 const P=coachPrefs||{},L=[],fd=t=>new Date(t).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'});
 L.push('Hoje: '+new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}));
 L.push(`Nome: ${(profile.name||'').trim().split(' ')[0]||'(não informado)'}; nível: ${LV[P.level||'beginner']}; objetivo: ${coachGoalName(P.goal)}; dias por semana: ${P.days||3}`+(P.race?`; prova em ${new Date(P.race+'T12:00:00').toLocaleDateString('pt-BR')}`:'')+(profile.age?`; idade: ${profile.age}`:''));
 L.push('Restrição de saúde informada no questionário: '+(profile.health&&profile.health!=='ok'?'sim (ser conservador)':'não'));
 const chk=coachCheckGet();L.push('Como disse que está hoje: '+({ok:'descansado',tired:'cansado',pain:'com dor ou incômodo'}[chk]||'não informou'));
 try{const m=coachMetrics(),p=ensureCoachPlan(m),done=Math.min(p.sessions.length,m.cur.filter(r=>r.dist>=1000).length);
  L.push(`Meta semanal: ${fK1(goal)} km; feitos nesta semana: ${fK1(m.curKm)} km; média das últimas 4 semanas: ${fK1(m.avg4)} km/semana; últimos 7 dias: ${fK1(m.km7)} km; corridas por semana: ${fK1(m.perWeek)}`);
  if(m.easy)L.push(`Ritmo leve de referência: ${fRange(m.easy)}; ritmo firme: ${fRange(m.firm)}`);
  L.push(`Plano da semana (fase: ${p.phase}, alvo ${fK1(p.target)} km), ${done} de ${p.sessions.length} sessões feitas:`);
  p.sessions.forEach((s,i)=>L.push(`  ${i+1}. ${i<done?'[feita] ':''}${s.name}: ${String(s.detail).replace(/<[^>]+>/g,'')}`));
  if(p.warning)L.push('Aviso do plano: '+p.warning)}catch(e){}
 const rec=sorted().slice(0,8);
 if(rec.length){L.push('Últimas corridas (mais recente primeiro):');rec.forEach(r=>L.push(`  ${fd(r.date)}: ${r.type||'Corrida'} ${fK(r.dist)} km em ${fT(r.time)} (${fP(r.time/(r.dist/1000))}/km)`+(r.effort?`, esforço ${r.effort}/10`:'')+(r.hr?`, ${r.hr.avg} bpm`:'')+(r.manual?', registrada à mão':'')))}
 else L.push('Ainda não há corridas registradas.');
 if(run){const ps=(run.splits||[]).map((t,i)=>t-(run.splits[i-1]||0)),z=statsOf(run);
  L.push('','CORRIDA PARA COMENTAR:',`${fd(run.date)} às ${new Date(run.date).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}: ${fK(run.dist)} km em ${fT(run.time)}, ritmo médio ${fP(run.time/(run.dist/1000))}/km`+(z.ascent?`, subida ${z.ascent} m`:'')+(run.hr?`, ${run.hr.avg} bpm médio`:'')+(run.effort?`, esforço ${run.effort}/10`:''));
  if(ps.length)L.push('Parciais por km: '+ps.map((p,i)=>`${i+1}º ${fP(p)}`).join(', '));
  if(run.laps&&run.laps.length)L.push('Treino intervalado: '+run.laps.map(l=>`${l.n} ${fT(l.t)} (${l.d} m)`).join('; '));
  if(run.desc)L.push('O que o atleta escreveu: '+run.desc);
  if(run.best&&run.best[5000])L.push('Melhor 5 km dentro desta corrida: '+fT(run.best[5000]))}
 return L.join('\n')}
async function aiCall(mode,messages,run){
 if(!sbAuth)throw Object.assign(new Error('Entre na sua conta (Você › Mais) para usar o treinador.'),{login:1});
 const tok=await sbToken();let r;
 try{r=await fetch(SB.url+'/functions/v1/coach',{method:'POST',headers:{apikey:SB.key,Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify({mode,context:aiContext(run),messages})})}
 catch(e){throw Object.assign(new Error('Sem internet agora. Tente quando a conexão voltar.'),{net:1})}
 const j=await r.json().catch(()=>({}));if(!r.ok||!j.text)throw new Error(j.error||'O treinador não conseguiu responder agora.');return j.text}
function aiRunNote(r,box){if(!box)return;
 const paint=()=>{if(r.aiNote){box.innerHTML=`<div class="ai-hd">${AI_IC}<b>Comentário do treinador</b></div><p>${esc(r.aiNote)}</p>`;return}
  if(!sbAuth){box.innerHTML=`<div class="ai-hd">${AI_IC}<b>Comentário do treinador</b></div><p class="ai-err">Entre na sua conta em Você › Mais para receber um comentário sobre cada corrida.</p>`;return}
  box.innerHTML=`<div class="ai-hd">${AI_IC}<b>Comentário do treinador</b></div><p class="ai-wait"><span class="ai-dots">O treinador está analisando sua corrida</span></p>`;
  aiCall('run',[],r).then(t=>{r.aiNote=t;store.set('pista.runs',runs);if(box.isConnected)paint()}).catch(e=>{if(box.isConnected){box.innerHTML=`<div class="ai-hd">${AI_IC}<b>Comentário do treinador</b></div><p class="ai-err">${esc(e.message)}</p>${e.login?'':'<button class="link" id="aiRetry">Tentar de novo</button>'}`;const b=box.querySelector('#aiRetry');if(b)b.onclick=paint}})};
 paint()}
let aiBusy=false;
const AI_SUG=['Como foi minha semana?','O que faço no treino de hoje?','Estou cansado, como adapto o plano?','Que ritmo usar no longão?'];
/* histórico da conversa na nuvem (tabela coach_messages): ao abrir o Treinador pela primeira vez na sessão,
   traz as últimas conversas, para não perder ao trocar de celular */
let aiHist=0;
async function aiHistLoad(){if(aiHist||!sbAuth)return;aiHist=1;
 try{const rows=await sbReq('/rest/v1/coach_messages?select=question,answer&mode=eq.chat&order=created_at.desc&limit=20');
  if(!Array.isArray(rows)||!rows.length||aiBusy)return;
  const lg=[];rows.reverse().forEach(r=>{if(r.question)lg.push({role:'user',content:r.question});if(r.answer)lg.push({role:'assistant',content:r.answer})});
  store.set('pista.chat',lg.slice(-40));if($('#s5').classList.contains('on'))renderChat()}
 catch(e){if(e.net)aiHist=0}}
function renderChat(){const C=$('#coChat');if(!C)return;
 if(sbAuth&&!aiHist)aiHistLoad();
 const log=store.get('pista.chat',[]);
 if(!sbAuth){C.innerHTML=`<div class="co-h2">Converse com o treinador</div><p class="note" style="margin:0 0 10px">Tire dúvidas sobre o seu plano, ritmo e recuperação. O treinador conhece seu plano e suas últimas corridas. Para usar, entre na sua conta.</p><button class="main" id="aiLogin" style="width:100%">Entrar ou criar conta</button>`;$('#aiLogin').onclick=()=>loginSheet('choose');return}
 C.innerHTML=`<div class="co-h2">Converse com o treinador</div>
  <div class="ai-log" id="aiLog">${log.length?log.map(m=>`<div class="ai-msg ${m.role==='user'?'u':m.role==='error'?'e':'a'}">${esc(m.content)}</div>`).join(''):'<div class="ai-msg a">Olá! Sou o treinador do Pista. Pergunte sobre o seu plano, ritmo, cansaço ou a próxima prova.</div>'}${aiBusy?'<div class="ai-msg a"><span class="ai-dots">Pensando</span></div>':''}</div>
  <div class="ai-sug">${AI_SUG.map(s=>`<button>${s}</button>`).join('')}</div>
  <div class="ai-in"><textarea id="aiTxt" rows="1" maxlength="600" placeholder="Pergunte ao treinador…"></textarea><button id="aiSend" aria-label="Enviar"${aiBusy?' disabled':''}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>
  <div class="ai-foot"><span>Orientação geral; não substitui um profissional.</span>${log.length?'<button class="link" id="aiClear">Limpar conversa</button>':''}</div>`;
 const L=$('#aiLog');L.scrollTop=L.scrollHeight;const T=$('#aiTxt');
 T.oninput=()=>{T.style.height='auto';T.style.height=Math.min(120,T.scrollHeight)+'px'};
 const send=txt=>{txt=String(txt||'').trim();if(!txt||aiBusy)return;const lg=store.get('pista.chat',[]);lg.push({role:'user',content:txt});store.set('pista.chat',lg.slice(-40));aiBusy=true;renderChat();
  aiCall('chat',lg.filter(m=>m.role!=='error').slice(-12)).then(t=>{const l2=store.get('pista.chat',[]);l2.push({role:'assistant',content:t});store.set('pista.chat',l2.slice(-40))})
  .catch(e=>{const l2=store.get('pista.chat',[]);l2.push({role:'error',content:e.message});store.set('pista.chat',l2.slice(-40))})
  .finally(()=>{aiBusy=false;if($('#s5').classList.contains('on'))renderChat()})};
 $('#aiSend').onclick=()=>send(T.value);T.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send(T.value)}};
 C.querySelectorAll('.ai-sug button').forEach(b=>b.onclick=()=>send(b.textContent));
 const cl=$('#aiClear');if(cl)cl.onclick=()=>{if(!confirm('Apagar a conversa com o treinador? Ela também sai da nuvem.'))return;store.set('pista.chat',[]);renderChat();sbReq('/rest/v1/coach_messages?mode=eq.chat',{method:'DELETE'}).catch(()=>{})}}

/* ===== Entrar com Google (Supabase OAuth): abre o login do Google numa aba do Chrome
   e volta para o app pelo link com.pista.corrida://login ===== */
const G_BACK='com.pista.corrida://login';
const gOk=()=>{const C=window.Capacitor;return NATIVE&&!!(C&&C.isPluginAvailable&&C.isPluginAvailable('App')&&C.isPluginAvailable('Browser'))};
const gBtn=id=>gOk()?`<button class="gbtn" id="${id}" type="button"><img src="google-g.svg" alt="" onerror="this.style.visibility='hidden'"><span>Entrar com o Google</span></button><div class="cl-or">ou com e-mail</div>`:'';
async function googleLogin(){
 if(!navigator.onLine){toast('Sem conexão com a internet.');return}
 store.set('pista.gPending',Date.now());
 const url=SB.url+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(G_BACK);
 try{await capPlugin('Browser').open({url,presentationStyle:'popover'})}catch(e){store.set('pista.gPending',null);toast('Não foi possível abrir o login do Google.')}}
let gBusy=false,gPendingName='';
async function googleReturn(link){
 if(!link||String(link).indexOf(G_BACK)!==0)return;
 try{capPlugin('Browser').close().catch(()=>{})}catch(e){}
 const t0=Number(store.get('pista.gPending',0));store.set('pista.gPending',null);
 if(!t0||Date.now()-t0>15*60e3||gBusy)return; /* só aceita retorno de um login que o próprio app começou */
 const raw=String(link).split('#')[1]||String(link).split('?')[1]||'',q=new URLSearchParams(raw);
 if(q.get('error')){toast(/access_denied/.test(q.get('error'))?'Login com Google cancelado.':'O Google não concluiu o login. Tente de novo.');return}
 const at=q.get('access_token'),rt=q.get('refresh_token');if(!at||!rt){toast('O Google não concluiu o login. Tente de novo.');return}
 gBusy=true;
 try{const r=await fetch(SB.url+'/auth/v1/user',{headers:{apikey:SB.key,Authorization:'Bearer '+at}});if(!r.ok)throw 0;const u=await r.json();
  sbAfterLogin({access_token:at,refresh_token:rt,expires_at:Number(q.get('expires_at'))||0,expires_in:Number(q.get('expires_in'))||3600,user:u});
  const md=u.user_metadata||{};gPendingName=(md.full_name||md.name||'').trim();
  store.set('pista.lastEmail',u.email||'');try{if(!$('#sheet').hidden)close()}catch(e){}toast('Você entrou com o Google');afterLogin()}
 catch(e){toast('Não foi possível concluir o login. Tente de novo.')}finally{gBusy=false}}
function googleListen(){if(!gOk())return;const A=capPlugin('App');
 try{A.addListener('appUrlOpen',e=>googleReturn(e&&e.url))}catch(e){}
 try{A.getLaunchUrl().then(e=>{if(e&&e.url)googleReturn(e.url)}).catch(()=>{})}catch(e){}}

/* ===== Entrada obrigatória: sem conta não se usa o app ===== */
function showGate(){const G=$('#gate');if(!G)return;
 G.innerHTML=`<div class="gt-in">${OBI.S.welcome}<h1>Bem-vindo ao Pista</h1><p class="ob-s ob-lead">Suas corridas com GPS, um plano de treino do seu jeito e um treinador com IA. Tudo guardado com segurança na sua conta.</p>
  ${gBtn('gtG')}<button class="main" id="gtIn" style="width:100%">Entrar</button><button class="sec" id="gtUp" style="width:100%;margin-top:10px">Criar conta</button>
  <p class="note gt-n">É preciso internet para entrar a primeira vez. Depois, o app funciona mesmo sem conexão.</p><p class="note gt-n" style="margin-top:6px">Ao entrar, você concorda com a <a href="#" id="gtPriv" style="color:var(--acc);font-weight:600">Política de Privacidade</a>.</p></div>`;
 G.hidden=false;document.body.classList.add('gated');try{previewStop()}catch(e){}
 const gg=$('#gtG');if(gg)gg.onclick=googleLogin;{const gp=$('#gtPriv');if(gp)gp.onclick=e=>{e.preventDefault();openPrivacy()}}$('#gtIn').onclick=()=>loginSheet('in');$('#gtUp').onclick=()=>loginSheet('up')}
async function afterLogin(){const G=$('#gate');if(G){G.hidden=true;document.body.classList.remove('gated')}
 tab(curTab===4?4:0);toast('Carregando sua conta…');for(let i=0;i<50&&!dbReady;i++)await new Promise(r=>setTimeout(r,100));await cloudSync(true);if(gPendingName&&!(profile.name||'').trim()){profile={...profile,name:gPendingName};store.set('pista.profile',profile);navAvatar()}gPendingName='';
 if(!store.get('pista.onboarded',null)){if(runs.length)store.set('pista.onboarded',{v:2,at:Date.now(),auto:true});else{obStart(false);return}}
 refreshViews();ui()}

/* ===== Atualização sem APK (plugin Capgo em modo manual) =====
   Cada atualização é uma "Release" pública do repositório no GitHub (web-1, web-2…) com o pacote .zip da pasta www.
   O app baixa em segundo plano e só aplica na próxima vez que abrir, parado (nunca durante uma corrida).
   Se a versão nova não abrir direito, o plugin volta sozinho para a anterior e ela não é baixada de novo. */
const UPD_REPO='ricardomelosalles/pista-android-app';
const updPlugin=()=>NATIVE?capPlugin('CapacitorUpdater'):null;
async function updStart(){const U=updPlugin();if(!U||!U.notifyAppReady)return;
 try{await U.notifyAppReady()}catch(e){}
 let cur='builtin';try{const c=await U.current();cur=(c&&c.bundle&&c.bundle.version)||'builtin'}catch(e){}
 const just=store.get('pista.updJust',null);
 if(just){store.set('pista.updJust',null);if(cur===just)toast('Pista atualizado');else store.set('pista.updSkip',just)}
 const pend=store.get('pista.updPending',null);
 if(pend&&pend.version===cur)store.set('pista.updPending',null);
 else if(pend)updPrompt(pend);
 setTimeout(()=>updCheck().then(m=>{store.set('pista.updLast',m);if(m==='ok')updPrompt(store.get('pista.updPending',null))}).catch(e=>store.set('pista.updLast',String(e&&e.message||e))),3000)}
/* Aviso de atualização pendente, como o do Android: aparece quando o app está livre (sem abertura, questionário, janela aberta ou corrida). */
let updAsked=false;
function updPrompt(pend){if(!pend||updAsked)return;
 const free=()=>!$('#splash')&&(!$('#ob')||$('#ob').hidden)&&$('#sheet').hidden&&S.st==='idle'&&!store.get('pista.activeSession',null);
 const tryShow=n=>{if(updAsked)return;if(!free()){if(n<120)setTimeout(()=>tryShow(n+1),1000);return}
  updAsked=true;
  sheet(`<h1>Atualização disponível</h1><p class="note">Uma nova versão do Pista já foi baixada e está pronta para instalar. Leva só alguns segundos e nada do que está salvo é perdido.</p><div class="btns" style="margin-top:14px"><button class="sec" id="upL">Depois</button><button class="main" id="upN">Atualizar</button></div>`);
  $('#upL').onclick=close;
  $('#upN').onclick=async()=>{const U=updPlugin();$('#upN').disabled=true;$('#upN').textContent='Atualizando…';
   store.set('pista.updPending',null);store.set('pista.updJust',pend.version);
   try{await U.set({id:pend.id})}catch(e){store.set('pista.updJust',null);store.set('pista.updPending',pend);close();toast('Não foi possível atualizar agora. Tente de novo mais tarde.')}}};
 tryShow(0)}
async function updCheck(force){const U=updPlugin();if(!U||!U.download)return'Esta versão do app não tem o atualizador.';
 if(S.st!=='idle')return'Atualização só é procurada com o app parado (sem corrida).';
 if(navigator.onLine===false)return'Sem internet.';
 if(!force&&Date.now()-Number(store.get('pista.updChecked',0))<15*60000)return'Já procurou há pouco.';
 let r;try{r=await fetch(`https://api.github.com/repos/${UPD_REPO}/releases/latest`,{headers:{Accept:'application/vnd.github+json'},cache:'no-store'})}catch(e){return'Não consegui falar com o GitHub ('+(e&&e.message||e)+').'}
 if(r.status===404)return'Nenhuma atualização publicada ainda.';
 if(!r.ok)return'O GitHub respondeu '+r.status+(r.status===403||r.status===429?' (limite de consultas; tente mais tarde)':'')+'.';
 const j=await r.json();store.set('pista.updChecked',Date.now());
 const tag=String(j.tag_name||'');if(!/^web-\d+$/.test(tag))return'A última publicação ('+tag+') não é uma atualização do app.';
 let cur='builtin';try{const c=await U.current();cur=(c&&c.bundle&&c.bundle.version)||'builtin'}catch(e){}
 const pend=store.get('pista.updPending',null);
 if(tag===cur)return'Você já está na '+tag.replace('web-','Atualização ')+'.';
 if(tag===store.get('pista.updSkip',null))return'A '+tag+' falhou antes e foi pulada.';
 if(pend&&pend.version===tag)return'A '+tag.replace('web-','Atualização ')+' já foi baixada. Feche e abra o app para aplicar.';
 let needs=[];try{needs=(JSON.parse(j.body||'{}').needs)||[]}catch(e){}
 const C=window.Capacitor,miss=needs.filter(n=>!(C&&C.isPluginAvailable&&C.isPluginAvailable(n)));if(miss.length)return'Esta atualização precisa de um APK mais novo (falta: '+miss.join(', ')+').';
 const a=(j.assets||[]).find(x=>/\.zip$/i.test(x.name||''));if(!a)return'A publicação não tem o pacote .zip.';
 let meta={};try{meta=JSON.parse(j.body||'{}')}catch(e){}
 const sum=String(a.digest||'').replace(/^sha256:/i,'')||String(meta.sha256||'');if(!/^[0-9a-f]{64}$/i.test(sum))return'A publicação não informou o código de conferência (sha256) do pacote.';
 let b;try{b=await U.download({url:a.browser_download_url,version:tag,checksum:sum.toLowerCase()})}catch(e){return'Falhou ao baixar: '+(e&&e.message||e)}
 if(b&&b.id){store.set('pista.updPending',{id:b.id,version:tag});return'ok'}
 return'O download não devolveu a versão baixada.'}
async function updVersionText(){const U=updPlugin();if(!U||!U.current)return'';try{const c=await U.current(),v=c&&c.bundle&&c.bundle.version;return!v||v==='builtin'?'Versão do APK':'Atualização '+v.replace('web-','')}catch(e){return''}}

/* Persistência de sessão: recuperação de corrida interrompida */
function saveActiveSession(){
 if(S.st==='idle')return;
 const snap={...S,st:S.st==='running'?'paused':S.st,wid:null,tick:null,wl:null,savedAt:Date.now()};
 if(snap.st==='paused'&&S.st==='running')snap.act+=Date.now()-S.last;
 try{localStorage.setItem('pista.activeSession',JSON.stringify(snap))}catch(e){}
}
function clearActiveSession(){try{localStorage.removeItem('pista.activeSession')}catch(e){}}
function restoreActiveSession(){
 const saved=store.get('pista.activeSession',null);if(!saved||!saved.start||!Array.isArray(saved.pts))return;
 const age=Date.now()-Number(saved.savedAt||Date.now());
 S={...S,...saved,st:'paused',wid:null,tick:null,wl:null,last:0,gap:true,auto:false,kf:null};
 if(!Number.isFinite(S.act))S.act=0;if(!Number.isFinite(S.dist))S.dist=0;
 if(S.pts.length&&S.pts.length>100000)S.pts=S.pts.slice(-100000);
 if(age>24*60*60*1000){clearActiveSession();S={st:'idle',pts:[],dist:0,act:0,last:0,splits:[],sg:[],si:0,s0:{e:0,d:0},laps:[],mlaps:[],wid:null,tick:null,wl:null,gap:true,ptT:0,start:0};return}
 alert('Encontramos uma corrida não finalizada. Ela foi recuperada em pausa. Toque em Continuar para retomar ou Finalizar para salvar.');
}

/* Painel profissional de desempenho */
