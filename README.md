# TunePup

TunePup is a responsive song-finder starter app. It includes microphone recording, a live waveform, search/discovery demo data, favourites, history, theme switching and a Node/Express API.

## Requirements
- Node.js 18+ and npm
- A modern browser. Microphone access requires `localhost` or HTTPS.

## Run locally
1. Extract the ZIP and open the `TunePup` folder in VS Code.
2. In the VS Code terminal run:
   ```bash
   npm run install:all
   ```
3. Copy `server/.env.example` to `server/.env`.
4. Run:
   ```bash
   npm run dev
   ```
5. Open the Vite URL printed in the terminal (usually http://localhost:5173).

The frontend proxies `/api` to the Express server at port 4000.

## Environment variables
See `server/.env.example`. Never put provider secrets in `client/`.

- `USE_MOCK_DATA=true`: clearly labelled demo results for search and discovery.
- `AUDD_API_TOKEN`: enables real audio recognition through AudD.
- `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`: enables Spotify catalogue search.
- `ACRCLOUD_*` and `LYRICS_API_KEY` are reserved configuration placeholders for adding those providers.

## Recognition
The `/api/recognize` endpoint does not invent recognition results. With `AUDD_API_TOKEN` configured it forwards the recorded audio to AudD. Without it, the API returns HTTP 503 and the UI explains that recognition is not configured.

## Search
When Spotify credentials are present, `/api/search` uses Spotify's client-credentials flow. Otherwise, `USE_MOCK_DATA=true` returns clearly labelled demo results. Set `USE_MOCK_DATA=false` to disable demo search results. Lyrics providers can be added in `server/services/searchService.js` without changing the frontend Song type.

## Useful endpoints
- `GET /api/health`
- `GET /api/search?q=blinding%20lights`
- `GET /api/discover`
- `GET /api/song/:id`
- `POST /api/recognize` (multipart form field: `audio`)

## Notes
- Spotify preview URLs are often unavailable; the player is only shown when a preview exists.
- Spotify's API access and preview availability depend on your provider account and Spotify's current API policies.
- Demo data is always marked with a `Demo data` badge and `source: "mock"`.
