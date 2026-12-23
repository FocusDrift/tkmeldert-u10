// Leest een bevestigde wissel uit de omgevingsvariabele WISSEL en past site/rooster.json aan.
// De inhoud komt van buiten: alles wordt gecontroleerd tegen het rooster zelf.
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { pasToe, alsTekst } from '../site/rooster.js';

export function leesWissel(tekst) {
  const blok = /```json\s*([\s\S]{1,2000}?)```/.exec(tekst ?? '');
  try { return JSON.parse(blok[1]); } catch { throw new Error('De wissel is niet leesbaar.'); }
}

if (process.argv[1] === import.meta.filename) {
  const pad = new URL('../site/rooster.json', import.meta.url);
  try {
    writeFileSync(pad, alsTekst(pasToe(JSON.parse(readFileSync(pad, 'utf8')), leesWissel(process.env.WISSEL))));
  } catch (e) {
    console.error(e.message);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'fout=' + e.message.replace(/[\r\n]+/g, ' ') + '\n');
    process.exit(1);
  }
}
