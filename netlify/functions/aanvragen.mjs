import { getStore } from '@netlify/blobs';
import { keurVorm } from '../aanvraag.mjs';
import { magMelden, meld, meldtekst } from '../melding.mjs';
import { vandaag } from '../../site/rooster.js';

const SITE = 'https://u10.firstservices.be';

const lees = async lijst => (await Promise.all((await lijst.list()).blobs.map(({ key }) => lijst.get(key, { type: 'json' })))).filter(Boolean);

export default async (req, context) => {
  // De testversie heeft een eigen lijst.
  const test = new URL(req.url).pathname === '/aanvragen-test';
  const opslag = name => getStore({ name, region: 'eu-central-1', consistency: 'strong' });
  const lijst = opslag(test ? 'test' : 'live');
  const kop = { 'cache-control': 'no-store', 'access-control-allow-origin': SITE, 'x-robots-tag': 'noindex' };
  const nu = vandaag();

  if (req.method === 'GET') {
    const { blobs } = await lijst.list();
    const alles = await Promise.all(blobs.map(async ({ key }) => {
      const a = await lijst.get(key, { type: 'json' });
      if (a && a.wissel.every(w => w.datum >= nu)) return a;
      if (a) await lijst.delete(key); // de match is voorbij
      return null;
    }));
    return Response.json(alles.filter(Boolean).sort((a, b) => b.tijd.localeCompare(a.tijd)), { headers: kop });
  }

  const tekst = await req.text();
  let vraag = null;
  try { if (tekst.length < 500) vraag = JSON.parse(tekst); } catch { /* niet leesbaar */ }
  const r = await fetch(SITE + '/rooster.json');
  if (!r.ok) return new Response(null, { status: 502, headers: kop });
  const ok = keurVorm(await r.json(), vraag, nu);
  if (!ok) return new Response(null, { status: 400, headers: kop });
  const bot = Netlify.env.get('TELEGRAM_BOT_TOKEN');
  const alles = await lees(lijst);
  const melden = bot && magMelden(alles, ok.sleutel);
  const tijd = new Date().toISOString();
  const id = ok.sleutel + '@' + tijd;
  // Wanneer er laatst een melding over deze wissel vertrok, enkel gezet als dat lukte.
  const gemeld = alles.find(a => a.id.startsWith(ok.sleutel + '@'))?.gemeld;
  await lijst.setJSON(ok.sleutel, { id, tijd, wissel: ok.wissel, gemeld });
  // De aanvraag is bewaard. Lukt de melding niet, dan staat ze nog altijd in de lijst.
  if (melden) {
    const klaar = meld(bot, opslag('instellingen'), meldtekst(ok.wissel, test ? 'https://tkmeldert-u10.netlify.app/' : SITE + '/', test))
      .then(async () => { await lijst.setJSON(ok.sleutel, { id, tijd, wissel: ok.wissel, gemeld: tijd }); return 'verstuurd'; })
      .catch(e => { console.error('Geen melding:', e.message); return e.message; });
    if (test) return Response.json({ melding: await klaar }, { headers: kop });
    context.waitUntil(klaar);
  }
  return new Response(null, { status: 204, headers: kop });
};

export const config = {
  path: ['/aanvragen', '/aanvragen-test'],
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
