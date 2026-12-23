'use strict';
(()=>{
/* Tout ce qui est propre au domaine : lieux, heures, textes, cartes, formules. Le moteur est dans moteur.js, l'habillage dans style.css. */
const PIECES={
  lobby:{heure:'15 h',nom:'Le vestibule',texte:'Dalles de pierre, orangers et livre d\'or. Les invités arrivent par ici.',vers:{haut:'salon',gauche:'bal',bas:'dehors'}},
  ceremonie:{heure:'16 h 30',nom:'La cérémonie',texte:'160 chaises sous les tilleuls, une allée de pétales et une arche fleurie.',vers:{bas:'salon'}},
  photo:{heure:'17 h 30',nom:'Le stand photo',texte:'Un mur de fleurs dans la bibliothèque, à la lumière des grandes fenêtres.',plan:true,vers:{}},
  salon:{heure:'18 h',nom:'Le grand salon',texte:'Champagne au frais et porte grande ouverte sur le parc.',vers:{haut:'ceremonie',bas:'lobby'}},
  orangerie:{heure:'20 h',nom:'L\'orangerie',texte:'160 couverts sous les couronnes de feuillage, devant onze baies vitrées.',vers:{bas:'bal'}},
  bal:{heure:'23 h',nom:'Le salon de bal',texte:'Trois lustres, un parquet ancien et l\'orchestre déjà installé.',vers:{haut:'orangerie',bas:'lobby'}},
  chambre:{heure:'2 h',nom:'La chambre des mariés',texte:'À l\'étage, au-dessus du parc, loin de la musique.',plan:true,vers:{}}
};
const FILMS={'lobby>salon':3,'lobby>bal':4,'salon>ceremonie':5,'bal>orangerie':6};
/* Le parcours à la molette suit la journée. Pour aller d'un lieu à l'autre on passe par les vraies portes : vestibule, grand salon, parc, et retour. */
const PARCOURS=['lobby','ceremonie','salon','orangerie','bal','photo','chambre'];
const LE={lobby:'le vestibule',salon:'le grand salon',bal:'le salon de bal',ceremonie:'la cérémonie',orangerie:"l'orangerie",photo:'le stand photo',chambre:'la chambre'};
const parou=(a,b,c)=>PIECES[b].plan?'sur le plan 3D':c&&c.length>2?'Par '+c.slice(1,-1).map(x=>LE[x]).join(' et '):a==='ceremonie'?'De retour dans la demeure':a==='orangerie'?'Par la terrasse':'';
const enroute=(b,c)=>`Vers ${LE[b]}, par ${c.map(x=>LE[x]).join(' et ')}`;
const VERBE={gauche:'À gauche',droite:'À droite',haut:'Tout droit',bas:'Revenir'};
const VERBE2={'lobby>dehors':'Ressortir','salon>ceremonie':'Sortir dans le parc','bal>orangerie':'Par la terrasse'};
const FLECHE={gauche:'M19 12H5m6-6-6 6 6 6',droite:'M5 12h14m-6-6 6 6-6 6',haut:'M12 19V5m-6 6 6-6 6 6',bas:'M12 5v14m-6-6 6 6 6-6'};
const REP_CIEL={lobby:[41,62],ceremonie:[64,50],photo:[56,53],salon:[48,49],orangerie:[52,34],bal:[37,46],chambre:[47,41]};
const REP_PLAN={lobby:[43.7,59.2],ceremonie:[63.5,51.3],photo:[53.4,63.6],salon:[48.8,56.6],orangerie:[49.7,32.2],bal:[41.5,53.4],chambre:[47.6,66.5,"La chambre, à l'étage"]};
const ZOOM={x:0,y:0,k:1};               // le film part de la vue du ciel entière

/* La case du domaine : une baie de l'orangerie, dont les voilages s'écartent quand on la choisit. */
const carte=({verbe,nom,heure,image,fleche})=>`<span class="baie"><img src="${image}" alt=""><i class="voilage g"></i><i class="voilage d"></i></span>
  <span class="carton"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${fleche}"/></svg><small>${verbe}</small><strong>${nom}</strong></span>`;
const onglet=p=>`<time>${p.heure}</time>${p.nom}`;

/* Formules et prix (fictifs). prix : [novembre à mars, avril et octobre, mai à septembre] */
const FORMULES=[
  {id:'jour',nom:'Le grand jour',duree:'Du samedi 9 h au dimanche 4 h',texte:'La demeure, l\'orangerie et le parc pour vous seuls, jusqu\'à la fin du bal.',prix:[6400,8200,9800]},
  {id:'weekend',nom:'Le week-end entier',duree:'Du vendredi 14 h au dimanche 17 h',texte:'La veille pour tout installer, le lendemain pour un brunch sous les tilleuls. Avec la chambre des mariés.',prix:[8900,11400,13600]}
];
const OPTIONS=[
  {id:'photo',nom:'Le stand photo',detail:'Mur de fleurs, photographe et tirages sur place',prix:890},
  {id:'orchestre',nom:'L\'orchestre du bal',detail:'Quatre musiciens, de 23 h à 2 h',prix:1950},
  {id:'diner',nom:'Le dîner dans l\'orangerie',detail:'Trois plats, vins compris, prix par invité',prix:125,parInvite:true}
];
const COMPRIS=['Tables, chaises et linge pour 160 invités','160 chaises en bois pour la cérémonie dans le parc','Guirlandes, lustres et couronnes de feuillage','Une régisseuse présente du début à la fin','Stationnement pour 80 voitures'];

window.LIEU={PARCOURS,parou,enroute,fin:'Demander une date',vitesseLongue:1.5,FORMULES,OPTIONS,COMPRIS,MAXI:160,reserve:{ceremonie:'Demander une date',orangerie:'Calculer le prix de votre mariage'},PIECES,FILMS,VERBE,VERBE2,FLECHE,REP_CIEL,REP_PLAN,ZOOM,carte,onglet,
  tete:0,ouverture:420,                // temps laissé aux voilages avant le départ, en ms
  jour:['Voir de jour','Jour'],nuit:['Voir de nuit','Nuit'],retourCiel:'Vue du ciel',vignettes:'jpg'};
})();
