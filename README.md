# Fruit & was

Rooster voor fruit en was, als eenvoudige site zonder server.

## Een wissel vragen

Tik bij je match op **Wissel**, kies wie je wil vragen en stuur het bericht naar de oudergroep. Het rooster verandert dan nog niet. De aanvraag komt ook in de lijst onder **Beheer**.

De uitlegvideo (`site/uitleg-wissel.mp4`) toont deze schermen. Verandert het wisselscherm, maak dan ook een nieuwe video.

## Een wissel bevestigen

1. Open de site en tik onderaan op **Beheer**. Staat de wissel in de lijst, tik dan op **Goedkeuren** en ga naar stap 3.
2. Anders: tik op **Wissel** bij de match, kies een ruil of een vervanger en kijk na.
3. Na **Goedkeuren** of **Bevestigen** opent een ingevuld formulier: verstuur het met de groene knop.

De site past zich daarna binnen enkele minuten aan. Alleen formulieren van de eigenaar van deze repo worden verwerkt.

## Het rooster met de hand aanpassen

Alles staat in [`site/rooster.json`](site/rooster.json), één match per regel: datum, thuis of uit, tegenstander en naam. `niveau` (reeks) en `psd` (nummer van de match in ProSoccerData) zijn optioneel. Het nummer wordt nu niet getoond, maar blijft bewaard voor een latere link. Een match op woensdag krijgt vanzelf de stijl van de Jeugdcup. Na het opslaan wordt de site vanzelf bijgewerkt. Bij een fout in het bestand blijft de vorige versie online.

## Uur en adres

[`site/matchinfo.json`](site/matchinfo.json) bevat per datum het uur, het adres en het nummer van de wedstrijd bij Voetbal Vlaanderen (`bond`). Neem alles over zoals de bond het geeft en vul zelf niets aan. Zonder huisnummer toont de site geen routeknoppen. `punt` (coördinaten voor Waze) is optioneel. Zet `"onzeker": true` bij een match als het uur misschien niet klopt: dan verdwijnt het uur en verwijst de site naar ProSoccerData. `nagekeken` is de dag waarop alle gegevens het laatst vergeleken zijn.

Wordt een match verplaatst, pas de datum dan in beide bestanden aan.

## Agenda

Bij elke publicatie maakt `scripts/maak-agenda.mjs` per speler een agenda (`agenda/<naam>.ics`). Wie daarop geabonneerd is, volgt wissels vanzelf.

## Aanvragen

GitHub Pages kan niets bewaren. Een kleine functie bij Netlify (`netlify/functions/aanvragen.mjs`) houdt de aanvragen bij: enkel datums, voornamen en tijdstip, zonder vrije tekst. Bij een nieuwe aanvraag stuurt ze de beheerder een melding via Telegram; de sleutel van die bot staat enkel als geheime instelling bij Netlify (`TELEGRAM_BOT_TOKEN`), nooit in deze repo. Valt ze uit, dan werkt de rest van de site gewoon verder.

Op https://tkmeldert-u10.netlify.app staat een testversie met een eigen lijst (`scripts/maak-testversie.mjs`). Een push naar deze repo past Netlify niet aan, dat gebeurt apart.

## Privacy

Deze repo en de site zijn openbaar. Gebruik alleen voornamen. Zet nergens familienamen, telefoonnummers, namen van ouders of redenen van afwezigheid, ook niet in een formulier of bij een aanpassing.

## Testen

`node --test`
