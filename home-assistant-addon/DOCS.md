# Le Carnet du Nord

Privat, lokalt receptarkiv för Home Assistant Green med portionsskalning, köksläge, utskrift/PDF, gemensamma timers, *L’Atelier*, *Le Savoir-Faire* och *Les Sauces*.

## Snabbstart

1. Öppna fliken **Konfiguration** och klistra in din skrivskyddade GitHub-token (**Contents: Read-only** för `castiron79/le-carnet-recipes`) i fältet **GitHub-token**. Ägare, arkiv, gren och synkintervall är redan förifyllda.
2. Klicka på **Spara**.
3. På fliken **Information**, aktivera **Starta vid uppstart**, **Watchdog** och **Visa i sidopanelen**, och klicka på **Starta**.
4. Öppna **Le Carnet du Nord** i Home Assistants sidopanel. Recepten hämtas automatiskt inom några sekunder (du kan även trycka **↻ Uppdatera** uppe till höger).

## Välj högtalare för timerlarm

Du behöver inga manuella skript, hjälpare eller automationer i Home Assistant.

1. Klicka på **🔊 Ljud** i sidhuvudet inne i Le Carnet du Nord.
2. Bocka i en eller flera `media_player`-enheter i ditt Home Assistant som ska spela upp larmet när en timer går ut.
3. Ställ in önskad larmvolym, klicka gärna på **Provspela larm** och tryck **Spara**.

Om inga högtalare väljs fungerar alla timers ändå fullt ut visuellt på skärmen.

## Integritet och lokala data

- Alla dina kommentarer, betyg, favoriter, *Lagad idag*-markeringar, handboksnålar och ljudval sparas enbart lokalt i `/data/le-carnet.db` på din egen Home Assistant Green och skickas aldrig till GitHub.
- Receptmapparna speglas skrivskyddat från GitHub till tilläggets interna `/data/recipes`.
- Tillägget exponerar inga egna nätverksportar och nås enbart via Home Assistant Ingress.

## Valfria inställningar

- **Redaktörsläge (`editor_mode`):** Lämna avstängt för vanlig användning. Slå på endast om du själv redigerar receptarkivet och vill visa knappen *Kopiera för uppdatering*.
- **Standardportioner för såser & soppor (`default_servings`):** Välj `2` *(standard)* eller `4` beroende på hushållets storlek så startar *Les Sauces* och *Les Soupes* direkt på rätt antal portioner. Vanliga recept behåller sin egen portionsbas.
- **Spotify-knapp i sidfoten (`spotify_entity`, `spotify_target_entity`, `spotify_device_name`):** Dold som standard. Fyll i alla tre fälten om du använder SpotifyPlus och vill kunna spela/pausa en specifik högtalare direkt från sidfoten.
