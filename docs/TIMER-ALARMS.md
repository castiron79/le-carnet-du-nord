# Gemensamma recepttimers, app 1.7.0

Le Carnet på Green äger nedräkningen. Webbläsaren är endast gränssnitt.
SQLite-tabellerna `carnet_*` är additiva och ändrar inte recept, anteckningar,
betyg eller favoriter. `timers.json` behåller version 1 och samma redaktionella regler.

## Drift

En scheduler avslutar timers och sparar larmhändelser atomiskt, även utan en
ansluten webbläsare. En separat arbetare sköter HA-anrop. Alla ändringar kräver
revisionsnummer och unikt begärande-ID; osäkra svar kan kontrolleras via det ID:t.
Det finns ingen lokal reservtimer och gamla localStorage-timers importeras inte.

Aktiva timers återställs efter appomstart. Aldrig skickade avslut återhämtas inom
60 sekunder; äldre avslut ger felnotis utan ljud. En redan påbörjad eller osäker
leverans spelas inte om. Klockhopp under processen bevarar återstående tid med
monoton klocka. Vid omstart används sparade UTC-sluttider och Greens systemklocka.

Högst 128 aktiva/pausade timers och 128 ändringskommandon per minut tillåts.
Klienterna delar en statusförfrågan varannan sekund. Historik sparas i 30 dagar.
Färdiga timers visas tills återställning; annan pågående timer påverkas inte av
att det gemensamma larmet kvitteras.

## Ljud och HA-konfiguration (från 1.18.0)

Från version 1.18.0 behövs inga manuellt skapade HA-skript, hjälpare eller
säkerhetsautomationer. Användaren väljer i stället själv en eller flera
`media_player`-enheter samt larmvolym (`5–100 %`, standard `45 %`) direkt inne
på sajten via knappen **🔊 Ljud** (`/api/audio`). Valet lagras lokalt i
SQLite-tabellen `audio_settings` i `/data/le-carnet.db` på respektive Green.

- Lämnas högtalarlistan tom fungerar alla timers fullt ut visuellt på skärmen
  utan felnotiser i Home Assistant.
- Vid larmstart sätter servern vald volym, avmutar och anropar
  `media_player.play_media` direkt via `SUPERVISOR_TOKEN` med den lokalt
  installerade filen `media-source://media_source/local/le-carnet/timer-alarm-v1.mp3`.
  Eventuella SpotifyPlus-källentiteter filtreras automatiskt bort från valbara
  larmhögtalare.
- Appens `media:rw`-mappning installerar enbart den medföljande MP3-filen i
  `/media/le-carnet/` med SHA-256-verifiering och atomiskt namnbyte.
- Flera timeravslut under ett accepterat larm delar ett 30-sekundersfönster utan
  förlängning eller ljudkö. **Stäng av larm** (och automatiskt stopp efter
  30 sekunder eller vid omstart) skickar `media_player.media_stop` **endast**
  till högtalare som spelar Le Carnets eget timerlarm; annan musik avbryts inte.
  MP3-filens egen längd under 30 sekunder ger ett extra säkerhetsstopp.
- I ljudmodalen finns **Provspela larm** / **Stoppa provljud** för direkt
  lyssningstest (stoppas automatiskt efter 10 sekunder och blockeras om ett
  riktigt timerlarm pågår).

## Installation och verifiering

1. Installera eller uppdatera tillägget med `media:rw`-mappning.
2. Öppna **Le Carnet du Nord** via Ingress och klicka på **🔊 Ljud**.
3. Välj en eller flera `media_player`-enheter, ställ in volym, testa med
   **Provspela larm** och klicka **Spara**.
4. Starta en riktig timer och verifiera att larmet spelas upp och kan stoppas
   med **Stäng av larm**.

