# Automatisk publicering via GitHub

## Resultatet

Le Carnet använder två arkiv:

- `castiron79/le-carnet-du-nord` innehåller appkoden och Home Assistant-tillägget. Det innehåller inga privata recept.
- `castiron79/le-carnet-recipes` är privat och innehåller receptmapparna under `recipes/`.

Mobil, surfplatta och dator visar samma recept eftersom alla använder samma Home Assistant-app. Green kontrollerar det privata receptarkivet var 15:e minut. Knappen **Uppdatera recept** gör samma kontroll direkt och är anpassad för små skärmar.

Kodversioner publiceras utan manuell filkopiering eller GitHub Desktop. När en
appändring har godkänts höjer agenten versionsnumret, uppdaterar
`CHANGELOG.md`, kör valideringen, skickar den validerade committen direkt till
GitHub och verifierar den publicerade versionen. Saknas en aktiv
GitHub-skrivanslutning stoppas flödet tydligt.

Home Assistant-appens startsida skickas med `no-store`, så en installerad
koduppdatering syns vid nästa öppning utan att användaren ska behöva rensa
frontend-cache. Versionsmärkta resurser cachelagras separat och säkert.

## Engångsinställning på GitHub

1. Skapa ett publikt repo med namnet `le-carnet-du-nord` och ett privat repo med namnet `le-carnet-recipes` under användaren `castiron79`.
2. Lägg projektets kod i kod-repot och innehållet i `github-recipe-repository-template/` i recept-repot.
3. Skapa en fine-grained personal access token på GitHub. Ge den endast läsrättigheten **Contents: Read-only** och begränsa den till `le-carnet-recipes`.
4. Lägg aldrig token i ett repo eller receptfil.

## Engångsinställning i Home Assistant Green

1. Lägg till `https://github.com/castiron79/le-carnet-du-nord` som eget app-/tilläggsrepository.
2. Installera **Le Carnet du Nord**.
3. Öppna tilläggets konfiguration och fyll i GitHub-token. Ägare, repo, gren och intervall är redan ifyllda.
4. Starta om tillägget och öppna panelen.
5. Tryck **Uppdatera recept**. Statusen ska ändras till **Recepten är aktuella**.
6. Aktivera automatisk uppdatering för appen om även kodversioner ska installeras automatiskt. Brytande versioner kan alltid kräva manuellt godkännande.

## Skapa och publicera framtida recept

1. Be Codex använda `$create-le-carnet-recipe` och skapa receptet.
2. Granska receptet i sajten. Det ligger kvar som `review` och skickas inte till GitHub.
3. När allt är rätt, skriv exempelvis: **Godkänn och publicera receptet till Le Carnet.**
4. Skillen ändrar status först efter ditt godkännande, validerar receptet och skickar endast dess egen mapp till det privata recept-repot.
5. Green hämtar ändringen inom 15 minuter, eller direkt när du trycker **Uppdatera recept** från mobilen.

## Dela sajten med andra Home Assistant Green-användare (1.18.0)

Andra personer med egen Home Assistant Green kan installera samma publika tillägg (`https://github.com/castiron79/le-carnet-du-nord`) och få skrivskyddad tillgång till alla recept, flikar, utskrift/PDF samt lokala kommentarer, betyg och favoriter:

1. Skapa en separat fine-grained personal access token per mottagare med **enbart** `Contents: Read-only` för `castiron79/le-carnet-recipes`.
2. Mottagaren klistrar in sin läs-token under tilläggets **Konfiguration** (lämnar `editor_mode: false` och Spotify-fälten tomma).
3. Recepten lagras i tilläggets skyddade `/data/recipes` (utan `addon_config:rw`) och speglar strikt GitHub.
4. Varje installation har sin egen isolerade `/data/le-carnet.db`, så kommentarer och betyg delas aldrig mellan installationer och skickas aldrig till GitHub.
5. Mottagaren väljer själv sina egna Home Assistant-högtalare för timerlarm via **🔊 Ljud** direkt på sajten.

## Låta inbjudna skicka in nya gästrecept utan att kunna ändra befintliga (1.18.1)

För att andra ska kunna skicka in helt nya recept som automatiskt synkas till alla Home Assistant Green — samtidigt som dina befintliga recept i `castiron79/le-carnet-recipes` är 100 % skyddade — används en separat privat inkorg:

1. **Privat inkorg (`castiron79/le-carnet-inbox`):** Bjud in personen som Collaborator på `le-carnet-inbox` (aldrig på `le-carnet-recipes`).
2. **Gästskill (`create-le-carnet-recipe-guest-latest.zip`):** Personen installerar gästskillen i sin AI-klient (med sitt eget GitHub-konto). Den har exakt samma regler, makron, timers och bildstandard som ägarskillen men skickar endast nya recept till `castiron79/le-carnet-inbox`.
3. **Automatisk sluss (`.github/workflows/import-inbox-recipes.yml`):** Körs var 10:e minut i `le-carnet-du-nord` med secret `RECIPE_INBOX_SYNC_TOKEN` (Fine-grained token med `Contents: Read and write` för `le-carnet-inbox` och `le-carnet-recipes`). Slussen:
   - avvisar alla recept-ID:n som redan finns — eller någonsin har funnits i Git-historiken — i `le-carnet-recipes`;
   - validerar paketet med fullständiga `validate-recipe.mjs` och `recipe-files.mjs`;
   - kopierar och committar godkända nya recept till `le-carnet-recipes`, städar inkorgen och skriver kvitto i `PROCESSED.md`.
4. **Synkroniserad skilluppdatering:** `skills/create-le-carnet-recipe/` är enda källan för båda skillsen. Kör `npm run package:skill` vid varje skilländring så uppdateras ägarskillen, gästskillen och `create-le-carnet-recipe-guest-latest.zip` samtidigt. `npm run validate:release` kontrollerar automatiskt att båda är i exakt synk.

## Säkerhet och återställning

- Sajten exponeras inte på internet; endast Green gör utgående HTTPS-anrop till GitHub.
- Token är skrivskyddad för receptarkivet och kan inte ändra eller radera GitHub-innehåll.
- Kommentarer och betyg skickas aldrig till GitHub.
- För att uppdatera ett befintligt recept (när `editor_mode: true` är aktiverat i tilläggets konfiguration) använder du **Kopiera för uppdatering** på receptsidan. Skillen hämtar den aktuella katalogen, bevarar ID och slug, visar en diff och inväntar frasen **Godkänn och publicera denna diff**. Om `main` har ändrats sedan basen hämtades stoppas publiceringen.
- Recept installeras först efter kontroll av struktur, status, bild, storlek och säkra filsökvägar.
- Vid fel behålls den tidigare fungerande receptversionen.
- Återställ ett recept genom att återställa en tidigare commit i GitHub och synkronisera igen.


## Obligatorisk bildgranskning före publicering (1.4.0)

Skapa Hero och samtliga föreslagna stegillustrationer innan något skickas till receptarkivet. Användaren ska se hela uppsättningen och kunna behålla, ta bort, lägga till eller göra om varje illustration. Valfritt `illustrations.json`, dess WebP/AVIF-filer, `recipe.md` och Hero ingår i samma oföränderliga granskade paket. Validatorn måste godkänna varje bildreferens innan GitHub-kommit. Status `review` är förhandsgranskning i chatten/arbetsmiljön, inte på synkroniserade sajten. Se `docs/ILLUSTRATIONS.md`.


## Skillpaket version 13

Version 13 lägger till verifierad hämtning av befintliga bilder med GitHub-pluginens `fetch_file`, `encoding: "base64"`. Avkoda svaret till ursprungliga bytes; `fetch_blob` kan i den aktuella anslutningen felaktigt försöka UTF-8-avkoda bilder. Fullständig validering ska avbrytas tydligt om bildbytes inte kan hämtas, utan att ersätta originalbilder eller hoppa över bildkontrollen.

Den aktuella portabla versionen finns som `skill-packages/create-le-carnet-recipe-v13.zip` och innehåller SKILL.md, kompletterande illustrationsstandard och validatorer för bilder, gemensamma mängder och obligatorisk timertäckning. Äldre v5/v6-zipfiler är historiska och ska inte användas för ny installation. Om ett verktyg använder en egen installerad kopia av skillen måste v13 aktiveras där separat.
