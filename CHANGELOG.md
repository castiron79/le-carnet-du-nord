# Ändringslogg

## 1.19.14 – 2026-12-30

- **Stegtimers i *Les Soupes* och *Les Sauces*** ([`SoupsView.tsx`](app/SoupsView.tsx), [`HandbookView.tsx`](app/HandbookView.tsx), [`server.py`](home-assistant-addon/rootfs/app/server.py), [`soups-data.json`](public/soups-data.json), [`handbook-data.json`](public/handbook-data.json)):
  - Tagit bort totaltidstimern ovanför ingredienslistan i både *Les Soupes* och *Les Sauces*; totaltiden visas kvar som ren tidsinformation.
  - Lagt till granskade stegtimers direkt i steglistan för alla steg med uttryckliga tider (126 timers i *Les Soupes* och 205 timers i *Les Sauces*), med samma centrala Green-timerreglage (`StepTimer`) som vanliga recept.

## 1.19.13 – 2026-12-28

- Les Sauces har fått åtta nya bilder, bland annat till béarnaise och de fyra dessertsåserna. Alla 91 såser har nu en egen bild med svensk bildbeskrivning.

## 1.19.12 – 2026-12-28

- Les Sauces har fått tolv nya bilder med svenska bildbeskrivningar, från ponzu till mole-inspirerad kryddsås.

## 1.19.11 – 2026-12-28

- Les Sauces har fått tolv nya bilder med svenska bildbeskrivningar, från sauce vierge till pico de gallo.

## 1.19.10 – 2026-12-28

- Les Sauces har fått tolv nya bilder med svenska bildbeskrivningar, från remouladsås till klassisk fransk vinägrett.

## 1.19.9 – 2026-12-28

- Les Sauces har fått tolv nya bilder med svenska bildbeskrivningar, från dill- och citronsås till vit kebabsås.

## 1.19.8 – 2026-12-28

- Les Sauces har fått tolv nya bilder med svenska bildbeskrivningar, från jägarsås till vitvinssås.

## 1.19.7 – 2026-12-28

- Les Sauces har fått tolv nya bilder med svenska bildbeskrivningar, från béchamel till Sauce Robert.

## 1.19.6 – 2026-12-28

- Les Sauces har fått elva nya bilder med bildbeskrivningar i kategorin Smörsåser & varma emulsioner.

## 1.19.5 – 2026-12-28

- Borschtsch och misosoppa har fått egna bilder i Les Soupes. Nu har alla 33 soppor en bild.

## 1.19.4 – 2026-12-28

- **Två nya teknikguider i *Le Savoir-Faire*: *Velveting* samt *Wokning & wok hei*** ([`handbook-data.json`](public/handbook-data.json), [`handbook.test.mjs`](tests/handbook.test.mjs)):
  - **`velveting-morning`** (*Kökets fysik & Smaksättning*): kinesisk mörningsteknik med pH-kemin bakom bikarbonat vs. äggvita och majsstärkelse, kort förtillagning i vatten/olja (*passing through / guo you*), doseringstabell per 400 g kött, *À la maison* / *Au restaurant* samt räddningstips.
  - **`wokning-och-wok-hei`** (*Tillagningsmetoder*): värmekontroll, torra råvaror i små omgångar, arbetsordningstabell steg för steg, hur man lyckas på vanlig svensk induktionshäll och kemin bakom *wok hei*.
  - Kompletterar befintliga **`styckningsguiden-la-boucherie`** med tipset om 15–20 minuters halvfrysning för jämna 3–5 mm skivor tvärs över fibrerna (ingen ny dubblettartikel), samt lägger till automatiska korslänkar för `velveting`, `velvetat`, `wok hei`, `woka`, `wokpanna` och `wok`.

## 1.19.3 – 2026-12-28

- **6 nya Hero-bilder i *Les Soupes* (nu 31 av 33 soppor med bistrofoto)** ([`soups-data.json`](public/soups-data.json), [`soups.test.mjs`](tests/soups.test.mjs)):
  - Lägger till optimerade Hero-bilder (1200×800 WebP) för *Minestrone*, *Röd linssoppa*, *Kycklingsoppa med nudlar*, *Gazpacho*, *Tom Kha Gai* och *Snabb vardagsramen*. Enbart 2 soppor (*Borschtsch* och *Misosoppa*) återstår i *Les Soupes*.
- **Förberett Hero-bildstöd för *Les Sauces*** ([`HandbookView.tsx`](app/HandbookView.tsx), [`server.py`](home-assistant-addon/rootfs/app/server.py)):
  - Såser med `image` (`sauce-images/<id>.webp`) visas nu automatiskt med foto i *Lista*, *Kort*, *Breda kort* och detaljvyn, redo inför kommande bildomgångar för *Les Sauces*.

## 1.19.2 – 2026-12-28

- **13 nya Hero-bilder i *Les Soupes* (nu 25 av 33 soppor med bistrofoto)** ([`soups-data.json`](public/soups-data.json), [`soups.test.mjs`](tests/soups.test.mjs)):
  - Komplett uppsättning Hero-bilder (1200×800 WebP i nordisk-fransk bistrostil) för samtliga kvarvarande soppor i **Svensk husman & matiga klassiker** (*Klassisk köttsoppa*, *Nikkalouktasoppa*, *Köttfärssoppa*, *Gulaschsoppa*, *Spenatsoppa*, *Grönkålssoppa*) samt samtliga 7 soppor i **Fisk & skaldjur** (*Klassisk fisksoppa med saffran & aioli*, *Krämig lax- och torsksoppa*, *Klar torsksoppa*, *Klar laxsoppa*, *Tomatbaserad torsksoppa*, *Kräft- & räkbisque* och *Fisk- & potatischowder*).
  - Tre av fyra soppkategorier är nu 100 % fotoförsedda; enbart de 8 sopporna i *Världens klassiker* återstår i *Les Soupes* inför nästa bildomgång.

## 1.19.1 – 2026-12-27

- **Enhetliga kort & visningslägen (*Lista*, *Kort*, *Breda kort*) i *Alla recept*, *Les Soupes* och *Les Sauces*** ([`page.tsx`](app/page.tsx), [`SoupsView.tsx`](app/SoupsView.tsx), [`HandbookView.tsx`](app/HandbookView.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css), [`soups.test.mjs`](tests/soups.test.mjs)):
  - Lägger till **`▭ Breda kort`** bredvid **`☰ Lista`** och **`▦ Kort`** i *Alla recept*, samt ger både *Les Soupes* och *Les Sauces* exakt samma tre visningslägen och samma rundade bistrokort- och listutseende (med **`▦ Kort`** som standardvy i både *Les Soupes* och *Les Sauces*).
- **Näringsvärden & allergener på samtliga 91 såser i *Les Sauces*** ([`handbook-data.json`](public/handbook-data.json), [`HandbookView.tsx`](app/HandbookView.tsx), [`handbook.test.mjs`](tests/handbook.test.mjs)):
  - Varje sås har nu beräknat näringsvärde per portion (`kcal`, protein, kolhydrater, fett, fiber) samt EU-allergener, med `kcal` direkt på såskorten och en tydlig näringsvärdes- och allergensektion inne i varje sås.
- **2 portioner som grundbas i *Les Soupes* + valbara standardportioner (`2` eller `4`) i Home Assistant** ([`soups-data.json`](public/soups-data.json), [`config.yaml`](home-assistant-addon/config.yaml), [`server.py`](home-assistant-addon/rootfs/app/server.py), [`sv.yaml`](home-assistant-addon/translations/sv.yaml), [`en.yaml`](home-assistant-addon/translations/en.yaml), [`soups.test.mjs`](tests/soups.test.mjs)):
  - Samtliga 33 standardsoppor har nu **2 portioner** som grundrecept (inkl. uppdaterade steg-, variant- och kaloriberäkningar) så att uppskalning till 4 portioner alltid ger jämna heltal utan bråkdelar av ägg.
  - Ny inställning **Standardportioner (såser & soppor)** (`default_servings: 2 | 4`) direkt under tilläggets flik **Konfiguration** i Home Assistant styr vilken portionsstorlek *Les Sauces* och *Les Soupes* öppnar med per installation (vanliga recept behåller sin egen portionsbas).

## 1.19.0 – 2026-12-27

- **Ny huvudflik: *Les Soupes* – 33 standardsoppor med varianter, näringsvärden & Hero-bilder** ([`SoupsView.tsx`](app/SoupsView.tsx), [`soups-data.json`](public/soups-data.json), [`page.tsx`](app/page.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css), [`server.py`](home-assistant-addon/rootfs/app/server.py), [`soups.test.mjs`](tests/soups.test.mjs)):
  - Inför den femte huvudfliken **Les Soupes** (`#soupes` / `#soupes=<id>`) med 33 klassiska standardsoppor i 4 sammanhängande kategorier: *Krämiga grönsakssoppor* (11 st), *Svensk husman & matiga klassiker* (7 st), *Fisk & skaldjur* (7 st – inkl. både klara och crème fraîche-krämiga soppor på torsk och lax) samt *Världens klassiker & buljongbaserade* (8 st).
  - Varje soppa har skalbart grundrecept (4 portioner som bas, 1–12 port), avbockningsbara ingredienser och steg, snabbtimer, **3 konkreta varianter**, beräknat **näringsvärde** per portion (`kcal`, protein, kolhydrater, fett, fiber), **allergener**, **serveringstips**, förvaringsguide, *À la maison / Au restaurant*, *Se upp för / Räddning* samt automatiska korslänkar in i *Le Savoir-Faire* och *Les Sauces*.
  - Sökbar med accent-okänslig lazy search, kategorifilter, stilfilter (*Krämig*, *Klar*, *Matig*, *Kall*) och pinnade favoriter synkade via `api/handbook-pins`.
  - Inkluderar första omgången på 12 Hero-bilder i bistrostil (`public/soup-images/*.webp`, 1200×800 px) med stilren redaktionell reservvy för kvarvarande 21 soppor tills bildkvoten återställs och resten fylls på.

## 1.18.5 – 2026-12-24

- **Fast Hero-komposition och enhetlig kokboksram på stegillustrationer i receptskillen (`v20`)** ([`ILLUSTRATIONS.md`](docs/ILLUSTRATIONS.md), [`SKILL.md`](skills/create-le-carnet-recipe/SKILL.md), [`references/illustrations.md`](skills/create-le-carnet-recipe/references/illustrations.md)):
  - Lägger till en fast kompositions- och genereringsprompt för `hero.webp` (låg 30–40° kameravinkel, tajt utsnitt där tallrik/skål/gryta fyller ~85–95 % av bildbredden, mjukt kort skärpedjup med ombonade bordsdetaljer i överkant och hörn) så att Hero-bilder får en enhetlig närbildskänsla i kortvyn oavsett bildmodell.
  - Låser att stegillustrationer alltid inramas av en tunn svart tuschram med diskreta franska kokboksornament i hörnen i både riktlinjerna och den fasta genereringsprompten.
  - Bygger om både ägar- och gästskillen synkroniserat till `v20` (`create-le-carnet-recipe-v20.zip`, `create-le-carnet-recipe-guest-v20.zip` och `create-le-carnet-recipe-guest-latest.zip`).

## 1.18.4 – 2026-12-24

- **Rensa-kryss (`×`) i valrutorna på startsidan** ([`page.tsx`](app/page.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css), [`handbook.test.mjs`](tests/handbook.test.mjs)):
  - *Protein*- och *Kolhydrat*-rullgardinsmenyerna i sökrutan på förstasidan visar nu samma lilla `×` direkt i rutan så snart ett val är aktivt, så att filtret enkelt kan rensas med ett klick utan att behöva rulla tillbaka till *"Alla"* eller klicka utanför.

## 1.18.3 – 2026-12-24

- **Dynamiskt korsfiltrerade filterlistor** ([`recipe-filters.mjs`](app/recipe-filters.mjs), [`page.tsx`](app/page.tsx), [`recipe-filters.test.mjs`](tests/recipe-filters.test.mjs)):
  - Samtliga filtermenyer i *Alla recept* (*Protein*, *Kolhydrat*, *Taggar*, *Måltidstyp* och *Tid*) samt *Protein*/*Kolhydrat* på startsidan anpassar nu sina valbara alternativ dynamiskt utifrån övriga aktiva filter, söktext och *Favoriter* så att inga återvändsgränder med 0 träffar visas.
  - Den egna rutan förblir alltid direkt bytbar utan att behöva rensas först, och ett aktivt val som hamnar utanför en ny sökning ligger kvar synligt tills man klickar på `×`.

## 1.18.2 – 2026-12-24

- **Rensa-knapp (`×`) i alla filterrutor i *Alla recept*** ([`page.tsx`](app/page.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css), [`handbook.test.mjs`](tests/handbook.test.mjs)):
  - Varje rullgardinsmeny i *Alla recept* (*Protein*, *Kolhydrat*, *Taggar*, *Måltidstyp* och *Tid*) visar nu ett litet `×` till vänster om nedåtpilen så snart ett filtervärde är valt, så att man direkt kan nollställa filtret utan att behöva skrolla tillbaka till *"Alla"*.
- **Måltidstypen `brunch`, taggregler och Hero-bildskvalitet (skillpaket `v19`)** ([`RECIPE-SPEC.md`](docs/RECIPE-SPEC.md), [`ILLUSTRATIONS.md`](docs/ILLUSTRATIONS.md), [`SKILL.md`](skills/create-le-carnet-recipe/SKILL.md), [`validate-recipe.mjs`](skills/create-le-carnet-recipe/scripts/validate-recipe.mjs), [`recipe-validator.test.mjs`](tests/recipe-validator.test.mjs)):
  - Lägger till `brunch` som giltig `meal_type` (dyker upp direkt under *Måltidstyp* i appen).
  - Inför tydliga, öppna taggregler (gemener, neutrumform för adjektiv, inga dubbletter mot *Måltidstyp*/*Protein*/*Kolhydrat*, inga rättnamn, personnamn eller negationer) samt automatiska taggvarningar i validatorn.
  - Inför krav på högupplöst liggande Hero-bild (rekommenderat 1536×1024 / 1600×1000 px, minst 1200×800 px, WebP kvalitet ~82–88) och automatisk kontroll av WebP-dimensioner i `validate-recipe.mjs` (varning under 1200×800 px, stopp under 900×600 px).
  - Bygger om både ägar- och gästskillen synkroniserat till `v19`.

## 1.18.1 – 2026-12-24

- **Säker gästrecept-inkorg & automatisk sluss (`castiron79/le-carnet-inbox`)** ([`import-inbox-recipes.mjs`](scripts/import-inbox-recipes.mjs), [`import-inbox-recipes.yml`](.github/workflows/import-inbox-recipes.yml), [`inbox-and-guest-skill.test.mjs`](tests/inbox-and-guest-skill.test.mjs)):
  - Inbjudna användare får enbart åtkomst till det privata inkorgsarkivet `castiron79/le-carnet-inbox` (aldrig till `castiron79/le-carnet-recipes`), så befintliga recept i huvudarkivet kan aldrig ändras, skrivas över eller raderas.
  - Automatisk GitHub Action kontrollerar inkorgen var 10:e minut, kör hela receptvalidatorn, blockerar både befintliga och historiskt raderade recept-ID:n, kopierar godkända helt nya recept till `castiron79/le-carnet-recipes` (varifrån de synkas ut till alla Home Assistant Green) och loggar kvitto i `PROCESSED.md`.
- **Synkroniserad ägar- och gästskill (`v18`) från enda källan** ([`package-recipe-skill.py`](scripts/package-recipe-skill.py), [`validate-addon-release.mjs`](scripts/validate-addon-release.mjs), [`SKILL.md`](skills/create-le-carnet-recipe/SKILL.md), [`AGENTS.md`](AGENTS.md)):
  - `npm run package:skill` bygger både `create-le-carnet-recipe-v18.zip` (ägare) och `create-le-carnet-recipe-guest-v18.zip` / `create-le-carnet-recipe-guest-latest.zip` (gäst, låst till nya recept i `le-carnet-inbox`) från `skills/create-le-carnet-recipe/`.
  - `npm run validate:release` kör `package-recipe-skill.py --check` och stoppar om ägar- och gästskill någonsin hamnar ur synk.

## 1.18.0 – 2026-12-23

- **Redo att delas med andra Home Assistant Green-användare** ([`config.yaml`](home-assistant-addon/config.yaml), [`server.py`](home-assistant-addon/rootfs/app/server.py), [`page.tsx`](app/page.tsx), [`DOCS.md`](home-assistant-addon/DOCS.md), [`sv.yaml`](home-assistant-addon/translations/sv.yaml), [`en.yaml`](home-assistant-addon/translations/en.yaml)):
  - **Skrivskyddad receptlagring i `/data/recipes`:** tar bort `addon_config:rw` ur tilläggets manifest så lokala användare inte kan ändra eller ladda upp receptmappar via Samba/Studio Code Server; synken rensar eventuella främmande mappar och återhämtar automatiskt vid uppgradering från tidigare versioner.
  - **Valbara Home Assistant-högtalare direkt på sajten (`🔊 Ljud`):** tar bort hårdkodade högtalare och `home-assistant-addon/ha/timer-alarm.json` ([`timer_alarm.py`](home-assistant-addon/rootfs/app/timer_alarm.py), [`AudioSettingsModal.tsx`](app/AudioSettingsModal.tsx)). Användaren väljer själv en eller flera `media_player`-enheter (som spelas och stoppas parallellt) och larmvolym i sajten (sparas lokalt i SQLite `audio_settings`), med inbyggd **Provspela larm**-knapp och tyst visuellt läge om inga högtalare valts. Inga manuella HA-skript eller hjälpare krävs längre.
  - **Valfri Spotify-knapp utan hårdkodade namn:** tar bort hårdkodat Spotify-konto och målhögtalare ur [`server.py`](home-assistant-addon/rootfs/app/server.py) och döljer [`SpotifyButton.tsx`](app/SpotifyButton.tsx) som standard tills `spotify_entity`, `spotify_target_entity` och `spotify_device_name` fyllts i per installation.
  - **Redaktörsläge (`editor_mode`):** döljer knappen *Kopiera för uppdatering* och spärrar `change`-anteckningar som standard (`editor_mode: false`), medan lokala kommentarer, betyg, favoriter, *Lagad idag*, utskrift och PDF fungerar fritt per Green-installation.

## 1.17.4 – 2026-12-22

- **Rättad vertikal placering av stegnumreringen i recept och *L’Atelier*** ([`recipe-enhancements.css`](app/recipe-enhancements.css), [`rendered-html.test.mjs`](tests/rendered-html.test.mjs)):
  - När stegsiffrorna blev klickbara (`.stepCheckBtn`) sträcktes knappen över hela stegets höjd på desktop och surfplatta, så att numret hamnade vertikalt centrerat mitt i steget (t.ex. nere vid timers) istället för uppe i linje med stegrubriken (`<h4>`) respektive första textraden i *L’Atelier*. Lägger till `align-items: start` på `.step` och `.hbRecipeSteps li` samt `align-self: start; justify-self: start` och `margin-top: 1px` på `.stepCheckBtn` (`margin-top: 0` i *L’Atelier*).
  - Kompletterar mobilregeln (`@media (max-width:520px)`) så att `.step > .stepCheckBtn` även positioneras absolut uppe till vänster bredvid rubriken (tidigare matchades bara `.step > i`).
- **Enhetligt 18 px indrag för *Ur handboken* och *Näringsvärde*** ([`recipe-enhancements.css`](app/recipe-enhancements.css), [`rendered-html.test.mjs`](tests/rendered-html.test.mjs)): ger `.hbLinks > div` (`padding-left: 18px`) och `.macros > :not(h3)` (`margin-left: 18px`, med `display: block` på `.macros > small`) samma vänsterindrag som *Serveringstips*, *L’accord du sommelier*, *Förvaring* och *Allergener*. *Varför det blir så gott* (`.why`) lämnas oförändrad.

## 1.17.3 – 2026-12-17

- **Elastisk bredd- och surfplatteanpassning utan sidledsskroll** ([`recipe-enhancements.css`](app/recipe-enhancements.css), [`rendered-html.test.mjs`](tests/rendered-html.test.mjs)):
  - **Surfplattor i stående läge (721–1060 px, t.ex. Galaxy Tab S7+):** faktaraden (`.facts`) centrerar nu ikonerna ovanför varje värde och använder `minmax(0, 1fr)` med elastiska `clamp()`-avstånd och typsnitt så att alla fem faktafälten (*Total tid*, *Aktiv tid*, *Portioner*, *Kcal* och *Passar som*) ryms helt inom skärmbredden utan att klippa högerkanten eller bryta upp tider på flera rader. Samtidigt får receptets sidokort (`.recipeBody aside`) 2 luftiga spalter upp till 900 px och hjälten (`.homeHero`/`.recipeTitle`) skalar följsamt.
  - **Smart upplösningsmarginal för mobil & skärmzoom (ner till 320 px):** lägger till `minmax(0, ...)` i sidans grids, `min-width: 0` på grid-/flexbarn, flödesanpassat toppfält, mjuk `clamp()`-skalning för faktarutor, stegtimers, rubriker och snabb-timerns flytande panel samt `overflow-x: clip` under `@media screen` (helt isolerat från `@media print`) så att mindre avvikelser i upplösning, webview-zoom eller teckenstorlek aldrig ger sidledsskroll.

## 1.17.2 – 2026-12-15

- **Fågel tillagd i *Styckningsguiden (La Boucherie)*** ([`handbook-data.json`](public/handbook-data.json), [`handbook.test.mjs`](tests/handbook.test.mjs)): utökar styckningsguiden med en egen tabell för fågel (*kycklingbröst/innerfilé*, *kycklinglårfilé/klubba*, *kycklingvingar*, *hel kyckling*, *ankbröst* och *anklår*) med karaktär, bästa metod och måltemperaturer.
- **Enhetlig höjd & placering på metarutor i *Les Sauces*** ([`recipe-enhancements.css`](app/recipe-enhancements.css)): portionsväljaren (`.hbScale`), tidsrutan (`.hbRecipeMeta span`) och timerknappen (`.hbTimerBtn`) har nu exakt samma höjd (`32px`) och ligger alltid samlade direkt under såsens rubrik (`.hbRecipeHead`).

## 1.17.1 – 2026-12-15

- **Fyra nya guider i *Le Savoir-Faire* (nu 75 guider) + interaktiv substitutguide** ([`handbook-data.json`](public/handbook-data.json), [`HandbookView.tsx`](app/HandbookView.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css), [`cut-against-grain.webp`](public/handbook-illustrations/cut-against-grain.webp), [`handbook.test.mjs`](tests/handbook.test.mjs)):
  - **Vad kan jag byta ut mot? – Substitutguiden** (*Guider, Tabeller & Köksakuten*): interaktiv, sökbar uppslagstabell (`SubstitutionTool`) med kategorifilter (*Mejeri*, *Syra & Vin*, *Örter & Kryddor*, *Bakning*, *Skafferi & Umami*) och 28 exakta köksbyten med förhållanden och smak-/tekniktips.
  - **Styckningsguiden (*La Boucherie* – nöt, fläsk, lamm & vilt)** (*Råvaruhantering & Bakning*): tre tydliga tabeller för snabbstekning vs. långkok och måltemperaturer, samt ny gravyr-illustration (`cut-against-grain.webp`) som visar hur man skär mot fibrerna.
  - **Kryddskåpet & egna kryddblandningar (*Les Épices*)** (*Kökets fysik & Smaksättning*): 8 egna saltfria kryddblandningar att blanda själv (*Herbes de Provence*, *Quatre-épices*, *Taco-krydda*, *Garam Masala*, *Ras el Hanout*, *Cajun*, *Dukkah*, *Za’atar*) samt hållbarhetstabell för hela vs. malda kryddor.
  - **Ostbrickan (*Le Plateau de Fromages*)** (*Smakkompassen & Dryck*): de fem ostfamiljerna i serveringsordning från mild till kraftig, temperering, mängd per person samt tabell för bästa tillbehör och dryck.
  - Lägger till 13 nya korslänkar i receptvyn mot de nya guiderna (bl.a. *högrev*, *entrecôte*, *flankstek*, *oxfilé*, *garam masala*, *spiskummin*, *gruyère*, *comté*, *chèvre*).

## 1.17.0 – 2026-12-15

- **Kraftigt utökad *L’Atelier* (128 byggblock i kategorierna 1–3)** ([`atelier-data.json`](public/atelier-data.json), [`AtelierView.tsx`](app/AtelierView.tsx), [`SuggestionBox.tsx`](app/SuggestionBox.tsx), [`atelier.test.mjs`](tests/atelier.test.mjs)):
  - **1. Protein (20 → 52 st, +32 nya):** fyller på med både svensk vardag och husman (*Saftig fläskkotlett*, *Stekt falukorv*, *Ugnsbakad falukorv med senap & ost*, *Klassiska köttbullar*, *Wallenbergare*, *Knaperstekt rimmat sidfläsk*, *Fläskkarré*, *Chorizo/grillkorv*, *Smashburgare*, *Ugnsrostad kycklingklubba*, *Snabbstekt utbankad kycklingfilé*, *Kalkonfilé*, *Smörstekt rödspätta*, *Pannstekt lax*, *Ugnsbakad torsk/sej*, *Fiskbiffar*, *Knaperstekt strömming*, *Falafel*, *Svarta bönbiffar*) och bistro-/helgklassiker (*Stekt ryggbiff*, *Flankstek/Bavette*, *Smörstekt kalvkotlett*, *Ugnsstekt lammracks*, *Knaperstekt fläsksida*, *Krispigt anklår / Confit de canard*, *Smörstekt gösfilé*, *Halstrad tonfisk*, *Vitvinsångade blåmusslor*, *Smöröst rotselleristek*, *Portabello*, *Krämig fransk omelett*, *Gratinerad chèvre*).
  - **2. Kolhydrat (16 → 38 st, +22 nya):** adderar bl.a. *Klassisk kokt potatis*, *Hemlagat potatismos*, *Gammaldags stuvade makaroner*, *Kokt vardagspasta*, *Råstekt potatis*, *Ugnsbakad potatis*, *Klassiskt rotmos*, *Krossad krispig ugnspotatis*, *Hasselbackspotatis*, *Ugnsrostad sötpotatis*, *Fransk & krämig potatissallad*, *Mathavre/matvete*, *Basmatiris*, *Potatisfondant (Pommes Fondantes)*, *Frasig potatisrösti*, *Pommes Duchesse*, *Blomkåls-/palsternackspuré*, *Franska puylinser*, *Citron- & örtorisotto*, *Krämig orzo* och *Varmt pitabröd/naan*.
  - **3. Grönsak (14 → 38 st, +24 nya):** adderar bl.a. *Smörslungade gröna ärter*, *Klassisk vitkålssallad/pizzasallad*, *Rårivna morötter*, *Lättkokt broccoli & blomkål*, *Tomat-, gurk- & rödlökssallad*, *Grekisk sallad*, *Coleslaw*, *Smörstekt vitkål*, *Stekt gullök*, *Snabbstekt zucchini*, *Sauterad paprika & rödlök*, *Smörstekt sötmajs*, *Rårörda lingon*, *Fräst grönkål/svartkål*, *Ugnsrostade rödbetor*, *Smörbräserad fänkål*, *Hyvlad fänkåls- & äppelsallad*, *Snabb pann-ratatouille*, *Smörbräserad purjolök*, *Kokt vit sparris*, *Grön ärtpuré med mynta*, *Ugnsrostad aubergine*, *Ugnsrostad butternutpumpa* och *Vitlöks- & sesamstekt pak choi*.
  - **4. Sås (oförändrat 86 middagssåser):** fortsätter att uteslutande spegla de faktiska middagssåsrecepten i *Les Sauces*, med förbättrad *”Passar”*-matchning (inkl. såstitel) för alla 52 proteiner och uppdaterad råvaruklassificering i *Förslagslådan*.
- **Tidsbegränsad *NYTT*-markering på receptkort (15 dagar)** ([`page.tsx`](app/page.tsx), [`rendered-html.test.mjs`](tests/rendered-html.test.mjs)): markeringen *NYTT* uppe till vänster på obetygsatta receptkort i startsidans karuseller visas nu bara i **15 dagar** från receptets publiceringsdatum (`publishedAt`) och försvinner sedan automatiskt (och ersätts som tidigare direkt av betyget om receptet betygsätts).

## 1.16.4 – 2026-12-15

- **Receptskillpaket v17 & skärpt receptvalidator** ([`SKILL.md`](skills/create-le-carnet-recipe/SKILL.md), [`validate-recipe.mjs`](skills/create-le-carnet-recipe/scripts/validate-recipe.mjs), [`create-le-carnet-recipe-v17.zip`](skill-packages/create-le-carnet-recipe-v17.zip), [`RECIPE-SPEC.md`](docs/RECIPE-SPEC.md), [`recipe-validator.test.mjs`](tests/recipe-validator.test.mjs)):
  - Låser tillåtna filtervärden för både `protein_group` (14 fasta grupper, bl.a. `ost och mejeri`, `lamm`, `nötkött`, `fläskkött`) och `meal_type` (`frukost`, `förrätt`, `lunch`, `middag`, `tillbehör`, `dessert`, `fika`) i validatorn så att synonymer som `mejeri` eller `varmrätt` aldrig splittrar filterlistorna.
  - Stoppar böjliga pluralenheter i `quantities.json` (t.ex. `kvistar`, `skivor`, `burkar`, `klyftor`) om de skrivs som vanlig sträng utan `{"one": "...", "other": "..."}`.
  - Varnar vid hårdkodade cirkatal bredvid `{{q:...}}`-referenser på ingrediensrader, vid onödig `## Allergener`-sektion längst ner i `recipe.md` (appen visar enbart frontmatter-fältet `allergens`) samt vid *"utan skal"* på ägg.
  - Förtydligar i skillinstruktionerna att stegillustrationer ska visa exakt det kokkärl som anges i steget (t.ex. gryta istället för stekpanna) och att utbytesförslag hör hemma i ingressen/serveringstips snarare än som avbockningsbara ingrediensrader.

## 1.16.3 – 2026-12-14

- **Filtrerade favoriter vid sökning** ([`page.tsx`](app/page.tsx)): *Mina favoriter* på startsidan filtreras nu tillsammans med sökningen samt protein- och kolhydratfiltren, och visar en tydlig text när inga favoriter matchar den aktiva sökningen.
- **Rensa-knapp (`×`) i alla sökrutor över hela sajten** ([`page.tsx`](app/page.tsx), [`HandbookView.tsx`](app/HandbookView.tsx), [`AtelierView.tsx`](app/AtelierView.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css)): alla 7 sökrutor (startsidan, *Alla recept*, *Le Savoir-Faire*, *Les Sauces* och alla fyra kolumner i *L’Atelier*) har nu en tydlig `×`-knapp till höger när text är inskriven för att tömma fältet med ett klick.

## 1.16.2 – 2026-12-14

- **Accent-okänslig ”lazy search” + ordgräns vid avslutande mellanslag över hela sajten** ([`search-utils.mjs`](app/search-utils.mjs), [`HandbookView.tsx`](app/HandbookView.tsx), [`AtelierView.tsx`](app/AtelierView.tsx), [`page.tsx`](app/page.tsx)):
  - Sökningar utan franska accenter fungerar nu överallt (`bearnaise`, `bechamel`, `veloute`, `creme`, `entrecote`, `jalapeno`, `patisserie` m.fl.), accepterar alternativa stavningar (`kajenn`/`cayenne`, `vinaigrette`/`vinägrett`, `majonäs`/`majonnäs`, `tsatsiki`/`tzatziki`, `citronjuice`/`citronsaft`, `worcestersås`/`worcestershiresås`, `yuzu-kosho`/`yuzu kosho`, `sous vide`/`sous-vide`) samt tolererar enstaka stavfel (1-teckenstolerans på längre ord som `gorgonsola`, `holandais`, `bernaise`).
  - Ett avslutande mellanslag låser sista ordet till hel ordgräns: t.ex. matchar `"Rödvin "` bara såser med fristående *rödvin* (inte *rödvinsvinäger*), och `"tartar "` matchar fristående *tartar* (inte *tartarsås*), medan `"Rödvin"` och `"tartar"` utan mellanslag fortsätter träffa sammansättningar.
- **Skarpare korslänkar i receptvyn** ([`handbook-data.json`](public/handbook-data.json), [`HandbookView.tsx`](app/HandbookView.tsx)): `"vin "` ger inte längre falska *Dryckesguide (La Cave)*-träffar på *vinäger/vinägrett*, `"tartar "` länkar inte *Tartar, ceviche & gravning* på *tartarsås*, `"kall dillsås"` prioriteras före varm *Dillsås*, `"termometer"`/`"stektermometer"` pekar på *Kökstermometrar*, och nya nyckelord lagts till (*sous-vide*, *grilla*, *mandolin*, *pocherat ägg*, *färska örter*, *kökshygien/nedkylning*, *vinaigrette*).
- **Helhetsstädning av *Les Sauces* & *Le Savoir-Faire*** ([`handbook-data.json`](public/handbook-data.json), [`handbook.test.mjs`](tests/handbook.test.mjs)):
  - Rättar alla 20+ kvarvarande plural-/halveringsfel i ingredienslistorna, tar bort *"2-minutersräddningar"* ur *Les Sauces*-ingressen, byter samtliga kvarvarande `msk`/`tsk`-smörmått till **gram** i både *Les Sauces* och *Le Savoir-Faire* och synkar samtliga *À la maison*-texter med 2-portionsbasen.
  - Enhetligt språkbruk (Variant A) genomgående: `citronsaft`/`limesaft`, `cayennepeppar`, `nymalen`, `worcestershiresås`, `yuzu kosho`, `0,5`/`0,25`/`0,75` istället för `½`/`¼`/`¾`, samt enhetligt `SÅS · …`-prefix på alla 91 såskickers.
- **Svenska decimaltal i alla recept & receptskillpaket v16** ([`quantity-references.mjs`](app/quantity-references.mjs), [`validate-recipe.mjs`](skills/create-le-carnet-recipe/scripts/validate-recipe.mjs), [`create-le-carnet-recipe-v16.zip`](skill-packages/create-le-carnet-recipe-v16.zip), [`RECIPE-SPEC.md`](docs/RECIPE-SPEC.md), [`EDITORIAL-GUIDE.md`](docs/EDITORIAL-GUIDE.md)):
  - Receptens mängdreferenser och portionsskalare visar nu svenska decimaltal (t.ex. `3,5`, `6,5`, `3,25`, `0,5`) istället för bråktecken (`3 ½`, `6 ½`, `3 ¼`, `½`).
  - Receptskillen uppdaterad till **v16** med inbyggda regler och validator-kontroller för smör alltid i gram (fel vid `msk`/`tsk`/`dl`), svenska decimaltal och Variant A-språkbruk.

## 1.16.1 – 2026-12-14

- **Renodlar *Franska grundsåser (Sauces Mères)* i *Les Sauces*** ([`handbook-data.json`](public/handbook-data.json), [`handbook.test.mjs`](tests/handbook.test.mjs)): samlar exakt Escoffiers fem franska grundsåser (*Béchamel*, *Velouté*, *Sauce Tomate*, *Espagnole & Demi-glace* och *Hollandaise*) under kategorin **Franska grundsåser (Sauces Mères)** med enhetlig formulering om Escoffiers fem grundsåser på alla fem korten, och flyttar *Gastrique* till **Skysåser, Vin & Peppar**.
- **Synkade dottersåser & städade stegmått i *Les Sauces*** ([`handbook-data.json`](public/handbook-data.json)): *Sauce Choron* följer nu *Sauce Béarnaise* steg för steg fram till att den frästa tomatpurén vänds ner, *Sauce Mousseline* matchar *Hollandaise* steg för steg före grädden, *À la maison*-proportionerna på *Béarnaise*/*Hollandaise* stämmer med 2 portioner, och kvarvarande 4-portionsmått i stegtext (*Béchamel*, *Sauce Mornay*, *Brunsås*, *Pepparrotssås*, *Dillsås till kött*, *Rödvinssås*, *Portvinssås*, *Murkelsås*, *Beurre Blanc/Rouge/Monté*, *Gremolata*, *Sötsur sås*, *Blue cheese-dressing*, *Balsamicoglaze* m.fl.) är rättade.
- **Ny guide i *Le Savoir-Faire* (71 guider): *Vinägretter & salladsdressingar*** ([`handbook-data.json`](public/handbook-data.json)): ny grundguide under *Kökets fysik & Smaksättning* (bredvid *Ört- & kryddoljor*) med 3:1/2:1-proportioner, salt-i-syra-regeln, emulgerare, salladshantering samt två byggtabeller (*Bygg din egen vinägrett* och *Krämiga salladsdressingar & salladsmatchning*).

## 1.16.0 – 2026-12-14

- **Helgenomgång av *Les Sauces* (91 renodlade såser i 8 sammanhängande kategorier)** ([`handbook-data.json`](public/handbook-data.json), [`AtelierView.tsx`](app/AtelierView.tsx)):
  - **Uppdelade två-i-ett-såser & ny favorit:** delar upp *Varm fransk senapssås* + *Hovmästarsås*, *Café de Paris-smör* + *Vitlökssmör & örtsmör*, *Vit kebabsås* + *Röd kebabsås*, *Guacamole* + *Pico de Gallo*, *Lingonsky* + *Gräddig enbärssås* och *Misosmör* + *Miso-glaze*, samt lägger till ny **Kall dillsås (med yoghurt, senap & citron)**.
  - **Flyttade guider till *Le Savoir-Faire* (nu 70 guider):** *Så räddar du en skuren sås* (med ny felsökningstabell), *Nödsåser på 2 minuter* (med 5-raders tabell), *Hemgjord fond & buljong*, *Buljongtärning, flaskfond & gelatintricket* och *Pastaemulsioner: Cacio e Pepe & Aglio e Olio* ligger nu utan fejkad portionsskalare i *Le Savoir-Faire*, och dubbletten *Skum, espuma & örtolja* är sammanslagen med *Modern textur*.
  - **2 portioner som praktiskt grundmått + allt smör i gram:** alla vanliga såser utgår nu från **2 portioner** med lagbara, jämna mått utan bråkdelar av ägg (t.ex. 2 äggulor + 100 g smör för bearnaise/hollandaise, 1 helt ägg för majonnäs/aioli), allt smör anges konsekvent i **gram** i både ingredienser och steg, samtliga **91 såser har räddningstips (`rescue`)**, och den malplacerade kött/svamp-bilden på *Svampsås* är borttagen.
- **Omedelbar skrollåterställning utan hopp över hela sajten** ([`HandbookView.tsx`](app/HandbookView.tsx), [`page.tsx`](app/page.tsx), [`globals.css`](app/globals.css)): tar bort global mjukskroll på `html`, sätter `history.scrollRestoration = "manual"` och återställer exakt tidigare skrollposition synkront i `useLayoutEffect` (före browser paint) när du trycker **Tillbaka** i *Les Sauces*, *Le Savoir-Faire* och *Recept/Alla recept*.

## 1.15.2 – 2026-12-12

- **Enhetliga väljare och 2 portioner som standard i *L’Atelier*** ([`AtelierView.tsx`](app/AtelierView.tsx), [`page.tsx`](app/page.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css)): ger nu alla fyra kolumner (*Protein*, *Kolhydrat*, *Grönsak*, *Sås*) varsin sökruta överst och ett förvalt *”Inget/Ingen …”*-alternativ längst upp (inklusive nytt **Inget protein**), sätter **2 portioner** som standardval och visar en ren vägledning i kompositionskortet innan första delen valts.

## 1.15.1 – 2026-12-12

- **Åtgärdar cachning av handboks- och *L’Atelier*-data efter appuppdatering** ([`server.py`](home-assistant-addon/rootfs/app/server.py), [`HandbookView.tsx`](app/HandbookView.tsx), [`AtelierView.tsx`](app/AtelierView.tsx), [`static/vite.config.ts`](static/vite.config.ts)): skickar nu `Cache-Control: no-store, max-age=0` för statiska `.json`-filer (`/handbook-data.json`, `/atelier-data.json`, `/seed-recipes.json`), `no-cache` för `/handbook-illustrations/` samt hämtar datafilerna och handboksillustrationerna med `{ cache: "no-store" }` och versionsstämpel (`?v=1.15.1`) så att uppdateringar i Home Assistants Ingress-ram alltid slår igenom direkt utan inkognitoläge.

## 1.15.0 – 2026-12-12

- **Omstrukturerad *Le Savoir-Faire* (65 guider i 7 tydliga kategorier)** ([`handbook-data.json`](public/handbook-data.json), [`atelier-data.json`](public/atelier-data.json)): delar upp omaka tekniker och samlar närbesläktade metoder i rätt guider — *Bryna, steka & sautera* (utan confit), *Bräsera, långkok & grytor*, egna guider för *Confit*, *Glasera & smörslunga grönsaker*, *Färska örter*, *Rotfrukter*, *Kökstermometrar*, *Sil, nätsil & chinoise*, *Maräng*, *Temperera choklad*, *Ört- & kryddoljor*, *Husrökning* och *Potatisguiden*. Städade dessutom bort den ensamma extrakategorin (`Kökets fysik & felsökning`), samlade lök- och smörkunskapen i respektive guide, renodlade *Syror, vinägrar & kryddrostning* mot *Umami-byggstenar* och sorterade korten konsekvent per kategori.
- **Ny mått- & ugnsomvandlare + tydliga tabeller i *Mått, ugn & omvandlingar*** ([`HandbookView.tsx`](app/HandbookView.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css)): sätter standardvärdet till **1 enhet**, låter dig välja valfri **från- och till-enhet** (svenska volymmått, US-mått och vikt med `⇄`-växlingsknapp), utökar råvarulistan från 9 till **28 vanliga ingredienser**, lägger till snabbval för ugnstemperaturer och ersätter de kommaseparerade textblocken med fyra lättlästa referenstabeller.
- **Skarpare, mer träffsäkra illustrationer** ([`handbook-illustrations/`](public/handbook-illustrations)): tar bort de duplicerade stekpanns-bilderna från *Maillard-effekten & varför kött ska vila* och ersätter dem med ett eget RÄTT/FEL-bildpar för vilat vs. direkt uppskuret kött (`meat-rest-right.webp`, `meat-rest-wrong.webp`), samt lägger till gravyr-illustrationer för vätskenivå vid bräsering (`braise-liquid-level.webp`) och lökkaramelliseringens tre stadier (`caramelized-onion-stages.webp`).

## 1.14.0 – 2026-12-08

- **Etapp 1 – *Köksläge* för liggande surfplatta & stående mobil** ([`page.tsx`](app/page.tsx), [`AtelierView.tsx`](app/AtelierView.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css)): 1-klicks *🍳 Köksläge* i både receptvyn och *L’Atelier* ger delad arbetsvy på liggande surfplatta/desktop (fast, skrollbar ingredienslista till vänster + större stegtext till höger), en tumvänlig **`Ingredienser` | `Steg`**-växlare på stående mobil samt klickbara stegnummer som bockas av (`✓`) under matlagningen.
- **Etapp 2 – *Förslagslådan* på startsidan & URL-minne i *L’Atelier*** ([`SuggestionBox.tsx`](app/SuggestionBox.tsx), [`AtelierView.tsx`](app/AtelierView.tsx)): snabb väljare efter råvara, tid och smakprofil som kombinerar matchande sparade recept med 3 skräddarsydda, konfliktfria *L’Atelier*-kompositioner. Dessutom *🎲 Slumpa smart middag* och automatiskt URL-minne (`#atelier?p=...`) så kompositionen överlever omladdning.
- **Etapp 3 – Fördjupad kulinarisk kunskap (*60 poster i Le Savoir-Faire*)** ([`handbook-data.json`](public/handbook-data.json), [`HandbookView.tsx`](app/HandbookView.tsx)): lägger till **Smakkompassen (*L’Harmonie*)** med interaktivt parningsverktyg, *Skafferiets dolda smakförstärkare*, *Säsongskalender i Norden*, *Dryckesguide efter sås & tillagning (La Cave)* och *När maten smakar ”nästan där”*. Dessutom teknik-länkar direkt inifrån *L’Atelier* som öppnas i sidopanelen (`HandbookDrawer`).
- **Etapp 4 – Redaktionellt lyft & 2 nya gravyr-illustrationer** ([`handbook-illustrations/`](public/handbook-illustrations), [`page.tsx`](app/page.tsx)): lägger till gravyr-illustrationer för *Nappe-testet på skedrygg* (`nappe-test.webp`) och *Rouxens tre stadier* (`roux-stages.webp`), en renare redaktionell sidhuvudrad samt `Grundrecept`-märkning i arkivet.

## 1.13.1 – 2026-12-08

- **Åtgärdar layout & mörkt tema efter live-QA i webbläsare** ([`TimerOverview.tsx`](app/TimerOverview.tsx), [`recipe-enhancements.css`](app/recipe-enhancements.css), [`page.tsx`](app/page.tsx)):
  - Gör `+ Snabbtimer` till en kompakt flytande knapp/panel i nedre högra hörnet (`left: auto`) istället för en helbreddslist som täcker innehållet.
  - Åtgärdar mörkt-tema-kontrasten på `+ Snabbtimer` / `✕ Stäng`-knapparna samt etikett-placeholdern.
  - Kortar sökrads-placeholdern på startsidan så den inte klipps på `390px`-mobil, ger mer luft kring *portioner* i mobilfaktaraden och ger aktiv `Favoriter`-knapp i arkivet vinröd markering utan vänsterindrag på mobil.
- **Svenska tecken i snabbtimer-etiketter** ([`server.py`](home-assistant-addon/rootfs/app/server.py), [`timer-store.ts`](app/timer-store.ts)): tillåter `å/ä/ö/é` i snabbtimer-etiketter så t.ex. *"Vila kött"* visas korrekt på Green.
- **Fintrimmad såsmatchning i *L’Atelier*** ([`atelier-data.json`](public/atelier-data.json)): uppdaterar `pairHints` för de fem nya vardagsproteinerna (*Pannbiff*, *Salsiccia*, *Pocherad torsk*, *Schnitzel*, *Räkor*).

## 1.13.0 – 2026-12-08

- **Generaliserade tekniktexter i *Le Savoir-Faire***: granskar och skriver om 26 generella teknikguider i [`handbook-data.json`](public/handbook-data.json) (bl.a. *Pochera, sjuda & koka* utan äggspecifik ättiksregel, *Bryna & confit*, *Maillard & vila*, *Reverse sear*, *Sous-vide*, *Långkok*, *Rimning*, *Pickling & fermentering*, *Fritera*) så att generella tekniker beskriver generella principer istället för enskilda råvaror.
- **Handboks-drawer ovanpå receptet** ([`HandbookView.tsx`](app/HandbookView.tsx), [`page.tsx`](app/page.tsx)): klick på *Ur handboken* öppnar guiden i en sidopanel ovanpå det aktiva receptet utan att du lämnar receptet eller tappar avbockade ingredienser/portionsval. Korslänkarna matchar nu ordgränser och filtrerar bort falska träffar på bakverk.
- **Global `+ Snabbtimer` på Green** ([`TimerOverview.tsx`](app/TimerOverview.tsx), [`server.py`](home-assistant-addon/rootfs/app/server.py)): starta valfri snabbtimer (`3 / 5 / 10 / 15 min` eller egen tid och etikett) direkt via Greens `TimerEngine` överallt i appen, plus 1-klicks timerknappar i *L’Atelier* och *Les Sauces*.
- **Uppgraderad *L’Atelier*** ([`AtelierView.tsx`](app/AtelierView.tsx), [`atelier-data.json`](public/atelier-data.json)): utökad till **50 byggblock** (20 proteiner, 16 kolhydrater, 14 grönsaker), automatisk **portionsskalning även på såserna**, **visuell Gantt-tidslinje** med vilofönster (`restMinutes`) och *Servera direkt*-markering, **varning vid ugnstemperaturkonflikt** (`ovenTemp`), *"Laga denna komposition"*-läge som fäller ihop väljarna, filtrering bort av efterrättssåser/fonder samt åtgärdad aktiv-tid-beräkning (bl.a. Ponzu).
- **Uppgraderad *Les Sauces* & *Le Savoir-Faire***: utökad till **90 såser** (+*Kryddsmör / Café de Paris*, *Äggsås*, *Raita*, *Guacamole & Pico de gallo*, *Balsamicoglaze*), förvaringsinfo (`Kyl`, `Frys`, `Återuppvärmning`) och portionsskalning (`1–12 port`) på alla såser, fixad `meta.tool` för stavmixer-såser, SQLite-synk för pinnade favoriter (`/api/handbook-pins`) samt **2 interaktiva verktyg** (*Mått- & ugnsomvandlare* + filtrerbar *Innertemperaturtabell*).
- **Global sök, Wake Lock & UI-polish**: tokeniserad OCH-sökning inkl. ingredienser på startsidan och i handboken, global *Håll skärmen vaken*-knapp i sektionsraden, åtgärdade kontrastbuggar och mörka skrollister (`color-scheme: dark`) i mörkt tema samt förbättrad mobilrad för `.sectionBar` utan avklippning.

## 1.12.0 – 2026-12-08

- Lägger till den nya sektionen **L’Atelier** (*Bygg din egen rätt*, `#atelier`) i [`AtelierView.tsx`](app/AtelierView.tsx) och [`atelier-data.json`](public/atelier-data.json): kombinera **15 proteiner**, **12 kolhydrater**, **10 grönsaker** och **alla 85 såsrecept från *Les Sauces*** (med smart "Passar"-matchning och såssök).
- Genererar automatiskt en samlad, portionsskalad (`1–12 port`) middagsvy med **smart startordning** så att alla delar blir klara samtidigt, avbockningsbara ingredienser och samlade steg-för-steg-kort med direktlänk till såsens fullständiga guide.

## 1.11.0 – 2026-12-08

- Förbättrar navigeringen och skrollbeteendet i **Le Savoir-Faire** och **Les Sauces** ([`HandbookView.tsx`](app/HandbookView.tsx), [`page.tsx`](app/page.tsx)): tar bort den ryckiga skrollen till toppen vid klick på kort och filter, döljer hero-bannern i detaljvyn så kortet hamnar rakt i blickfånget och återställer exakt tidigare skrollposition vid *Tillbaka*.
- Lägger till **kompletta, tillagningsbara recept** (exakta mängder, kastrull-/bägarstorlekar, tider, avbockningsbara ingredienser och numrerade steg) för **samtliga 85 såser** i **Les Sauces** ([`handbook-data.json`](public/handbook-data.json)), inklusive den enkla **stavmixer-metoden** för bl.a. *Sauce Béarnaise*, *Sauce Choron*, *Hollandaise*, *Sauce Mousseline*, *Majonnäs*, *Aioli*, *Toum* och *Caesardressing*.

## 1.10.0 – 2026-12-08

- Utökar **Le Savoir-Faire** till **55 guider** med *Grilla & öppen eld*, *Fritera säkert hemma & dubbel-fritera pommes*, *Råberedning (Tartar, Carpaccio, Ceviche & Gravning)*, *Söta grunder (Maräng & tempererad choklad)* och *Kökshygien, snabb nedkylning & hållbarhet*.
- Utökar **Les Sauces** till **85 såser & guider** med en ny kategori **Efterrättssåser** (*Crème Anglaise*, *Salt kolasås*, *Chokladganache*, *Bärcoulis*) samt *Hummersås (Sauce Américaine)*, *Tryffelsås (Sauce Périgueux)*, *Kall romsås*, *Caesardressing*, *Kebabsås (röd & vit)*, *Sötsur sås* och *Blue cheese-dressing*.
- Lägger till 3 nya kokboksillustrationer i WebP (**RÄTT/FEL** för luft i pannan vs. överfull panna samt översiktsbild för *Julienne*, *Brunoise* och *Chiffonnade*).
- Lägger till **pinna favoriter** (`★ Favoriter`) i handboken och **smarta korslänkar** (*Ur handboken*) direkt i receptsidans sidopanel i [`HandbookView.tsx`](app/HandbookView.tsx) och [`page.tsx`](app/page.tsx).

## 1.9.0 – 2026-12-08

- Lägger till de två nya handbokssektionerna **Le Savoir-Faire** (50 tekniker, metoder, kärl & knivar, råvaruhantering & bakning, kökets fysik, köksordlista, avlivade myter, innertemperaturer och *Köksakuten* i 6 kategorier) och **Les Sauces** (74 såser, fonder & räddningsguider i 8 kategorier – från alla 5 franska grundsåser och svensk brunsås/gräddsås till *Toum*, *Vitlökssås*, *Svampsås*, *Murkelsås*, *Gorgonzolasås*, *Ponzu*, *Miso*, *Chili Crisp* och *Nödsåser på 2 minuter*) i [`HandbookView.tsx`](app/HandbookView.tsx) och [`handbook-data.json`](public/handbook-data.json).
- Varje teknik- och såskort har strukturen **À la maison** (vardagens smarta väg) sida vid sida med **Au restaurant** (fransk finkrog och Michelin-fusion), samt sök, kategorifilter, snabb-faktarad, *Se upp för*, *Räddning* och hash-navigering (`#savoir-faire` och `#sauces`).
- Lägger till 9 utvalda kokboksillustrationer i WebP (bl.a. **RÄTT/FEL**-jämförelser för pochering vs. stormkokning, knivgrepp, brynt vs. bränt smör, blank vs. skuren emulsion samt profiljämförelse av stekpanna vs. traktörpanna).
- Lägger till en ny sektionsnavigering (*Recept*, *Le Savoir-Faire*, *Les Sauces*) under sidhuvudet med stöd för både ljust och mörkt tema samt responsiv mobilvy i [`recipe-enhancements.css`](app/recipe-enhancements.css).

## 1.8.4 – 2026-12-02

- Ger sektionerna *L’accord du sommelier*, *Förvaring* och *Allergener* (utan deklarerade allergener) samma `18px` vänsterindrag som *Serveringstips* och allergenlistan i [`recipe-enhancements.css`](app/recipe-enhancements.css).
- Centrerar faktaradens cirkulära ikoner vertikalt och ger lika mycket luft ovanför och under varje ikon på mobil i [`recipe-enhancements.css`](app/recipe-enhancements.css).

## 1.8.3 – 2026-11-26

- Rättar YAML-parsningen i [`server.py`](home-assistant-addon/rootfs/app/server.py) så att omgivande citattecken (`"` och `'`) tas bort från listelement i `tags` och `allergens`, vilket förhindrar att taggar visas som `"bakning"` istället för `Bakning` när recept skapas med citerade YAML-listor.

## 1.8.2 – 2026-11-26

- Uppgraderar PDF-exporten och den fristående utskriftsvyn till layouten **Fransk kokbok (2-spalt)** med smal bistro-vinjett, centrerad svensk huvudtitel och fransk undertitel, helbreddsfoto på rätten (inbäddat lokalt som JPEG via `<canvas>` utan externa anrop) och 5-kolumns faktarad.
- Inför en fast sidstandard beroende på receptets längd: **1 sida** (2 spalter + 2-kolumns faktaband längst ned), **2 sidor** (klassiskt 2-spaltsuppslag med redaktionella sidokort på sida 2) och **3+ sidor** (2-spalt medan ingredienserna pågår, därefter full bredd för resterande steg samt 2-kolumns faktakort på slutet).
- Ersätter den oanvända `@import "tailwindcss"` i `app/globals.css` med en kompakt CSS-basreset för att hålla Home Assistant-paketets JS+CSS väl under 300 KB.

## 1.8.1 – 2026-11-26

- Ersätter direkt `window.print()` på knappen **Skriv ut ▾** med en meny som erbjuder både **Skriv ut…** (öppnar fristående utskriftsvy utanför Ingress-ramen med fallback) och **Spara som PDF** (skapar och laddar ned en lokal PDF-fil med anpassat portionsantal, helt utan externa anrop).
- Rättar versaler/gemener i samtliga filterlistor (*Protein*, *Kolhydrat*, *Taggar* och *Måltidstyp*) så att t.ex. `Nöt- och blandfärs`, `Ost och mejeri`, `Lunch och middag` och alla taggar följer svensk meningsskiftning och sorteras alfabetiskt.
- Tar bort knappen *Kopiera ingredienser* från receptets ingrediensruta.

## 1.8.0 – 2026-11-26

- Rättar receptsidans **Aktiv tid** så att `active_minutes` från `recipe.md` används istället för `cook_minutes`, och formaterar total tillagningstid på ≥ 60 minuter som timmar och minuter (t.ex. `3 tim 20 min`).
- Visar befintliga receptdata på receptsidan: **Förvaring**, **Allergener** samt utfällbar **Beräkningsgrund** under *Näringsvärde*.
- Lägger till hash-baserad navigering (`#recept=<id>` och `#alla`) så att öppet recept överlever omladdning och webbläsarens Tillbaka-knapp fungerar naturligt i Ingress.
- Lägger till **Håll skärmen vaken** (Screen Wake Lock), **Skriv ut** (`@media print`) och **Kopiera ingredienser** (skalat och med stöd för att bara kopiera ej avbockade ingredienser).
- Bygger ut **Alla recept** med fritextsökning i ingredienser och taggar, filter för **Måltidstyp** och **Max tid** (`≤ 30 min`, `Under 60 min`) samt sortering på *Namn*, *Senast tillagd*, *Snabbast*, *Högst betyg* och *Mest lagad*.
- Lägger till hantering av befintliga anteckningar/kommentarer via `POST /api/notes/status`: **Markera klar** / **Återöppna** samt logisk radering (**Ta bort**) i SQLite.

## 1.7.6 – 2026-11-24

- Håller Spotify-knappen i sidfoten aktiv även när SpotifyPlus är i `idle`/`standby`/`off` så länge `media_player.kitchen` (Sonos) och SpotifyPlus är nåbara.
- Använder `force_activate_device: True` och `delay: 2` vid uppspelningsstart/överföring till `"Kitchen"` (Sonos), utan att påverka Dimmer Orb eller dess skript.

## 1.7.5 – 2026-11-24

- Rättar listvyn i `Alla recept` så rader växer med rubriklängd utan fast höjd eller `overflow: hidden`, vilket förhindrar att favorithjärtan, bilder, franska undertexter och ingredienser kapas eller blir olika på mobil och dator.
- Ger alla tillagningssteg i receptvyn samma indrag på mobil oavsett om ett steg har timers/illustrationer eller inte.
- Lägger till stöd för mörkt tema i listvyn.


## 1.7.4 – 2026-11-21

- Fixar parsning av YAML-listor i `recipe.md` så `tags` visas korrekt i Tagg-filtret istället för `{}`.
- Ger `✕ Rensa filter`-knappen samma storlek som övriga sorteringsknappar i `Alla recept`.
- Breddar dryckesexemplen i skillen (`create-le-carnet-recipe-v14.zip`) till t.ex. vin, öl, cider, must, kaffe, te eller alkoholfritt.


## 1.7.3 – 2026-11-21

- Lägger till *L’accord du sommelier* som egen dryckesrekommendation under *Serveringstips* (via frontmatter-fältet `sommelier`) och uppdaterar receptskillen till v14 så att dryckesförslag inte dubbleras i *Serveringstips*.
- Lägger till knappen **Lagad idag ✓** med beständig tillagningsräknare och senast lagat datum i SQLite (`/api/cooked`).
- Lägger till **Taggar** som filter bredvid Protein och Kolhydrat i *Alla recept*.


## 1.7.2 – 2026-11-21

- Byter receptsidans fem faktradsikoner från Unicode-tecken till skarpa inline-SVG-ikoner (urtavla för total tid, timglas för aktiv tid, skål med sked för portioner, eldslåga för energi och serveringskupa för måltidstyp) med stöd för både ljust och mörkt tema.


## 1.7.1 – 2026-11-21

- Uppdaterar franska receptrubriker på startsidan och receptsidan med kapitäler och kursiva bindeord samt djupare antikguld för bättre läsbarhet på papper.
- Lägger till valbart ljust och mörkt tema i sidhuvudet (`localStorage`), avprickningsbara ingredienser utan kryssrutor och lugnare steg-rubriker i vanlig stil.
- Förbättrar arkivvyn: stabil filterrad med `Rensa filter` på raden under, sortering på namn stigande/fallande (`Namn A–Ö`/`Namn Ö–A`) och favoriter, synliga kolumnrubriker i listvyn även på mobil samt förädlade spelkort med 3-radiga titlar och betyg.
- Gör hela den gröna välkomstytan på startsidan klickbar för att nollställa sökningen och döljer den i `Alla recept`.


## 1.7.0 – 2026-10-23

- Gemensamma recepttimers på Green med beständig lagring och återhämtning efter omstart.
- Lokalt timerlarm på Nest Audio och kökets Mini, med gemensam avstängning och 30-sekundersgräns. Sonos och Spotify lämnas utanför larmstyrningen.
- Utökar appens mappning till det lokala mediebiblioteket för den paketerade larmfilen.


## 1.6.7 – 2026-10-22

- Spotify play/paus i den gröna sidfoten med synkroniserad status och Kitchen Sonos som enda mål.
- Återanvänder SpotifyPlus-sessionen utan nya hjälpare, tvångsaktivering eller reservspelare. HA-behörighet aktiveras för servern; inga autentiseringsuppgifter skickas till webbläsaren.


## Receptskill v13 – 2026-10-19

- Befintliga receptbilder hämtas via GitHub med uttrycklig base64-kodning och avkodas till ursprungliga bytes. Undviker den verifierade anslutningens UTF-8-fel vid blobhämtning.
- Hela sconespaketet har hämtats genom GitHub-pluginen och validerats med oförändrade filbytes. Slutkontrollens dokumentation skiljer detta från verklig mobilpublicering.
- Endast skillanvisningar, paketering och dokumentation ändras. Appen ligger kvar på 1.6.6; ingen ny Green-installation.

## 1.6.6 – 2026-10-19

- Skriver anslutnings- och hälsologgar omedelbart så att Ingress och automatiska watchdog-anrop kan verifieras utan att invänta Python-bufferten. Åtkomstregeln från 1.6.5 är oförändrad.

## 1.6.5 – 2026-10-19

- Tillåter inkommande HTTP endast från Supervisors verkliga nätverksadress, före läsning och skrivning. Förfalskade proxyhuvuden ger ingen åtkomst.
- Samma kontroll omfattar webbgränssnitt, API, bilder och HEAD. Ingress, befintlig MCP-proxy och Supervisors hälsokontroll använder samma tillåtna källa.
- Uppdaterar åtkomstdokumentation och tester utan nya portar, behörigheter eller inloggningskrav.

## 1.6.4 – 2026-10-18

- Kontrollerar receptpaketets tillåtna filer och bildsignaturer före import; felaktiga paket avvisas innan fungerande recept ersätts.
- Bildfunktionen lämnar endast ut vald huvudbild och refererade stegillustrationer. Stödjer dokumenterade WebP- och AVIF-huvudbilder utan att ändra befintliga bilder.
- Behåller äldre recept utan mängd-/timerfiler och befintliga storleksgränser. Inga åtkomstregler eller nya behörigheter införs i denna etapp.

## 1.6.3 – 2026-10-18

- Visar illustrationsknapparnas text även på mobil. Reglagen delar rad när de får plats och radbryts vid behov.

## 1.6.2 – 2026-10-18

- Tar bort ramen runt favorithjärtat i receptvyn och linjerar favoritens rubrik och hjärta med betygets rubrik och stjärnor.

## 1.6.1 – 2026-10-18

- Timerknapparna ändrar 10 sekunder upp till 2 minuter, 30 sekunder upp till 5 minuter och hela minuter därefter.
- Vid exakt 2 eller 5 minuter används intervallet i knappens riktning; justering stannar vid nästa gräns.
- Uppdaterad timerdokumentation och receptskillpaket v11 med samma timermodul.

## 1.6.0 – 2026-10-18

- Visuella timers under stegtexten, på samma reglagerad som illustrationsknappen.
- Start, plus/minus, paus, fortsätt, avbryt och tydligt utgången tid. Lokal sparning och återhämtning efter omladdning/skärmvila.
- Valfria granskade timers.json, validering och skillpaket v9. Pilotmetadata publiceras separat för två recept.
- Ingen ljud- eller Spotify-kod och ingen ny HA-behörighet.

Alla märkbara ändringar i Le Carnet du Nord dokumenteras här. Versionsnumret
följer Home Assistant-appens version i `home-assistant-addon/config.yaml`.


## 1.5.0 – 2026-10-18

- Synkroniserar ingredienslistor och steg med gemensamma mängdreferenser i quantities.json.
- Böjer uttryckliga råvaru- och måttformer efter skalad mängd; antal portioner visas korrekt.
- Visar en notis om att antal bakverk, bitar och serveringskärl gäller grundreceptet.
- Bevarar äldre recept och rättar skalning av bråk och fasta styckvikter efter à/per.
- Utökar server- och publiceringsvalidering, tester och CI samt paketerar receptskill v8.
- Bygger om HA-vyn från aktuell källkod, inklusive stegillustrationer.

## 1.4.0 – 2026-10-17

- Stöder valfria, utfällbara illustrationer per matlagningssteg med Visa alla / Dölj alla.
- Flera handlings-, resultat- och detaljbilder kan finnas på samma steg, och öppnade bilder laddas först vid behov.
- Introducerar illustrations.json, bild- och filvalidering samt obligatoriskt bildgodkännande före receptpublicering.
- Utökar receptskill, design- och redaktionsstandard med dova råvarufärger och textfria illustrationer.

## 1.3.3 – 2026-10-17

- Placerar sidfoten vid skärmens nederkant när innehållet är kortare än den
  tillgängliga ytan i Home Assistant, och efter innehållet på längre sidor.
- Ger betyg och favorit egna utrymmen och flyttar åtgärdsknapparna till en egen
  rad på surfplatta så stjärnor, hjärta och rubriker inte överlappar.

## 1.3.2 – 2026-10-17

- Återställer karusellkortens separata bild- och textyta så franskt namn,
  svensk rättbeskrivning och tid alltid visas under bilden i båda karusellerna.

## 1.3.1 – 2026-10-17

- Lägger till en responsiv spelkortsgrid i Alla recept med bild, svenskt namn,
  fransk titel och kort beskrivning samt tid, kcal per portion och hjärta på en rad.
- Växla mellan lista och kort; visningsvalet sparas på enheten.
- Båda vyerna använder samma sökning, sortering och favoritfilter.

## 1.3.0 – 2026-10-17

- Gör de senaste recepten till en horisontell karusell med upp till tolv recept.
- Lägger till centralt sparade favoriter, en egen favoritkarusell och favoritfilter.
- Visar små Hero-bilder och klickbara hjärtan i hela receptlistan.
- Säkerställer att ordmärket alltid återgår till startsidans senaste-vy.
- Stabiliserar betygsstjärnorna och optimerar porträttläget för Galaxy Tab S7+.

## 1.2.11 – 2026-08-25

- Versionsmärker receptbilder med den synkroniserade GitHub-revisionen så en
  utbytt hero-bild visas direkt utan manuell rensning av appens bildcache.

## 1.2.10 – 2026-08-25

- Sorterar startsidans senaste recept efter publiceringsdatum, med det nyaste längst till vänster.
- Säkerställer att det senast publicerade receptet syns bland de två korten på mobil.

## 1.2.9 – 2026-08-24

- Förfinade startsidans gröna hero med ett diskret botaniskt kantmönster.
- Lade till ett smalt, ordlöst guldband och gjorde hero-ytan något lägre och ljusare.

## 1.2.8 – 2026-08-24

- Riktade receptkortens bilder mot toppen och gav dem gemensam bild- och textlinje.
- Behåller hellre luft under kortet än ojämna starter.

## 1.2.7 – 2026-08-24

- Minskade beskärningszoomen i stora hero-bilder och receptkort så mer av rätten syns.

## 1.2.6 – 2026-08-24

- Förhindrar extra listnummer inne i `Gör så här` genom både robust inläsning
  och skärpt receptvalidering.

## 1.2.5 – 2026-08-24

- Korrigerade hjältytans kolumnberäkning så texten behåller full läsbredd medan
  bilden ligger bakom en lång, mjuk tonad övergång.

## 1.2.4 – 2026-08-24

- Förfinade faktaradens ikonstorlek, avstånd och portionskontroller.
- Gjorde receptbildens överlapp och tonade övergång längre utan att rubriktext försvinner.

## 1.2.3 – 2026-08-24

- Förenklade portionskontrollen till stabila plus- och minusikoner utan
  layoutförskjutning på dator, mobil eller surfplatta.

## 1.2.2 – 2026-08-24

- Lade till cache-regler och automatiskt test som säkerställer att den aktuella
  receptsidan laddas efter varje Home Assistant-appuppdatering.

## 1.2.1 – 2026-08-24

- Lade till Le Carnets guldfärgade krona som appikon i Home Assistant.

## 1.2.0 – 2026-08-24

- Lade till diskret, mobilanpassad portionsskalning direkt på receptsidan.
- Ersatte formuläret för ändringsförslag med **Kopiera för uppdatering**.
- Lade till ett säkert uppdateringsflöde som bevarar recept-ID, visar diff och
  kräver uttryckligt godkännande före publicering.
- Uppdaterade användar-, arkitektur-, design-, säkerhets- och QA-dokumentation.

## 1.1.0 – 2026-08-20

- Första installerbara versionen för Home Assistant Green.
- Lade till privat GitHub-synkronisering, kommentarer och betyg.

## Receptstandard v10 – 2026-10-18

- Obligatoriskt timermanifest och kontroll av uttryckliga stegtider i receptskillen och publiceringsflödet.
- Samtliga 14 recept granskade: 47 visuella timers. Ingen ändring av app 1.6.0 eller ljudfunktion.

## Receptskill v12 – 2026-10-18

- Filkontroll före publicering: endast receptdata, vald huvudbild och refererade stegillustrationer. Stoppar extra filer, länkar, undermappar, ogiltig UTF-8/JSON och felaktiga bildsignaturer.
- Isolerade regressionstester för WebP/AVIF och publiceringsvalidatorn. Ingen ändring av app 1.6.3 eller Green-installationen.
