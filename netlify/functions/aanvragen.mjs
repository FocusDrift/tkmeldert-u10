import { getStore } from '@netlify/blobs';
import { keurVorm } from '../aanvraag.mjs';
import { vandaag } from '../../site/rooster.js';

const SITE = 'https://u10.firstservices.be';

export default async req => {
  // De testversie heeft een eigen lijst.
  const test = new URL(req.url).pathname === '/aanvragen-test';
  const lijst = getStore({ name: test ? 'test' : 'live', region: 'eu-central-1', consistency: 'strong' });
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
  const tijd = new Date().toISOString();
  await lijst.setJSON(ok.sleutel, { id: ok.sleutel + '@' + tijd, tijd, wissel: ok.wissel });
  return new Response(null, { status: 204, headers: kop });
};

export const config = {
  path: ['/aanvragen', '/aanvragen-test'],
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
