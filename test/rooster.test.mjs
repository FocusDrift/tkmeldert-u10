import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vervangers, pasToe, alsTekst, bericht, vraag, terugTegen, vandaag, lang, isToegepast, beker } from '../site/rooster.js';
import { leesWissel } from '../scripts/verwerk-wissel.mjs';
import { routes, bondpagina } from '../site/route.js';
import { ics, bestand, googleBeurt } from '../site/agenda.js';

const tekst = readFileSync(new URL('../site/rooster.json', import.meta.url), 'utf8');
const echt = JSON.parse(tekst);
// Vast voorbeeld, zodat de tests blijven kloppen na een echte wissel.
const r = {
  spelers: ['Ann', 'Bo', 'Cas', 'Dirk'],
  matchen: [['2026-09-05', 'Ann'], ['2026-09-12', 'Bo'], ['2026-09-19', ''], ['2027-01-09', 'Cas'], ['2027-01-16', 'Ann'], ['2027-01-23', 'Dirk']]
    .map(([datum, naam], i) => ({ datum, plaats: i % 2 ? 'uit' : 'thuis', tegen: 'Ploeg ' + i, naam }))
};

test('rooster.json klopt', () => {
  const datums = echt.matchen.map(m => m.datum);
  assert.deepEqual(datums, [...new Set(datums)].sort());
  for (const s of echt.spelers) assert.match(s, /^\p{L}+$/u, 'alleen voornamen');
  for (const m of echt.matchen) {
    assert.match(m.datum, /^\d{4}-\d\d-\d\d$/);
    assert.ok(['thuis', 'uit'].includes(m.plaats));
    assert.ok(['', 'Trainer', ...echt.spelers].includes(m.naam), m.datum); // de trainer telt niet mee als speler
    assert.deepEqual(Object.keys(m).filter(k => !['datum', 'plaats', 'tegen', 'naam', 'gewisseld', 'niveau', 'psd'].includes(k)), []);
    assert.ok(!('niveau' in m) || ['Interprovinciaal', 'Provinciaal 2'].includes(m.niveau));
    assert.ok(!('psd' in m) || Number.isInteger(m.psd));
  }
});
test('matchinfo.json klopt met het rooster', () => {
  const { nagekeken, matchen } = JSON.parse(readFileSync(new URL('../site/matchinfo.json', import.meta.url), 'utf8'));
  assert.match(nagekeken, /^\d{4}-\d\d-\d\d$/);
  const datums = echt.matchen.map(m => m.datum);
  for (const [d, i] of Object.entries(matchen)) {
    assert.ok(datums.includes(d), d);
    assert.match(i.uur, /^([01]\d|2[0-3]):[0-5]\d$/);
    assert.match(i.gemeente, /^\d{4} \p{L}/u);
    assert.ok(i.straat && Number.isInteger(i.bond));
    assert.ok(!('punt' in i) || /^\d+\.\d+,\d+\.\d+$/.test(i.punt));
    assert.deepEqual(Object.keys(i).filter(k => !['uur', 'straat', 'gemeente', 'bond', 'punt', 'onzeker'].includes(k)), []);
  }
});
test('routelinks', () => {
  const i = { straat: 'Dorp 5', gemeente: '9310 Meldert', bond: 12 };
  assert.deepEqual(routes(i), { maps: 'https://www.google.com/maps/dir/?api=1&destination=Dorp%205%2C%209310%20Meldert', waze: 'https://waze.com/ul?q=Dorp%205%2C%209310%20Meldert&navigate=yes' });
  assert.equal(routes({ ...i, punt: '51.1,4.2' }).waze, 'https://waze.com/ul?ll=51.1,4.2&navigate=yes');
  assert.equal(routes({ ...i, straat: 'Dorp' }), null);
  assert.equal(bondpagina(i), 'https://www.voetbalvlaanderen.be/wedstrijd/12');
});
test('opslaan verandert niets aan de rest', () => assert.deepEqual(JSON.parse(alsTekst(echt)), echt));
test('voorstel: minst beurten eerst, dan langst geleden, buren achteraan', () =>
  assert.deepEqual(vervangers(r, '2027-01-16', '2026-12-23').map(s => s.naam), ['Bo', 'Dirk', 'Cas']));
test('vervanger', () => {
  const w = [{ datum: '2027-01-16', van: 'Ann', naar: 'Bo' }];
  const n = pasToe(r, w);
  assert.deepEqual([n.matchen[4].naam, n.matchen[4].gewisseld, r.matchen[4].naam], ['Bo', true, 'Ann']);
  assert.ok(isToegepast(n, w) && !isToegepast(r, w));
  assert.match(bericht(r, w, 'https://x'), /^Wissel fruit \+ was\n\nBo neemt over van Ann op zaterdag 16 januari \(thuis tegen Ploeg 4\)\. Bedankt, Bo!\n\nRooster: https:\/\/x$/);
});
test('ruil', () => {
  const n = pasToe(r, [{ datum: '2027-01-16', van: 'Ann', naar: 'Dirk' }, { datum: '2027-01-23', van: 'Dirk', naar: 'Ann' }]);
  assert.deepEqual(n.matchen.slice(4).map(m => m.naam), ['Dirk', 'Ann']);
});
test('vraag aan de oudergroep', () => {
  const a = { datum: '2027-01-16', van: 'Ann', naar: 'Dirk' };
  assert.equal(vraag(r, [a], 'x'), 'Ann kan niet op zaterdag 16 januari (thuis tegen Ploeg 4).\n\nDirk, kan jij fruit en was overnemen?\n\nRooster: x');
  assert.match(vraag(r, [a, { datum: '2027-01-23', van: 'Dirk', naar: 'Ann' }], 'x'), /Dirk, kunnen we ruilen\? Dan doet Ann fruit en was op zaterdag 23 januari \(uit bij Ploeg 5\)\./);
});
test('foute wissels worden geweigerd', () => {
  const d = '2027-01-16';
  for (const w of [null, {}, [], [null], [{ datum: d, van: 'Ann', naar: 'Vreemd' }], [{ datum: d, van: 'Bo', naar: 'Cas' }], [{ datum: '2027-05-01', van: 'Ann', naar: 'Bo' }],
    [{ datum: d, van: 'Ann', naar: 'Ann' }], [{ datum: d, van: 'Ann', naar: 'Bo' }, { datum: d, van: 'Bo', naar: 'Cas' }], [{ datum: d, van: 'Ann', naar: 'Bo' }, { datum: '2027-01-23', van: 'Dirk', naar: 'Cas' }]])
    assert.throws(() => pasToe(r, w), Error, JSON.stringify(w));
});
test('wissel lezen', () => {
  assert.deepEqual(leesWissel('x\n\n```json\r\n[{"a":1}]\r\n```\n'), [{ a: 1 }]);
  for (const t of [null, '', 'hallo', '```json\n{\n```']) assert.throws(() => leesWissel(t), /niet leesbaar/);
});
test('truitjes terug tegen de volgende match', () => {
  assert.equal(terugTegen(r, '2026-09-19').datum, '2027-01-09');
  assert.equal(terugTegen(r, '2027-01-23'), undefined);
  const verplaatst = { matchen: [r.matchen[3], { ...r.matchen[4], datum: '2027-01-20' }] };
  assert.equal(terugTegen(verplaatst, '2027-01-09').datum, '2027-01-20');
  assert.match(ics(r, 'Dirk', 'x').replace(/\r\n /g, ''), /terug op de volgende training\.\\nRooster/);
});
test('datum in Belgische tijd', () => {
  assert.equal(vandaag(new Date('2027-01-09T23:30:00Z')), '2027-01-10');
  assert.equal(lang('2027-01-09'), 'zaterdag 9 januari');
});
test('enkel woensdag is een bekermatch', () =>
  assert.deepEqual(['2027-01-26', '2027-01-27', '2027-01-28', '2027-01-30'].map(datum => beker({ datum })), [false, true, false, false]));
test('agenda per speler', () => {
  const a = ics(r, 'Ann', 'https://x/', new Date('2026-12-23T08:00:00Z'));
  assert.equal(a.match(/BEGIN:VEVENT/g).length, 4);
  for (const s of ['DTSTART;VALUE=DATE:20270116', 'DTEND;VALUE=DATE:20270117', 'DTSTART:20270114T170000Z', 'DTSTAMP:20261223T080000Z']) assert.ok(a.includes(s + '\r\n'), s);
  assert.ok(ics({ matchen: [{ datum: '2027-04-10', plaats: 'uit', tegen: 'P', naam: 'Ann' }] }, 'Ann', 'x').includes('DTSTART:20270408T160000Z'), 'zomertijd');
  assert.ok(a.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
  assert.doesNotMatch(a, /[^\r]\n/);
  assert.equal(new Set(echt.spelers.map(bestand)).size, echt.spelers.length);
  assert.match(googleBeurt(r, r.matchen[4], 'x'), /dates=20270116%2F20270117/);
});

test('een aanvraag bevat enkel datums en voornamen uit het rooster', async () => {
  const { keurVorm } = await import('../netlify/aanvraag.mjs');
  const r = { spelers: ['An', 'Bo', 'Cas'], matchen: [{ datum: '2027-01-02', naam: 'An' }, { datum: '2027-01-09', naam: 'Bo' }, { datum: '2027-01-16', naam: 'Cas' }] };
  const ruil = [{ datum: '2027-01-09', van: 'Bo', naar: 'Cas' }, { datum: '2027-01-16', van: 'Cas', naar: 'Bo' }];
  const goed = keurVorm(r, [{ ...ruil[0], reden: 'ziek' }, ruil[1]], '2027-01-05');
  assert.deepEqual(goed, { sleutel: '2027-01-09.Bo.Cas_2027-01-16.Cas.Bo', wissel: ruil });
  for (const fout of [null, {}, [], [null], [...ruil, ruil[0]], [{ datum: '2027-01-02', van: 'An', naar: 'Bo' }], [{ datum: '2027-01-09', van: 'Bo', naar: 'x' }], [ruil[0], ruil[0]], [ruil[0], { datum: '2027-01-16', van: 'Cas', naar: 'An' }]])
    assert.equal(keurVorm(r, fout, '2027-01-05'), null);
});
