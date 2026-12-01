/* Pista · Armazenamento no aparelho, ajustes e formatos */
const $=s=>document.querySelector(s);
/* Cópia de segurança no IndexedDB das chaves importantes (login, perfil, questionário, sincronização, corrida em andamento).
   No Android, o localStorage do WebView só grava no disco alguns segundos depois; se o app é fechado logo em seguida
   (arrastando dos recentes), a gravação se perde. O IndexedDB grava na hora, e na abertura ele restaura o que faltar. */
const KVSET=new Set(['pista.auth','pista.profile','pista.goal','pista.coachPrefs','pista.coachPlan','pista.onboarded','pista.profUpd','pista.profPushed','pista.syncPushed','pista.lastPull','pista.tomb','pista.activeSession','pista.hc','pista.mapTheme','pista.autoPause','pista.lastEmail','pista.plan','pista.chat']);
const KV={db:null,
 open(){if(this.db)return Promise.resolve(this.db);return new Promise((ok,no)=>{try{const r=indexedDB.open('pista-kv',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{this.db=r.result;ok(this.db)};r.onerror=()=>no(r.error)}catch(e){no(e)}})},
 put(k,v){this.open().then(db=>{const t=db.transaction('kv','readwrite');v==null?t.objectStore('kv').delete(k):t.objectStore('kv').put(String(v),k)}).catch(()=>{})},
 all(){return this.open().then(db=>new Promise(ok=>{const out={},t=db.transaction('kv','readonly'),q=t.objectStore('kv').openCursor();q.onsuccess=()=>{const c=q.result;if(c){out[c.key]=c.value;c.continue()}else ok(out)};q.onerror=()=>ok(out)}))}};
(()=>{try{const P=Storage.prototype,si=P.setItem,ri=P.removeItem;
 P.setItem=function(k,v){si.call(this,k,v);if(this===window.localStorage&&KVSET.has(k))KV.put(k,v)};
 P.removeItem=function(k){ri.call(this,k);if(this===window.localStorage&&KVSET.has(k))KV.put(k,null)}}catch(e){}})();
async function kvRestore(){try{const all=await Promise.race([KV.all(),new Promise(ok=>setTimeout(()=>ok(null),1500))]);if(!all)return 0;let n=0;
 for(const k of Object.keys(all)){if(!KVSET.has(k))continue;let cur=null;try{cur=localStorage.getItem(k)}catch(e){}if(cur!==all[k]){try{Storage.prototype.setItem.call(localStorage,k,all[k]);n++}catch(e){}}}
 /* chaves que só o localStorage tem (de versões antigas): copia para o IndexedDB */
 KVSET.forEach(k=>{if(!(k in all)){try{const v=localStorage.getItem(k);if(v!=null)KV.put(k,v)}catch(e){}}});return n}catch(e){return 0}}
var syncApplying=false;const PROF_KEYS=['pista.profile','pista.goal','pista.coachPrefs'];function cloudSoon(){if(typeof cloudSchedule==='function')cloudSchedule()}
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},set(k,v){if(k==='pista.runs'&&dbSaveRuns(v))return;if(PROF_KEYS.includes(k)&&!syncApplying){try{localStorage.setItem('pista.profUpd',String(Date.now()))}catch(e){}cloudSoon()}try{localStorage.setItem(k,JSON.stringify(v))}catch(e){alert('Sem espaço para salvar. Exporte e apague corridas antigas.')}}};
let runs=store.get('pista.runs',[]),goal=store.get('pista.goal',20),gps=null;
let profile=store.get('pista.profile',{name:''});
let coachPrefs=store.get('pista.coachPrefs',{goal:'base',level:'beginner'});
let coachPlan=store.get('pista.coachPlan',null);
/* App Android (Capacitor): GPS em segundo plano e salvamento de arquivos; na web continua igual */
const capPlugin=n=>{try{const C=window.Capacitor;if(!C)return null;return typeof C.registerPlugin==='function'?C.registerPlugin(n):((C.Plugins&&C.Plugins[n])||null)}catch(e){return null}};
const NATIVE=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
const BG=NATIVE?capPlugin('BackgroundGeolocation'):null;
function gpsStart(){
 if(!BG){S.wid=navigator.geolocation.watchPosition(onPos,onErr,{enableHighAccuracy:true,maximumAge:0,timeout:20000});return}
 S.wid=BG.addWatcher({backgroundTitle:'Pista · gravando corrida',backgroundMessage:'Toque para voltar ao app.',requestPermissions:true,stale:false,distanceFilter:0},(l,e)=>{
  if(e){onErr({code:e.code==='NOT_AUTHORIZED'?1:2});return}
  onPos({coords:{accuracy:l.accuracy,latitude:l.latitude,longitude:l.longitude,altitude:l.altitude,heading:l.bearing,speed:l.speed},timestamp:l.time})})}
function gpsStop(){const w=S.wid;S.wid=null;if(w==null)return;
 if(BG)Promise.resolve(w).then(id=>BG.removeWatcher({id})).catch(()=>{});else navigator.geolocation.clearWatch(w)}
async function saveFile(blob,name,text){
 if(!NATIVE){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);return}
 try{const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});
  const f=await capPlugin('Filesystem').writeFile({path:name,data:b64,directory:'CACHE'});
  await capPlugin('Share').share(text?{title:name,text,files:[f.uri],dialogTitle:'Compartilhar'}:{title:name,url:f.uri,dialogTitle:'Compartilhar'})
 }catch(e){if(!/cancel/i.test(String((e&&e.message)||e)))alert('Não foi possível salvar o arquivo.')}}
const esc=s=>String(s==null?'':s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
function normRun(r){const n=v=>Number.isFinite(Number(v))?Number(v):0,a=x=>Array.isArray(x)?x:[];return{...r,id:n(r.id),date:n(r.date),dist:n(r.dist),time:n(r.time),pts:a(r.pts).filter(p=>Array.isArray(p)&&p.length>=4),splits:a(r.splits).map(Number).filter(Number.isFinite),mlaps:a(r.mlaps).filter(x=>Array.isArray(x)&&x.length>=2),laps:a(r.laps).map(l=>({n:String(l&&l.n!=null?l.n:''),t:n(l&&l.t),d:n(l&&l.d)})),hr:r.hr&&Number(r.hr.avg)>0?{avg:Math.round(Number(r.hr.avg)),max:Number(r.hr.max)>0?Math.round(Number(r.hr.max)):undefined}:null}}
runs=(Array.isArray(runs)?runs:[]).map(normRun).filter(r=>r.dist>0&&r.time>0);
let prevW=null;var curTab=0;
let S={st:'idle',pts:[],dist:0,act:0,last:0,splits:[],sg:[],si:0,s0:{e:0,d:0},laps:[],mlaps:[],wid:null,tick:null,wl:null,gap:true,ptT:0,start:0};
const pad=n=>String(n).padStart(2,'0');
const fT=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return(h?h+':'+pad(m):m)+':'+pad(s%60)};
const fP=p=>{if(!isFinite(p)||p<=0||p>1800)return'–:––';p=Math.round(p);return Math.floor(p/60)+':'+pad(p%60)};
const fK=m=>(m/1000).toFixed(2).replace('.',',');
const fD=ts=>new Date(ts).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'})+' · '+new Date(ts).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
const hav=(a,b)=>{const r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r,x=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)**2;return 12742000*Math.asin(Math.sqrt(x))};
const el=()=>(S.act+(S.st==='running'?Date.now()-S.last:0))/1000;

/* Trajeto: cada ponto é [lat, lon, distância acumulada (m), tempo ativo (s)]. Cor = ritmo (azul lento, vermelho rápido). */
