# Turista perso

Gioco per praticare indicazioni e descrizioni in italiano. Un giocatore (il turista) vede solo Street View; gli altri (le guide) vedono la mappa, la sua posizione e il percorso consigliato, e lo guidano fino al monumento.

React + TypeScript + Vite · Supabase (stanze in tempo reale) · Google Maps JS API.

## Setup

1. **Supabase**: crea un progetto → SQL Editor → esegui `supabase.sql`.
2. **Google Cloud**: crea una API key e abilita:
   - Maps JavaScript API (include Street View)
   - **Directions API** oppure **Routes API** (serve per il percorso; l'app prova la prima e poi la seconda)
3. Copia `.env.example` come `.env` e compila:
   ```
   VITE_GOOGLE_MAPS_API_KEY=...
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=...
   ```
4. `npm install` e poi `npm run dev`.

Per provarlo da solo: apri due schede (ogni scheda è un giocatore diverso).

## Deploy

`npm run build` genera `dist/` (sito statico: Vercel, Netlify, Cloudflare Pages…). Imposta le stesse variabili `VITE_*` nel provider e limita la chiave di Google al tuo dominio.

## Note

- Distanza di partenza: misurata in linea d'aria dal bordo della zona d'arrivo del monumento.
- Il turista vince quando entra nel cerchio del monumento (visibile sulla mappa delle guide).
- Non c'è login: l'id del giocatore vive nella scheda del browser. Le policy RLS sono aperte (progetto di prova).
