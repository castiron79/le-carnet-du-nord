# Spotify i Le Carnet

Uppdaterad i version 1.18.0 (ursprungligen införd i 1.6.7).

Spotify-knappen i sidfoten är **valfri och dold som standard** så att tillägget
fungerar direkt på alla Home Assistant Green-installationer utan hårdkodade
konton eller högtalare.

## Konfiguration per Green-installation

För att aktivera knappen, fyll i samtliga tre fält under tilläggets flik
**Konfiguration** i Home Assistant:

- `spotify_entity` — `entity_id` för din SpotifyPlus-spelare (t.ex. `media_player.spotifyplus_anvandare`)
- `spotify_target_entity` — `entity_id` för målhögtalaren i Home Assistant (t.ex. `media_player.vardagsrum`)
- `spotify_device_name` — exakt Spotify Connect-enhetsnamn för målhögtalaren (t.ex. `Vardagsrum`)

Om något av fälten är tomt returnerar `GET /api/spotify`
`{"enabled": false, "state": "disabled"}`, `POST /api/spotify` returnerar `404`
och klienten renderar ingen Spotify-knapp och gör inga periodiska statusanrop.

## Koppling och säkerhet

- Spela återupptar den konfigurerade målhögtalaren eller överför uppspelningen
  dit via SpotifyPlus. Paus påverkar endast uppspelning som redan använder den
  konfigurerade målhögtalaren som källa.
- `homeassistant_api: true` ger appservern åtkomst till HA via
  `SUPERVISOR_TOKEN` på servern. Webbläsaren kan inte välja godtyckliga
  Spotify-entiteter och inga HA-attribut eller token lämnar servern.
- `POST /api/spotify` kräver Ingress-skydd (`172.30.32.2`), JSON och rubriken
  `X-Carnet-Request: 1`.
