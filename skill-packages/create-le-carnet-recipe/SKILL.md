---
name: create-le-carnet-recipe
description: Skapa, bearbeta, paketera och validera svenska recept för Le Carnet du Nord med bilder. Använd automatiskt när användaren beskriver, klistrar in, diskuterar, ändrar eller godkänner ett recept i Le Carnet-sammanhang, även utan att uttryckligen be om skillen. Omvandla receptunderlaget till ett komplett granskningsutkast med makron, tider, fransk restaurangtitel, klassificering, allergener och bild; publicera aldrig utan separat uttryckligt godkännande.
---

# Skapa Le Carnet-recept

## Automatisk aktivering och standardsvar

- Behandla varje recept, råvarulista, maträttsidé eller fortsättning på en receptdiskussion i ett Le Carnet-projekt som en begäran att köra hela arbetsflödet.
- Användaren behöver inte skriva "använd skillen", "enligt mina vanliga instruktioner" eller räkna upp vilka receptfält som behövs.
- Börja omedelbart skapa eller uppdatera det kompletta granskningsutkastet. Kommentera, beröm, sammanfatta eller bekräfta inte bara receptet.
- Presentera receptets fullständiga redaktionella innehåll i chatten så att användaren kan granska och begära ändringar innan publicering.
- Om ingen användbar huvudbild har bifogats och bildgenerering finns tillgänglig, skapa automatiskt en fotorealistisk `hero.webp`-bild av den färdiga rätten i Le Carnets nordiskt-franska bildstil.
- Generera alltid minst en stegillustration (och gärna fler där moment, konsistens eller detalj blir tydligare med en bild) när bildgenerering finns tillgänglig, och skapa tillhörande `illustrations.json`. Endast om användaren uttryckligen ber att avstå från stegbilder får ett nytt recept sakna dem.
- Håll alltid receptet i `review` eller `draft` tills användaren separat och uttryckligen godkänner publicering.

## Arbetsflöde

Vid hämtning eller validering av ett befintligt paket via GitHub, läs hämtningsavsnittet i `references/github-publicering.md`: bilder hämtas med uttrycklig base64-kodning och avkodas till ursprungliga bytes.

1. Läs `references/recipe-schema.md` innan du skapar eller ändrar recept.
   Om användaren vill uppdatera ett befintligt recept ska du även läsa och följa `references/uppdatera-befintligt-recept.md` innan något utkast skapas.
2. Samla receptets råvaror, råvikter, portioner, tider och separata bilder. Fråga endast efter uppgifter som blockerar en rimlig beräkning eller säker instruktion.
3. Välj dominant `protein_group`, `carb_group` och `meal_type` från de fasta listorna (`protein_group`: `nötkött`, `fläskkött`, `lamm`, `kyckling`, `fågel`, `vilt`, `fisk`, `skaldjur`, `ägg`, `ost och mejeri`, `baljväxter`, `tofu`, `vegetariskt`, `övrigt`; `carb_group`: `pasta`, `ris`, `potatis`, `bröd`, `nudlar`, `gryn`, `baljväxter`, `lågkolhydrat`, `övrigt`; `meal_type`: `frukost`, `brunch`, `förrätt`, `lunch`, `middag`, `tillbehör`, `dessert`, `fika`). Använd aldrig kryddor, små tillbehör eller egna synonymer som `mejeri` eller `varmrätt`.
4. Skriv en tydlig svensk titel och en återhållsamt elegant, idiomatisk fransk `restaurant_title`. Bevara rättens identitet.
5. Beräkna näring från generiska råvaruvärden och råvikter. Summera hela receptet, dividera med portioner och rimlighetskontrollera energin. Hitta inte på precision; sätt `draft` om underlaget inte räcker.
6. Skapa `<slug>/recipe.md`. Kopiera/optimera en bifogad huvudbild som `hero.webp`, eller generera automatiskt huvudbilden i **hög upplösning (liggande 3:2 eller 16:10, rekommenderat 1536×1024 eller 1600×1000 px, minst 1200×800 px, WebP kvalitet 82–88, max 500 KB)** när ingen bild har bifogats och bildgenerering finns tillgänglig. Skala aldrig ner under 1200 px bredd och skala inte upp en lågupplöst bild. Använd `illustrations.json` och `step-NN-kind-XX.webp` för stegillustrationerna enligt illustrationsstandarden. Ändra aldrig källbilder destruktivt.
7. Säkerställ att de fem automatiska faktarikonerna kan visas: total tid, aktiv tid, portioner, kcal per portion och måltidstyp. De skapas av sajten från receptets metadata och ska inte levereras som separata bildfiler.
8. Planera och generera alltid minst en stegillustration (och gärna flera) för de moment, resultat eller detaljer som blir tydligare med en bild. Säkerställ att kokkärl och redskap i bilden matchar exakt vad stegtexten anger (t.ex. gryta om steget säger gryta, inte stekpanna) och håll stegbilder som WebP under 300 KB. Visa Hero och samtliga föreslagna stegillustrationer i chatten med stegnummer, bildtyp och caption. Låt användaren fritt lägga till, ta bort och göra om; visa en ny komplett översikt tills hela uppsättningen är godkänd. Ingen gräns på antal bilder.
9. Läs `references/recipe-files.md` för tillåtna paketfiler och `references/timers.md`, granska varje stegtid och skapa `timers.json`. Filen krävs även när listan är tom. Täck alla uttryckliga tider och separata faser; hitta inte på tider för vaga formuleringar. Kör `node scripts/validate-recipe.mjs <receptmapp>`. Åtgärda alla fel. Varningar kräver redaktionellt ställningstagande.
10. Sätt `published` först efter uttryckligt godkännande av recepttext, Hero och samtliga bilder. Paketera endast receptmappen, utan temporära filer.
11. När användaren uttryckligen ber att publicera till Le Carnet, läs `references/github-publicering.md`. I ChatGPT Work ska den aktiva GitHub-pluginen användas direkt; kräv inte lokal klon. Publicera till det privata recept-repot först efter lyckad validering. Ett vanligt önskemål om att skapa eller granska ett recept innebär inte tillstånd att skicka något externt.

## Regler

- Följ den lokala projektspecifikationen om den är nyare än den bundlade referensen.
- Använd svenska mått, °C och ISO-datum. **Smör anges alltid i gram (`g`)** – aldrig i `msk`, `tsk` eller `dl`.
- Skriv **svenska decimaltal** (t.ex. `3,5`, `0,5`, `0,25`, `0,75`) istället för bråktecken (`3 ½`, `½`, `¼`, `¾`) i både recepttext och mått.
- Följ enhetligt **Variant A-språkbruk**: använd `citronsaft` (inte `citronjuice`), `limesaft` (inte `limejuice`), `cayennepeppar` (inte `kajennpeppar`), `nymalen` (inte `nymald`), `worcestershiresås` (inte `worcestersås`), `yuzu kosho` (inte `yuzu-kosho`) och `vinägrett` i svensk löptext.
- **Taggar (`tags`):** skriv alltid i gemener och neutrum-form för adjektiv (`vegetariskt`, `veganskt`, `glutenfritt`, `klassiskt`, `snabbt`, `franskt`, `nordiskt`). Använd gärna taggar för kök/matkultur, rättyp, tillfälle/metod, kost/näring, säsong och karaktärsgivande råvaror (öppen lista för nya recept). Upprepa aldrig `meal_type`, `protein_group` (undantaget `vegetariskt`) eller `carb_group` i `tags`, och använd inte exakta rättnamn, personnamn eller negationer (t.ex. `chokladbollar`, `Julia Child`, `utan ugn`).
- **Hero-bild i hög upplösning och enhetligt utsnitt:** `hero.webp` ska vara liggande (3:2 eller 16:10), **minst 1200×800 px** (rekommenderat 1536×1024 eller 1600×1000 px), WebP kvalitet ~82–88, max 500 KB. Följ Hero-mallen i `references/illustrations.md`: låg vinkel (~30–40°), tajt utsnitt där tallrik/skål/gryta fyller ~85–95 % av bildbredden och mjukt oskarpa bordsdetaljer i överkant/hörn (undvik utzoomade helbilder).
- **Böjliga enheter i `quantities.json`** (`kvist`/`kvistar`, `skiva`/`skivor`, `burk`/`burkar`, `klyfta`/`klyftor`, `stjälk`/`stjälkar`, `näve`/`nävar`, `nypa`/`nypor`, `kruka`/`krukor`, m.fl.) måste alltid skrivas som `{"one": "...", "other": "..."}` – aldrig som enkel sträng – så att portionsskalningen aldrig ger *"1 kvistar"* eller *"1 skivor"*.
- **Inga hårdkodade antal på ingrediensrader:** skriv inte fria cirkatal (som *"cirka 6 medelstora lökar"*) bredvid en `{{q:...}}`-referens – gör även antalet skalbart med ett eget ID i `quantities.json` (eller utelämna antalet). Skriv aldrig *"utan skal"* på ägg.
- Ange allergener efter aktiv kontroll i frontmatter-fältet `allergens`. **Skapa inte** någon extra `## Allergener`-sektion längst ner i `recipe.md` (appen läser enbart frontmatter och visar inte den sektionen).
- Lägg bara faktiska ingredienser under `## Ingredienser` (lägg utbytesförslag som *Cottage Pie* i ingressen eller `## Serveringstips` istället för som avbockningsbara ingrediensrader).
- Ange en kort, passande dryckesrekommendation i frontmatter-fältet `sommelier` (1–2 meningar – t.ex. vin, öl, cider, must, kaffe, te eller alkoholfritt, anpassat efter rätt och måltidstyp). Lägg **inte** dryckesförslag i `Serveringstips` så att det inte dubbleras på receptsidan.
- Bevara `id` efter första publicering och uppdatera `updated_at` vid innehållsändring.
- När ett befintligt recept uppdateras måste originalet först hämtas från receptarkivet. Skapa aldrig ett nytt recept eller nytt ID som reserv om originalet inte kan hittas.
- Generera aldrig egna ikonbilder för faktafält. Använd alltid sajtens gemensamma, lokala ikonsystem så att uttryck, tillgänglighet och filstorlek förblir konsekventa.
- Ändra styrande dokument och validator tillsammans när schemaformatet ändras. Vid varje ändring av denna skill (instruktioner, referenser eller validatorer) ska källan i `skills/create-le-carnet-recipe/` uppdateras och `npm run package:skill` (`python3 scripts/package-recipe-skill.py`) köras så att **både** ägarskillen (`create-le-carnet-recipe-v<N>.zip`) och gästskillen (`create-le-carnet-recipe-guest-v<N>.zip` samt `create-le-carnet-recipe-guest-latest.zip`) byggs om till exakt samma version, följt av uppdatering av den lokalt installerade skillen.
- Efter lyckad validering är hela paketet låst. Publicera exakt de validerade filbytesen och ändra eller räkna aldrig om innehåll, mängder, bilder eller näringsvärden i publiceringssteget.
- Varje steg under `Gör så här` ska ligga på exakt en egen rad och ha exakt en yttre numrering. Lämna aldrig kvar en extra `2.`, `5.` eller annan listmarkör i stegets rubrik eller brödtext.

*(Skillpaket v20 – 2026-12-24)*


## Normerande illustrationsstandard

Läs `references/illustrations.md` och `references/recipe-schema.md`. När projektets `docs/ILLUSTRATIONS.md` finns är den normerande för projektet. Svartvit tunn tuschteckning i fransk kokboks-/modern instruktionsstil, alltid inramad av en tunn svart tuschram med diskreta franska hörnornament; **endast råvaror och mat** har diskreta dova färger. **Ingen text i bilden**; vid behov separat caption. `action`, `result`, `detail`; 0..N illustrationer per steg. Bildpaketet får inte publiceras innan det har visats i sin helhet och användaren separat har godkänt slutversionen. Ändringar efter granskning kräver en ny granskning. Inga nya bilder får skapas efter publiceringsgodkännande.

## Visuella steg-timers

Receptstandard v10 kräver timers.json i varje nytt eller uppdaterat receptpaket. Använd en tom timers-lista när stegen saknar uttryckliga tider. App 1.6.0 visar timrarna; äldre recept utan fil kan fortfarande läsas. Märk endast upp uttryckliga tillagningstider manuellt. Använd stabila ID:n, 1-baserat steg, label och seconds (10–86400). Intervall får nedre gränsen som kontrolltimer och hela intervallet i note. Flera faser får separata tydligt namngivna timers. Skala aldrig tid med portioner. Från app 1.7.0 körs timers gemensamt på Green med ljudlarm; äldre appversioner har enbart lokala visuella timers. Receptets timerformat ändras inte. Se references/timers.md och kör validatorn. Vid ändrad stegföljd ska timrarnas stegkoppling granskas.

## Gemensamma mängder – arbetsflöde

För nya recept eller när portionsskalning införs, läs `references/portion-scaling.md`. Använd quantities.json och samma referenser i ingredienslista och steg. Behåll antal bakverk, bitar och serveringskärl enligt grundreceptet; sajten visar en notis vid skalning. Granska 1, grundantal och dubbelt antal portioner. Ändra inte befintliga bilder eller makron vid en ren formatkonvertering.
