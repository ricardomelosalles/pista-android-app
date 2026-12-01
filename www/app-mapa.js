/* Pista · Mapas e desenho do trajeto */
function drawRoute(cv,P,hint){
 const dpr=devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;cv.width=w*dpr;cv.height=h*dpr;
 const g=cv.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,w,h);
 const mut=getComputedStyle(document.body).getPropertyValue('--mut');
 if(!P.length){g.fillStyle=mut;g.font='500 15px Barlow,sans-serif';g.textAlign='center';g.fillText(hint||'O trajeto aparece aqui',w/2,h/2);return}
 const la=P.map(p=>p[0]),lo=P.map(p=>p[1]),a0=Math.min(...la),a1=Math.max(...la),o0=Math.min(...lo),o1=Math.max(...lo);
 const k=Math.cos((a0+a1)/2*Math.PI/180),sx=Math.max((o1-o0)*k,2e-5),sy=Math.max(a1-a0,2e-5),m=24,sc=Math.min((w-2*m)/sx,(h-2*m)/sy),ox=(w-sx*sc)/2,oy=(h-sy*sc)/2;
 const X=p=>ox+(p[1]-o0)*k*sc,Y=p=>h-oy-(p[0]-a0)*sc;
 const v=P.map((p,i)=>{const j=Math.max(0,i-5),dt=p[3]-P[j][3];return dt>0?(p[2]-P[j][2])/dt:0});
 const vs=v.filter(x=>x>0),lo2=Math.min(...vs,99),hi2=Math.max(...vs,0);
 g.lineCap='round';g.lineJoin='round';g.lineWidth=5;
 for(let i=1;i<P.length;i++){const t=hi2>lo2?Math.min(1,Math.max(0,(v[i]-lo2)/(hi2-lo2))):.5;g.strokeStyle=`hsl(${225+t*135},85%,50%)`;g.beginPath();g.moveTo(X(P[i-1]),Y(P[i-1]));g.lineTo(X(P[i]),Y(P[i]));g.stroke()}
 const dot=(p,c)=>{g.fillStyle=c;g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.arc(X(p),Y(p),7,0,7);g.stroke();g.fill()};
 dot(P[0],'#0C8A4B');if(P.length>1)dot(P[P.length-1],'#10222E');
}

/* Mapa de ruas (Leaflet + OpenStreetMap); sem internet cai para o desenho simples */
const MAPS=new Map();

/* ===== Mapa vetorial da gravação (3D, rotação, bússola, direção) ===== */
const LIVE={lat:null,lon:null,hd:null,sp:0,acc:null},DEV={hd:null,q:0};let GLFAIL=0,glLoading=0;
let glP=null;
function glLoad(){if(window.MAPAGL)return Promise.resolve(window.MAPAGL);if(glP)return glP;
 const gl=d=>import('./'+d+'mapa.js').then(G=>({G,d}));
 glP=gl('vendor/').catch(()=>gl('')).then(({G,d})=>{if(d===''&&!document.querySelector('link[href="mapa.css"]')){const c=document.createElement('link');c.rel='stylesheet';c.href='mapa.css';document.head.appendChild(c)}G.setWorkerUrl(new URL('./'+d+'mapa-worker.js',document.baseURI).href);window.MAPAGL=G;try{recUI()}catch(e){}return G})
  .catch(e=>{console.warn(e);GLFAIL=1;glP=null;try{recUI()}catch(x){}throw e});
 glP.catch(()=>{});return glP}
addEventListener('online',()=>{GLFAIL=0;try{MAPS.forEach(m=>{if(m.gl&&m.styleOk)tileRetry(m,500)})}catch(e){}});
/* blocos do mapa que falharam (internet fraca) não voltam sozinhos: recarrega a fonte depois de alguns segundos */
function tileRetry(m,wait){if(m.rt||!m.map)return;m.rt=setTimeout(()=>{m.rt=0;if(!m.box.isConnected)return;try{const st=m.map.getStyle();for(const id in st.sources){const src=m.map.getSource(id);if(src&&src.setTiles&&Array.isArray(src.tiles)&&src.tiles.length)src.setTiles(src.tiles.slice())}}catch(e){}},wait||6000)}
addEventListener('load',()=>setTimeout(glLoad,S.st==='idle'?3000:0));
const GLSTYLE='https://tiles.openfreemap.org/styles/liberty',GLDARK='https://tiles.openfreemap.org/styles/dark';
/* tema do mapa: automático (escuro das 18h às 6h), claro ou escuro; corridas salvas ficam sempre no claro */
const mapDark=()=>store.get('pista.mapTheme','light')==='dark'; /* claro sempre, a não ser que o usuário escolha Escuro */
const mapStyleFor=box=>box.id==='recMap'||box.id==='map'?(mapDark()?GLDARK:GLSTYLE):GLSTYLE;
function applyMapTheme(){const dk=mapDark();document.body.classList.toggle('mapdark',dk);
 MAPS.forEach((m,box)=>{if(box.id!=='recMap'&&box.id!=='map')return;if(m.gl){const u=mapStyleFor(box);if(m.styleUrl!==u){m.styleUrl=u;m.ready=false;try{m.map.setStyle(u)}catch(e){}}}});
 document.querySelectorAll('#popTheme button').forEach(b=>b.classList.toggle('on',b.dataset.v===(store.get('pista.mapTheme','light')==='dark'?'dark':'light')))}
setInterval(applyMapTheme,10*60000);
(function(){const R=Math.PI/180;
 const h=e=>{let v=null;
  if(typeof e.webkitCompassHeading==='number')v=e.webkitCompassHeading;
  else if(e.absolute&&e.alpha!=null&&e.beta!=null&&e.gamma!=null){const a=e.alpha*R,b=e.beta*R,g=e.gamma*R,cA=Math.cos(a),sA=Math.sin(a),sB=Math.sin(b),cB=Math.cos(b),sG=Math.sin(g),cG=Math.cos(g),rA=-cA*sG-sA*sB*cG,rB=-sA*sG+cA*sB*cG;v=Math.hypot(rA,rB)<.3?(360-e.alpha)%360:Math.atan2(rA,rB)/R;if(v<0)v+=360}
  if(v==null||!Number.isFinite(v))return;
  DEV.hd=DEV.hd==null?v:(DEV.hd+((v-DEV.hd+540)%360-180)*.25+360)%360;
  if(!DEV.q){DEV.q=1;requestAnimationFrame(()=>{DEV.q=0;glPos()})}};
 window.addEventListener('deviceorientationabsolute',h,true);window.addEventListener('deviceorientation',h,true)})();
function glFail(box){GLFAIL=1;const m=MAPS.get(box);if(m&&m.map){try{m.map.remove()}catch(e){}}MAPS.delete(box);box.innerHTML='';if(box.id==='recMap'){box.className='';const r=document.getElementById('rec');if(r)r.classList.add('nogl')}}
function glPosLL(m){if(LIVE.lat!=null)return[LIVE.lon,LIVE.lat];const P=(m&&m.P)||[],l=P[P.length-1];return l?[l[1],l[0]]:null}
function glDot(m){if(!m.me)return;if(m.still){m.meEl.style.display='none';return}const ll=glPosLL(m);if(!ll)return;m.me.setLngLat(ll);m.meEl.style.display='';
 const mv=LIVE.sp>=1&&LIVE.hd!=null,h=mv?LIVE.hd:(DEV.hd!=null?DEV.hd:LIVE.hd);
 if(h==null||!Number.isFinite(h))m.cone.style.display='none';else{m.cone.style.display='';m.cone.style.transform='rotate('+(h-m.map.getBearing())+'deg)'}}
function glPos(){MAPS.forEach(m=>{if(m.gl&&m.me&&!m.still)glDot(m)})}
function glApply(m){let st;try{st=m.map.getStyle()}catch(e){return}if(!st)return;
 st.layers.forEach(l=>{if(/^poi/.test(l.id))m.map.setLayoutProperty(l.id,'visibility',m.pois?'visible':'none');else if(/^building-3d/.test(l.id))m.map.setLayoutProperty(l.id,'visibility',m.b3d?'visible':'none')});
 const n=(m.pois?1:0)+(m.b3d?1:0),bd=document.getElementById('recBadge');if(bd){bd.textContent=n;bd.hidden=!n}}
function glInit(m){const map=m.map;if(m.ready)return;
 if(!map.getSource('rt'))map.addSource('rt',{type:'geojson',data:{type:'FeatureCollection',features:m.feats}});
 const lay={'line-cap':'round','line-join':'round'};
 if(!map.getLayer('rt-casing'))map.addLayer({id:'rt-casing',type:'line',source:'rt',layout:lay,paint:{'line-color':'#ffffff','line-width':10,'line-opacity':.9}});
 if(!map.getLayer('rt-line'))map.addLayer({id:'rt-line',type:'line',source:'rt',layout:lay,paint:{'line-color':['to-color',['get','c']],'line-width':6}});
 m.ready=true;glApply(m);m.dirty=1;glUpdate(m)}
function glUpdate(m){const P=m.P||[],map=m.map,box=m.box;
 if(box.clientWidth!==m.w||box.clientHeight!==m.h){m.w=box.clientWidth;m.h=box.clientHeight;map.resize()}
 if(P.length<m.n&&m.n>1){m.feats=[];m.n=1;if(m.st){m.st.remove();m.st=null}(m.kms||[]).forEach(k=>k.remove());m.kms=[];m.kmN=0;m.kmI=0;if(m.en){m.en.remove();m.en=null}m.follow=true;m.f=0;m.dirty=1;if(m.rec)document.getElementById('recCenter').classList.remove('off')}
 for(let i=m.n;i<P.length;i++){m.feats.push({type:'Feature',properties:{c:paceCol(P[Math.max(0,i-5)],P[i])},geometry:{type:'LineString',coordinates:[[P[i-1][1],P[i-1][0]],[P[i][1],P[i][0]]]}});m.dirty=1}
 m.n=P.length||1;
 if(m.ready&&m.dirty){const sc=map.getSource('rt');if(sc){sc.setData({type:'FeatureCollection',features:m.feats});m.dirty=0}}
 if(P.length&&!m.st){const e=document.createElement('div');e.className='sdot';m.st=new window.MAPAGL.Marker({element:e,anchor:'center'}).setLngLat([P[0][1],P[0][0]]).addTo(map)}
 /* marcador a cada quilômetro (a cada 5 km em corridas longas) */
 if(P.length>1){const tot=Number(P[P.length-1][2])||0,step=(m.still?tot:Math.max(tot,(m.kmN||0)*1000))>25000?5:1;m.kms=m.kms||[];m.kmN=m.kmN||0;m.kmI=m.kmI||1;
  while(tot>=(m.kmN+1)*1000){const k=++m.kmN,d=k*1000;let i=m.kmI;while(i<P.length&&Number(P[i][2])<d)i++;m.kmI=i;if(i>=P.length)break;
   if(k%step)continue;const a=P[i-1],b=P[i],f=(d-a[2])/((b[2]-a[2])||1),ll=[a[1]+(b[1]-a[1])*f,a[0]+(b[0]-a[0])*f],e=document.createElement('div');e.className='kmk';e.textContent=k;
   m.kms.push(new window.MAPAGL.Marker({element:e,anchor:'center'}).setLngLat(ll).addTo(map))}}
 if(m.still&&P.length>1){const l=P[P.length-1];if(!m.en){const e=document.createElement('div');e.className='edot';m.en=new window.MAPAGL.Marker({element:e,anchor:'center'}).setLngLat([l[1],l[0]]).addTo(map)}}
 glDot(m);const ll=glPosLL(m);
 if(m.live&&m.follow!==false&&ll){if(map.getZoom()<16)map.jumpTo({center:ll,zoom:17});else map.easeTo({center:ll,duration:800,essential:true});m.f=1}
 else if(!m.f&&P.length&&box.clientWidth&&box.clientHeight){const b=new window.MAPAGL.LngLatBounds();P.forEach(q=>b.extend([q[1],q[0]]));map.fitBounds(b,{padding:34,maxZoom:17,duration:0});m.f=1}
 else if(!m.f&&ll){map.jumpTo({center:ll,zoom:17});m.f=1}}
function showRouteGL(box,P,live,hint){
 const GL=window.MAPAGL;let m=MAPS.get(box);const rec=box.id==='recMap',still=!rec&&box.id!=='map';
 if(!m){
  const last=P.length?P[P.length-1]:null,c0=LIVE.lat!=null?[LIVE.lon,LIVE.lat]:last?[last[1],last[0]]:[0,0];
  const styleUrl=mapStyleFor(box),map=new GL.Map({container:box,style:styleUrl,center:c0,zoom:(LIVE.lat!=null||last)?17:2,attributionControl:false,maxPitch:rec?70:0,pitchWithRotate:rec,dragRotate:rec,touchPitch:rec,fadeDuration:150});
  if(!rec)try{map.touchZoomRotate.disableRotation()}catch(e){}
  m={gl:true,map,box,n:1,feats:[],follow:true,ready:false,styleOk:false,pois:rec,b3d:false,P:[],live:false,rec,still,styleUrl,args:[P,live,hint]};MAPS.set(box,m);
  if(!rec){box.insertAdjacentHTML('beforeend','<span class="map-credit">© OpenStreetMap · OpenMapTiles</span>'+(still?'<span class="pace-leg"><i></i><small>mais lento</small><small>mais rápido</small></span>':''))}
  if(window.ResizeObserver){m.ro=new ResizeObserver(()=>{if(!box.isConnected){m.ro.disconnect();return}if(box.clientWidth&&box.clientHeight){try{map.resize();if(!m.f)glUpdate(m)}catch(e){}}});m.ro.observe(box)}
  const el=document.createElement('div');el.className='me';el.innerHTML='<i class="cone"></i><b></b>';el.style.display='none';
  m.meEl=el;m.cone=el.firstChild;m.me=new GL.Marker({element:el,anchor:'center'}).setLngLat([0,0]).addTo(map);
  const tryInit=()=>{if(m.ready)return;try{glInit(m)}catch(e){}};
  map.on('styledata',()=>{m.styleOk=true;tryInit()});map.on('load',tryInit);
  map.on('error',ev=>{if(m.styleOk&&ev&&(ev.tile||ev.sourceId))tileRetry(m);if(!m.ready&&!m.styleOk&&!m.fb){m.fb=1;const a=m.args;glFail(box);if(rec){try{recUI()}catch(e){}}else if(box.isConnected)showRoute(box,a[0],a[1],a[2])}});
  map.on('dragstart',()=>{m.follow=false;m.userMoved=1;if(rec)document.getElementById('recCenter').classList.add('off')});
  if(rec){map.on('click',()=>{document.getElementById('recPop').hidden=true});
  const nIc=document.getElementById('recNorthIc'),b3=document.getElementById('rec3d');
  map.on('rotate',()=>{nIc.style.transform='rotate('+(-map.getBearing())+'deg)';glDot(m)});
  map.on('pitchend',()=>{b3.textContent=map.getPitch()>10?'2D':'3D'})}
 }
 m.P=P;m.live=!!live;m.args=[P,live,hint];glUpdate(m)}
function showRoute(box,P,live,hint){
 if(!GLFAIL){const m0=MAPS.get(box);if(!m0||m0.gl){if(window.MAPAGL){try{return showRouteGL(box,P,live,hint)}catch(e){console.warn(e);glFail(box)}}else{glLoad().then(()=>{if(box.isConnected)showRoute(box,P,live,hint)},()=>{if(box.isConnected)showRoute(box,P,live,hint)});return}}}
 if(!window.L){let c=box.querySelector('canvas');if(!c){box.innerHTML='<canvas class="cv"></canvas>';c=box.firstChild}return drawRoute(c,P,hint)}
 let m=MAPS.get(box);
 if(!m){const map=L.map(box,{zoomControl:false,preferCanvas:true}).setView([0,0],2);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);m={map,g:L.layerGroup().addTo(map),n:1,P:[]};MAPS.set(box,m);
  /* Se o mapa nasce com tamanho 0 (tela ou folha ainda sem layout), o enquadramento é refeito quando o tamanho aparecer */
  const refit=()=>{if(!box.isConnected){if(m.ro)m.ro.disconnect();return}if(!box.clientWidth||!box.clientHeight)return;map.invalidateSize();if(!m.f&&!m.live&&m.P.length){map.fitBounds(m.P.map(q=>[q[0],q[1]]),{padding:[24,24],maxZoom:18,animate:false});m.f=1}};
  if(window.ResizeObserver){m.ro=new ResizeObserver(refit);m.ro.observe(box)}[150,500,1200].forEach(t=>setTimeout(refit,t));map.on('dragstart',()=>{m.follow=false;if(box.id==='recMap')$('#recCenter').classList.add('off')});map.attributionControl.setPrefix(false);if(box.id==='recMap'||box.id==='map'){map.attributionControl.setPosition('topright')}}
 const map=m.map;map.invalidateSize();m.P=P;m.live=!!live;
 if(P.length<m.n){m.g.clearLayers();m.n=1;m.s=m.c=null;m.f=0;m.follow=true;if(box.id==='recMap')$('#recCenter').classList.remove('off')}
 if(!P.length)return;
 const col=(a,b)=>{const dt=b[3]-a[3],v=dt>0?(b[2]-a[2])/dt:0,t=v>0?Math.min(1,Math.max(0,(480-1000/v)/270)):0;return`hsl(${225+t*135},85%,50%)`};
 for(let i=m.n;i<P.length;i++)L.polyline([[P[i-1][0],P[i-1][1]],[P[i][0],P[i][1]]],{color:col(P[Math.max(0,i-5)],P[i]),weight:6}).addTo(m.g);
 m.n=P.length;const f=P[0],l=P[P.length-1],mk=(q,c)=>L.circleMarker([q[0],q[1]],{radius:7,color:'#fff',weight:3,fillColor:c,fillOpacity:1}).addTo(m.g);
 if(!m.s)m.s=mk(f,'#0C8A4B');
 if(m.c)m.c.setLatLng([l[0],l[1]]);else m.c=mk(l,'#1E66F5');
 if(live&&m.follow!==false)map.getZoom()<16?map.setView([l[0],l[1]],17):map.panTo([l[0],l[1]]);
 else if(!m.f&&box.clientWidth&&box.clientHeight){map.fitBounds(P.map(q=>[q[0],q[1]]),{padding:[24,24],maxZoom:18,animate:false});m.f=1}
}

/* Batimentos: hrv guarda as leituras durante a corrida (monitor Bluetooth entra numa próxima versão) */
