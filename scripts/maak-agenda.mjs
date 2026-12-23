// Maakt voor elke speler site/agenda/<naam>.ics. Draait bij elke publicatie.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { bestand, ics } from '../site/agenda.js';

const site = new URL('../site/', import.meta.url);
const rooster = JSON.parse(readFileSync(new URL('rooster.json', site), 'utf8'));
mkdirSync(new URL('agenda/', site), { recursive: true });
for (const naam of rooster.spelers) writeFileSync(new URL('agenda/' + bestand(naam), site), ics(rooster, naam, 'https://u10.firstservices.be/'));
