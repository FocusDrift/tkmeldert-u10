// Maakt testsite/: een kopie van de site met een eigen lijst aanvragen.
// Goedkeuren opent een formulier met de titel 'Test wissel'. Dat telt niet voor het echte rooster (zie site.yml),
// de testversie leest die formulieren zelf en past enkel haar eigen rooster aan.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const uit = new URL('../testsite/', import.meta.url);
rmSync(uit, { recursive: true, force: true });
cpSync(new URL('../site/', import.meta.url), uit, { recursive: true });

const pas = (bestand, ...vervang) => {
  const pad = new URL(bestand, uit);
  let t = readFileSync(pad, 'utf8');
  for (const [van, naar] of vervang) {
    if (t.split(van).length !== 2) throw new Error('Niet precies één keer gevonden in ' + bestand + ': ' + van);
    t = t.replace(van, () => naar);
  }
  writeFileSync(pad, t);
};
pas('app.js',
  ['https://tkmeldert-u10.netlify.app/aanvragen', '/aanvragen-test'],
  ["const titel = 'Wissel '", "const titel = 'Test wissel '"],
  ['tekst: vraag(', "tekst: 'TEST, dit is geen echte vraag.\\n\\n' + vraag("],
  ['const tekst = bericht(', "const tekst = 'TEST, dit is geen echte wissel.\\n\\n' + bericht("]);
pas('index.html',
  ["connect-src 'self' https://tkmeldert-u10.netlify.app;", "connect-src 'self' https://api.github.com;"],
  ['<title>', '<title>TEST '],
  ['<body>', '<body>\n<p class="testbalk"><strong>Testversie.</strong> Het echte rooster verandert hier niet. Stuur geen testbericht naar de oudergroep.</p>'],
  ['<script type="module" src="app.js', '<script type="module" src="testversie.js"></script>\n<script type="module" src="app.js']);
writeFileSync(new URL('style.css', uit), readFileSync(new URL('style.css', uit), 'utf8') + '.testbalk{max-width:560px;margin:0 auto;padding:10px 16px;background:var(--oranje);font-size:14px;line-height:1.4}\n');
writeFileSync(new URL('testversie.js', uit), `import { pasToe } from './rooster.js?v=1';
// Leest de goedgekeurde testwissels en past ze toe op de kopie van het rooster.
const echt = window.fetch.bind(window);
window.fetch = async (url, opties) => {
  const r = await echt(url, opties);
  if (!String(url).startsWith('rooster.json') || !r.ok) return r;
  let rooster = await r.json();
  try {
    const i = await echt('https://api.github.com/repos/FocusDrift/tkmeldert-u10/issues?creator=FocusDrift&state=open&sort=created&direction=asc&per_page=100');
    if (i.ok) for (const { title, body } of await i.json()) {
      if (!title.startsWith('Test wissel ')) continue;
      try { rooster = pasToe(rooster, JSON.parse(/\`\`\`json\\s*([\\s\\S]{1,2000}?)\`\`\`/.exec(body)[1])); } catch { /* past niet meer */ }
    }
  } catch { /* GitHub niet bereikbaar */ }
  return Response.json(rooster);
};
`);
