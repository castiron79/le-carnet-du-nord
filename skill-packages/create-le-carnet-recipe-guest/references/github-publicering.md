# Publicering av gästrecept till inkorgen på GitHub

Målarkivet för gästrecept till Le Carnet du Nord är det privata inkorgs-repot `castiron79/le-carnet-inbox` på grenen `main`.

Gästskillen skapar enbart **nya** recept. Befintliga recept i huvudarkivet kan aldrig ändras eller skrivas över via inkorgen.

## Välj publiceringsväg

1. Om GitHub-anslutningen är tillgänglig i den aktuella sessionen ska den användas direkt. Kräv då aldrig en lokal klon.
2. Om GitHub-anslutningen saknas ska du säga att användaren behöver aktivera sin GitHub-anslutning i den aktuella sessionen.
3. Använd `scripts/publish-recipe.mjs` endast i en lokal terminalmiljö där en riktig Git-klon av `castiron79/le-carnet-inbox` redan finns.

När användaren uttryckligen ber att publicera:

1. Kontrollera att receptet har status `published`; ändra aldrig från `review` utan användarens uttryckliga godkännande.
2. Kör receptvalidatorn (`node scripts/validate-recipe.mjs <receptmapp>`). Alla fel måste vara lösta.
3. Beräkna SHA-256 för varje fil i receptpaketet direkt efter lyckad validering. Från denna punkt är paketet låst: ingen text, metadata, mängd, makro eller bild får regenereras, räknas om eller formateras om.
4. Kontrollera med läsoperationer att `castiron79/le-carnet-inbox` (`main`) är åtkomligt, att katalogen `recipes/<recept-id>/` **inte** redan finns i inkorgen och att `<recept-id>` inte redan är listat som publicerat i `PROCESSED.md`. Om det redan finns: stoppa och föreslå ett nytt unikt receptnamn/slug istället för att skriva över.
5. Skicka hela den nya katalogen under `recipes/<recept-id>/` (`recipe.md`, `hero.webp`, `timers.json`, valfri `quantities.json` samt valfri `illustrations.json` med stegbilder).
6. Använd GitHub-anslutningens blob-, tree-, commit- och ref-funktioner när paketet innehåller binära bilder. Skapa blobbar direkt från de låsta filbytesen, bygg ett träd ovanpå aktuell `main`, skapa en enda commit med meddelandet `Nytt gästrecept: <recept-id>` och flytta `main` med fast-forward. Ändra aldrig `PROCESSED.md`, `README.md` eller andra mappar under `recipes/`.
7. Rapportera den skapade Git-revisionen och berätta för användaren att Le Carnets automatiska sluss kontrollerar, importerar och synkar ut det nya receptet till alla Home Assistant Green-enheter inom cirka 10–15 minuter (status loggas i `PROCESSED.md`). Använd aldrig force-push.

Använd aldrig en skrivoperation före användarens uttryckliga publiceringsgodkännande. En begäran om granskning eller ändring ger inte publiceringstillstånd.

## Bildgranskningsgrind

Alla föreslagna stegbilder samt Hero ska visas för användaren och vara uttryckligen godkända innan paketet hash-låses och skickas. När användaren väljer att lägga till, ta bort eller göra om en bild måste hela den uppdaterade uppsättningen granskas på nytt. `illustrations.json`, bilder och captions ingår i exakt samma byte-låsta publiceringscommit. Skapa aldrig en ny bild efter låsningen.

## Obligatorisk timerkontroll

Granska alla steg och inkludera `timers.json` i samma receptmapp som övriga filer. Kör den aktuella validatorn före låsning av publiceringspaketet; den stoppar saknat manifest och saknade uttryckliga stegtider. Publicera även timerfilen med exakt de validerade filbytesen.

## Paketkontroll

Läs `recipe-files.md`. Endast godkända receptfiler och refererade bilder får ingå. Validatorn avvisar okända filer, länkar, underkataloger och felaktiga bildformat före publicering. Förvara granskningsunderlag och originalbilder utanför paketet. Använd `hero.webp` för huvudbilden.
