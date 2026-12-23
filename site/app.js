import { dag, maand, maandKort, kort, lang, beurten, vandaag, aantal, vervangers, isToegepast, bericht, vraag } from './rooster.js?v=1';

// Vast, zodat bevestigen ook werkt op een eigen domeinnaam.
const REPO = 'FocusDrift/tkmeldert-u10';
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

let rooster;
let nu = vandaag();
const st = { scherm: 'rooster', beheer: false, tab: 'rooster', open: false, datum: '', wijze: 'vervang', keuze: '', ruil: '', kopie: '', gelukt: false, laat: false };

const haal = async () => {
  const r = await fetch('rooster.json?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('rooster ' + r.status);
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
const datumBlok = d => `<span class="datum"><span class="streep"></span><span><small>${maandKort(d)}</small><b>${dag(d)}</b></span></span>`;
const knop = (actie, tekst, klas = '', extra = '') => `<button type="button" id="${actie}" class="knop ${klas}" data-actie="${actie}" ${extra}>${tekst}</button>`;
const tabs = (actie, items, waarde) => `<div class="tabs" role="tablist">${items.map(([v, t]) =>
  `<button type="button" role="tab" id="${actie}-${v}" aria-selected="${v === waarde}" data-actie="${actie}" data-waarde="${v}">${t}</button>`).join('')}</div>`;
const PIJLEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg>';
const wisselKnop = (m, klas, tekst) => `<button type="button" id="wissel-${m.datum}" class="${klas}" data-actie="wissel" data-waarde="${m.datum}" aria-label="${tekst}, ${esc(m.naam)} op ${lang(m.datum)}">${PIJLEN}${tekst}</button>`;
const komend = () => rooster.matchen.filter(m => m.datum >= nu);
const match = d => rooster.matchen.find(m => m.datum === d);

function wijzigingen() {
  const cur = match(st.datum);
  if (st.wijze === 'vervang') return [{ datum: cur.datum, van: cur.naam, naar: st.keuze }];
  const ander = match(st.ruil);
  return [{ datum: cur.datum, van: cur.naam, naar: ander.naam }, { datum: ander.datum, van: ander.naam, naar: cur.naam }];
}

function thuisblad() {
  const lijst = komend();
  const [eerst, ...rest] = lijst;
  const maanden = Map.groupBy ? Map.groupBy(rest, m => maand(m.datum)) : rest.reduce((g, m) => g.set(maand(m.datum), [...(g.get(maand(m.datum)) ?? []), m]), new Map());
  const meta = m => (m.plaats === 'thuis' ? 'Thuis, ' : 'Uit, ') + esc(m.tegen);
  const rij = m => `<li>${datumBlok(m.datum)}<div class="tekst"><div class="naamrij"><strong class="naam groen">${esc(m.naam)}</strong>${m.gewisseld ? badge('groen', 'Gewisseld') : ''}</div><div class="meta">${meta(m)}</div></div>${wisselKnop(m, 'wissel', 'Wissel')}</li>`;
  const gespeeld = rooster.matchen.filter(m => m.datum < nu).reverse();

  const roosterTab = `${[...maanden].map(([t, r]) => `<section><h2>${t}</h2><ul class="kaart">${r.map(rij).join('')}</ul></section>`).join('')}
    ${knop('gespeeld', st.open ? 'Verberg gespeelde matchen' : 'Toon gespeelde matchen', 'klein breed', `aria-expanded="${st.open}"`)}
    ${st.open ? `<ul class="gespeeld">${gespeeld.map(m => `<li><b>${kort(m.datum)}</b><span>${esc(m.tegen)}</span><strong>${m.naam ? esc(m.naam) : 'niet bekend'}</strong></li>`).join('')}</ul>` : ''}`;

  const beurtenTab = `<div class="legende"><span><i class="blok vol"></i>Achter de rug</span><span><i class="blok"></i>Op de planning</span></div>
    <ul class="kaart">${rooster.spelers.map(n => {
      const had = aantal(gespeeld, n);
      const plan = lijst.filter(m => m.naam === n);
      return `<li><div class="tekst"><strong class="naam">${esc(n)}</strong><div class="meta">${plan.length ? 'Volgende: ' + plan.map(m => kort(m.datum)).join(' en ') : 'Geen beurt op de planning'}</div></div>
        <div class="blokken" role="img" aria-label="${beurten(had)} achter de rug, ${plan.length} op de planning">${'<i class="blok vol"></i>'.repeat(had)}${'<i class="blok"></i>'.repeat(plan.length)}</div></li>`;
    }).join('')}</ul>`;

  return `<header class="kop"><img src="logo.png" alt="THOR Kokerij Meldert" width="60" height="51"><div><div class="eyebrow oranje">TK Meldert, U10 IP</div><h1>Fruit &amp; was</h1></div></header>
    <div class="clubstreep"></div>
    ${st.beheer ? `<div class="beheerbalk"><span><strong>Beheer staat aan.</strong> Jij kan een wissel bevestigen.</span><button type="button" id="beheer-uit" class="link" data-actie="beheer-uit">Sluiten</button></div>` : ''}
    <section class="held">${eerst ? `<div class="eyebrow">Volgende match</div>
      <div><div class="groot">${esc(eerst.naam)}</div><p>brengt fruit mee en wast de truitjes.</p></div>
      <div class="heldvoet"><div><div class="naam">${lang(eerst.datum)}</div><div class="meta">${esc(eerst.tegen)}</div></div>${plaats(eerst)}</div>
      ${wisselKnop(eerst, 'knop attentie breed', 'Kan je niet? Wissel')}`
    : `<div class="eyebrow">Volgende match</div><div class="groot">Nog niets</div><p>Er staan geen matchen meer in het rooster.</p>`}</section>
    <div class="inhoud">${tabs('tab', [['rooster', 'Rooster'], ['beurten', 'Beurten']], st.tab)}<div class="paneel">${st.tab === 'rooster' ? roosterTab : beurtenTab}</div></div>
    <footer><div><strong>Kan je niet?</strong> Tik op Wissel bij je match en vraag het in de oudergroep.</div>
      <div class="voetrij"><span class="woordmerk">TK <em>Meldert</em></span>${st.beheer ? '' : '<button type="button" id="beheer" class="link" data-actie="beheer">Beheer</button>'}</div></footer>`;
}

const kopieerKnop = klas => knop('kopieer', st.kopie === 'ok' ? 'Gekopieerd' : st.kopie === 'nee' ? 'Selecteer de tekst zelf' : 'Kopieer bericht', klas);
const kopTerug = t => `<header class="terug"><button type="button" id="terug" data-actie="terug" aria-label="Terug">‹</button><h1>${t}</h1></header>`;
const keuzeRij = (groep, waarde, gekozen, naam, uitleg) => `<label class="keuze"><input type="radio" name="${groep}" id="${groep}-${esc(waarde)}" value="${esc(waarde)}" ${gekozen ? 'checked' : ''}><span><strong class="naam">${esc(naam)}</strong><span class="meta">${esc(uitleg)}</span></span></label>`;

function kiezen() {
  const cur = match(st.datum);
  const uitleg = s => beurten(s.tel) + ' dit seizoen' + (s.laatst ? ', laatst op ' + kort(s.laatst) : '') + (s.volgende ? ', opnieuw op ' + kort(s.volgende) : '');
  const [v, ...rest] = vervangers(rooster, st.datum, nu);
  const vervang = `<label class="voorstel"><input type="radio" name="keuze" id="keuze-${esc(v.naam)}" value="${esc(v.naam)}" ${st.keuze === v.naam ? 'checked' : ''}><span><span class="eyebrow groen">Voorstel</span><strong class="naam">${esc(v.naam)}</strong><span class="meta">${uitleg(v)}.</span></span></label>
    <h2>Of kies zelf</h2><div class="kaart">${rest.map(s => keuzeRij('keuze', s.naam, s.naam === st.keuze, s.naam, uitleg(s))).join('')}</div>`;
  const kan = komend().filter(m => m.naam !== cur.naam);
  const ruil = `<p>Met welke match ruilt ${esc(cur.naam)}? Zo houdt iedereen evenveel beurten.</p>
    <div class="kaart">${kan.map(m => keuzeRij('ruil', m.datum, m.datum === st.ruil, m.naam, kort(m.datum) + ', ' + m.tegen)).join('')}</div>`;
  const naar = st.wijze === 'ruil' ? match(st.ruil).naam : st.keuze;
  return `${kopTerug('Wissel regelen')}<div class="stap"><div class="matchrij">${datumBlok(cur.datum)}<div class="tekst"><strong class="naam">${esc(cur.naam)} kan niet</strong><div class="meta">${esc(cur.tegen)}</div></div>${plaats(cur)}</div>
    ${tabs('wijze', kan.length ? [['vervang', 'Vervanger'], ['ruil', 'Ruilen']] : [['vervang', 'Vervanger']], st.wijze)}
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
    <div class="actie">${st.beheer ? `<a class="knop vol breed" id="bevestig" data-actie="bevestig" href="${esc(formulier(w))}" target="_blank" rel="noopener">Bevestigen</a>` : `<p class="meta">Er verandert nog niets. De beheerder bevestigt de wissel.</p>
    <a class="knop attentie breed" id="stuur" href="https://wa.me/?text=${encodeURIComponent(st.tekst)}" target="_blank" rel="noopener">Vraag het in de oudergroep</a>${kopieerKnop('breed')}`}</div>`;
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
  if (['wissel', 'nakijken'].includes(st.scherm) && !(match(st.datum)?.datum >= nu)) st.scherm = 'rooster';
  app.innerHTML = { rooster: thuisblad, wissel: kiezen, nakijken, klaar }[st.scherm]();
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
    case 'beheer': return zet({ beheer: true }, true);
    case 'beheer-uit': return zet({ beheer: false }, true);
    case 'wissel': {
      const kan = komend().filter(m => m.naam !== match(w).naam);
      return zet({ scherm: 'wissel', datum: w, wijze: 'vervang', keuze: vervangers(rooster, w, nu)[0].naam, ruil: (kan.find(m => m.datum > w) ?? kan.at(-1))?.datum ?? '' }, true);
    }
    case 'wijze': return zet({ wijze: w });
    case 'verder': return zet({ scherm: 'nakijken', tekst: vraag(rooster, wijzigingen(), location.origin + location.pathname), kopie: '' }, true);
    case 'terug': return history.back();
    case 'bevestig': {
      const lijst = wijzigingen();
      const tekst = bericht(rooster, lijst, location.origin + location.pathname);
      // Even wachten, zodat de link eerst zelf opent.
      setTimeout(() => { zet({ scherm: 'klaar', wissel: lijst, tekst, kopie: '', gelukt: false, laat: false }, true); volgOp(); });
      return;
    }
    case 'kopieer':
      try { await navigator.clipboard.writeText(st.tekst); zet({ kopie: 'ok' }); }
      catch { zet({ kopie: 'nee' }); getSelection().selectAllChildren(document.getElementById('bericht')); }
      return;
    case 'naar-rooster': return zet({ scherm: 'rooster', beheer: true, tab: 'rooster' }, true);
  }
});
app.addEventListener('change', e => { if (e.target.type === 'radio') zet({ [e.target.name]: e.target.value }); });

async function start() {
  try { rooster = await haal(); } catch {
    app.innerHTML = '<p class="laden">Het rooster kon niet geladen worden. Controleer je verbinding en open de pagina opnieuw.</p>';
    return;
  }
  st.beheer = location.hash === '#beheer';
  history.replaceState({ ...st }, '', location.href);
  teken();
}
// Staat de pagina nog open van eerder, haal dan het nieuwste rooster op.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !rooster) return;
  try { rooster = await haal(); } catch { return; }
  nu = vandaag();
  if (st.scherm === 'rooster') teken();
  if (st.scherm === 'klaar' && !st.gelukt) { if (isToegepast(rooster, st.wissel)) zet({ gelukt: true }); else volgOp(); }
});
start();
