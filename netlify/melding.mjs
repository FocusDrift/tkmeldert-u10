import { kort, wisselTitel } from '../site/rooster.js';

const DAG = 24 * 60 * 60 * 1000;

// Niet twee keer voor dezelfde wissel en hoogstens vijf per dag, want iedereen met de link kan een aanvraag insturen.
export const magMelden = (alles, sleutel, nu = Date.now()) => {
  const recent = alles.filter(a => a.gemeld && nu - Date.parse(a.gemeld) < DAG);
  return recent.length < 5 && !recent.some(a => a.id.startsWith(sleutel + '@'));
};

export const meldtekst = (wissel, link, test) => (test ? 'TEST\n' : '') + 'Wissel aangevraagd\n\n'
  + wisselTitel(wissel) + '\n' + (wissel.length === 1 ? wissel[0].naar + ' doet een extra beurt.\n' : '')
  + wissel.map(w => kort(w.datum) + ': ' + w.van + ' wordt ' + w.naar).join('\n')
  + '\n\nGoedkeuren: ' + link + '#beheer';

// De sleutel van de bot staat enkel als geheime instelling bij Netlify. De eerste die de bot start of aanschrijft, krijgt de meldingen.
export async function meld(sleutel, instellingen, tekst) {
  const bot = async (wat, inhoud) => {
    const r = await fetch('https://api.telegram.org/bot' + sleutel + '/' + wat, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(inhoud), signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) throw new Error('Telegram ' + wat + ' ' + r.status);
    return (await r.json()).result;
  };
  let naar = await instellingen.get('telegram', { type: 'json' });
  if (!naar) {
    const berichten = await bot('getUpdates', { allowed_updates: ['message'] });
    const start = berichten.find(u => u.message?.chat.type === 'private');
    if (!start) {
      const [wie, haak] = await Promise.all([bot('getMe', {}), bot('getWebhookInfo', {})]);
      throw new Error('Geen startbericht. Naam klopt: ' + (wie.first_name === 'U10 Wissels') + ', berichten: ' + berichten.length + ', webhook: ' + Boolean(haak.url) + ', wachtend: ' + haak.pending_update_count);
    }
    naar = { chat: start.message.chat.id };
    await instellingen.setJSON('telegram', naar);
  }
  await bot('sendMessage', { chat_id: naar.chat, text: tekst, link_preview_options: { is_disabled: true } });
}
