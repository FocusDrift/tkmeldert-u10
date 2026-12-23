# Fruit & was

Rooster voor fruit en was, als eenvoudige site zonder server.

## Een wissel vragen

Tik bij je match op **Wissel**, kies wie je wil vragen en stuur het bericht naar de oudergroep. Het rooster verandert dan nog niet.

De uitlegvideo (`site/uitleg-wissel.mp4`) toont deze schermen. Verandert het wisselscherm, maak dan ook een nieuwe video.

## Een wissel bevestigen

1. Open de site en tik onderaan op **Beheer**.
2. Tik op **Wissel** bij de match, kies een ruil of een vervanger en kijk na.
3. Tik op **Bevestigen**. Er opent een ingevuld formulier: verstuur het met de groene knop.

De site past zich daarna binnen enkele minuten aan. Alleen formulieren van de eigenaar van deze repo worden verwerkt.

## Het rooster met de hand aanpassen

Alles staat in [`site/rooster.json`](site/rooster.json), één match per regel: datum, thuis of uit, tegenstander en naam. `niveau` (reeks) en `psd` (nummer van de match in ProSoccerData) zijn optioneel. Het nummer wordt nu niet getoond, maar blijft bewaard voor een latere link. Na het opslaan wordt de site vanzelf bijgewerkt. Bij een fout in het bestand blijft de vorige versie online.

## Agenda

Bij elke publicatie maakt `scripts/maak-agenda.mjs` per speler een agenda (`agenda/<naam>.ics`). Wie daarop geabonneerd is, volgt wissels vanzelf.

## Privacy

Deze repo en de site zijn openbaar. Gebruik alleen voornamen. Zet nergens familienamen, telefoonnummers, namen van ouders of redenen van afwezigheid, ook niet in een formulier of bij een aanpassing.

## Testen

`node --test`
