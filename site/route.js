// Links bij een match, gemaakt uit matchinfo.json.
const adres = i => i.straat + ', ' + i.gemeente;

// Zonder huisnummer geen route: die zou ergens in de straat uitkomen.
export const routes = i => (/\d/.test(i.straat) ? {
  maps: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(adres(i)),
  waze: 'https://waze.com/ul?' + (i.punt ? 'll=' + i.punt : 'q=' + encodeURIComponent(adres(i))) + '&navigate=yes'
} : null);
export const bondpagina = i => 'https://www.voetbalvlaanderen.be/wedstrijd/' + i.bond;
