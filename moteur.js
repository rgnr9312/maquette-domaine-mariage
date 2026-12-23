'use strict';
/* La visite : parcours, films, plan et fenêtre. */
const {PIECES,FILMS,VERBE,VERBE2,FLECHE,REP_CIEL,REP_PLAN,ZOOM}=LIEU, EXT=LIEU.vignettes, ORDRE=Object.keys(PIECES);
const VITESSE=1.25, TETE=LIEU.tete??1.3;           // vitesse des déplacements ; durée du zoom avant la vidéo 2

/* ---------- Outils ---------- */
const $=s=>document.querySelector(s), corps=document.body;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let presse=false;                        // vrai quand un raccourci attend : l'animation en cours se termine aussitôt
const temps=ms=>new Promise(r=>{const t0=performance.now();(function pas(){presse||performance.now()-t0>=ms?r():requestAnimationFrame(pas)})()});
const borne=(v,a,b)=>Math.min(b,Math.max(a,v)), doux=x=>x*x*(3-2*x);
const calme=matchMedia('(prefers-reduced-motion:reduce)').matches;
const doigt=matchMedia('(pointer:coarse)').matches;
document.querySelectorAll('[data-souris]').forEach(e=>e.textContent=doigt?e.dataset.doigt:e.dataset.souris);
function anime(ms,f){return new Promise(fin=>{const t0=performance.now();(function pas(t){const x=presse?1:borne((t-t0)/ms,0,1);f(doux(x));x<1?requestAnimationFrame(pas):fin()})(t0)})}

let vue='route', piece=null, choix=null,   // choix : pièce mise en avant sur le plan
   page=null, avantPlan=null,            // page ouverte (chambres, tarifs, reserver) ; pièce quittée pour le plan
   nuit=false, occupe=false, tour=null, films=0;
function montre(v){vue=v;['route','ciel','plan','fenetre','piece','trajet'].forEach(n=>corps.classList.toggle('v-'+n,n===v));corps.classList.toggle('bouge',v==='trajet');
  for(const e of[$('main'),$('#plaques')])e.inert=v==='fenetre'||!!page;$('#fenetre').inert=!!page;situe();
  $('#bNuit').hidden=v==='route'}

/* Où suis-je : onglet et pièce en évidence dans la barre */
function situe(){const o=page||{route:'accueil',plan:'plan',fenetre:'plan'}[vue]||'visite',l=vue==='piece'?piece:vue==='ciel'?'ciel':vue==='plan'||vue==='fenetre'?choix:null;
  document.querySelectorAll('[data-onglet]').forEach(b=>b.dataset.onglet===o?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(vue==='trajet')return;const P=$('#pieces');P.querySelectorAll('button').forEach(b=>b.dataset.lieu===l?b.setAttribute('aria-current','location'):b.removeAttribute('aria-current'));etapes();
  const b=P.querySelector('[aria-current]');if(b)centre(b,P)}

/* ---------- Le parcours : un seul chemin qui passe par tous les lieux ---------- */
const PARCOURS=LIEU.PARCOURS||[], VUS=new Set();
const lieuActuel=()=>vue==='piece'?piece:vue==='fenetre'?choix:null;
function suivant(n){return PARCOURS.find(x=>!VUS.has(x)&&x!==n)||null}   // le premier lieu pas encore vu : après un détour, on reprend là où l'on en était
function chemin(a,b){const Q=[[a]],vu=new Set([a]);while(Q.length){const c=Q.shift(),n=c[c.length-1];if(n===b)return c;
  for(const k in FILMS){const[x,y]=k.split('>'),v=x===n?y:y===n?x:null;if(v&&!vu.has(v)){vu.add(v);Q.push([...c,v])}}}return null}   // les lieux à traverser, porte après porte
function etapes(){const n=lieuActuel();if(n)VUS.add(n);const s=suivant(n),reste=PARCOURS.filter(x=>!VUS.has(x)).length;
  document.querySelectorAll('#pieces [data-lieu]').forEach(b=>{b.classList.toggle('vu',VUS.has(b.dataset.lieu));b.classList.toggle('ensuite',b.dataset.lieu===s&&VUS.size>0)});
  if(!n||!PARCOURS.length)return;
  const pas=`Étape ${VUS.size} sur ${PARCOURS.length}`,trajetDit=s&&LIEU.parou&&LIEU.parou(n,s,PIECES[s].plan?null:chemin(n,s));
  document.querySelectorAll('.suite').forEach(e=>{e.dataset.act=s?'suite':'reserver';e.querySelector('.pas').textContent=s?pas+(reste>1?`, encore ${reste} lieux à voir`:', encore 1 lieu à voir'):'Vous avez vu les '+PARCOURS.length+' lieux';
    e.querySelector('.ou').textContent=s?PIECES[s].nom:LIEU.fin||'';e.querySelector('.quand').textContent=s?PIECES[s].heure||'':'';e.querySelector('.par').textContent=!s?'La visite est terminée':(e.closest('dialog')?'Appuyez pour continuer':doigt?'Glissez vers le haut':'Molette vers le bas')+(trajetDit?', '+trajetDit[0].toLowerCase()+trajetDit.slice(1):'')})}
function continuer(sens){if(occupe||trajet.actif)return;const n=lieuActuel();if(!n)return;
  if(sens>0){const s=suivant(n);if(!s)return;return PIECES[s].plan||vue==='fenetre'?saute(s):va(null,s)}
  const p=PARCOURS[PARCOURS.indexOf(n)-1];return p?va(null,p):part(2,true)}

/* ---------- Les pièces en panorama (WebGL) ---------- */
const toile=$('#pano'), gl=toile.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:true});
const SPAN=150*Math.PI/180, AR=1312/3061, T0=.95;
let U={};
if(gl){
  const prog=gl.createProgram();
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));gl.attachShader(prog,o)};
  sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}');
  sh(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 v;uniform sampler2D aJ,aN,bJ,bN;uniform float nuit,mixe,asp;uniform vec3 A,B;
  vec3 lire(sampler2D j,sampler2D n,vec3 c){float qx=v.x*c.z,qy=v.y*c.z/asp+c.y;float a=c.x+atan(qx),h=qy/sqrt(1.+qx*qx);
    vec2 uv=vec2(.5+a/${SPAN.toFixed(6)},.5-h/${(SPAN*AR).toFixed(6)});vec3 r=nuit<1.?texture2D(j,uv).rgb:vec3(0.);return nuit>0.?mix(r,texture2D(n,uv).rgb,nuit):r;}
  void main(){vec3 c=lire(aJ,aN,A);if(mixe>0.)c=mix(c,lire(bJ,bN,B),mixe);gl_FragColor=vec4(c,1.);}`);
  gl.linkProgram(prog);gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.bindAttribLocation(prog,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(prog,'p'),2,gl.FLOAT,false,0,0);
  ['aJ','aN','bJ','bN','nuit','mixe','asp','A','B'].forEach(n=>U[n]=gl.getUniformLocation(prog,n));
  ['aJ','aN','bJ','bN'].forEach((n,i)=>gl.uniform1i(U[n],i));
}
const textures={}, attente={};
window.PANO=(n,d)=>{attente[n]&&attente[n](d)};
function charge(n){           // une pièce, de jour ou de nuit
  if(textures[n])return textures[n];
  return textures[n]=new Promise((ok,non)=>{
    attente[n]=async d=>{delete attente[n];try{const i=new Image();i.src=d;await i.decode();const t=gl.createTexture();
      gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);
      for(const[k,v]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
      t.nom=n;ok(t)}catch(e){delete textures[n];non(e)}};
    const s=document.createElement('script');s.src='pano/'+n+'.js';s.onload=()=>s.remove();s.onerror=()=>{delete textures[n];non(Error('Image absente : '+n))};document.head.append(s)})}
function libere(garde){for(const n in textures)if(!garde.has(n.split('_')[0]))textures[n].then(t=>{if(![ici.J,ici.N,la.J,la.N].includes(t)){gl.deleteTexture(t);delete textures[n]}}).catch(()=>{})}
const ici={J:null,N:null,x:0,y:0,z:1}, la={J:null,N:null,x:0,y:0,z:1};   // x lacet, y tangage, z resserrement
let mixe=0, partNuit=0, sale=true;
async function pose(o,nom){const m=nuit?'nuit':'jour',t=await charge(nom+'_'+m);o.J=o.N=t;o.nom=nom;o.x=o.y=0;o.z=1;sale=true}
function limites(){const asp=toile.clientWidth/toile.clientHeight||1,t=T0*Math.min(1,asp/1.7778),s=vue==='fenetre'?t*ici.z:t;
  const x=Math.max(0,SPAN/2-Math.atan(s)-.004), y=Math.max(0,SPAN*AR/2-s/asp-.004);return{asp,t,x,y}}
function dessine(){if(!gl||!ici.J)return;const r=Math.min(devicePixelRatio||1,2),w=Math.round(toile.clientWidth*r),h=Math.round(toile.clientHeight*r);if(!w||!h)return;
  if(toile.width!==w||toile.height!==h){toile.width=w;toile.height=h;sale=true}
  if(!sale)return;sale=false;const L=limites();gl.viewport(0,0,w,h);
  [ici.J,ici.N,la.J||ici.J,la.N||ici.N].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)});
  gl.uniform1f(U.asp,L.asp);gl.uniform1f(U.nuit,partNuit);gl.uniform1f(U.mixe,mixe);
  gl.uniform3f(U.A,ici.x,ici.y,L.t*ici.z);gl.uniform3f(U.B,la.x,la.y,L.t*la.z);gl.drawArrays(gl.TRIANGLES,0,3)}

/* ---------- Les vidéos ---------- */
const VID={};
function video(n,sens){const k=n+sens;if(VID[k])return VID[k];const v=document.createElement('video');
  v.muted=true;v.playsInline=true;v.preload='auto';v.disablePictureInPicture=true;v.src=`video/${n}_${sens}.mp4`;v.addEventListener('error',()=>v.rate=true);$('#films').append(v);return VID[k]=v}
function oublie(garde){for(const k in VID)if(!garde.has(k)){VID[k].pause();VID[k].removeAttribute('src');VID[k].load();VID[k].remove();delete VID[k]}}
const trame=v=>new Promise(r=>v.requestVideoFrameCallback?v.requestVideoFrameCallback(()=>r()):requestAnimationFrame(()=>requestAnimationFrame(r)));
const cale=v=>new Promise(r=>{const f=()=>{v.removeEventListener('seeked',f);r()};v.addEventListener('seeked',f)});
const delai=(p,ms)=>Promise.race([p.then(()=>true,()=>false),pause(ms).then(()=>false)]);
function voit(v){v.style.transition='none';v.style.opacity=1;v.style.visibility='visible'}
function cache(v){v.style.visibility='hidden';v.pause()}
async function efface(v){v.style.transition='opacity .3s';v.style.opacity=0;await pause(320);cache(v)}
let prevu=0;
function prepare(){clearTimeout(prevu);prevu=setTimeout(()=>{        // une fois la caméra immobile
  if(occupe||trajet.actif)return;const g=new Set(),p=new Set();
  if(vue==='route')['1f','1r'].forEach(k=>g.add(k));
  if(vue==='ciel'||vue==='plan'){['1f','1r','2f','2r'].forEach(k=>g.add(k));p.add(vue==='plan'&&choix||'lobby')}
  if(vue==='fenetre')p.add(choix);
  if(vue==='piece'){p.add(piece);for(const d of Object.values(PIECES[piece].vers)){if(d==='dehors'){g.add('2r');g.add('2f');continue}p.add(d);const f=film(piece,d);if(f)g.add(f)}
    const s=suivant(piece),c=s&&!PIECES[s].plan&&chemin(piece,s);if(s)p.add(s);if(c)c.slice(1).forEach((x,i)=>g.add(film(c[i],x)))}
  if(vue!=='fenetre')oublie(g);if(!nuit&&!calme)g.forEach(k=>video(k[0],k[1]));
  if(vue!=='route'){p.forEach(n=>charge(n+(nuit?'_nuit':'_jour')).catch(()=>{}));libere(p)}
},450)}
const film=(a,b)=>FILMS[a+'>'+b]?FILMS[a+'>'+b]+'f':FILMS[b+'>'+a]?FILMS[b+'>'+a]+'r':null;

/* ---------- La molette : route, ciel, lobby ---------- */
const trajet={actif:false,seg:0,pos:0,but:0,vit:0,L:0,tete:0,filme:false,v:null,sens:'',attend:false,dernier:0,auto:false,sensM:1};
function zoom(x){const k=Math.exp(Math.log(ZOOM.k)*doux(x)),f=ZOOM.k===1?0:(1-1/k)/(1-1/ZOOM.k);   // le centre du zoom reste stable
  $('#ciel').style.transform=x<=0?'none':`scale(${k}) translate(${-ZOOM.x*f*100}%,${-ZOOM.y*f*100}%)`}
function zoomPos(){return trajet.seg===2?borne(trajet.pos/(TETE||1),0,1):0}
async function part(seg,fin,but){            // fin : on commence par la fin du tronçon
  if(trajet.actif)return;const t=trajet;clearTimeout(prevu);decale(0);t.id=(t.id||0)+1;
  t.actif=true;t.seg=seg;t.tete=seg===2?TETE:0;t.v=null;t.sens='';t.attend=false;t.vit=0;t.auto=false;t.dernier=performance.now();
  t.filme=!nuit&&!calme&&!video(seg,'f').rate;t.D=2.2;
  if(t.filme){const f=video(seg,'f');if(!f.duration)await delai(new Promise(r=>f.addEventListener('loadedmetadata',r,{once:true})),4000);
    if(f.duration)t.D=f.duration;else t.filme=false}
  t.L=t.tete+t.D;t.pos=fin?t.L:0;t.but=but===undefined?borne(t.pos+(fin?-1:1)*.9,0,t.L):but*t.L;t.auto=but!==undefined;t.sensM=fin?-1:1;
  if(seg===2&&!ici.nom||ici.nom!=='lobby'&&seg===2)await pose(ici,'lobby').catch(()=>{});
  montre('trajet');t.pret=true}
async function bascule(sens){const t=trajet,id=t.id,v=video(t.seg,sens),avant=t.v;t.attend=true;if(avant)avant.pause();
  const c=borne(sens==='f'?t.pos-t.tete:t.D-(t.pos-t.tete),0,Math.max(0,t.D-.02));
  const ok=await delai((async()=>{if(v.readyState<1)await new Promise(r=>v.addEventListener('loadedmetadata',r,{once:true}));
    if(Math.abs(v.currentTime-c)>.02||v.ended){const p=cale(v);v.currentTime=c;await p}
    v.playbackRate=1;const p=trame(v);await v.play();await p})(),4000);
  if(!t.actif||t.id!==id){cache(v);return}   // un raccourci a coupé la vidéo entre-temps
  if(!ok){t.filme=false;if(avant)cache(avant);cache(v);t.v=null;t.attend=false;return}
  voit(v);if(avant&&avant!==v)cache(avant);
  if(t.seg===2)toile.style.opacity=0;$('#route').style.opacity=t.seg===1?1:0;
  t.v=v;t.sens=sens;t.attend=false;films++;journal('film '+t.seg+sens)}
function avance(dt,maintenant){const t=trajet;if(!t.actif||!t.pret)return;
  if(presse){t.attend=false;return void arrive(t.sensM>0)}
  if(!t.auto&&maintenant-t.dernier>2500&&t.but>0&&t.but<t.L){t.but=t.sensM>0?t.L:0;t.auto=true}
  if(t.attend)return;
  const vmax=t.auto?VITESSE:2.6;let veut=borne((t.but-t.pos)*2.2,-vmax,vmax);
  if((t.but===t.L||t.but===0)&&Math.abs(veut)<.5)veut=Math.sign(t.but-t.pos)*.5;   // ne traîne pas à l'arrivée
  t.vit+=(veut-t.vit)*Math.min(1,dt*6);
  const dansFilm=t.filme&&(t.pos>t.tete||t.pos===t.tete&&t.vit>0);
  if(dansFilm){const s=t.vit>=0?'f':'r';
    if(t.sens!==s){if(Math.abs(t.vit)>.08||Math.abs(t.but-t.pos)>.05)return void bascule(s);}
    const v=t.v;if(v){const c=v.currentTime;t.pos=t.tete+(t.sens==='f'?c:t.D-c);
      if(Math.abs(t.vit)<.07)v.pause();else{v.playbackRate=borne(Math.abs(t.vit),.1,4);if(v.paused&&!v.ended)v.play().catch(()=>{})}
      if(v.ended||c>=t.D-.03)t.pos=t.sens==='f'?t.L:t.tete;
      if(t.sens==='r'&&t.tete&&t.pos<=t.tete&&t.seg===2){zoom(1);cache(v);t.v=null;t.sens='';t.pos=t.tete-.001}}
  }else{t.pos=borne(t.pos+t.vit*dt,0,t.L);if(t.filme&&t.vit>0&&t.pos>=t.tete&&t.tete)t.pos=t.tete}
  zoom(zoomPos());
  if(!t.filme){const x=borne((t.pos-t.tete)/t.D,0,1);
    if(t.seg===1)$('#route').style.opacity=1-doux(x);else{toile.style.opacity=doux(borne(x*1.5,0,1));ici.z=1.18-.18*doux(x);sale=true}}
  if(t.pos>=t.L-.012&&t.but===t.L)arrive(true);else if(t.pos<=.012&&t.but===0)arrive(false)}
async function arrive(fin){const t=trajet,v=t.v;t.actif=t.pret=false;t.vit=0;verrou=performance.now();
  if(t.seg===1){$('#route').style.opacity=fin?0:1;zoom(0)}
  if(t.seg===2){toile.style.opacity=fin?1:0;zoom(fin?1:0);if(fin){ici.x=ici.y=0;ici.z=1;sale=true;dessine()}}
  if(v){v.pause();await efface(v)}
  if(t.seg===1)montre(fin?'ciel':'route');else if(fin)entre('lobby');else{piece=null;montre('ciel')}
  journal('arrive '+vue);prepare()}
let verrou=0, dernierCran=0;
function molette(d){const m=performance.now(),calmeDepuis=m-dernierCran;dernierCran=m;
  if(page)return;
  if(vue==='fenetre')return void approche(Math.exp(d*.0009));
  if(trajet.actif){const t=trajet;t.dernier=m;const s=Math.sign(d);
    if(s!==t.sensM){t.but=t.pos;t.sensM=s}t.auto=false;t.but=borne(borne(t.but+d/100*.85,t.pos-3,t.pos+3),0,t.L);return}
  // haltes : on ignore l'élan restant de la molette
  if(verrou){if(m-verrou<700||calmeDepuis<220&&m-verrou<2600)return;verrou=0}
  if(occupe||Math.abs(d)<4)return;
  if(vue==='route'&&d>0)part(1,false);
  else if(vue==='ciel')d>0?part(2,false):part(1,true);
  else if(vue==='piece')continuer(d)
  else if(vue==='plan'&&d<0)fermePlan(avantPlan)}

/* ---------- Dans la demeure ---------- */
function entre(n){piece=n;$('#piece h2').textContent=PIECES[n].nom;$('#piece p').textContent=PIECES[n].texte;const r=LIEU.reserve[n];$('#bPiece').hidden=!r;$('#bPiece').textContent=r||'';$('#bPiece').dataset.chambre=n;
  const c=$('#cartes');c.textContent='';
  for(const[d,b]of Object.entries(PIECES[n].vers)){const e=document.createElement('button');e.className='carte c-'+d;e.dataset.vue=b;
    const nom=b==='dehors'?LIEU.retourCiel:PIECES[b].nom;
    e.innerHTML=LIEU.carte({dir:d,verbe:VERBE2[n+'>'+b]||VERBE[d],heure:b==='dehors'?'':PIECES[b].heure,nom,image:vignette(b),fleche:FLECHE[d]});e.onclick=()=>va(d);c.append(e)}
  montre('piece');suitSouris=false;sale=true;journal('piece '+n)}
async function va(dir,vers){if(occupe||trajet.actif||vue!=='piece')return;const b=vers||PIECES[piece].vers[dir];if(!b)return;
  occupe=true;const c=dir&&document.querySelector('.carte.c-'+dir);if(c&&!calme){c.classList.add('choisie');await temps(LIEU.ouverture)}
  if(b==='dehors'){occupe=false;return void part(2,true,0)}
  try{await deplace(b,dir)}finally{occupe=false;verrou=performance.now();prepare()}}
async function deplace(b,dir){const a=piece;clearTimeout(prevu);montre('trajet');
  const route=!nuit&&!calme&&chemin(a,b),x0=ici.x,y0=ici.y;cible.x=cible.y=0;
  const tex=charge(b+(nuit?'_nuit':'_jour'));tex.catch(()=>{});
  if(route){const L=route.slice(1).map((x,i)=>film(route[i],x)),V=L.length>1?LIEU.vitesseLongue||VITESSE:VITESSE;let avant=null,faits=0;
    $('#enroute').textContent=L.length>1&&LIEU.enroute?LIEU.enroute(b,route.slice(1,-1)):'';
    if(Math.abs(x0)+Math.abs(y0)>.01)await anime(260+900*Math.abs(x0),k=>{ici.x=x0*(1-k);ici.y=y0*(1-k);sale=true});
    for(let i=0;i<L.length;i++){const f=L[i],v=video(f[0],f[1]);if(v.rate||presse&&i)break;
      const ok=await delai((async()=>{if(v.readyState<1)await new Promise(r=>v.addEventListener('loadedmetadata',r,{once:true}));if(v.currentTime>.01){const p=cale(v);v.currentTime=0;await p}v.playbackRate=V;const p=trame(v);await v.play();await p})(),4000);
      if(!ok){cache(v);break}
      voit(v);if(avant)cache(avant);avant=v;films++;faits++;journal('film '+f);       // la vidéo suivante prend la place de la précédente sur la même image
      const n=L[i+1];if(n)video(n[0],n[1]);
      const fini=new Promise(r=>v.addEventListener('ended',r,{once:true}));
      if(i===L.length-1)var pret=pose(ici,b);
      await Promise.race([fini,temps((v.duration||6)/V*1000+4000)])}
    $('#enroute').textContent='';
    if(avant){await(pret||pose(ici,b));dessine();await efface(avant);entre(b);return}}
  // sans vidéo : on tourne la tête, on avance, on fond
  const L=limites(),cote=dir==='gauche'?-1:dir==='droite'?1:0,arr=dir==='bas';await tex;corps.classList.add('fondu');await pose(la,b);la.z=arr?.94:1.1;const x1=ici.x,y1=ici.y;
  await anime(calme?1:620,k=>{ici.x=x1+(cote*L.x*.92-x1)*k;ici.y=y1*(1-k);ici.z=1-(arr?-0:.12)*k;sale=true});
  await anime(700,k=>{mixe=k;ici.z=(arr?1:.88)-(arr?0:.08)*k;la.z=(arr?.94:1.1)+(arr?.06:-.1)*k;borneZ(la);sale=true});
  Object.assign(ici,la,{z:1,x:0,y:0});mixe=0;la.J=la.N=null;sale=true;corps.classList.remove('fondu');entre(b);journal('fondu '+a+'>'+b)}
function borneZ(o){const L=limites();if(L.x<.02&&o.z>1)o.z=1}

/* ---------- Le plan et sa fenêtre : séparés du parcours à la molette ---------- */
const vignette=n=>`img/v_${n}_${nuit?'nuit':'jour'}.${EXT}`, fen=$('#fenetre'), vitrine=$('#vitrine');
const centre=(b,l)=>l.scrollTo({left:b.offsetLeft-l.clientWidth/2+b.offsetWidth/2,behavior:'smooth'});
function choisit(n){choix=n;document.querySelectorAll('[data-piece]').forEach(b=>{b.classList.toggle('choisi',b.dataset.piece===n);if(fen.contains(b))b.setAttribute('aria-pressed',b.dataset.piece===n)});situe()}
async function ouvrePlan(n){if(occupe||trajet.actif||vue==='plan')return;
  occupe=true;const v0=vue;clearTimeout(prevu);avantPlan=v0==='piece'?piece:null;choisit(n||avantPlan);montre('trajet');
  if(v0==='route')await anime(450,k=>$('#route').style.opacity=1-k);
  const x0=dx,x1=choix?(50-REP_PLAN[choix][0])/100*$('#cadre').offsetWidth:0;   // écran étroit : la pièce choisie vient au centre
  if(v0==='piece'){zoom(1);decale(x1);await anime(500,k=>toile.style.opacity=1-k)}else await anime(ZOOM.k===1?300:1100,k=>{zoomLin(k);decale(x0+(x1-x0)*k)});
  piece=null;zoom(1);corps.classList.add('plan');await temps(380);corps.classList.add('leve');await temps(1150);montre('plan');occupe=false;verrou=performance.now();journal('plan');prepare()}
function legende(n){fen.querySelector('h2').textContent=PIECES[n].nom;fen.querySelector('p').textContent=PIECES[n].texte;fen.querySelectorAll('[data-piece] img').forEach(i=>i.src=vignette(i.parentNode.dataset.piece));
  centre(fen.querySelector('.choisi'),$('#vignettes'))}
async function ouvreFenetre(n){if(occupe||trajet.actif||vue!=='plan')return;occupe=true;clearTimeout(prevu);choisit(n);
  try{await pose(ici,n);glisse.vx=glisse.vy=0;
    const m=document.querySelector('.r-plan[data-piece='+n+']').getBoundingClientRect(),o=$('#ouvert').style;o.transformOrigin=REP_PLAN[n][0]+'% '+REP_PLAN[n][1]+'%';
    vitrine.prepend(toile);toile.style.opacity=1;fen.classList.remove('touche');fen.show();legende(n);montre('fenetre');
    const f=vitrine.getBoundingClientRect();vitrine.style.transformOrigin=(m.x+22-f.x)+'px '+(m.y+22-f.y)+'px';sale=true;dessine();void fen.offsetWidth;fen.classList.add('ouverte');
    await temps(calme?0:900);journal('fenetre '+n)}
  finally{occupe=false;prepare()}}
async function fermeFenetre(){if(occupe||vue!=='fenetre')return;occupe=true;clearTimeout(prevu);if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
  fen.classList.remove('ouverte','large');montre('plan');await temps(calme?0:480);fen.close();toile.style.opacity=0;$('#scene').insertBefore(toile,$('#films'));
  ici.x=ici.y=0;ici.z=1;sale=true;occupe=false;verrou=performance.now();journal('plan');prepare()}
async function change(n){if(occupe||n===choix)return;occupe=true;clearTimeout(prevu);
  try{await pose(la,n);choisit(n);legende(n);glisse.vx=glisse.vy=0;await anime(calme?1:450,k=>{mixe=k;sale=true});Object.assign(ici,la);mixe=0;la.J=la.N=null;sale=true;journal('fenetre '+n)}finally{occupe=false;prepare()}}
function pleinEcran(){if(document.fullscreenElement)return document.exitFullscreen();if(fen.classList.contains('large'))return fen.classList.remove('large');
  const large=()=>fen.classList.add('large');vitrine.requestFullscreen?vitrine.requestFullscreen().catch(large):large()}
const glisse={vx:0,vy:0,doigts:new Map(),ecart:0};
function tourne(x,y){const L=limites();ici.x=borne(ici.x+x,-L.x,L.x);ici.y=borne(ici.y+y,-L.y,L.y);sale=true}
function approche(k){if(occupe)return;ici.z=borne(ici.z*k,.4,1);tourne(0,0)}
toile.addEventListener('pointerdown',e=>{if(vue!=='fenetre')return;toile.setPointerCapture(e.pointerId);glisse.doigts.set(e.pointerId,[e.clientX,e.clientY]);glisse.vx=glisse.vy=glisse.ecart=0;fen.classList.add('touche')});
toile.addEventListener('pointermove',e=>{const D=glisse.doigts,o=D.get(e.pointerId);if(!o)return;D.set(e.pointerId,[e.clientX,e.clientY]);if(occupe)return;
  if(D.size===2){const[a,b]=[...D.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(glisse.ecart)approche(glisse.ecart/d);glisse.ecart=d;return}
  const k=2*limites().t*ici.z/toile.clientWidth;glisse.vx=-(e.clientX-o[0])*k;glisse.vy=(e.clientY-o[1])*k;tourne(glisse.vx,glisse.vy)});
for(const t of['pointerup','pointercancel'])toile.addEventListener(t,e=>{glisse.doigts.delete(e.pointerId);glisse.ecart=0});
fen.addEventListener('click',e=>{if(e.target===fen)fermeFenetre()});      // à côté de la fenêtre
function zoomLin(k){let a=0,b=1;for(let i=0;i<14;i++){const m=(a+b)/2;doux(m)<k?a=m:b=m}zoom(a)}
async function fermePlan(vers){if(occupe)return;occupe=true;clearTimeout(prevu);montre('trajet');       // vers : pièce à retrouver, sinon la vue du ciel
  if(vers){try{await pose(ici,vers);dessine();await anime(500,k=>{toile.style.opacity=k;sale=true});corps.classList.remove('leve','plan');decale(0);choisit(null);entre(vers)}
    catch(e){montre('plan')}finally{occupe=false;verrou=performance.now();prepare()}return}
  corps.classList.remove('leve');await temps(1300);corps.classList.remove('plan');await temps(360);
  await anime(ZOOM.k===1?1:1000,k=>zoomLin(1-k));zoom(0);piece=null;choisit(null);montre('ciel');occupe=false;verrou=performance.now();prepare()}
async function auCiel(){if(occupe||trajet.actif||vue==='ciel')return;if(vue==='fenetre')await fermeFenetre();if(vue==='plan')return fermePlan();if(vue==='route')return part(1,false,1);
  occupe=true;montre('trajet');zoom(0);await anime(700,k=>toile.style.opacity=1-k);piece=null;montre('ciel');occupe=false;verrou=performance.now();prepare()}

/* ---------- Les raccourcis de la barre : jamais bloqués, même pendant une vidéo ---------- */
let voulu=0;
async function aller(f){const j=++voulu;while(occupe||trajet.actif||vue==='trajet'){if(j!==voulu)return;presse=true;await new Promise(requestAnimationFrame)}
  if(j!==voulu)return;presse=false;return f()}
async function auDebut(){if(vue==='route')return;if(vue==='fenetre')await fermeFenetre();occupe=true;clearTimeout(prevu);const v0=vue,r=$('#route').style;montre('trajet');decale(0);
  if(v0==='piece'){r.opacity=1;zoom(0);await anime(600,k=>toile.style.opacity=1-k)}else await anime(600,k=>r.opacity=k);
  corps.classList.remove('leve','plan');zoom(0);piece=null;choisit(null);montre('route');occupe=false;verrou=performance.now();journal('accueil');prepare()}
async function auPlan(){if(vue==='fenetre')return fermeFenetre();return ouvrePlan()}
async function aLaVisite(){if(vue==='fenetre')await fermeFenetre();if(vue==='plan')return fermePlan(avantPlan);if(vue==='route')return part(1,false,1)}
async function saute(n){if(PIECES[n].plan&&vue!=='plan'&&vue!=='fenetre')await ouvrePlan(n);if(vue==='plan')return ouvreFenetre(n);if(vue==='fenetre')return change(n);if(vue==='piece'&&piece===n)return;
  occupe=true;clearTimeout(prevu);const v0=vue;cible.x=cible.y=0;montre('trajet');
  try{if(v0==='piece'){await pose(la,n);await anime(calme?1:450,k=>{mixe=k;sale=true});Object.assign(ici,la,{z:1,x:0,y:0});mixe=0;la.J=la.N=null;sale=true}
    else{await pose(ici,n);dessine();decale(0);await anime(calme?1:500,k=>{toile.style.opacity=k;sale=true});$('#route').style.opacity=0;zoom(1)}
    entre(n);journal('raccourci '+n)}
  catch(e){montre(v0)}finally{occupe=false;verrou=performance.now();prepare()}}
function ouvrePage(n,b){page=n;$('#contenu').textContent='';$('#tPage').textContent=PAGES[n].titre;PAGES[n].remplit($('#contenu'),b&&b.dataset.chambre);$('#page').hidden=false;$('#page').scrollTop=0;corps.classList.add('a-page');montre(vue);$('#tPage').focus({preventScroll:true});journal('page '+n)}
function fermePage(){if(!page)return;page=null;$('#page').hidden=true;corps.classList.remove('a-page');montre(vue);verrou=performance.now();const b=$('#bVisite');b.focus({preventScroll:true});b.blur()}
async function jourNuit(){if(occupe||trajet.actif)return;const n=!nuit;
  if(vue==='piece'||vue==='fenetre'){occupe=true;try{const t=await charge((vue==='piece'?piece:choix)+(n?'_nuit':'_jour'));ici[n?'N':'J']=t;partNuit=n?0:1;corps.classList.toggle('est-nuit',n);await anime(900,k=>{partNuit=n?k:1-k;sale=true});ici.J=ici.N=t;partNuit=0;sale=true}finally{occupe=false}}
  else{corps.classList.toggle('est-nuit',n);ici.nom=null}
  nuit=n;document.querySelectorAll('[data-act=nuit]').forEach(b=>{b.querySelector('.long').textContent=(n?LIEU.jour:LIEU.nuit)[0];b.querySelector('.court').textContent=(n?LIEU.jour:LIEU.nuit)[1]});if(vue==='fenetre')legende(choix);
  document.querySelectorAll('.carte').forEach(c=>c.querySelector('img').src=vignette(c.dataset.vue));
  journal(n?'nuit':'jour');prepare()}

/* ---------- Souris, doigt, clavier ---------- */
const cible={x:0,y:0};let suitSouris=false, dx=0;
function decale(x){const l=Math.max(0,($('#cadre').offsetWidth-innerWidth)/2);dx=borne(x,-l,l);document.documentElement.style.setProperty('--dx',dx+'px')}
addEventListener('pointermove',e=>{if(e.pointerType==='touch'||vue!=='piece')return;const L=limites();cible.x=(e.clientX/innerWidth*2-1)*L.x;cible.y=-(e.clientY/innerHeight*2-1)*L.y;suitSouris=true});
addEventListener('wheel',e=>{const T=e.target.closest?e.target:document.body;if(T.closest("#page"))return;const P=T.closest("#pieces");e.preventDefault();if(P&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){P.scrollLeft+=e.deltaX;return}molette(e.deltaMode===1?e.deltaY*33:e.deltaMode===2?e.deltaY*500:e.deltaY)},{passive:false});
let doigt0=null;
addEventListener('touchstart',e=>{if(e.target.closest('dialog,header,#page'))return;const t=e.touches[0];doigt0={x:t.clientX,y:t.clientY,px:t.clientX,py:t.clientY,axe:'',cx:cible.x,dx,fait:false}},{passive:true});
addEventListener('touchmove',e=>{const o=doigt0;if(!o)return;if(e.cancelable)e.preventDefault();const t=e.touches[0],mx=t.clientX-o.x,my=t.clientY-o.y;
  if(!o.axe&&Math.hypot(mx,my)>9)o.axe=Math.abs(mx)>Math.abs(my)?'x':'y';
  if(o.axe==='x'){if(vue==='piece'){const L=limites();cible.x=borne(o.cx-mx/innerWidth*2*L.t,-L.x,L.x);suitSouris=true}else if(vue==='ciel'||vue==='plan')decale(o.dx+mx)}
  if(o.axe==='y'){if(vue==='piece'){if(!o.fait&&Math.abs(my)>70){o.fait=true;verrou=0;molette(my>0?-100:100)}}else{const d=(o.py-t.clientY)*2.4;if(Math.abs(d)>=4||trajet.actif){molette(d);o.py=t.clientY}}}
  },{passive:false});
addEventListener('touchend',()=>doigt0=null);
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(page){if(e.key==='Escape')fermePage();return}
  if(e.key==='Escape'&&vue==='fenetre')return void fermeFenetre();const d={ArrowLeft:'gauche',ArrowRight:'droite',ArrowUp:'haut',ArrowDown:'bas'}[e.key];
  if(vue==='fenetre'){if(d&&!occupe){e.preventDefault();fen.classList.add('touche');glisse.vx=d==='gauche'?-.03:d==='droite'?.03:0;glisse.vy=d==='haut'?.02:d==='bas'?-.02:0}return}
  if(e.key==='Escape'&&vue==='plan')return void fermePlan(avantPlan);if(vue==='piece'&&(e.key==='PageDown'||e.key==='PageUp')){e.preventDefault();return void continuer(e.key==='PageDown'?1:-1)}if(!d)return;e.preventDefault();if(e.repeat)return;
  if(vue==='piece')va(d);else if(d==='bas'||d==='haut'){if(trajet.actif){trajet.but=d==='bas'?trajet.L:0;trajet.sensM=d==='bas'?1:-1;trajet.auto=true}
    else if(vue==='route'&&d==='bas')part(1,false,1);else if(vue==='ciel')d==='bas'?part(2,false,1):part(1,true,0)}});
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a)return;const n=a.dataset.act;
  if(PAGES[n])return page===n&&!a.dataset.chambre?undefined:ouvrePage(n,a);
  const f={accueil:auDebut,visite:aLaVisite,plan:auPlan,ciel:auCiel,piece:()=>saute(a.dataset.lieu),nuit:jourNuit,suite:()=>continuer(1)}[n];
  if(f){if(n!=='nuit')fermePage();return void aller(f)}
  ({ferme:fermeFenetre,plein:pleinEcran,fermePage})[n]()});
$('#scene').addEventListener('click',()=>{if(page)fermePage()});
addEventListener('resize',()=>{sale=true;decale(dx)});
toile.addEventListener('webglcontextlost',()=>location.reload());

ORDRE.forEach((n,i)=>{const bouton=(parent,html,action,classe='')=>{const b=document.createElement('button');b.className=classe;b.dataset.piece=n;b.innerHTML=html;b.onclick=action;parent.append(b);return b};
  for(const[P,c,va]of[[REP_CIEL,'r-ciel',ouvrePlan],[REP_PLAN,'r-plan',ouvreFenetre]]){const nom=P[n][2]||PIECES[n].nom,b=bouton($('#reperes'),`<b>${i+1}</b><span>${nom}</span>`,()=>va(n),'repere '+c);
    b.style.left=va===ouvrePlan?`clamp(calc(50% - 50vw + 24px - var(--dx,0px)),${P[n][0]}%,calc(50% + 50vw - 24px - var(--dx,0px)))`:P[n][0]+'%';   // vue du ciel, écran étroit : un numéro ne sort jamais du bord
    b.style.top=P[n][1]+'%';b.setAttribute('aria-label',nom);
    if(va===ouvreFenetre)b.onpointerenter=()=>{if(vue==='plan'&&!occupe)charge(n+(nuit?'_nuit':'_jour')).catch(()=>{})}}   // prête dès le survol
  const l=document.createElement('button');l.dataset.act='piece';l.dataset.lieu=n;l.innerHTML=LIEU.onglet?LIEU.onglet(PIECES[n]):PIECES[n].nom;$('#pieces').append(l);
  bouton($('#vignettes'),'<img alt="" draggable="false">',()=>change(n)).setAttribute('aria-label',PIECES[n].nom)});

/* ---------- Boucle ---------- */
const JOURNAL=[];function journal(m){JOURNAL.push(m)}
let t1=performance.now();
(function boucle(t){const dt=Math.min(.05,(t-t1)/1000);t1=t;avance(dt,performance.now());
  if(vue==='piece'&&!occupe){const k=1-Math.exp(-dt*(doigt0?14:3.2)),ax=cible.x-ici.x,ay=cible.y-ici.y;if(suitSouris&&Math.abs(ax)+Math.abs(ay)>.0004){ici.x+=ax*k;ici.y+=ay*k;sale=true}}
  if(vue==='fenetre'&&!glisse.doigts.size&&!occupe&&Math.abs(glisse.vx)+Math.abs(glisse.vy)>1e-4){const k=Math.pow(.93,dt*60);tourne(glisse.vx*dt*60,glisse.vy*dt*60);glisse.vx*=k;glisse.vy*=k}
  dessine();requestAnimationFrame(boucle)})(t1);
window.visite={get etat(){return{vue,page,piece,choix,z:ici.z,nuit,occupe,pos:trajet.pos,L:trajet.L,seg:trajet.seg,actif:trajet.actif,sens:trajet.sens,films,x:ici.x}},journal:JOURNAL,pose:async n=>{await pose(ici,n);toile.style.opacity=1;dessine()}};
montre('route');
Promise.all([...document.querySelectorAll('#route,#cielJour')].map(i=>i.decode().catch(()=>{}))).then(()=>{corps.classList.remove('chargement');prepare()});
if(!gl){$('#attente').textContent='Ce navigateur ne peut pas afficher les pièces. Ouvrez la page dans Chrome.';corps.classList.add('chargement')}
