# Användarguide — Le Carnet du Nord

Den här guiden beskriver hur du installerar sajten på Home Assistant Green och hur du skapar, granskar och lägger till nya recept.

## 1. Förberedelser

Du behöver Home Assistant Green, en aktuell Home Assistant-backup, leveransen `le-carnet-du-nord-home-assistant.zip`, en dator på samma nätverk och filåtkomst via exempelvis **Samba share** eller **Studio Code Server**.

Sajten behöver inget internet i normal drift. Öppna ingen port i routern.

## 2. Installera tillägget

1. Skapa en fullständig backup i **Inställningar → System → Säkerhetskopior**.
2. Installera **Samba share** eller **Studio Code Server** om du saknar filåtkomst.
3. Packa upp `le-carnet-du-nord-home-assistant.zip` på datorn.
4. Kontrollera att huvudmappen heter `le_carnet_du_nord` och innehåller `config.yaml`, `Dockerfile`, `build.yaml` och `rootfs`.
5. Kopiera hela mappen `le_carnet_du_nord` till Home Assistants katalog `/addons`.
6. Öppna **Inställningar → Tillägg → Tilläggsbutik**.
7. Öppna menyn uppe till höger och välj **Sök efter uppdateringar**. Ladda om sidan vid behov.
8. Öppna **Le Carnet du Nord** under **Lokala tillägg** och välj **Installera**.
9. Aktivera **Starta vid uppstart**, **Watchdog** och **Visa i sidopanelen**.
10. Starta tillägget och öppna det från sidopanelen.

Åtkomsten går genom Home Assistant Ingress och Home Assistants inloggning. Tillägget exponerar ingen egen nätverksport.

## 3. Kontrollera installationen

Kontrollera att:

- startsidan och sökningen fungerar;
- ett recept kan öppnas;
- faktaraden visar fem ikoner för total tid, aktiv tid, portioner, kcal och måltidstyp;
- titel och beskrivning tonas mjukt in över bildkanten;
- ett betyg, en kommentar och ett ändringsförslag finns kvar efter omstart.

## 4. Skapa ett nytt recept

Den installerade Codex-skillen heter `create-le-carnet-recipe`. Lämna recepttexten och matbilden som separata underlag.

Exempel på beställning:

> Använd create-le-carnet-recipe och skapa ett komplett receptpaket för Le Carnet du Nord. Här är recepttexten och den separata huvudbilden. Beräkna bästa möjliga makron per portion, välj huvudprotein och huvudkolhydrat, skapa en återhållet elegant fransk titel, sätt status till review och validera paketet.

Skillen ska:

1. kontrollera ingredienser, råvikter, portioner och tider;
2. fråga bara om uppgifter som blockerar en rimlig beräkning;
3. beräkna kcal, protein, kolhydrater, fett och fiber per portion;
4. välja en grov protein- och kolhydratgrupp;
5. skapa svensk titel, fransk restaurangtitel och kort ingress;
6. skapa `recipe.md` enligt receptspecifikationen;
7. optimera huvudbilden som `hero.webp`;
8. lägga valfria stegbilder som `step-01.webp`, `step-02.webp` och så vidare;
9. kontrollera metadata som driver faktarikonerna;
10. köra validatorn och rätta alla fel;
11. leverera en receptmapp eller ZIP-fil.

Ikonerna skapas automatiskt av sajten från receptets metadata. Den tonade övergången skapas också av sajten. Ingen av dem ska bakas in i matbilden.

## 5. Paketets struktur

```text
poulet-du-nord-au-citron/
├── recipe.md
├── hero.webp
├── step-01.webp       valfri
└── step-02.webp       valfri
```

Mappnamn, `id` och `slug` ska vara identiska och skrivas med små bokstäver, siffror och bindestreck utan å, ä eller ö.

`recipe.md` innehåller svensk och fransk titel, beskrivning, status, portioner, tider, protein- och kolhydratgrupp, måltidstyp, allergener, bildinformation, makron per portion, ingredienser, arbetsmoment, serveringstips, smakförklaring och förvaring.

## 6. Granska före publicering

Kontrollera särskilt:

- att mängderna avser hela receptet och portionsantalet stämmer;
- att total tid inte är kortare än förberedelse plus tillagning;
- att makrona är rimliga;
- att protein- och kolhydratgruppen är tillräckligt grov;
- att allergenerna är kompletta;
- att bilden visar rätten och har korrekt alternativtext;
- att den franska titeln är elegant men inte missvisande.

Använd `status: review` under granskning. Byt till `status: published` när receptet är godkänt. `draft` visas inte på sajten.

## 7. Synkronisera recept och välj högtalare (från 1.18.0)

Recepten hämtas automatiskt från GitHub till tilläggets skyddade `/data/recipes` (ingen manuell filkopiering via Samba behövs):

1. Lägg till `https://github.com/castiron79/le-carnet-du-nord` som tilläggsrepository i Home Assistant och installera **Le Carnet du Nord**.
2. Klistra in en skrivskyddad GitHub-token (**Contents: Read-only** för `castiron79/le-carnet-recipes`) under fliken **Konfiguration** och spara.
3. Starta tillägget och öppna det i sidopanelen. Recepten hämtas automatiskt (eller direkt via **↻ Uppdatera**).
4. Klicka på **🔊 Ljud** i sidhuvudet för att välja vilken eller vilka Home Assistant-högtalare (`media_player`) som ska spela upp timerlarmet, testa volymen med **Provspela larm** och spara.

Recept med status `review` eller `published` läses in automatiskt. Alla kommentarer, betyg, favoriter och ljudval lagras privat på din egen Green och delas aldrig.

## 8. Uppdatera ett recept (Redaktörsläge)

Aktivera **Redaktörsläge (`editor_mode: true`)** i tilläggets konfiguration om du äger receptarkivet. Då visas knappen **Kopiera för uppdatering** på receptsidan, så att du kan kopiera receptets ID och klistra in i en chatt där `create-le-carnet-recipe` finns. Lägg därefter till den önskade ändringen. Den kopierade texten innehåller receptets unika ID och aktiverar skillens uppdateringsläge.

1. Skillen hämtar den senast publicerade versionen från receptarkivet. Om receptet inte kan hittas stoppas arbetet; ett nytt recept skapas aldrig som reserv.
2. Samma `id`, `slug`, mappnamn och ursprungliga publiceringsdatum behålls.
3. Endast begärda delar och nödvändiga följdberoenden ändras. Bilder ändras bara efter uttrycklig begäran.
4. Granska den exakta diffen och skriv **Godkänn och publicera denna diff**.
5. Kandidaten valideras, låses och publiceras utan fler ändringar.

Plus och minus på receptsidan anpassar mängderna till 1–20 portioner. Recept med gemensamma mängdreferenser anpassar både ingredienslista och mängder i instruktionerna. Antal bakverk, bitar och serveringskärl gäller grundreceptet; en notis visas vid ändrat portionsantal. Äldre recept anpassar bara ingredienslistan, vilket deras notis förklarar. Receptfilen, GitHub, tider och näringsvärden per portion ändras inte.

## Senaste recept och favoriter

I **Visa alla recept** väljer du **Lista** eller **Kort**. Kortvyn visar stående
kort med bild, svenskt och franskt namn, en kort beskrivning samt tid, kalorier
per portion och favoritknapp. Samma filter och sortering gäller för båda vyerna.
Visningsvalet sparas i den aktuella webbläsaren. Tryck på kortet för att öppna
receptet eller på hjärtat för att ändra favoritstatus.

På startsidan kan du svepa i sidled bland upp till tolv av de senaste recepten.
Raden **Mina favoriter** fungerar på samma sätt. Tryck på hjärtat vid ett recept
för att spara det som favorit; ett rött fyllt hjärta betyder sparat och ett
konturhjärta betyder inte sparat. Favoriterna lagras i Le Carnet och är därför
desamma på telefonen och surfplattan. De senast favoritmarkerade visas först.

I **Visa alla recept** kan du söka på namn, ingrediens eller tagg, filtrera på **Protein**, **Kolhydrat**, **Taggar**, **Måltidstyp**, **Tid** (t.ex. `≤ 30 min`) och **Favoriter**, samt sortera på **Namn**, **Senast tillagd**, **Snabbast**, **Högst betyg** eller **Mest lagad**. Klicka på resten av receptets rad för att öppna receptet, eller direkt på hjärtat för att ändra favoritstatus. Klick på **Le Carnet du Nord** uppe till vänster återgår alltid till startsidans vy med de senaste recepten.

På receptsidan finns dessutom **Håll skärmen vaken** (i webbläsare som stöder Screen Wake Lock) och **Skriv ut ▾** med valen **Skriv ut…** (öppnar en fristående utskriftsvy utanför Ingress-ramen) samt **Spara som PDF** (laddar ned receptet som PDF med valt antal portioner). Under sidopanelen visas nu även **Förvaring**, **Allergener** och **Beräkningsgrund** för näringsvärdena. Webbläsarens bakåtknapp och sidomladdning bevarar aktuellt recept via URL-hash (`#recept=...`).

Kommentarer och betyg ligger separat i SQLite och ska finnas kvar. Befintliga anteckningar kan markeras som klara (**Markera klar** / **Återöppna**) eller tas bort (**Ta bort**). Skriv framtida förbättringsidéer som kommentarer och välj själv vilka som ska ingå när receptet senare uppdateras via chatten.

## 9. Bildregler

- Använd WebP eller AVIF, helst cirka 1600 × 1000 px.
- Sikta på högst 500 KB per huvudbild.
- Lägg inte in text, logotyp, faktarikoner eller toning i bilden.
- Håll huvudmotivet tydligt även när bilden beskärs på telefon.
- Skriv en beskrivande alternativtext.

## 10. Backup

Ta en Home Assistant-backup före uppdatering av tillägget, större receptimport och förändring av receptformatet. Behåll också en separat kopia av receptmapparna på dator eller annan lokal lagring.

Efter återställning kontrollerar du ett recept, en bild, ett betyg, en kommentar och portionsskalningen.

## 11. Felsökning

**Tillägget syns inte:** kontrollera att `le_carnet_du_nord/config.yaml` ligger direkt under `/addons` och uppdatera tilläggsbutiken.

**Receptet syns inte:** kontrollera status, mappstruktur och validatorns resultat. `draft` visas inte.

**Bilden syns inte:** kontrollera att `hero_image` exakt matchar filnamnet.

**Svenska tecken ser fel ut:** spara `recipe.md` som UTF-8.

**Betyg eller kommentarer försvinner:** kontrollera att tilläggets data ingår i backupen och att samma tilläggsinstans används.

## 12. Styrande dokument

Om receptformatet ändras ska receptspecifikation, skill, validator, exempel, beslut, tester och denna guide uppdateras tillsammans. Ett vanligt nytt recept kräver ingen ändring av styrdokumenten.

## Visa och dölj stegillustrationer

Recept med illustrerade moment har **Visa illustration** eller **Visa hur det ska se ut** vid vissa steg. Öppna endast det du behöver; knappen blir **Dölj illustration**. I början av Gör så här finns **Visa alla illustrationer** och **Dölj alla**. Bilderna är dolda vid öppning, och vanliga recept fungerar precis som förut. Eventuell förklaring ligger i en separat text under bilden. Se även `ILLUSTRATIONS.md`.

## Visuell timer i receptsteg

Från app 1.6.0 ligger timern under stegtexten, på samma rad som eventuell illustrationsknapp. Starta varje fas manuellt och ändra tiden med plus/minus. Timern är ljudlös och sparas i samma webbläsare. När sidan öppnas igen visas rätt återstående eller utgången tid. Tiden synkroniseras inte mellan enheter.

Alla 14 nuvarande recept är granskade. För framtida recept används skillpaket v10 med obligatorisk timerfil och publiceringskontroll. Uppdatera även en separat installerad ChatGPT-skill med det aktuella paketet.
