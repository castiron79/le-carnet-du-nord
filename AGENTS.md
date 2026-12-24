# Projektregler för Le Carnet du Nord

Vid varje ändring av appen eller Home Assistant-paketet ska agenten, inom samma
godkända arbetsflöde:

1. höja versionsnumret i `home-assistant-addon/config.yaml`;
2. lägga till en daterad post för exakt samma version i både projektets
   `CHANGELOG.md` och `home-assistant-addon/CHANGELOG.md`, som visas av Green;
3. köra bygg-, test- och releasekontroller;
4. committa och skicka den validerade versionen direkt till `main` på
   `castiron79/le-carnet-du-nord` när användaren har godkänt publiceringen;
5. verifiera GitHub-versionen efter push och rapportera committen ärligt.

Använd inte GitHub Desktop eller manuell filkopiering som normal publiceringsväg.
Om en aktiv skrivanslutning till GitHub saknas ska publiceringen stoppas med ett
tydligt fel; säg aldrig att en lokal ändring är publicerad.

Receptinnehåll publiceras separat till det privata `le-carnet-recipes` och får
inte blandas in i kodrepot.


## Krav på bildgranskning

Om ett nytt eller uppdaterat recept har bilder ska agenten generera och visa **samtliga** Hero- och stegillustrationer med captions innan publicering kan godkännas. Användaren får behålla, ta bort, lägga till och göra om dem. Efter slutgodkännande får inga bilder ändras före commit. Alla refererade bilder valideras; se `docs/ILLUSTRATIONS.md`. Ändringar i kod och instruktioner måste även uppdatera relevanta tester och changelog enligt ovan.


## Synkronisering av ägar- och gästskill

`skills/create-le-carnet-recipe/` är enda källan för både ägarskillen (`create-le-carnet-recipe`) och gästskillen (`create-le-carnet-recipe-guest`). Vid varje ändring i receptskillen, dess referenser eller dess validatorer ska agenten i samma arbetsflöde:

1. göra ändringen i `skills/create-le-carnet-recipe/` och höja versionsnumret `*(Skillpaket vN – YYYY-MM-DD)*` i `SKILL.md`;
2. köra `npm run package:skill` (`python3 scripts/package-recipe-skill.py`) så att både ägar- och gästskillen (uppackade kataloger + `-vN.zip` + `create-le-carnet-recipe-guest-latest.zip`) genereras synkroniserat;
3. uppdatera den installerade Antigravity-skillen `create-le-carnet-recipe` från `skills/create-le-carnet-recipe/`;
4. verifiera med `npm run validate:release`, som stoppar om ägar- och gästskill inte är i exakt synk.
