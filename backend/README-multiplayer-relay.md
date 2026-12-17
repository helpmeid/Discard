# Discard multiplayer relay

This optional relay supports the app's **WebSocket relay** and **HTTPS relay polling** modes. It is self-hosted; Discard does not provide a public relay endpoint.

## Deploy

1. Install Node.js 20 or newer.
2. In this directory run `npm install`.
3. Create a unique random token (at least 24 characters) for each profile and set `DISCARD_RELAY_USERS` to a JSON object mapping each Discard profile ID to its own token, for example:
   ```json
   {"dsc-abcdef123456":"a-long-random-token-for-this-profile","dsc-ghijkl123456":"a-different-long-random-token"}
   ```
4. Set `PORT` if needed and run `npm start`.
5. Put the server behind a trusted HTTPS reverse proxy. Use `wss://host/ws` for WebSocket mode or `https://host` for HTTPS polling. Do not expose the plain HTTP listener directly to the public internet.

## Configure Discard

Choose **WebSocket relay** or **HTTPS relay polling**, enter the matching URL and that profile's individual token, then save. Never share a profile token with another player.

The relay keeps an in-memory queue for offline recipients (up to 250 packets per profile, expiring after five minutes). Restarting the relay clears queued packets. It is designed for a small private group, not as a public multi-tenant service. It authenticates senders with profile-specific tokens, enforces payload and rate limits, and relies on Discard's friend validation for packet acceptance.

## Supabase alternatives

For **Supabase Realtime** or **Supabase HTTPS polling**, apply `supabase/migrations/003_multiplayer_transports.sql` to the same Supabase project used by Server Sync. Every player must have a migrated Discard profile in that project. Realtime uses Postgres change notifications with a periodic polling safety check; polling-only checks about once per second.

## Scope

P2P remains the default and its original PeerJS path is preserved. Alternate transports carry app-level packets routed through `sendTo` and Dead Zone's fast event adapter. Dedicated PeerJS lobbies in Block Mystery, Apex and board games, voice/video calls, and Shifting Worlds' embedded session remain P2P.
