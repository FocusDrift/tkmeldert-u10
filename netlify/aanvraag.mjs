// Controleert een aangevraagde wissel. Er komt enkel door wat in het rooster staat: datums en voornamen, nooit vrije tekst.
// Geeft { sleutel, wissel } terug of null. Dezelfde wissel krijgt altijd dezelfde sleutel, zo kan de lijst niet eindeloos groeien.
export function keurVorm(rooster, wissel, vandaag) {
  if (!Array.isArray(wissel) || wissel.length < 1 || wissel.length > 2) return null;
  const datums = new Set(rooster.matchen.filter(m => m.datum >= vandaag).map(m => m.datum));
  const schoon = [];
  for (const w of wissel) {
    if (!datums.has(w?.datum) || !rooster.spelers.includes(w.van) || !rooster.spelers.includes(w.naar) || w.van === w.naar) return null;
    schoon.push({ datum: w.datum, van: w.van, naar: w.naar });
  }
  const [a, b] = schoon;
  if (b && (a.datum === b.datum || a.van !== b.naar || a.naar !== b.van)) return null;
  return { sleutel: schoon.map(w => [w.datum, w.van, w.naar].join('.')).join('_'), wissel: schoon };
}
