// Agenda per speler: een abonnement (.ics) dat bij elke publicatie opnieuw gemaakt wordt.
import { lang, plek, terugTegen } from './rooster.js?v=1';

export const bestand = naam => naam.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase() + '.ics';
export const beurtenVan = (rooster, naam) => rooster.matchen.filter(m => m.naam === naam);

const kaal = d => d.replaceAll('-', '');
const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const uitleg = m => 'Match ' + plek(m) + '. Breng fruit mee en was de truitjes.';
const terug = (rooster, m) => { const v = terugTegen(rooster, m.datum); return ' Geef ze gewassen terug op ' + (v ? 'een training vóór ' + lang(v.datum) : 'de volgende training') + '.'; };

// 18 uur Belgische tijd, als UTC. Houdt rekening met zomertijd.
const avond = d => {
  const uur = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', hour: '2-digit', hour12: false }).format(new Date(d + 'T12:00:00Z')));
  return kaal(d) + 'T' + String(18 - (uur - 12)).padStart(2, '0');
};

const esc = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
// Regels van hoogstens 75 bytes, zoals de standaard vraagt.
const vouw = r => {
  const delen = [''];
  for (const c of r) {
    if (new TextEncoder().encode(delen.at(-1) + c).length > 74) delen.push(' ');
    delen[delen.length - 1] += c;
  }
  return delen.join('\r\n');
};

export function ics(rooster, naam, link, nu = new Date()) {
  const stempel = 'DTSTAMP:' + nu.toISOString().replace(/[-:]|\.\d+/g, '');
  const id = bestand(naam).slice(0, -4);
  const item = (uid, titel, m, tijd) => ['BEGIN:VEVENT', `UID:${uid}@u10.firstservices.be`, stempel, ...tijd, 'SUMMARY:' + esc(titel), 'DESCRIPTION:' + esc(uitleg(m) + terug(rooster, m) + '\nRooster: ' + link), 'TRANSP:TRANSPARENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TK Meldert U10//Fruit en was//NL', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + esc('Fruit & was, ' + naam), 'X-WR-TIMEZONE:Europe/Brussels', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
    ...beurtenVan(rooster, naam).flatMap(m => {
      const h = plus(m.datum, -2);
      return [
        ...item(`${m.datum}-${id}`, 'Fruit en was: ' + naam, m, ['DTSTART;VALUE=DATE:' + kaal(m.datum), 'DTEND;VALUE=DATE:' + kaal(plus(m.datum, 1))]), 'END:VEVENT',
        ...item(`${m.datum}-${id}-herinnering`, `Herinnering: ${naam} doet fruit en was op ${lang(m.datum)}`, m, [`DTSTART:${avond(h)}0000Z`, `DTEND:${avond(h)}1500Z`]),
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Fruit en was', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'
      ];
    }), 'END:VCALENDAR', ''].map(vouw).join('\r\n');
}

// Eén beurt, ingevuld in Google Agenda. Verandert niet mee bij een wissel.
export const googleBeurt = (rooster, m, link) => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
  action: 'TEMPLATE', text: 'Fruit en was: ' + m.naam, dates: kaal(m.datum) + '/' + kaal(plus(m.datum, 1)), details: uitleg(m) + terug(rooster, m) + '\nRooster: ' + link
});
export const googleAbonnement = url => 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(url.replace(/^https?/, 'webcal'));
