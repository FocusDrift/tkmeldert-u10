// Regels voor het rooster. Gebruikt door de site en door de controle in de repo.

const MAAND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const DAG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

export const dag = d => String(Number(d.slice(8)));
const mnd = d => Number(d.slice(5, 7)) - 1;
export const maand = d => MAAND[mnd(d)];
export const maandKort = d => KORT[mnd(d)];
export const kort = d => dag(d) + ' ' + maandKort(d);
export const lang = d => DAG[new Date(d + 'T12:00:00Z').getUTCDay()] + ' ' + dag(d) + ' ' + maand(d);
// De matchen op woensdag zijn voor de Jeugdcup.
export const beker = m => new Date(m.datum + 'T12:00:00Z').getUTCDay() === 3;
export const beurten = n => (n === 1 ? '1 beurt' : n + ' beurten');
export const plek = m => (m.plaats === 'thuis' ? 'thuis tegen ' : 'uit bij ') + m.tegen;

// De truitjes gaan terug op een training vóór de eerstvolgende match. Na de laatste match is er geen.
export const terugTegen = (rooster, datum) => rooster.matchen.find(m => m.datum > datum);

// Vandaag in Belgische tijd, als JJJJ-MM-DD.
export const vandaag = (nu = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(nu);

export const aantal = (matchen, naam) => matchen.filter(m => m.naam === naam).length;

// Minst beurten eerst, dan wie het langst geleden aan de beurt was.
// Wie de komende match ervoor of erna al heeft, komt achteraan.
export function vervangers({ spelers, matchen }, datum, nu) {
  const i = matchen.findIndex(m => m.datum === datum);
  const buren = [matchen[i - 1], matchen[i + 1]].filter(m => m && m.datum >= nu).map(m => m.naam);
  return spelers
    .filter(naam => naam !== matchen[i].naam)
    .map(naam => {
      const van = matchen.filter(m => m.naam === naam);
      return {
        naam,
        tel: van.length,
        laatst: van.filter(m => m.datum < datum).at(-1)?.datum ?? '',
        buur: buren.includes(naam)
      };
    })
    .sort((a, b) => a.buur - b.buur || a.tel - b.tel || a.laatst.localeCompare(b.laatst));
}

// Een wissel is een lijst van 1 (vervanger) of 2 (ruil) wijzigingen: { datum, van, naar }.
// Geeft een nieuw rooster terug, of gooit een fout met een duidelijke uitleg.
export function pasToe(rooster, wijzigingen) {
  if (!Array.isArray(wijzigingen) || wijzigingen.length < 1 || wijzigingen.length > 2) throw new Error('De wissel is niet leesbaar.');
  const matchen = rooster.matchen.map(m => ({ ...m }));
  const gezien = new Set();
  for (const w of wijzigingen) {
    const m = matchen.find(x => x.datum === w?.datum);
    if (!m || gezien.has(m.datum)) throw new Error('Een datum in de wissel staat niet in het rooster.');
    gezien.add(m.datum);
    if (!rooster.spelers.includes(w.naar)) throw new Error('Een naam in de wissel staat niet in de spelerslijst.');
    if (m.naam !== w.van) throw new Error('Het rooster is intussen veranderd voor ' + kort(m.datum) + '. Open de site opnieuw en regel de wissel nog eens.');
    if (w.naar === w.van) throw new Error('De wissel verandert niets.');
    m.naam = w.naar;
    m.gewisseld = true;
  }
  if (wijzigingen.length === 2) {
    const [a, b] = wijzigingen;
    if (a.van !== b.naar || a.naar !== b.van) throw new Error('De ruil klopt niet.');
  }
  return { ...rooster, matchen };
}

export const isToegepast = (rooster, wijzigingen) =>
  wijzigingen.every(w => rooster.matchen.find(m => m.datum === w.datum)?.naam === w.naar);

export function bericht(rooster, wijzigingen, link) {
  const [a, b] = wijzigingen;
  const m = d => rooster.matchen.find(x => x.datum === d);
  const regel = w => lang(w.datum) + ': ' + w.naar + ' (' + plek(m(w.datum)) + ')';
  return 'Wissel fruit + was\n\n' + (b
    ? a.van + ' en ' + a.naar + ' ruilen van beurt.\n' + regel(a) + '\n' + regel(b)
    : a.naar + ' neemt over van ' + a.van + ' op ' + lang(a.datum) + ' (' + plek(m(a.datum)) + '). Bedankt, ' + a.naar + '!')
    + '\n\nRooster: ' + link;
}

// Wat een ouder in de groep vraagt. Er verandert nog niets aan het rooster.
export function vraag(rooster, [a, b], link) {
  const m = d => lang(d) + ' (' + plek(rooster.matchen.find(x => x.datum === d)) + ')';
  return a.van + ' kan niet op ' + m(a.datum) + '.\n\n' + (b
    ? a.naar + ', kunnen we ruilen? Dan doet ' + a.van + ' fruit en was op ' + m(b.datum) + '.'
    : a.naar + ', kan jij fruit en was overnemen?')
    + '\n\nRooster: ' + link;
}

// Korte titel van een aangevraagde wissel.
export const wisselTitel = ([a, b]) => (b ? a.van + ' ruilt met ' + a.naar : a.naar + ' vervangt ' + a.van);

// Eén match per regel, zodat het bestand makkelijk met de hand aan te passen blijft.
export const alsTekst = r =>
  '{\n  "spelers": [' + r.spelers.map(s => JSON.stringify(s)).join(', ') + '],\n  "matchen": [\n'
  + r.matchen.map(m => '    { ' + Object.entries(m).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(', ') + ' }').join(',\n')
  + '\n  ]\n}\n';
