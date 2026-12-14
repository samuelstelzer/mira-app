const files=["start","spiel","fertigkeiten","profil","notizen","karte","person","zauber","gegenstand"];
const symbols={"heart":"M12 21 3 12C-3 4 7 0 12 7c5-7 15-3 9 5Z","shield":"M12 2 3 5v6q0 7 9 11 9-4 9-11V5Z M12 6v11","bolt":"M14 2 4 14h7l-1 8 10-13h-7Z","speed":"M3 6h12a3 3 0 1 0-3-3M1 11h18a3 3 0 1 1-3 3M5 16h5a3 3 0 1 1-3 3","mark":"M12 1 22 7v10l-10 6-10-6V7ZM12 1 5 15h14ZM2 7l3 8 7 8 7-8 3-8M2 17l3-2m14 0 3 2","leaf":"M20 3C10 2 2 7 5 16c7 5 16-2 15-13ZM2 22 15 9M9 15v-4m3 1h4","grid":"M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z","home":"M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9","book":"M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15","note":"M5 3h10l4 4v14H5Z M9 9h3m-3 4h6m-6 4h5","sun":"M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2m0-16-2 2M6 18l-2 2","moon":"M21 14A9 9 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z","phone":"M6 2h12v20H6ZM11 19h2","screen":"M2 4h20v13H2ZM12 17v4M8 21h8","arrow":"M4 12h16m-6-6 6 6-6 6","map":"M2 6 9 3l6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15","person":"M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21q0-7 8-7t8 7","star":"M11 3q0 9-9 10 9 0 9 9 1-9 9-9-9-1-9-10ZM19 2v6m-3-3h6","item":"M2 9l5-6h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z","north":"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 7l-6 4-2 6 6-4Z","bag":"M8 6q0-8 8 0M5 6h14l2 15H3ZM7 12h10v6H7Z","close":"M5 5l14 14m0-14L5 19","check":"M3 12l6 6L21 5","expand":"M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6","plus":"M12 4v16M4 12h16","pin":"M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z","edit":"M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4"};
const root=document.documentElement;
const page=Number(root.dataset.page);
const mobile=root.dataset.size==='mobil';
const params=new URLSearchParams(location.search);
const app=document.querySelector('#app');
const dialog=document.querySelector('dialog');
let lang=params.get('lang')||(/^en\b/i.test(navigator.language)?'en':'de');
let light=params.get('theme')==='light';
let hp=params.get('hp')==='?'?null:Math.min(42,Math.max(0,Number(params.get('hp')??31)||0));
let place=0;
const t=(de,en)=>lang==='en'?en:de;
const one=s=>document.querySelector(s);
const ic=(k)=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[k]}"/></svg>`;
const fig=(name,alt='',cls='')=>`<img class="${cls}" src="../bilder/${name}.png" alt="${alt}">`;
const url=(n,swap=false)=>`${swap?'../'+(mobile?'desktop':'mobil')+'/':''}${files[n]}.html?theme=${light?'light':'dark'}&lang=${lang}&hp=${hp??'?'}`;
const link=(n,body,cls='',swap=false)=>`<a data-page="${n}" class="${cls}" href="${url(n,swap)}">${body}</a>`;
const btn=(action,body,label='',cls='')=>`<button type="button" class="${cls}" data-action="${action}" ${label?'aria-label="'+label+'" title="'+label+'"':''}>${body}</button>`;
const names=()=>[t('Start','Home'),t('Spielansicht','Play'),t('Fertigkeiten','Skills'),t('Profil','Profile'),t('Notizen','Notes'),t('Karte','Map'),t('Personen','People'),t('Zauber','Spells'),t('Gegenstände','Items')];
const icons=['home','mark','leaf','person','note','map','person','star','item'];
const titles=()=>['','Mira Thalwind','','','',t('Die Nebelmark','The Mistlands'),t('Oda Kupfergrund','Oda Copperfield'),t('Sternenpfad','Starlit Trail'),t('Nebelkompass','Mist Compass')];
const art=['','mira','mira','reise','','karte','oda','hirsch','kompass'];
const heading=(label,icon='')=>`<h2>${icon?ic(icon):''}${label}</h2>`;
const over=(txt)=>`<div class="over">${txt}</div>`;
const facts=(pairs)=>`<dl class="facts">${pairs.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
const avatar=()=>`<span class="avatar">MT${fig('mira','Mira Thalwind')}</span>`;
const campaign=()=>t('Die Nebelmark','The Mistlands');
function identity(){
 return `<div class="identity">${btn('portrait',avatar(),t('Porträt ansehen','View portrait'),'portrait')}<div>${over(t('Stufe 5','Level 5'))}<h1>Mira Thalwind</h1><p>${t('Halbelfin · Waldläuferin','Half-elf · Ranger')}</p></div></div>`;
}
function navigation(){
 const active=[0,1,1,1,4,5,5,5,5][page];
 const primary=[0,1,5,4].map((n,i)=>link(n,ic(['home','mark','book','note'][i])+[names()[0],t('Charakter','Character'),'Wiki',names()[4]][i],n===active?'active':'')).join('');
 const group=active===1?[1,2,3]:active===5?[5,6,7,8]:[];
 const toggle=t('Ansicht wechseln','Switch view');
 return `<header><div class="bar">${link(0,ic('mark')+'Mondwacht','brand')}<nav>${primary}</nav>
 <div class="actions">${btn('language',lang.toUpperCase(),t('Auf Englisch umstellen','Switch to German'))}
 ${btn('theme',ic(light?'moon':'sun'),light?t('Dunkler Modus','Dark mode'):t('Heller Modus','Light mode'))}
 ${link(page,ic(mobile?'screen':'phone')+'<span class="sr">'+toggle+'</span>','switch',true)}
 <a href="../index.html" title="${t('Alle Entwürfe','All designs')}" aria-label="${t('Alle Entwürfe','All designs')}">${ic('grid')}</a></div></div></header>
 ${group.length?`<div class="sub">${group.map(n=>link(n,ic(icons[n])+names()[n],page===n?'active':'')).join('')}</div>`:''}`;
}
const stats=()=>[[t('Rüstung','Armor'),'16','shield'],['Initiative','+3','bolt'],[t('Bewegung','Speed'),'9 m','speed']];
function health(){
 return `<section class="health panel"><div class="row"><div class="hpblock">${over(ic('heart')+t('Trefferpunkte','Hit points'))}
 ${btn('hp',`<span class="value ${hp===null?'unknown':''}">${hp??t('Unbekannt','Unknown')}</span> <small>/ 42</small>`,t('Trefferpunkte festlegen','Set hit points'),'hpnumber')}</div>
 <div class="steps">${btn('minus','−',t('Ein TP Schaden','Lose one HP'))}${btn('plus','+',t('Ein TP Heilung','Heal one HP'))}</div></div>
 <div class="track" ${hp===null?'style="visibility:hidden"':''}><div style="width:${hp/42*100}%"></div></div>
 <div class="combat">${stats().map(([n,v,k])=>`<div>${ic(k)}<b>${v}</b><span>${n}</span></div>`).join('')}</div></section>`;
}
function abilities(){
 const scores=[12,16,14,10,15,8];
 const labels=t(['Stärke','Geschick','Konstitution','Intelligenz','Weisheit','Charisma'],['Strength','Dexterity','Constitution','Intelligence','Wisdom','Charisma']);
 return `<section class="abilities">${heading(t('Attribute','Abilities'))}<div class="scores">${scores.map((v,i)=>`<div><span>${labels[i]}</span><b>${['+1','+3','+2','+0','+2','−1'][i]}</b><em>${v}</em></div>`).join('')}</div></section>`;
}
const wikiTile=n=>link(n,fig(art[n])+`<div>${over(names()[n])}<h3>${titles()[n]}</h3></div>${ic('arrow')}`,'tile panel');
function home(){
 return `<section class="hero landscape"><div>${over(t('Mein Charakter','My character'))}${identity()}${link(1,t('Spielansicht öffnen','Open play view')+ic('arrow'),'primary')}</div>
 ${link(1,`<div>${ic('heart')} ${hp??'?'}/42 ${t('TP','HP')}</div><div>${ic('shield')} 16 ${t('RK','AC')}</div>`,'heroStats')}</section>
 <div class="sectionTitle">${heading(campaign(),'north')}${link(5,t('Zur Karte','Open map')+ic('arrow'),'inline')}</div>
 <div class="homegrid">${link(5,fig('karte')+`<div><span>${ic('pin')} ${t('Mondhafen','Moonhaven')}</span><h3>${t('Die alte Fährstraße','The old ferry road')}</h3></div>`,'maptile')}
 <div class="tiles">${[6,7,8].map(wikiTile).join('')}</div></div>
 ${link(4,ic('note')+`<div>${over(t('Letzte Notiz · Sitzung 12','Latest note · Session 12'))}<h3>${notes()[0].title}</h3></div>`+ic('arrow'),'noteLink panel')}`;
}
function play(){
 return `<div class="playGrid"><div><div class="landscape banner">${identity()}${btn('full',ic('expand'),t('Ganzkörperbild','Full portrait'),'zoom')}</div>
 <div id="health" aria-live="polite">${health()}</div>${abilities()}</div>
 <aside class="fullArt">${btn('full',fig('reise',t('Mira auf Reisen','Mira on the road'))+ic('expand'),t('Ganzkörperbild','Full portrait'))}</aside></div>
 <div class="more">${link(2,ic('leaf')+t('Fertigkeiten & Ausrüstung','Skills & equipment')+ic('arrow'),'panel')}${link(3,ic('person')+t('Profil & Hintergrund','Profile & background')+ic('arrow'),'panel')}</div>`;
}

const section=(label,content,icon)=>`<section class="panel box">${heading(label,icon)}${content}</section>`;
const lines=(entries)=>entries.map(([key,val])=>`<div class="line"><span>${key}</span><strong>${val}</strong></div>`).join('');
const prose=entries=>entries.map(([key,val])=>`<h3>${key}</h3><p>${val}</p>`).join('');
function skills(){
 const list=t(['Akrobatik','Arkane Kunde','Athletik','Auftreten','Einschüchtern','Fingerfertigkeit','Geschichte','Heilkunde','Heimlichkeit','Mit Tieren umgehen','Motiv erkennen','Nachforschungen','Naturkunde','Religion','Täuschen','Überlebenskunst','Überzeugen','Wahrnehmung'],['Acrobatics','Arcana','Athletics','Performance','Intimidation','Sleight of Hand','History','Medicine','Stealth','Animal Handling','Insight','Investigation','Nature','Religion','Deception','Survival','Persuasion','Perception']);
 const values=[3,0,1,-1,-1,3,0,2,6,2,2,3,3,0,-1,5,-1,5];
 return `<div class="title">${over('Mira Thalwind')}<h1>${t('Fertigkeiten & Ausrüstung','Skills & equipment')}</h1></div>
 <div class="columns"><div>${section(t('Fertigkeiten','Skills'),`<p class="legend">◆ ${t('Geübt · Übungsbonus +3','Proficient · Proficiency bonus +3')}</p>`+lines(list.map((s,i)=>[`<i>${[8,11,12,15,17].includes(i)?'◆':'◇'}</i> ${s}`,(values[i]<0?'−':'+')+Math.abs(values[i])])),'leaf')}</div>
 <div>${section(t('Weitere Übung','Other proficiencies'),prose([[t('Werkzeuge','Tools'),t('Kartografenwerkzeug, Kräuterkundeausrüstung','Cartographer’s tools, herbalism kit')],[t('Sprachen','Languages'),t('Gemeinsprache, Elfisch, Zwergisch','Common, Elvish, Dwarvish')],[t('Rüstungen','Armor'),t('Leichte und mittelschwere Rüstungen, Schilde','Light and medium armor, shields')]]),'book')}
 ${section(t('Ausrüstung','Equipment'),lines([[t('Reisemantel','Travel cloak'),'1'],[t('Seil','Rope'),'15 m'],[t('Heiltrank','Healing potion'),'3'],[t('Rationen','Rations'),'5'],[t('Goldstücke','Gold pieces'),'27']])+wikiTile(8),'bag')}
 ${section(t('Merkmale','Features'),prose([[t('Fährtenleserin','Tracker'),t('Mira erkennt in feuchter Erde selbst alte Spuren.','Mira can spot even old tracks in wet soil.')]]),'north')}</div></div>`;
}
function profile(){
 return `<div class="profileGrid"><div><div class="portraitArt">${btn('full',fig('reise','Mira Thalwind')+ic('expand'),t('Ganzkörperbild','Full portrait'))}${identity()}</div>
 ${section(t('Hintergrund','Background'),prose([[t('Fährfrau aus Mondhafen','Ferrier of Moonhaven'),t('Mira wuchs auf der Fähre ihres Vaters auf. Seit der Fluss vor drei Wintern sein Bett verließ, zeichnet sie die verschwundenen Ufer neu.','Mira grew up on her father’s ferry. Ever since the river changed course three winters ago, she has been mapping its lost banks.')]]),'map')}</div><div>
 ${section(t('Persönlichkeit','Personality'),prose([
 [t('Wesenszug','Personality trait'),t('Ich merke mir Wege als Melodien. Wenn ich unsicher werde, summe ich.','I remember paths as melodies. When I’m unsure, I hum.')],
 [t('Ideal','Ideal'),t('Jeder Mensch verdient einen sicheren Heimweg.','Everyone deserves a safe way home.')],
 [t('Bindung','Bond'),t('Ich habe Oda versprochen, die alte Fährglocke zurückzubringen.','I promised Oda I would bring back the old ferry bell.')],
 [t('Schwäche','Flaw'),t('Ich vertraue einer alten Karte schneller als einem lebenden Zeugen.','I trust an old map more readily than a living witness.')]]),'person')}
 ${section(t('Merkmale & Eigenschaften','Features & traits'),prose([[t('Dunkelsicht','Darkvision'),t('In der Dunkelheit erkenne ich auf 18 m noch Umrisse.','I can still see outlines in darkness up to 18 m.')],[t('Stimme des Flusses','Voice of the river'),t('Das Rauschen des Wassers verrät mir die Nähe einer Furt.','The sound of water tells me when a ford is near.')]]),'star')}</div></div>`;
}
const seeded=()=>[
 {title:t('Die Glocke im Nebel','The bell in the mist'),body:t('Zweimal schlug die Glocke, obwohl die Fähre seit Jahren am Grund liegt. Oda hat beim zweiten Schlag ihren Kompass fallen lassen.\n\nVor Sonnenaufgang zum alten Anleger zurückkehren. Die Spur im Schlick mit Odas Karte vergleichen.','The bell rang twice, even though the ferry sank years ago. Oda dropped her compass at the second chime.\n\nReturn to the old landing before sunrise. Compare the tracks in the mud with Oda’s map.'),session:12},
 {title:t('Ein Versprechen an Oda','A promise to Oda'),body:t('Die Glocke gehörte ihrer Schwester. Ich bringe sie zurück, auch wenn wir die Fähre nie wieder flottbekommen.','The bell belonged to her sister. I will bring it back even if we never raise the ferry.'),session:11},
 {title:t('Lichter am Pass','Lights on the pass'),body:t('Vom Grat aus waren sieben Lichter zu sehen. Auf Odas Karte sind nur sechs Türme.','We saw seven lights from the ridge. Oda’s map shows only six towers.'),session:10}];
let edited=null,selected=0;
const notes=()=>edited||seeded();
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function journal(){
 const note=notes()[selected];
 return `<div class="row title"><div>${over('Mira Thalwind')}<h1>${t('Persönliche Notizen','Personal notes')}</h1></div>${btn('new',ic('plus')+t('Neu','New'),'','primary')}</div>
 <div class="journal"><div class="entries">${notes().map((n,i)=>btn('entry'+i,over(t('Sitzung ','Session ')+n.session)+`<h3>${esc(n.title)}</h3>`,'','panel '+(i===selected?'chosen':''))).join('')}</div>
 <section class="panel box sheet"><div class="row">${over(t('Sitzung ','Session ')+note.session)}${btn('edit',ic('edit'),t('Bearbeiten','Edit'))}</div><h2>${esc(note.title)}</h2><p>${esc(note.body)}</p>${link(5,ic('pin')+campaign(),'inline')}</section></div>
 <p class="hint">${t('Vorschau · Änderungen bleiben nur bis zum Verlassen der Seite erhalten.','Preview · Changes last only until you leave this page.')}</p>`;
}
const locations=()=>[
 [t('Mondhafen','Moonhaven'),t('Am alten Anleger liegt ein frisches Stück Tau. Die Fährglocke ist von hier aus am deutlichsten zu hören.','A fresh piece of rope lies on the old landing. This is where the ferry bell sounds clearest.'),6],
 [t('Sternensee','Star Lake'),t('Nach Sonnenuntergang weisen leuchtende Spuren durch den Wald am Ufer.','After sunset, glowing tracks lead through the forest by the lake.'),7],
 [t('Wachtfels','Watch Rock'),t('In den Ruinen der alten Warte dreht sich die Kompassnadel zum Fluss.','In the ruined tower the compass needle turns towards the river.'),8]];
function mapView(){
 const loc=locations()[place];
 return `<div class="title">${over(t('Wiki · Region','Wiki · Region'))}<h1>${campaign()}</h1></div>
 <div class="mapGrid"><div class="map">${fig('karte',campaign())}${locations().map(([n],i)=>btn('place'+i,'<span>'+(i+1)+'</span>',n,'marker m'+i+(i===place?' chosen':''))).join('')}${btn('map',ic('expand'),t('Vergrößern','Enlarge'),'zoom')}</div>
 <div class="panel box">${heading(t('Orte','Locations'),'map')}<div class="places">${locations().map(([n],i)=>btn('place'+i,`<i>0${i+1}</i> ${n}`,'',i===place?'chosen':'')).join('')}</div><h3>${loc[0]}</h3><p>${loc[1]}</p>${wikiTile(loc[2])}</div></div>`;
}
function wiki(){
 const info=page===6?[
 t('Kartografin von Mondhafen','Cartographer of Moonhaven'),
 [[t('Spezies','Species'),t('Zwergin','Dwarf')],[t('Klasse','Class'),t('Bardin','Bard')],[t('Ort','Location'),t('Mondhafen','Moonhaven')],[t('Beziehung','Relation'),t('Verbündete','Ally')]],
 [[t('Die letzte Fährfrau','The last ferrier'),t('Oda hat vierzig Jahre lang jede Sandbank der Nebelmark vermessen. In der Nacht, als der Fluss seinen Lauf änderte, verschwand ihre Schwester mit der letzten Fähre.','Oda spent forty years charting the shoals of the Mistlands. The night the river changed course, her sister vanished with the last ferry.')],[t('Was sie verschweigt','What she keeps secret'),t('Unter der neuen Karte liegt eine zweite. Auf ihr führt ein schmaler Weg mitten durch den See.','A second map lies beneath the new one. On it, a narrow path leads straight through the lake.')]],8]:
 page===7?[t('Grad 1 · Erkenntniszauber','Level 1 · Divination'),
 [[t('Zeitaufwand','Casting time'),t('1 Aktion','1 action')],[t('Reichweite','Range'),t('Selbst','Self')],[t('Dauer','Duration'),t('10 Minuten','10 minutes')],[t('Komponenten','Components'),'V, S']],
 [[t('Wirkung','Effect'),t('Ein Hirsch aus Sternenlicht erscheint vor dir. Er folgt der jüngsten Spur einer Kreatur, deren Fährte du berührst. Nur du kannst ihn sehen.','A stag of starlight appears before you. It follows the freshest trail of a creature whose tracks you touch. Only you can see it.')],[t('Grenzen','Limits'),t('An fließendem Wasser bleibt der Hirsch stehen. Verliert er die Spur, zerfällt er zu Funken.','The stag stops at running water. If it loses the trail, it dissolves into sparks.')]],8]:
 [t('Wundersamer Gegenstand','Wondrous item'),
 [[t('Seltenheit','Rarity'),t('Ungewöhnlich','Uncommon')],[t('Einstimmung','Attunement'),t('Nein','No')],[t('Gewicht','Weight'),t('0,2 kg','0.2 kg')],[t('Besitz','Owner'),'Mira']],
 [[t('Eigenschaft','Property'),t('Bei dichtem Nebel weist die Nadel zum letzten Ort, an dem du eine Nacht sicher verbracht hast. Im Sonnenlicht zeigt sie nach Norden.','In dense mist the needle points to the last place you safely spent the night. In sunlight it points north.')],[t('Herkunft','Origin'),t('Oda gab Mira den Kompass am Abend der ersten Überfahrt. Auf dem Deckel ist eine kleine Glocke eingraviert.','Oda gave Mira the compass on the eve of her first crossing. A tiny bell is engraved on the lid.')]],6];
 return `<div class="wikiGrid"><div class="illustration">${btn('image',fig(art[page],titles()[page])+ic('expand'),t('Bild öffnen','Open image'))}</div><article>${over('Wiki · '+names()[page])}<h1>${titles()[page]}</h1><p class="subtitle">${info[0]}</p>${facts(info[1])}${prose(info[2])}<div class="related">${link(5,ic('map')+campaign(),'inline')}${link(info[3],ic(icons[info[3]])+titles()[info[3]],'inline')}</div></article></div>`;
}

function updateHealth(){
 const container=one('#health');
 if(container){
   container.innerHTML=health();
   one('[data-action=minus]').disabled=hp===null||hp===0;
   one('[data-action=plus]').disabled=hp===null||hp===42;
 }
 document.querySelectorAll('a[data-page]').forEach(a=>a.href=url(Number(a.dataset.page),a.classList.contains('switch')));
}
function render(){
 root.lang=lang;
 root.classList.toggle('light',light);
 one('[name=theme-color]').content=light?'#f4e7ca':'#0e1a29';
 document.title=names()[page]+' · Mondwacht';
 const content=[home,play,skills,profile,journal,mapView,wiki,wiki,wiki][page];
 app.innerHTML=navigation()+'<main>'+content()+'</main>';
 one('.actions a:last-child').href='../index.html?theme='+(light?'light':'dark');
 const entry=one('.entries .chosen');
 if(entry)entry.parentElement.scrollLeft=entry.offsetLeft-entry.parentElement.offsetLeft;
 app.querySelectorAll('img').forEach(im=>im.onerror=()=>im.hidden=true);
 updateHealth();
}
function modal(content,wide=false){
 dialog.classList.toggle('wide',wide);
 dialog.innerHTML=btn('close',ic('close'),t('Schließen','Close'),'close')+content;
 dialog.showModal();
}
function form(action){
 const editing=action==='edit';
 const n=notes()[selected];
 const content=action==='hp'?`<h2>${t('Trefferpunkte','Hit points')}</h2><label>${t('Aktuell','Current')} / 42<input type="number" min="0" max="42" value="${hp??''}" required></label>${btn('unknown',t('Unbekannt','Unknown'),'','inline')}`:
 `<h2>${t('Notiz','Note')}</h2><label>${t('Titel','Title')}<input maxlength="90" value="${editing?esc(n.title):''}" required></label><label>${t('Text','Text')}<textarea rows="7" required>${editing?esc(n.body):''}</textarea></label>`;
 modal(`<form>${content}<button class="primary">${t('Übernehmen','Apply')}</button></form>`);
 dialog.querySelector('input').focus();
 dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault();
   const value=dialog.querySelector('input').value;
   if(action==='hp'){hp=Number(value);updateHealth()}
   else{
     const entry={title:value,body:dialog.querySelector('textarea').value,session:editing?n.session:12};
     if(!edited)edited=seeded();
     if(editing)edited[selected]=entry;
     else{edited.unshift(entry);selected=0}
     render();
   }
   dialog.close();
 };
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-action]');
 if(!button)return;
 const a=button.dataset.action;
 if(a==='close'){dialog.close();return}
 if(['full','portrait','image','map'].includes(a)){
   modal(fig(({full:'reise',portrait:'mira',map:'karte',image:art[page]})[a],button.ariaLabel),true);return;
 }
 if(['hp','new','edit'].includes(a)){form(a);return}
 if(['minus','plus','unknown'].includes(a)){
   hp=a==='unknown'?null:hp+(a==='plus'?1:-1);
   dialog.close();updateHealth();
 }else{
   if(a==='language')lang=lang==='de'?'en':'de';
   if(a==='theme')light=!light;
   if(a.startsWith('place'))place=Number(a.slice(5));
   if(a.startsWith('entry'))selected=Number(a.slice(5));
   render();
 }
 one('[data-action="'+a+'"]')?.focus({preventScroll:true});
});
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
render();
