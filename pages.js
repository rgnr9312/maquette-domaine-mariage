'use strict';
/* Les pages du site : formules et demande de date. Démonstration : rien n'est envoyé. */
const {FORMULES,OPTIONS,COMPRIS,MAXI}=LIEU, euros=n=>n.toLocaleString('fr-FR')+' €';
const SAISONS=['Novembre à mars','Avril et octobre','Mai à septembre'], saison=m=>m>=4&&m<=8?2:m===3||m===9?1:0;
const jourLong=d=>d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const PAGES={
  formules:{titre:'Les formules',remplit(z){
    z.innerHTML=`<p class="intro">Un seul mariage à la fois. Vous avez la demeure, l'orangerie et le parc pour vous.</p>
      ${FORMULES.map(f=>`<article class="formule"><h3>${f.nom}</h3><p class="duree">${f.duree}</p><p>${f.texte}</p>
        <dl>${SAISONS.map((s,i)=>`<dt>${s}</dt><dd>${euros(f.prix[i])}</dd>`).join('')}</dl>
        <button class="lien" data-act="reserver" data-chambre="${f.id}">Demander une date avec cette formule</button></article>`).join('')}
      <h3>Compris dans les deux formules</h3><ul>${COMPRIS.map(c=>`<li>${c}</li>`).join('')}</ul>
      <h3>À ajouter si vous le souhaitez</h3><dl class="options">${OPTIONS.map(o=>`<dt><strong>${o.nom}</strong>${o.detail}</dt><dd>${euros(o.prix)}${o.parInvite?' par invité':''}</dd>`).join('')}</dl>
      <div class="gestes"><button class="fort" data-act="reserver">Calculer mon prix</button></div>`}},
  reserver:{titre:'Votre date',remplit(z,voulue){
    const J=864e5,iso=t=>new Date(t).toISOString().slice(0,10),auj=Date.parse(iso(Date.now()));
    let an=new Date().getUTCFullYear();if(auj>Date.UTC(an,5,1))an++;
    let samedi=Date.UTC(an,5,1);while(new Date(samedi).getUTCDay()!==6)samedi+=J;
    z.innerHTML=`<p class="intro">Choisissez un samedi et le nombre d'invités, le prix se calcule tout de suite.</p><form novalidate>
      <label>Samedi du mariage<input type="date" name="a" required></label>
      <label>Invités<span class="curseur"><input type="range" name="n" min="30" max="${MAXI}" step="5" value="110"><output></output></span></label>
      <fieldset><legend>Formule</legend>${FORMULES.map(f=>`<label class="choix"><input type="radio" name="f" value="${f.id}"><span><strong>${f.nom}</strong>${f.duree}</span><b></b></label>`).join('')}</fieldset>
      <fieldset><legend>Options</legend>${OPTIONS.map(o=>`<label class="choix"><input type="checkbox" name="${o.id}"><span><strong>${o.nom}</strong>${o.detail}</span><b data-option="${o.id}"></b></label>`).join('')}</fieldset>
      <p class="total" role="status"></p>
      <button class="fort">Demander cette date</button><p class="note">Aucune demande n'est envoyée : ce domaine n'existe pas.</p></form>`;
    const f=z.querySelector('form'),e=f.elements,total=z.querySelector('.total');
    e.a.min=iso(auj+30*J);e.a.max=iso(auj+1100*J);e.a.value=iso(samedi);e.f.value=FORMULES.some(x=>x.id===voulue)?voulue:FORMULES[0].id;
    if(OPTIONS.some(o=>o.id===voulue))e[voulue].checked=true;
    let recu=null;
    const calcule=()=>{const a=Date.parse(e.a.value),n=+e.n.value,F=FORMULES.find(x=>x.id===e.f.value);z.querySelector('output').textContent=n+' invités';recu=null;
      const cout=o=>o.parInvite?o.prix*n:o.prix;z.querySelectorAll('[data-option]').forEach(b=>b.textContent=euros(cout(OPTIONS.find(o=>o.id===b.dataset.option))));
      const bon=a>=auj+30*J&&a<=auj+1100*J, sam=bon&&new Date(a).getUTCDay()===6;
      f.querySelectorAll('.choix b:not([data-option])').forEach((b,i)=>b.textContent=bon?euros(FORMULES[i].prix[saison(new Date(a).getUTCMonth())]):'');
      total.classList.toggle('souci',!sam);
      if(!sam){total.textContent=bon?'Les mariages ont lieu le samedi. Choisissez un samedi pour voir le prix.':'Choisissez un samedi dans plus de 30 jours et dans moins de trois ans.';return}
      const O=OPTIONS.filter(o=>e[o.id].checked),prix=F.prix[saison(new Date(a).getUTCMonth())]+O.reduce((s,o)=>s+cout(o),0);
      total.innerHTML=`<span>Pour ${n} invités, soit ${euros(Math.round(prix/n))} par invité</span><strong>${euros(prix)}</strong>`;recu={F,O,a,n,prix}};
    f.addEventListener('input',calcule);calcule();
    f.addEventListener('submit',v=>{v.preventDefault();if(!recu){e.a.focus();total.scrollIntoView({block:'center'});return}
      const r=recu;$('#tPage').textContent='Votre demande';z.innerHTML=`<p class="intro">Voici ce que le domaine recevrait. C'est une démonstration : rien n'a été envoyé ni réservé.</p>
        <dl><dt>Date</dt><dd>${jourLong(new Date(r.a))}</dd><dt>Formule</dt><dd>${r.F.nom}</dd><dt>Invités</dt><dd>${r.n}</dd><dt>Options</dt><dd>${r.O.map(o=>o.nom).join('<br>')||'Aucune'}</dd><dt>Total</dt><dd>${euros(r.prix)}</dd></dl>
        <div class="gestes"><button class="fort" data-act="fermePage">Reprendre la visite</button><button class="lien" data-act="reserver" data-chambre="${r.F.id}">Changer ma demande</button></div>`;$('#page').scrollTop=0;$('#tPage').focus()})}}
};
