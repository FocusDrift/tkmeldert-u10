import { dag, maand, maandKort, kort, lang, beker, beurten, vandaag, aantal, vervangers, isToegepast, pasToe, wisselTitel, bericht, vraag, terugTegen } from './rooster.js?v=1';

import { routes, bondpagina } from './route.js?v=1';
import { bestand, beurtenVan, googleBeurt, googleAbonnement } from './agenda.js?v=1';

// Vast, zodat bevestigen ook werkt op een eigen domeinnaam.
const REPO = 'FocusDrift/tkmeldert-u10';
// Kleine dienst die aangevraagde wissels bewaart. Goedkeuren gaat altijd via het formulier hieronder.
const DIENST = 'https://tkmeldert-u10.netlify.app/aanvragen';
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

let rooster;
let afspraken; // teksten uit afspraken.json
let matchinfo; // uur en adres uit matchinfo.json, null: niet bereikbaar
let aanvragen; // undefined: nog niet geladen, null: niet bereikbaar
let nu = vandaag();
const st = { scherm: 'rooster', beheer: false, tab: 'rooster', open: false, datum: '', wijze: 'vervang', keuze: '', ruil: '', kopie: '', gelukt: false, laat: false, kind: '', toestel: '' };
const LINK = location.origin + location.pathname;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(navigator.userAgent);
const ALS_APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let installeer; // Android biedt een echte installatieknop aan

const haal = async (bestand = 'rooster.json') => {
  const r = await fetch(bestand + '?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error(bestand + ' ' + r.status);
  return r.json();
};

// Scherm wisselen, met een werkende terugknop op de gsm.
const zet = (o, nieuw = false) => {
  Object.assign(st, o);
  history[nieuw ? 'pushState' : 'replaceState']({ ...st }, '', st.beheer ? '#beheer' : location.pathname);
  teken(nieuw);
};
window.addEventListener('popstate', e => {
  if (e.state) Object.assign(st, e.state, { kopie: '' });
  else Object.assign(st, { scherm: 'rooster', beheer: location.hash === '#beheer' });
  teken(true);
});

const badge = (toon, tekst) => `<span class="badge ${toon}">${tekst}</span>`;
const plaats = m => (m.plaats === 'thuis' ? badge('thuis', 'Thuis') : badge('uit', 'Uit'));
const BEKER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h10v7a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5H3.5v1.5A3.5 3.5 0 0 0 7 10M17 5h3.5v1.5A3.5 3.5 0 0 1 17 10M12 15v5M8 21h8"/></svg>';
const niveau = m => (beker(m) ? `<span class="bekerlabel">${BEKER}Bekermatch</span>` : m.niveau ? `<span class="niveau">${esc(m.niveau)}</span>` : '');
const datumBlok = d => `<span class="datum"><span class="streep"></span><span><small>${maandKort(d)}</small><b>${dag(d)}</b></span></span>`;
const knop = (actie, tekst, klas = '', extra = '') => `<button type="button" id="${actie}" class="knop ${klas}" data-actie="${actie}" ${extra}>${tekst}</button>`;
const tabs = (actie, items, waarde) => `<div class="tabs" role="tablist">${items.map(([v, t]) =>
  `<button type="button" role="tab" id="${actie}-${v}" aria-selected="${v === waarde}" data-actie="${actie}" data-waarde="${v}">${t}</button>`).join('')}</div>`;
const AGENDA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/></svg>';
const PIJLEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg>';
const wisselKnop = (m, klas, tekst) => `<button type="button" id="wissel-${m.datum}" class="${klas}" data-actie="wissel" data-waarde="${m.datum}" aria-label="${tekst}, ${esc(m.naam)} op ${lang(m.datum)}">${PIJLEN}${tekst}</button>`;
const UITLEG = `<button type="button" id="uitleg" class="link uitleg" data-actie="uitleg"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M9.5 7.2v9.6l7.5-4.8z" class="speel"/></svg>Bekijk hoe het werkt (1 min)</button>`;
const icoon = (pad, maat = 22) => `<svg width="${maat}" height="${maat}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pad}</svg>`;
const PIN = icoon('<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>');
const KAART = icoon('<path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>', 20);
const AUTO = icoon('<path d="M4 16v-4l2-5.5h12L20 12v4z"/><path d="M4 12h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>', 20);
const NAARBUITEN = icoon('<path d="M8 5h11v11M19 5 6 18"/>', 16);
const LETOP = icoon('<path d="M12 3.5 22 20H2z"/><path d="M12 10v4.5M12 17.3v.1"/>', 20);
const PSD = 'Kijk in ProSoccerData (PSD) voor het officiële adres en startuur.';
const info = m => matchinfo?.matchen[m.datum];
// Een onzeker uur tonen we nergens.
const uur = m => (info(m) && !info(m).onzeker ? info(m).uur : '');
const letop = t => `<p class="letop">${LETOP}<span>${t}</span></p>`;

// Uur, adres en route van een match. Zonder gegevens blijft enkel de verwijzing naar ProSoccerData over.
function naarDeMatch(m) {
  const i = info(m);
  if (!i) return `<div class="kaart route"><p>${PSD}</p></div>`;
  const rij = (teken, groot, klein) => `<div class="waar">${teken}<div><strong>${esc(groot)}</strong><span>${esc(klein)}</span></div></div>`;
  const r = routes(i);
  return `<div class="kaart route">${i.onzeker ? letop('Het uur is misschien gewijzigd. Kijk in ProSoccerData voor het juiste uur.') : ''}
    ${rij(PIN, i.straat, i.gemeente)}
    ${r ? `<div class="routes"><a class="knop vol" href="${esc(r.maps)}" target="_blank" rel="noopener">${KAART}Google Maps</a><a class="knop vol" href="${esc(r.waze)}" target="_blank" rel="noopener">${AUTO}Waze</a></div>`
    : letop('Het huisnummer is nog niet bekend. Kijk in ProSoccerData voor je vertrekt.')}
    <div class="bron"><a href="${esc(bondpagina(i))}" target="_blank" rel="noopener">Officiële wedstrijdpagina ${NAARBUITEN}</a><p>${i.onzeker ? '' : `Nagekeken op ${dag(matchinfo.nagekeken)} ${maand(matchinfo.nagekeken)}.<br>`}ProSoccerData gaat altijd voor.</p></div></div>`;
}
const komend = () => rooster.matchen.filter(m => m.datum >= nu);
const match = d => rooster.matchen.find(m => m.datum === d);

function wijzigingen() {
  const cur = match(st.datum);
  if (st.wijze === 'vervang') return [{ datum: cur.datum, van: cur.naam, naar: st.keuze }];
  const ander = match(st.ruil);
  return [{ datum: cur.datum, van: cur.naam, naar: ander.naam }, { datum: ander.datum, van: ander.naam, naar: cur.naam }];
}

// Enkel aanvragen die nog kloppen met het rooster. Een goedgekeurde wissel verdwijnt zo vanzelf.
const past = w => { try { pasToe(rooster, w); return w.every(x => x.datum >= nu); } catch { return false; } };
const verborgen = () => { try { return JSON.parse(localStorage.getItem('verborgen')) ?? []; } catch { return []; } };
const open = () => (aanvragen ?? []).filter(a => past(a.wissel) && !verborgen().includes(a.id));
const moment = t => new Intl.DateTimeFormat('nl-BE', { timeZone: 'Europe/Brussels', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(t)).replace(' om ', ', ');

async function laadAanvragen() {
  try {
    const r = await fetch(DIENST, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(r.status);
    aanvragen = await r.json();
  } catch { aanvragen = null; }
  if (st.scherm === 'rooster' && st.beheer) teken();
}

// De aanvraag gaat ook naar de lijst in Beheer. Lukt dat niet, dan blijft het bericht in de oudergroep gewoon werken.
async function meldAanvraag() {
  if (st.beheer) return;
  let ok = false;
  try { ok = (await fetch(DIENST, { method: 'POST', keepalive: true, body: JSON.stringify(wijzigingen()) })).ok; } catch { /* geen verbinding */ }
  if (st.scherm === 'nakijken') zet({ scherm: 'gevraagd', gemeld: ok }, true);
  else if (st.scherm === 'gevraagd' && ok) zet({ gemeld: true });
}

function aanvraagLijst() {
  const lijst = open();
  const kaart = ({ id, tijd, wissel: w }) => `<li class="kaart nazicht"><div><strong class="naam">${esc(wisselTitel(w))}</strong>${w.length === 1 ? `<div>${esc(w[0].naar)} doet een extra beurt.</div>` : ''}<div class="meta">Gevraagd op ${moment(tijd)}</div></div>
    <ul class="wordtlijst">${w.map(x => `<li><b>${kort(x.datum)}</b><span><s>${esc(x.van)}</s> wordt <strong>${esc(x.naar)}</strong></span></li>`).join('')}</ul>
    <div class="knoppen"><a class="knop vol" href="${esc(formulier(w))}" data-actie="keur" data-waarde="${esc(id)}" target="_blank" rel="noopener">Goedkeuren</a><button type="button" id="weg-${esc(id)}" class="knop" data-actie="weg" data-waarde="${esc(id)}">Verberg</button></div></li>`;
  return `<section class="aanvragen"><h2>Aangevraagde wissels${lijst.length ? ` <span class="badge thuis">${lijst.length}</span>` : ''}</h2>
    ${aanvragen === undefined ? '<p>De aanvragen worden geladen.</p>' : aanvragen === null ? '<p>De aanvragen zijn nu niet bereikbaar. Kijk in de oudergroep.</p>'
    : lijst.length ? `<p>Is de andere ouder akkoord in de oudergroep? Keur dan goed.</p><ul>${lijst.map(kaart).join('')}</ul>` : '<p>Er zijn geen open aanvragen.</p>'}</section>`;
}

function thuisblad() {
  const lijst = komend();
  const [eerst, ...rest] = lijst;
  const maanden = Map.groupBy ? Map.groupBy(rest, m => maand(m.datum)) : rest.reduce((g, m) => g.set(maand(m.datum), [...(g.get(maand(m.datum)) ?? []), m]), new Map());
  const meta = m => (uur(m) ? `<strong>${esc(uur(m))}</strong> ${m.plaats}, ` : m.plaats === 'thuis' ? 'Thuis, ' : 'Uit, ') + esc(m.tegen);
  const rij = m => `<li${beker(m) ? ' class="beker"' : ''}>${datumBlok(m.datum)}<button type="button" id="beurt-${m.datum}" class="tekst open" data-actie="beurt" data-waarde="${m.datum}"><span class="naamrij"><strong class="naam groen">${esc(m.naam)} <span aria-hidden="true">›</span></strong>${niveau(m)}${m.gewisseld ? badge('groen', 'Gewisseld') : ''}</span><span class="meta">${meta(m)}</span></button>${wisselKnop(m, 'wissel', 'Wissel')}</li>`;
  const gespeeld = rooster.matchen.filter(m => m.datum < nu).reverse();

  const roosterTab = `${lijst.length ? knop('agenda', AGENDA + 'Zet in mijn agenda', 'klein breed') : ''}${[...maanden].map(([t, r]) => `<section><h2>${t}</h2><ul class="kaart">${r.map(rij).join('')}</ul></section>`).join('')}
    ${knop('gespeeld', st.open ? 'Verberg gespeelde matchen' : 'Toon gespeelde matchen', 'klein breed', `aria-expanded="${st.open}"`)}
    ${st.open ? `<ul class="gespeeld">${gespeeld.map(m => `<li><b>${kort(m.datum)}</b><span>${esc(m.tegen)} ${niveau(m)}</span><strong>${m.naam ? esc(m.naam) : 'niet bekend'}</strong></li>`).join('')}</ul>` : ''}`;

  const beurtenTab = `<div class="legende"><span><i class="blok vol"></i>Achter de rug</span><span><i class="blok"></i>Op de planning</span></div>
    <ul class="kaart">${rooster.spelers.map(n => {
      const had = aantal(gespeeld, n);
      const plan = lijst.filter(m => m.naam === n);
      return `<li><div class="tekst"><strong class="naam">${esc(n)}</strong><div class="meta">${plan.length ? 'Volgende: ' + plan.map(m => kort(m.datum)).join(' en ') : 'Geen beurt op de planning'}</div></div>
        <div class="blokken" role="img" aria-label="${beurten(had)} achter de rug, ${plan.length} op de planning">${'<i class="blok vol"></i>'.repeat(had)}${'<i class="blok"></i>'.repeat(plan.length)}</div></li>`;
    }).join('')}</ul>`;

  return `<header class="kop"><img src="logo.png" alt="THOR Kokerij Meldert" width="60" height="51"><div><div class="eyebrow oranje">TK Meldert U10</div><h1>Fruit &amp; was</h1></div></header>
    <div class="clubstreep"></div>
    ${st.beheer ? `<div class="beheerbalk"><span><strong>Beheer staat aan.</strong> Jij kan een wissel bevestigen.</span><button type="button" id="beheer-uit" class="link" data-actie="beheer-uit">Sluiten</button></div>${aanvraagLijst()}` : ''}
    <section class="held">${eerst ? `${beker(eerst) ? `<div class="bekerband">${BEKER}Bekermatch</div>` : ''}<div class="eyebrow">Volgende match</div>
      <div><div class="groot">${esc(eerst.naam)}</div><p>brengt fruit mee en wast de truitjes.</p></div>
      <div class="heldvoet"><div><div class="naam">${lang(eerst.datum)}${uur(eerst) ? ', ' + esc(uur(eerst)) : ''}</div><div class="meta">${esc(eerst.tegen)} ${beker(eerst) ? '' : niveau(eerst)}</div></div>${plaats(eerst)}</div>
      <button type="button" id="beurt-${eerst.datum}" class="knop breed" data-actie="beurt" data-waarde="${eerst.datum}">Wat doe ik bij mijn beurt?</button>
      ${wisselKnop(eerst, 'knop attentie breed', 'Kan je niet? Wissel')}`
    : `<div class="eyebrow">Volgende match</div><div class="groot">Nog niets</div><p>Er staan geen matchen meer in het rooster.</p>`}</section>
    ${eerst ? `<section class="naar"><h2>Naar de match</h2>${naarDeMatch(eerst)}</section>` : ''}
    <div class="inhoud">${tabs('tab', [['rooster', 'Rooster'], ['beurten', 'Beurten']], st.tab)}<div class="paneel">${st.tab === 'rooster' ? roosterTab : beurtenTab}</div></div>
    <footer><div><strong>Kan je niet?</strong> Tik op Wissel bij je match en vraag het in de oudergroep.<br>${UITLEG}</div>
      ${ALS_APP ? '' : `<div><button type="button" id="startscherm" class="link" data-actie="startscherm">Zet deze site op je startscherm</button></div>`}
      <div><button type="button" id="over" class="link" data-actie="over">Over deze site en privacy</button></div>
      <div class="voetrij"><span class="woordmerk">TK <em>Meldert</em></span>${st.beheer ? '' : '<button type="button" id="beheer" class="link" data-actie="beheer">Beheer</button>'}</div></footer>`;
}

const kopieerKnop = klas => knop('kopieer', st.kopie === 'ok' ? 'Gekopieerd' : st.kopie === 'nee' ? 'Selecteer de tekst zelf' : 'Kopieer bericht', klas);
const stuurKnop = klas => `<a class="knop ${klas} breed" id="stuur" data-actie="stuur" href="https://wa.me/?text=${encodeURIComponent(st.tekst)}" target="_blank" rel="noopener">Vraag het in de oudergroep</a>`;
const kopTerug = t => `<header class="terug"><button type="button" id="terug" data-actie="terug" aria-label="Terug">‹</button><h1>${t}</h1></header>`;
const keuzeRij = (groep, waarde, gekozen, naam, uitleg) => `<label class="keuze"><input type="radio" name="${groep}" id="${groep}-${esc(waarde)}" value="${esc(waarde)}" ${gekozen ? 'checked' : ''}><span><strong class="naam">${esc(naam)}</strong><span class="meta">${esc(uitleg)}</span></span></label>`;

function kiezen() {
  const cur = match(st.datum);
  const deel = (lijst, wat) => lijst.length + ' ' + wat + (lijst.length ? ' (' + lijst.map(m => kort(m.datum)).join(', ').replace(/, ([^,]*)$/, ' en $1') + ')' : '');
  const uitleg = s => {
    const van = rooster.matchen.filter(m => m.naam === s.naam);
    return deel(van.filter(m => m.datum < nu), 'achter de rug') + '\n' + deel(van.filter(m => m.datum >= nu), 'op de planning');
  };
  const [v, ...rest] = vervangers(rooster, st.datum, nu);
  const vervang = `<label class="voorstel"><input type="radio" name="keuze" id="keuze-${esc(v.naam)}" value="${esc(v.naam)}" ${st.keuze === v.naam ? 'checked' : ''}><span><span class="eyebrow groen">Voorstel</span><strong class="naam">${esc(v.naam)}</strong><span class="meta">${uitleg(v)}</span></span></label>
    <h2>Of kies zelf</h2><div class="kaart">${rest.map(s => keuzeRij('keuze', s.naam, s.naam === st.keuze, s.naam, uitleg(s))).join('')}</div>`;
  const kan = komend().filter(m => m.naam !== cur.naam);
  const ruil = `<p>Met welke match ruilt ${esc(cur.naam)}?</p>
    <div class="kaart">${kan.map(m => keuzeRij('ruil', m.datum, m.datum === st.ruil, m.naam, kort(m.datum) + ', ' + m.tegen)).join('')}</div>`;
  const naar = st.wijze === 'ruil' ? match(st.ruil).naam : st.keuze;
  return `${kopTerug('Wissel regelen')}<div class="stap">${UITLEG}<div class="matchrij">${datumBlok(cur.datum)}<div class="tekst"><strong class="naam">${esc(cur.naam)} kan niet</strong><div class="meta">${esc(cur.tegen)}</div></div>${plaats(cur)}</div>
    ${tabs('wijze', kan.length ? [['ruil', 'Ruilen'], ['vervang', 'Vervanger']] : [['vervang', 'Vervanger']], st.wijze)}
    <dl class="info">${kan.length ? '<div><dt>Ruilen</dt><dd>Twee kinderen wisselen van datum. Dit is het eerlijkst: iedereen houdt evenveel beurten.</dd></div>' : ''}<div><dt>Vervanger</dt><dd>Iemand neemt de beurt over en doet er zo een extra.</dd></div></dl>
    ${st.wijze === 'ruil' ? ruil : vervang}</div>
    <div class="actie">${knop('verder', (st.wijze === 'ruil' ? 'Ruil met ' : 'Kies ') + esc(naar), 'vol breed')}</div>`;
}

// Opent een ingevuld formulier. Pas na versturen door de beheerder past het rooster zich aan.
function formulier(w) {
  const titel = 'Wissel ' + w.map(x => kort(x.datum)).join(' en ');
  const tekst = 'Klik onderaan op de groene knop om deze wissel te bevestigen. Pas hieronder niets aan.\n\n```json\n' + JSON.stringify(w) + '\n```\n';
  return `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(titel)}&body=${encodeURIComponent(tekst)}`;
}

function nakijken() {
  const w = wijzigingen();
  const [a] = w;
  const tel = n => aantal(rooster.matchen, n);
  const gevolg = w.length === 2 ? `${a.van} en ${a.naar} houden evenveel beurten als voordien.`
    : `${a.naar} komt zo op ${beurten(tel(a.naar) + 1)} dit seizoen, ${a.van} op ${beurten(tel(a.van) - 1)}.`;
  return `${kopTerug(st.beheer ? 'Klopt dit?' : 'Vraag je wissel')}<div class="stap">${w.map(x => {
    const m = match(x.datum);
    return `<section class="kaart nazicht"><div><div class="naam">${lang(x.datum)}</div><div class="meta">${m.plaats === 'thuis' ? 'Thuis tegen' : 'Uit bij'} ${esc(m.tegen)}</div></div>
      <div class="vanNaar"><div><span>Was</span><s class="naam">${esc(x.van)}</s></div><div class="wordt"><span>Wordt</span><strong class="naam">${esc(x.naar)}</strong></div></div></section>`;
  }).join('')}<p>${esc(gevolg)}</p>${st.beheer ? '' : `<h2>Bericht voor de oudergroep</h2><div class="bericht" id="bericht">${esc(st.tekst)}</div>`}</div>
    <div class="actie">${st.beheer ? `<a class="knop vol breed" id="bevestig" data-actie="bevestig" href="${esc(formulier(w))}" target="_blank" rel="noopener">Bevestigen</a>` : `<p class="meta" >Er verandert nog niets. De beheerder krijgt je aanvraag ook te zien en bevestigt de wissel.</p>
    ${stuurKnop('attentie')}${kopieerKnop('breed')}`}</div>`;
}

function agenda() {
  const url = LINK + 'agenda/' + bestand(st.kind || rooster.spelers[0]);
  const plan = beurtenVan(rooster, st.kind).filter(m => m.datum >= nu);
  const kopieer = klas => knop('kopieer', st.kopie === 'ok' ? 'Gekopieerd' : st.kopie === 'nee' ? 'Selecteer de link zelf' : 'Kopieer link', klas);
  const uitleg = {
    iphone: `<p>Je krijgt twee dagen vooraf een herinnering.</p>
      <a class="knop vol breed" id="abonneer" href="${esc(url.replace(/^https?/, 'webcal'))}">Zet in mijn agenda</a>`,
    android: plan.length ? `<p>Voeg elke beurt toe aan Google Agenda en stel zelf een herinnering in.</p>
      ${plan.map(m => `<a class="knop vol breed" href="${esc(googleBeurt(rooster, m, LINK))}" target="_blank" rel="noopener">${kort(m.datum)} toevoegen</a>`).join('')}` : '<p>Er staat nu geen beurt op de planning.</p>',
    computer: `<a class="knop vol breed" id="google" href="${esc(googleAbonnement(url))}" target="_blank" rel="noopener">Zet in Google Agenda</a>
      <p>Een andere agenda, zoals Outlook? Kopieer de link en voeg hem daar toe als agenda van het internet.</p><div class="bericht" id="bericht">${esc(url)}</div>${kopieer('breed')}`
  }[st.toestel];
  const vooraf = {
    iphone: 'Kies hierboven je kind en tik op <strong>Zet in mijn agenda</strong>. Je krijgt twee dagen vooraf een herinnering.',
    android: 'Kies hierboven je kind en voeg elke beurt toe aan Google Agenda. Stel daar zelf een herinnering in.',
    computer: 'Kies hierboven je kind en klik op <strong>Zet in Google Agenda</strong>. Een andere agenda, zoals Outlook? Kopieer dan de link en voeg hem daar toe als agenda van het internet.'
  }[st.toestel];
  const naWissel = {
    iphone: 'Je agenda past zich vanzelf aan zodra de wissel bevestigd is. Dat kan even duren.',
    android: 'Je agenda past zich niet vanzelf aan. Verwijder de oude beurt en voeg de nieuwe hier toe.</dd><dt>Liever vanzelf?</dt><dd>Open deze pagina één keer op een computer en kies daar Computer. Dan volgt Google Agenda het rooster, ook op je gsm.',
    computer: 'Je agenda past zich vanzelf aan zodra de wissel bevestigd is. Dat kan tot een dag duren.'
  }[st.toestel];
  return `${kopTerug('Zet in mijn agenda')}<div class="stap"><h2>Wie is je kind?</h2>
    <div class="namen">${rooster.spelers.map(n => `<label><input type="radio" name="kind" id="kind-${esc(n)}" value="${esc(n)}" ${n === st.kind ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div>
    ${st.kind ? `<p>${plan.length ? `<strong>${esc(st.kind)}</strong> is aan de beurt op ${plan.map(m => lang(m.datum)).join(' en ')}.` : `<strong>${esc(st.kind)}</strong> heeft nu geen beurt op de planning.`}</p>` : ''}
    ${tabs('toestel', [['iphone', 'iPhone'], ['android', 'Android'], ['computer', 'Computer']], st.toestel)}${st.kind ? uitleg : `<p>${vooraf}</p>`}
    <dl class="info"><dt>Na een wissel</dt><dd>${naWissel}</dd><dt>Gewisseld kort voor de match?</dt><dd>Kijk dan op deze site. Het rooster hier is als eerste juist.</dd></dl></div>`;
}

function beurt() {
  const m = match(st.datum);
  const v = terugTegen(rooster, m.datum);
  const stap = (n, titel, wanneer, lijst) => `<li><span class="nr">${n}</span><div><h2>${titel}</h2><p class="wanneer">${wanneer}</p><ul>${lijst.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></li>`;
  return `${kopTerug('Jouw beurt')}<div class="stap"><div class="matchrij">${datumBlok(m.datum)}<div class="tekst"><strong class="naam">${esc(m.naam)}</strong><div class="meta">${esc(m.tegen)} ${niveau(m)}</div></div>${plaats(m)}</div>
    <ol class="kaart stappenlijst">
      ${stap(1, 'Breng fruit mee', lang(m.datum), afspraken.fruit)}
      ${stap(2, 'Was de truitjes', 'Neem de zak na de match mee naar huis', afspraken.was)}
      ${stap(3, 'Truitjes terug', v ? `Op een training vóór ${lang(v.datum)}` : 'Op de volgende training', afspraken.terug)}
    </ol><p>${esc(afspraken.slot)}</p></div>
    <div class="actie">${wisselKnop(m, 'knop attentie breed', 'Kan je niet? Wissel')}</div>`;
}

// De video toont het wisselscherm. Verandert dat scherm, maak dan ook een nieuwe video.
function uitleg() {
  const stappen = [
    ['Tik op Wissel', 'De knop staat bij je match in het rooster.'],
    ['Kies ruilen of een vervanger', 'Ruilen is het eerlijkst: iedereen houdt evenveel beurten.'],
    ['Vraag het in de oudergroep', 'Je bericht staat al klaar. Een reden geven hoeft niet.'],
    ['Wacht op een akkoord', 'Er verandert nog niets op de site. Privé afgesproken? Zet het dan ook in de oudergroep.'],
    ['De beheerder bevestigt', 'Het rooster past zich binnen enkele minuten aan.']
  ];
  return `${kopTerug('Zo werkt een wissel')}<div class="stap">
    <video class="video" src="uitleg-wissel.mp4" poster="uitleg-wissel.jpg" width="1080" height="1920" controls playsinline preload="none" aria-label="Video zonder geluid, de stappen staan hieronder ook als tekst"></video>
    <p class="meta">Zonder geluid, ongeveer 8 MB. De namen en matchen zijn verzonnen.</p>
    <ol class="kaart stappenlijst">${stappen.map(([t, u], i) => `<li><span class="nr">${i + 1}</span><div><h2>${t}</h2><p>${u}</p></div></li>`).join('')}</ol></div>`;
}

function over() {
  const deel = (titel, ...tekst) => `<section class="kaart nazicht"><h2>${titel}</h2>${tekst.map(t => `<p>${t}</p>`).join('')}</section>`;
  return `${kopTerug('Over deze site')}<div class="stap over">
    ${deel('Een hulpmiddel', 'Deze site is een initiatief van één ouder en dient enkel als hulpmiddel voor de beurtrol fruit en was van de U10. Het is geen officiële site van TK Meldert.')}
    ${deel('ProSoccerData gaat altijd voor', 'Kijk voor matchen, uren, adressen en wijzigingen altijd in ProSoccerData. De uren en adressen op deze site nemen we over van Voetbal Vlaanderen. Het rooster en die gegevens kunnen fouten bevatten of achterlopen. Aan de inhoud kunnen geen rechten worden ontleend.')}
    ${deel('Privacy', 'Van de kinderen tonen we enkel de voornaam en de beurten. Geen familienamen, telefoonnummers, thuisadressen, foto\'s of redenen van een wissel.',
      'Bij elke match staan ook het uur en het adres van het voetbalterrein. Wie de site opent, kan dus zien welk kind wanneer en waar aan de beurt is.',
      'De site gebruikt geen cookies of statistieken en vraagt zoekmachines om haar niet te tonen. Wie de link heeft, kan de site wel openen.',
      'De site draait bij GitHub, dat technische gegevens zoals je IP-adres kan verwerken. Het rooster, de matchgegevens en eerdere versies ervan zijn daar ook openbaar.',
      'Vraag je een wissel, dan bewaren we de voornamen, de datums en het tijdstip bij Netlify, zodat de beheerder je aanvraag ziet. Die krijgt daarvan ook een melding via Telegram. Wie de site kent, kan die lijst ook zien. Na de match wissen we je aanvraag.',
      'Links naar WhatsApp, Google Agenda, Google Maps, Waze en Voetbal Vlaanderen openen een andere dienst, met eigen voorwaarden. In de links naar Google Maps, Waze en Voetbal Vlaanderen staat geen naam van een kind.')}
    ${deel('Liever niet op de site?', 'Laat het weten in de oudergroep of aan de beheerder. Dan halen we de voornaam van je kind van de site of vervangen we die door een initiaal.')}
    </div>`;
}

function startscherm() {
  const stappen = (titel, lijst) => `<section class="kaart nazicht"><h2>${titel}</h2><ol>${lijst.map(x => `<li>${x}</li>`).join('')}</ol></section>`;
  const iphone = stappen('iPhone', ['Open deze site in Safari.', 'Tik op het deelicoon: het vierkant met de pijl omhoog.', 'Kies <strong>Zet op beginscherm</strong>.']);
  const android = stappen('Android', ['Open deze site in Chrome.', 'Tik op de drie puntjes rechtsboven.', 'Kies <strong>Toevoegen aan startscherm</strong>.']);
  return `${kopTerug('Op je startscherm')}<div class="stap"><div class="icoonrij"><img src="icoon-192.png" alt="" width="72" height="72"><p>Zo open je het rooster met één tik, net als een app.</p></div>
    ${installeer ? knop('installeer', 'Zet op mijn startscherm', 'vol breed') : ''}${ANDROID ? android + iphone : iphone + android}</div>`;
}

// Na het vragen. De site weet niet of het bericht echt verstuurd is, dus dat staat er ook niet.
function gevraagd() {
  return `<div class="held klaar" role="status">${st.gemeld
    ? '<div class="eyebrow">Aanvraag ontvangen</div><h1>De beheerder ziet je aanvraag</h1><p>Het rooster past zich aan zodra de beheerder de wissel goedkeurt.</p>'
    : '<div class="eyebrow">Nog niet bij de beheerder</div><h1>Zet het in de oudergroep</h1><p>De site kon je aanvraag niet doorgeven. Via het bericht in de oudergroep komt het ook in orde.</p>'}</div>
    <div class="stap"><h2>Staat je vraag al in de oudergroep?</h2><p>De andere ouder moet nog akkoord gaan. Nog niet verstuurd? Doe het dan hier.</p>
    ${stuurKnop('')}${kopieerKnop('breed')}</div>
    <div class="actie">${knop('sluit', 'Naar het rooster', 'vol breed')}</div>`;
}

function klaar() {
  const w = st.wissel;
  return `<div class="held klaar" role="status">${st.gelukt
    ? '<div class="eyebrow">Bevestigd</div><h1>De wissel is geregeld</h1><p>Het rooster is aangepast.</p>'
    : `<div class="eyebrow">Nog één stap</div><h1>Verstuur de wissel</h1><p>Tik op de groene knop op de pagina die openging. ${st.laat ? 'Er is nog niets aangepast. Verstuurd? Kijk op die pagina of er een melding staat.' : 'Daarna past het rooster zich binnen enkele minuten aan.'}</p><a class="licht" href="${esc(formulier(w))}" target="_blank" rel="noopener">Open die pagina opnieuw</a>`}</div>
    <div class="stap"><h2>Bericht voor de oudergroep</h2><div class="bericht" id="bericht">${esc(st.tekst)}</div></div>
    <div class="actie">${kopieerKnop('vol breed')}${knop('naar-rooster', 'Naar het rooster', 'breed')}</div>`;
}

function teken(boven = false) {
  const focus = document.activeElement?.id;
  if (['wissel', 'nakijken', 'gevraagd', 'beurt'].includes(st.scherm) && !(match(st.datum)?.datum >= nu)) st.scherm = 'rooster';
  app.innerHTML = { rooster: thuisblad, wissel: kiezen, nakijken, gevraagd, klaar, agenda, beurt, startscherm, over, uitleg }[st.scherm]();
  app.className = st.scherm === 'rooster' ? '' : 'stappen';
  if (boven) { window.scrollTo(0, 0); app.querySelector('h1')?.setAttribute('tabindex', '-1'); app.querySelector('h1')?.focus({ preventScroll: true }); }
  else if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}

let klok;
function volgOp(poging = 0) {
  clearTimeout(klok);
  klok = setTimeout(async () => {
    if (st.scherm !== 'klaar' || st.gelukt) return;
    try {
      const nieuw = await haal();
      if (isToegepast(nieuw, st.wissel)) { rooster = nieuw; return zet({ gelukt: true }); }
    } catch { /* even geen verbinding, straks opnieuw */ }
    if (poging === 30) zet({ laat: true });
    if (poging < 120) volgOp(poging + 1);
  }, 10000);
}

app.addEventListener('click', async e => {
  const el = e.target.closest('[data-actie]');
  if (!el) return;
  const w = el.dataset.waarde;
  switch (el.dataset.actie) {
    case 'tab': return zet({ tab: w });
    case 'gespeeld': return zet({ open: !st.open });
    case 'beheer': zet({ beheer: true }, true); return laadAanvragen();
    case 'weg': try { localStorage.setItem('verborgen', JSON.stringify([...verborgen(), w].slice(-50))); } catch { /* geen opslag */ } return teken();
    case 'beheer-uit': return zet({ beheer: false }, true);
    case 'wissel': {
      const kan = komend().filter(m => m.naam !== match(w).naam);
      return zet({ scherm: 'wissel', datum: w, wijze: kan.length ? 'ruil' : 'vervang', keuze: vervangers(rooster, w, nu)[0].naam, ruil: (kan.find(m => m.datum > w) ?? kan.at(-1))?.datum ?? '' }, true);
    }
    case 'wijze': return zet({ wijze: w });
    case 'verder': return zet({ scherm: 'nakijken', tekst: vraag(rooster, wijzigingen(), LINK), kopie: '', gemeld: false }, true);
    case 'terug': return history.back();
    case 'keur':
    case 'bevestig': {
      const lijst = w ? aanvragen.find(a => a.id === w).wissel : wijzigingen();
      const tekst = bericht(rooster, lijst, LINK);
      // Even wachten, zodat de link eerst zelf opent.
      setTimeout(() => { zet({ scherm: 'klaar', wissel: lijst, tekst, kopie: '', gelukt: false, laat: false }, true); volgOp(); });
      return;
    }
    case 'beurt': return zet({ scherm: 'beurt', datum: w }, true);
    case 'agenda': return zet({ scherm: 'agenda', kopie: '', toestel: st.toestel || (IOS ? 'iphone' : ANDROID ? 'android' : 'computer') }, true);
    case 'toestel': return zet({ toestel: w, kopie: '' });
    case 'uitleg': return zet({ scherm: 'uitleg' }, true);
    case 'over': return zet({ scherm: 'over' }, true);
    case 'startscherm': return zet({ scherm: 'startscherm' }, true);
    case 'installeer': { const i = installeer; installeer = null; await i.prompt(); return teken(); }
    case 'stuur': return void setTimeout(meldAanvraag); // de link opent eerst zelf
    case 'kopieer':
      try { await navigator.clipboard.writeText(st.scherm === 'agenda' ? document.getElementById('bericht').textContent : st.tekst); zet({ kopie: 'ok' }); if (st.scherm === 'nakijken') meldAanvraag(); }
      catch { zet({ kopie: 'nee' }); getSelection().selectAllChildren(document.getElementById('bericht')); }
      return;
    case 'sluit': return zet({ scherm: 'rooster', tab: 'rooster' }, true);
    case 'naar-rooster': return zet({ scherm: 'rooster', beheer: true, tab: 'rooster' }, true);
  }
});
app.addEventListener('change', e => { if (e.target.type === 'radio') zet({ [e.target.name]: e.target.value, kopie: '' }); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installeer = e; if (st.scherm === 'startscherm') teken(); });

// Lukt dit niet, dan werkt de rest van de site gewoon verder.
const haalInfo = () => haal('matchinfo.json').catch(() => matchinfo ?? null);

async function start() {
  try { [rooster, afspraken, matchinfo] = await Promise.all([haal(), haal('afspraken.json'), haalInfo()]); } catch {
    app.innerHTML = '<p class="laden">Het rooster kon niet geladen worden. Controleer je verbinding en open de pagina opnieuw.</p>';
    return;
  }
  st.beheer = location.hash === '#beheer';
  history.replaceState({ ...st }, '', location.href);
  teken();
  if (st.beheer) laadAanvragen();
}
// Staat de pagina nog open van eerder, haal dan het nieuwste rooster op.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !rooster) return;
  try { [rooster, matchinfo] = await Promise.all([haal(), haalInfo()]); } catch { return; }
  nu = vandaag();
  if (st.scherm === 'rooster') { teken(); if (st.beheer) laadAanvragen(); }
  if (st.scherm === 'klaar' && !st.gelukt) { if (isToegepast(rooster, st.wissel)) zet({ gelukt: true }); else volgOp(); }
});
start();
